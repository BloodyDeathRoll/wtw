/**
 * Higher or Lower: 15 levels, each asking one thing about its own set of
 * titles (Eran, 2026-12-05; docs/prototypes/higher-or-lower/README.md).
 * The titles and their numbers are built by scripts/build-higher-or-lower.mts
 * into data/higher-or-lower.json, which loads the first time the game starts.
 *
 * The next title is higher or lower 50/50: a coin picks the side first, then
 * a title on that side. Without it, a player who knows no films cleared
 * level 1 about 7 times in 10 by answering "lower" whenever the shown rating
 * was high; with it, about 1 in 4 (and almost never from level 4 on).
 */
import type { GameGenre } from './genres'
import type { PlayState, Title } from './brain'

export type HiloMode = 'rating' | 'year' | 'runtime' | 'boxoffice' | 'episodes'

export interface HiloLevel {
  /** The level's theme, as the lists show it ("Horror"). */
  name: string
  /** What it asks, as the level line shows it ("Ratings"; left out when the name says it). */
  stat: string
  /** The streak that clears the level. */
  size: number
  mode: HiloMode
  /** The closest two numbers may be: a difference (rating, year, minutes) or, for box office and episodes, a ratio. */
  gap: number
  /** The intro's headline. */
  ask: string
}

export const HILO_LEVELS: HiloLevel[] = [
  { name: 'Famous films', stat: 'Ratings', size: 5, mode: 'rating', gap: 1.0, ask: 'Famous films. Which is rated higher?' },
  { name: 'Which came first?', stat: 'Year', size: 5, mode: 'year', gap: 10, ask: 'Famous films. Which came out first?' },
  { name: 'Which is longer?', stat: 'Running time', size: 6, mode: 'runtime', gap: 25, ask: 'Which film is longer?' },
  { name: 'Box office', stat: 'Box office', size: 6, mode: 'boxoffice', gap: 2.2, ask: 'Which film made more at the box office?' },
  { name: 'The 80s', stat: 'Ratings', size: 6, mode: 'rating', gap: 0.7, ask: '80s films. Which is rated higher?' },
  { name: 'The 90s', stat: 'Box office', size: 7, mode: 'boxoffice', gap: 2.2, ask: '90s films. Which made more money?' },
  { name: 'Horror', stat: 'Ratings', size: 7, mode: 'rating', gap: 0.6, ask: 'Horror films. Which is rated higher?' },
  { name: 'Animation', stat: 'Year', size: 7, mode: 'year', gap: 6, ask: 'Animated films. Which came out first?' },
  { name: 'Series', stat: 'Episodes', size: 7, mode: 'episodes', gap: 2.2, ask: 'Series. Which has more episodes?' },
  { name: 'Superheroes', stat: 'Box office', size: 8, mode: 'boxoffice', gap: 1.9, ask: 'Superhero films. Which made more money?' },
  { name: 'Famous directors', stat: 'Ratings', size: 8, mode: 'rating', gap: 0.5, ask: 'Famous directors. Which is rated higher?' },
  { name: 'The 2000s', stat: 'Running time', size: 8, mode: 'runtime', gap: 15, ask: '2000s films. Which is longer?' },
  { name: 'Sci-fi', stat: 'Year', size: 8, mode: 'year', gap: 3, ask: 'Sci-fi films. Which came out first?' },
  { name: 'Deep cuts', stat: 'Ratings', size: 9, mode: 'rating', gap: 0.3, ask: 'Lesser-known films. Which is rated higher?' },
  { name: 'The finale', stat: 'Ratings', size: 10, mode: 'rating', gap: 0.3, ask: 'The finale. Which is rated higher?' },
]

/**
 * The level line: "Horror · Ratings", or just the name when it already says
 * what's asked ("Which is longer?"). The streak to reach is in the trail's last
 * slot and the intro's list; with it the line wrapped on a small phone.
 */
export const hiloLabel = (l: HiloLevel) => (l.name === l.stat || l.name.startsWith('Which') ? l.name : `${l.name} · ${l.stat}`)

/** Box office pairs are films released within this many years of each other (the numbers aren't adjusted for inflation). */
const BOX_YEARS = 10

// ── the data file ─────────────────────────────────────────────────────

/** One title as the data file keeps it, with every number a level may ask about. */
export interface HiloRaw {
  k: string; t: string; y: number | null; p: string; g: GameGenre[]
  /** "Never" genres, when wider than `g`. */
  n?: GameGenre[]
  /** Its film series, if any. */
  f?: string
  /** TMDB rating (one decimal), running time (minutes), worldwide box office ($ millions), episodes. */
  r: number; rt?: number; bo?: number; ep?: number
}

const valueOf = (r: HiloRaw, mode: HiloMode) =>
  mode === 'rating' ? r.r : mode === 'year' ? r.y ?? 0 : mode === 'runtime' ? r.rt ?? 0 : mode === 'boxoffice' ? r.bo ?? 0 : r.ep ?? 0
