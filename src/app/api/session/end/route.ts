/**
 * POST /api/session/end
 *
 * The Session Brain's end-of-session hook. Given a conversation_id it:
 *   1. checks the conversation is the user's,
 *   2. ensures the user has a DNA fingerprint (bootstraps a blank one if not),
 *   3. folds the user's card ratings into a SessionSummary — the chat
 *      transcript is NOT read: the chat changes nothing in the fingerprint
 *      (DEC-5, docs/plan/PLAN.md P1-C1),
 *   4. merges it into the fingerprint via the DNA Writer (bumps taste_version),
 *   5. runs the recommendation engine, which caches fresh recs in Redis.
 *
 * After this returns, GET /api/recommendations/generate serves live,
 * poster-bearing recommendations (source: "cache") instead of mocks.
 *
 * Body: { conversation_id: string, skip_transcript?: boolean,
 *         watchlist_added?: string[] }   // "type:tmdb_id" — see step 2b
 * Response: { ok, taste_version, signal_count, rec_count, watchlist_recorded, watchlist_synced }
 *           + `page` (the first page of cards) when `more` built a batch
 *
 * v3 F1 (FOR_YOU_V3): `more` + `refresh` is For you's Refresh. The batch is built exactly as for "Find more", then
 * the new 20 are made from it and kept (src/lib/for-you-set.ts), and `page` is the whole 20. No `page` = the Refresh
 * failed, and the client keeps the 20 it has.
 */

import { NextRequest, NextResponse } from 'next/server'
import { logAuthFailure } from '@/lib/auth-guard'
import { createClient } from '@/lib/supabase/server'
import { getAuthUser } from '@/lib/supabase/auth-user'
import { enforceRateLimit } from '@/lib/rate-limit'
import { createServiceClient } from '@/lib/supabase/service'
import { endConversation } from '@/lib/conversations'
import { startTimer, type StepTimer } from '@/lib/timing'
import { buildRecPage, getRemovedKeys } from '@/lib/rec-page'
import { makeTheTwenty, readForYouSet } from '@/lib/for-you-set'
import { forYouV3Enabled } from '@/lib/flags'
import { isContentType, type ContentType } from '@/lib/content-type'
import { createBlankDNA } from '@/modules/dna/blank-dna'
import { updateSchemaFromSession } from '@/modules/dna/update-from-session'
import { invalidateDNACache } from '@/modules/dna/lib/load-save'
import { generateRecommendations } from '@/modules/engine'
import { adoptPendingBatch, supersedeQuietPrecompute } from '@/modules/engine/pipeline/precompute'
import { getCachedRecommendations } from '@/modules/engine/pipeline/step8-cache'
import { foldRatedHistoryIntoSummary } from '@/modules/session/feedback-signals'
import { hasMaterialChange, ratedTmdbIds, cacheServableUnchanged } from '@/modules/session/session-change'
import { markSavedInHistory, unmarkSavedInHistory } from '@/modules/session/watchlist-intent'
import type { DNASchema, RecommendationResult, SessionSummary } from '@/types/dna'
import type { RecPage } from '@/types/recommendation'
import { readUserDNA } from '@/modules/engine/dna-read'

export const runtime = 'nodejs'

// A call can run the recommendation pipeline; the window is generous for a real user.
const RATE_LIMIT = { scope: 'session-end', perUser: 20, windowSec: 10 * 60 }

/**
 * "Find more": the first page of the new batch rides in this response, so the
 * client needs no second request for it (~1.6 s, measured 2026-11-13).
 * Undefined on failure or an empty batch: the client then fetches the page.
 */
