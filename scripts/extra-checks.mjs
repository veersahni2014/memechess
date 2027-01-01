// Extra end-to-end checks: cancel bot on New, auto-flip off, start muted, Menu during a clip.
// Usage: BASE=http://127.0.0.1:5173 node scripts/extra-checks.mjs   (or against preview: BASE=http://127.0.0.1:4173)
import { chromium } from 'playwright-core'
const BASE = process.env.BASE || 'http://127.0.0.1:5173'
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: [] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|WebGL/.test(m.text())) errors.push(m.text()) })

let failed = 0
function check(name, ok, extra = '') {
  if (!ok) failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  -> ${extra}`}`)
}
const st = () =>
  page.evaluate(() => {
    const s = window.__memeChess.store.getState()
    return {
      screen: s.screen, mode: s.mode, turn: s.turn, fen: s.fen, moveSeq: s.moveSeq, lock: s.lock, selected: s.selected,
      botThinking: s.botThinking, botError: s.botError, bottomColor: s.bottomColor, pendingBottom: s.pendingBottom,
      settings: s.settings, activeClip: s.activeClip && { deck: s.activeClip.deck, sq: s.activeClip.square }, manifest: !!s.manifest,
    }
  })
const video = () =>
  page.evaluate(() => {
    const v = document.querySelector('video')
    return v ? { paused: v.paused, muted: v.muted, t: v.currentTime, ready: v.readyState, src: v.currentSrc.split('/').pop() } : null
  })
const waitFor = (fn, arg, timeout = 10000) => page.waitForFunction(fn, arg, { timeout })
async function clickSquare(sq) {
  const pos = await page.evaluate((s) => window.__memeChess.project(s), sq)
  await page.mouse.click(pos.x, pos.y)
}
async function move(from, to, settle = 120) {
  await waitFor(() => { const s = window.__memeChess.store.getState(); return !s.lock && !s.anim && !s.botThinking }, null, 10000)
  await clickSquare(from)
  await waitFor((sq) => window.__memeChess.store.getState().selected === sq, from, 2500)
  await clickSquare(to)
  await page.waitForTimeout(settle)
}

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)

