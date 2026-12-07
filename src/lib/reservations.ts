import { query } from './postgres'
import { signToken } from './auth'
import { loadEmailSettings, sendMail } from './email'
import { renderEmail } from './emailTemplate'

const esc = (v: any) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const reservationActionUrl = (id: number | string) =>
  `${(process.env.APP_URL || '').replace(/\/$/, '')}/admin/reservation/${id}?token=${signToken('reservation', id)}`

export async function reservationDetails(id: number) {
  const result = await query(`
    select r.*, g.name as item_name, g.price as item_price, i.household_name as invitation_name, i.code as invitation_code
    from reservations r
    join registry_items g on g.id = r.item_id
    left join invitations i on i.id = r.invitation_id
    where r.id = $1`, [id])
  return result.rows[0]
}

async function recipients(settings: any): Promise<string[]> {
  const configured = String(settings.notify_email || '').split(',').map(s => s.trim()).filter(s => /^\S+@\S+\.\S+$/.test(s))
  if (configured.length) return configured
  return (await query('select email from admins')).rows.map((r: any) => r.email)
}

// Tell the couple a gift was marked as paid so they can confirm it against their bank. Never throws.
export async function notifyReservation(id: number) {
  try {
    const [settings, r] = await Promise.all([loadEmailSettings(), reservationDetails(id)])
    const to = await recipients(settings)
    if (!r || !to.length) return
    const money = `${settings.currency || '₦'}${Number(r.item_price).toLocaleString()}`
    const shownAs = r.display_name === r.guest_name ? 'their name' : `"${esc(r.display_name)}"`
    const body = `<p>Someone says they have paid for a gift. Please check your account, then confirm or remove it.</p>
<p><b>Gift:</b> ${esc(r.item_name)} (${esc(money)})<br>
<b>Guest name:</b> ${esc(r.guest_name || 'Not given')}<br>
<b>Shown publicly as:</b> ${shownAs}<br>
<b>Invitation link used:</b> ${r.invitation_name ? `${esc(r.invitation_name)} (${esc(r.invitation_code)})` : 'None (opened the website directly)'}<br>
<b>Time:</b> ${esc(new Date(r.created_at).toLocaleString('en-GB'))}</p>
<p><a href="${reservationActionUrl(id)}">Confirm or remove this reservation</a></p>`
    const message = renderEmail({ subject: `Gift reserved: ${r.item_name} by ${r.guest_name || r.display_name}`, body }, { couple: settings.couple_names || 'Your wedding' }, settings)
    await sendMail(to.join(','), message, 'gift-alert')
  } catch (error) {
    console.error('Reservation notification failed:', error)
  }
}
