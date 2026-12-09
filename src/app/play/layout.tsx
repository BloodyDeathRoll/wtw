import type { Metadata } from 'next'
import {
  Bangers, Bebas_Neue, Bowlby_One, Bungee, Cinzel_Decorative, Fredoka, Limelight, Monoton,
  Pacifico, Playfair_Display, Righteous, Shrikhand, Special_Elite,
} from 'next/font/google'
import './play.css'

// The prototype's poster/score display face. Self-hosted by next/font, so the
// CSP's font-src 'self' covers it.
const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' })

// The Other Side of the Story's edition covers (components/editions.tsx), one face each.
// Not preloaded: a browser only fetches a face once a cover on screen uses it.
const monoton = Monoton({ subsets: ['latin'], weight: '400', variable: '--font-monoton', preload: false, display: 'block' })
const playfair = Playfair_Display({ subsets: ['latin'], weight: '600', style: 'italic', variable: '--font-playfair', preload: false, display: 'block' })
const specialElite = Special_Elite({ subsets: ['latin'], weight: '400', variable: '--font-special-elite', preload: false, display: 'block' })
const fredoka = Fredoka({ subsets: ['latin'], weight: '700', variable: '--font-fredoka', preload: false, display: 'block' })
const bowlby = Bowlby_One({ subsets: ['latin'], weight: '400', variable: '--font-bowlby', preload: false, display: 'block' })
const limelight = Limelight({ subsets: ['latin'], weight: '400', variable: '--font-limelight', preload: false, display: 'block' })
const shrikhand = Shrikhand({ subsets: ['latin'], weight: '400', variable: '--font-shrikhand', preload: false, display: 'block' })
const bungee = Bungee({ subsets: ['latin'], weight: '400', variable: '--font-bungee', preload: false, display: 'block' })
const bangers = Bangers({ subsets: ['latin'], weight: '400', variable: '--font-bangers', preload: false, display: 'block' })
const cinzel = Cinzel_Decorative({ subsets: ['latin'], weight: '700', variable: '--font-cinzel', preload: false, display: 'block' })
const pacifico = Pacifico({ subsets: ['latin'], weight: '400', variable: '--font-pacifico', preload: false, display: 'block' })
const righteous = Righteous({ subsets: ['latin'], weight: '400', variable: '--font-righteous', preload: false, display: 'block' })
const COVER_FONTS = [monoton, playfair, specialElite, fredoka, bowlby, limelight, shrikhand, bungee, bangers, cinzel, pacifico, righteous].map(f => f.variable).join(' ')

export const metadata: Metadata = {
  title: 'WTW — Taste games',
  // Hidden test route (Slice 1): keep it out of search results.
  robots: { index: false, follow: false },
}

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return <div className={`wtw-play ${bebas.variable} ${COVER_FONTS}`}>{children}</div>
}
