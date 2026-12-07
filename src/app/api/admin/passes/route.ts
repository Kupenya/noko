import { NextResponse } from 'next/server'
import { getAdminEmail } from '@/lib/auth'
import { emailConfigured } from '@/lib/email'
import { ensurePassToken, passUrl, resetPassToken, sendPass } from '@/lib/passes'

export const runtime = 'nodejs'
export const maxDuration = 60

// Send passes (a few per request; the dashboard loops through batches), get a pass link, or reset a pass.
export async function POST(req: Request) {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()

  if (body.action === 'link' || body.action === 'reset') {
    const id = Number(body.id)
    if (!Number.isInteger(id)) return NextResponse.json({ error: 'Invalid guest.' }, { status: 400 })
    const token = body.action === 'reset' ? await resetPassToken(id) : await ensurePassToken(id)
    if (!token) return NextResponse.json({ error: 'Only guests who are attending can get a pass.' }, { status: 400 })
    return NextResponse.json({ url: passUrl(token) })
  }

  if (body.action === 'send') {
    if (!emailConfigured()) return NextResponse.json({ error: 'Email is not set up on this site (SMTP_USER / SMTP_PASS). Use “Copy pass link” to share passes on WhatsApp instead.' }, { status: 400 })
    const ids: number[] = (Array.isArray(body.ids) ? body.ids : []).map(Number).filter(Number.isInteger).slice(0, 10)
    const results: { id: number; ok: boolean; error?: string }[] = []
    for (const id of ids) {
      try { await sendPass(id); results.push({ id, ok: true }) }
      catch (error: any) { results.push({ id, ok: false, error: error?.message || 'Failed' }) }
    }
    return NextResponse.json({ results })
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 })
}
