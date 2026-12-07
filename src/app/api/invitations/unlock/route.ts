import { NextResponse } from 'next/server'
import { findUsableInvitation, INVITE_COOKIE, INVITE_COOKIE_OPTIONS } from '@/lib/invite'

// "I have an invitation" box on the public site (and old #rsvp?code= links).
export async function POST(req: Request) {
  const { code } = await req.json().catch(() => ({}))
  const invitation = await findUsableInvitation(code)
  if (!invitation) return NextResponse.json({ error: 'That invitation code is not valid. Check it and try again.' }, { status: 404 })
  const response = NextResponse.json({ ok: true })
  response.cookies.set(INVITE_COOKIE, invitation.code, INVITE_COOKIE_OPTIONS)
  return response
}
