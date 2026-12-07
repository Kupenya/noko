import './globals.css'
import { Cormorant_Garamond, Karla } from 'next/font/google'
import { query } from '@/lib/postgres'
import { paletteFromSettings, themeVars } from '@/lib/palette'

const display = Cormorant_Garamond({ subsets: ['latin'], weight: ['400','500','600'], variable: '--font-display' })
const body = Karla({ subsets: ['latin'], variable: '--font-body' })

// Theme colours and title come from the database, so every request reads fresh settings.
export const dynamic = 'force-dynamic'

async function loadSettings() {
  try {
    return (await query('select couple_names,primary_color,accent_color,sage_color,cream_color from site_settings where id=1')).rows[0] || {}
  } catch (error) {
    console.error('Could not load site settings:', error)
    return {}
  }
}

export async function generateMetadata() {
  const s: any = await loadSettings()
  const couple = s.couple_names && s.couple_names !== 'Our Wedding' ? s.couple_names : ''
  return {
    title: couple ? `${couple} | Our Wedding` : 'Our Wedding | Celebration & Registry',
    description: 'An intimate celebration, wedding details and gift registry.',
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const vars = themeVars(paletteFromSettings(await loadSettings())) as React.CSSProperties
  return <html lang="en" style={vars}><body className={`${display.variable} ${body.variable} font-body`}>{children}</body></html>
}
