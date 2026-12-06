/**
 * Higher or Lower's titles (src/app/play/data/higher-or-lower.json).
 *
 * The 15 levels (Eran, 2026-12-05; docs/prototypes/higher-or-lower/README.md):
 * each asks one thing (rating, year, running time, box office, episodes) about
 * one set of titles. Built read-only from the live catalogue (public.titles)
 * with fresh TMDB numbers:
 *
 *   1. Known titles only: English with 1,000+ TMDB votes (other languages
 *      3,000+), a poster, no documentaries, reality, talk, news or TV movies.
 *      Each level then has its own bar (level 1: 8,000+ votes, …).
 *   2. Box office is TMDB's worldwide revenue, $10M+ only, so direct-to-video
 *      films drop out.
 *   3. Up to CAP titles a level: level 1 its best-known, the others a fixed
 *      sample of everyone who qualifies. A title can sit in several levels;
 *      once shown it never comes back, in any level (lib/hilo.ts).
 *
 *   npm run build-higher-or-lower      TMDB answers are cached in the OS temp folder
 */
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServiceClient } from '@/lib/supabase/service'
import { candidateGenres, neverGenres } from '@/app/play/lib/genres'
import { HILO_LEVELS, type HiloData, type HiloRaw } from '@/app/play/lib/hilo'

const ROOT = resolve(import.meta.dirname, '..')
const OUT = resolve(ROOT, 'src/app/play/data/higher-or-lower.json')
const CACHE = resolve(tmpdir(), 'wtw-hilo-cache.json')
const KEY = process.env.TMDB_API_KEY
if (!KEY) throw new Error('TMDB_API_KEY is missing (.env.local)')

/** Titles per level: a run uses at most streak + 1, so this lasts dozens of runs. */
const CAP = 220
const SKIP_GENRES = new Set(['Documentary', 'Reality', 'Talk', 'News', 'TV Movie'])

// ── the catalogue ────────────────────────────────────────────────────
interface Row {
  tmdb_id: number; title: string; type: 'movie' | 'tv'; release_year: number | null; original_language: string | null
  poster_path: string | null; tmdb_vote_count: number; genres: { name: string }[] | null; keywords: string[] | null
  crew: { directors?: { name: string }[] } | null
}
const db = createServiceClient()
const rows: Row[] = []
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('titles')
    .select('tmdb_id,title,type,release_year,original_language,poster_path,tmdb_vote_count,genres,keywords,crew')
    .gte('tmdb_vote_count', 300).not('poster_path', 'is', null)
    .order('id').range(from, from + 499)
  if (error) throw new Error(error.message)
  rows.push(...(data as Row[]))
  if (data.length < 500) break
}
console.log(`${rows.length} catalogue titles with 300+ votes`)

// ── fresh TMDB numbers ───────────────────────────────────────────────
interface Fresh { rating: number; votes: number; revenue?: number; runtime?: number; episodes?: number; lang?: string; coll?: string | null }
const cache: Record<string, Fresh | null> = await readFile(CACHE, 'utf8').then(JSON.parse).catch(() => ({}))
async function tmdb<T>(path: string): Promise<T | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`https://api.themoviedb.org/3/${path}?api_key=${KEY}`)
    if (res.ok) return res.json() as Promise<T>
    if (res.status === 404) return null
    await new Promise(r => setTimeout(r, 1000 * (attempt + 1)))
  }
  return null
}
interface Detail { vote_average: number; vote_count: number; revenue?: number; runtime?: number; number_of_episodes?: number; original_language?: string; belongs_to_collection?: { name: string } | null }
const key = (r: Row) => `${r.type}:${r.tmdb_id}`
const todo = rows.filter(r => !(key(r) in cache))
console.log(`${todo.length} to fetch from TMDB`)
for (let i = 0; i < todo.length; i += 20) {
  await Promise.all(todo.slice(i, i + 20).map(async r => {
    const d = await tmdb<Detail>(`${r.type}/${r.tmdb_id}`)
    cache[key(r)] = d && {
      rating: d.vote_average, votes: d.vote_count, lang: d.original_language,
      ...(r.type === 'movie' ? { revenue: d.revenue, runtime: d.runtime, coll: d.belongs_to_collection?.name ?? null } : { episodes: d.number_of_episodes }),
    }
  }))
  if (i % 400 === 0) await writeFile(CACHE, JSON.stringify(cache))
}
if (todo.length) await writeFile(CACHE, JSON.stringify(cache))

