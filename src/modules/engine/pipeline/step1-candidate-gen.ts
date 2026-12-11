/**
 * Step 1 — Candidate Generation
 *
 * Builds the candidate pool from the local TMDB cache, in two parts
 * (decided 2026-08-28 — docs/INTEGRATION.md §7):
 *
 *   FRESH  titles this user has never been served — the union of
 *            (a) the most-voted unserved titles (get_candidate_titles) and
 *            (b) the nearest unserved titles to the fingerprint embedding
 *                (get_candidate_titles_by_narrative, migration 0019),
 *          so "new" means new AND relevant, not "next most voted". Under
 *          FORMULA_V2 (P1-E6) (b) is the titles the user's taste model scores
 *          highest instead (get_candidate_titles_by_taste, migration 0030).
 *          Before this
 *          the pool was the top 200 by vote count, full stop — ~17,000 of
 *          17,700 titles were never considered and every regen re-scored the
 *          same popular titles the user had already scrolled past.
 *   SEEN   titles served before but never rated (served_titles), marked
 *          `previously_served` so step3b can hold them to 20% of the batch.
 *          With FOR_YOU_V3 on (v3 F4, FOR-YOU.md DEC-6, #351) resting rules
 *          replace that 20% share: a title resting or retired is left out, and
 *          the rest compete on score like fresh ones (`previously_served:
 *          false`): flicked past means "as if never shown", and a title back
 *          from its rest is kept out of the top five where the 20 are made
 *          (src/lib/for-you-set.ts).
 *
 * Hard exclusions, applied to both pools in SQL on the composite
 * `${type}:${tmdb_id}` key (TMDB movie/TV ids collide — src/lib/title-key.ts):
 *   - dna.signals            rated / watched / named in chat
 *   - removed_titles         "Remove" — never again
 *   - watchlist markers      saved (recommendation_history, watchlist-intent.ts)
 * Anything only filtered at read time would still burn a slot in the batch and
 * an LLM rerank/explanation, which is how 26 removed titles once left a user
 * with the same 23 servable cards every regen.
 *
 * User rules (dna.contextual_logic.exclusion_rules) are applied in two
 * places, both driven by src/lib/exclusion-rules.ts:
 *   - in SQL, as genre / keyword / language array params on all three RPCs.
 *     This has to happen before the LIMIT: post-filtering alone collapsed the
 *     pool for a broad rule ("no anime" on an anime-heavy fingerprint took out
 *     most of the 150 nearest-neighbour rows and left a handful of cards).
 *   - in TypeScript afterwards, for person rules and for the conjunctions no
 *     single column expresses (anime = Animation + Japanese).
 */

import { createServiceClient } from '@/lib/supabase/service'
import { titleKey, recordKey, toRpcKeys, isSavedMarker, type MediaType } from '@/lib/title-key'
import { titleTypeFor, type ContentType } from '@/lib/content-type'
import { isExcluded, sqlExclusionParams } from '@/lib/exclusion-rules'
import type { DNASchema, SessionContext } from '@/types/dna'
import type { TitleRow } from '../types'
import { userTasteWeights } from '../scoring/taste-weights'
import { formulaV2Enabled, forYouV3Enabled } from '@/lib/flags'
import { restPlan } from '@/lib/resting'
import { TASTE_FEATURE_VERSION } from '@/lib/taste-scales/features'
import { capGenreShare, NARRATIVE_OVERFETCH } from './genre-cap'
import { hydrateTitles } from './hydrate-titles'

// Pool sizes. FRESH is two RPCs that overlap heavily for a popular-taste user,
// so the union lands between 150 and 300; SEEN is capped by vote count and is
// only there to supply the 20% slice (10 of 50), so 150 is generous.
/**
 * What the candidate pools fetch (#438): every column the filters, caps and scoring read, but not
 * `crew`, `synopsis` or `narrative_metadata`, ~2/3 of a row. The pools return ~800 rows to keep ~440
 * (the taste pool is over-fetched 3× for the genre cap), so their heavy fields were mostly thrown
 * away: ~1.7 MB a build. `crew` is loaded for the kept candidates below; plot and story data for the
 * few titles that need them (hydrate-titles.ts, from generate.ts).
 */
export const CANDIDATE_COLUMNS =
  'id, tmdb_id, title, type, genres, release_year, runtime_minutes, tmdb_rating, tmdb_vote_count, ' +
  'omdb_rating, pacing_tag, tone_tags, keywords, original_language, enriched_at, created_at'

