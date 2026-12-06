'use client'
/* The arcade: game registry, lobby, and the game screens (season games + The Bet, Mind Reader). */
import { useState } from 'react'
import { ArrowUpDown, Clapperboard, Dices, UsersRound, VenetianMask, Waypoints, type LucideIcon } from 'lucide-react'
import { accuracy, isUnlocked } from '../lib/brain'
import { SEASON_LENGTH, seasonDone } from '../lib/blocks'
import { LEVELS } from '../lib/games'
import { HILO_LEVELS } from '../lib/hilo'
import type { Ctl, GameId } from './types'
import { Icon, Marked, Poster, SaveRibbon, ShareButton, Stars, TopBar } from './ui'
import { BlindPlay, HiloPlay, OtherPlay } from './gameplay'
import { SixPlay } from './six'
import { CastPlay } from './cast'
import { RULES_EVENT } from '../lib/cast'
import { SeasonBar } from './season'
import { EditionLine, EditionShelf, EditionTitle, OtherOver, ShelfLine, lobbyLine } from './editions'
import { editionByKey } from '../lib/editions'
import { navTabsEnabled } from '@/lib/flags'

interface GameDef {
  id: string
  name: string
  kind?: 'test' | 'teach' | 'season'
  icon: string
  /** Under the tab bar: an outlined icon in the genres' look (genre-look.ts), in place of the letter (Eran, 2026-11-15). */
  line?: LucideIcon
  acc: string
  blurb: string
  rules?: string[]
  levels: string[]
  teach?: string
  /** Not playable in this build. `soon` = later slice. */
  soon?: boolean
  /**
   * Off the Games tab under the tab bar (Eran, 2026-11-15): the games that teach the brain rather than
   * play. Kept whole so they can come back; see docs/BACKLOG.md "Games teaching the brain".
   */
  shelved?: boolean
}

