'use client'

import { useEffect, useState } from 'react'

// Public view only, and invisible: the public site must not hint that an invited view
// exists. It quietly upgrades invitation links sent before /i/CODE existed
// (yoursite.com/#rsvp?code=…), and only shows a code box to someone who opened an
// invitation link that did not work.
export default function UnlockInvite({ invalidLink }: { invalidLink?: boolean }) {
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

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[100] bg-primary-deep/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5 text-left" onClick={() => setOpen(false)}>
          <form className="w-full sm:max-w-sm rounded-t-[24px] sm:rounded-[4px] bg-paper p-6 sm:p-8 shadow-2xl" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); unlock(code) }}>
            <h3 className="font-display text-4xl text-primary">Enter your code</h3>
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
