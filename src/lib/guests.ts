import { randomBytes, timingSafeEqual } from 'crypto'
import { query } from './postgres'

// Attending parties with their effective seating (an RSVP's own value overrides its invitation's).
export async function listGuests(opts: { includeContact: boolean }) {
  const result = await query(`
    select r.id, r.name, ${opts.includeContact ? 'r.email, r.pass_sent_at, (r.pass_token is not null) as has_pass,' : ''} r.guests, r.checked_in, r.checked_in_at, r.checked_in_by, r.created_at,
      r.category as own_category, r.table_no as own_table, r.seat_no,
      coalesce(nullif(r.category,''), nullif(i.category,'')) as category,
      coalesce(nullif(r.table_no,''), nullif(i.table_no,'')) as table_no,
      i.household_name as invitation_name, i.code as invitation_code
    from rsvps r left join invitations i on i.id = r.invitation_id
    where r.attending
    order by lower(r.name)
  `)
  return result.rows
}

export async function guestCategories(): Promise<string[]> {
  const row = (await query('select guest_categories from site_settings where id=1')).rows[0]
  return String(row?.guest_categories || 'VVIP,VIP,Regular').split(',').map(s => s.trim()).filter(Boolean)
}

// Usher access code, e.g. K7P2-QXM4 (32^8 combinations). Typed by ushers on /door.
export function newDoorCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(8)
  const code = Array.from(bytes, b => alphabet[b % alphabet.length]).join('')
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

const normalizeCode = (value: string) => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '')

export async function doorKeyValid(key: string | null) {
  if (!key) return false
  const stored = (await query('select door_key from site_settings where id=1')).rows[0]?.door_key
  if (!stored) return false
  const a = Buffer.from(normalizeCode(key)), b = Buffer.from(normalizeCode(stored))
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b)
}

// Set how many people of a party have arrived (0..party size).
export async function setCheckedIn(id: number, count: number, by: string | null) {
  const result = await query(`
    update rsvps set
      checked_in = least(greatest($2::int, 0), guests),
      checked_in_at = case when least(greatest($2::int, 0), guests) > 0 then coalesce(checked_in_at, now()) else null end,
      checked_in_by = case when least(greatest($2::int, 0), guests) > 0 then coalesce($3, checked_in_by) else null end
    where id = $1 and attending
    returning id, checked_in, checked_in_at, checked_in_by
  `, [id, count, by])
  return result.rows[0]
}