export const GAMES: (GameDef & { id: GameId | string })[] = [
  // The season's games: always open, on real catalogue data (lib/games.ts).
  { id: 'blind', name: 'Blind Taste Test', kind: 'season', shelved: true, icon: '?', acc: '#3ddc97', blurb: 'Just the story, without its cover. Would you watch it? Then see what it really is.',
    rules: ['You get a story with no title and no poster: nothing you\'d judge on sight.', 'Would you watch it? Answer on the story alone.', 'Then the cover: it\'s a cartoon, a series, an old film, in Korean…', 'Still in? That second answer shows what a cover changes for you.', 'Every level hides a different kind of cover.'],
    levels: LEVELS.blind.map(l => l.label),
    teach: 'What they like in a story, and what puts them off before they read a word.' },
  { id: 'other', name: 'The Other Side of the Story', kind: 'season', icon: 'O', line: VenetianMask, acc: '#ff5fa2', blurb: 'Famous stories, told only by their side characters.',
    rules: ['Each edition is five stories on one theme.', 'Each clue is the story told by one of its side characters, in their own words.', 'Type your guess any time: clue 1 is worth 5 points, clue 5 is worth 1.', 'From clue 4, pick from four options instead. A wrong guess unlocks the next clue.', 'Stuck? Ask for the next clue, or give up on the last one to see the answer.', 'Seen it? Tell me how it was, and it counts toward your taste.'],
    // Editions, not levels (Eran, 2026-12-06): lib/editions.ts. The season step still plays LEVELS.other[0].
    levels: [],
    teach: 'Recognition = seen it; recognising early = knows it well. Rating it on the reveal teaches your taste.' },
  { id: 'hilo', name: 'Higher or Lower', kind: 'season', icon: '↕', line: ArrowUpDown, acc: '#ffd23d', blurb: 'Ratings, years, box office and more. Keep the streak alive.',
    // The streak itself is in the level line, so three rules fit the intro on a small phone (Eran, 2026-12-06).
    rules: ['Two titles. Each level asks something new: rating, year, length, box office.', 'Right: the challenger stays and a new one arrives.', 'One wrong answer ends the run.'],
    levels: LEVELS.hilo.map(l => l.label),
    teach: 'A game first. It also shows where their sense of quality meets the crowd\'s.' },
  // A pure fun game (Eran, 2026-10-24): no levels yet; themed levels wait for a wider title set.
  { id: 'six', name: 'Six Degrees', icon: '6', line: Waypoints, acc: '#4fc3f7', blurb: 'Six actors, five films. Put the chain in order.',
    rules: ['Get from the first actor to the last. Each one was in a film with the next.', 'Drag the four in the middle into order. Under each name: who they played, ↑ in the film with the actor above, ↓ below.', 'Check turns everyone in the right spot green. You have 4 tries.', 'Stuck? Hints show films from the chain, then put one actor in place.'],
    levels: [],
    teach: 'Just for fun. A film saved from the chain still counts as a taste signal.' },
  // Fast and easy (Eran, 2026-10-27): the captcha, with posters. Five faces in 90 seconds (2026-12-06; seven in a minute, and ten before, were out of reach), no levels.
  { id: 'cast', name: 'Cast Call', icon: '✓', line: Clapperboard, acc: '#4d8dff', blurb: 'Five actors, 90 seconds. Find the four titles each one was in.',
    rules: ['Each actor comes with nine titles. Four are movies or shows they were in: tap those four, then Check.',
      'Each right one wins you a point. Each wrong one loses a point.',
      'Get all four right: 2 more points and 3 extra seconds.',
      'Finish all five with at least 16 right, and every 2 seconds left on the clock is a point.'],
    levels: [],
    teach: 'Just for fun.' },
  // Cast Call reversed (Eran, 2026-10-30): a poster and nine faces; the same clock, points and screen.
  { id: 'lineup', name: 'Line-up', icon: 'L', line: UsersRound, acc: '#17b3a3', blurb: 'Five posters, 90 seconds. Find the four actors in each.',
    rules: ['Each poster comes with nine actors. Four of them were in it: tap those four, then Check.',
      'Each right one wins you a point. Each wrong one loses a point.',
      'Get all four right: 2 more points and 3 extra seconds.',
      'Finish all five with at least 16 right, and every 2 seconds left on the clock is a point.'],
    levels: [],
    teach: 'Just for fun.' },
  // Games where WTW guesses: they need a tested brain, so they open with the season's finale.
  { id: 'bet', name: 'The Bet', kind: 'test', shelved: true, icon: 'B', acc: '#7b8cff', blurb: 'I guess your rating before you give it.',
    rules: ['I secretly lock in how many stars I think you\'d give a title.', 'You rate it. Haven\'t seen it? Skip, no points.', 'If I nail your exact rating, I score. If I miss, you score.', 'First to the target wins the match.'],
    levels: ['First to 3', 'First to 4', 'Series join in', 'Deep cuts', 'First to 5, no mercy'],
    teach: 'Real ratings on titles they\'ve seen, plus how this person uses stars (generous or tough). Misses teach the most: the profile shifts toward what they actually felt.' },
  { id: 'mind', name: 'Mind Reader', kind: 'test', shelved: true, icon: 'M', acc: '#b46bff', blurb: 'I pick for you. Tell me if I\'m right.',
    rules: ['I show two titles and secretly pick the one I think you\'d choose.', 'Then I reveal my guess.', 'Tell me: right or wrong.', 'How many can I read?'],
    levels: ['8 rounds', '10 rounds', 'Series edition', 'Tough pairs', '12 rounds, no hints'],
    teach: 'A live accuracy check. Right answers confirm the profile, wrong answers are pure gold: the profile corrects itself exactly where it was weakest.' },
  { id: 'ending', name: 'Choose the Ending', icon: 'E', acc: '#5fd3ff', blurb: 'Happy, bittersweet or dark? You\'re the writer.', levels: [], soon: true },
  { id: 'night', name: 'Movie Night Planner', icon: 'N', acc: '#ff7a7a', blurb: 'Friday, exhausted, partner picks snacks. Go.', levels: [], soon: true },
  { id: 'upgrade', name: 'Upgrade', icon: 'U', acc: '#9be15d', blurb: 'Pick one of four. I\'ll show you three you\'ll like more.', levels: [], soon: true },
  { id: 'recast', name: 'Recast', icon: 'R', acc: '#f0a35e', blurb: 'Who would you rather see in this role?', levels: [], soon: true },
]

/**
 * Taste calibration (the season) in Games (2026-10-20): the first card until
 * it's finished, the last one after. Starting over always asks first.
 */
