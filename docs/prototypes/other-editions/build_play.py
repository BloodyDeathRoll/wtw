"""A playable click-through of The Other Side of the Story with editions: Games tab -> title card ->
the 5 stories (real clues, real rules) -> end screen -> next edition; "All editions" opens the grid.
Which stories sit in which edition is a placeholder sort (the content talk comes later).
Run: python3 build_play.py  ->  7-playable.html"""
import json, pathlib, contextlib, io
HERE = pathlib.Path(__file__).parent
with contextlib.redirect_stdout(io.StringIO()):
    import build as B  # the still mocks' covers, CSS and page shell

DATA = HERE.parent.parent / 'src/app/play/data'
CL = json.load(open(DATA / 'other-clues.json'))
T = json.load(open(DATA / 'titles.json'))
TI = {t['id']: t for t in T}
S = [TI[i] for i in CL if i in TI and len(CL[i]) == 5]

# ── placeholder sort: 24 editions of 5, no story twice
used = set()
def take(ids):
    for i in ids: used.add(i)
    return ids
def pick(test, n=5):
    got = [t['id'] for t in sorted(S, key=lambda t: -t['pop']) if t['id'] not in used and test(t)][:n]
    if len(got) < n:  # top up from whatever is left
        got += [t['id'] for t in sorted(S, key=lambda t: -t['pop']) if t['id'] not in used and t['id'] not in got][:n - len(got)]
    return take(got)
g = lambda t, x: x in t['genres']
FIXED = {
    ('80s', None): ['movie:105', 'movie:694', 'movie:218', 'movie:85', 'movie:111'],
    ('classics', None): ['movie:238', 'movie:578', 'movie:11', 'movie:348', 'movie:1891'],
    ('oscar', None): ['movie:424', 'movie:13', 'movie:597', 'movie:98', 'movie:197'],  # each won Best Picture
    ('scifi', 1): ['movie:603', 'movie:157336', 'movie:27205', 'movie:329', 'movie:76341'],
}
for v in FIXED.values(): take(v)
RULES = {
    'series': lambda t: t['type'] == 'tv',
    'anim': lambda t: t['type'] == 'movie' and (g(t, 'anim') or g(t, 'anime')),
    'scifi': lambda t: t['type'] == 'movie' and g(t, 'scifi'),
    'crime': lambda t: t['type'] == 'movie' and (g(t, 'crime') or g(t, 'thriller')),
    'comedy': lambda t: t['type'] == 'movie' and g(t, 'comedy'),
    'famous': lambda t: True,
}
ORDER = B.PLAYED and [(k, v) for k, v, _ in B.PLAYED] + B.NEW
SCORES = {(k, v): s for k, v, s in B.PLAYED}
decks = {}
for kind in ['series', 'anim', 'scifi', 'crime', 'comedy', 'famous']:
    for k, v in ORDER:
        if k == kind and (k, v) not in FIXED: decks[(k, v)] = pick(RULES[kind])
decks.update(FIXED)

def key(k, v): return f'{k}-{v or 1}'
EDS = []
for k, v in ORDER:
    EDS.append({'key': key(k, v), 'name': B.ename(k, v), 'deck': decks[(k, v)], 'score': SCORES.get((k, v)),
                'c18': B.cover(k, 18, None, small=True), 'c40': B.cover(k, 40, v, small=True),
                'c100': B.cover(k, 100, v, small=True).replace('style="--w:100px"', ''), 'cbig': B.cover(k, 250, v),
                'kind': k})
assert len({i for e in EDS for i in e['deck']}) == 24 * 5, 'a story is in two editions'

TT = [{'id': t['id'], 't': t['title'], 'y': t.get('year'), 'ty': t['type'], 'p': t['pop'], 'pp': t.get('poster_path'), 'g': t['genres']} for t in T]
CLUES = {i: [{'w': c['who'], 'x': c['text']} for c in CL[i]] for e in EDS for i in e['deck']}

