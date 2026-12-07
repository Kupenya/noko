import { createHmac, timingSafeEqual } from 'crypto'
import { cookies } from 'next/headers'
import { query } from './postgres'

const COOKIE_NAME = 'wedding_admin'

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET
  if (!value) throw new Error('Missing ADMIN_SESSION_SECRET')
  return value
}

export function createSession(email: string) {
  const expires = Date.now() + 7 * 24 * 60 * 60 * 1000
  const payload = Buffer.from(JSON.stringify({ email: email.toLowerCase(), expires })).toString('base64url')
  const signature = createHmac('sha256', secret()).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

export function verifySession(token: string | undefined) {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [payload, signature] = parts
  const expected = createHmac('sha256', secret()).update(payload).digest('base64url')
  const actualBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null
  try {
    const value = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (!value.email || value.expires < Date.now()) return null
    return value.email as string
  } catch {
    return null
  }
}

// A valid cookie is not enough: the admin must still exist, so removing an admin
// signs them out everywhere immediately.
export async function getAdminEmail() {
  const email = verifySession((await cookies()).get(COOKIE_NAME)?.value)
  if (!email) return null
  const result = await query('select 1 from admins where email=$1', [email])
  return result.rows.length ? email : null
}

// Signed, purpose-bound tokens for links sent by email (e.g. confirm a gift reservation).
export function signToken(purpose: string, id: string | number) {
  return createHmac('sha256', secret()).update(`${purpose}:${id}`).digest('base64url')
}

export function verifyToken(purpose: string, id: string | number, token: string) {
  const expected = Buffer.from(signToken(purpose, id))
  const actual = Buffer.from(String(token || ''))
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export { COOKIE_NAME }
