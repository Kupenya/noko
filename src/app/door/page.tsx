'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { categoryBadge } from '@/components/GuestList'
import dynamic from 'next/dynamic'

// Loaded only when an usher taps "Scan pass", keeping the page light on weak venue signal.
const QrScanner = dynamic(() => import('@/components/QrScanner'), { ssr: false })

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
  const [codeDraft, setCodeDraft] = useState('')
  const [codeError, setCodeError] = useState('')
  const [scanning, setScanning] = useState(false)
  const [scanned, setScanned] = useState<{ guest?: Guest; error?: string } | null>(null)

  // Ushers type the code the couple gave them; it is remembered on this phone until it changes.
  useEffect(() => {
    setKey(localStorage.getItem(KEY_STORE))
    setUsher(localStorage.getItem(USHER_STORE) || '')
    setLoaded(true)
  }, [])

  async function enterCode(e: React.FormEvent) {
    e.preventDefault(); setCodeError('')
    const code = codeDraft.trim()
    const r = await fetch('/api/door', { headers: { 'x-door-key': code }, cache: 'no-store' }).catch(() => null)
    if (!r) return setCodeError('No connection. Try again.')
    if (!r.ok) return setCodeError('That code is not right. Check with the couple.')
    localStorage.setItem(KEY_STORE, code); setKey(code)
  }

  function signOut() {
    localStorage.removeItem(KEY_STORE); setKey(null); setGuests([]); setCodeDraft('')
  }

  async function lookUp(text: string) {
    setScanning(false)
    const r = await fetch('/api/door/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-door-key': key! }, body: JSON.stringify({ text }) }).catch(() => null)
    if (!r) return setScanned({ error: 'No connection. Try again.' })
    const b = await r.json()
    setScanned(r.ok ? { guest: b.guest } : { error: b.error || 'Could not read this pass.' })
  }

  const load = useCallback(async () => {
    if (!key) return
    const r = await fetch('/api/door', { headers: { 'x-door-key': key }, cache: 'no-store' }).catch(() => null)
    if (!r) return setError('No connection. Showing the last loaded list.')
    const b = await r.json()
    if (!r.ok) { if (r.status === 401) { signOut(); setCodeError(b.error || 'Your usher code is no longer valid.') } else setError(b.error || 'Could not load the guest list.'); return }
    setError(''); setGuests(b.guests); setCategories(b.categories)
  }, [key])

  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t) }, [load])

  async function setArrived(g: Guest, count: number) {
    setBusy(g.id)
    setGuests(gs => gs.map(x => x.id === g.id ? { ...x, checked_in: count } : x))
    setScanned(sc => sc?.guest?.id === g.id ? { guest: { ...sc.guest, checked_in: count, checked_in_by: usher, checked_in_at: sc.guest.checked_in_at || new Date().toISOString() } } : sc)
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
    <main className="min-h-screen bg-primary flex items-center justify-center p-6">
      <form className="w-full max-w-sm bg-cream p-7 rounded-[4px]" onSubmit={enterCode}>
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Ushers only</p>
        <h1 className="mt-2 font-display text-4xl text-primary">Guest check-in</h1>
        <p className="mt-2 text-sm text-muted">Enter the usher code the couple gave you.</p>
        <input className="inp mt-5 text-center text-xl tracking-[0.3em] uppercase" autoFocus autoCapitalize="characters" autoComplete="off" value={codeDraft} onChange={e => setCodeDraft(e.target.value)} placeholder="XXXX-XXXX" />
        {codeError && <p className="mt-3 text-sm text-red-700">{codeError}</p>}
        <button className="btn w-full mt-4">Continue</button>
      </form>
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
            <p className="font-display text-2xl leading-tight">{usher ? `Hi, ${usher}` : 'Check-in'}</p>
          </div>
          <div className="text-right">
            <button className="block text-[11px] underline opacity-80 ml-auto" onClick={() => { localStorage.removeItem(USHER_STORE); setUsher('') }}>{usher} · change</button>
            <button className="block text-[11px] underline opacity-60 ml-auto mt-1" onClick={signOut}>Sign out</button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-[4px] bg-white/10 py-2"><p className="font-display text-2xl leading-none">{totals.total}</p><p className="text-[9px] uppercase tracking-[0.14em] opacity-70 mt-1">Expected</p></div>
          <div className="rounded-[4px] bg-white/10 py-2"><p className="font-display text-2xl leading-none">{totals.inside}</p><p className="text-[9px] uppercase tracking-[0.14em] opacity-70 mt-1">Arrived</p></div>
          <div className="rounded-[4px] bg-white/10 py-2"><p className="font-display text-2xl leading-none">{totals.total - totals.inside}</p><p className="text-[9px] uppercase tracking-[0.14em] opacity-70 mt-1">Not yet</p></div>
        </div>
        <button className="mt-3 w-full min-h-14 rounded-full bg-accent text-white text-sm font-bold uppercase tracking-[0.16em] shadow-lg" onClick={() => { setScanned(null); setScanning(true) }}>Scan pass</button>
        <input className="inp mt-3 !bg-paper text-base" type="search"  placeholder="No pass? Search name, invitation or table" value={search} onChange={e => setSearch(e.target.value)} />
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

      {scanning && <QrScanner onResult={lookUp} onClose={() => setScanning(false)} />}
      {scanned && <ScanResult result={scanned} categories={categories} busy={busy} onCheckIn={setArrived} onClose={() => setScanned(null)} onScanNext={() => { setScanned(null); setScanning(true) }} />}
    </main>
  )
}

