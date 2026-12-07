import { NextResponse } from 'next/server'
import { doorKeyValid, guestCategories, listGuests, setCheckedIn } from '@/lib/guests'

export const dynamic = 'force-dynamic'

// Usher check-in API. Access is by the door key the admin shares; no admin login needed.
export async function GET(req: Request) {
  if (!(await doorKeyValid(req.headers.get('x-door-key')))) return NextResponse.json({ error: 'This usher link is invalid or has been replaced. Ask the couple for the new link.' }, { status: 401 })
  const [guests, categories] = await Promise.all([listGuests({ includeContact: false }), guestCategories()])
  return NextResponse.json({ guests, categories })
}

export async function POST(req: Request) {
  if (!(await doorKeyValid(req.headers.get('x-door-key')))) return NextResponse.json({ error: 'This usher link is invalid or has been replaced.' }, { status: 401 })
  const body = await req.json()
  const id = Number(body.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Invalid guest.' }, { status: 400 })
  const usher = String(body.usher || '').trim().slice(0, 60) || null
  const row = await setCheckedIn(id, Number(body.checkedIn) || 0, usher)
  if (!row) return NextResponse.json({ error: 'Guest not found.' }, { status: 404 })
  return NextResponse.json({ guest: row })
}
