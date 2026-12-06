// Drives the real game (local dev, demo player, signed out) in headless Chrome and captures each state,
// then edits only the numbers and wording the 5-in-90 change would change. Usage: node shoot.mjs <outdir>
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'

const OUT = process.argv[2]; mkdirSync(OUT, { recursive: true })
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PORT = 9333, APP = 'http://localhost:3000/play?demo=1&jump=16&tab=games'
const chrome = spawn(CH, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${OUT}/../prof`, '--hide-scrollbars', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
let ver; for (let k = 0; k < 50 && !ver; k++) { try { ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json() } catch { await sleep(200) } }
const tgt = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(tgt.webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r))
let id = 0; const wait = new Map()
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id) } })
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const js = async expr => {
  const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  if (m.result?.exceptionDetails) throw new Error(expr.slice(0, 80) + ' → ' + JSON.stringify(m.result.exceptionDetails.exception?.description))
  return m.result?.result?.value
}
const until = async (expr, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(expr)) return; await sleep(150) } throw new Error('timeout: ' + expr) }
const shot = async name => { await sleep(400); const m = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${name}.png`, Buffer.from(m.result.data, 'base64')); console.log('shot', name) }

const ICON = {
  cast: '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12.296 3.464 3.02 3.956"></path><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z"></path><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><path d="m6.18 5.276 3.1 3.899"></path></svg>',
  lineup: '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 21a8 8 0 0 0-16 0"></path><circle cx="10" cy="8" r="5"></circle><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"></path></svg>',
}
const TEXT = {
  cast: { name: 'Cast Call', unit: 'face', from: 'posters', blurb: 'Five actors, 90 seconds. Find the four titles each one was in.' },
  lineup: { name: 'Line-up', unit: 'poster', from: 'faces', blurb: 'Five posters, 90 seconds. Find the four actors in each.' },
}
const LAST_RULE = 'Finish all five with at least 16 right, and every 2 seconds left on the clock is a point.'
// End-screen cases: hits per grid, seconds used, seconds left, best before.
const ENDS = [
  { key: '5-end-finished', hits: [4, 3, 4, 3, 4], used: '1:07', left: 32, best: 'new' },
  { key: '6-end-under-16', hits: [4, 2, 3, 2, 2], used: '1:09', left: 24, best: 38 },
  { key: '7-end-times-up', hits: [4, 3, 3, 1], buzzer: { right: 1, wrong: 1 }, best: 38 },
]

const freeze = `(() => { window.requestAnimationFrame = () => 0; const s = document.createElement('style'); s.textContent = 'nextjs-portal{display:none!important}'; document.head.appendChild(s); return true })()`

async function open(W, H) {
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await send('Page.navigate', { url: APP })
  await until(`!!document.querySelector('.gcard')`, 120000)
  await js(`document.querySelector('style#hide-dev') || (() => { const s = document.createElement('style'); s.id = 'hide-dev'; s.textContent = 'nextjs-portal{display:none!important}'; document.head.appendChild(s) })()`)
}

