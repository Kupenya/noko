import { NextResponse } from 'next/server'
import { query, withTransaction } from '@/lib/postgres'
import { getAdminEmail } from '@/lib/auth'
import { BUDGET_CATEGORIES, STARTER_ITEMS } from '@/lib/budget'

class BadInput extends Error {}

const text = (v: any, max = 200) => { const s = String(v ?? '').trim().slice(0, max); return s || null }
const required = (v: any, label: string) => { const s = text(v); if (!s) throw new BadInput(`${label} is required.`); return s }
// Accepts "1,500,000", "₦ 1500000" etc. Empty → null.
function amount(v: any, label: string, { optional = false, positive = false } = {}) {
  if (v === null || v === undefined || String(v).trim() === '') {
    if (optional) return null
    throw new BadInput(`${label} is required.`)
  }
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''))
  if (!Number.isFinite(n) || n < 0 || (positive && n === 0) || n >= 1e12) throw new BadInput(`${label} must be a ${positive ? 'positive ' : ''}number.`)
  return Math.round(n * 100) / 100
}
function date(v: any, label: string, { optional = true } = {}) {
  const s = String(v ?? '').trim()
  if (!s) { if (optional) return null; throw new BadInput(`${label} is required.`) }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw new BadInput(`${label} must be a date.`)
  return s
}
const category = (v: any) => (BUDGET_CATEGORIES as readonly string[]).includes(String(v)) ? String(v) : (text(v, 60) || 'Other')
const id = (v: any) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw new BadInput('Invalid id.'); return n }

function itemValues(b: any) {
  return [category(b.category), required(b.name, 'Item name'), text(b.vendor), amount(b.estimate ?? 0, 'Estimate'), amount(b.cost, 'Agreed cost', { optional: true }), date(b.due_date, 'Due date'), text(b.notes, 1000)]
}

export async function GET() {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings, items, payments, income, guests] = await Promise.all([
    query('select currency, budget_total, wedding_date from site_settings where id=1'),
    query('select * from budget_items order by due_date asc nulls last, created_at asc'),
    query('select * from budget_payments order by paid_on asc, id asc'),
    query('select * from budget_income order by received_on desc, id desc'),
    query('select coalesce(sum(guests),0)::int as n from rsvps where attending'),
  ])
  const num = (v: any) => (v === null ? null : Number(v))
  const s = settings.rows[0] || {}
  return NextResponse.json({
    currency: s.currency || '₦',
    budgetTotal: num(s.budget_total ?? null),
    weddingDate: s.wedding_date || null,
    attendingGuests: guests.rows[0].n,
    items: items.rows.map(i => ({
      ...i, id: Number(i.id), estimate: Number(i.estimate), cost: num(i.cost),
      payments: payments.rows.filter(p => p.item_id === i.id).map(p => ({ ...p, id: Number(p.id), item_id: Number(p.item_id), amount: Number(p.amount) })),
    })),
    income: income.rows.map(i => ({ ...i, id: Number(i.id), amount: Number(i.amount) })),
  })
}

// One endpoint, one action per request: { action: 'item.create', ... }.
export async function POST(req: Request) {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  try {
    switch (b.action) {
      case 'budget.set':
        await query('update site_settings set budget_total=$1, updated_at=now() where id=1', [amount(b.budgetTotal, 'Budget', { optional: true })])
        break
      case 'item.create':
        await query('insert into budget_items (category,name,vendor,estimate,cost,due_date,notes) values ($1,$2,$3,$4,$5,$6,$7)', itemValues(b))
        break
      case 'item.update': {
        const r = await query('update budget_items set category=$1,name=$2,vendor=$3,estimate=$4,cost=$5,due_date=$6,notes=$7 where id=$8', [...itemValues(b), id(b.id)])
        if (!r.rowCount) throw new BadInput('That item no longer exists.')
        break
      }
      case 'item.delete':
        await query('delete from budget_items where id=$1', [id(b.id)])
        break
      case 'payment.create': {
        const r = await query('insert into budget_payments (item_id,amount,paid_on,paid_by,note) select id,$2,$3,$4,$5 from budget_items where id=$1',
          [id(b.item_id), amount(b.amount, 'Amount', { positive: true }), date(b.paid_on, 'Payment date', { optional: false }), text(b.paid_by, 100), text(b.note, 500)])
        if (!r.rowCount) throw new BadInput('That item no longer exists.')
        break
      }
      case 'payment.delete':
        await query('delete from budget_payments where id=$1', [id(b.id)])
        break
      case 'income.create':
        await query('insert into budget_income (kind,from_name,amount,received_on,note) values ($1,$2,$3,$4,$5)',
          [b.kind === 'contribution' ? 'contribution' : 'gift', required(b.from_name, 'Who it is from'), amount(b.amount, 'Amount', { positive: true }), date(b.received_on, 'Date received', { optional: false }), text(b.note, 500)])
        break
      case 'income.update': {
        const r = await query('update budget_income set kind=$1,from_name=$2,amount=$3,received_on=$4,note=$5 where id=$6',
          [b.kind === 'contribution' ? 'contribution' : 'gift', required(b.from_name, 'Who it is from'), amount(b.amount, 'Amount', { positive: true }), date(b.received_on, 'Date received', { optional: false }), text(b.note, 500), id(b.id)])
        if (!r.rowCount) throw new BadInput('That entry no longer exists.')
        break
      }
      case 'income.delete':
        await query('delete from budget_income where id=$1', [id(b.id)])
        break
      case 'starter':
        // Only adds items whose names are not already on the sheet, so clicking twice is harmless.
        await withTransaction(async client => {
          const existing = new Set((await client.query('select lower(name) as n from budget_items')).rows.map(r => r.n))
          for (const s of STARTER_ITEMS) if (!existing.has(s.name.toLowerCase())) await client.query('insert into budget_items (category,name) values ($1,$2)', [s.category, s.name])
        })
        break
      default:
        throw new BadInput('Unknown action.')
    }
    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof BadInput) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }
}
