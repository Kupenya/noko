'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Modal from '@/components/Modal'

type Guest = {
  id: number; name: string; email?: string; guests: number; checked_in: number; checked_in_at: string | null; checked_in_by: string | null
  own_category: string | null; own_table: string | null; seat_no: string | null; category: string | null; table_no: string | null
  invitation_name: string | null; invitation_code: string | null
}

export const categoryBadge = (category: string | null, categories: string[]) => {
  if (!category) return 'bg-muted/10 text-muted'
  const i = categories.indexOf(category)
  return ['bg-accent text-white', 'bg-primary text-white', 'bg-soft text-primary border border-primary/15', 'bg-accent/15 text-accent-dark'][i < 0 ? 3 : Math.min(i, 3)]
}

export default function GuestList() {
  const [guests, setGuests] = useState<Guest[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [categoryText, setCategoryText] = useState('')
  const [doorKey, setDoorKey] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterStatus, setFilterStatus] = useState<'all' | 'in' | 'out'>('all')
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)
  const [confirmRegen, setConfirmRegen] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch('/api/admin/guests', { cache: 'no-store' })
    if (!r.ok) return
    const b = await r.json()
    setGuests(b.guests); setCategories(b.categories); setCategoryText(b.categories.join(', ')); setDoorKey(b.doorKey)
  }, [])

  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])

  async function put(body: any) {
    const r = await fetch('/api/admin/guests', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const b = await r.json().catch(() => ({}))
    if (!r.ok) setMessage({ title: 'Could not save', text: b.error || 'Please try again.' })
    return r.ok ? b : null
  }

  async function updateGuest(id: number, patch: any) {
    setGuests(gs => gs.map(g => g.id === id ? { ...g, ...patch } : g))
    if (await put({ id, ...patch })) load()
  }

  const doorUrl = doorKey && typeof window !== 'undefined' ? `${window.location.origin}/door#key=${doorKey}` : ''

  const summary = useMemo(() => {
    const by: Record<string, { total: number; inside: number }> = {}
    for (const g of guests) {
      const key = g.category || 'Unassigned'
      by[key] ??= { total: 0, inside: 0 }
      by[key].total += g.guests; by[key].inside += g.checked_in
    }
    return { total: guests.reduce((n, g) => n + g.guests, 0), inside: guests.reduce((n, g) => n + g.checked_in, 0), by }
  }, [guests])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return guests.filter(g =>
      (filterCategory === 'all' || (g.category || 'Unassigned') === filterCategory) &&
      (filterStatus === 'all' || (filterStatus === 'in' ? g.checked_in > 0 : g.checked_in < g.guests)) &&
      (!q || [g.name, g.email, g.invitation_name, g.invitation_code, g.table_no, g.seat_no].some(v => String(v || '').toLowerCase().includes(q))))
  }, [guests, search, filterCategory, filterStatus])

  function exportCsv() {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const header = ['Guest', 'Email', 'Invitation', 'Code', 'Category', 'Table', 'Seat', 'Party size', 'Checked in', 'Checked in at', 'Checked in by']
    const lines = guests.map(g => [g.name, g.email, g.invitation_name, g.invitation_code, g.category, g.table_no, g.seat_no, g.guests, g.checked_in, g.checked_in_at, g.checked_in_by])
    const blob = new Blob([[header, ...lines].map(l => l.map(esc).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'guest-list.csv'; a.click()
  }

  const chip = (active: boolean) => `px-3 py-1.5 rounded-full text-xs border transition-colors ${active ? 'bg-primary text-white border-primary' : 'border-primary/15 text-muted hover:text-primary'}`

  return (
    <div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-paper border border-primary/10 p-5 rounded-[4px]">
          <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Usher check-in link</p>
          {doorKey ? <>
            <p className="mt-2 text-sm text-muted">Send this to your ushers. Anyone with it can view the guest list and check people in, but cannot open the dashboard.</p>
            <input readOnly className="inp mt-3 text-xs" value={doorUrl} onFocus={e => e.target.select()} />
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn !min-h-10" onClick={() => { navigator.clipboard?.writeText(doorUrl); setMessage({ title: 'Link copied', text: 'Share it with your ushers on WhatsApp or SMS.' }) }}>Copy link</button>
              <button className="min-h-10 px-4 rounded-full border border-primary/15 text-xs" onClick={() => setConfirmRegen(true)}>New link</button>
              <button className="min-h-10 px-4 rounded-full border border-red-700/20 text-red-700 text-xs" onClick={async () => { const b = await put({ action: 'disable-door' }); if (b) setDoorKey(null) }}>Turn off</button>
            </div>
          </> : <>
            <p className="mt-2 text-sm text-muted">Create a private link for ushers to check guests in at the door from their phones.</p>
            <button className="btn mt-3" onClick={async () => { const b = await put({ action: 'regenerate-door-key' }); if (b) setDoorKey(b.doorKey) }}>Create usher link</button>
          </>}
        </div>
        <div className="bg-paper border border-primary/10 p-5 rounded-[4px]">
          <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Guest categories</p>
          <p className="mt-2 text-sm text-muted">Comma separated, most important first. Shown to ushers as badges.</p>
          <input className="inp mt-3" value={categoryText} onChange={e => setCategoryText(e.target.value)} placeholder="VVIP, VIP, Family, Regular" />
          <button className="btn mt-3 !min-h-10" onClick={async () => { const b = await put({ action: 'categories', categories: categoryText }); if (b) { setCategories(b.categories); setMessage({ title: 'Categories saved', text: b.categories.join(', ') }) } }}>Save categories</button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-paper border border-primary/10 p-4 rounded-[4px]"><p className="font-display text-3xl text-primary">{summary.inside}<span className="text-lg text-muted"> / {summary.total}</span></p><p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted">Checked in</p></div>
        {Object.entries(summary.by).map(([cat, v]) => (
          <div key={cat} className="bg-paper border border-primary/10 p-4 rounded-[4px]"><p className="font-display text-3xl text-primary">{v.inside}<span className="text-lg text-muted"> / {v.total}</span></p><p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted">{cat}</p></div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2 items-center">
        <input className="inp !w-auto min-w-[220px]" placeholder="Search guest, invitation, table" value={search} onChange={e => setSearch(e.target.value)} />
        <button className={chip(filterCategory === 'all')} onClick={() => setFilterCategory('all')}>All</button>
        {[...categories, 'Unassigned'].map(c => <button key={c} className={chip(filterCategory === c)} onClick={() => setFilterCategory(c)}>{c}</button>)}
        <span className="w-px h-6 bg-primary/10 mx-1" />
        <button className={chip(filterStatus === 'out')} onClick={() => setFilterStatus(filterStatus === 'out' ? 'all' : 'out')}>Not arrived</button>
        <button className={chip(filterStatus === 'in')} onClick={() => setFilterStatus(filterStatus === 'in' ? 'all' : 'in')}>Arrived</button>
        <button className="ml-auto btn !bg-paper !text-primary !border !border-primary/20 !min-h-10" onClick={exportCsv} disabled={!guests.length}>Export CSV</button>
      </div>

      <div className="mt-4 overflow-x-auto bg-paper border border-primary/10 rounded-[4px]">
        <table className="w-full text-sm min-w-[860px]">
          <thead><tr className="text-left text-[10px] uppercase tracking-[0.12em] text-muted border-b border-primary/10">
            <th className="p-3 font-normal">Guest</th><th className="p-3 font-normal">Invitation</th><th className="p-3 font-normal">Category</th><th className="p-3 font-normal">Table</th><th className="p-3 font-normal">Seat</th><th className="p-3 font-normal">Arrived</th>
          </tr></thead>
          <tbody>
            {shown.map(g => (
              <tr key={g.id} className="border-t border-primary/10 align-top">
                <td className="p-3"><p className="text-ink">{g.name}</p><p className="text-xs text-muted break-all">{g.email}</p></td>
                <td className="p-3"><p className="text-ink">{g.invitation_name || '—'}</p><p className="text-xs text-accent-dark">{g.invitation_code}</p></td>
                <td className="p-3">
                  <select className="inp !py-1.5 !w-32 text-xs" value={g.own_category || ''} onChange={e => updateGuest(g.id, { category: e.target.value, own_category: e.target.value || null })}>
                    <option value="">{g.category && !g.own_category ? `${g.category} (from invite)` : 'Not set'}</option>
                    {categories.map(c => <option key={c}>{c}</option>)}
                  </select>
                </td>
                <td className="p-3"><input className="inp !py-1.5 !w-24 text-xs" defaultValue={g.own_table || ''} placeholder={g.table_no || ''} onBlur={e => e.target.value !== (g.own_table || '') && updateGuest(g.id, { table_no: e.target.value, own_table: e.target.value || null })} /></td>
                <td className="p-3"><input className="inp !py-1.5 !w-20 text-xs" defaultValue={g.seat_no || ''} onBlur={e => e.target.value !== (g.seat_no || '') && updateGuest(g.id, { seat_no: e.target.value })} /></td>
                <td className="p-3 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <button className="w-8 h-8 rounded-full border border-primary/15 disabled:opacity-30" disabled={g.checked_in <= 0} onClick={() => updateGuest(g.id, { checkedIn: g.checked_in - 1, checked_in: g.checked_in - 1 })}>−</button>
                    <span className={`min-w-14 text-center ${g.checked_in >= g.guests ? 'text-primary font-bold' : g.checked_in ? 'text-accent-dark' : 'text-muted'}`}>{g.checked_in} / {g.guests}</span>
                    <button className="w-8 h-8 rounded-full border border-primary/15 disabled:opacity-30" disabled={g.checked_in >= g.guests} onClick={() => updateGuest(g.id, { checkedIn: g.checked_in + 1, checked_in: g.checked_in + 1 })}>+</button>
                  </div>
                  {g.checked_in_at && <p className="mt-1 text-[11px] text-muted">{new Date(g.checked_in_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}{g.checked_in_by ? ` · ${g.checked_in_by}` : ''}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="text-center text-sm text-muted py-10">{guests.length ? 'No guests match these filters.' : 'Guests appear here once they RSVP as attending.'}</p>}
      </div>

      {confirmRegen && <Modal open title="Create a new usher link?" message="The current link will stop working immediately. Send the new one to your ushers." confirmLabel="Create new link" danger onConfirm={async () => { setConfirmRegen(false); const b = await put({ action: 'regenerate-door-key' }); if (b) setDoorKey(b.doorKey) }} onClose={() => setConfirmRegen(false)} />}
      {message && <Modal open title={message.title} message={message.text} confirmLabel="Done" onClose={() => setMessage(null)} />}
    </div>
  )
}
