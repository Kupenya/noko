import { NextResponse } from 'next/server'
import { withTransaction } from '@/lib/postgres'
import { sendRsvpConfirmation } from '@/lib/email'
import { fullMessage, invitationProblem, seatsClaimed } from '@/lib/invitations'

export const runtime = 'nodejs'

class RsvpError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

export async function POST(req: Request) {
  const b = await req.json()
  const name = String(b.name || '').trim().slice(0, 200)
  const email = String(b.email || '').trim().toLowerCase()
  const code = String(b.code || '').trim().toUpperCase()
  const attending = !!b.attending
  const requested = Math.floor(Number(b.guests) || 1)

  if (!code) return NextResponse.json({ error: 'Enter your invitation code.' }, { status: 400 })
  if (!name) return NextResponse.json({ error: 'Enter your full name.' }, { status: 400 })
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  if (attending && requested < 1) return NextResponse.json({ error: 'Enter at least 1 guest.' }, { status: 400 })

  try {
    const result = await withTransaction(async client => {
      // Lock the invitation row so two people sharing a code cannot both take the last seat.
      const invitation = (await client.query('select * from invitations where upper(code)=upper($1) for update', [code])).rows[0]
      const problem = invitationProblem(invitation)
      if (problem) throw new RsvpError(problem.error, problem.status)

      const remaining = invitation.allowed_guests - (await seatsClaimed(client, invitation.id))
      if (remaining <= 0) throw new RsvpError(fullMessage(invitation.allowed_guests), 409)
      if (attending && requested > remaining) {
        throw new RsvpError(`Only ${remaining} seat${remaining === 1 ? '' : 's'} remain on this invitation. Reduce the number of guests or contact the couple.`, 409)
      }

      const inserted = await client.query(`
        insert into rsvps (name,email,attending,guests,dietary,message,invitation_id,updated_at)
        values ($1,$2,$3,$4,$5,$6,$7,now())
        on conflict (email) do nothing
        returning id
      `, [name, email, attending, attending ? requested : 0, String(b.dietary || '').trim() || null, String(b.message || '').trim() || null, invitation.id])
      if (!inserted.rows.length) throw new RsvpError('We already have an RSVP from this email address. Contact the couple if you need to change it.', 409)

      return { rsvpId: inserted.rows[0].id, household: invitation.household_name, guests: attending ? requested : 0 }
    })

    await sendRsvpConfirmation(email, { name, attending, guests: result.guests, invitation: result.household })
    return NextResponse.json({ ok: true, rsvpId: result.rsvpId })
  } catch (error) {
    if (error instanceof RsvpError) return NextResponse.json({ error: error.message }, { status: error.status })
    throw error
  }
}