async function run(game, W, H, tag) {
  const T = TEXT[game]
  await open(W, H)
  await js(`[...document.querySelectorAll('.gcard')].find(b => b.querySelector('b')?.textContent.startsWith(${JSON.stringify(T.name)})).click()`)
  await until(`!!document.querySelector('.gintro')`)
  await shot(`${game}-0-intro-today-${tag}`)
  // Intro, as production draws it (the tab bar's line icon) with the new wording.
  await js(`(() => {
    const b = document.querySelector('.gintro .gbadge'); b.classList.add('line'); b.innerHTML = ${JSON.stringify(ICON[game])}
    document.querySelector('.gintro h2').textContent = ${JSON.stringify(T.blurb)}
    const li = document.querySelectorAll('.gintro .rules li'); li[li.length - 1].textContent = ${JSON.stringify(LAST_RULE)}
    return true })()`)
  await shot(`${game}-1-intro-${tag}`)
  await js(`document.querySelector('.gintro .cta').click()`)
  await until(`!!document.querySelector('.cast-tile')`)
  await until(`[...document.querySelectorAll('.cast-tile img')].every(i => i.complete && i.naturalWidth > 0)`, 30000).catch(() => {})
  // Play every grid: tap the first four, Check, Next.
  let n = 0, playingShot = false
  while (true) {
    const label = await js(`document.querySelector('.cast > .cta')?.textContent`)
    if (!label) break
    if (n === 1 && !playingShot && label === 'Check') {
      // The second face, two tapped, as it would stand ~16 s in: "FACE 2 OF 5".
      await js(`document.querySelectorAll('.cast-tile')[1].click(); document.querySelectorAll('.cast-tile')[5].click(); true`)
      await sleep(300)
      await until(`[...document.querySelectorAll('.cast-tile img')].every(i => i.complete && i.naturalWidth > 0)`, 30000).catch(() => {})
      const saved = await js(`(() => { const r = window.requestAnimationFrame; window.__raf = r; window.requestAnimationFrame = () => 0; return true })()`)
      await sleep(200)
      await js(`(() => {
        const t = document.querySelector('.gtitle.live'); t.textContent = t.textContent.replace(/ OF \\d+ · SCORE -?\\d+/, ' OF 5 · SCORE 2')
        const c = document.querySelector('.cast-clock span'); c.textContent = '71'
        const A = 2 * Math.PI * 23; document.querySelector('.cast-clock .arc').setAttribute('stroke-dasharray', (A * 71 / 90).toFixed(1) + ' ' + A.toFixed(1))
        return true })()`)
      await shot(`${game}-2-playing-${tag}`)
      await js(`window.requestAnimationFrame = window.__raf; document.querySelectorAll('.cast-tile')[1].click(); document.querySelectorAll('.cast-tile')[5].click(); true`)
      playingShot = true
    }
    if (label === 'Check') {
      await js(`[0,1,2,3].forEach(k => document.querySelectorAll('.cast-tile')[k].click()); true`)
      await sleep(80)
      await js(`document.querySelector('.cast > .cta').click()`)
      await until(`/Next|See my score/.test(document.querySelector('.cast > .cta')?.textContent || '') || !!document.querySelector('.cast-over')`)
      n++
    } else if (label === 'Next') {
      await js(`document.querySelector('.cast > .cta').click()`)
      await until(`document.querySelector('.cast > .cta')?.textContent === 'Check'`)
    } else { await js(`document.querySelector('.cast > .cta').click()`); break }
    if (await js(`!!document.querySelector('.cast-over')`)) { await js(`document.querySelector('.cast-over .cta').click()`); break }
  }
  await until(`!!document.querySelector('.cast-end')`)
  await js(freeze)
  await sleep(300)
  await js(`window.__endHTML = document.querySelector('.cast-end').outerHTML; true`)
  for (const E of ENDS) {
    await js(`(() => {
      const E = ${JSON.stringify(E)}, T = ${JSON.stringify(T)}, lu = ${game === 'lineup'}
      const old = document.querySelector('.cast-end'); const tmp = document.createElement('div'); tmp.innerHTML = window.__endHTML; old.replaceWith(tmp.firstChild)
      const end = document.querySelector('.cast-end')
      const grids = E.hits.length, full = E.buzzer ? grids - 1 : grids
      let right = 0, wrong = 0, missed = 0
      E.hits.forEach((h, k) => { if (E.buzzer && k === grids - 1) { right += E.buzzer.right; wrong += E.buzzer.wrong; missed += 4 - E.buzzer.right } else { right += h; wrong += 4 - h; missed += 4 - h } })
      const perfectN = E.hits.filter(h => h === 4).length, perfect = perfectN * 2, base = right - wrong
      const done = !E.buzzer, time = done && right >= 16 ? Math.floor(E.left / 2) : 0, timeMissed = done && !time && E.left >= 2
      const score = base + perfect + time
      end.querySelector('.cast-sc b').textContent = score
      const bt = end.querySelector('.cast-sc.bt'); bt.querySelector('small')?.remove(); bt.querySelector('em')?.remove()
      if (E.best === 'new') { bt.className = 'cast-sc bt new'; bt.querySelector('b').textContent = score; const em = document.createElement('em'); em.textContent = 'NEW BEST'; bt.appendChild(em) }
      else { bt.className = 'cast-sc bt'; bt.querySelector('b').textContent = E.best }
      let sum = end.querySelector('.cast-sum')
      if (perfect || time || timeMissed) {
        if (!sum) { sum = document.createElement('p'); sum.className = 'cast-sum'; end.querySelector('.cast-scores').after(sum) }
        const nw = h => '<span style="white-space:nowrap">' + h + '</span>'; sum.innerHTML = nw(base + ' from ' + T.from) + (perfect ? ' · ' + nw('<b>+' + perfect + '</b> perfect ' + (perfect === 2 ? 'grid' : 'grids')) : '') + (time ? ' · ' + nw('<b>+' + time + '</b> time') : '') + (timeMissed ? ' · ' + nw('time bonus needs 16 right') : '')
      } else sum?.remove()
      const st = end.querySelectorAll('.cast-stats b'); st[0].textContent = right; st[1].textContent = wrong; st[2].textContent = missed
      end.querySelector('.cast-facesbox h2').textContent = done ? grids + ' ' + T.unit + 's in ' + E.used : grids + ' of 5 ' + T.unit + 's'
      const wall = end.querySelector(lu ? '.lu-posters' : '.cast-faces')
      ;[...wall.children].forEach((d, k) => { if (k >= grids) d.remove(); else { d.className = E.hits[k] === 4 ? 'perfect' : ''; d.querySelector('i').textContent = E.hits[k] + '/4' } })
      // The end screen's own sizing rule, run again for the new count.
      const box = end.querySelector('.cast-facesbox'), n = wall.children.length, W = wall.clientWidth
      const H = box.clientHeight - box.querySelector('h2').offsetHeight - 14 - 9
      if (lu) { const cols = n === 5 || n === 6 ? 3 : 4, rows = Math.ceil(n / cols), pw = Math.floor(Math.min((W - 6 - (cols - 1) * 10) / cols, (H - (rows - 1) * 18) / rows / 1.5)); wall.style.setProperty('--pw', pw + 'px'); wall.style.maxWidth = (cols * pw + (cols - 1) * 10 + 6) + 'px'; wall.style.marginInline = 'auto' }
      else {
        for (const [cols, least] of [[3, 64], [4, 54], [5, 44], [6, 36], [7, 30]]) {
          const rows = Math.ceil(n / cols)
          const size = Math.min(cols === 3 ? (n <= 6 ? 110 : 92) : 76, Math.floor((W - (cols - 1) * 10) / cols) - 6, Math.floor((H - (rows - 1) * 18) / rows))
          if (size >= least || cols === 7) { wall.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))'; wall.style.setProperty('--fs', Math.max(28, size) + 'px'); break }
        }
      }
      return true })()`)
    await shot(`${game}-${E.key}-${tag}`)
  }
}

const SIZES = [[412, 772, '412x772'], [375, 667, '375x667'], [375, 812, '375x812']]
try {
  for (const game of ['cast', 'lineup']) for (const [W, H, tag] of SIZES) await run(game, W, H, tag)
} finally { ws.close(); chrome.kill() }
