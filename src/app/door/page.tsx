'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { categoryBadge } from '@/components/GuestList'

type Guest = {
  id: number; name: string; guests: number; checked_in: number; checked_in_at: string | null; checked_in_by: string | null
  category: string | null; table_no: string | null; seat_no: string | null; invitation_name: string | null; invitation_code: string | null
}

const KEY_STORE = 'door-key'
const USHER_STORE = 'door-usher'

export default function DoorPage() {
  const [key, setKey] = useState<string | null>(null)
  const [usher, setUsher] = useState('')
  const [usherDraft, setUsherDraft] = useState('')
  const [guests, setGuests] = useState<Guest[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState<'out' | 'in' | 'all'>('out')
  const [busy, setBusy] = useState<number | null>(null)

  // The key arrives in the URL hash (never sent to the server in logs), then is remembered on this phone.
  useEffect(() => {
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('key')
    if (fromHash) { localStorage.setItem(KEY_STORE, fromHash); history.replaceState(null, '', '/door') }
    setKey(fromHash || localStorage.getItem(KEY_STORE))
    setUsher(localStorage.getItem(USHER_STORE) || '')
    setLoaded(true)
  }, [])

  const load = useCallback(async () => {
    if (!key) return
    const r = await fetch('/api/door', { headers: { 'x-door-key': key }, cache: 'no-store' }).catch(() => null)
    if (!r) return setError('No connection. Showing the last loaded list.')
    const b = await r.json()
    if (!r.ok) { setError(b.error || 'Could not load the guest list.'); if (r.status === 401) setGuests([]); return }
    setError(''); setGuests(b.guests); setCategories(b.categories)
  }, [key])

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [load])

  async function setArrived(g: Guest, count: number) {
    setBusy(g.id)
    setGuests(gs => gs.map(x => x.id === g.id ? { ...x, checked_in: count } : x))
    const r = await fetch('/api/door', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-door-key': key! }, body: JSON.stringify({ id: g.id, checkedIn: count, usher }) }).catch(() => null)
    setBusy(null)
    if (!r || !r.ok) setError('That check-in did not save. Check your connection and try again.')
    load()
  }

  const totals = useMemo(() => ({ total: guests.reduce((n, g) => n + g.guests, 0), inside: guests.reduce((n, g) => n + g.checked_in, 0) }), [guests])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return guests
      .filter(g => (category === 'all' || (g.category || 'Unassigned') === category)
        && (status === 'all' || (status === 'in' ? g.checked_in > 0 : g.checked_in < g.guests))
        && (!q || [g.name, g.invitation_name, g.invitation_code, g.table_no].some(v => String(v || '').toLowerCase().includes(q))))
      .sort((a, b) => {
        const rank = (c: string | null) => { const i = c ? categories.indexOf(c) : -1; return i < 0 ? 99 : i }
        return rank(a.category) - rank(b.category) || a.name.localeCompare(b.name)
      })
  }, [guests, search, category, status, categories])

  if (!loaded) return null

  if (!key) return (
    <main className="min-h-screen bg-primary flex items-center justify-center p-6 text-center text-cream">
      <div><p className="font-display text-4xl">Guest check-in</p><p className="mt-3 text-sm opacity-75">Open the usher link the couple sent you to begin.</p></div>
    </main>
  )

  if (!usher) return (
    <main className="min-h-screen bg-primary flex items-center justify-center p-6">
      <form className="w-full max-w-sm bg-cream p-7 rounded-[4px]" onSubmit={e => { e.preventDefault(); const n = usherDraft.trim(); if (n) { localStorage.setItem(USHER_STORE, n); setUsher(n) } }}>
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Usher sign-in</p>
        <h1 className="mt-2 font-display text-4xl text-primary">What&apos;s your name?</h1>
        <p className="mt-2 text-sm text-muted">It is recorded next to each guest you check in.</p>
        <input className="inp mt-5" autoFocus value={usherDraft} onChange={e => setUsherDraft(e.target.value)} placeholder="e.g. Chioma" />
        <button className="btn w-full mt-4">Start checking in</button>
      </form>
    </main>
  )

  const chip = (active: boolean) => `shrink-0 px-3.5 py-2 rounded-full text-xs border ${active ? 'bg-primary text-white border-primary' : 'bg-paper border-primary/15 text-muted'}`

  return (
    <main className="min-h-screen bg-cream pb-16">
      <header className="sticky top-0 z-10 bg-primary text-cream px-4 pt-4 pb-3 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-accent-pale">Guest check-in</p>
            <p className="font-display text-3xl leading-tight">{totals.inside} <span className="text-lg opacity-70">of {totals.total} arrived</span></p>
          </div>
          <button className="text-[11px] underline opacity-80" onClick={() => { localStorage.removeItem(USHER_STORE); setUsher('') }}>{usher} · change</button>
        </div>
        <input className="inp mt-3 !bg-paper text-base" type="search" placeholder="Search name, invitation or table" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button className={chip(status === 'out')} onClick={() => setStatus('out')}>Not arrived</button>
          <button className={chip(status === 'in')} onClick={() => setStatus('in')}>Arrived</button>
          <button className={chip(status === 'all')} onClick={() => setStatus('all')}>Everyone</button>
          <span className="w-px bg-white/20 shrink-0" />
          <button className={chip(category === 'all')} onClick={() => setCategory('all')}>All</button>
          {[...categories, 'Unassigned'].map(c => <button key={c} className={chip(category === c)} onClick={() => setCategory(c)}>{c}</button>)}
        </div>
      </header>

      {error && <p className="mx-4 mt-4 p-3 rounded-[4px] bg-red-700/10 text-sm text-red-800">{error}</p>}

      <div className="px-4 mt-4 space-y-3 max-w-2xl mx-auto">
        {shown.map(g => {
          const done = g.checked_in >= g.guests
          return (
            <article key={g.id} className={`bg-paper border rounded-[6px] p-4 ${done ? 'border-primary/30' : 'border-primary/10'}`}>
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-display text-2xl text-primary leading-tight">{g.name}</p>
                    {g.category && <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase tracking-[0.1em] ${categoryBadge(g.category, categories)}`}>{g.category}</span>}
                  </div>
                  {g.invitation_name && g.invitation_name !== g.name && <p className="text-xs text-muted mt-0.5">Invited as {g.invitation_name}</p>}
                  <p className="mt-2 text-sm text-ink">
                    {g.table_no ? <>Table <b>{g.table_no}</b></> : <span className="text-muted">No table</span>}
                    {g.seat_no && <> · Seat <b>{g.seat_no}</b></>}
                    <span className="text-muted"> · Party of {g.guests}</span>
                  </p>
                </div>
                <p className={`text-right text-sm ${done ? 'text-primary font-bold' : 'text-muted'}`}>{g.checked_in}/{g.guests}<br /><span className="text-[10px] uppercase tracking-[0.1em] font-normal">{done ? 'Arrived' : g.checked_in ? 'Partly' : 'Expected'}</span></p>
              </div>
              <div className="mt-3 flex gap-2">
                {!done && <button className="btn flex-1 !min-h-12" disabled={busy === g.id} onClick={() => setArrived(g, g.guests)}>{g.guests > 1 ? `Check in all ${g.guests}` : 'Check in'}</button>}
                {!done && g.guests > 1 && <button className="min-h-12 px-4 rounded-full border border-primary/20 text-primary text-sm" disabled={busy === g.id} onClick={() => setArrived(g, g.checked_in + 1)}>+1</button>}
                {g.checked_in > 0 && <button className={`min-h-12 px-4 rounded-full border border-primary/15 text-muted text-sm ${done ? 'flex-1' : ''}`} disabled={busy === g.id} onClick={() => setArrived(g, g.checked_in - 1)}>Undo one</button>}
              </div>
              {g.checked_in_at && <p className="mt-2 text-[11px] text-muted">Checked in {new Date(g.checked_in_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}{g.checked_in_by ? ` by ${g.checked_in_by}` : ''}</p>}
            </article>
          )
        })}
        {!shown.length && !error && <p className="text-center text-sm text-muted py-12">{search ? 'Nobody matches that search. They may not be on the guest list.' : 'Nobody here.'}</p>}
      </div>
    </main>
  )
}
