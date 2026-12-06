import { describe, expect, it } from 'vitest'
import data from '@/app/play/data/higher-or-lower.json'
import { HILO_LEVELS, hiloLabel, hiloPick, hiloPools, hiloShow, type HiloData, type HiloTitle } from '@/app/play/lib/hilo'
import { LEVELS } from '@/app/play/lib/games'
import type { PlayState } from '@/app/play/lib/brain'

const pools = hiloPools(data as HiloData, [])
const fresh = () => ({ served: { hilo: [] as string[] }, gen: {} }) as unknown as PlayState
const seeded = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)

/** A run that always answers right, as far as the level goes. */
function run(lv: number, S: PlayState, rand: () => number): HiloTitle[] {
  const level = HILO_LEVELS[lv]
  const seen = [hiloPick(S, pools[lv], level, null, rand)!]
  S.served!.hilo!.push(seen[0].id)
  while (seen.length <= level.size) {
    const b = hiloPick(S, pools[lv], level, seen[seen.length - 1], rand)
    if (!b) break
    S.served!.hilo!.push(b.id)
    seen.push(b)
  }
  return seen
}

describe('Higher or Lower', () => {
  it('has 15 levels, streaks building from 5 to 10, and every level has its titles', () => {
    expect(HILO_LEVELS.map(l => l.size)).toEqual([5, 5, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 8, 9, 10])
    expect(LEVELS.hilo).toHaveLength(15)
    expect(pools).toHaveLength(15)
    for (const p of pools) expect(p.length).toBeGreaterThanOrEqual(150)
    for (const [i, p] of pools.entries()) for (const t of p) expect(t.hv, `${t.title} at level ${i + 1}`).toBeGreaterThan(0)
  })

  it('a full run never repeats a title and never asks a near-tie', () => {
    for (const [lv, level] of HILO_LEVELS.entries()) {
      const S = fresh()
      const seen = run(lv, S, seeded(lv + 1))
      expect(seen).toHaveLength(level.size + 1)
      expect(new Set(seen.map(t => t.id)).size).toBe(seen.length)
      for (let i = 1; i < seen.length; i++) {
        const [a, b] = [seen[i - 1], seen[i]]
        if (level.mode === 'boxoffice' || level.mode === 'episodes') expect(Math.max(a.hv, b.hv) / Math.min(a.hv, b.hv)).toBeGreaterThanOrEqual(level.gap)
        else expect(Math.abs(a.hv - b.hv)).toBeGreaterThanOrEqual(level.gap - 1e-9)
        if (level.mode === 'boxoffice') expect(Math.abs((a.year ?? 0) - (b.year ?? 0))).toBeLessThanOrEqual(10)
      }
    }
  })

  it('never serves a title shown before, in any level', () => {
    const S = fresh()
    const shown = HILO_LEVELS.flatMap((_, lv) => run(lv, S, seeded(99 + lv)))
    expect(new Set(shown.map(t => t.id)).size).toBe(shown.length)
  })

  it('the next title is higher about as often as lower', () => {
    let up = 0, n = 0
    for (let r = 0; r < 200; r++) {
      const seen = run(0, fresh(), seeded(1000 + r))
      for (let i = 1; i < seen.length; i++) { n++; if (seen[i].hv > seen[i - 1].hv) up++ }
    }
    expect(up / n).toBeGreaterThan(0.4)
    expect(up / n).toBeLessThan(0.6)
  })

  it('skips a "Never" genre', () => {
    const S = fresh()
    S.gen = { horror: -5 } as PlayState['gen']
    const horror = HILO_LEVELS.findIndex(l => l.name === 'Horror')
    for (let i = 0; i < 20; i++) expect(hiloPick(S, pools[horror], HILO_LEVELS[horror], null, seeded(i))).toBeNull()
  })

  it('reads numbers the way the card shows them', () => {
    expect(hiloShow('rating', 8.5)).toBe('★ 8.5')
    expect(hiloShow('runtime', 169)).toBe('2h 49m')
    expect(hiloShow('boxoffice', 845.3)).toBe('$845M')
    expect(hiloShow('boxoffice', 2799)).toBe('$2.8B')
    expect(hiloShow('episodes', 62)).toBe('62 episodes')
    expect(hiloLabel(HILO_LEVELS[3])).toBe('Box office')
    expect(hiloLabel(HILO_LEVELS[9])).toBe('Superheroes · Box office')
  })
})
