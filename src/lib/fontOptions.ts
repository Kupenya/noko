// Font choices offered in the admin Theme tab. Pure data so client components can use it;
// the actual font loading lives in lib/fonts.ts (next/font, server only).
import { Palette, PRESETS } from './palette'

export type FontOption = { key: string; label: string; cssVar: string; sample: string }

export const DISPLAY_FONTS: FontOption[] = [
  { key: 'cormorant', label: 'Cormorant Garamond', cssVar: '--ff-cormorant', sample: 'Classic, airy serif' },
  { key: 'playfair', label: 'Playfair Display', cssVar: '--ff-playfair', sample: 'Elegant high-contrast serif' },
  { key: 'bodoni', label: 'Bodoni Moda', cssVar: '--ff-bodoni', sample: 'Fashion-editorial serif' },
  { key: 'cinzel', label: 'Cinzel', cssVar: '--ff-cinzel', sample: 'Formal engraved capitals' },
  { key: 'italiana', label: 'Italiana', cssVar: '--ff-italiana', sample: 'Thin, modern and refined' },
  { key: 'marcellus', label: 'Marcellus', cssVar: '--ff-marcellus', sample: 'Soft classical capitals' },
  { key: 'baskerville', label: 'Libre Baskerville', cssVar: '--ff-baskerville', sample: 'Traditional book serif' },
  { key: 'greatvibes', label: 'Great Vibes', cssVar: '--ff-greatvibes', sample: 'Flowing script' },
]

export const BODY_FONTS: FontOption[] = [
  { key: 'karla', label: 'Karla', cssVar: '--ff-karla', sample: 'Friendly grotesque' },
  { key: 'lato', label: 'Lato', cssVar: '--ff-lato', sample: 'Warm and neutral' },
  { key: 'montserrat', label: 'Montserrat', cssVar: '--ff-montserrat', sample: 'Geometric, modern' },
  { key: 'jost', label: 'Jost', cssVar: '--ff-jost', sample: 'Clean art-deco sans' },
  { key: 'nunito', label: 'Nunito Sans', cssVar: '--ff-nunito', sample: 'Rounded and soft' },
  { key: 'ebgaramond', label: 'EB Garamond', cssVar: '--ff-ebgaramond', sample: 'All-serif, bookish' },
]

export const DEFAULT_FONTS = { display: 'cormorant', body: 'karla' }

export function fontsFromSettings(s: any) {
  const display = DISPLAY_FONTS.find(f => f.key === s?.font_display) || DISPLAY_FONTS[0]
  const body = BODY_FONTS.find(f => f.key === s?.font_body) || BODY_FONTS[0]
  return { display, body }
}

export function fontVars(s: any): Record<string, string> {
  const { display, body } = fontsFromSettings(s)
  return { '--font-display': `var(${display.cssVar})`, '--font-body': `var(${body.cssVar})` }
}

const palette = (name: string): Palette => PRESETS.find(p => p.name === name)!.palette

// Ready-made colour + font combinations for couples who would rather not choose.
export const LOOKS: { name: string; mood: string; palette: Palette; display: string; body: string }[] = [
  { name: 'Garden Classic', mood: 'Timeless, green and gold', palette: palette('Emerald & Gold'), display: 'cormorant', body: 'karla' },
  { name: 'Soft Sage', mood: 'Natural, calm, outdoor', palette: palette('Sage & Cream'), display: 'italiana', body: 'jost' },
  { name: 'Black Tie', mood: 'Formal evening glamour', palette: palette('Black & Gold'), display: 'cinzel', body: 'montserrat' },
  { name: 'Romantic Blush', mood: 'Warm, soft and romantic', palette: palette('Burgundy & Blush'), display: 'greatvibes', body: 'lato' },
  { name: 'Coastal Navy', mood: 'Crisp, nautical, classic', palette: palette('Navy & Champagne'), display: 'playfair', body: 'nunito' },
  { name: 'Desert Sun', mood: 'Earthy, boho, relaxed', palette: palette('Terracotta & Sand'), display: 'marcellus', body: 'jost' },
  { name: 'Royal Plum', mood: 'Regal and rich', palette: palette('Plum & Lavender'), display: 'bodoni', body: 'ebgaramond' },
]
