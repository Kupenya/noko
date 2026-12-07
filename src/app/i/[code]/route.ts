import { NextResponse } from 'next/server'
import { findUsableInvitation, INVITE_COOKIE, INVITE_COOKIE_OPTIONS } from '@/lib/invite'

// Personal invitation link: yoursite.com/i/ABCD-1234 → unlocks the invited view and opens the RSVP.
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const invitation = await findUsableInvitation(decodeURIComponent(code))
  if (!invitation) return NextResponse.redirect(new URL('/?invite=invalid', req.url))
  const response = NextResponse.redirect(new URL('/#rsvp', req.url))
  response.cookies.set(INVITE_COOKIE, invitation.code, INVITE_COOKIE_OPTIONS)
  return response
}
