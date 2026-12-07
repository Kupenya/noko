import { NextResponse } from 'next/server'
import { doorKeyValid } from '@/lib/guests'
import { guestByPassToken, tokenFromScan } from '@/lib/passes'

export const dynamic = 'force-dynamic'

// Look up a scanned pass. Checking in is a separate, deliberate tap (POST /api/door).
export async function POST(req: Request) {
  if (!(await doorKeyValid(req.headers.get('x-door-key')))) return NextResponse.json({ error: 'Your usher code is no longer valid. Ask the couple for the new one.' }, { status: 401 })
  const { text } = await req.json()
  const token = tokenFromScan(String(text || ''))
  if (!token) return NextResponse.json({ error: 'This is not a wedding entry pass.' }, { status: 400 })
  const guest = await guestByPassToken(token)
  if (!guest) return NextResponse.json({ error: 'This pass is not valid. It may have been replaced or cancelled — check the guest list by name.' }, { status: 404 })
  const { email, pass_token, invitation_code, ...safe } = guest
  return NextResponse.json({ guest: safe })
}
