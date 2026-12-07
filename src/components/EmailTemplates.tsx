'use client'

import { useEffect, useMemo, useState } from 'react'
import Modal from '@/components/Modal'
import RichTextEditor from '@/components/RichTextEditor'
import { DEFAULT_TEMPLATES, PASS_PLACEHOLDERS, PLACEHOLDERS, renderEmail, templatesFromSettings } from '@/lib/emailTemplate'

type Kind = 'attending' | 'declined' | 'pass'
const KIND_LABEL: Record<Kind, string> = { attending: 'Guest accepts', declined: 'Guest declines', pass: 'Entry pass' }
const QR_PREVIEW = '<p style="text-align:center;margin:24px 0 8px;"><span style="display:inline-block;width:200px;height:200px;line-height:200px;border:2px dashed #bbb;color:#999;font-family:Arial;font-size:13px;">QR code appears here</span></p>'
type Templates = Record<Kind, { subject: string; body: string }>

export default function EmailTemplates() {
  const [settings, setSettings] = useState<any>(null)
  const [templates, setTemplates] = useState<Templates>(DEFAULT_TEMPLATES)
  const [enabled, setEnabled] = useState(true)
  const [notifyEmail, setNotifyEmail] = useState('')
  const [kind, setKind] = useState<Kind>('attending')
  const [env, setEnv] = useState<{ configured: boolean; adminEmail: string; website: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)
  const [log, setLog] = useState<any[]>([])
  const loadLog = async () => { const r = await fetch('/api/admin/email-log', { cache: 'no-store' }); if (r.ok) setLog((await r.json()).rows || []) }

  useEffect(() => {
    ;(async () => {
      const [s, e] = await Promise.all([fetch('/api/admin/crud?table=site_settings'), fetch('/api/admin/email-test')])
      if (s.ok) {
        const row = (await s.json()).rows?.[0] || {}
        setSettings(row)
        setTemplates(templatesFromSettings(row))
        setEnabled(row.email_enabled !== false)
        setNotifyEmail(row.notify_email || '')
      }
      if (e.ok) setEnv(await e.json())
      loadLog()
    })()
  }, [])

  const current = templates[kind]
  const setCurrent = (patch: Partial<Templates[Kind]>) => setTemplates(t => ({ ...t, [kind]: { ...t[kind], ...patch } }))

  const preview = useMemo(() => {
    const vars = {
      name: 'Ada Example', guests: kind === 'declined' ? '0' : '2', invitation: 'The Example Family',
      category: 'VIP', table: '4', seat: '12', pass_link: `${env?.website || 'https://your-wedding-site.com'}/pass/example`,
      couple: settings?.couple_names || 'The Couple', date: settings?.wedding_date ? String(settings.wedding_date).slice(0, 10) : '',
      venue: settings?.venue || '', website: env?.website || 'https://your-wedding-site.com',
    }
    return renderEmail(current, vars, settings || {}, kind === 'pass' ? QR_PREVIEW : '')
  }, [current, kind, settings, env])

  async function save() {
    setBusy(true)
    const r = await fetch('/api/admin/crud', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table: 'site_settings', data: {
        email_enabled: enabled, notify_email: notifyEmail.trim() || null,
        email_attending_subject: templates.attending.subject, email_attending_body: templates.attending.body,
        email_declined_subject: templates.declined.subject, email_declined_body: templates.declined.body,
        email_pass_subject: templates.pass.subject, email_pass_body: templates.pass.body,
      } }),
    })
    setBusy(false)
    setMessage(r.ok ? { title: 'Emails saved', text: 'Guests will receive these messages after they RSVP.' } : { title: 'Could not save', text: (await r.json()).error || 'Please try again.' })
  }

  async function sendTest() {
    setBusy(true)
    const r = await fetch('/api/admin/email-test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, ...current }) })
    const b = await r.json(); setBusy(false)
    loadLog()
    setMessage(r.ok ? { title: 'Test email sent', text: `Check ${b.sentTo} (and the spam folder).` } : { title: 'Test email failed', text: b.error || 'Please check the email settings.' })
  }

  if (!settings) return <p className="text-sm text-muted">Loading…</p>

  return (
    <div>
      {env && !env.configured && (
        <div className="mb-5 p-4 rounded-[4px] bg-accent/10 border border-accent/30 text-sm text-ink">
          Email sending is not set up on this deployment yet. Add <code>SMTP_USER</code> and <code>SMTP_PASS</code> to the environment; until then RSVPs are saved but no email is sent.
        </div>
      )}

      <div className="bg-paper border border-primary/10 p-5 md:p-6 rounded-[4px]">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="inline-flex rounded-full border border-primary/15 p-1">
            {(['attending', 'declined', 'pass'] as Kind[]).map(k => (
              <button key={k} type="button" onClick={() => setKind(k)} className={`px-4 py-2 rounded-full text-xs uppercase tracking-[0.12em] transition-colors ${kind === k ? 'bg-primary text-white' : 'text-muted hover:text-primary'}`}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" className="accent-primary" checked={enabled} onChange={e => setEnabled(e.target.checked)} /> Send confirmation emails</label>
        </div>

        <label className="block mt-6"><span className="text-xs text-muted">Subject</span>
          <input className="inp mt-2" value={current.subject} onChange={e => setCurrent({ subject: e.target.value })} />
        </label>
        <div className="mt-5">
          <span className="text-xs text-muted">Message</span>
          <div className="mt-2"><RichTextEditor key={kind} value={current.body} onChange={body => setCurrent({ body })} placeholders={kind === 'pass' ? PASS_PLACEHOLDERS : PLACEHOLDERS} /></div>
          <p className="mt-2 text-xs text-muted">Words in {'{{double braces}}'} are replaced for each guest, e.g. {'{{name}}'} becomes the name they RSVP&apos;d with.</p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button className="btn" disabled={busy} onClick={save}>{busy ? 'Please wait…' : 'Save emails'}</button>
          <button className="btn !bg-paper !text-primary !border !border-primary/20" disabled={busy || !env?.configured} onClick={sendTest}>Send test to me</button>
          <button className="ml-auto text-xs text-muted underline" type="button" onClick={() => setCurrent(DEFAULT_TEMPLATES[kind])}>Reset to default</button>
        </div>
      </div>

      <div className="mt-6 bg-paper border border-primary/10 p-5 md:p-6 rounded-[4px]">
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Gift reservation alerts</p>
        <p className="mt-2 text-sm text-muted">When a guest taps “I’ve paid”, these addresses get an email with the gift, the guest’s name, the invitation link they used, and a button to confirm or remove it. Leave empty to alert every admin.</p>
        <input className="inp mt-3" value={notifyEmail} onChange={e => setNotifyEmail(e.target.value)} placeholder="bride@example.com, groom@example.com" />
        <p className="mt-2 text-xs text-muted">Saved with the “Save emails” button above.</p>
      </div>

      <div className="mt-6">
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark mb-2">Preview</p>
        <p className="text-sm text-ink mb-3"><span className="text-muted">Subject:</span> {preview.subject}</p>
        <iframe title="Email preview" className="w-full h-[520px] rounded-[4px] border border-primary/10 bg-white" sandbox="" srcDoc={preview.html} />
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Delivery log</p>
          <button type="button" className="text-xs text-primary underline" onClick={loadLog}>Refresh</button>
        </div>
        <p className="mt-1 text-sm text-muted">Every email the site sends. “Sent” means Gmail accepted it; if the guest still cannot find it, it is in their Spam/Promotions or inside an earlier conversation.</p>
        <div className="mt-3 overflow-x-auto bg-paper border border-primary/10 rounded-[4px]">
          <table className="w-full text-sm min-w-[760px]">
            <thead><tr className="text-left text-[10px] uppercase tracking-[0.12em] text-muted border-b border-primary/10"><th className="p-3 font-normal">When</th><th className="p-3 font-normal">Type</th><th className="p-3 font-normal">To</th><th className="p-3 font-normal">Subject</th><th className="p-3 font-normal">Result</th></tr></thead>
            <tbody>
              {log.map(row => (
                <tr key={row.id} className="border-t border-primary/10 align-top">
                  <td className="p-3 whitespace-nowrap text-muted">{new Date(row.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="p-3 whitespace-nowrap">{row.kind}</td>
                  <td className="p-3 break-all">{row.recipient}</td>
                  <td className="p-3">{row.subject}</td>
                  <td className="p-3"><span className={row.status === 'sent' ? 'text-primary font-bold' : 'text-red-700 font-bold'}>{row.status === 'sent' ? 'Sent' : 'Failed'}</span><p className="text-[11px] text-muted break-all">{row.detail}</p></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!log.length && <p className="text-center text-sm text-muted py-8">No emails sent yet.</p>}
        </div>
      </div>

      {message && <Modal open title={message.title} message={message.text} confirmLabel="Done" onClose={() => setMessage(null)} />}
    </div>
  )
}
