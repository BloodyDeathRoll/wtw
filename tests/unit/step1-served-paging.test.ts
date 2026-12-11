import { describe, it, expect, vi, afterEach } from 'vitest'

// 2026-12-11: PostgREST answers at most 1,000 rows a request, and step 1 read served_titles in one. An account with
// 2,214 served titles got 1,000 of them: the rest (the titles shown that day among them) counted as never served and
// as not resting, filled the batch, and the 20 then left every one out for resting. For you was empty. The list is
// read in pages once the first answer comes back full.

const PAGE = 1000
const io = vi.hoisted(() => ({
  served: [] as { tmdb_id: string; media_type: string; times_served: number; last_served_at: string; skips: number; rest_until: string | null }[],
  rpcs: [] as { name: string; args: Record<string, unknown> }[],
  ranges: [] as [number, number][],
  orders: [] as string[],
}))
const row = (id: string) => ({ tmdb_id: id, type: 'movie', title: id, genres: [], crew: { directors: [], writers: [], cinematographers: [], cast: [] }, tone_tags: [], pacing_tag: null, release_year: 2020, tmdb_rating: 7, tmdb_vote_count: 5000, keywords: [], original_language: 'en' })

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: () => ({
    from: (table: string) => ({
      select: () => ({
        in: async () => ({ data: [], error: null }),
        // The real builder: awaited as it is, it answers with the first 1,000 rows at most; or it is ordered and paged.
        eq: () => {
          const all = table === 'served_titles' ? io.served : []
          const paged = {
            order: (col: string) => { io.orders.push(col); return paged },
            range: async (from: number, to: number) => { io.ranges.push([from, to]); return { data: all.slice(from, to + 1), error: null } },
          }
          return Object.assign(Promise.resolve({ data: all.slice(0, PAGE), error: null }), paged)
        },
      }),
    }),
    // supabase.rpc(...).select(CANDIDATE_COLUMNS): the result answers .select() with itself.
    rpc(name: string, args: Record<string, unknown>) { const p = this.rpcImpl(name, args); return Object.assign(p, { select: () => p }) },
    rpcImpl: async (name: string, args: Record<string, unknown>) => {
      io.rpcs.push({ name, args })
      if (name === 'get_served_candidates') return { data: (args.served_keys as string[]).slice(0, 5).map(k => row(k.split(':')[1])), error: null }
      if (name === 'get_candidate_titles') return { data: [row('v1')], error: null }
      return { data: [row('n1')], error: null }
    },
  }),
}))
vi.mock('@/modules/engine/scoring/narrative-match', () => ({
  getUserEmbedding: async () => new Array(1024).fill(0),
}))

const { getCandidates } = await import('@/modules/engine/pipeline/step1-candidate-gen')
const { createBlankDNA } = await import('@/modules/dna/blank-dna')

const weekAgo = new Date(Date.now() - 7 * 24 * 3_600_000).toISOString()
const soon = new Date(Date.now() + 7 * 24 * 3_600_000).toISOString()
const flicked = (n: number) => Array.from({ length: n }, (_, i) => ({ tmdb_id: `old${i}`, media_type: 'movie', times_served: 1, last_served_at: weekAgo, skips: 0, rest_until: null }))
const resting = { tmdb_id: 'resting', media_type: 'movie', times_served: 1, last_served_at: weekAgo, skips: 1, rest_until: soon }

afterEach(() => { vi.unstubAllEnvs(); io.rpcs.length = 0; io.ranges.length = 0; io.orders.length = 0 })

describe('step 1 — a served list longer than one answer is read whole', () => {
  it('knows a title past the first 1,000 rows was served, and that it is resting', async () => {
    vi.stubEnv('FOR_YOU_V3', 'true')
    io.served = [...flicked(2 * PAGE + 213), resting] // 2,214 rows; the resting one is the last
    await getCandidates(createBlankDNA('u1'), undefined, 'movies')

    expect(io.ranges).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
    expect(io.orders.slice(0, 2)).toEqual(['tmdb_id', 'media_type'])

    // Served: out of both fresh pools.
    for (const name of ['get_candidate_titles', 'get_candidate_titles_by_narrative']) {
      const fresh = io.rpcs.find(r => r.name === name)!
      const keys = fresh.args[name === 'get_candidate_titles' ? 'watched_keys' : 'exclude_keys'] as string[]
      expect(keys).toContain('movie:resting')
      expect(keys).toContain('movie:old2212')
    }
    // Resting: not offered again either; the flicked ones past row 1,000 are.
    const seen = io.rpcs.find(r => r.name === 'get_served_candidates')!
    expect(seen.args.served_keys).not.toContain('movie:resting')
    expect(seen.args.served_keys).toContain('movie:old2212')
    expect((seen.args.served_keys as string[]).length).toBe(2 * PAGE + 213)
  })

  it('reads a list of exactly one page again in pages, and stops at the empty one', async () => {
    io.served = flicked(PAGE)
    await getCandidates(createBlankDNA('u1'), undefined, 'movies')
    expect(io.ranges).toEqual([[0, 999], [1000, 1999]])
    expect((io.rpcs.find(r => r.name === 'get_served_candidates')!.args.served_keys as string[]).length).toBe(PAGE)
  })

  it('reads a short list once', async () => {
    io.served = flicked(3)
    await getCandidates(createBlankDNA('u1'), undefined, 'movies')
    expect(io.ranges).toEqual([])
    expect(io.rpcs.find(r => r.name === 'get_served_candidates')!.args.served_keys).toEqual(['movie:old0', 'movie:old1', 'movie:old2'])
  })
})
