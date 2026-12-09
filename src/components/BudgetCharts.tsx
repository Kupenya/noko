'use client'

import { useState } from 'react'
import { money, moneyShort } from '@/lib/budget'

// Colours come from the couple's theme. "Owed" also carries a stripe, so the two
// series never rely on colour alone (some theme accents are pale on the page).
export const PAID_STYLE = { background: 'rgb(var(--c-primary))' }
export const OWED_STYLE = { background: 'repeating-linear-gradient(135deg, rgb(var(--c-accent)) 0 5px, rgb(var(--c-accent-light)) 5px 8px)' }

export function Swatch({ kind }: { kind: 'paid' | 'owed' }) {
  return <span className="inline-block w-3 h-3 rounded-[3px]" style={kind === 'paid' ? PAID_STYLE : OWED_STYLE} aria-hidden="true" />
}

type Row = { name: string; paid: number; owed?: number }

// Horizontal bars: one row per category or person, paid (solid) then owed (striped).
export function BarList({ rows, currency, showOwed = false, empty, limit = 8 }: {
  rows: Row[]; currency: string; showOwed?: boolean; empty: string; limit?: number
}) {
  const [tip, setTip] = useState<{ row: Row; x: number; y: number } | null>(null)
  // Anything past the limit folds into "Others" rather than inventing more bars.
  const shown = rows.length > limit
    ? [...rows.slice(0, limit - 1), rows.slice(limit - 1).reduce((o, r) => ({ name: `${rows.length - limit + 1} others`, paid: o.paid + r.paid, owed: (o.owed || 0) + (r.owed || 0) }), { name: '', paid: 0, owed: 0 } as Row)]
    : rows
  const max = Math.max(...shown.map(r => r.paid + (r.owed || 0)), 1)
  if (!shown.length) return <p className="text-sm text-muted py-6">{empty}</p>

  return (
    <div className="relative" onMouseLeave={() => setTip(null)}>
      <ul className="space-y-3">
        {shown.map(r => {
          const total = r.paid + (r.owed || 0)
          const show = (e: React.MouseEvent | React.FocusEvent) => {
            const box = (e.currentTarget as HTMLElement).closest('.relative')!.getBoundingClientRect()
            const own = (e.currentTarget as HTMLElement).getBoundingClientRect()
            const x = 'clientX' in e ? e.clientX - box.left : own.left - box.left + 40
            setTip({ row: r, x, y: own.top - box.top })
          }
          return (
            <li key={r.name} tabIndex={0} onMouseMove={show} onFocus={show} onBlur={() => setTip(null)}
              className="grid grid-cols-[minmax(0,9rem)_1fr_auto] sm:grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3 py-1 rounded outline-none focus-visible:ring-2 focus-visible:ring-accent/40 cursor-default">
              <span className="text-xs text-ink truncate" title={r.name}>{r.name}</span>
              <span className="flex h-3.5 gap-[2px]" style={{ width: `${Math.max((total / max) * 100, 1.5)}%` }}>
                {r.paid > 0 && <span className="h-full" style={{ ...PAID_STYLE, flexGrow: r.paid, borderRadius: showOwed && (r.owed || 0) > 0 ? '4px 0 0 4px' : 4 }} />}
                {showOwed && (r.owed || 0) > 0 && <span className="h-full" style={{ ...OWED_STYLE, flexGrow: r.owed, borderRadius: r.paid > 0 ? '0 4px 4px 0' : 4 }} />}
              </span>
              <span className="text-xs tabular-nums text-muted">{moneyShort(total, currency)}</span>
            </li>
          )
        })}
      </ul>
      {tip && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-[4px] bg-ink text-cream text-xs px-3 py-2 shadow-lg whitespace-nowrap"
          style={{ left: Math.min(Math.max(tip.x, 80), 9999), top: tip.y - 6 }}>
          <p className="font-medium">{tip.row.name}</p>
          {showOwed ? (
            <>
              <p className="mt-1 flex items-center gap-2"><Swatch kind="paid" /> Paid {money(tip.row.paid, currency)}</p>
              <p className="flex items-center gap-2"><Swatch kind="owed" /> Owed {money(tip.row.owed || 0, currency)}</p>
              <p className="mt-1 text-cream/70">Total {money(tip.row.paid + (tip.row.owed || 0), currency)}</p>
            </>
          ) : <p className="mt-1">{money(tip.row.paid, currency)}</p>}
        </div>
      )}
    </div>
  )
}

// One bar for the whole budget: spent, still owed, and what is left unplanned.
export function BudgetBar({ spent, owed, budget, currency }: { spent: number; owed: number; budget: number | null; currency: string }) {
  const planned = spent + owed
  const scale = Math.max(budget || 0, planned, 1)
  const over = budget !== null && planned > budget
  const left = budget !== null ? Math.max(budget - planned, 0) : 0
  const pct = (n: number) => `${(n / scale) * 100}%`
  return (
    <div>
      <div className="relative flex h-5 gap-[2px] rounded-[5px] bg-primary/[0.07] overflow-hidden" role="img"
        aria-label={`Spent ${money(spent, currency)}, still owed ${money(owed, currency)}${budget !== null ? `, budget ${money(budget, currency)}` : ''}`}>
        {spent > 0 && <span className="h-full" style={{ ...PAID_STYLE, width: pct(spent) }} title={`Spent ${money(spent, currency)}`} />}
        {owed > 0 && <span className="h-full" style={{ ...OWED_STYLE, width: pct(owed) }} title={`Still owed ${money(owed, currency)}`} />}
        {over && <span className="absolute inset-y-0 w-[2px] bg-red-700" style={{ left: pct(budget!) }} title="Your budget" />}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
        <span className="flex items-center gap-2"><Swatch kind="paid" /> Spent <b className="text-ink font-medium tabular-nums">{money(spent, currency)}</b></span>
        <span className="flex items-center gap-2"><Swatch kind="owed" /> Still owed <b className="text-ink font-medium tabular-nums">{money(owed, currency)}</b></span>
        {budget !== null && !over && <span className="flex items-center gap-2"><span className="inline-block w-3 h-3 rounded-[3px] bg-primary/[0.07] border border-primary/10" /> Not yet planned <b className="text-ink font-medium tabular-nums">{money(left, currency)}</b></span>}
        {over && <span className="flex items-center gap-2 text-red-700"><span aria-hidden="true">▲</span> Over budget by <b className="font-medium tabular-nums">{money(planned - budget!, currency)}</b></span>}
      </div>
    </div>
  )
}
