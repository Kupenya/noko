import { SHADE_NAMES } from './src/lib/palette'

// Every colour comes from CSS variables set in app/layout.tsx from the admin's Theme settings.
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`
const colors: Record<string, string> = Object.fromEntries(SHADE_NAMES.map(n => [n, v(n)]))

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ...colors,
        // legacy names still used in a few places
        teal: v('primary'), copper: v('accent'), taupe: v('muted'), mint: v('accent-pale'), sage: v('soft'),
      },
      fontFamily: { display: ['var(--font-display)', 'serif'], body: ['var(--font-body)', 'sans-serif'] },
    },
  },
}
