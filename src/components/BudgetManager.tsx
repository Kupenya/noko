'use client'

import { useEffect, useMemo, useState } from 'react'
import { BUDGET_CATEGORIES, Income, Item, ItemStatus, daysBetween, money, summarize, todayIso } from '@/lib/budget'
import { BarList, BudgetBar, Swatch } from '@/components/BudgetCharts'

type Data = { currency: string; budgetTotal: number | null; weddingDate: string | null; attendingGuests: number; items: Item[]; income: Income[] }

const STATUS: Record<ItemStatus, { label: string; className: string; icon: string }> = {
  overdue: { label: 'Overdue', className: 'bg-red-700/10 text-red-800', icon: '!' },
  'due-soon': { label: 'Due soon', className: 'bg-amber-600/15 text-amber-900', icon: '◷' },
  'part-paid': { label: 'Part paid', className: 'bg-accent/15 text-accent-dark', icon: '◐' },
  unpaid: { label: 'Not paid', className: 'bg-primary/[0.06] text-muted', icon: '○' },
  paid: { label: 'Paid', className: 'bg-primary text-cream', icon: '✓' },
  'nothing-due': { label: 'No cost yet', className: 'bg-primary/[0.04] text-muted-light', icon: '–' },
}

function StatusChip({ status }: { status: ItemStatus }) {
  const s = STATUS[status]
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] ${s.className}`}><span aria-hidden="true">{s.icon}</span>{s.label}</span>
}

function daysText(days: number | null) {
  if (days === null) return '—'
  if (days < 0) return `${-days} day${days === -1 ? '' : 's'} late`
  if (days === 0) return 'Today'
  return `${days} day${days === 1 ? '' : 's'}`
}

const fmtDate = (iso: string | null) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const cell = 'w-full bg-transparent border border-transparent rounded-[3px] px-2 py-1.5 text-sm text-ink hover:border-primary/15 focus:border-accent focus:bg-paper focus:outline-none'
const pill = 'inline-flex items-center min-h-9 px-4 rounded-full border border-primary/15 text-xs text-primary hover:border-primary/40 transition-colors disabled:opacity-50'

function download(name: string, rows: (string | number | null)[][]) {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const blob = new Blob([rows.map(r => r.map(esc).join(',')).join('\n')], { type: 'text/csv' })
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click(); URL.revokeObjectURL(a.href)
}

export default function BudgetManager() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const [filter, setFilter] = useState<'all' | 'owing' | 'overdue' | 'paid'>('all')

  async function load() {
    const r = await fetch('/api/admin/budget')
    if (r.ok) setData(await r.json()); else setError('Could not load the budget.')
  }
  useEffect(() => { load() }, [])

  // Every change goes through one call and reloads, so totals are always the server's.
  async function act(action: string, payload: Record<string, any> = {}) {
    setError('')
    const r = await fetch('/api/admin/budget', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) }).catch(() => null)
    if (!r) { setError('No connection. Your change was not saved.'); return false }
    if (!r.ok) { setError((await r.json().catch(() => ({}))).error || 'That change could not be saved.'); return false }
    await load()
    return true
  }

  const today = todayIso()
  const sum = useMemo(() => data && summarize(data.items, data.income, data.budgetTotal, today), [data, today])
  if (!data || !sum) return <p className="text-sm text-muted">{error || 'Loading budget…'}</p>
  const c = data.currency
  const daysToWedding = data.weddingDate ? daysBetween(today, String(data.weddingDate).slice(0, 10)) : null
  const perGuest = data.attendingGuests > 0 ? sum.planned / data.attendingGuests : null
  const rows = sum.rows.filter(r => filter === 'all' ? true : filter === 'paid' ? r.status === 'paid' : filter === 'overdue' ? r.status === 'overdue' : r.balance > 0)
  const people = [...new Set([...data.items.flatMap(i => i.payments.map(p => p.paid_by || '')), ...data.income.map(i => i.from_name)].filter(Boolean))]

  const tile = (label: string, value: string, note?: string, tone?: 'alert') => (
    <div className={`bg-paper p-5 rounded-[3px] border border-primary/10 border-t-2 ${tone === 'alert' ? 'border-t-red-700' : 'border-t-accent'} shadow-[0_10px_30px_rgb(var(--c-primary)/.05)]`}>
      <p className={`font-display text-3xl md:text-4xl tabular-nums ${tone === 'alert' ? 'text-red-800' : 'text-primary'}`}>{value}</p>
      <p className="mt-2 text-[10px] md:text-xs uppercase tracking-[0.12em] text-muted">{label}</p>
      {note && <p className="mt-1 text-xs text-muted-light">{note}</p>}
    </div>
  )

  return (
    <div className="space-y-8">
      {error && <p className="sticky top-3 z-20 rounded-[4px] bg-red-700 text-white text-sm px-4 py-3 shadow-lg" role="alert">{error}</p>}

      {/* Headline */}
      <section className="bg-paper p-6 md:p-8 rounded-[3px] border border-primary/10 shadow-[0_10px_30px_rgb(var(--c-primary)/.05)]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Total budget</p>
            <BudgetInput value={data.budgetTotal} currency={c} onSave={v => act('budget.set', { budgetTotal: v })} />
          </div>
          <div className="text-right">
            {daysToWedding !== null && daysToWedding >= 0 && <p className="font-display text-3xl text-primary">{daysToWedding} <span className="text-base text-muted">days to the wedding</span></p>}
            {sum.leftInBudget !== null && <p className={`mt-1 text-sm ${sum.leftInBudget < 0 ? 'text-red-700' : 'text-muted'}`}>{sum.leftInBudget < 0 ? `Planned costs are ${money(-sum.leftInBudget, c)} over budget` : `${money(sum.leftInBudget, c)} of the budget not yet planned`}</p>}
          </div>
        </div>
        <div className="mt-6"><BudgetBar spent={sum.spent} owed={sum.owed} budget={data.budgetTotal} currency={c} /></div>
      </section>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {tile('Planned cost', money(sum.planned, c), sum.vsEstimate ? `${money(Math.abs(sum.vsEstimate), c)} ${sum.vsEstimate > 0 ? 'above' : 'below'} estimates on booked items` : `${data.items.length} item${data.items.length === 1 ? '' : 's'}`)}
        {tile('Spent so far', money(sum.spent, c), sum.planned ? `${Math.round((sum.spent / sum.planned) * 100)}% of planned cost` : undefined)}
        {tile('Still owed', money(sum.owed, c), sum.upcoming[0] ? `Next: ${sum.upcoming[0].item.name}, ${fmtDate(sum.upcoming[0].item.due_date)}` : undefined)}
        {tile('Overdue', money(sum.overdue, c), sum.overdue ? `${sum.rows.filter(r => r.status === 'overdue').length} payment(s) past due` : 'Nothing late', sum.overdue ? 'alert' : undefined)}
        {tile('Gifts received', money(sum.gifts, c), `${data.income.filter(i => i.kind === 'gift').length} gift(s)`)}
        {tile('Contributions', money(sum.contributions, c), 'From family, friends and yourselves')}
        {tile('Covered by money received', sum.receivedCoverage === null ? '—' : `${Math.round(sum.receivedCoverage * 100)}%`, 'Gifts and contributions ÷ planned cost')}
        {tile('Cost per guest', perGuest === null ? '—' : money(Math.round(perGuest), c), perGuest === null ? 'Shows once guests RSVP' : `${data.attendingGuests} guests attending`)}
      </section>

      {/* Due soon */}
      <section className="bg-paper p-6 rounded-[3px] border border-primary/10">
        <h2 className="font-display text-3xl text-primary">Coming up</h2>
        <p className="text-sm text-muted mt-1">Balances with a due date, soonest first.</p>
        {sum.upcoming.length === 0 ? <p className="text-sm text-muted mt-5">Nothing due. Add due dates to items to see them here.</p> : (
          <ul className="mt-5 divide-y divide-primary/10">
            {sum.upcoming.slice(0, 6).map(r => (
              <li key={r.item.id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <StatusChip status={r.status} />
                <button type="button" className="text-sm text-ink hover:underline text-left flex-1 min-w-40" onClick={() => { setFilter('all'); setOpen(r.item.id); document.getElementById(`item-${r.item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}>
                  {r.item.name}{r.item.vendor ? <span className="text-muted"> · {r.item.vendor}</span> : null}
                </button>
                <span className="text-xs text-muted">{fmtDate(r.item.due_date)} · {daysText(r.daysLeft)}</span>
                <span className="text-sm tabular-nums text-ink font-medium">{money(r.balance, c)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Charts */}
      <section className="grid lg:grid-cols-2 gap-5">
        <div className="bg-paper p-6 rounded-[3px] border border-primary/10 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-3xl text-primary">Where the money goes</h2>
            <div className="flex gap-4 text-xs text-muted"><span className="flex items-center gap-2"><Swatch kind="paid" /> Paid</span><span className="flex items-center gap-2"><Swatch kind="owed" /> Still owed</span></div>
          </div>
          <div className="mt-5"><BarList rows={sum.categories} currency={c} showOwed limit={10} empty="Add items with a cost to see how the budget splits." /></div>
        </div>
        <div className="bg-paper p-6 rounded-[3px] border border-primary/10">
          <h2 className="font-display text-3xl text-primary">Who has paid</h2>
          <p className="text-sm text-muted mt-1">From the "paid by" on each payment.</p>
          <div className="mt-5"><BarList rows={sum.payers.map(p => ({ name: p.name, paid: p.amount }))} currency={c} empty="Record payments to see who is covering what." /></div>
        </div>
        <div className="bg-paper p-6 rounded-[3px] border border-primary/10">
          <h2 className="font-display text-3xl text-primary">Money received</h2>
          <p className="text-sm text-muted mt-1">Gifts and contributions, by person.</p>
          <div className="mt-5"><BarList rows={sum.givers.map(p => ({ name: p.name, paid: p.amount }))} currency={c} empty="Record gifts and contributions below." /></div>
        </div>
      </section>

      {/* Expenses sheet */}
      <section className="bg-paper rounded-[3px] border border-primary/10">
        <div className="p-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-primary">Costs</h2>
            <p className="text-sm text-muted mt-1">Click any cell to edit. Open a row to record payments.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="inline-flex rounded-full border border-primary/15 p-0.5 text-xs">
              {(['all', 'owing', 'overdue', 'paid'] as const).map(f => (
                <button key={f} type="button" onClick={() => setFilter(f)} className={`px-3.5 py-1.5 rounded-full capitalize ${filter === f ? 'bg-primary text-white' : 'text-muted hover:text-primary'}`}>{f === 'owing' ? 'Still owing' : f}</button>
              ))}
            </div>
            <button type="button" className={pill} onClick={() => download('wedding-costs.csv', [
              ['Category', 'Item', 'Vendor', 'Estimate', 'Agreed cost', 'Paid', 'Balance', 'Due date', 'Days left', 'Status', 'Notes'],
              ...sum.rows.map(r => [r.item.category, r.item.name, r.item.vendor, r.item.estimate, r.item.cost, r.paid, r.balance, r.item.due_date, r.daysLeft, STATUS[r.status].label, r.item.notes]),
            ])}>Export CSV</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className="border-y border-primary/10 bg-soft/60 text-[10px] uppercase tracking-[0.12em] text-muted">
                <th className="py-3 pl-6 pr-2 font-normal w-8"></th>
                <th className="py-3 px-2 font-normal min-w-[10rem]">Category</th>
                <th className="py-3 px-2 font-normal min-w-[12rem]">Item · vendor</th>
                <th className="py-3 px-2 font-normal text-right w-28">Estimate</th>
                <th className="py-3 px-2 font-normal text-right min-w-[7.5rem]">Agreed cost</th>
                <th className="py-3 px-2 font-normal text-right w-28">Paid</th>
                <th className="py-3 px-2 font-normal text-right w-28">Balance</th>
                <th className="py-3 px-2 pr-6 font-normal min-w-[10rem]">Due · status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <ItemRow key={r.item.id} r={r} currency={c} open={open === r.item.id} people={people}
                  onToggle={() => setOpen(open === r.item.id ? null : r.item.id)} act={act} />
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={9} className="px-6 py-10 text-center text-sm text-muted">
                  {data.items.length ? 'No items match this filter.' : 'No costs yet. Add your first item below, or start from a list of typical wedding costs.'}
                </td></tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-primary/15 text-sm font-medium text-ink">
                <td colSpan={3} className="py-3 pl-6 text-[10px] uppercase tracking-[0.12em] text-muted font-normal">Totals (all items)</td>
                <td className="py-3 px-2 text-right tabular-nums">{money(sum.estimateTotal, c)}</td>
                <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap" title="Agreed cost where booked, otherwise the estimate">{money(sum.planned, c)}<span className="block text-[10px] uppercase tracking-[0.1em] text-muted font-normal">planned</span></td>
                <td className="py-3 px-2 text-right tabular-nums">{money(sum.spent, c)}</td>
                <td className="py-3 px-2 text-right tabular-nums">{money(sum.owed, c)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <AddItem act={act} empty={!data.items.length} />
      </section>

      {/* Name suggestions for "paid by" and "from", shared by every form on the tab */}
      <datalist id="budget-people">{['Bride', 'Groom', 'Couple', ...people].filter((v, k, a) => a.indexOf(v) === k).map(n => <option key={n} value={n} />)}</datalist>

      {/* Money received */}
      <IncomeSheet income={data.income} currency={c} act={act} people={people} />
    </div>
  )
}

