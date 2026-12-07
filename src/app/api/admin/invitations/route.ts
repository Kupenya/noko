import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { query } from '@/lib/postgres'
import { getAdminEmail } from '@/lib/auth'

function generateCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(8)
  let code = ''
  for (let i = 0; i < 8; i++) code += alphabet[bytes[i] % alphabet.length]
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

const MAX_SEATS = 1000
const clampSeats = (value: any) => Math.min(Math.max(Math.floor(Number(value)) || 1, 1), MAX_SEATS)

export async function GET() {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await query(`
    select i.*,
      coalesce(sum(r.guests) filter (where r.attending), 0)::int as seats_claimed,
      coalesce(json_agg(json_build_object(
        'id', r.id, 'name', r.name, 'email', r.email, 'attending', r.attending,
        'guests', r.guests, 'created_at', r.created_at
      ) order by r.created_at) filter (where r.id is not null), '[]') as rsvps
    from invitations i
    left join rsvps r on r.invitation_id = i.id
    group by i.id
    order by i.created_at desc
  `)
  return NextResponse.json({ rows: result.rows })
}

export async function POST(req: Request) {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  const householdName = String(body.householdName || '').trim()
  const email = String(body.email || '').trim().toLowerCase() || null
  const phone = String(body.phone || '').trim() || null
  const allowedGuests = clampSeats(body.allowedGuests)
  const category = String(body.category || '').trim().slice(0, 30) || null
  const tableNo = String(body.tableNo || '').trim().slice(0, 40) || null
  if (!householdName) return NextResponse.json({ error: 'Guest or household name is required.' }, { status: 400 })

  let code = generateCode()
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const result = await query(`insert into invitations (code,household_name,email,phone,allowed_guests,expires_at,category,table_no) values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`, [code, householdName, email, phone, allowedGuests, body.expiresAt || null, category, tableNo])
      return NextResponse.json({ invitation: result.rows[0] })
    } catch (error: any) {
      if (error.code !== '23505') throw error
      code = generateCode()
    }
  }
  return NextResponse.json({ error: 'Could not generate a unique code.' }, { status: 500 })
}

// Update status (active/revoked), seats, and default category/table on an invitation.
export async function PUT(req: Request) {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  const id = Number(body.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Invalid invitation.' }, { status: 400 })
  if (body.status !== undefined && !['active', 'revoked'].includes(body.status)) return NextResponse.json({ error: 'Invalid status.' }, { status: 400 })
  if (body.status) await query('update invitations set status=$1 where id=$2', [body.status, id])
  if (body.allowedGuests !== undefined) await query('update invitations set allowed_guests=$1 where id=$2', [clampSeats(body.allowedGuests), id])
  if (body.category !== undefined) await query('update invitations set category=$1 where id=$2', [String(body.category || '').trim().slice(0, 30) || null, id])
  if (body.tableNo !== undefined) await query('update invitations set table_no=$1 where id=$2', [String(body.tableNo || '').trim().slice(0, 40) || null, id])
  const result = await query('select * from invitations where id=$1', [id])
  return NextResponse.json({ invitation: result.rows[0] })
}