const FRESH_BY_VOTES_LIMIT     = 150
// The narrative RPC is asked for NARRATIVE_OVERFETCH× this and cut back here,
// so the genre cap has something to swap in (genre-cap.ts).
const FRESH_BY_NARRATIVE_LIMIT = 150
// Cosine on these embeddings clusters tightly (a 15-vote title scored 0.95
// next to Shawshank at 0.96, measured 2026-08-28) — floor the taste pool so it
// isn't obscure junk the scorer has to sink. Raised 100 → 1,000 on 2026-10-21:
// at 100 the pool handed a thin fingerprint 125-vote Swedish and Turkish films
// (the composite has no popularity term to sink them), and the real pipeline
// now runs from a finished season or 10 ratings, not 15. 5,138 catalog titles
// clear 1,000 votes — plenty for a 150-row nearest-neighbour pool.
const FRESH_BY_NARRATIVE_MIN_VOTES = 1000
// The taste pool (FORMULA_V2, P1-E6) takes the narrative pool's place and
// size, and is over-fetched and genre-capped the same way. Series get a lower
// floor: only 545 series clear 1,000 votes, against 4,613 movies. Starting
// points from the plan, tuned in R3. If R2 shows the first feed is still
// mostly titles people have seen, the plan's next step is 100 by votes + 200 by taste.
const FRESH_BY_TASTE_LIMIT           = 150
const FRESH_BY_TASTE_MIN_VOTES_MOVIE = 1000
const FRESH_BY_TASTE_MIN_VOTES_TV    = 300
// A title served within this window is still on the screen it was served to
// (the rec cache and the rating counter both live 6 h — one sitting), so it is
// neither FRESH nor SEEN until the window passes.
const SEEN_COOLDOWN_MS = 6 * 60 * 60 * 1000
const SEEN_LIMIT               = 150
// PostgREST answers at most 1,000 rows a request.
const SERVED_PAGE = 1000

/**
 * Every served_titles row of this user. One read while the list is under a page. A full answer is a cut one, so
 * the list is then read again from the top, a page at a time in a stable order (the primary key's).
 *
 * 2026-12-11: an account with 2,214 served titles got its first 1,000 only. The rest, the titles shown that day
 * among them, counted as never served and as not resting: they filled the batch, the 20 left every one of them
 * out for resting, and For you was empty.
 */
async function readServedTitles(
  supabase: ReturnType<typeof createServiceClient>,
  userId: string,
  columns: string,
): Promise<{ data: unknown[] | null; error: { message: string } | null }> {
  const first = await supabase.from('served_titles').select(columns).eq('user_id', userId)
  if (first.error || (first.data ?? []).length < SERVED_PAGE) return first
  const rows: unknown[] = []
  for (let from = 0; ; from += SERVED_PAGE) {
    const { data, error } = await supabase.from('served_titles').select(columns).eq('user_id', userId)
      .order('tmdb_id').order('media_type').range(from, from + SERVED_PAGE - 1)
    if (error) return { data: null, error }
    rows.push(...(data ?? []))
    if (!data || data.length < SERVED_PAGE) return { data: rows, error: null }
  }
}