function BudgetInput({ value, currency, onSave }: { value: number | null; currency: string; onSave: (v: string) => Promise<boolean> }) {
  const [v, setV] = useState(value === null ? '' : String(value))
  useEffect(() => { setV(value === null ? '' : String(value)) }, [value])
  const shown = v === '' ? '' : Number(v.replace(/[^0-9.]/g, '')).toLocaleString('en-GB')
  return (
    <div className="mt-1 flex items-baseline gap-1 font-display text-4xl sm:text-5xl md:text-6xl text-primary">
      <span>{currency}</span>
      <input style={{ width: `${Math.max(shown.length, 10) + 0.5}ch` }} className="bg-transparent max-w-full border-b border-dashed border-primary/25 focus:border-accent focus:outline-none tabular-nums placeholder:text-muted-light"
        inputMode="decimal" placeholder="Set budget" aria-label="Total budget" value={shown}
        onChange={e => setV(e.target.value.replace(/[^0-9.]/g, ''))}
        onBlur={() => { if (v !== (value === null ? '' : String(value))) onSave(v) }}
        onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
    </div>
  )
}

// A spreadsheet cell: edits locally, saves when you leave the cell (or press Enter).
function Cell({ value, onSave, type = 'text', align, placeholder, list, small, children }: {
  value: string; onSave: (v: string) => void; type?: 'text' | 'money' | 'date' | 'select'; align?: 'right'; placeholder?: string; list?: string; small?: boolean; children?: React.ReactNode
}) {
  const [v, setV] = useState(value)
  const [focused, setFocused] = useState(false)
  useEffect(() => { setV(value) }, [value])
  const commit = () => { setFocused(false); if (v !== value) onSave(v) }
  const cls = `${cell} ${align === 'right' ? 'text-right tabular-nums' : ''} ${small ? '!text-xs !text-muted !py-0.5' : ''}`
  if (type === 'select') return <select className={cls} value={v} onChange={e => { setV(e.target.value); onSave(e.target.value) }}>{children}</select>
  return (
    <input className={cls} type={type === 'date' ? 'date' : 'text'} inputMode={type === 'money' ? 'decimal' : undefined} placeholder={placeholder} list={list}
      onFocus={() => setFocused(true)}
      value={type === 'money' && v !== '' && !focused ? Number(v.replace(/[^0-9.]/g, '') || 0).toLocaleString('en-GB', { maximumFractionDigits: 2 }) : v}
      onChange={e => setV(type === 'money' ? e.target.value.replace(/[^0-9.]/g, '') : e.target.value)}
      onBlur={commit} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
  )
}

