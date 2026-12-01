import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, within, waitFor, cleanup, act } from '@testing-library/react'
import RecommendationsView from '@/modules/session/recommendations/RecommendationsView'
import { addToWatchlist, getWatchlist } from '@/lib/watchlist'
import type { Recommendation, RecPage } from '@/types/recommendation'

// v3.1 (FOR-YOU.md DEC-4 superseded, Eran 2026-12-01; docs/prototypes/for-you-v31): under FOR_YOU_V3, a card you act
// on (Loved, Liked, Disliked, Add to Watchlist, Hide) folds into a note with Undo, in its place. Undo brings it back,
// unmarked. Notes last while you're on For you; come back and the cards you acted on are gone. The top line counts
// what's left; with nothing left, the end card alone says you've been through them.

const card = (n: number, rated?: Recommendation['rated']): Recommendation => ({
  id: `movie:${n}`, title: `Title ${n}`, type: 'movie', year: 2020, poster_url: null, meta: '1h 40m',
  rating: 7, match: 0.8, reason: 'r', where: null, motif: 'dot', palette: ['#000', '#fff'], ...(rated ? { rated } : {}),
})
const range = (from: number, n = 20) => Array.from({ length: n }, (_, i) => from + i)
const setOf = (cards: Recommendation[]): RecPage => ({
  recommendations: cards, next_offset: cards.length, has_more: false, source: 'set', taste_version: 7, set: true,
})

let serverSet: RecPage
let feedbackOk = true
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  localStorage.clear()
  feedbackOk = true
  serverSet = setOf(range(1).map((n) => card(n)))
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} })
  Element.prototype.scrollTo = () => {}
  fetchMock = vi.fn(async (url: string) => {
    const u = String(url)
    if (u.startsWith('/api/recommendations/generate')) return new Response(JSON.stringify(serverSet))
    if (u.startsWith('/api/recommendations/feedback') && !feedbackOk) return new Response('{}', { status: 500 })
    if (u.startsWith('/api/recommendations/explain')) return new Response('{}', { status: 404 })
    return new Response(JSON.stringify({ ok: true }))
  })
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubEnv('FOR_YOU_V3', 'true')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

const view = (props: { onTalk?: () => void } = {}) => (
  <RecommendationsView onBack={() => {}} contentType="all" onRefresh={vi.fn()} {...props} />
)
const cardOf = (title: string) => screen.getByRole('heading', { name: title }).closest('article') as HTMLElement
const headings = () => screen.queryAllByRole('heading').map((h) => h.textContent).filter((t) => t?.startsWith('Title'))
const notes = () => screen.queryAllByRole('status').filter((n) => n.querySelector('button')?.textContent === 'Undo')
const feedbackCalls = (method: string) =>
  fetchMock.mock.calls.filter(([url, init]) => url === '/api/recommendations/feedback' && init?.method === method)

