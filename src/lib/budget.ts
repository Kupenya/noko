// Pure budget maths, shared by the API (CSV) and the admin Budget tab.

export const BUDGET_CATEGORIES = [
  'Venue', 'Catering', 'Drinks', 'Cake', 'Attire', 'Hair & makeup', 'Rings', 'Photo & video',
  'Music & entertainment', 'Decor & flowers', 'Stationery', 'Transport', 'Accommodation', 'Souvenirs', 'Officiant', 'Other',
] as const

// "Add typical items" starter list.
export const STARTER_ITEMS: { category: string; name: string }[] = [
  { category: 'Venue', name: 'Reception venue' }, { category: 'Catering', name: 'Caterer' },
  { category: 'Drinks', name: 'Drinks & bar' }, { category: 'Cake', name: 'Wedding cake' },
  { category: 'Attire', name: "Bride's dress" }, { category: 'Attire', name: "Groom's outfit" },
  { category: 'Hair & makeup', name: 'Makeup artist' }, { category: 'Rings', name: 'Wedding rings' },
  { category: 'Photo & video', name: 'Photographer' }, { category: 'Photo & video', name: 'Videographer' },
  { category: 'Music & entertainment', name: 'DJ / band' }, { category: 'Music & entertainment', name: 'MC / host' },
  { category: 'Decor & flowers', name: 'Decorator' }, { category: 'Stationery', name: 'Invitations & programmes' },
  { category: 'Transport', name: 'Cars' }, { category: 'Souvenirs', name: 'Souvenirs' },
]

export type Payment = { id: number; item_id: number; amount: number; paid_on: string; paid_by: string | null; note: string | null }
export type Item = { id: number; category: string; name: string; vendor: string | null; estimate: number; cost: number | null; due_date: string | null; notes: string | null; payments: Payment[] }
export type Income = { id: number; kind: 'gift' | 'contribution'; from_name: string; amount: number; received_on: string; note: string | null }

export type ItemStatus = 'paid' | 'overdue' | 'due-soon' | 'part-paid' | 'unpaid' | 'nothing-due'

const round = (n: number) => Math.round(n * 100) / 100

// Today as YYYY-MM-DD in the viewer's time zone (dates are calendar days, not instants).
export function todayIso(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function daysBetween(fromIso: string, toIso: string) {
  const [a, b] = [fromIso, toIso].map(d => { const [y, m, day] = d.split('-').map(Number); return Date.UTC(y, m - 1, day) })
  return Math.round((b - a) / 86400000)
}

export function itemFigures(item: Item, today = todayIso()) {
  // The agreed cost once booked; until then the estimate is what is planned.
  const planned = item.cost ?? item.estimate
  const paid = round(item.payments.reduce((s, p) => s + p.amount, 0))
  const balance = round(Math.max(planned - paid, 0))
  const overpaid = round(Math.max(paid - planned, 0))
  const daysLeft = item.due_date ? daysBetween(today, item.due_date) : null
  const status: ItemStatus = planned === 0 && paid === 0 ? 'nothing-due'
    : balance === 0 ? 'paid'
    : daysLeft !== null && daysLeft < 0 ? 'overdue'
    : daysLeft !== null && daysLeft <= 14 ? 'due-soon'
    : paid > 0 ? 'part-paid' : 'unpaid'
  return { planned, paid, balance, overpaid, daysLeft, status }
}

export function summarize(items: Item[], income: Income[], budgetTotal: number | null, today = todayIso()) {
  const rows = items.map(item => ({ item, ...itemFigures(item, today) }))
  const sum = (f: (r: typeof rows[number]) => number) => round(rows.reduce((s, r) => s + f(r), 0))
  const planned = sum(r => r.planned)
  const spent = sum(r => r.paid)
  const owed = sum(r => r.balance)
  const overdue = sum(r => (r.status === 'overdue' ? r.balance : 0))
  const estimateTotal = round(items.reduce((s, i) => s + i.estimate, 0))
  const booked = items.filter(i => i.cost !== null)
  // Over/under the estimate, counted only for items with an agreed cost.
  const vsEstimate = round(booked.reduce((s, i) => s + (i.cost! - i.estimate), 0))
  const gifts = round(income.filter(i => i.kind === 'gift').reduce((s, i) => s + i.amount, 0))
  const contributions = round(income.filter(i => i.kind === 'contribution').reduce((s, i) => s + i.amount, 0))
  const received = round(gifts + contributions)

  const byCategory = new Map<string, { paid: number; owed: number }>()
  for (const r of rows) {
    const c = byCategory.get(r.item.category) || { paid: 0, owed: 0 }
    c.paid = round(c.paid + r.paid); c.owed = round(c.owed + r.balance)
    byCategory.set(r.item.category, c)
  }
  const categories = [...byCategory.entries()].map(([name, v]) => ({ name, ...v, total: round(v.paid + v.owed) }))
    .filter(c => c.total > 0).sort((a, b) => b.total - a.total)

  // Who has paid for things (payments' "paid by") and who has given money (income).
  const group = (pairs: [string, number][]) => {
    const m = new Map<string, number>()
    for (const [k, v] of pairs) { const key = k.trim() || 'Not recorded'; m.set(key, round((m.get(key) || 0) + v)) }
    return [...m.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount)
  }
  const payers = group(rows.flatMap(r => r.item.payments.map(p => [p.paid_by || '', p.amount] as [string, number])))
  const givers = group(income.map(i => [i.from_name, i.amount] as [string, number]))

  const upcoming = rows.filter(r => r.balance > 0 && r.item.due_date)
    .sort((a, b) => (a.item.due_date! < b.item.due_date! ? -1 : 1))

  return {
    rows, planned, spent, owed, overdue, estimateTotal, vsEstimate, gifts, contributions, received,
    budget: budgetTotal,
    leftInBudget: budgetTotal === null ? null : round(budgetTotal - planned),
    // Share of the planned cost that gifts and contributions received would cover.
    receivedCoverage: planned > 0 ? Math.min(received / planned, 9.99) : null,
    categories, payers, givers, upcoming,
  }
}

export function money(n: number, currency = '₦') {
  const sign = n < 0 ? '−' : ''
  return `${sign}${currency}${Math.abs(n).toLocaleString('en-GB', { maximumFractionDigits: 2 })}`
}

// Short form for chart labels: ₦1.2m, ₦350k.
export function moneyShort(n: number, currency = '₦') {
  const a = Math.abs(n)
  const v = a >= 1e9 ? `${+(a / 1e9).toFixed(1)}bn` : a >= 1e6 ? `${+(a / 1e6).toFixed(1)}m` : a >= 1e4 ? `${Math.round(a / 1e3)}k` : a.toLocaleString('en-GB', { maximumFractionDigits: 0 })
  return `${n < 0 ? '−' : ''}${currency}${v}`
}