export async function getCandidates(
  dna: DNASchema,
  sessionContext?: SessionContext,
  /**
   * The Movies/Series toggle. Explicit, and it wins over anything parsed out
   * of the session request: the whole batch is built for this type, so a
   * series batch is 50 series (2026-08-29 — it used to be built type-blind
   * and filtered on the way out, leaving ~1 servable series per batch for a
   * movie-dominant fingerprint).
   */
  contentType?: ContentType,
): Promise<TitleRow[]> {
  const supabase = createServiceClient()
  const userId = dna.metadata.user_id
  // v2's taste pool needs w (three reads in a row); start it now so it overlaps the reads below (P1-G latency, #240).
  // No unhandled rejection if step 1 throws first: userTasteWeights already catches its own promise.
  const v2 = formulaV2Enabled()
  const weights = v2 ? userTasteWeights(dna) : null
  // v3 F4: resting replaces the 20% "seen" share. Flag off: today's pools, untouched.
  const resting = forYouV3Enabled()

  // ── Hard exclusions ───────────────────────────────────────
  const excluded = new Set<string>()
  for (const s of dna.signals) excluded.add(titleKey(s.type, s.tmdb_id))
  for (const h of dna.learning_loop.recommendation_history) {
    if (isSavedMarker(h)) excluded.add(recordKey(h))
  }
  // F4 needs skips + rest_until (migration 0035); '*' so a database without them still reads (no rest, then).
  const servedColumns: string = resting ? '*' : 'tmdb_id, media_type, times_served, last_served_at'
  const [{ data: removedRows, error: removedError }, { data: servedData, error: servedError }] =
    await Promise.all([
      supabase.from('removed_titles').select('tmdb_id, media_type').eq('user_id', userId),
      readServedTitles(supabase, userId, servedColumns),
    ])
  if (removedError) throw new Error(`Candidate generation failed (removed_titles): ${removedError.message}`)
  if (servedError)  throw new Error(`Candidate generation failed (served_titles): ${servedError.message}`)
  const servedRows = (servedData ?? []) as unknown as {
    tmdb_id: string; media_type: MediaType; times_served: number; last_served_at: string | null
    skips?: number; rest_until?: string | null
  }[]
  for (const r of removedRows ?? []) excluded.add(titleKey(r.media_type as MediaType, r.tmdb_id))
  const excludeKeys = toRpcKeys(excluded)

  // Served-but-unrated: everything served minus everything excluded. The
  // serve count rides along so step3b can rotate the seen slice instead of
  // re-showing the same ten highest-scoring ones every batch.
  //
  // Not what was served this sitting: those cards are still on the user's
  // screen, and step3b takes the LEAST-served first — so a "Find more" put the
  // six cards just shown at the top of the next batch, the client deduped
  // them, and the user got a couple of new titles per batch (seen live
  // 2026-11-05). They stay out of FRESH too (allServed), so they come back
  // after the cooldown, not before. A sitting cannot drain the pools: FRESH is
  // the catalog minus everything ever served, and when SEEN comes up short of
  // its ten slots step3b backfills them from FRESH.
  const seenCutoff = Date.now() - SEEN_COOLDOWN_MS
  const timesServed = new Map<string, number>()
  const allServed: string[] = []
  const blocked = resting
    ? restPlan(servedRows.map(r => ({ key: titleKey(r.media_type, r.tmdb_id), skips: r.skips ?? 0, rest_until: r.rest_until ?? null }))).blocked
    : null
  for (const r of servedRows) {
    const k = titleKey(r.media_type, r.tmdb_id)
    allServed.push(k)
    if (excluded.has(k) || blocked?.has(k)) continue
    const at = r.last_served_at ? Date.parse(r.last_served_at as string) : 0
    if (at < seenCutoff) timesServed.set(k, r.times_served as number)
  }
  const servedKeys = [...timesServed.keys()]

  // ── Parse session-level hard filters ─────────────────────
  let titleType: string | null = titleTypeFor(contentType)
  let maxRuntime: number | null = null

  if (sessionContext?.immediate_request) {
    const req = sessionContext.immediate_request.toLowerCase()
    if (!titleType) {
      if (req.includes('movie') && !req.includes('tv')) titleType = 'movie'
      if (req.includes('tv') || req.includes('show') || req.includes('series')) titleType = 'tv'
    }
    if (req.includes('short') || req.includes('quick')) maxRuntime = 100
  }

  // ── User exclusion rules → SQL params ─────────────────────
  const exclusionRules = dna.contextual_logic.exclusion_rules
  const ruleParams = sqlExclusionParams(exclusionRules)

  // ── Fetch the pools ───────────────────────────────────────
  // FRESH excludes served titles too — those belong to SEEN (or to the cooldown).
  const freshExclude = [...excludeKeys, ...allServed]

  const byVotes = supabase.rpc('get_candidate_titles', {
    watched_keys: freshExclude,
    excluded_ids: [],          // bare-id exclusions are inert (see 0014)
    title_type:   titleType,
    max_runtime:  maxRuntime,
    ...ruleParams,
  }).select(CANDIDATE_COLUMNS)

  // Taste-driven pool. v1: the nearest titles to the fingerprint embedding,
  // from the same cache/row the scorer uses. v2: the titles the taste model
  // scores highest; none while w is all zeros (no rating or pick with a
  // vector yet). Either way, if it can't be had, fall back to the popularity
  // pool alone rather than fail the whole generation.
  const tastePool = async (): Promise<{ data: TitleRow[]; error: null }> => {
    try {
      const w = await weights!
      if (w.every(x => x === 0)) return { data: [], error: null }
      const res = await supabase.rpc('get_candidate_titles_by_taste', {
        user_w:          w,
        exclude_keys:    freshExclude,
        title_type:      titleType,
        max_runtime:     maxRuntime,
        pool_limit:      FRESH_BY_TASTE_LIMIT * NARRATIVE_OVERFETCH,
        min_votes_movie: FRESH_BY_TASTE_MIN_VOTES_MOVIE,
        min_votes_tv:    FRESH_BY_TASTE_MIN_VOTES_TV,
        feature_version: TASTE_FEATURE_VERSION,
        ...ruleParams,
      }).select(CANDIDATE_COLUMNS)
      if (res.error) throw new Error(res.error.message)
      return { data: (res.data ?? []) as unknown as TitleRow[], error: null }
    } catch (err) {
      console.warn('[step1] taste pool unavailable (popularity pool only):', err instanceof Error ? err.message : err)
      return { data: [], error: null }
    }
  }
  const byNarrative = v2
    ? tastePool()
    // v1 only, loaded only then (see step 2: the AI SDK on every cold start otherwise).
    : import('../scoring/narrative-match').then(({ getUserEmbedding }) => getUserEmbedding(
      userId,
      dna.metadata.taste_version,
      dna.strand_b_narrative_dimensions,
      dna.strand_c_visceral_specs,
    ))
      .then(embedding =>
        supabase.rpc('get_candidate_titles_by_narrative', {
          query_embedding: embedding,
          exclude_keys:    freshExclude,
          title_type:      titleType,
          max_runtime:     maxRuntime,
          pool_limit:      FRESH_BY_NARRATIVE_LIMIT * NARRATIVE_OVERFETCH,
          min_votes:       FRESH_BY_NARRATIVE_MIN_VOTES,
          ...ruleParams,
        }).select(CANDIDATE_COLUMNS),
      )
      .catch(err => {
        console.warn('[step1] narrative pool unavailable (popularity pool only):', err instanceof Error ? err.message : err)
        return { data: [], error: null }
      })

  // Best-effort, like the narrative pool: the seen slice is 20% of the batch
  // at most, and this RPC matches on `type || ':' || tmdb_id` over the whole
  // catalog (7 s cold, measured 2026-10-21 with 49 keys). On 2026-10-21 it hit
  // the statement timeout on a user's 15th rating and sank the generation —
  // the precompute parked nothing, the refresh stayed armed, and the user
  // kept the cold batch. Migration 0025 indexes the expression; this keeps a
  // slow one from costing the whole batch either way.
  const seen = servedKeys.length === 0
    ? Promise.resolve({ data: [], error: null })
    : supabase.rpc('get_served_candidates', {
        served_keys:  servedKeys,
        exclude_keys: excludeKeys,
        title_type:   titleType,
        max_runtime:  maxRuntime,
        pool_limit:   SEEN_LIMIT,
        ...ruleParams,
      }).select(CANDIDATE_COLUMNS).then(res => {
        if (res.error) {
          console.error('[step1] served pool unavailable (fresh pools only):', res.error.message)
          return { data: [], error: null }
        }
        return res
      }, (err: unknown) => {
        console.error('[step1] served pool unavailable (fresh pools only):', err instanceof Error ? err.message : err)
        return { data: [], error: null }
      })

  const [votesRes, narrativeRes, seenRes] = await Promise.all([byVotes, byNarrative, seen])
  if (votesRes.error) throw new Error(`Candidate generation failed: ${votesRes.error.message}`)
  if (narrativeRes.error) throw new Error(`Candidate generation failed (narrative pool): ${narrativeRes.error.message}`)

  // Union the fresh pools on the composite key; a title in both is one candidate.
  const fresh = new Map<string, TitleRow>()
  for (const t of (votesRes.data ?? []).slice(0, FRESH_BY_VOTES_LIMIT) as unknown as TitleRow[]) {
    fresh.set(titleKey(t.type, t.tmdb_id), t)
  }
  // The narrative pool is over-fetched and cut back to FRESH_BY_NARRATIVE_LIMIT
  // with a per-genre ceiling, so the nearest-neighbour ordering can't hand the
  // scorer a pool that is 40% one genre (genre-cap.ts).
  const narrativePool = capGenreShare(
    (narrativeRes.data ?? []) as TitleRow[],
    v2 ? FRESH_BY_TASTE_LIMIT : FRESH_BY_NARRATIVE_LIMIT,
  )
  for (const t of narrativePool) {
    fresh.set(titleKey(t.type, t.tmdb_id), t)
  }
  const candidates: TitleRow[] = [
    ...[...fresh.values()].map(t => ({ ...t, previously_served: false })),
    ...((seenRes.data ?? []) as TitleRow[]).map(t => ({
      ...t,
      previously_served: !resting,
      times_served: timesServed.get(titleKey(t.type, t.tmdb_id)) ?? 1,
    })),
  ]

  // The kept candidates' crew, in one read: scoring and the person rules below need it.
  await hydrateTitles(candidates, ['crew'], true)

  // ── Post-filter: what SQL could not express ───────────────
  // Person rules (crew is JSONB the RPCs don't unnest) and conjunctions.
  // Cheap — by here the pool is a few hundred rows.
  if (exclusionRules.length === 0) return candidates

  const kept = candidates.filter(title => !isExcluded(title, exclusionRules))
  if (kept.length < candidates.length) {
    console.log(`[step1] ${candidates.length - kept.length} candidate(s) dropped by user rules`)
  }
  return kept
}