type RowData = ReturnType<typeof summarize>['rows'][number]

function ItemRow({ r, currency, open, onToggle, act, people }: {
  r: RowData; currency: string; open: boolean; onToggle: () => void; people: string[]
  act: (action: string, payload?: Record<string, any>) => Promise<boolean>
}) {
  const i = r.item
  const save = (patch: Partial<Item>) => act('item.update', { ...i, ...patch })
  const str = (n: number | null) => (n === null ? '' : String(n))
  return (
    <>
      <tr id={`item-${i.id}`} className={`border-b border-primary/[0.07] align-middle ${open ? 'bg-soft/40' : 'hover:bg-soft/30'}`}>
        <td className="pl-6 pr-2">
          <button type="button" onClick={onToggle} aria-expanded={open} aria-label={open ? 'Close payments' : 'Open payments'}
            className={`w-7 h-7 rounded-full border text-xs transition-transform ${open ? 'rotate-90 bg-primary border-primary text-cream' : 'border-primary/15 text-primary'}`}>›</button>
        </td>
        <td className="px-1 py-1"><Cell type="select" value={i.category} onSave={v => save({ category: v })}>
          {[...new Set([...BUDGET_CATEGORIES, i.category])].map(cat => <option key={cat}>{cat}</option>)}
        </Cell></td>
        <td className="px-1 py-1">
          <Cell value={i.name} onSave={v => v.trim() && save({ name: v })} />
          <Cell value={i.vendor || ''} small placeholder="Add vendor" onSave={v => save({ vendor: v })} />
        </td>
        <td className="px-1"><Cell type="money" align="right" value={str(i.estimate)} placeholder="0" onSave={v => save({ estimate: Number(v || 0) })} /></td>
        <td className="px-1"><Cell type="money" align="right" value={str(i.cost)} placeholder="Not booked" onSave={v => save({ cost: v === '' ? null : Number(v) })} /></td>
        <td className="px-2 text-right text-sm tabular-nums text-ink">{money(r.paid, currency)}</td>
        <td className={`px-2 text-right text-sm tabular-nums font-medium ${r.balance > 0 ? 'text-ink' : 'text-muted-light'}`}>{money(r.balance, currency)}{r.overpaid > 0 && <span className="block text-[10px] text-red-700 font-normal">{money(r.overpaid, currency)} overpaid</span>}</td>
        <td className="pl-1 pr-6 py-1">
          <Cell type="date" value={i.due_date || ''} onSave={v => save({ due_date: v || null })} />
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 pb-1">
            {r.status !== 'unpaid' && <StatusChip status={r.status} />}
            {r.balance > 0 && r.daysLeft !== null && <span className={`text-[11px] whitespace-nowrap ${r.status === 'overdue' ? 'text-red-700 font-medium' : 'text-muted'}`}>{r.daysLeft < 0 ? daysText(r.daysLeft) : r.daysLeft === 0 ? 'Due today' : `${daysText(r.daysLeft)} left`}</span>}
            {r.status === 'unpaid' && r.daysLeft === null && <StatusChip status="unpaid" />}
          </span>
        </td>
      </tr>
      {open && <tr className="bg-soft/40 border-b border-primary/10"><td colSpan={9} className="px-6 pb-6 pt-2"><Payments r={r} currency={currency} act={act} people={people} /></td></tr>}
    </>
  )
}

