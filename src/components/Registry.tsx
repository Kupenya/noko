'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

// The invitation code the guest arrived with (saved by the RSVP form), so the couple knows
// which invitation a gift came through.
function inviteCode() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('code') || new URLSearchParams(window.location.hash.replace(/^#[^?]*\??/, '')).get('code')
    return (fromUrl || localStorage.getItem('invite-code') || '').toUpperCase()
  } catch { return '' }
}

export default function Registry({ items, reservations, settings }: any) {
  const [open, setOpen] = useState<any>(null)
  const [name, setName] = useState('')
  const [anon, setAnon] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const router = useRouter()
  const money = (n: number) => `${settings.currency || '₦'}${Number(n).toLocaleString()}`
  const who = (id: number) => reservations.filter((r: any) => r.item_id === id).map((r: any) => r.display_name)
  const close = () => { setOpen(null); setMsg(''); setName(''); setAnon(false) }

  async function paid() {
    setBusy(true); setMsg('')
    const r = await fetch('/api/reserve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item_id: open.id, name, anonymous: anon, code: inviteCode() }) })
    setBusy(false)
    if (r.ok) { setMsg('Thank you. Your thoughtful gift has been reserved.'); router.refresh() }
    else setMsg((await r.json()).error || 'Unable to reserve this gift.')
  }

  const copy = async () => {
    if (settings.account_number) await navigator.clipboard?.writeText(settings.account_number)
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }

  if (!items.length) return <p className="text-center font-display text-2xl text-muted">The registry will be revealed soon.</p>

  return (
    <>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-7">
        {items.map((i: any) => {
          const names = who(i.id)
          return (
            <button key={i.id} onClick={() => setOpen(i)} className="group text-left bg-paper rounded-[3px] overflow-hidden border border-primary/10 shadow-[0_12px_40px_rgb(var(--c-primary)/.06)] hover:-translate-y-1 hover:shadow-[0_20px_50px_rgb(var(--c-primary)/.12)] transition-all duration-300">
              <div className="relative aspect-[4/3] overflow-hidden bg-soft">
                {i.image ? <img src={i.image} alt={i.name} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.035]" /> : <div className="w-full h-full flex items-center justify-center text-primary/25 font-display text-6xl">{i.name?.charAt(0)}</div>}
                {names.length > 0 && <span className="absolute left-4 bottom-4 rounded-full bg-primary px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-white shadow-lg">Reserved by {names[0]}{names.length > 1 ? ` +${names.length - 1}` : ''}</span>}
              </div>
              <div className="p-5 md:p-6"><p className="font-display text-2xl text-primary">{i.name}</p><p className="mt-2 text-accent-dark text-sm uppercase tracking-[0.12em]">{money(i.price)}</p></div>
            </button>
          )
        })}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-primary-deep/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-5" onClick={close}>
          <div role="dialog" aria-modal="true" className="bg-cream rounded-t-[24px] md:rounded-[4px] max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            {open.image && <img src={open.image} alt={open.name} className="w-full h-52 object-cover" />}
            <div className="p-6 md:p-8">
              <button onClick={close} className="float-right w-9 h-9 rounded-full border border-primary/15 text-primary hover:bg-primary hover:text-white transition-colors" aria-label="Close">×</button>
              <p className="text-[10px] uppercase tracking-[0.28em] text-accent-dark mb-2">Selected gift</p>
              <h3 className="font-display text-4xl text-primary pr-12">{open.name}</h3>
              <p className="mt-2 text-accent-dark">{money(open.price)}</p>
              {open.description && <p className="mt-4 text-sm leading-7 text-muted">{open.description}</p>}

              <div className="bg-primary text-cream rounded-[3px] p-5 mt-6">
                <p className="text-[10px] uppercase tracking-[0.22em] text-accent-pale">Send payment to</p>
                <p className="mt-3 font-display text-xl">{settings.bank_name}</p>
                <p className="text-sm text-white/75 mt-1">{settings.account_name}</p>
                <p className="mt-3 flex items-center justify-between text-lg tracking-wider"><span>{settings.account_number}</span><button onClick={copy} className="text-[10px] uppercase tracking-[0.16em] underline underline-offset-4">{copied ? 'Copied' : 'Copy'}</button></p>
              </div>

              {msg.startsWith('Thank') ? <><p className="mt-6 text-center text-primary font-display text-xl">{msg}</p><button className="btn mt-6 w-full" onClick={close}>Close</button></> : <>
                <label className="block mt-6"><span className="text-xs uppercase tracking-[0.14em] text-muted">Your name</span><input className="inp mt-2" placeholder="Name on your transfer" required value={name} onChange={e => setName(e.target.value)} /></label>
                <label className="flex items-center gap-3 mt-4 text-sm text-muted"><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} className="accent-primary" /> Show me as “Anonymous” on the website (the couple still sees your name)</label>
                {msg && <p className="text-red-700 text-sm mt-3">{msg}</p>}
                <button className="btn w-full mt-5" disabled={busy} onClick={paid}>{busy ? 'Recording…' : who(open.id).length ? "I've sent my contribution" : "I've paid"}</button>
                <p className="text-[11px] text-muted-light text-center mt-3">Tap this after your transfer has been sent.</p>
              </>}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
