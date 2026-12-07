// Seat accounting for invitations. A code holds `allowed_guests` seats; each attending RSVP
// under it claims `guests` seats. Declines claim none. Nothing is stored: always computed.

export async function seatsClaimed(client: { query: Function }, invitationId: number) {
  const result = await client.query('select coalesce(sum(guests) filter (where attending), 0)::int as claimed from rsvps where invitation_id=$1', [invitationId])
  return Number(result.rows[0]?.claimed || 0)
}

export function invitationProblem(invitation: any) {
  if (!invitation) return { error: 'This invitation code is invalid.', status: 404 }
  if (invitation.status === 'revoked') return { error: 'This invitation has been revoked.', status: 403 }
  if (invitation.expires_at && new Date(invitation.expires_at).getTime() < Date.now()) return { error: 'The RSVP deadline has passed.', status: 403 }
  return null
}

export const fullMessage = (allowed: number) =>
  `All ${allowed} seat${allowed === 1 ? '' : 's'} on this invitation have been claimed. Please contact the couple if you think this is a mistake.`