// ---------------------------------------------------------------- A. New game while Stockfish is thinking
await page.getByRole('button', { name: /vs Stockfish/i }).click()
await page.getByRole('button', { name: /^Easy$/i }).click()
await page.getByRole('button', { name: /Start game/i }).click()
await page.waitForTimeout(1200)
await move('e2', 'e4', 60)
await waitFor(() => window.__memeChess.store.getState().botThinking === true, null, 4000)
let s = await st()
check('bot is thinking before New is pressed', s.botThinking === true && s.turn === 'b')
await page.getByRole('button', { name: /Start a new game/i }).click()
await page.waitForTimeout(300)
s = await st()
check('New during a bot search resets the game immediately', s.moveSeq === 0 && s.turn === 'w' && s.botThinking === false && s.botError === null && s.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP'), JSON.stringify({ seq: s.moveSeq, turn: s.turn, thinking: s.botThinking }))
await page.waitForTimeout(1500)
s = await st()
check('the cancelled search never applies a stale move', s.moveSeq === 0 && s.turn === 'w' && s.botThinking === false && s.botError === null, JSON.stringify({ seq: s.moveSeq, turn: s.turn, thinking: s.botThinking }))
await move('d2', 'd4', 60)
await waitFor(() => { const x = window.__memeChess.store.getState(); return x.moveSeq === 2 && x.turn === 'w' && !x.botThinking && !x.lock }, null, 20000)
s = await st()
check('Stockfish still answers after the cancelled search (fresh worker)', s.moveSeq === 2 && s.botError === null && s.turn === 'w', JSON.stringify({ seq: s.moveSeq, err: s.botError }))

// ---------------------------------------------------------------- B. Menu, mute at start, auto-flip off in PvP
await page.getByRole('button', { name: /Back to main menu/i }).click()
await page.waitForTimeout(400)
// mute sound for this scenario
await page.getByRole('switch', { name: /Sound/i }).click()
// turn auto-flip off
await page.getByRole('switch', { name: /Auto-flip/i }).click()
await page.getByRole('button', { name: /Pass & Play/i }).click()
await page.getByRole('button', { name: /Start game/i }).click()
await page.waitForTimeout(1300)
s = await st()
check('PvP starts muted with auto-flip off', s.screen === 'game' && s.settings.muted === true && s.settings.autoFlip === false && s.bottomColor === 'w', JSON.stringify(s.settings))
await move('e2', 'e4', 120)
await page.waitForTimeout(1100)
s = await st()
check('with auto-flip off the camera stays on white side after e4', s.turn === 'b' && s.bottomColor === 'w' && s.pendingBottom === null)
await move('e7', 'e5', 120)
await page.waitForTimeout(1100)
await move('d2', 'd4', 120)
await page.waitForTimeout(1100)
// black queens? just capture: e5xd4
await move('e5', 'd4', 120)
await page.waitForTimeout(500)
s = await st()
let v = await video()
check('capture while muted: clip runs silently and no flip is queued', s.activeClip?.deck === 'capture' && s.bottomColor === 'w' && s.pendingBottom === null && v.muted === true && !v.paused, JSON.stringify({ clip: s.activeClip, v, bottom: s.bottomColor }))
// capture cards: Black just took a white pawn → Black card "+1", White card "−1"
const trayBlack = await page.evaluate(() => {
  const card = (side) => document.querySelector(`.cap-card[data-side="${side}"]`)
  const w = card('w')
  const b = card('b')
  return w && b
    ? {
        wScore: w.querySelector('.tray-score')?.textContent?.trim(),
        bScore: b.querySelector('.tray-score')?.textContent?.trim(),
        wCount: w.querySelectorAll('.cap-piece').length,
        bCount: b.querySelectorAll('.cap-piece').length,
        bLabel: b.getAttribute('aria-label'),
        bClass: b.querySelector('.tray-score')?.className,
        wClass: w.querySelector('.tray-score')?.className,
        light: !!b.querySelector('.cap-piece.cap-light'),
      }
    : null
})
check(
  "Black's capture shows a white pawn on the Black card with '+1' (White card '−1')",
  !!trayBlack &&
    trayBlack.bScore === '+1' &&
    trayBlack.wScore === '\u22121' &&
    trayBlack.wCount === 0 &&
    trayBlack.bCount === 1 &&
    trayBlack.light &&
    /is-black/.test(trayBlack.bClass || '') &&
    /is-behind/.test(trayBlack.wClass || '') &&
    /1 pawn/.test(trayBlack.bLabel || '') &&
    /ahead by 1/.test(trayBlack.bLabel || ''),
  JSON.stringify(trayBlack),
)
// unmute in game while the clip is playing
await page.getByRole('button', { name: /Unmute sound/i }).click()
await page.waitForTimeout(200)
v = await video()
check('unmuting in game turns sound on for the playing clip', v.muted === false && (await st()).settings.muted === false, JSON.stringify(v))
await waitFor(() => window.__memeChess.store.getState().activeClip === null, null, 7000)
await page.waitForTimeout(300)
s = await st()
check('clip ends without flipping (auto-flip off)', s.bottomColor === 'w' && s.turn === 'w')
// turn auto-flip on mid-game: should swing to the side to move (white already at bottom -> stays)
await page.getByRole('button', { name: /Auto-flip the board each turn/i }).click()
await page.waitForTimeout(1100)
s = await st()
check('turning auto-flip on mid-game keeps the side to move at the bottom', s.settings.autoFlip === true && s.bottomColor === 'w' && s.pendingBottom === null)
// now a capture by white must play a clip first and only then flip the camera to black
await move('d1', 'd4', 260)
s = await st()
check('Qxd4 starts a capture clip and defers the auto-flip', s.activeClip?.deck === 'capture' && s.bottomColor === 'w' && s.pendingBottom === 'b', JSON.stringify({ clip: s.activeClip, bottom: s.bottomColor, pending: s.pendingBottom }))
await waitFor(() => window.__memeChess.store.getState().activeClip === null, null, 8000)
await page.waitForTimeout(350)
s = await st()
check('after the capture clip the camera flips to black', s.turn === 'b' && s.bottomColor === 'b' && s.pendingBottom === null, JSON.stringify({ turn: s.turn, bottom: s.bottomColor }))

// ---------------------------------------------------------------- C. Leaving via Menu during a clip
await page.waitForTimeout(1000)
await move('b8', 'c6', 120)
await page.waitForTimeout(1100)
// White grabs the d7 pawn with check (Qxd7+) to start another clip.
await move('d4', 'd7', 260)
s = await st()
check('Qxd7+ starts a check clip whose video is playing', s.activeClip?.deck === 'check' && s.activeClip?.sq === 'e8' && (await video()).paused === false, JSON.stringify(s.activeClip))
await page.waitForTimeout(380)
const kingFade = await page.evaluate(() => window.__memeChess.pieceOpacity.e8)
check('the checked king turns transparent while the clip plays on its square', typeof kingFade === 'number' && kingFade < 0.2, `opacity=${kingFade}`)
await page.getByRole('button', { name: /Back to main menu/i }).click()
await page.waitForTimeout(500)
const afterMenu = await page.evaluate(() => {
  const s = window.__memeChess.store.getState()
  const v = document.querySelector('video')
  return { screen: s.screen, activeClip: s.activeClip, paused: v?.paused }
})
check('Menu during a clip clears the clip, pauses the video and shows the menu', afterMenu.screen === 'menu' && afterMenu.activeClip === null && afterMenu.paused === true, JSON.stringify(afterMenu))
// restore defaults for later runs
await page.getByRole('switch', { name: /Auto-flip/i }).click()
check('no runtime errors', errors.length === 0, errors.join(' | '))

await browser.close()
console.log(failed === 0 ? '\nALL EXTRA CHECKS PASSED' : `\n${failed} EXTRA CHECK(S) FAILED`)
process.exit(failed ? 1 : 0)