lobby = (HERE / 'cap-lobby.html').read_text()
old = '<span class="pips"><i class=""></i><i class=""></i><i class=""></i><i class=""></i><i class=""></i><span>Level 1 of 5</span></span>'
assert old in lobby
lobby = lobby.replace(old, '<span class="pips"><span class="ed" id="otherLine"></span></span>', 1)
lobby = lobby.replace('<button class="gcard" style="--ga: #ff5fa2;">', '<button class="gcard" style="--ga: #ff5fa2;" data-act="play">', 1)
lobby = lobby.replace('<span class="pips"><i class=""></i><i class=""></i><i class=""></i><i class=""></i><i class=""></i><span>Level 1 of 5</span></span>',
                      '<span class="pips"><i class="on"></i><i class="on"></i><i class=""></i><i class=""></i><i class=""></i><span>Level 3 of 5 · best 6</span></span>', 1)
for a, b in zip(('<b>0</b><span>GAMES PLAYED', '<b>0</b><span>LEVELS CLEARED', '<b>0</b><span>BEST SCORES'), ('9', '2', '3')):
    lobby = lobby.replace(a, a.replace('<b>0</b>', f'<b>{b}</b>'))
LOBBY, TABBAR = lobby.split('<nav', 1)
TABBAR = '<nav' + TABBAR

EXTRA_CSS = r"""
.wtw-play .tcard .cv{animation:tcIn .55s cubic-bezier(.2,.8,.2,1) both}
@keyframes tcIn{from{opacity:0;transform:scale(.86)}to{opacity:1;transform:none}}
.wtw-play .tcard.out{animation:tcOut .35s ease-in forwards}
@keyframes tcOut{to{opacity:0;transform:scale(1.04)}}
.wtw-play .edgrid .it{cursor:pointer}
"""

