import { NextResponse } from 'next/server'
import { query } from '@/lib/postgres'
import { fullMessage, invitationProblem, seatsClaimed } from '@/lib/invitations'

export async function POST(req: Request) {
  const body = await req.json()
  const code = String(body.code || '').trim().toUpperCase()
  if (!code) return NextResponse.json({ error: 'Enter your invitation code.' }, { status: 400 })

  const invitation = (await query('select id,household_name,allowed_guests,status,expires_at from invitations where upper(code)=upper($1)', [code])).rows[0]
  const problem = invitationProblem(invitation)
  if (problem) return NextResponse.json({ error: problem.error }, { status: problem.status })

  const remaining = invitation.allowed_guests - (await seatsClaimed({ query }, invitation.id))
  if (remaining <= 0) return NextResponse.json({ error: fullMessage(), full: true }, { status: 409 })

  // No seat numbers go to the guest: only whether the invite is personal (1 seat) and
  // whether they may bring anyone.
  return NextResponse.json({ valid: true, householdName: invitation.household_name, personal: invitation.allowed_guests === 1, canBringGuests: remaining > 1 })
}
