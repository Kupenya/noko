'use client'

import { useEffect, useState } from 'react'
import Modal from '@/components/Modal'

export default function AdminsManager() {
  const [admins, setAdmins] = useState<any[]>([])
  const [me, setMe] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<any>(null)
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)

  async function load() {
    const r = await fetch('/api/admin/admins', { cache: 'no-store' })
    if (!r.ok) return
    const b = await r.json(); setAdmins(b.admins); setMe(b.me)
  }
  useEffect(() => { load() }, [])

  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    const r = await fetch('/api/admin/admins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
    const b = await r.json(); setBusy(false)
    if (!r.ok) return setMessage({ title: 'Could not add admin', text: b.error || 'Please try again.' })
    setEmail(''); setPassword(''); load()
    setMessage({ title: 'Admin added', text: `Share the password with ${email} privately. They can change it with “Forgot password”.` })
  }

  async function remove() {
    const target = removing; setRemoving(null)
    const r = await fetch('/api/admin/admins', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: target.id }) })
    const b = await r.json()
    if (!r.ok) return setMessage({ title: 'Could not remove admin', text: b.error || 'Please try again.' })
    load()
  }

  return (
    <div>
      <div className="space-y-3">
        {admins.map(a => (
          <div key={a.id} className="bg-paper border border-primary/10 rounded-[4px] p-4 flex items-center gap-4">
            <span className="w-10 h-10 rounded-full bg-soft text-primary flex items-center justify-center font-display text-xl uppercase">{a.email[0]}</span>
            <div className="flex-1 min-w-0"><p className="text-ink break-all">{a.email}{a.email === me && <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-accent-dark">You</span>}</p><p className="text-xs text-muted">Added {new Date(a.created_at).toLocaleDateString('en-GB')}</p></div>
            {a.email !== me && <button className="min-h-9 rounded-full px-4 text-xs border border-red-700/20 text-red-700 hover:bg-red-700 hover:text-white transition-colors" onClick={() => setRemoving(a)}>Remove</button>}
          </div>
        ))}
      </div>

      <form onSubmit={add} className="mt-6 bg-paper border border-primary/10 p-5 rounded-[4px]">
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Add an admin</p>
        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <input className="inp" type="email" required placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)} />
          <input className="inp" type="text" required minLength={8} placeholder="Temporary password (8+ characters)" value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        <button className="btn mt-4" disabled={busy}>{busy ? 'Adding…' : 'Add admin'}</button>
      </form>

      {removing && <Modal open title={`Remove ${removing.email}?`} message="They are signed out immediately and can no longer open the dashboard." confirmLabel="Remove admin" danger onConfirm={remove} onClose={() => setRemoving(null)} />}
      {message && <Modal open title={message.title} message={message.text} confirmLabel="Done" onClose={() => setMessage(null)} />}
    </div>
  )
}
