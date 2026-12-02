import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { Recommendation } from '@/types/recommendation'

// GA4 (#464): the watchlist reports each real add and remove with the list's
// size after it; a re-save and removing a title that isn't there report nothing.

const track = vi.fn()
const size = vi.fn()
vi.mock('@/lib/analytics', () => ({ track: (...a: unknown[]) => track(...a), watchlistSize: (n: number) => size(n) }))
const { addToWatchlist, removeFromWatchlist, restoreToWatchlist, getWatchlist, hydrateWatchlist } = await import('@/lib/watchlist')

const rec = (id: string, type: 'movie' | 'tv' = 'movie') =>
  ({ id, title: id, type, year: 2000, poster_url: null, meta: '', rating: 7, match: 0.8, reason: '', where: null, motif: 'spades', palette: ['#000', '#fff'] }) as unknown as Recommendation

beforeEach(() => { localStorage.clear(); track.mockClear(); size.mockClear() })
afterEach(() => { vi.unstubAllGlobals() })

describe('watchlist analytics', () => {
  it('reports adds with the new size, and the first one as items = 1', () => {
    addToWatchlist(rec('movie:1'))
    addToWatchlist(rec('tv:2', 'tv'))
    expect(track.mock.calls).toEqual([
      ['watchlist_add', { items: 1, type: 'movie' }],
      ['watchlist_add', { items: 2, type: 'tv' }],
    ])
  })

  it('a re-save of a title already there reports nothing', () => {
    addToWatchlist(rec('movie:1'))
    track.mockClear()
    addToWatchlist(rec('movie:1'))
    expect(track).not.toHaveBeenCalled()
  })

  it('reports a remove with the size left; a missing title reports nothing', () => {
    addToWatchlist(rec('movie:1'))
    addToWatchlist(rec('movie:2'))
    track.mockClear()
    removeFromWatchlist('movie:1')
    removeFromWatchlist('movie:9')
    expect(track.mock.calls).toEqual([['watchlist_remove', { items: 1 }]])
  })

  it('keeps the size user property in step on add, remove and undo', () => {
    addToWatchlist(rec('movie:1'))
    addToWatchlist(rec('movie:2'))
    const gone = getWatchlist().find(e => e.rec.id === 'movie:1')!
    removeFromWatchlist('movie:1')
    restoreToWatchlist(gone)
    restoreToWatchlist(gone) // already back: no change, no report
    expect(size.mock.calls).toEqual([[1], [2], [1], [2]])
  })

  it('reports the size after loading the server list, so lists from before tracking count', async () => {
    const entries = [1, 2, 3].map(i => ({ rec: rec(`movie:${i}`), explain: null, rating: null, added_at: i }))
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ entries })))
    await hydrateWatchlist('u1')
    expect(size.mock.calls.at(-1)).toEqual([3])
  })

  // GA sends a user property only with the next event (measured 2026-12-01: after a load, no
  // hit carried watchlist_items until one more event), so the size is set first, then an event goes.
  const sizeThenEvent = () => expect(size.mock.invocationCallOrder.at(-1)!).toBeLessThan(track.mock.invocationCallOrder.at(-1)!)

  it('sends an event after every size change, so GA receives the size', () => {
    addToWatchlist(rec('movie:1'))
    sizeThenEvent()
    addToWatchlist(rec('movie:2'))
    sizeThenEvent()
    const gone = getWatchlist().find(e => e.rec.id === 'movie:1')!
    removeFromWatchlist('movie:1')
    sizeThenEvent()
    restoreToWatchlist(gone)
    sizeThenEvent()
    expect(track.mock.calls.at(-1)).toEqual(['watchlist_size', { items: 2 }])
  })

  it('a load sends an event after the size too', async () => {
    const entries = [1, 2, 3].map(i => ({ rec: rec(`movie:${i}`), explain: null, rating: null, added_at: i }))
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ entries })))
    await hydrateWatchlist('u1')
    sizeThenEvent()
    expect(track.mock.calls.at(-1)).toEqual(['watchlist_size', { items: 3 }])
  })
})