export interface HiloData { built: string; titles: HiloRaw[]; levels: number[][] }

/** A title in play: the app's own title when it has one, with the level's number on it. */
export type HiloTitle = Title & { hv: number }

/** Each level's titles, ready to play. Titles the app already knows keep its data (where to watch, trailer…). */
export function hiloPools(data: HiloData, known: Title[]): HiloTitle[][] {
  const byId = new Map(known.map(t => [t.id, t]))
  const titles = data.titles.map(r => {
    const own = byId.get(r.k)
    const [type, tmdb_id] = r.k.split(':') as ['movie' | 'tv', string]
    const base: Title = own ?? {
      id: r.k, tmdb_id, type, title: r.t, year: r.y, poster_path: r.p, genres: r.g, never: r.n ?? r.g,
      overview: '', creators: [], runtime: null, seasons: null, episodes: null, trailer_key: null,
      collection: r.f ?? null, characters: [], keywords: [], aliases: [], groups: [], where: null, votes: 0, rating: 0, pop: 0,
      scales: {}, crewName: null,
    }
    return { ...base, title: r.t, poster_path: r.p }
  })
  return data.levels.map((ix, lv) => ix.map(i => ({ ...titles[i], hv: valueOf(data.titles[i], HILO_LEVELS[lv].mode) })))
}

// ── the next challenger ───────────────────────────────────────────────

const far = (lv: HiloLevel, a: HiloTitle, b: HiloTitle) => {
  if (lv.mode === 'boxoffice' || lv.mode === 'episodes') {
    if (lv.mode === 'boxoffice' && Math.abs((a.year ?? 0) - (b.year ?? 0)) > BOX_YEARS) return false
    return Math.max(a.hv, b.hv) / Math.max(1, Math.min(a.hv, b.hv)) >= lv.gap
  }
  return Math.abs(a.hv - b.hv) >= lv.gap - 1e-9
}

/**
 * The next title for `current` at this level: never served before (in any
 * level), not a "Never" genre, never a near-tie, and higher or lower 50/50.
 * The first title of a run (`current` null) is any title. Null when the level
 * has run out.
 */
export function hiloPick(S: PlayState, pool: HiloTitle[], lv: HiloLevel, current: HiloTitle | null, rand = Math.random): HiloTitle | null {
  const done = new Set(S.served?.hilo ?? [])
  const blocked = (t: HiloTitle) => (t.never ?? t.genres).some(g => S.gen[g] <= -5)
  const ok = pool.filter(t => !done.has(t.id) && t.id !== current?.id && !blocked(t))
  // Prefer titles with room on both sides, so the next question can go either way too: at the
  // top of the scale there's nothing higher, and a player who knew no films could tell.
  const twoWay = (t: HiloTitle) => {
    let hi = false, lo = false
    for (const u of ok) {
      if (u.id === t.id || !far(lv, t, u)) continue
      if (u.hv > t.hv) hi = true; else lo = true
      if (hi && lo) return true
    }
    return false
  }
  const pick = (list: HiloTitle[]) => {
    const open = list.filter(twoWay), from = open.length ? open : list
    return from.length ? from[Math.floor(rand() * from.length)] : null
  }
  if (!current) return ok.length >= 2 ? pick(ok) : null
  const fair = ok.filter(t => far(lv, current, t))
  const up = fair.filter(t => t.hv > current.hv), down = fair.filter(t => t.hv < current.hv)
  const want = rand() < 0.5 ? up : down
  return pick(want.length ? want : want === up ? down : up)
}

/** How a number reads on the card: ★ 8.5 · 1999 · 2h 49m · $1.2B · 62 episodes. */
export function hiloShow(mode: HiloMode, v: number): string {
  if (mode === 'rating') return `★ ${v.toFixed(1)}`
  if (mode === 'year') return String(v)
  if (mode === 'runtime') return `${Math.floor(v / 60)}h ${String(v % 60).padStart(2, '0')}m`
  if (mode === 'episodes') return `${v} episodes`
  return v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 1 : 2).replace(/\.?0+$/, '')}B` : `$${Math.round(v)}M`
}

/** The question, the two answers (up first) and the line under them, per mode. */
export const HILO_ASK: Record<HiloMode, { q: string; up: string; down: string; what: string }> = {
  rating: { q: 'Rated higher or lower?', up: 'Higher', down: 'Lower', what: 'TMDB audience rating' },
  year: { q: 'Came out earlier or later?', up: 'Later', down: 'Earlier', what: 'Release year' },
  runtime: { q: 'Longer or shorter?', up: 'Longer', down: 'Shorter', what: 'Running time' },
  boxoffice: { q: 'Made more or less?', up: 'More', down: 'Less', what: 'Worldwide box office' },
  episodes: { q: 'More episodes or fewer?', up: 'More', down: 'Fewer', what: 'Number of episodes' },
}
