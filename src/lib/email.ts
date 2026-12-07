import nodemailer from 'nodemailer'
import { query } from './postgres'
import { EmailVars, renderEmail, templatesFromSettings } from './emailTemplate'

// Two Gmail modes, chosen automatically by which env vars are set:
//  A) App Password (default, easiest): SMTP_USER + SMTP_PASS
//  B) OAuth2 (no password stored): SMTP_USER + GMAIL_CLIENT_ID + GMAIL_CLIENT_SECRET + GMAIL_REFRESH_TOKEN
function makeTransport() {
  const user = process.env.SMTP_USER
  if (process.env.GMAIL_REFRESH_TOKEN) {
    return nodemailer.createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { type: 'OAuth2', user, clientId: process.env.GMAIL_CLIENT_ID, clientSecret: process.env.GMAIL_CLIENT_SECRET, refreshToken: process.env.GMAIL_REFRESH_TOKEN },
    })
  }
  const port = Number(process.env.SMTP_PORT || 465) // 465 = SSL, 587 = STARTTLS
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465,
    auth: { user, pass: process.env.SMTP_PASS },
  })
}

export const emailConfigured = () => !!process.env.SMTP_USER

export type EmailKind = 'rsvp' | 'entry-pass' | 'gift-alert' | 'test' | 'password-reset'

async function logEmail(kind: EmailKind, to: string, subject: string, status: 'sent' | 'failed', detail: string) {
  try {
    await query('insert into email_log (kind,recipient,subject,status,detail) values ($1,$2,$3,$4,$5)', [kind, to, subject.slice(0, 300), status, detail.slice(0, 1000)])
  } catch (error) { console.error('Could not write email log:', error) }
}

// Every email goes through here, so the Emails tab can show exactly what the mail server answered.
export async function sendMail(to: string, message: { subject: string; html?: string; text: string; attachments?: any[] }, kind: EmailKind) {
  if (!emailConfigured()) {
    await logEmail(kind, to, message.subject, 'failed', 'Email is not configured (SMTP_USER / SMTP_PASS missing).')
    throw new Error('Email is not configured. Set SMTP_USER and SMTP_PASS in the environment.')
  }
  try {
    const info: any = await makeTransport().sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, ...message })
    const rejected = (info.rejected || []).map(String)
    if (rejected.length) {
      await logEmail(kind, to, message.subject, 'failed', `Rejected by mail server for: ${rejected.join(', ')}. ${info.response || ''}`)
      throw new Error(`The mail server refused ${rejected.join(', ')}.`)
    }
    await logEmail(kind, to, message.subject, 'sent', `Accepted by mail server: ${info.response || 'OK'} (Message-ID ${info.messageId || 'n/a'})`)
  } catch (error: any) {
    if (!String(error?.message || '').startsWith('The mail server refused')) await logEmail(kind, to, message.subject, 'failed', error?.message || String(error))
    throw error
  }
}

const fmtDate = (value: any) => {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(typeof value === 'string' ? value : new Date(value).toISOString())
  if (!match) return ''
  return new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

// {{website}} is the guest's personal /i/CODE link when we know it, so the site opens in the
// invited view even in an email app's built-in browser.
export function emailVars(settings: any, guest: { name: string; guests: number; invitation?: string; code?: string }): EmailVars {
  const base = (process.env.APP_URL || '').replace(/\/$/, '')
  return {
    name: guest.name,
    guests: String(guest.guests),
    invitation: guest.invitation || guest.name,
    couple: settings?.couple_names || 'The Couple',
    date: fmtDate(settings?.wedding_date),
    venue: settings?.venue || '',
    website: base && guest.code ? `${base}/i/${encodeURIComponent(guest.code)}` : base,
  }
}

export async function loadEmailSettings() {
  return (await query('select * from site_settings where id=1')).rows[0] || {}
}

// Sends the RSVP confirmation using the admin's saved template. Never throws.
export async function sendRsvpConfirmation(to: string, guest: { name: string; attending: boolean; guests: number; invitation?: string; code?: string }) {
  try {
    const settings = await loadEmailSettings()
    if (settings.email_enabled === false || !emailConfigured()) return false
    const templates = templatesFromSettings(settings)
    const message = renderEmail(guest.attending ? templates.attending : templates.declined, emailVars(settings, guest), settings)
    await sendMail(to, message, 'rsvp')
    return true
  } catch (e) {
    console.error('RSVP email failed:', e)
    return false
  }
}
