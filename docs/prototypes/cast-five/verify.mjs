// Plays the real build (port 3007: `npx next dev --webpack -p 3007`, demo player) in headless Chrome, no page edits: knows the right answers from the game data.
// Usage: node verify.mjs <outdir> <game> <W> <H> <tag> <case...>   cases: A (finish, 16+), B (finish, under 16), C (time's up)
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
const [OUT, GAME, W, H, TAG, ...CASES] = process.argv.slice(2); mkdirSync(OUT, { recursive: true })
const ROOT = new URL('../../../src/app/play/data/', import.meta.url).pathname   // the repo's game data
const cast = JSON.parse(readFileSync(ROOT + 'cast-call.json')), lineup = JSON.parse(readFileSync(ROOT + 'line-up.json'))
const lu = GAME === 'lineup', NAME = lu ? 'Line-up' : 'Cast Call'
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PORT = 9400 + Math.floor(Math.random() * 500), APP = 'http://localhost:3007/play?demo=1&jump=16&tab=games'
const chrome = spawn(CH, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${OUT}/prof-${TAG}-${GAME}-${CASES.join('')}`, '--hide-scrollbars', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
let ver; for (let k = 0; k < 50 && !ver; k++) { try { ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json() } catch { await sleep(200) } }
const tgt = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json()
const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r))
let id = 0; const wait = new Map()
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id) } })
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const js = async expr => { const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (m.result?.exceptionDetails) throw new Error(expr.slice(0, 80) + ' → ' + JSON.stringify(m.result.exceptionDetails.exception?.description)); return m.result?.result?.value }
const until = async (expr, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(expr)) return; await sleep(150) } throw new Error('timeout: ' + expr) }
const shot = async name => { await sleep(500); const m = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${name}.png`, Buffer.from(m.result.data, 'base64')); console.log('shot', name) }
const imgsDone = `[...document.querySelectorAll('.cast-tile img, .cast-ask img')].every(i => i.complete && i.naturalWidth > 0)`

// Which of the nine tiles are right, from the data.
function rights(askImg, tileImgs) {
  if (!lu) {
    const f = cast.faces.find(x => x.img === askImg)
    const g = f.grids.find(g => g.every(([i], k) => cast.titles[i].p === tileImgs[k]))
    return g.map(([, role], k) => role !== null ? k : -1).filter(k => k >= 0)
  }
  const t = lineup.titles.find(x => x.p === askImg)
  const g = t.grids.find(g => g.every(([i], k) => lineup.faces[i].img === tileImgs[k]))
  return g.map(([, role], k) => role !== null ? k : -1).filter(k => k >= 0)
}
const PLAN = { A: [4, 3, 4, 3, 4], B: [4, 2, 3, 2, 2], C: [4, 3, 3] }

await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 2, mobile: true })
for (const C of CASES) {
  await send('Page.navigate', { url: APP })
  await until(`!!document.querySelector('.gcard')`, 120000)
  await js(`(() => { const s = document.createElement('style'); s.textContent = 'nextjs-portal{display:none!important}'; document.head.appendChild(s); return true })()`)
  if (C === CASES[0]) await shot(`${GAME}-0-lobby-${TAG}`)
  await js(`[...document.querySelectorAll('.gcard')].find(b => b.textContent.includes(${JSON.stringify(NAME)})).click()`)
  await until(`!!document.querySelector('.gintro')`)
  if (C === CASES[0]) await shot(`${GAME}-1-intro-${TAG}`)
  await js(`document.querySelector('.gintro .cta').click()`)
  for (let n = 0; ; n++) {
    await until(`document.querySelector('.cast > .cta')?.textContent === 'Check' && document.querySelectorAll('.cast-tile:not(.locked)').length === 9 && !!document.querySelector('.cast-grid.in')`)
    await sleep(700)
    const t0 = Date.now(), PACE = { A: 12500, B: 13000, C: 21000 }[C]
    await until(imgsDone, 30000).catch(() => {})
    const st = await js(`({ ask: document.querySelector('.cast-ask img').src.replace(/^.*w185/, ''), tiles: [...document.querySelectorAll('.cast-tile img')].map(i => i.src.replace(/^.*w342/, '')) })`)
    const R = rights(st.ask, st.tiles), Wr = [...Array(9).keys()].filter(k => !R.includes(k))
    if (C === 'C' && n === PLAN.C.length) {   // the 4th grid: tap one right and one wrong, then let the buzzer go
      await js(`document.querySelectorAll('.cast-tile')[${R[0]}].click(); document.querySelectorAll('.cast-tile')[${Wr[0]}].click(); true`)
      await until(`!!document.querySelector('.cast-over')`, 120000)
      await sleep(1200); await shot(`${GAME}-4-timesup-${TAG}`)
      await js(`document.querySelector('.cast-over .cta').click()`)
      break
    }
    const h = PLAN[C][n]
    const pick = [...R.slice(0, h), ...Wr.slice(0, 4 - h)]
    if (n === 1 && C === CASES[0]) { await js(`[${pick.slice(0, 2)}].forEach(k => document.querySelectorAll('.cast-tile')[k].click()); true`); await shot(`${GAME}-2-playing-${TAG}`); await js(`[${pick.slice(2)}].forEach(k => document.querySelectorAll('.cast-tile')[k].click()); true`) }
    else await js(`[${pick}].forEach(k => document.querySelectorAll('.cast-tile')[k].click()); true`)
    await sleep(Math.max(60, PACE - (Date.now() - t0)))   // a person's pace, so the clock and time bonus read true
    await js(`document.querySelector('.cast > .cta').click()`)
    await until(`/Next|See my score/.test(document.querySelector('.cast > .cta')?.textContent || '')`)
    if (n === 0 && C === CASES[0]) await shot(`${GAME}-3-checked-${TAG}`)
    if (C === 'C' && n === PLAN.C.length - 1) { await js(`document.querySelector('.cast > .cta').click()`); continue }
    const last = await js(`document.querySelector('.cast > .cta').textContent === 'See my score'`)
    await js(`document.querySelector('.cast > .cta').click()`)
    if (last) break
  }
  await until(`!!document.querySelector('.cast-end')`)
  await sleep(2500)
  await until(`[...document.querySelectorAll('.cast-end img')].every(i => i.complete && i.naturalWidth > 0)`, 20000).catch(() => {})
  await shot(`${GAME}-5-end-${C}-${TAG}`)
  console.log(C, await js(`document.querySelector('.cast-end').innerText.replace(/\\n+/g, ' | ')`))
}
ws.close(); chrome.kill()
