'use client'
/*
 * The Other Side of the Story, in editions (Eran, 2026-12-06; mocks and the playable
 * prototype in docs/prototypes/other-editions): each edition's cover, the title card
 * an edition opens with, the end screen, and the grid of every edition.
 * Covers are lettering and colour only, never the edition's posters (they'd give the answers away).
 */
import { useEffect, useState } from 'react'
import { EDITIONS, editionByKey, editionName, editionScores, editionsFor, nextEdition, type CoverKind, type Edition } from '../lib/editions'
import type { Ctl } from './types'
import { Marked } from './ui'

/** What's written on each cover; `v` is the volume line ("VOL. 2"). */
function coverInner(kind: CoverKind, v: React.ReactNode) {
  switch (kind) {
    case '70s': return <><span className="t">70s</span><span className="e">EDITION</span>{v}</>
    case '80s': return <><span className="sun" /><span className="t">80s</span><span className="e">EDITION</span>{v}</>
    case '90s': return <><span className="t">90s</span><span className="e">EDITION</span>{v}</>
    case 'directors': return <><span className="e">GREAT</span><span className="t">Directors</span>{v}</>
    case 'oscar': return <><span className="rule" /><span className="t">Award<br />Winners</span><span className="rule" />{v}</>
    case 'anim': return <><span className="t">Animated</span>{v}</>
    case 'heroes': return <><span className="t">Super&shy;heroes</span>{v}</>
    case 'magic': return <><span className="moon" /><span className="t">Magic &amp;<br />Fantasy</span>{v}</>
    case 'scifi': return <><span className="t">Sci-fi</span>{v}</>
    case 'thriller': return <><span className="stamp">CASE FILE</span><span className="t">Thrillers</span>{v}</>
    case 'comedy': return <><span className="t">Comedy</span>{v}</>
    case 'love': return <><span className="ht" aria-hidden>♥</span><span className="t">Love<br />Stories</span>{v}</>
    case 'sitcom': return <><span className="bub"><span className="t">Sitcoms</span></span><span className="e">HA HA HA</span>{v}</>
    case 'crimetv': return <><span className="tape a">CRIME SCENE · DO NOT CROSS · CRIME SCENE</span><span className="t">Crime<br />Series</span><span className="tape b">DO NOT CROSS · CRIME SCENE · DO NOT CROSS</span>{v}</>
    case 'series': return <><span className="tv"><span className="t">Series</span></span><span className="legs" />{v}</>
  }
}

const GRAIN: CoverKind[] = ['thriller', 'oscar', 'directors', '70s']

/** An edition's cover at `w` px wide (3:4). `w` null: sized by the CSS (the grid). */
export function EditionCover({ e, w, vol = true }: { e: Edition; w: number | null; vol?: boolean }) {
  const v = vol && e.vol ? <span className="v">VOL. {e.vol}</span> : null
  return (
    <div className={`cv cv-${e.kind}${GRAIN.includes(e.kind) ? ' grain' : ''}${e.vol && e.vol > 1 ? ` vol${e.vol}` : ''}`}
      style={w ? { ['--w' as string]: `${w}px` } : undefined} aria-hidden>
      {coverInner(e.kind, v)}
    </div>
  )
}

/** The line under the game's name while playing: a tiny cover and the edition's name. */
export function EditionLine({ e }: { e: Edition }) {
  return <span className="edline"><EditionCover e={e} w={18} vol={false} /><span>{editionName(e)}</span></span>
}

/** The edition's cover, big, for a moment before the first story (tap to skip). */
export function EditionTitle({ ctl }: { ctl: Ctl }) {
  const e = editionByKey(ctl.ui.game?.edition)!
  const [out, setOut] = useState(false)
  const { otherTitleDone } = ctl
  useEffect(() => {
    const a = setTimeout(() => setOut(true), 1500)
    const b = setTimeout(otherTitleDone, 1830)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [otherTitleDone])
  return (
    <button type="button" className={`tcard${out ? ' out' : ''}`} onClick={otherTitleDone} aria-label={`${editionName(e)}. Tap to start`}>
      <div className={`glow cv-${e.kind}`} aria-hidden />
      <EditionCover e={e} w={null} />
    </button>
  )
}

const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
)