function ScanResult({ result, categories, busy, onCheckIn, onClose, onScanNext }: {
  result: { guest?: Guest; error?: string }; categories: string[]; busy: number | null
  onCheckIn: (g: Guest, count: number) => void; onClose: () => void; onScanNext: () => void
}) {
  const g = result.guest
  const full = !!g && g.checked_in >= g.guests
  const time = (v: string | null) => v ? new Date(v).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''
  const tone = !g ? 'bg-red-700' : full ? 'bg-red-700' : 'bg-primary'
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="w-full sm:max-w-md bg-cream rounded-t-[20px] sm:rounded-[6px] overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className={`${tone} text-white px-6 py-5 text-center`}>
          <p className="text-xs uppercase tracking-[0.24em] font-bold">{!g ? 'Not valid' : full ? 'Already checked in' : g.checked_in ? 'Partly checked in' : 'Valid pass'}</p>
          {g && full && <p className="mt-1 text-sm">at {time(g.checked_in_at)}{g.checked_in_by ? ` by ${g.checked_in_by}` : ''}. This pass may have been shared.</p>}
        </div>
        <div className="p-6">
          {!g ? <p className="text-sm text-ink">{result.error}</p> : <>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-display text-3xl text-primary leading-tight">{g.name}</p>
              {g.category && <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase tracking-[0.1em] ${categoryBadge(g.category, categories)}`}>{g.category}</span>}
            </div>
            {g.invitation_name && g.invitation_name !== g.name && <p className="text-sm text-muted mt-1">Invited by {g.invitation_name}</p>}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="bg-paper rounded-[4px] py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-muted">Table</p><p className="font-display text-2xl text-primary">{g.table_no || '—'}</p></div>
              <div className="bg-paper rounded-[4px] py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-muted">Seat</p><p className="font-display text-2xl text-primary">{g.seat_no || '—'}</p></div>
              <div className="bg-paper rounded-[4px] py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-muted">Arrived</p><p className="font-display text-2xl text-primary">{g.checked_in}/{g.guests}</p></div>
            </div>
            <div className="mt-5 flex gap-2">
              {!full && <button className="btn flex-1 !min-h-14" disabled={busy === g.id} onClick={() => onCheckIn(g, g.guests)}>{g.guests - g.checked_in > 1 ? `Check in ${g.guests - g.checked_in}` : 'Check in'}</button>}
              {!full && g.guests - g.checked_in > 1 && <button className="min-h-14 px-5 rounded-full border border-primary/20 text-primary" disabled={busy === g.id} onClick={() => onCheckIn(g, g.checked_in + 1)}>+1</button>}
            </div>
          </>}
          <div className="mt-3 flex gap-2">
            <button className="flex-1 min-h-12 rounded-full bg-accent text-white text-sm font-bold" onClick={onScanNext}>Scan next</button>
            <button className="flex-1 min-h-12 rounded-full border border-primary/15 text-muted text-sm" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  )
}
