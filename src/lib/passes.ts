import { randomBytes } from 'crypto'
import QRCode from 'qrcode'
import { query } from './postgres'
import { emailVars, loadEmailSettings, sendMail } from './email'
import { renderEmail, templatesFromSettings } from './emailTemplate'

// Entry passes: each attending RSVP gets a random, revocable token. Its QR code encodes the
// pass URL, so a normal phone camera opens the guest's pass and the /door scanner reads the token.

const newToken = () => randomBytes(16).toString('base64url')

export const passUrl = (token: string) => `${(process.env.APP_URL || '').replace(/\/$/, '')}/pass/${token}`

// Pulls the token out of a scanned QR (a full pass URL) or accepts a bare token.
export function tokenFromScan(text: string) {
  const match = /\/pass\/([A-Za-z0-9_-]{10,})/.exec(text)
  if (match) return match[1]
  return /^[A-Za-z0-9_-]{10,}$/.test(text.trim()) ? text.trim() : null
}

export async function ensurePassToken(id: number): Promise<string | null> {
  const result = await query('update rsvps set pass_token = coalesce(pass_token, $2) where id = $1 and attending returning pass_token', [id, newToken()])
  return result.rows[0]?.pass_token || null
}

export async function resetPassToken(id: number) {
  const result = await query('update rsvps set pass_token = $2, pass_sent_at = null, pass_reissued_at = now() where id = $1 and attending returning pass_token', [id, newToken()])
  return result.rows[0]?.pass_token || null
}

const GUEST_SELECT = `
  select r.id, r.name, r.email, r.guests, r.checked_in, r.checked_in_at, r.checked_in_by, r.seat_no, r.pass_token,
    r.pass_send_count, r.pass_reissued_at,
    coalesce(nullif(r.category,''), nullif(i.category,'')) as category,
    coalesce(nullif(r.table_no,''), nullif(i.table_no,'')) as table_no,
    i.household_name as invitation_name, i.code as invitation_code
  from rsvps r left join invitations i on i.id = r.invitation_id`

export async function guestByPassToken(token: string) {
  return (await query(`${GUEST_SELECT} where r.pass_token = $1 and r.attending`, [token])).rows[0] || null
}

export const qrPng = (url: string) => QRCode.toBuffer(url, { width: 480, margin: 2, errorCorrectionLevel: 'M' })
export const qrSvg = (url: string) => QRCode.toString(url, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' })

export async function sendPass(id: number) {
  const token = await ensurePassToken(id)
  if (!token) throw new Error('Only guests who are attending can get a pass.')
  const guest = (await query(`${GUEST_SELECT} where r.id = $1`, [id])).rows[0]
  if (!guest?.email) throw new Error('This guest has no email address.')
  const settings = await loadEmailSettings()
  const url = passUrl(token)
  const vars = {
    ...emailVars(settings, { name: guest.name, guests: guest.guests, invitation: guest.invitation_name || guest.name, code: guest.invitation_code }),
    category: guest.category || 'Guest',
    table: guest.table_no || 'To be confirmed',
    seat: guest.seat_no || 'To be confirmed',
    pass_link: url,
  }
  // A repeat send must not look like a duplicate: Gmail threads identical subjects and hides
  // repeated content, so resends get a distinct subject and a visible notice.
  const copy = Number(guest.pass_send_count || 0) + 1
  const replaced = !!guest.pass_reissued_at
  const notice = copy > 1
    ? `<p style="margin:24px 0 0;padding:12px 14px;background:#fff6e0;border-left:4px solid #d4a017;font-size:14px;">${replaced
      ? '<b>This pass replaces the one we sent you earlier.</b> The old QR code no longer works. Please use this one.'
      : '<b>This is an updated copy of your entry pass.</b> Please use this one.'}</p>`
    : ''
  const qr = `${notice}<p style="text-align:center;margin:24px 0 8px;"><img src="cid:entrypass" width="240" height="240" alt="Your entry QR code" style="display:inline-block;border:8px solid #ffffff;"></p>`
  const message = renderEmail(templatesFromSettings(settings).pass, vars, settings, qr)
  if (copy > 1) message.subject = `Updated: ${message.subject} (copy ${copy})`
  await sendMail(guest.email, { ...message, attachments: [{ filename: 'entry-pass.png', content: await qrPng(url), cid: 'entrypass' }] }, 'entry-pass')
  await query('update rsvps set pass_sent_at = now(), pass_send_count = pass_send_count + 1, pass_reissued_at = null where id = $1', [id])
}