describe('<RecommendationsView /> a card you act on folds into a note (v3.1)', () => {
  it('Loved: the note in its place, with its icon and Undo; the next card moves up and the count drops', async () => {
    render(view())
    await screen.findByText('Title 20')
    expect(screen.getByText('20 picks left')).toBeTruthy()

    fireEvent.click(within(cardOf('Title 1')).getByRole('button', { name: 'Loved it' }))
    const [note] = notes()
    expect(note.textContent).toBe('Loved. Title 1 is saved to Seen.Undo')
    expect(note.querySelector('b')?.textContent).toBe('Title 1')
    expect(note.querySelector('svg.lucide-heart')).toBeTruthy()
    // Untouched cards keep their order; the acted-on one is no longer a card.
    expect(headings().slice(0, 3)).toEqual(['Title 2', 'Title 3', 'Title 4'])
    expect(screen.getByText('19 picks left')).toBeTruthy()
    await waitFor(() => expect(feedbackCalls('POST')).toHaveLength(1))
  })

  it('Liked, Disliked and Add to Watchlist each say what you did, with their own icon', async () => {
    render(view())
    await screen.findByText('Title 20')
    fireEvent.click(within(cardOf('Title 1')).getByRole('button', { name: 'Liked it' }))
    fireEvent.click(within(cardOf('Title 2')).getByRole('button', { name: "Watched it, didn't like it" }))
    fireEvent.click(within(cardOf('Title 3')).getByRole('button', { name: /^Add to Watchlist/ }))
    fireEvent.click(within(cardOf('Title 4')).getByRole('button', { name: 'Hide' }))
    const [liked, disliked, added, hidden] = notes()
    expect(liked.textContent).toBe('Liked. Title 1 is saved to Seen.Undo')
    expect(liked.querySelector('svg.lucide-thumbs-up')).toBeTruthy()
    expect(disliked.textContent).toBe('Disliked. Title 2 is saved to Seen.Undo')
    expect(disliked.querySelector('svg.lucide-thumbs-down')).toBeTruthy()
    expect(added.textContent).toBe('Added. Title 3 is in your Watchlist.Undo')
    expect(added.querySelector('svg.lucide-bookmark')).toBeTruthy()
    expect(hidden.textContent).toBe('Hidden. You won’t see Title 4 again.Your taste isn’t changed.Undo')
    expect(hidden.querySelector('svg.lucide-eye-off')).toBeTruthy()
    expect(getWatchlist().map((e) => e.rec.id)).toEqual(['movie:3'])
    expect(screen.getByText('16 picks left')).toBeTruthy()
  })

  it('Undo on a rating: the un-rate goes out and the card is back in place, unmarked', async () => {
    render(view())
    await screen.findByText('Title 20')
    fireEvent.click(within(cardOf('Title 2')).getByRole('button', { name: 'Loved it' }))
    fireEvent.click(within(notes()[0]).getByRole('button', { name: 'Undo' }))
    expect(notes()).toHaveLength(0)
    expect(headings().slice(0, 3)).toEqual(['Title 1', 'Title 2', 'Title 3'])
    expect(within(cardOf('Title 2')).getByRole('button', { name: 'Loved it' }).getAttribute('aria-pressed')).toBe('false')
    expect(within(cardOf('Title 2')).getByText('Seen it? Tell me, and your picks get sharper')).toBeTruthy()
    expect(screen.getByText('20 picks left')).toBeTruthy()
    await waitFor(() => expect(feedbackCalls('DELETE')).toHaveLength(1))
  })

  it('Undo on Add to Watchlist: off the Watchlist again, and the card is back offering Add', async () => {
    render(view())
    await screen.findByText('Title 20')
    fireEvent.click(within(cardOf('Title 1')).getByRole('button', { name: /^Add to Watchlist/ }))
    expect(getWatchlist()).toHaveLength(1)
    fireEvent.click(within(notes()[0]).getByRole('button', { name: 'Undo' }))
    expect(getWatchlist()).toHaveLength(0)
    expect(within(cardOf('Title 1')).getByRole('button', { name: /^Add to Watchlist/ })).toBeTruthy()
    // The explain snapshot landing after the Undo doesn't put it back.
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => String(u).startsWith('/api/recommendations/explain'))).toBe(true))
    expect(getWatchlist()).toHaveLength(0)
  })

  it('a rating that fails to save puts the card back and says so', async () => {
    feedbackOk = false
    render(view())
    await screen.findByText('Title 20')
    fireEvent.click(within(cardOf('Title 1')).getByRole('button', { name: 'Loved it' }))
    expect(notes()).toHaveLength(1)
    await screen.findByText("That rating didn't save — try again.")
    expect(notes()).toHaveLength(0)
    expect(within(cardOf('Title 1')).getByRole('button', { name: 'Loved it' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('"1 pick left" for one', async () => {
    serverSet = setOf([card(1), card(2)])
    render(view())
    await screen.findByText('Title 2')
    expect(screen.getByText('2 picks left')).toBeTruthy()
    fireEvent.click(within(cardOf('Title 1')).getByRole('button', { name: 'Hide' }))
    expect(screen.getByText('1 pick left')).toBeTruthy()
  })
})

describe('coming back (v3.1): only the cards you haven\'t acted on', () => {
  it('the server\'s 20 with a rated card and a saved one: both gone, the rest in order, and the count', async () => {
    addToWatchlist(card(3))
    serverSet = setOf(range(1).map((n) => card(n, n === 5 ? 'loved' : undefined)))
    render(view())
    await screen.findByText('Title 20')
    expect(screen.queryByText('Title 3')).toBeNull()
    expect(screen.queryByText('Title 5')).toBeNull()
    expect(headings().slice(0, 4)).toEqual(['Title 1', 'Title 2', 'Title 4', 'Title 6'])
    expect(screen.getByText('18 picks left')).toBeTruthy()
    expect(notes()).toHaveLength(0)
  })

  it('the app put away a long while: the notes go, with their cards; a short glance away keeps them', async () => {
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    let state: DocumentVisibilityState = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => state)
    const away = (ms: number) => act(() => {
      state = 'hidden'
      document.dispatchEvent(new Event('visibilitychange'))
      now += ms
      state = 'visible'
      document.dispatchEvent(new Event('visibilitychange'))
    })
    render(view())
    await screen.findByText('Title 20')
    fireEvent.click(within(cardOf('Title 1')).getByRole('button', { name: 'Hide' }))
    fireEvent.click(within(cardOf('Title 2')).getByRole('button', { name: 'Liked it' }))

    away(60_000) // a trailer, the share sheet
    expect(notes()).toHaveLength(2)

    away(11 * 60_000)
    expect(notes()).toHaveLength(0)
    expect(screen.queryByText('Title 1')).toBeNull()
    expect(screen.queryByText('Title 2')).toBeNull()
    expect(headings()[0]).toBe('Title 3')
    expect(screen.getByText('18 picks left')).toBeTruthy()
  })
})

describe('the end card (v3.1)', () => {
  it('after the last card: the new words, the button and the chat', async () => {
    render(view({ onTalk: vi.fn() }))
    await screen.findByText('Title 20')
    const end = screen.getByRole('group', { name: 'That’s the end of your picks' })
    expect(within(end).getByText(
      'Want 20 new ones? Any you skipped will come back later. Or tell me what you’re in the mood for.',
    )).toBeTruthy()
    expect(within(end).getByRole('button', { name: 'Get 20 new picks' })).toBeTruthy()
    expect(within(end).getByRole('button', { name: 'Tell me what you want' })).toBeTruthy()
  })

  it('every card acted on, coming back: only the end card, with no top line', async () => {
    serverSet = setOf(range(1, 3).map((n) => card(n, 'liked')))
    render(view({ onTalk: vi.fn() }))
    const end = await screen.findByRole('group', { name: 'You’ve been through your 20' })
    expect(within(end).getByText('Want 20 new ones? Or tell me what you’re in the mood for, and I’ll look for it.')).toBeTruthy()
    expect(headings()).toEqual([])
    expect(screen.queryByText(/picks? left/)).toBeNull()
    // The list's first thing is the end card.
    expect(document.querySelector('[data-tab-scroll]')?.firstElementChild).toBe(end)
  })

  it('chat off: "Want 20 new ones?" and the button alone', async () => {
    serverSet = setOf(range(1, 3).map((n) => card(n, 'liked')))
    render(view())
    const end = await screen.findByRole('group', { name: 'You’ve been through your 20' })
    expect(within(end).getByText('Want 20 new ones?')).toBeTruthy()
    expect(within(end).queryByRole('button', { name: 'Tell me what you want' })).toBeNull()
  })

  it('acting on the last card here: the notes stay above it, the top line goes', async () => {
    serverSet = setOf([card(1)])
    render(view())
    await screen.findByText('Title 1')
    fireEvent.click(within(cardOf('Title 1')).getByRole('button', { name: 'Hide' }))
    expect(notes()).toHaveLength(1)
    expect(screen.queryByText(/picks? left/)).toBeNull()
    expect(screen.getByRole('group', { name: 'You’ve been through your 20' })).toBeTruthy()
  })
})
