import { cookies } from 'next/headers'
import { query } from './postgres'

// Remembers on the guest's device that they opened a valid invitation link, so the home page
// shows the full (invited) view. Re-checked against the database on every visit, so revoking
// an invitation removes access.
export const INVITE_COOKIE = 'wedding_invite'
export const INVITE_COOKIE_OPTIONS = {
  httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 180 * 24 * 60 * 60,
}

export async function findUsableInvitation(code: string) {
  const clean = String(code || '').trim().toUpperCase()
  if (!clean) return null
  const row = (await query("select id, code, household_name from invitations where upper(code)=upper($1) and status <> 'revoked'", [clean])).rows[0]
  return row || null
}

export async function currentInvitation() {
  const code = (await cookies()).get(INVITE_COOKIE)?.value
  return code ? findUsableInvitation(code) : null
}
