// Site-wide colour system. Admins pick four colours; every other shade is derived.
// Colours are exposed as CSS variables holding "R G B" triplets so Tailwind opacity
// modifiers (e.g. bg-primary/10) keep working. Safe to import on server and client.

export type Palette = { primary: string; accent: string; soft: string; background: string }

export const DEFAULT_PALETTE: Palette = { primary: '#173f3b', accent: '#b38a62', soft: '#edf1ec', background: '#f8f5ef' }

export const PRESETS: { name: string; palette: Palette }[] = [
  { name: 'Emerald & Gold', palette: DEFAULT_PALETTE },
  { name: 'Sage & Cream', palette: { primary: '#4f6b4a', accent: '#b89b6a', soft: '#eef1e6', background: '#faf7ef' } },
  { name: 'Navy & Champagne', palette: { primary: '#1f2a44', accent: '#c2a36b', soft: '#eceff4', background: '#f9f7f2' } },
  { name: 'Burgundy & Blush', palette: { primary: '#5c1a2b', accent: '#c08a7d', soft: '#f5e9e8', background: '#fcf8f6' } },
  { name: 'Terracotta & Sand', palette: { primary: '#8a4a2f', accent: '#c9a26b', soft: '#f3ebe1', background: '#fbf7f1' } },
  { name: 'Plum & Lavender', palette: { primary: '#4b2a5a', accent: '#b49ac4', soft: '#f0ebf4', background: '#faf8fc' } },
  { name: 'Black & Gold', palette: { primary: '#1c1c1c', accent: '#b8975a', soft: '#efede8', background: '#faf9f6' } },
]

const HEX = /^#[0-9a-f]{6}$/i

export const isHex = (value: unknown): value is string => typeof value === 'string' && HEX.test(value)

export function paletteFromSettings(settings: any): Palette {
  const s = settings || {}
  return {
    primary: isHex(s.primary_color) ? s.primary_color : DEFAULT_PALETTE.primary,
    accent: isHex(s.accent_color) ? s.accent_color : DEFAULT_PALETTE.accent,
    soft: isHex(s.sage_color) ? s.sage_color : DEFAULT_PALETTE.soft,
    background: isHex(s.cream_color) ? s.cream_color : DEFAULT_PALETTE.background,
  }
}

type RGB = [number, number, number]
const toRgb = (hex: string): RGB => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as RGB
// Mix a towards b by t (0 = a, 1 = b)
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((c, i) => Math.round(c + (b[i] - c) * t)) as RGB
const WHITE: RGB = [255, 255, 255]
const BLACK: RGB = [0, 0, 0]
const NEAR_BLACK: RGB = [20, 20, 20]

export function luminance(hex: string) {
  const [r, g, b] = toRgb(hex).map(c => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export function paletteShades(p: Palette): Record<string, RGB> {
  const primary = toRgb(p.primary)
  const accent = toRgb(p.accent)
  const cream = toRgb(p.background)
  const ink = mix(primary, NEAR_BLACK, 0.7)
  return {
    primary,
    'primary-hover': mix(primary, WHITE, 0.12),
    'primary-deep': mix(primary, BLACK, 0.3),
    accent,
    'accent-dark': mix(accent, BLACK, 0.12),
    'accent-light': mix(accent, WHITE, 0.2),
    'accent-pale': mix(accent, WHITE, 0.55),
    soft: toRgb(p.soft),
    cream,
    paper: mix(cream, WHITE, 0.7),
    ink,
    muted: mix(ink, cream, 0.35),
    'muted-light': mix(ink, cream, 0.5),
    line: mix(cream, ink, 0.12),
  }
}

export const SHADE_NAMES = Object.keys(paletteShades(DEFAULT_PALETTE))

export function themeVars(p: Palette): Record<string, string> {
  return Object.fromEntries(Object.entries(paletteShades(p)).map(([name, rgb]) => [`--c-${name}`, rgb.join(' ')]))
}

export function applyThemeVars(el: HTMLElement, p: Palette) {
  for (const [key, value] of Object.entries(themeVars(p))) el.style.setProperty(key, value)
}
