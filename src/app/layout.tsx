import './globals.css'
import type { Metadata } from 'next'
import { query } from '@/lib/postgres'
import { paletteFromSettings, themeVars } from '@/lib/palette'
import { fontVars } from '@/lib/fontOptions'
import { fontVariableClasses } from '@/lib/fonts'
import { cloudinaryResize } from '@/lib/media'

// Theme, fonts, icon and share preview come from the database, so read fresh settings per request.
export const dynamic = 'force-dynamic'

async function loadSettings() {
  try {
    return (await query('select * from site_settings where id=1')).rows[0] || {}
  } catch (error) {
    console.error('Could not load site settings:', error)
    return {}
  }
}

const fmtDate = (value: any) => {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(typeof value === 'string' ? value : new Date(value).toISOString()) : null
  return match ? new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''
}

export async function generateMetadata(): Promise<Metadata> {
  const s: any = await loadSettings()
  const couple = s.couple_names && s.couple_names !== 'Our Wedding' ? s.couple_names : ''
  const title = couple ? `${couple} | Our Wedding` : 'Our Wedding | Celebration & Registry'
  // Link previews are public, so the default text leaves out the venue.
  const description = s.share_description || [s.tagline, fmtDate(s.wedding_date)].filter(Boolean).join(' · ') || 'An intimate celebration, wedding details and gift registry.'
  // 1200x630 JPEG keeps WhatsApp/iMessage/Facebook previews sharp and under their size limits.
  const shareImage = cloudinaryResize(s.share_image || s.hero_image, 'c_fill,g_auto,w_1200,h_630,q_auto,f_jpg')
  const icon = s.favicon ? cloudinaryResize(s.favicon, 'c_fill,w_64,h_64,f_png') : undefined
  const appleIcon = s.favicon ? cloudinaryResize(s.favicon, 'c_fill,w_180,h_180,f_png') : undefined
  let metadataBase: URL | undefined
  try { metadataBase = process.env.APP_URL ? new URL(process.env.APP_URL) : undefined } catch {}

  return {
    metadataBase,
    title,
    description,
    icons: icon ? { icon, apple: appleIcon } : undefined,
    openGraph: { type: 'website', title: couple || title, description, images: shareImage ? [{ url: shareImage, width: 1200, height: 630 }] : undefined },
    twitter: { card: shareImage ? 'summary_large_image' : 'summary', title: couple || title, description, images: shareImage ? [shareImage] : undefined },
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await loadSettings()
  const style = { ...themeVars(paletteFromSettings(settings)), ...fontVars(settings) } as React.CSSProperties
  return <html lang="en" className={fontVariableClasses} style={style}><body className="font-body">{children}</body></html>
}
