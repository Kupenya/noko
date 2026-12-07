import { NextResponse } from 'next/server'
import { getAdminEmail } from '@/lib/auth'
import { emailConfigured, emailVars, loadEmailSettings, sendMail } from '@/lib/email'
import { renderEmail } from '@/lib/emailTemplate'

export const runtime = 'nodejs'

export async function GET() {
  const admin = (await getAdminEmail())
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ configured: emailConfigured(), adminEmail: admin, website: process.env.APP_URL || '' })
}

// Sends the template currently in the editor (saved or not) to the signed-in admin.
export async function POST(req: Request) {
  const admin = (await getAdminEmail())
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json()
  const subject = String(body.subject || '').trim()
  const html = String(body.body || '')
  if (!subject || !html.trim()) return NextResponse.json({ error: 'Add a subject and message first.' }, { status: 400 })
  try {
    const settings = await loadEmailSettings()
    const vars = emailVars(settings, { name: 'Ada Example', guests: body.kind === 'declined' ? 0 : 2, invitation: 'The Example Family' })
    const message = renderEmail({ subject, body: html }, vars, settings)
    await sendMail(admin, { ...message, subject: `[Test] ${message.subject}` })
    return NextResponse.json({ ok: true, sentTo: admin })
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'The test email could not be sent.' }, { status: 500 })
  }
}