JS = r"""
const $ = s => document.querySelector(s)
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const TI = Object.fromEntries(T.map(t => [t.id, t]))
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const pts = c => Math.max(1, 6 - c)
const X = `__X__`, Q = `__Q__`, SHARE = `__SHARE__`
const CHEV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>'
let played = EDS.filter(e => e.score != null).map(e => e.key).reverse()  // most recent first
const ed = k => EDS.find(e => e.key === k)
const nextEd = () => EDS.find(e => !played.includes(e.key))
let G = null, sel = null, tcTimer = null

function titleSearch(q, exclude) {
  q = fold(q); if (q.length < 2) return []
  const rank = t => { const f = fold(t.t); return f.startsWith(q) ? 0 : (' ' + f).includes(' ' + q) ? 1 : f.includes(q) ? 2 : 3 }
  return T.filter(t => !exclude.includes(t.id)).map(t => ({ t, r: rank(t) })).filter(x => x.r < 3).sort((a, b) => a.r - b.r || b.t.p - a.t.p).slice(0, 5).map(x => x.t)
}
function options(a) {
  const near = T.filter(t => t.id !== a.id && t.ty === a.ty && t.g.some(x => a.g.includes(x)))
  const alike = near.filter(t => Math.abs(t.p - a.p) <= .35)
  const close = alike.filter(t => Math.abs((t.y || 0) - (a.y || 0)) <= 12)
  const src = close.length >= 3 ? close : alike.length >= 3 ? alike : near
  return shuffle([a, ...shuffle(src).slice(0, 3)])
}

const app = $('.WTWApp_app__6AWuV'), inner = $('.WTWApp_appInner__BkCiN')
function mount(html, tabs, still) {
  inner.innerHTML = html
  if (still) $('.screen').style.animation = 'none'  // same screen, new step: the app doesn't fade it in again
  app.classList.toggle('WTWApp_withTabs__p_XMu', !!tabs)
  $('nav').style.display = tabs ? '' : 'none'
}
function toast(msg) {
  const el = $('.toast'); if (!el) return
  el.firstChild.textContent = msg; el.classList.add('show')
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200)
}
const gameShell = (body, sub) => `<div class="phone arcade" style="--gacc: #ff5fa2;"><div class="screen game-screen"><div class="topbar"><button class="hb" data-act="exit" aria-label="Exit game">${X}</button><div class="gtitle">The Other Side of the Story</div><button class="hb r" data-act="how" aria-label="How to play">${Q}</button></div>${sub ? `<div class="glevel">${sub}</div>` : ''}${body}</div><div class="toast" role="status"><span></span></div></div>`
const edline = e => `<span class="edline">${e.c18}<span>${esc(e.name)}</span></span>`

function lobby() {
  clearTimeout(tcTimer)
  mount(LOBBY, true)
  const n = nextEd(), best = Math.max(...EDS.filter(e => played.includes(e.key)).map(e => e.score))
  $('#otherLine').innerHTML = n ? `Next: <em>${esc(n.name)}</em> · best ${best}` : `All 24 editions played · best ${best}`
}

function titleCard(k) {
  const e = ed(k)
  mount(`<div class="phone arcade" style="--gacc: #ff5fa2;"><div class="screen game-screen"><div class="topbar"><button class="hb" data-act="exit" aria-label="Exit game">${X}</button><div class="gtitle">The Other Side of the Story</div><button class="hb r" data-act="how" aria-label="How to play">${Q}</button></div><div class="tcard" data-act="skip"><div class="glow cv-${e.kind}"></div>${e.cbig}</div></div></div>`)
  G = { k, i: 0, clue: 1, points: 0, wrong: [], step: 'guess', knewEarly: 0, res: [], opts: null }
  clearTimeout(tcTimer)
  tcTimer = setTimeout(() => { const c = $('.tcard'); if (c) c.classList.add('out'); tcTimer = setTimeout(play, 330) }, 1500)
}

function play() {
  clearTimeout(tcTimer)
  const e = ed(G.k), t = TI[e.deck[G.i]], cl = CLUES[t.id]
  let body = `<div class="gstage ${G.step === 'guess' ? 'other-play' : 'other-done'}"><div class="ptsrow"><span>Story ${G.i + 1} of ${e.deck.length}</span><span>Points <b>${G.points}</b></span></div>`
  if (G.step === 'guess') {
    body += '<div class="clues">' + cl.slice(0, G.clue).map((c, i) => {
      const now = i === G.clue - 1, left = cl.length - G.clue
      return `<div class="clue${now ? '' : ' past'}"><small>Clue ${i + 1} - ${esc(c.w)}</small><p>“${esc(c.x)}”</p>${now && left > 0 ? `<span class="clue-more">${left} more ${left > 1 ? 'clues' : 'clue'} · the next is worth ${pts(G.clue + 1)}</span>` : ''}</div>`
    }).join('') + '</div>'
    body += `<h2 class="gq">Which story is it? <span>Worth ${pts(G.clue)} now</span></h2>`
    if (G.clue < 4) body += '<div class="tguess"><input placeholder="Type the Title…" aria-label="Type the title" autocomplete="off" autocorrect="off" spellcheck="false"><div class="hits"></div></div>'
    else {
      if (!G.opts) G.opts = options(t)
      body += '<div class="choices two">' + G.opts.map(x => `<button class="choice" data-guess="${x.id}"${G.wrong.includes(x.id) ? ' disabled' : ''}>${esc(x.t)}<span>${x.y || ''}</span></button>`).join('') + '</div>'
    }
    body += `<div class="row-btns"><button class="ghost" data-act="clue">${G.clue >= 5 ? 'I give up' : 'Next clue'}</button></div>`
  } else {
    const last = G.res[G.res.length - 1]
    body += `<div class="reveal-card other-reveal"><div class="verdict-tag ${last.p ? 'ok' : 'no'}">${last.p ? `✓ +${last.p} points` : '✗ It was…'}</div>`
      + `<div class="reveal-poster"><div class="poster real">${t.pp ? `<img src="https://image.tmdb.org/t/p/w342${t.pp}" alt="">` : `<div class="pt">${esc(t.t)}</div>`}${t.ty === 'tv' ? '<span class="tvb">SERIES</span>' : ''}</div><button type="button" class="rib" data-act="rib"><span aria-hidden="true">+</span></button><button type="button" class="shc" aria-label="Share">${SHARE}</button></div>`
      + `<h2${t.t.length > 22 ? ' class="long"' : ''}>${esc(t.t)}</h2><div class="other-after"><div class="seen-it"><p class="seen-prompt">Seen it? Tell me how it was</p><div class="seen-btns three">`
      + [['❤️', 'Loved'], ['👍', 'Liked'], ['👎', 'Disliked']].map(([m, l]) => `<button class="seen-chip" data-act="next"><span class="seen-emoji" aria-hidden="true">${m}</span>${l}</button>`).join('')
      + `</div></div><button class="cta" data-act="next">${G.i + 1 < e.deck.length ? 'Next story' : 'See how you did'}</button></div></div>`
  }
  body += '</div>'
  mount(gameShell(body, edline(e)), false, G.shown)
  G.shown = true
  const cs = $('.clues'); if (cs && cs.lastElementChild) cs.scrollTop = cs.lastElementChild.offsetTop
  const inp = $('.tguess input')
  if (inp) inp.addEventListener('input', () => {
    const hits = titleSearch(inp.value, G.wrong), box = $('.tguess .hits')
    box.innerHTML = hits.length ? '<div class="tguess-list" role="listbox">' + hits.map(x => `<button role="option" data-guess="${x.id}">${x.pp ? `<img src="https://image.tmdb.org/t/p/w92${x.pp}" alt="">` : '<span class="noimg"></span>'}<span><b>${esc(x.t)}</b><small>${x.y || ''}${x.ty === 'tv' ? ' · series' : ''}</small></span></button>`).join('') + '</div>'
      : inp.value.trim().length >= 2 ? '<p class="tguess-none">No title like that in the catalogue.</p>' : ''
  })
}

function guess(id) {
  const e = ed(G.k), t = TI[e.deck[G.i]]
  if (id === t.id) { const p = pts(G.clue); G.points += p; if (G.clue <= 2) G.knewEarly++; G.res.push({ id: t.id, p }); G.step = 'reveal'; return play() }
  G.wrong.push(id)
  if (G.clue >= 5) { G.res.push({ id: t.id, p: 0 }); G.step = 'reveal'; return play() }
  G.clue++; play(); toast("Not that one. Here's another clue.")
}
function nextClue() {
  const t = TI[ed(G.k).deck[G.i]]
  if (G.clue >= 5) { G.res.push({ id: t.id, p: 0 }); G.step = 'reveal' } else G.clue++
  play()
}
function nextStory() {
  const e = ed(G.k)
  if (G.i + 1 < e.deck.length) { Object.assign(G, { i: G.i + 1, clue: 1, wrong: [], step: 'guess', opts: null }); return play() }
  over()
}

function over() {
  const e = ed(G.k), max = e.deck.length * 5
  e.score = Math.max(e.score || 0, G.points)
  played = [e.key, ...played.filter(k => k !== e.key)]
  const head = G.points >= max * .8 ? 'You know your side characters.' : G.points >= max / 2 ? 'Nicely done.' : 'The side characters kept their secrets.'
  const missed = G.res.filter(r => !r.p).map(r => TI[r.id].t)
  const facts = [`You named ${G.knewEarly} of ${e.deck.length} on the first two clues.`]
  if (missed.length === 1) facts.push(`<em>${esc(missed[0])}</em> kept its secret to the end.`)
  else if (missed.length === 2) facts.push(`<em>${esc(missed[0])}</em> and <em>${esc(missed[1])}</em> kept their secrets to the end.`)
  else if (missed.length > 2) facts.push(`${missed.length} stories kept their secrets to the end.`)
  const round = '<div class="round">' + G.res.map(r => { const t = TI[r.id]; return `<div class="${r.p ? '' : 'miss'}"><img src="https://image.tmdb.org/t/p/w185${t.pp}" alt=""><span>${r.p ? '+' + r.p : 'missed'}</span></div>` }).join('') + '</div>'
  const n = nextEd()
  const nx = n ? `<div class="nextup" data-act="grid">${n.c40}<div class="nx"><small>NEXT UP</small><b>${esc(n.name)}</b></div><span class="all">All editions${CHEV}</span></div><button class="cta" data-act="nexted">Next edition</button>`
    : `<button class="cta" data-act="grid">All editions</button>`
  mount(gameShell(`<div class="gover other-over"><div class="mid"><div class="glevel">${edline(e)}</div><div class="bigscore">${G.points} of ${max} points</div><h2>${head}</h2>${round}<div class="learned-box"><ul>${facts.map(f => `<li><span>${f}</span></li>`).join('')}</ul></div></div>${nx}</div>`))
}

function grid(selKey) {
  clearTimeout(tcTimer)
  sel = selKey || (nextEd() || EDS[0]).key
  const it = e => `<div class="it${played.includes(e.key) ? ' played' : ''}${e.key === sel ? ' sel' : ''}" data-sel="${e.key}"><div class="cw">${e.c100}</div><span>${played.includes(e.key) ? `${e.score} of 25` : ''}</span></div>`
  const fresh = EDS.filter(e => !played.includes(e.key)), done = played.map(ed)
  const s = ed(sel)
  mount(gameShell(`<div class="edshelf"><div class="edscroll">${fresh.length ? `<div class="edsec">NEW · ${fresh.length}</div><div class="edgrid">${fresh.map(it).join('')}</div>` : ''}<div class="edsec">PLAYED · ${done.length}</div><div class="edgrid">${done.map(it).join('')}</div></div><button class="cta" data-act="start">${played.includes(sel) ? 'Play again: ' : 'Start '}${esc(s.name)}</button></div>`, `<b>${done.length}</b> of 24 played`))
}

document.addEventListener('click', ev => {
  const g = ev.target.closest('[data-guess]'); if (g) return guess(g.dataset.guess)
  const s = ev.target.closest('[data-sel]')
  if (s) { const top = $('.edscroll').scrollTop; grid(s.dataset.sel); $('.edscroll').scrollTop = top; return }
  const a = ev.target.closest('[data-act]'); if (!a) return
  ev.stopPropagation()
  const act = a.dataset.act
  if (act === 'play') { const n = nextEd(); return n ? titleCard(n.key) : grid() }
  if (act === 'exit') return lobby()
  if (act === 'how') return toast('Name the story from its side characters.')
  if (act === 'skip') { clearTimeout(tcTimer); return play() }
  if (act === 'clue') return nextClue()
  if (act === 'next') return nextStory()
  if (act === 'nexted') return titleCard(nextEd().key)
  if (act === 'grid') return grid()
  if (act === 'start') return titleCard(sel)
  if (act === 'rib') { a.classList.toggle('on'); a.firstChild.textContent = a.classList.contains('on') ? '✓' : '+'; return toast(a.classList.contains('on') ? 'Added to your Watchlist' : 'Removed from your Watchlist') }
})
lobby()
"""

js = (JS.replace('__X__', B.X).replace('__Q__', B.Q)
        .replace('__SHARE__', '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z"/></svg>'))
data = (f'const T={json.dumps(TT, separators=(",", ":"))};const CLUES={json.dumps(CLUES, separators=(",", ":"), ensure_ascii=False)};'
        f'const EDS={json.dumps(EDS, separators=(",", ":"), ensure_ascii=False)};const LOBBY={json.dumps(LOBBY)};')
html = B.page('', tabs=True, tabbar=TABBAR).replace('</style>', EXTRA_CSS + '</style>', 1).replace('</body>', f'<script>{data}{js}</script></body>')
(HERE / '7-playable.html').write_text(html)
for e in EDS: print(e['name'], '·', ', '.join(TI[i]['title'] for i in e['deck']))
