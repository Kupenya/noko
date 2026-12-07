import { NextResponse } from 'next/server'
import { getAdminEmail } from '@/lib/auth'
import { emailConfigured, emailVars, loadEmailSettings, sendMail } from '@/lib/email'
import { renderEmail } from '@/lib/emailTemplate'
import { passUrl, qrPng } from '@/lib/passes'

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
    const isPass = body.kind === 'pass'
    const link = passUrl('example-test-pass')
    const vars = { ...emailVars(settings, { name: 'Ada Example', guests: body.kind === 'declined' ? 0 : 2, invitation: 'The Example Family' }), category: 'VIP', table: '4', seat: '12', pass_link: link }
    const qr = isPass ? '<p style="text-align:center;margin:24px 0 8px;"><img src="cid:entrypass" width="240" height="240" alt="Test QR code"></p>' : ''
    const message = renderEmail({ subject, body: html }, vars, settings, qr)
    await sendMail(admin, { ...message, subject: `[Test] ${message.subject}`, attachments: isPass ? [{ filename: 'entry-pass.png', content: await qrPng(link), cid: 'entrypass' }] : undefined }, 'test')
    return NextResponse.json({ ok: true, sentTo: admin })
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'The test email could not be sent.' }, { status: 500 })
  }
}
