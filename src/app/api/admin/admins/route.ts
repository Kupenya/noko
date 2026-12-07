import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { getAdminEmail } from '@/lib/auth'
import { query, withTransaction } from '@/lib/postgres'

export async function GET() {
  const me = await getAdminEmail()
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await query('select id, email, created_at from admins order by created_at')
  return NextResponse.json({ admins: result.rows, me })
}

// Add a co-admin directly (they can change the password later with "Forgot password").
export async function POST(req: Request) {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.password || '')
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 })
  if (password.length < 8) return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 })
  const inserted = await query('insert into admins (email,password_hash) values ($1,$2) on conflict (email) do nothing returning id', [email, await bcrypt.hash(password, 12)])
  if (!inserted.rows.length) return NextResponse.json({ error: 'This admin already exists.' }, { status: 409 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const me = await getAdminEmail()
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const id = Number((await req.json()).id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Invalid admin.' }, { status: 400 })
  try {
    await withTransaction(async client => {
      const admins = (await client.query('select id, email from admins for update')).rows
      const target = admins.find((a: any) => Number(a.id) === id)
      if (!target) throw new Error('Admin not found.')
      if (target.email === me) throw new Error('You cannot remove your own account. Ask another admin to do it.')
      if (admins.length <= 1) throw new Error('At least one admin must remain.')
      await client.query('delete from admins where id=$1', [id])
      await client.query('delete from password_reset_tokens where email=$1', [target.email])
    })
    return NextResponse.json({ ok: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }
}