async function firstPage(
  userId: string,
  dna: DNASchema,
  recs: RecommendationResult[],
  contentType: ContentType,
  t: StepTimer,
  refresh: boolean,
): Promise<RecPage | undefined> {
  if (recs.length === 0) return undefined
  try {
    if (refresh) {
      // The new 20 leave out the outgoing 20 (FOR-YOU.md DEC-3). Not knowing them is no reason to fail the Refresh.
      const previous = await readForYouSet(userId, contentType).catch((err) => {
        console.warn('[session/end] the outgoing 20 unread (non-fatal):', err instanceof Error ? err.message : err)
        return null
      })
      const page = await makeTheTwenty({
        userId, dna, batch: recs, removed: getRemovedKeys(userId), contentType,
        previous: previous ?? [], source: 'refresh', mustKeep: true,
      })
      t.mark('the 20 made')
      return page
    }
    return await buildRecPage({ userId, dna, recs, removed: getRemovedKeys(userId), start: 0, contentType, source: 'find-more' })
  } catch (err) {
    console.warn('[session/end] first page failed (the client fetches it):', err instanceof Error ? err.message : err)
    t.mark('first page failed')
    return undefined
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const user = await getAuthUser(supabase)
  if (!user) {
    logAuthFailure('/api/session/end')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const limited = await enforceRateLimit(req, user.id, RATE_LIMIT)
  if (limited) return limited

  const body = await req.json().catch(() => ({}))
  const conversationId: string | undefined = body.conversation_id
  // "Find more" sets this: the same sitting continues, so the conversation is
  // not rotated (step 6). Ratings are folded regardless.
  const skipTranscript: boolean = body.skip_transcript === true
  // "Find more": the user has read the current batch to its end and wants the
  // next one. Only that button sends it (the warm-up and leave-cards calls
  // share skip_transcript but must stay no-ops).
  const wantMore: boolean = body.more === true
  // For you's Refresh (v3 F1): the next batch, as for "Find more", made into the new 20. Only with FOR_YOU_V3 on.
  const wantRefresh: boolean = wantMore && body.refresh === true && forYouV3Enabled()
  // Watchlist adds the client hasn't reported yet, piggybacked on this request
  // so saving a card costs no round-trip of its own. Ids are "type:tmdb_id".
  const watchlistAdded: string[] = Array.isArray(body.watchlist_added)
    ? body.watchlist_added.filter((v: unknown): v is string => typeof v === 'string')
    : []
  // Unsaves since the last report. Saved titles are excluded from the feed, so
  // clearing the marker is what lets an unsaved title be recommended again.
  const watchlistRemoved: string[] = Array.isArray(body.watchlist_removed)
    ? body.watchlist_removed.filter((v: unknown): v is string => typeof v === 'string')
    : []
  // Which list the user is looking at. The batch is generated for it, so a
  // "Find more" on Series returns series (2026-08-29).
  const contentType: ContentType = isContentType(body.content_type) ? body.content_type : 'all'

  if (!conversationId) {
    return NextResponse.json({ error: 'conversation_id required' }, { status: 400 })
  }

  const db = createServiceClient()

  const t = startTimer('session/end')

  // ── 1. Load conversation (ownership check) ───────────────────
  // The two reads are independent — one round trip, not two.
  const [{ data: convo }, userRow] = await Promise.all([
    db
      .from('conversations')
      .select('id, user_id')
      .eq('id', conversationId)
      .single<{ id: string; user_id: string }>(),
    // ── 2. Ensure a DNA fingerprint exists (idempotent bootstrap) ─
    // #457: the whole DNA only when it changed. A failed read is a 503 below and never falls
    // through to the blank-DNA write (before #459 it wrote a blank DNA over the real one).
    readUserDNA(user.id).then(
      (r) => ({ ok: true as const, dna: r.dna }),
      (err: unknown) => ({ ok: false as const, err }),
    ),
  ])

  if (!convo || convo.user_id !== user.id) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
  }
  if (!userRow.ok) {
    console.error('[session/end] DNA read failed:', userRow.err instanceof Error ? userRow.err.message : userRow.err)
    return NextResponse.json({ error: "Couldn't load your profile right now" }, { status: 503 })
  }
  t.mark('reads')

  let dna = userRow.dna
  if (!dna) {
    dna = createBlankDNA(user.id)
    await db
      .from('users')
      .update({ dna, updated_at: new Date().toISOString() })
      .eq('id', user.id)
  }

  const sessionNumber = (dna.metadata.total_sessions ?? 0) + 1

  // ── 2b. Record watchlist saves (an interest signal) ──────────
  // Written and persisted here, separately from the session merge, for two
  // reasons: the no-op fast path below can return before any DNA write happens
  // (a save must not be lost just because nothing else changed), and a save must
  // NOT bump taste_version — it isn't a taste change, and a bump would bust both
  // the rec cache and the embedding cache, which are keyed by version.
  //
  // Saved entries carry rating: null, so ratedTmdbIds() ignores them and the fast
  // path stays fast — which is intended: a saved title keeps showing in the feed
  // with a "Remove from watchlist" CTA rather than disappearing from it.
  let watchlistRecorded = 0
  // False when the intent write failed: the client then keeps the ids queued
  // and re-sends them at the next session end instead of marking them synced
  // (Dream 2026-10-07). A 200 alone used to mean "synced", so a transient
  // Postgres error silently and permanently dropped a save or an unsave.
  let watchlistSynced = true
  if (watchlistAdded.length > 0 || watchlistRemoved.length > 0) {
    const history = dna.learning_loop.recommendation_history
    let updated = unmarkSavedInHistory(history, watchlistRemoved)
    updated = markSavedInHistory(updated, watchlistAdded, {
      session: dna.metadata.total_sessions,
      fingerprintVersion: dna.metadata.taste_version,
    })
    if (updated !== history) {
      dna.learning_loop.recommendation_history = updated
      const { error } = await db
        .from('users')
        .update({ dna, updated_at: new Date().toISOString() })
        .eq('id', user.id)
      if (error) {
        console.error('[session/end] watchlist intent write failed (non-fatal):', error.message)
        watchlistSynced = false
      } else {
        watchlistRecorded = watchlistAdded.length
        // We wrote users.dna directly, so drop the 60s loadDNA cache — otherwise
        // the merge below could load a pre-write snapshot and lose these marks.
        await invalidateDNACache(user.id)
      }
    }
  }

  // ── 3. SessionSummary: card ratings only ─────────────────────
  // The transcript is not analysed (P1-C1): no titles, rules, moods or
  // dimension updates come from the chat. This also saves an LLM call.
  const summary: SessionSummary = {
    session_number: sessionNumber,
    new_signals: [],
    dimension_updates: {},
    open_questions_resolved: [],
    new_open_questions: [],
    recommendation_made: null,
    recommendation_accepted: null,
  }

  // ── 3b. Fold 👍/👎 card ratings into signals ──────────────────
  // Likes/dislikes land in recommendation_history at click time; converting
  // them to DNASignals here is what makes them shift scores and drop rated
  // titles from the next batch's candidates.
  const folded = await foldRatedHistoryIntoSummary(dna, summary).catch((err) => {
    console.warn('[session/end] feedback fold failed (non-fatal):', err)
    return 0
  })
  if (folded > 0) console.log(`[session/end] folded ${folded} card ratings into signals`)

  // "Find more" builds (or adopts) the next batch below: the background build
  // still waiting on the last rating must not run alongside it. Here, not at
  // the build: that waiting build wakes within QUIET_MS of the rating, and the
  // fingerprint update on the way to step 5 can take longer than that.
  if (wantMore) await supersedeQuietPrecompute(user.id, contentType)

  // ── 3c. No-op fast path (the "Find more" slowness fix) ───────
  // "Find more" POSTs here with skip_transcript. When the user rated nothing
  // and said nothing new, there is genuinely nothing to merge — yet the old
  // code still ran updateSchemaFromSession (which unconditionally bumps
  // taste_version) and a full cold recommendation pipeline (3 serial LLM
  // round-trips), only to hand back the same ~20 titles. The version bump
  // busted both the rec cache AND the embedding cache (both keyed by version),
  // guaranteeing that cold run every single click.
  //
  // If nothing material changed, skip the update + regeneration entirely and
  // return immediately. The existing cache (at the unchanged taste_version) is
  // already warm, so GET keeps serving it — turning a ~10s click into a no-op.
  //
  // The fast path is only safe when we can POSITIVELY confirm the warm cache is
  // still good to serve — i.e. it exists AND holds no title the user has since
  // rated. Two ways it can be wrong that hasMaterialChange() alone misses:
  //   1. Rated titles pre-merged at click time (mergeFeedbackSignalsLight puts
  //      the rating into dna.signals with no version bump), so the fold above
  //      dedups it to zero and hasMaterialChange returns false — yet the cache
  //      still contains that title, so a "Find more" wouldn't drop it.
  //   2. The cache is cold (6h TTL expired / never generated). Returning
  //      "unchanged" then leaves GET with nothing to serve, and it falls back
  //      to MOCKS — which we must never show a user who has a fingerprint.
  // So: fast-path ONLY when the cache is warm and rated-free; otherwise fall
  // through to regenerate (candidate-gen excludes signaled titles). This
  // self-clears — after a regen no rated title survives, so the next empty
  // "Find more" reads a warm, clean cache and correctly takes the fast path.
  if (!hasMaterialChange(summary)) {
    const ratedIds = ratedTmdbIds(dna.learning_loop.recommendation_history)
    let cacheWarmAndClean = false
    // "Find more" builds the next batch whatever the cache holds: no read.
    if (!wantMore) {
      try {
        const cached = await getCachedRecommendations(user.id, dna.metadata.taste_version, contentType)
        cacheWarmAndClean = cacheServableUnchanged(ratedIds, cached)
      } catch (err) {
        // Cache read failed — fail safe: regenerate rather than risk serving a
        // stale cache or dropping to mocks.
        console.warn('[session/end] cache check failed, regenerating:', err instanceof Error ? err.message : err)
        cacheWarmAndClean = false
      }
    }

    if (cacheWarmAndClean && !wantMore) {
      return NextResponse.json({
        ok: true,
        taste_version: dna.metadata.taste_version,
        signal_count: 0,
        rec_count: 0,
        unchanged: true,
        watchlist_recorded: watchlistRecorded,
        watchlist_synced: watchlistSynced,
      })
    }
    // "Find more" with nothing to merge: the no-op above would hand back the
    // batch the user has just finished, and the client would show nothing new.
    // Build the NEXT batch at the same taste_version — step 1 draws from titles
    // never served (step 3b lets previously served, unrated ones back in at up
    // to 20%, and the client drops any still on screen) — without the
    // fingerprint update below, which bumps the version and busts the
    // embedding cache for no new signal.
    //
    // Also when the cache holds a rated title or is cold (2026-11-13): the new
    // batch replaces it under the same version, built from signals that
    // already include every rating (the light merge). The update below did
    // nothing for this case but bump the version, and took 3.4 s (measured)
    // before the build could start.
    if (wantMore) {
      let rec_count = 0
      let warning: string | undefined
      let page: RecPage | undefined
      try {
        const adopted = await adoptPendingBatch(user.id, dna, contentType)
        const recs = adopted ?? await generateRecommendations(user.id, undefined, { dna, skipCacheRead: true, contentType })
        rec_count = recs.length
        if (rec_count === 0) warning = 'Next batch came back empty'
        t.mark(adopted ? 'batch adopted' : 'batch built')
        page = await firstPage(user.id, dna, recs, contentType, t, wantRefresh)
        t.done(adopted ? 'total (next batch, adopted precomputed)' : 'total (next batch)')
      } catch (err) {
        console.error('[session/end] next batch failed:', err)
        warning = 'Next batch could not be built'
      }
      return NextResponse.json({
        ok: true,
        taste_version: dna.metadata.taste_version,
        signal_count: 0,
        rec_count,
        watchlist_recorded: watchlistRecorded,
        watchlist_synced: watchlistSynced,
        ...(warning ? { warning } : {}),
        ...(page ? { page } : {}),
      })
    }
    // else: cache is stale (holds a rated title) or cold — fall through to
    // regenerate so the served feed is fresh, real recs (never mocks).
  }

  // ── 4. Merge into the fingerprint (bumps taste_version) ──────
  // This route read/bootstrapped users.dna DIRECTLY (bypassing saveDNA), and
  // the feedback route also writes directly — so bust the 60s loadDNA cache
  // first: updateSchemaFromSession loads via cache-first loadDNA and must see
  // the freshest history/ratings, not a warm-up-era snapshot.
  await invalidateDNACache(user.id)
  let taste_version: number
  let updated: DNASchema
  try {
    // Hand over the DNA this route already holds (watchlist marks included)
    // instead of a third users.dna read.
    updated = await updateSchemaFromSession(user.id, summary, undefined, dna)
    taste_version = updated.metadata.taste_version
  } catch (err) {
    console.error('[session/end] DNA update failed:', err)
    return NextResponse.json({ error: 'Fingerprint update failed' }, { status: 500 })
  }
  t.mark('fingerprint update')

  // ── 5. Generate + cache real recommendations ─────────────────
  let rec_count = 0
  let page: RecPage | undefined
  try {
    // A batch precomputed after the last rating (precompute.ts) is adopted as
    // the cache for the new version when its inputs still match — the common
    // case, and it turns this step into two Redis calls. Otherwise the
    // version was just bumped and the cache read would be a guaranteed miss.
    const adopted = await adoptPendingBatch(user.id, updated, contentType)
    const recs = adopted ?? await generateRecommendations(user.id, undefined, { dna: updated, skipCacheRead: true, contentType })
    rec_count = recs.length
    if (wantMore) page = await firstPage(user.id, updated, recs, contentType, t, wantRefresh)
    t.done(adopted ? 'total (adopted precomputed batch)' : 'total (regenerated)')
  } catch (err) {
    // Fingerprint is saved; recs can be regenerated on next visit.
    console.error('[session/end] recommendation generation failed:', err)
    return NextResponse.json({
      ok: true,
      taste_version,
      signal_count: summary.new_signals.length,
      rec_count: 0,
      watchlist_recorded: watchlistRecorded,
      watchlist_synced: watchlistSynced,
      warning: 'Fingerprint updated but recommendation generation failed',
    })
  }

  // ── 6. Rotate the conversation ───────────────────────────
  // A real session just ended, so the next visit starts a fresh conversation. NOT on a "Find more"
  // (skip_transcript) — that is the same sitting continuing, and rotating
  // there would split one conversation into a dozen.
  //
  // Without this nothing ever closed a conversation, so every user had exactly
  // one for life: session_number stuck at 1.
  //
  // Best-effort: a failure leaves the user in the conversation they are in,
  // which is the old behaviour rather than a broken one.
  // Inline on purpose (2026-11-05): moving this into after() was tried for
  // speed and reverted — a message sent right after "Find more" could land in
  // the conversation still being ended. The response guarantees rotation.
  if (!skipTranscript) {
    await endConversation(db, conversationId).catch(err =>
      console.warn('[session/end] conversation rotation failed (non-fatal):', err instanceof Error ? err.message : err),
    )
  }

  return NextResponse.json({
    ok: true,
    taste_version,
    signal_count: summary.new_signals.length,
    rec_count,
    watchlist_recorded: watchlistRecorded,
    watchlist_synced: watchlistSynced,
    ...(page ? { page } : {}),
  })
}
