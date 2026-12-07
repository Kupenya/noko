'use client'

import { use, useEffect, useState } from 'react'

export default function ReservationAction({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise)
  const [token, setToken] = useState<string | null>(null)
  const [r, setR] = useState<any>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token')
    setToken(t)
    fetch(`/api/reservation-action?id=${encodeURIComponent(params.id)}&token=${encodeURIComponent(t || '')}`)
      .then(async res => { const b = await res.json(); res.ok ? setR(b.reservation) : setError(b.error || 'This link is invalid.') })
      .catch(() => setError('Could not load this reservation.'))
  }, [params.id])

  async function act(status: string) {
    setBusy(true)
    const res = await fetch('/api/reservation-action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: Number(params.id), token, status }) })
    const b = await res.json(); setBusy(false)
    if (!res.ok) return setError(b.error || 'Could not update.')
    setR({ ...r, status })
  }

  const label: Record<string, string> = { pending: 'Awaiting confirmation', confirmed: 'Confirmed', removed: 'Removed' }

  return (
    <main className="min-h-screen bg-primary flex items-center justify-center p-5">
      <div className="w-full max-w-md bg-cream p-7 md:p-9 rounded-[4px]">
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Gift reservation</p>
        {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : !r ? <p className="mt-4 text-sm text-muted">Loading…</p> : <>
          <h1 className="mt-2 font-display text-4xl text-primary">{r.item_name}</h1>
          <p className="text-accent-dark">{r.currency}{Number(r.item_price).toLocaleString()}</p>
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-muted">Guest name</dt><dd className="text-ink text-right">{r.guest_name || '—'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Shown publicly as</dt><dd className="text-ink text-right">{r.display_name}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Invitation link used</dt><dd className="text-ink text-right">{r.invitation_name ? `${r.invitation_name} (${r.invitation_code})` : 'None'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Reserved</dt><dd className="text-ink text-right">{new Date(r.created_at).toLocaleString('en-GB')}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Status</dt><dd className="text-primary font-bold text-right">{label[r.status] || r.status}</dd></div>
          </dl>
          <p className="mt-6 text-xs text-muted">Check that the transfer arrived before confirming. Removing it frees the gift on the website.</p>
          <div className="mt-4 flex gap-3">
            {r.status !== 'confirmed' && <button className="btn flex-1" disabled={busy} onClick={() => act('confirmed')}>Confirm payment</button>}
            {r.status !== 'removed' && <button className="flex-1 min-h-[48px] rounded-full border border-red-700/30 text-red-700 text-sm" disabled={busy} onClick={() => act('removed')}>Remove</button>}
          </div>
          <a href="/admin" className="block mt-5 text-center text-xs text-muted underline">Open dashboard</a>
        </>}
      </div>
    </main>
  )
}