// ── each title, with what the levels ask ─────────────────────────────
export interface Facts {
  r: Row; k: string; votes: number; lang: string; genres: string[]; keywords: string[]; directors: string[]
  rating: number; year: number | null; runtime: number; revenue: number; episodes: number; coll: string | null
}
const facts: Facts[] = rows.flatMap(r => {
  const f = cache[key(r)]
  if (!f || !r.poster_path) return []
  return [{
    r, k: key(r), votes: f.votes, lang: f.lang ?? r.original_language ?? '', genres: (r.genres ?? []).map(g => g.name),
    keywords: r.keywords ?? [], directors: (r.crew?.directors ?? []).map(d => d.name),
    rating: Math.round(f.rating * 10) / 10, year: r.release_year, runtime: f.runtime ?? 0,
    revenue: f.revenue ?? 0, episodes: f.episodes ?? 0, coll: f.coll ?? null,
  }]
})
const known = (t: Facts, votes = 1000) => t.votes >= (t.lang === 'en' ? votes : votes * 3) && !t.genres.some(g => SKIP_GENRES.has(g))
/** Feature films only: TMDB's shorts (Mickey's Christmas Carol, 26 min) don't count. */
const movie = (t: Facts) => t.r.type === 'movie' && t.runtime >= 60
const decade = (t: Facts, d: number) => t.year != null && t.year >= d && t.year < d + 10
const has = (t: Facts, g: string) => t.genres.includes(g)
const BOX = 10e6
const dirCount = new Map<string, number>()
for (const t of facts) if (movie(t) && known(t, 1500)) for (const d of t.directors) dirCount.set(d, (dirCount.get(d) ?? 0) + 1)
/** Directors with 10+ well-known films (Spielberg, Scorsese, Nolan…). */
const famousDirector = (t: Facts) => t.directors.some(d => (dirCount.get(d) ?? 0) >= 10)

/** Who may play at each level, in HILO_LEVELS order. Must have the level's number. */
const FILTERS: ((t: Facts) => boolean)[] = [
  t => movie(t) && known(t, 8000),                                                    //  1 Famous films · rating
  t => movie(t) && known(t, 6000) && !!t.year,                                        //  2 Which came first? · year
  t => movie(t) && known(t, 4000) && t.runtime >= 60,                                 //  3 Which is longer? · running time
  t => movie(t) && known(t, 4000) && t.revenue >= BOX && !!t.year,                    //  4 Box office
  t => movie(t) && known(t) && decade(t, 1980),                                       //  5 The 80s · rating
  t => movie(t) && known(t) && decade(t, 1990) && t.revenue >= BOX,                   //  6 The 90s · box office
  t => movie(t) && known(t) && has(t, 'Horror'),                                      //  7 Horror · rating
  t => movie(t) && known(t) && has(t, 'Animation') && !!t.year,                       //  8 Animation · year
  t => !movie(t) && known(t, 500) && t.episodes >= 6 && !has(t, 'Animation'),         //  9 Series · episodes (no 1,000-episode cartoons)
  t => movie(t) && known(t) && t.revenue >= BOX && t.keywords.some(k => k === 'superhero' || k.startsWith('marvel cinematic universe') || k.startsWith('dc extended universe')), // 10 Superheroes · box office
  t => movie(t) && known(t, 1500) && famousDirector(t),                               // 11 Famous directors · rating
  t => movie(t) && known(t, 1500) && decade(t, 2000) && t.runtime >= 60,              // 12 The 2000s · running time
  t => movie(t) && known(t) && has(t, 'Science Fiction') && !!t.year,                 // 13 Sci-fi · year
  t => movie(t) && known(t) && t.votes < 4000 && t.rating > 0,                        // 14 Deep cuts · rating
  t => movie(t) && known(t, 3000) && t.rating > 0,                                    // 15 The finale · rating, movies, no theme
]
if (FILTERS.length !== HILO_LEVELS.length) throw new Error('one filter per level')

// ── each level's titles: level 1 the best-known, the rest a fixed sample ──
/** Same sample every build (a seeded shuffle), so a rebuild only changes what TMDB changed. */
function sample<T>(list: T[], n: number, seed: number): T[] {
  let x = seed
  const rand = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648)
  const b = [...list]
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b.slice(0, n)
}
const pools = FILTERS.map(f => facts.filter(f).sort((a, b) => b.votes - a.votes))
const picked = pools.map((p, lv) => (lv === 0 ? p.slice(0, CAP) : sample(p, CAP, lv + 1)))

// ── out ──────────────────────────────────────────────────────────────
const index = new Map<string, number>()
const titles: HiloRaw[] = []
const levels = picked.map(list => list.map(t => {
  if (!index.has(t.k)) {
    const row = { type: t.r.type, genres: t.r.genres, keywords: t.r.keywords, original_language: t.r.original_language }
    const g = candidateGenres(row).firm, n = neverGenres(row, [])
    index.set(t.k, titles.length)
    titles.push({
      k: t.k, t: t.r.title, y: t.year, p: t.r.poster_path!, g,
      ...(n.length !== g.length || n.some(x => !g.includes(x)) ? { n } : {}),
      ...(t.coll ? { f: t.coll } : {}),
      r: t.rating,
      ...(t.runtime ? { rt: t.runtime } : {}),
      ...(t.revenue >= BOX ? { bo: Math.round(t.revenue / 1e5) / 10 } : {}),   // $ millions, one decimal
      ...(t.episodes ? { ep: t.episodes } : {}),
    })
  }
  return index.get(t.k)!
}))
const data: HiloData = { built: new Date().toISOString().slice(0, 10), titles, levels }
await writeFile(OUT, JSON.stringify(data))
console.log(`${titles.length} titles → ${OUT}`)
HILO_LEVELS.forEach((l, i) => console.log(`  ${String(i + 1).padStart(2)} ${l.name.padEnd(18)} ${String(levels[i].length).padStart(4)} of ${pools[i].length}  · ${levels[i].slice(0, 6).map(x => titles[x].t).join(', ')}…`))
