import { NextResponse } from 'next/server'
import { query } from '@/lib/postgres'
import { notifyReservation } from '@/lib/reservations'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const b = await req.json()
  const itemId = Number(b.item_id)
  const anon = !!b.anonymous
  const name = String(b.name || '').trim().slice(0, 120)
  const code = String(b.code || '').trim().toUpperCase()

  if (!Number.isInteger(itemId) || itemId < 1) return NextResponse.json({ error: 'Missing or invalid gift.' }, { status: 400 })
  // The couple always needs a real name to match the transfer; "anonymous" only hides it publicly.
  if (!name) return NextResponse.json({ error: 'Enter your name so the couple can match your transfer.' }, { status: 400 })

  const item = await query('select id from registry_items where id=$1 and active=true', [itemId])
  if (!item.rows.length) return NextResponse.json({ error: 'This gift is no longer available.' }, { status: 404 })

  const invitation = code ? (await query('select id from invitations where upper(code)=upper($1)', [code])).rows[0] : null

  const inserted = await query(
    'insert into reservations (item_id,guest_name,display_name,status,invitation_id) values ($1,$2,$3,$4,$5) returning id',
    [itemId, name, anon ? 'Anonymous' : name, 'pending', invitation?.id || null],
  )
  await notifyReservation(Number(inserted.rows[0].id))
  return NextResponse.json({ ok: true })
}