function Payments({ r, currency, act, people }: { r: RowData; currency: string; people: string[]; act: (action: string, payload?: Record<string, any>) => Promise<boolean> }) {
  const i = r.item
  const blank = { amount: '', paid_on: todayIso(), paid_by: '', note: '' }
  const [p, setP] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [notes, setNotes] = useState(i.notes || '')
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    if (await act('payment.create', { item_id: i.id, ...p })) setP(blank)
    setBusy(false)
  }
  return (
    <div className="grid lg:grid-cols-[1fr_20rem] gap-6">
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Payments for {i.name}</p>
        {i.payments.length === 0 ? <p className="mt-3 text-sm text-muted">No payments yet.</p> : (
          <ul className="mt-3 divide-y divide-primary/10 rounded-[3px] border border-primary/10 bg-paper">
            {i.payments.map(pay => (
              <li key={pay.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                <span className="tabular-nums font-medium text-ink w-32">{money(pay.amount, currency)}</span>
                <span className="text-muted w-28">{fmtDate(pay.paid_on)}</span>
                <span className="text-ink flex-1 min-w-24">{pay.paid_by || <span className="text-muted-light">Payer not recorded</span>}{pay.note && <span className="text-muted"> · {pay.note}</span>}</span>
                <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => confirm(`Delete this payment of ${money(pay.amount, currency)}?`) && act('payment.delete', { id: pay.id })}>Delete</button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={add} className="mt-4 grid sm:grid-cols-[8rem_10rem_1fr] gap-2 items-end">
          <label className="text-xs text-muted">Amount<input className="inp mt-1 !min-h-10 tabular-nums" inputMode="decimal" required placeholder={r.balance ? String(r.balance) : '0'} value={p.amount} onChange={e => setP({ ...p, amount: e.target.value.replace(/[^0-9.]/g, '') })} /></label>
          <label className="text-xs text-muted">Date paid<input className="inp mt-1 !min-h-10" type="date" required value={p.paid_on} onChange={e => setP({ ...p, paid_on: e.target.value })} /></label>
          <label className="text-xs text-muted">Paid by<input className="inp mt-1 !min-h-10" list="budget-people" placeholder="e.g. Bride, Groom's mum" value={p.paid_by} onChange={e => setP({ ...p, paid_by: e.target.value })} /></label>
          <label className="text-xs text-muted sm:col-span-2">Note (optional)<input className="inp mt-1 !min-h-10" placeholder="e.g. Deposit, bank transfer" value={p.note} onChange={e => setP({ ...p, note: e.target.value })} /></label>
          <div className="flex gap-2">
            {r.balance > 0 && <button type="button" className={pill} onClick={() => setP({ ...p, amount: String(r.balance) })}>Full balance</button>}
            <button className="btn !min-h-10 flex-1" disabled={busy || !p.amount}>{busy ? 'Saving…' : 'Add payment'}</button>
          </div>
        </form>
      </div>
      <div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Notes</p>
        <textarea className="inp mt-3 !min-h-28 text-sm" placeholder="Contract details, contact person, what is included…" value={notes}
          onChange={e => setNotes(e.target.value)} onBlur={() => notes !== (i.notes || '') && act('item.update', { ...i, notes })} />
        <button type="button" className="mt-4 text-xs text-red-700 hover:underline" onClick={() => confirm(`Delete "${i.name}" and its ${i.payments.length} payment(s)?`) && act('item.delete', { id: i.id })}>Delete this item</button>
      </div>
    </div>
  )
}

function AddItem({ act, empty }: { act: (action: string, payload?: Record<string, any>) => Promise<boolean>; empty: boolean }) {
  const blank = { category: 'Venue', name: '', vendor: '', estimate: '', due_date: '' }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    if (await act('item.create', { ...f, estimate: f.estimate || 0 })) setF({ ...blank, category: f.category })
    setBusy(false)
  }
  return (
    <form onSubmit={add} className="p-6 border-t border-primary/10 bg-soft/30">
      <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Add a cost</p>
      <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-[11rem_1fr_1fr_9rem_10rem_auto] gap-2 items-end">
        <select className="inp !min-h-10" aria-label="Category" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{BUDGET_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
        <input className="inp !min-h-10" aria-label="Item" required placeholder="Item, e.g. Photographer" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
        <input className="inp !min-h-10" aria-label="Vendor" placeholder="Vendor (optional)" value={f.vendor} onChange={e => setF({ ...f, vendor: e.target.value })} />
        <input className="inp !min-h-10 tabular-nums" aria-label="Estimate" inputMode="decimal" placeholder="Estimate" value={f.estimate} onChange={e => setF({ ...f, estimate: e.target.value.replace(/[^0-9.]/g, '') })} />
        <input className="inp !min-h-10" aria-label="Due date" type="date" title="Due date (optional)" value={f.due_date} onChange={e => setF({ ...f, due_date: e.target.value })} />
        <button className="btn !min-h-10" disabled={busy || !f.name.trim()}>{busy ? 'Adding…' : 'Add'}</button>
      </div>
      {empty && (
        <button type="button" className={`${pill} mt-4`} onClick={() => act('starter')}>Start with typical wedding costs</button>
      )}
    </form>
  )
}

function IncomeSheet({ income, currency, act, people }: { income: Income[]; currency: string; people: string[]; act: (action: string, payload?: Record<string, any>) => Promise<boolean> }) {
  const blank = { kind: 'gift', from_name: '', amount: '', received_on: todayIso(), note: '' }
  const [f, setF] = useState(blank)
  const [busy, setBusy] = useState(false)
  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    if (await act('income.create', f)) setF({ ...blank, kind: f.kind })
    setBusy(false)
  }
  const save = (row: Income, patch: Partial<Income>) => act('income.update', { ...row, ...patch })
  return (
    <section className="bg-paper rounded-[3px] border border-primary/10">
      <div className="p-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl text-primary">Money received</h2>
          <p className="text-sm text-muted mt-1">Cash gifts, and money family, friends or the two of you put towards the wedding.</p>
        </div>
        <button type="button" className={pill} onClick={() => download('wedding-money-received.csv', [
          ['Type', 'From', 'Amount', 'Date received', 'Note'],
          ...income.map(i => [i.kind === 'gift' ? 'Gift' : 'Contribution', i.from_name, i.amount, i.received_on, i.note]),
        ])}>Export CSV</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-y border-primary/10 bg-soft/60 text-[10px] uppercase tracking-[0.12em] text-muted">
              <th className="py-3 pl-6 pr-2 font-normal w-40">Type</th>
              <th className="py-3 px-2 font-normal">From</th>
              <th className="py-3 px-2 font-normal text-right w-36">Amount</th>
              <th className="py-3 px-2 font-normal w-40">Received</th>
              <th className="py-3 px-2 font-normal">Note</th>
              <th className="py-3 pr-6 w-16" />
            </tr>
          </thead>
          <tbody>
            {income.map(row => (
              <tr key={row.id} className="border-b border-primary/[0.07] hover:bg-soft/30">
                <td className="pl-5 pr-1 py-1"><Cell type="select" value={row.kind} onSave={v => save(row, { kind: v as Income['kind'] })}><option value="gift">Gift</option><option value="contribution">Contribution</option></Cell></td>
                <td className="px-1"><Cell value={row.from_name} list="budget-people" onSave={v => v.trim() && save(row, { from_name: v })} /></td>
                <td className="px-1"><Cell type="money" align="right" value={String(row.amount)} onSave={v => Number(v) > 0 && save(row, { amount: Number(v) })} /></td>
                <td className="px-1"><Cell type="date" value={row.received_on} onSave={v => v && save(row, { received_on: v })} /></td>
                <td className="px-1"><Cell value={row.note || ''} placeholder="Add note" onSave={v => save(row, { note: v })} /></td>
                <td className="pr-6 text-right"><button type="button" className="text-xs text-red-700 hover:underline" onClick={() => confirm(`Delete ${money(row.amount, currency)} from ${row.from_name}?`) && act('income.delete', { id: row.id })}>Delete</button></td>
              </tr>
            ))}
            {!income.length && <tr><td colSpan={6} className="px-6 py-8 text-center text-sm text-muted">Nothing recorded yet.</td></tr>}
          </tbody>
          {income.length > 0 && (
            <tfoot><tr className="border-t-2 border-primary/15 text-sm font-medium text-ink">
              <td colSpan={2} className="py-3 pl-6 text-[10px] uppercase tracking-[0.12em] text-muted font-normal">Total received</td>
              <td className="py-3 px-2 text-right tabular-nums">{money(income.reduce((s, i) => s + i.amount, 0), currency)}</td><td colSpan={3} />
            </tr></tfoot>
          )}
        </table>
      </div>
      <form onSubmit={add} className="p-6 border-t border-primary/10 bg-soft/30">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Record money received</p>
        <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-[9rem_1fr_9rem_10rem_1fr_auto] gap-2 items-end">
          <select className="inp !min-h-10" aria-label="Type" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}><option value="gift">Gift</option><option value="contribution">Contribution</option></select>
          <input className="inp !min-h-10" aria-label="From" list="budget-people" required placeholder="From, e.g. Aunt Kemi" value={f.from_name} onChange={e => setF({ ...f, from_name: e.target.value })} />
          <input className="inp !min-h-10 tabular-nums" aria-label="Amount" inputMode="decimal" required placeholder="Amount" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value.replace(/[^0-9.]/g, '') })} />
          <input className="inp !min-h-10" aria-label="Date received" type="date" required value={f.received_on} onChange={e => setF({ ...f, received_on: e.target.value })} />
          <input className="inp !min-h-10" aria-label="Note" placeholder="Note (optional)" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} />
          <button className="btn !min-h-10" disabled={busy || !f.from_name.trim() || !f.amount}>{busy ? 'Saving…' : 'Add'}</button>
        </div>
      </form>
    </section>
  )
}
