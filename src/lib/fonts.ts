import { Bodoni_Moda, Cinzel, Cormorant_Garamond, EB_Garamond, Great_Vibes, Italiana, Jost, Karla, Lato, Libre_Baskerville, Marcellus, Montserrat, Nunito_Sans, Playfair_Display } from 'next/font/google'

// Every selectable font is declared here (next/font needs static calls). Only the defaults are
// preloaded; the others are fetched by the browser only if the theme actually uses them.

const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--ff-cormorant', display: 'swap' })
const karla = Karla({ subsets: ['latin'], variable: '--ff-karla', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], display: 'swap', preload: false, variable: '--ff-playfair' })
const bodoni = Bodoni_Moda({ adjustFontFallback: false, subsets: ['latin'], display: 'swap', preload: false, variable: '--ff-bodoni' })
const cinzel = Cinzel({ subsets: ['latin'], display: 'swap', preload: false, variable: '--ff-cinzel' })
const italiana = Italiana({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--ff-italiana' })
const marcellus = Marcellus({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--ff-marcellus' })
const baskerville = Libre_Baskerville({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '700'], style: ['normal', 'italic'], variable: '--ff-baskerville' })
const greatvibes = Great_Vibes({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--ff-greatvibes' })
const lato = Lato({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '700'], variable: '--ff-lato' })
const montserrat = Montserrat({ subsets: ['latin'], display: 'swap', preload: false, variable: '--ff-montserrat' })
const jost = Jost({ subsets: ['latin'], display: 'swap', preload: false, variable: '--ff-jost' })
const nunito = Nunito_Sans({ adjustFontFallback: false, subsets: ['latin'], display: 'swap', preload: false, variable: '--ff-nunito' })
const ebgaramond = EB_Garamond({ subsets: ['latin'], display: 'swap', preload: false, variable: '--ff-ebgaramond' })

export const fontVariableClasses = [cormorant, karla, playfair, bodoni, cinzel, italiana, marcellus, baskerville, greatvibes, lato, montserrat, jost, nunito, ebgaramond]
  .map(f => f.variable).join(' ')