function CalibrationCard({ ctl }: { ctl: Ctl }) {
  const { S } = ctl
  const done = seasonDone(S)
  const step = Math.min(S.block, SEASON_LENGTH)
  return (
    <div className={`calcard${done ? ' is-done' : ''}`}>
      <button className="gcard" style={{ ['--ga' as string]: '#D49B3A' }} onClick={() => (done ? ctl.ask('restart') : ctl.go('duel'))}>
        <span className="gi">✦</span>
        <span style={{ minWidth: 0 }}>
          <b>{done ? 'Taste calibration' : 'Complete your taste calibration'}</b>
          <span className="d">{done ? 'Done. Start over any time to recalibrate from scratch.' : 'A few quick rounds so I know what you like. The better I know you, the better your picks.'}</span>
          {!done && <span className="pips cal"><span className="sb-bar"><i style={{ width: `${((step - 1) / SEASON_LENGTH) * 100}%` }} /></span></span>}
        </span>
        <span className="go">{done ? 'Restart' : 'Continue'}</span>
      </button>
      {!done && <button className="cal-restart" onClick={() => ctl.ask('restart')}>Restart calibration</button>}
    </div>
  )
}

export function GamesLobby({ ctl }: { ctl: Ctl }) {
  const { S } = ctl
  // Under the tab bar (Eran, 2026-11-15): no calibration card (the old season; the new onboarding replaced
  // it), no shelved games, no "Soon" cards (one "More games coming soon" line at the end instead), and no
  // "teaches me" line under the title.
  const tabs = navTabsEnabled()
  const calibrated = seasonDone(S)
  const plays = Object.values(S.games).reduce((s, g) => s + g.plays, 0)
  const lvls = Object.values(S.games).reduce((s, g) => s + g.level, 0)
  return (
    <div className="lobby">
      <div className="lobby-hero">
        <div className="big">Games</div>
        {!tabs && <p>Beat your own best. Every game also teaches me a little more about your taste.</p>}
      </div>
      <div className="lstats">
        <div><b>{plays}</b><span>GAMES PLAYED</span></div>
        <div><b>{lvls}</b><span>LEVELS CLEARED</span></div>
        <div><b>{Object.keys(S.gameBest ?? {}).length}</b><span>BEST SCORES</span></div>
      </div>
      {!tabs && !calibrated && <CalibrationCard ctl={ctl} />}
      {GAMES.filter(d => !(tabs && (d.shelved || d.soon))).map(d => {
        const gp = S.games[d.id] ?? { level: 0, plays: 0 }
        const lock = !d.soon && (d.id === 'bet' || d.id === 'mind') && !isUnlocked(S, d.id)
        const best = S.gameBest?.[d.id]
        const Line = tabs ? d.line : undefined
        return (
          <button key={d.id} className={`gcard${d.soon ? ' soon' : lock ? ' lock' : ''}`} style={{ ['--ga' as string]: d.acc }}
            onClick={() => d.soon ? ctl.toast(`${d.name} is coming soon`) : ctl.startGame(d.id as GameId)}>
            <span className={`gi${Line ? ' line' : ''}`}>{Line ? <Line size={32} strokeWidth={1.75} aria-hidden /> : d.icon}</span>
            <span style={{ minWidth: 0 }}>
              <b>{d.name}{d.kind === 'test' && <span className="gkind">I GUESS YOU</span>}</b>
              <span className="d">{d.blurb}</span>
              {d.id === 'other' && <span className="pips"><span className="ed">{lobbyLine(ctl)}</span></span>}
              {!d.soon && !d.levels.length && d.id !== 'other' && (
                <span className="pips"><span>{gp.plays
                  ? d.id === 'cast' || d.id === 'lineup'
                    ? `${gp.plays} ${gp.plays === 1 ? 'round' : 'rounds'} played${best ? ` · best ${best}` : ''}`
                    : `${gp.plays} ${gp.plays === 1 ? 'chain' : 'chains'} played${best ? ` · best ${best} of 5` : ''}`
                  : 'New'}</span></span>
              )}
              {!d.soon && d.levels.length > 0 && (
                <span className={`pips${d.levels.length > 5 ? ' many' : ''}`}>
                  {d.levels.map((_, i) => <i key={i} className={i < gp.level ? 'on' : ''} />)}
                  <span>Level {Math.min(d.levels.length, gp.level + 1)} of {d.levels.length}{best ? ` · best ${best}` : ''}</span>
                </span>
              )}
            </span>
            <span className="go">{d.soon ? 'Soon' : lock ? 'After season' : 'Play'}</span>
          </button>
        )
      })}
      {tabs && <p className="more-soon"><span><Dices size={18} strokeWidth={1.75} aria-hidden />More games coming soon</span></p>}
      {!tabs && calibrated && <CalibrationCard ctl={ctl} />}
    </div>
  )
}

