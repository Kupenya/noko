'use client'

import { useEffect, useMemo, useState } from 'react'
import Modal from '@/components/Modal'

const fmt = (value: string) => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function statusOf(row: any) {
  if (row.status === 'revoked') return { label: 'Revoked', cls: 'bg-red-700/10 text-red-700' }
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) return { label: 'Expired', cls: 'bg-muted/10 text-muted' }
  if (row.seats_claimed >= row.allowed_guests) return { label: 'Full', cls: 'bg-accent/15 text-accent-dark' }
  return { label: 'Active', cls: 'bg-primary/10 text-primary' }
}

export default function InvitationsManager() {
  const [rows, setRows] = useState<any[]>([])
  const [householdName, setHouseholdName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [allowedGuests, setAllowedGuests] = useState(1)
  const [expiresAt, setExpiresAt] = useState('')
  const [category, setCategory] = useState('')
  const [tableNo, setTableNo] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [editing, setEditing] = useState<{ id: number; seats: number; category: string; tableNo: string } | null>(null)
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)

  async function load() {
    const r = await fetch('/api/admin/invitations')
    if (r.ok) setRows((await r.json()).rows || [])
  }

  useEffect(() => {
    load()
    fetch('/api/admin/guests').then(r => r.ok ? r.json() : null).then(b => b && setCategories(b.categories || []))
  }, [])

  async function createInvitation() {
    setBusy(true)
    const r = await fetch('/api/admin/invitations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ householdName, email, phone, allowedGuests, expiresAt: expiresAt || null, category, tableNo }) })
    const b = await r.json(); setBusy(false)
    if (!r.ok) return setMessage({ title: 'Could not create invitation', text: b.error || 'Please try again.' })
    setHouseholdName(''); setEmail(''); setPhone(''); setAllowedGuests(1); setExpiresAt(''); setCategory(''); setTableNo('')
    await load()
    setMessage({ title: 'Invitation created', text: `Unique code: ${b.invitation.code} (${b.invitation.allowed_guests} seat${b.invitation.allowed_guests > 1 ? 's' : ''})` })
  }

  async function update(id: number, data: { status?: string; allowedGuests?: number; category?: string; tableNo?: string }) {
    const r = await fetch('/api/admin/invitations', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...data }) })
    if (!r.ok) setMessage({ title: 'Could not update invitation', text: (await r.json()).error || 'Please try again.' })
    await load()
  }

  function invitationUrl(code: string) {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    return `${origin}/#rsvp?code=${encodeURIComponent(code)}`
  }

  function share(row: any) {
    const url = invitationUrl(row.code)
    const text = `Hello ${row.household_name}, please RSVP using your invitation: ${url}`
    window.open(`https://wa.me/${String(row.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  function exportCsv() {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const header = ['Invitation', 'Code', 'Seats', 'Seats claimed', 'Seats unclaimed', 'Status', 'Registered name', 'Registered email', 'Response', 'Guests', 'Registered at']
    const lines = rows.flatMap(row => {
      const base = [row.household_name, row.code, row.allowed_guests, row.seats_claimed, Math.max(row.allowed_guests - row.seats_claimed, 0), statusOf(row).label]
      if (!row.rsvps.length) return [[...base, '', '', '', '', '']]
      return row.rsvps.map((r: any) => [...base, r.name, r.email, r.attending ? 'Attending' : 'Declined', r.guests, r.created_at])
    })
    const blob = new Blob([[header, ...lines].map(l => l.map(esc).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'invitations.csv'; a.click()
  }

  const live = rows.filter(r => r.status !== 'revoked')
  const totals = {
    issued: live.reduce((n, r) => n + r.allowed_guests, 0),
    claimed: live.reduce((n, r) => n + Math.min(r.seats_claimed, r.allowed_guests), 0),
    responses: rows.reduce((n, r) => n + r.rsvps.length, 0),
  }

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(row => [row.household_name, row.code, row.email, row.phone, ...row.rsvps.flatMap((r: any) => [r.name, r.email])].some(v => String(v || '').toLowerCase().includes(q)))
  }, [rows, search])

  const stat = (label: string, value: number) => <div className="bg-paper border border-primary/10 p-4 rounded-[4px]"><p className="font-display text-3xl text-primary">{value}</p><p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted">{label}</p></div>

  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {stat('Seats issued', totals.issued)}{stat('Seats claimed', totals.claimed)}{stat('Seats unclaimed', totals.issued - totals.claimed)}{stat('People registered', totals.responses)}
      </div>

      <div className="bg-paper border border-primary/10 p-5 md:p-6 rounded-[4px]">
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Create invitation</p>
        <div className="grid md:grid-cols-2 gap-4 mt-5">
          <label><span className="text-xs text-muted">Guest, household or group name</span><input className="inp mt-2" value={householdName} onChange={e => setHouseholdName(e.target.value)} placeholder="e.g. The Okafor family, Groom's office" /></label>
          <label><span className="text-xs text-muted">Seats (how many people can use this code)</span><input className="inp mt-2" type="number" min={1} max={1000} value={allowedGuests} onChange={e => setAllowedGuests(Number(e.target.value))} /></label>
          <label><span className="text-xs text-muted">Email (optional)</span><input className="inp mt-2" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="guest@example.com" /></label>
          <label><span className="text-xs text-muted">WhatsApp number (optional)</span><input className="inp mt-2" value={phone} onChange={e => setPhone(e.target.value)} placeholder="2348012345678" /></label>
          <label><span className="text-xs text-muted">Guest category (applies to everyone on this code)</span><select className="inp mt-2" value={category} onChange={e => setCategory(e.target.value)}><option value="">Not set</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          <label><span className="text-xs text-muted">Table (optional)</span><input className="inp mt-2" value={tableNo} onChange={e => setTableNo(e.target.value)} placeholder="e.g. 4 or High table" /></label>
          <label className="md:col-span-2"><span className="text-xs text-muted">RSVP deadline (optional)</span><input className="inp mt-2" type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} /></label>
        </div>
        <button className="btn mt-5" disabled={busy} onClick={createInvitation}>{busy ? 'Creating…' : 'Generate invitation'}</button>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 items-center">
        <input className="inp !w-auto min-w-[240px]" placeholder="Search name, code or registered guest" value={search} onChange={e => setSearch(e.target.value)} />
        <button className="btn !bg-paper !text-primary !border !border-primary/20" onClick={exportCsv} disabled={!rows.length}>Export CSV</button>
      </div>

      <div className="mt-4 space-y-3">
        {shown.map(row => {
          const status = statusOf(row)
          const claimed = row.seats_claimed
          const unclaimed = Math.max(row.allowed_guests - claimed, 0)
          const pct = Math.min(100, Math.round((claimed / row.allowed_guests) * 100))
          const open = !!expanded[row.id]
          return (
            <article key={row.id} className="bg-paper border border-primary/10 p-4 rounded-[4px]">
              <div className="flex flex-col md:flex-row md:items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-display text-xl text-primary">{row.household_name}</p>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase tracking-[0.12em] ${status.cls}`}>{status.label}</span>
                  </div>
                  <p className="mt-1 text-xs uppercase tracking-[0.16em] text-accent-dark">Code {row.code}{row.category ? ` · ${row.category}` : ''}{row.table_no ? ` · Table ${row.table_no}` : ''}</p>
                  <div className="mt-3 max-w-md">
                    <div className="h-2 rounded-full bg-soft overflow-hidden"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
                    <p className="mt-1.5 text-xs text-muted"><b className="text-ink">{claimed}</b> claimed · <b className="text-ink">{unclaimed}</b> unclaimed · {row.allowed_guests} seat{row.allowed_guests > 1 ? 's' : ''} total</p>
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button className="min-h-10 px-4 rounded-full border border-primary/15 text-xs" onClick={() => { navigator.clipboard?.writeText(invitationUrl(row.code)); setMessage({ title: 'Link copied', text: 'The personalized invitation link is ready to send.' }) }}>Copy link</button>
                  {row.phone && <button className="min-h-10 px-4 rounded-full bg-primary text-white text-xs" onClick={() => share(row)}>WhatsApp</button>}
                  <button className="min-h-10 px-4 rounded-full border border-primary/15 text-xs" onClick={() => setEditing({ id: row.id, seats: row.allowed_guests, category: row.category || '', tableNo: row.table_no || '' })}>Edit</button>
                  {row.status === 'revoked'
                    ? <button className="min-h-10 px-4 rounded-full border border-primary/15 text-xs" onClick={() => update(row.id, { status: 'active' })}>Reactivate</button>
                    : <button className="min-h-10 px-4 rounded-full border border-red-700/20 text-red-700 text-xs" onClick={() => update(row.id, { status: 'revoked' })}>Revoke</button>}
                </div>
              </div>

              {editing?.id === row.id && (
                <div className="mt-4 flex flex-wrap items-end gap-3 bg-soft p-3 rounded-[4px]">
                  <label className="text-xs text-muted">Seats<input className="inp !w-24 !py-2 mt-1" type="number" min={1} max={1000} value={editing.seats} onChange={e => setEditing({ ...editing, seats: Number(e.target.value) })} /></label>
                  <label className="text-xs text-muted">Category<select className="inp !w-36 !py-2 mt-1" value={editing.category} onChange={e => setEditing({ ...editing, category: e.target.value })}><option value="">Not set</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
                  <label className="text-xs text-muted">Table<input className="inp !w-28 !py-2 mt-1" value={editing.tableNo} onChange={e => setEditing({ ...editing, tableNo: e.target.value })} /></label>
                  <button className="min-h-9 px-4 rounded-full bg-primary text-white text-xs" onClick={async () => { await update(row.id, { allowedGuests: editing.seats, category: editing.category, tableNo: editing.tableNo }); setEditing(null) }}>Save</button>
                  <button className="min-h-9 px-3 text-xs text-muted underline" onClick={() => setEditing(null)}>Cancel</button>
                  {editing.seats < claimed && <span className="w-full text-xs text-red-700">{claimed} seats are already claimed; existing RSVPs are kept.</span>}
                </div>
              )}

              <button className="mt-3 text-xs text-primary underline underline-offset-4" onClick={() => setExpanded(e => ({ ...e, [row.id]: !open }))}>
                {open ? 'Hide' : 'Show'} who registered ({row.rsvps.length})
              </button>
              {open && (
                row.rsvps.length ? (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-[10px] uppercase tracking-[0.12em] text-muted"><th className="py-2 pr-3 font-normal">Registered as</th><th className="py-2 pr-3 font-normal">Email</th><th className="py-2 pr-3 font-normal">Response</th><th className="py-2 pr-3 font-normal">Seats</th><th className="py-2 font-normal">When</th></tr></thead>
                      <tbody>
                        {row.rsvps.map((r: any) => (
                          <tr key={r.id} className="border-t border-primary/10">
                            <td className="py-2 pr-3 text-ink">{r.name}</td>
                            <td className="py-2 pr-3 text-muted break-all">{r.email}</td>
                            <td className="py-2 pr-3">{r.attending ? 'Attending' : <span className="text-muted">Declined</span>}</td>
                            <td className="py-2 pr-3">{r.guests}</td>
                            <td className="py-2 text-muted whitespace-nowrap">{fmt(r.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="mt-3 text-xs text-muted">Nobody has registered with this code yet.</p>
              )}
            </article>
          )
        })}
        {!shown.length && <p className="text-center text-sm text-muted py-10">{rows.length ? 'No invitations match your search.' : 'No invitations created yet.'}</p>}
      </div>

      {message && <Modal open title={message.title} message={message.text} confirmLabel="Done" onClose={() => setMessage(null)} />}
    </div>
  )
}
