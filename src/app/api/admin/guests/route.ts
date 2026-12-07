import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { getAdminEmail } from '@/lib/auth'
import { query } from '@/lib/postgres'
import { guestCategories, listGuests, setCheckedIn } from '@/lib/guests'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const [guests, categories, settings] = await Promise.all([
    listGuests({ includeContact: true }), guestCategories(),
    query('select door_key from site_settings where id=1'),
  ])
  return NextResponse.json({ guests, categories, doorKey: settings.rows[0]?.door_key || null })
}

// Update one party's seating / check-in, the category list, or the usher key.
export async function PUT(req: Request) {
  const admin = await getAdminEmail()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  const clean = (v: any) => (v === undefined ? undefined : String(v ?? '').trim().slice(0, 40) || null)

  if (body.action === 'regenerate-door-key') {
    const key = randomBytes(18).toString('base64url')
    await query('update site_settings set door_key=$1 where id=1', [key])
    return NextResponse.json({ doorKey: key })
  }
  if (body.action === 'disable-door') {
    await query('update site_settings set door_key=null where id=1')
    return NextResponse.json({ doorKey: null })
  }
  if (body.action === 'categories') {
    const list = String(body.categories || '').split(',').map((s: string) => s.trim().slice(0, 30)).filter(Boolean)
    if (!list.length) return NextResponse.json({ error: 'Add at least one category.' }, { status: 400 })
    await query('update site_settings set guest_categories=$1 where id=1', [Array.from(new Set(list)).join(',')])
    return NextResponse.json({ categories: list })
  }

  const id = Number(body.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Invalid guest.' }, { status: 400 })
  const fields = { category: clean(body.category), table_no: clean(body.table_no), seat_no: clean(body.seat_no) }
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) await query(`update rsvps set ${key}=$1 where id=$2`, [value, id])
  }
  if (body.checkedIn !== undefined) await setCheckedIn(id, Number(body.checkedIn) || 0, `admin: ${admin}`)
  return NextResponse.json({ ok: true })
}
