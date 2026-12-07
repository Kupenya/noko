import { NextResponse } from 'next/server'
import { getAdminEmail } from '@/lib/auth'
import { query } from '@/lib/postgres'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await query('select id, kind, recipient, subject, status, detail, created_at from email_log order by created_at desc limit 100')
  return NextResponse.json({ rows: result.rows })
}
