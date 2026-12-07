'use client'

import { useEffect, useState } from 'react'

// Public view only: lets an invited guest enter their code, and quietly upgrades
// invitation links sent before /i/CODE existed (yoursite.com/#rsvp?code=…).
export default function UnlockInvite({ invalidLink, variant = 'hero' }: { invalidLink?: boolean; variant?: 'hero' | 'section' }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(invalidLink ? 'That invitation link is not valid. Check the code or contact the couple.' : '')

  async function unlock(value: string) {
    setBusy(true); setError('')
    const r = await fetch('/api/invitations/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: value }) }).catch(() => null)
    setBusy(false)
    if (!r) return setError('No connection. Please try again.')
    if (!r.ok) { setOpen(true); return setError((await r.json()).error || 'That code is not valid.') }
    window.location.replace('/#rsvp')
    window.location.reload()
  }

  useEffect(() => {
    const legacy = new URLSearchParams(window.location.search).get('code')
      || new URLSearchParams(window.location.hash.replace(/^#[^?]*\??/, '')).get('code')
    if (legacy) unlock(legacy)
    if (invalidLink) { setOpen(true); history.replaceState(null, '', '/') }
  }, [])

  const trigger = variant === 'hero'
    ? 'inline-flex mt-10 rounded-full border border-white/50 bg-white/10 backdrop-blur px-7 py-4 text-xs uppercase tracking-[0.18em] hover:bg-white hover:text-primary transition-all'
    : 'btn'

  return (
    <>
      <button type="button" className={trigger} onClick={() => setOpen(true)}>I have an invitation</button>
      {open && (
        <div className="fixed inset-0 z-[100] bg-primary-deep/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5 text-left" onClick={() => setOpen(false)}>
          <form className="w-full sm:max-w-sm rounded-t-[24px] sm:rounded-[4px] bg-paper p-6 sm:p-8 shadow-2xl" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); unlock(code) }}>
            <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Invited guests</p>
            <h3 className="mt-2 font-display text-4xl text-primary">Enter your code</h3>
            <p className="mt-3 text-sm text-muted">It is in the invitation link the couple sent you, e.g. ABCD-1234.</p>
            <input className="inp mt-5 text-center uppercase tracking-[0.2em]" autoFocus placeholder="ABCD-1234" value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
            {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
            <div className="mt-5 flex gap-3">
              <button type="button" className="min-h-[48px] px-5 rounded-full border border-primary/15 text-sm text-primary" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn flex-1" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Continue'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
