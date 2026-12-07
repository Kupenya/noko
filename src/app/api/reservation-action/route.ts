import { NextResponse } from 'next/server'
import { getAdminEmail, verifyToken } from '@/lib/auth'
import { query } from '@/lib/postgres'
import { reservationDetails } from '@/lib/reservations'

// Used by the link in the reservation email: the signed token (or an admin session) authorises it.
async function authorised(id: number, token: string | null) {
  return (token && verifyToken('reservation', id, token)) || !!(await getAdminEmail())
}

export async function GET(req: Request) {
  const url = new URL(req.url)
  const id = Number(url.searchParams.get('id'))
  if (!Number.isInteger(id) || !(await authorised(id, url.searchParams.get('token')))) return NextResponse.json({ error: 'This link is invalid.' }, { status: 401 })
  const r = await reservationDetails(id)
  if (!r) return NextResponse.json({ error: 'This reservation no longer exists.' }, { status: 404 })
  const settings = (await query('select currency from site_settings where id=1')).rows[0] || {}
  return NextResponse.json({ reservation: { id: r.id, item_name: r.item_name, item_price: r.item_price, currency: settings.currency || '₦', guest_name: r.guest_name, display_name: r.display_name, invitation_name: r.invitation_name, invitation_code: r.invitation_code, status: r.status, created_at: r.created_at } })
}

// Deliberately POST (a button click), so email link scanners cannot confirm or remove anything.
export async function POST(req: Request) {
  const body = await req.json()
  const id = Number(body.id)
  if (!Number.isInteger(id) || !(await authorised(id, body.token || null))) return NextResponse.json({ error: 'This link is invalid.' }, { status: 401 })
  if (!['confirmed', 'removed', 'pending'].includes(body.status)) return NextResponse.json({ error: 'Invalid action.' }, { status: 400 })
  const result = await query('update reservations set status=$1 where id=$2 returning id', [body.status, id])
  if (!result.rows.length) return NextResponse.json({ error: 'This reservation no longer exists.' }, { status: 404 })
  return NextResponse.json({ ok: true, status: body.status })
}
