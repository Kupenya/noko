import { NextResponse } from 'next/server'
import { v2 as cloudinary } from 'cloudinary'
import { getAdminEmail } from '@/lib/auth'

// Signs a browser-to-Cloudinary upload so files never pass through this server.
// Hosts such as Vercel reject request bodies over ~4.5 MB, which broke MP3 uploads.
export async function POST() {
  if (!(await getAdminEmail())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } = process.env
  if (!cloudName || !apiKey || !secret) return NextResponse.json({ direct: false })
  const timestamp = Math.round(Date.now() / 1000)
  const folder = process.env.CLOUDINARY_FOLDER || 'wedding-site'
  const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, secret)
  return NextResponse.json({ direct: true, cloudName, apiKey, folder, timestamp, signature })
}
