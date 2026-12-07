// Renders the admin-editable RSVP emails. Shared by the server (sending) and the admin
// editor (live preview), so it must not import anything Node-only.
import { DEFAULT_PALETTE, isHex } from './palette'

export const PLACEHOLDERS = [
  { key: 'name', label: 'Guest name' },
  { key: 'guests', label: 'Number of guests' },
  { key: 'couple', label: 'Couple names' },
  { key: 'date', label: 'Wedding date' },
  { key: 'venue', label: 'Venue' },
  { key: 'website', label: 'Website link' },
  { key: 'invitation', label: 'Invitation name' },
] as const

// Extra placeholders only meaningful in the entry-pass email.
export const PASS_PLACEHOLDERS = [
  ...PLACEHOLDERS,
  { key: 'category', label: 'Guest category' },
  { key: 'table', label: 'Table' },
  { key: 'seat', label: 'Seat' },
  { key: 'pass_link', label: 'Pass link' },
] as const

export type EmailVars = Partial<Record<(typeof PASS_PLACEHOLDERS)[number]['key'], string>>

export const DEFAULT_TEMPLATES = {
  attending: {
    subject: "Thank you, {{name}}! We can't wait to celebrate with you",
    body: '<p>Dear {{name}},</p><p>Thank you for your RSVP. We are <b>so happy</b> you will be there, and we have saved <b>{{guests}}</b> seat(s) for you.</p><p>Event details are on our website: <a href="{{website}}">{{website}}</a></p><p><i>With love,</i><br>{{couple}}</p>',
  },
  pass: {
    subject: 'Your entry pass for {{couple}}',
    body: '<p>Dear {{name}},</p><p>We are counting down to {{date}}! Please show the QR code below to the ushers when you arrive. It admits <b>{{guests}}</b> guest(s).</p><p><b>Category:</b> {{category}}<br><b>Table:</b> {{table}}<br><b>Seat:</b> {{seat}}</p><p>You can also open your pass here: <a href="{{pass_link}}">{{pass_link}}</a></p><p><i>Please keep this pass to yourself. Each pass can only be used once.</i></p><p>With love,<br>{{couple}}</p>',
  },
  declined: {
    subject: 'Thank you for letting us know, {{name}}',
    body: '<p>Dear {{name}},</p><p>Thank you for letting us know. We will miss you and are grateful for your love.</p><p><i>With love,</i><br>{{couple}}</p>',
  },
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const ALLOWED_TAGS = new Set(['p', 'div', 'br', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'span', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'blockquote', 'hr'])
const DROP_WITH_CONTENT = /<(script|style|iframe|object|embed|svg|math|template|noscript|head|title)\b[\s\S]*?<\/\1\s*>/gi

// Allowlist sanitizer for the small set of tags the editor produces.
// Only href (http/https/mailto, {{website}} or {{pass_link}}) and text-align styles survive.
export function sanitizeHtml(html: string) {
  return String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(DROP_WITH_CONTENT, '')
    .replace(/<\/?([a-zA-Z0-9]+)\b([^>]*)>/g, (tag, rawName: string, rawAttrs: string) => {
      const name = rawName.toLowerCase()
      if (!ALLOWED_TAGS.has(name)) return ''
      if (tag.startsWith('</')) return `</${name}>`
      const attrs: string[] = []
      const attrRe = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g
      let m: RegExpExecArray | null
      while ((m = attrRe.exec(rawAttrs))) {
        const attr = m[1].toLowerCase()
        const value = (m[3] ?? m[4] ?? m[5] ?? '').trim()
        if (attr === 'href' && name === 'a' && /^(https?:|mailto:|\{\{\s*(website|pass_link)\s*\}\})/i.test(value)) attrs.push(`href="${escapeHtml(value)}"`)
        if (attr === 'style') {
          const align = /text-align\s*:\s*(left|right|center|justify)/i.exec(value)
          if (align) attrs.push(`style="text-align:${align[1].toLowerCase()}"`)
        }
      }
      return `<${name}${attrs.length ? ' ' + attrs.join(' ') : ''}>`
    })
    .replace(/<(?![a-zA-Z/])/g, '&lt;')
}

export function fillPlaceholders(template: string, vars: EmailVars, html: boolean) {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
    const value = (vars as any)[key]
    if (value === undefined) return match
    return html ? escapeHtml(String(value)) : String(value)
  })
}

export function htmlToText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h2|h3|blockquote)>/gi, '\n\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li>/gi, '• ')
    .replace(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => (label.trim() === href ? href : `${label} (${href})`))
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function templatesFromSettings(settings: any) {
  const s = settings || {}
  return {
    attending: {
      subject: s.email_attending_subject || DEFAULT_TEMPLATES.attending.subject,
      body: s.email_attending_body || DEFAULT_TEMPLATES.attending.body,
    },
    pass: {
      subject: s.email_pass_subject || DEFAULT_TEMPLATES.pass.subject,
      body: s.email_pass_body || DEFAULT_TEMPLATES.pass.body,
    },
    declined: {
      subject: s.email_declined_subject || DEFAULT_TEMPLATES.declined.subject,
      body: s.email_declined_body || DEFAULT_TEMPLATES.declined.body,
    },
  }
}

// `trustedHtml` is appended after the guest content (used for the QR image); never pass user input.
export function renderEmail(template: { subject: string; body: string }, vars: EmailVars, settings: any, trustedHtml = '') {
  const primary = isHex(settings?.primary_color) ? settings.primary_color : DEFAULT_PALETTE.primary
  const accent = isHex(settings?.accent_color) ? settings.accent_color : DEFAULT_PALETTE.accent
  const background = isHex(settings?.cream_color) ? settings.cream_color : DEFAULT_PALETTE.background
  const subject = fillPlaceholders(template.subject, vars, false).replace(/[\r\n]+/g, ' ')
  const content = fillPlaceholders(sanitizeHtml(template.body), vars, true)
  const couple = escapeHtml(vars.couple || '')
  const html = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:${background};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${background};padding:32px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-top:4px solid ${primary};">
<tr><td style="padding:32px 36px 8px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:28px;color:${primary};">${couple}</td></tr>
<tr><td style="padding:0 36px;text-align:center;color:${accent};font-size:18px;">&#9670;</td></tr>
<tr><td style="padding:20px 36px 36px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#2b2b2b;">${content}${trustedHtml}</td></tr>
</table></td></tr></table></body></html>`
  return { subject, html, text: htmlToText(content) }
}