/** `title`: in place of the game's name (Cast Call shows "FACE 3 OF 5 · SCORE 7" there while playing). */
function GameTop({ ctl, d, title }: { ctl: Ctl; d: GameDef; title?: React.ReactNode }) {
  const lv = ctl.S.games[d.id]?.level ?? 0
  const [rules, setOpen] = useState(false)
  // Cast Call pauses its clock while the rules are open.
  const setRules = (open: boolean) => { setOpen(open); window.dispatchEvent(new CustomEvent(RULES_EVENT, { detail: open })) }
  return (
    <>
      {rules && (
        <>
          <div className="sheet-bg" onClick={() => setRules(false)} />
          <div className="sheet" role="dialog" aria-label="How to play">
            <h3>How to play</h3>
            <ol className="rules">{d.rules!.map(r => <li key={r}>{r}</li>)}</ol>
            <button className="cta" style={{ maxWidth: 'none' }} onClick={() => setRules(false)}>Got it</button>
          </div>
        </>
      )}
      <div className="topbar">
        <button className="hb" onClick={ctl.exitGame} aria-label="Exit game">{Icon.x}</button>
        <div className={`gtitle${title ? ' live' : ''}`}>{title ?? d.name}</div>
        <button className="hb r" onClick={() => setRules(true)} aria-label="How to play">{Icon.q}</button>
      </div>
      {d.id === 'other'
        // The Other Side: the edition while playing, the count on the grid; the cover and the end screen carry their own.
        ? (() => {
            const g = ctl.ui.game
            const e = editionByKey(g?.edition)
            if (g?.phase === 'editions') return <div className="glevel"><ShelfLine ctl={ctl} /></div>
            if (g?.phase === 'play' && e) return <div className="glevel"><EditionLine e={e} /></div>
            return null
          })()
        : d.id === 'cast' || d.id === 'lineup'
        // Cast Call and Line-up draw their own line in play ("FACE 3 OF 5 · SCORE 7"); the intro shows the best.
        ? ctl.ui.game?.phase === 'intro' && <div className="glevel">{ctl.S.gameBest?.[d.id] ? <>BEST <b>{ctl.S.gameBest[d.id]}</b></> : 'NEW'}</div>
        : d.levels.length
          ? <div className="glevel">LEVEL <b>{Math.min(d.levels.length, lv + 1)}</b> · {d.levels[Math.min(d.levels.length - 1, lv)]}</div>
          : <div className="glevel">CHAIN <b>{ctl.S.served?.[d.id]?.length || 1}</b></div>}
    </>
  )
}