/** The end of an edition: the score, the five posters with their points, a few facts, and what's next. */
export function OtherOver({ ctl }: { ctl: Ctl }) {
  const g = ctl.ui.game!, o = g.other!, sm = g.summary!
  const e = editionByKey(g.edition)!
  const next = nextEdition(ctl.S, ctl.T)
  return (
    <div className="gover other-over">
      <div className="mid">
        <div className="glevel"><EditionLine e={e} /></div>
        {sm.big && <div className="bigscore">{sm.big}</div>}
        <h2>{sm.headline}</h2>
        <div className="round">
          {o.deck.map((t, i) => (
            <div key={t.id} className={o.res[i] ? '' : 'miss'}>
              {t.poster_path
                // eslint-disable-next-line @next/next/no-img-element -- TMDB CDN, already allowed by the CSP
                ? <img src={`https://image.tmdb.org/t/p/w185${t.poster_path}`} alt={t.title} />
                : <span className="noimg">{t.title}</span>}
              <span>{o.res[i] ? `+${o.res[i]}` : 'missed'}</span>
            </div>
          ))}
        </div>
        {sm.lines.length > 0 && <div className="learned-box"><ul>{sm.lines.map(l => <li key={l}><span><Marked text={l} /></span></li>)}</ul></div>}
      </div>
      {next ? (
        <>
          <button type="button" className="nextup" onClick={ctl.otherEditions}>
            <EditionCover e={next} w={40} />
            <span className="nx"><small>NEXT UP</small><b>{editionName(next)}</b></span>
            <span className="all">All editions<Chevron /></span>
          </button>
          <button className="cta" onClick={() => ctl.otherEdition(next.key)}>Next edition</button>
        </>
      ) : (
        <button className="cta" onClick={ctl.otherEditions}>All editions</button>
      )}
    </div>
  )
}

/** Every edition as a cover: new ones first, then the played ones (black and white, with the score). Tap one, then Start. */
export function EditionShelf({ ctl }: { ctl: Ctl }) {
  const { S, T } = ctl
  const mine = editionsFor(S, T)
  const scores = editionScores(S)
  const fresh = mine.filter(e => scores[e.key] === undefined)
  // Played: the most recent first (the order they were finished in is the order keys were added).
  const played = Object.keys(scores).reverse().map(k => mine.find(e => e.key === k)).filter((e): e is Edition => !!e)
  const [sel, setSel] = useState((fresh[0] ?? played[0] ?? EDITIONS[0]).key)
  const s = editionByKey(sel)!
  const item = (e: Edition) => {
    const done = scores[e.key] !== undefined
    return (
      <button type="button" key={e.key} className={`it${done ? ' played' : ''}${e.key === sel ? ' sel' : ''}`}
        onClick={() => setSel(e.key)} aria-pressed={e.key === sel} aria-label={editionName(e)}>
        <span className="cw"><EditionCover e={e} w={null} /></span>
        <span className="sc">{done ? `${scores[e.key]} of 25` : ''}</span>
      </button>
    )
  }
  return (
    <div className="edshelf">
      <div className="edscroll">
        {fresh.length > 0 && <><div className="edsec">NEW · {fresh.length}</div><div className="edgrid">{fresh.map(item)}</div></>}
        {played.length > 0 && <><div className="edsec">PLAYED · {played.length}</div><div className="edgrid">{played.map(item)}</div></>}
      </div>
      <button className="cta" onClick={() => ctl.otherEdition(sel)}>{scores[sel] !== undefined ? 'Play again: ' : 'Start '}{editionName(s)}</button>
    </div>
  )
}

/** Under the game's name on the grid: "7 of 24 played". */
export function ShelfLine({ ctl }: { ctl: Ctl }) {
  const mine = editionsFor(ctl.S, ctl.T)
  const scores = editionScores(ctl.S)
  return <><b>{mine.filter(e => scores[e.key] !== undefined).length}</b> of {mine.length} played</>
}

/** The Games tab card's line: what's next, and the best score. */
export function lobbyLine(ctl: Ctl): React.ReactNode {
  const best = ctl.S.gameBest?.other
  const next = nextEdition(ctl.S, ctl.T)
  const tail = best ? ` · best ${best}` : ''
  if (next) return <>Next: <em>{editionName(next)}</em>{tail}</>
  // A plain count, never "All 24" (Eran's wording rule).
  return `${editionsFor(ctl.S, ctl.T).length} editions played${tail}`
}