export function GameScreen({ ctl }: { ctl: Ctl }) {
  const g = ctl.ui.game!
  const d = GAMES.find(x => x.id === g.id)!
  const lv = ctl.S.games[d.id]?.level ?? 0
  let body: React.ReactNode = null

  if (g.phase === 'intro') {
    const Line = navTabsEnabled() ? d.line : undefined
    const at = Math.min(d.levels.length - 1, lv)
    // Higher or Lower has 15 levels: the list shows the one before, this one and the next (docs/prototypes/higher-or-lower).
    const hilo = d.id === 'hilo'
    const lo = hilo ? Math.max(0, Math.min(at - 1, d.levels.length - 3)) : 0
    const shown = hilo ? d.levels.slice(lo, lo + 3) : d.levels
    const more = d.levels.length - lo - shown.length
    body = (
      <div className="gintro">
        <div className={`gbadge${Line ? ' line' : ''}`}>{Line ? <Line size={56} strokeWidth={1.5} aria-hidden /> : d.icon}</div>
        <h2>{hilo ? HILO_LEVELS[at].ask : d.blurb}</h2>
        <ol className="rules">{d.rules!.map(r => <li key={r}>{r}</li>)}</ol>
        {d.levels.length > 0 && <div className="lvl-list">
          {shown.map((l, k) => {
            const i = lo + k
            return (
              <div key={l} className={i === at ? 'now' : ''}>
                <span>Level {i + 1}</span><span>{hilo ? `${HILO_LEVELS[i].name} · ${HILO_LEVELS[i].size} in a row` : l}{i < lv ? ' ✓' : i === at ? ' · next' : ''}</span>
              </div>
            )
          })}
          {hilo && more > 0 && <div className="more"><span>{more === 1 ? 'Then the finale' : `${more} more levels, up to the finale`}</span></div>}
        </div>}
        <button className="cta" onClick={ctl.beginGame}>{d.levels.length ? `Start level ${at + 1}` : 'Start'}</button>
      </div>
    )
  } else if (g.id === 'other' && g.phase === 'title' && g.edition) {
    body = <EditionTitle ctl={ctl} />
  } else if (g.id === 'other' && g.phase === 'editions') {
    body = <EditionShelf ctl={ctl} />
  } else if (g.id === 'other' && g.phase === 'over' && g.edition && g.summary && g.other) {
    body = <OtherOver ctl={ctl} />
  } else if (g.phase === 'over' && g.summary) {
    const sm = g.summary
    const acc = accuracy(ctl.S)
    body = (
      <div className="gover">
        {sm.big && <div className="bigscore">{sm.big}</div>}
        <h2>{sm.headline}</h2>
        <div className="learned-box"><h4>What I learned about you</h4><ul>{sm.lines.map(l => <li key={l}><span><Marked text={l} /></span></li>)}</ul></div>
        {acc.n >= 10 && <div className="delta">Lately I call <b>{Math.round(acc.rate * 100)}%</b> of your picks before you make them.</div>}
        {g.newLevel && <div className="newlvl">Level {lv + 1} unlocked: <b>{g.newLevel}</b></div>}
        {/* One button: the ✕ at the top already goes back to the games (Eran, 2026-10-24). */}
        <button className="cta" onClick={() => ctl.startGame(g.id)}>{g.newLevel ? 'Next level' : 'Play again'}</button>
      </div>
    )
  } else if (g.id === 'bet' && g.bet) {
    body = <Bet ctl={ctl} />
  } else if (g.id === 'mind' && g.mind) {
    body = <Mind ctl={ctl} />
  }
  if (g.phase === 'play' && g.id === 'blind' && g.blind) body = <BlindPlay ctl={ctl} />
  if (g.phase === 'play' && g.id === 'other' && g.other) body = <OtherPlay ctl={ctl} />
  if (g.phase === 'play' && g.id === 'hilo' && g.hilo) body = <HiloPlay ctl={ctl} />
  if (g.phase === 'play' && g.id === 'six' && g.six) body = <SixPlay key={g.six.deal} ctl={ctl} />
  // Cast Call (and Line-up) draws the top bar itself, with its live counter as the title (layout B, Eran, 2026-10-30).
  const castPlay = g.phase === 'play' && (g.id === 'cast' || g.id === 'lineup') && g.cast
  if (castPlay) body = <CastPlay key={`${g.id}${g.cast!.deal}`} ctl={ctl} top={title => <GameTop ctl={ctl} d={d} title={title} />} />
  // On the season path a game is a step: the training's top bar and progress, no exit button.
  const top = castPlay ? null : g.inPath
    ? <><TopBar ctl={ctl} /><SeasonBar ctl={ctl} /><div className="glevel" style={{ marginTop: 6 }}><b>{d.name}</b> · Level 1</div></>
    : <GameTop ctl={ctl} d={d} />
  return <div className="screen game-screen">{top}{body}</div>
}

function Bet({ ctl }: { ctl: Ctl }) {
  const b = ctl.ui.game!.bet!
  const t = b.cur!
  const dots = (n: number) => <span className="dots">{Array.from({ length: b.target }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>
  return (
    <>
      <div className="score">
        <div className="sc wtw"><small>WTW</small><b>{b.wtw}</b>{dots(b.wtw)}</div>
        <div className="sc-mid"><b>First to {b.target}</b>Exact rating = WTW<br />Anything else = you</div>
        <div className="sc you"><small>YOU</small><b>{b.you}</b>{dots(b.you)}</div>
      </div>
      {b.step === 'rate' ? (
        <div className="bet-stage">
          <div className="bet-poster"><Poster t={t} /><SaveRibbon ctl={ctl} t={t} from="bet" /><ShareButton ctl={ctl} t={t} /></div>
          <h2>{t.title}</h2>
          <p className="q">{t.year}{t.type === 'tv' ? ' · Series' : ''}</p>
          <div className="envelope">🔒 My bet is locked in. How many stars would you give it?</div>
          <div className="rate" role="group" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map(i => <button key={i} onClick={() => ctl.betRate(i)} aria-label={`${i} star${i > 1 ? 's' : ''}`}>★</button>)}
          </div>
          <button className="ghost" onClick={ctl.betUnseen}>Didn&apos;t see it</button>
        </div>
      ) : b.res && (
        <div className="bet-stage">
          <div className="bet-poster" style={{ width: 92 }}><Poster t={t} /><SaveRibbon ctl={ctl} t={t} from="bet" /><ShareButton ctl={ctl} t={t} /></div>
          <h2>{t.title}</h2>
          <div className="compare">
            <div><small>My bet</small><b><Stars n={b.res.pred} /></b></div>
            <div className="you"><small>You said</small><b><Stars n={b.res.r} you /></b></div>
          </div>
          <div className={`point ${b.res.kind}`}>{b.res.kind === 'wtw' ? 'Point to WTW' : 'Point to you'}</div>
          <p className="q">
            {b.res.kind === 'wtw' ? 'Exact match. Called it.'
              : `I said ${b.res.pred}, you said ${b.res.r}. ${Math.abs(b.res.pred - b.res.r) === 1 ? 'So close, but exact is the rule.' : 'Missed. Learning from this one.'}`}
            {b.res.note && ` ${b.res.note}`}
          </p>
          <button className="cta" onClick={ctl.betNext}>{b.wtw >= b.target || b.you >= b.target ? 'See the result' : 'Next title'}</button>
        </div>
      )}
    </>
  )
}

function Mind({ ctl }: { ctl: Ctl }) {
  const M = ctl.ui.game!.mind!
  const p = M.pair!
  const shown = M.step !== 'guess'
  const side = (k: 'a' | 'b') => (
    <div className="side">
      <SaveRibbon ctl={ctl} t={p[k]} from="mind" />
      <ShareButton ctl={ctl} t={p[k]} />
      <div className={`pick${shown && k === M.guess ? ' guessed' : ''}`}>
        <Poster t={p[k]} />
        <div>
          <div className="nm">{p[k].title}</div>
          <div className="yr">{p[k].year}</div>
          {shown && k === M.guess && <span className="guess-tag">MY GUESS</span>}
        </div>
      </div>
    </div>
  )
  return (
    <>
      <div className="ptsrow" style={{ padding: '4px 22px 0' }}><span>Round {M.i + 1} of {M.n}</span><span>Read right: <b>{M.right}</b></span></div>
      <div className="prompt">
        <h2>{shown ? (M.sure ? 'I\'m pretty sure it\'s this one.' : 'My gut says this one.') : 'I\'ve picked the one you\'d choose.'}</h2>
        <p>{shown ? 'Am I right?' : 'Ready to see my guess?'}</p>
      </div>
      <div className="duel mind">{side('a')}{side('b')}</div>
      <div className="actions">
        {shown ? (
          <>
            <button className="opt primary" style={{ flex: 1 }} onClick={() => ctl.mindAnswer(true)}>Right</button>
            <button className="opt" style={{ flex: 1 }} onClick={() => ctl.mindAnswer(false)}>Wrong</button>
          </>
        ) : <button className="cta" style={{ maxWidth: 'none' }} onClick={ctl.mindReveal}>Reveal my guess</button>}
      </div>
      {!shown && <div className="actions" style={{ paddingTop: 0 }}><button className="ghost" onClick={ctl.mindSkip}>Haven&apos;t seen one, skip</button></div>}
    </>
  )
}
