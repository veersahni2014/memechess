// End-to-end smoke test: drives the production build in real Chrome with REAL mouse clicks / taps.
// Usage: node scripts/smoke.mjs            (builds nothing; expects `npm run build` to have been run)
//        BASE=http://127.0.0.1:5173 node scripts/smoke.mjs   (test a server that is already running)
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const ownServer = !process.env.BASE
const PORT = 4173
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`
mkdirSync('shots', { recursive: true })

let server = null
async function startServer() {
  const viteBin = join(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js')
  if (!existsSync(viteBin)) throw new Error('vite is not installed')
  if (!existsSync(join(process.cwd(), 'dist', 'index.html'))) throw new Error('dist/ is missing — run `npm run build` first')
  server = spawn(process.execPath, [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    stdio: 'ignore',
    windowsHide: true,
  })
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE)
      if (r.ok) return
    } catch {
      /* keep polling */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview server did not start')
}

const results = []
let failed = 0
function check(name, ok, extra = '') {
  results.push({ name, ok, extra })
  if (!ok) failed += 1
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  -> ${extra}`}`)
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: [] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
const pageErrors = []
const consoleErrors = []
page.on('pageerror', (e) => pageErrors.push(e.message))
page.on('console', (m) => {
  if (m.type() !== 'error') return
  const t = m.text()
  if (t.includes('GL Driver Message') || t.includes('WebGL')) return
  consoleErrors.push(t)
})

// ------------------------------------------------------------------ helpers
const getState = () =>
  page.evaluate(() => {
    const s = window.__memeChess.store.getState()
    return {
      screen: s.screen,
      mode: s.mode,
      playerColor: s.playerColor,
      turn: s.turn,
      fen: s.fen,
      lock: s.lock,
      anim: !!s.anim,
      selected: s.selected,
      legalTargets: s.legalTargets,
      lastMove: s.lastMove,
      bottomColor: s.bottomColor,
      pendingBottom: s.pendingBottom,
      inCheck: s.inCheck,
      checkSquare: s.checkSquare,
      result: s.result,
      showResult: s.showResult,
      botThinking: s.botThinking,
      botError: s.botError,
      pendingPromotion: s.pendingPromotion,
      moveSeq: s.moveSeq,
      settings: s.settings,
      soundBlocked: s.soundBlocked,
      activeClip: s.activeClip && {
        seq: s.activeClip.seq,
        deck: s.activeClip.deck,
        square: s.activeClip.square,
        clipId: s.activeClip.clip?.id ?? null,
        failed: s.activeClip.failed,
        terminal: s.activeClip.terminal,
        caption: s.activeClip.caption,
      },
      flashes: s.flashes.map((f) => ({ square: f.square, color: f.color })),
      manifestCounts: s.manifest
        ? Object.fromEntries(Object.entries(s.manifest.decks).map(([k, v]) => [k, (v || []).length]))
        : null,
      board: s.board,
      gameId: s.gameId,
    }
  })
const getVideo = () =>
  page.evaluate(() => {
    const v = document.querySelector('video')
    if (!v) return null
    return {
      src: v.currentSrc,
      paused: v.paused,
      muted: v.muted,
      currentTime: v.currentTime,
      readyState: v.readyState,
      error: v.error ? v.error.message : null,
      volume: v.volume,
    }
  })
const waitFor = (fn, arg, timeout = 10000) => page.waitForFunction(fn, arg, { timeout })
async function waitIdle(timeout = 10000) {
  await waitFor(() => {
    const s = window.__memeChess.store.getState()
    return !s.lock && !s.anim && !s.botThinking
  }, null, timeout)
}
async function settleCamera(ms = 950) {
  await page.waitForTimeout(ms)
}
async function clickSquare(sq) {
  const pos = await page.evaluate((s) => window.__memeChess.project(s), sq)
  if (!pos) throw new Error(`No projection for ${sq}`)
  await page.mouse.click(pos.x, pos.y)
}
async function clickMove(from, to, { settle = 950 } = {}) {
  await waitIdle()
  await clickSquare(from)
  await waitFor((sq) => window.__memeChess.store.getState().selected === sq, from, 2500)
  await clickSquare(to)
  await page.waitForTimeout(settle)
}
async function playMoves(moves, opts = {}) {
  for (const [from, to] of moves) {
    await clickMove(from, to, opts)
    await settleCamera(950)
  }
}
async function startPvp() {
  await page.getByRole('button', { name: /Start game/i }).click()
  await waitFor(() => window.__memeChess.store.getState().screen === 'game')
}
async function newGame() {
  await page.getByRole('button', { name: /Start a new game/i }).click()
  await page.waitForTimeout(500)
}
async function waitClipGone(timeout = 7000) {
  await waitFor(() => window.__memeChess.store.getState().activeClip === null, null, timeout)
}
/** Wait until the hidden <video> is really playing the clip with sound (loading can take a moment). */
async function waitVideoPlaying(clipId, timeout = 3500) {
  await waitFor((id) => {
    const v = document.querySelector('video')
    return !!v && !v.paused && !v.muted && v.readyState >= 2 && v.currentTime > 0.03 && (!id || v.currentSrc.includes(id))
  }, clipId, timeout)
}
/** Screenshots are evidence only; a slow GPU read-back must never abort the functional run. */
async function shot(path) {
  try {
    await page.screenshot({ path, timeout: 12000 })
  } catch (e) {
    console.log(`(screenshot skipped: ${path} — ${e.message.split('\n')[0]})`)
  }
}

// ------------------------------------------------------------------ 0. server + menu
if (ownServer) await startServer()

try {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'shots/e2e-01-menu.png' })

  // creator byline sits above the wordmark on the menu
  const heroBy = page.locator('.hero .by-samar').first()
  const heroByInfo = (await heroBy.count())
    ? await heroBy.evaluate((el) => {
        const logo = document.querySelector('.hero .logo')?.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        const name = el.querySelector('.by-samar-name')
        const cs = name ? getComputedStyle(name) : null
        return {
          text: el.innerText.replace(/\s+/g, ' ').trim(),
          aboveLogo: !!logo && r.bottom <= logo.top + 2,
          visible: r.width > 0 && r.height > 0,
          shine: !!cs && /by-shine/.test(cs.animationName) && cs.webkitBackgroundClip === 'text',
          bob: /by-bob/.test(getComputedStyle(el).animationName),
        }
      })
    : null
  check(
    'menu shows an animated "by SAMAR SAHNI" byline right above the MEME CHESS logo',
    !!heroByInfo && heroByInfo.visible && heroByInfo.aboveLogo && /by\s+SAMAR SAHNI/i.test(heroByInfo.text) && heroByInfo.shine && heroByInfo.bob,
    JSON.stringify(heroByInfo),
  )

  // clip files referenced by the manifest must exist
  const manifest = await (await fetch(`${BASE}/memes/manifest.json`)).json()
  const files = Object.values(manifest.decks).flatMap((list) => list.flatMap((c) => [c.mp4, c.webm]))
  const heads = await Promise.all(files.map(async (f) => ({ f, ok: (await fetch(`${BASE}/${f}`, { method: 'HEAD' })).ok })))
  check(`all ${files.length} clip files are served`, heads.every((h) => h.ok), heads.filter((h) => !h.ok).map((h) => h.f).join(', '))
  check('manifest exposes 7 decks', Object.keys(manifest.decks).length === 7)

  // credits modal
  await page.getByRole('button', { name: /Clip credits/i }).click()
  await page.getByRole('dialog', { name: /Clip credits/i }).waitFor()
  await page.waitForTimeout(450) // let the pop-in animation finish before measuring / screenshotting
  const creditCount = await page.locator('.credit-item').count()
  const creditText = await page.locator('.credits-card').innerText()
  const creditHrefs = await page.locator('.credit-item .credit-meta a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
  const totalClips = Object.values(manifest.decks).reduce((n, list) => n + list.length, 0)
  check('credits modal lists every bundled clip (25)', creditCount === totalClips && totalClips === 25, `count=${creditCount}/${totalClips}`)
  check(
    'credits modal names the source (YouTube, original sound, personal use) and links every clip',
    /YouTube/i.test(creditText) &&
      /original sound/i.test(creditText) &&
      /personal/i.test(creditText) &&
      /Made by SAMAR SAHNI/i.test(creditText) &&
      creditHrefs.length === totalClips &&
      creditHrefs.every((h) => h && /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+$/.test(h)),
    `links=${creditHrefs.length}`,
  )
  await page.screenshot({ path: 'shots/e2e-02-credits.png' })
  await page.getByRole('button', { name: /Close credits/i }).click()
  await page.getByRole('dialog', { name: /Clip credits/i }).waitFor({ state: 'detached' })
  check('credits modal closes', true)

  // menu switches persist in localStorage
  const soundSwitch = page.getByRole('switch', { name: /Sound/i })
  await soundSwitch.click()
  const afterMute = await page.evaluate(() => JSON.parse(localStorage.getItem('memechess.settings.v2')))
  check('menu Sound switch persists mute=false->true', afterMute.muted === true, JSON.stringify(afterMute))
  await soundSwitch.click()
  const autoFlipSwitch = page.getByRole('switch', { name: /Auto-flip/i })
  await autoFlipSwitch.click()
  const afterFlip = await page.evaluate(() => JSON.parse(localStorage.getItem('memechess.settings.v2')))
  check('menu Auto-flip switch persists', afterFlip.autoFlip === false, JSON.stringify(afterFlip))
  await autoFlipSwitch.click() // back on
  const finalSettings = await page.evaluate(() => JSON.parse(localStorage.getItem('memechess.settings.v2')))
  check('settings restored to defaults', finalSettings.muted === false && finalSettings.autoFlip === true, JSON.stringify(finalSettings))

  // ------------------------------------------------------------------ 1. PvP: quiet moves, capture clip, deferred auto-flip
  await startPvp()
  await page.waitForTimeout(1400)
  let s = await getState()
  check('PvP game starts with the full manifest', s.screen === 'game' && s.mode === 'pvp' && !!s.manifestCounts && s.manifestCounts.capture === 7, JSON.stringify(s.manifestCounts))
  check('initial state: white to move, white at bottom, 32 pieces', s.turn === 'w' && s.bottomColor === 'w' && s.board.length === 32)
  const trayStart = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.cap-card')]
    const card = (side) => document.querySelector(`.cap-card[data-side="${side}"]`)
    return cards.length
      ? {
          cards: cards.length,
          wScore: card('w')?.querySelector('.tray-score')?.textContent?.trim(),
          bScore: card('b')?.querySelector('.tray-score')?.textContent?.trim(),
          pieces: document.querySelectorAll('.cap-cards .cap-piece').length,
          visible: cards.every((c) => c.getBoundingClientRect().width > 0),
        }
      : null
  })
  check(
    'White and Black capture cards start empty and Even',
    !!trayStart && trayStart.cards === 2 && trayStart.visible && trayStart.wScore === 'Even' && trayStart.bScore === 'Even' && trayStart.pieces === 0,
    JSON.stringify(trayStart),
  )
  await page
    .waitForFunction(() => {
      const c = window.__memeChess.camera
      return !!c && c.topDown === true && c.progress === 1
    }, null, { timeout: 5000 })
    .catch(() => {})
  const camInfo = await page.evaluate(() => window.__memeChess.camera)
  check(
    'camera is a straight-down top view, white at the bottom',
    !!camInfo && camInfo.topDown === true && Math.abs(camInfo.azimuth) < 1e-6 && camInfo.progress === 1,
    JSON.stringify(camInfo),
  )
  // The White/Black cards and the HUD must stay clear of the board on desktop.
  const layout = await page.evaluate(() => {
    const p1 = window.__memeChess.project('a8')
    const p2 = window.__memeChess.project('h1')
    const pad = ((p2.x - p1.x) / 8) * 0.82 // square-centre box -> outer frame
    const board = { l: p1.x - pad, r: p2.x + pad, t: p1.y - pad, b: p2.y + pad }
    const box = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { l: r.left, t: r.top, r: r.right, b: r.bottom }
    }
    const hit = (a, b) => !!a && !!b && a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t
    const cards = [...document.querySelectorAll('.cap-card')].map(box)
    const status = box(document.querySelector('.status'))
    const foot = box(document.querySelector('.hud-foot'))
    const menu = box(document.querySelector('.hud-row .btn-chrome'))
    const wCard = cards.find((_, i) => i === 0)
    const bCard = cards.find((_, i) => i === 1)
    return {
      cards: cards.length,
      board: { l: Math.round(board.l), t: Math.round(board.t), r: Math.round(board.r), b: Math.round(board.b) },
      cardsOnBoard: cards.some((c) => hit(c, board)),
      statusOnBoard: hit(status, board),
      footOnBoard: hit(foot, board),
      wLeftOfBoard: !!wCard && wCard.r <= board.l,
      bLeftOfBoard: !!bCard && bCard.r <= board.l,
      bBelowW: !!wCard && !!bCard && bCard.t > wCard.t && (bCard.b <= board.t + 1 || bCard.r <= board.l),
      menuClear: !!menu && !cards.some((c) => hit(c, menu)),
    }
  })
  check(
    'White and Black capture cards sit in the side rail, clear of the board and HUD (desktop)',
    layout.cards === 2 && !layout.cardsOnBoard && !layout.statusOnBoard && !layout.footOnBoard && layout.wLeftOfBoard && layout.bLeftOfBoard && layout.bBelowW && layout.menuClear,
    JSON.stringify(layout),
  )
  await page.screenshot({ path: 'shots/e2e-03-pvp-start.png' })
  const hudBy = page.locator('.hud .by-samar').first()
  const hudByInfo = (await hudBy.count())
    ? await hudBy.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          text: el.innerText.replace(/\s+/g, ' ').trim(),
          visible: r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= window.innerWidth,
          animated: /by-bob-sm/.test(cs.animationName),
        }
      })
    : null
  check(
    'play screen shows an animated "by SAMAR SAHNI" watermark',
    !!hudByInfo && hudByInfo.visible && hudByInfo.animated && /by\s+SAMAR SAHNI/i.test(hudByInfo.text),
    JSON.stringify(hudByInfo),
  )

  // selecting shows legal targets and no clip
  await clickSquare('e2')
  await waitFor(() => window.__memeChess.store.getState().selected === 'e2')
  s = await getState()
  check('selecting e2 lists e3/e4 as legal targets', JSON.stringify(s.legalTargets.map((t) => t.square).sort()) === JSON.stringify(['e3', 'e4']), JSON.stringify(s.legalTargets))
  check('selecting never triggers a clip', s.activeClip === null)
  await page.screenshot({ path: 'shots/e2e-04-selected.png' })
  await clickSquare('e2') // deselect
  await waitFor(() => window.__memeChess.store.getState().selected === null)
  check('clicking the selected square deselects it', true)

  // clicking an empty square / opponent piece selects nothing
  await clickSquare('d6')
  await page.waitForTimeout(120)
  check('clicking an empty square with nothing selected does nothing', (await getState()).selected === null)

  // quiet move e4: no clip, camera flips immediately
  await clickMove('e2', 'e4', { settle: 120 })
  s = await getState()
  check('quiet move e4: turn passes, no meme clip', s.turn === 'b' && s.activeClip === null && s.fen.startsWith('rnbqkbnr/pppppppp'), s.fen)
  check('quiet move in PvP auto-flips immediately (bottomColor=b, no pending flip)', s.bottomColor === 'b' && s.pendingBottom === null)
  await settleCamera()

  // illegal target: select own pawn then click on a square that is occupied by own piece -> reselect / deselect; board unchanged
  const fenBefore = (await getState()).fen
  await clickSquare('e7')
  await waitFor(() => window.__memeChess.store.getState().selected === 'e7')
  await clickSquare('e8') // own piece: reselects the king, never moves
  await page.waitForTimeout(150)
  s = await getState()
  check('clicking own piece reselects instead of moving', s.fen === fenBefore && s.selected === 'e8', `selected=${s.selected}`)
  await clickSquare('e8') // deselect
  await page.waitForTimeout(100)

  // 1...d5, 2.exd5 capture
  await clickMove('d7', 'd5', { settle: 120 })
  await settleCamera()
  await clickSquare('e4')
  await waitFor(() => window.__memeChess.store.getState().selected === 'e4')
  await clickSquare('d5')
  await page.waitForTimeout(250)
  s = await getState()
  check('capture triggers the capture deck on the destination square', s.activeClip?.deck === 'capture' && s.activeClip?.square === 'd5' && !!s.activeClip?.clipId, JSON.stringify(s.activeClip))
  check('capture auto-flip waits while the clip plays (bottomColor stays w, pendingBottom=b)', s.bottomColor === 'w' && s.pendingBottom === 'b', `bottom=${s.bottomColor} pending=${s.pendingBottom}`)
  check('flash ring is fired on the clip square', s.flashes.some((f) => f.square === 'd5'))
  const capClipId = s.activeClip?.clipId
  let videoOk = true
  try {
    await waitVideoPlaying(capClipId)
  } catch {
    videoOk = false
  }
  await page.waitForTimeout(250)
  let v = await getVideo()
  check('capture clip is actually playing with sound', videoOk && !!v && !v.paused && v.muted === false && v.currentTime > 0.03 && v.src.includes(capClipId) && v.readyState >= 2, JSON.stringify(v))
  // the piece on the clip square turns transparent while its clip plays (no floating / hopping)
  await page.waitForTimeout(380)
  const midFade = await page.evaluate(() => ({
    d5: window.__memeChess.pieceOpacity.d5,
    a2: window.__memeChess.pieceOpacity.a2,
    scale: window.__memeChess.memeScale,
  }))
  check('piece on the clip square goes transparent while the clip plays', typeof midFade.d5 === 'number' && midFade.d5 < 0.2, JSON.stringify(midFade))
  check('pieces on other squares stay opaque', Math.abs((midFade.a2 ?? 1) - 1) < 0.01, JSON.stringify(midFade))
  check('meme square pops to 120% of the tile while the clip plays', typeof midFade.scale === 'number' && midFade.scale >= 1.195 && midFade.scale <= 1.2001, `scale=${midFade.scale}`)
  await shot('shots/e2e-05-capture-clip.png')
  // another capture must not be possible by the same player, and the mover cannot move twice
  await clickSquare('d1')
  await page.waitForTimeout(150)
  check('side that just moved cannot select a piece while it is the other side to move', (await getState()).selected === null)
  await waitClipGone()
  await page.waitForTimeout(250)
  s = await getState()
  check('after the capture clip ends the camera flips to black', s.bottomColor === 'b' && s.pendingBottom === null && s.activeClip === null, `bottom=${s.bottomColor}`)
  check('move number advanced and it is black to move', s.turn === 'b' && s.moveSeq === 3, `seq=${s.moveSeq}`)
  await settleCamera()
  const afterClipView = await page.evaluate(() => ({ fade: window.__memeChess.pieceOpacity.d5, scale: window.__memeChess.memeScale }))
  check('piece on the square fades back to opaque after the clip ends', typeof afterClipView.fade === 'number' && afterClipView.fade >= 0.98, `opacity=${afterClipView.fade}`)
  check('meme screen is removed (scale resets) after the clip ends', afterClipView.scale === null, `scale=${afterClipView.scale}`)
  // capture cards: White took one black pawn, so the White card reads +1 and the Black card −1
  const tray1 = await page.evaluate(() => {
    const card = (side) => document.querySelector(`.cap-card[data-side="${side}"]`)
    const w = card('w')
    const b = card('b')
    return w && b
      ? {
          wScore: w.querySelector('.tray-score')?.textContent?.trim(),
          bScore: b.querySelector('.tray-score')?.textContent?.trim(),
          wClass: w.querySelector('.tray-score')?.className,
          bClass: b.querySelector('.tray-score')?.className,
          wCount: w.querySelectorAll('.cap-piece').length,
          bCount: b.querySelectorAll('.cap-piece').length,
          wLabel: w.getAttribute('aria-label'),
          wGlyph: w.querySelector('.cap-piece')?.textContent?.trim() ?? '',
          wDark: !!w.querySelector('.cap-piece.cap-dark'),
        }
      : null
  })
  check(
    "capture: White card shows one black pawn and '+1', Black card shows '−1'",
    !!tray1 &&
      tray1.wScore === '+1' &&
      tray1.bScore === '\u22121' &&
      tray1.wCount === 1 &&
      tray1.bCount === 0 &&
      tray1.wDark &&
      tray1.wGlyph.startsWith('♟') &&
      /1 pawn/.test(tray1.wLabel || '') &&
      /ahead by 1/.test(tray1.wLabel || '') &&
      /is-white/.test(tray1.wClass || '') &&
      /is-behind/.test(tray1.bClass || ''),
    JSON.stringify(tray1),
  )
  await page.screenshot({ path: 'shots/e2e-06-after-capture.png' })

  // ------------------------------------------------------------------ 2. castling, rook flash, mute toggle during a clip
  await newGame()
  await page.waitForTimeout(1100)
  for (const [from, to] of [
    ['e2', 'e4'],
    ['e7', 'e5'],
    ['g1', 'f3'],
    ['b8', 'c6'],
    ['f1', 'c4'],
    ['f8', 'c5'],
  ]) {
    await clickMove(from, to, { settle: 120 })
    await settleCamera()
  }
  s = await getState()
  check('setup for castling reached (6 half-moves played)', s.moveSeq === 6 && s.turn === 'w' && s.bottomColor === 'w', `seq=${s.moveSeq} turn=${s.turn}`)
  await clickMove('e1', 'g1', { settle: 280 })
  s = await getState()
  check('castling triggers the castle deck on g1', s.activeClip?.deck === 'castle' && s.activeClip?.square === 'g1' && !!s.activeClip?.clipId, JSON.stringify(s.activeClip))
  check('castling flashes the rook square f1', s.flashes.some((f) => f.square === 'f1'))
  check('castling moves both king and rook in the position', s.board.some((p) => p.square === 'g1' && p.type === 'k') && s.board.some((p) => p.square === 'f1' && p.type === 'r'))
  const castleClipId = s.activeClip?.clipId
  let castleVideoOk = true
  try {
    await waitVideoPlaying(castleClipId)
  } catch {
    castleVideoOk = false
  }
  v = await getVideo()
  check('castle clip plays unmuted', castleVideoOk && !!v && !v.paused && v.muted === false && v.src.includes(castleClipId), JSON.stringify(v))
  await shot('shots/e2e-07-castle-clip.png')
  // mute while the clip is running
  await page.getByRole('button', { name: /Mute sound/i }).click()
  await page.waitForTimeout(150)
  v = await getVideo()
  s = await getState()
  check('Sound button mutes the playing clip', s.settings.muted === true && v.muted === true, JSON.stringify(v))
  await page.getByRole('button', { name: /Unmute sound/i }).click()
  await page.waitForTimeout(150)
  v = await getVideo()
  s = await getState()
  check('Sound button unmutes the playing clip again', s.settings.muted === false && v.muted === false, JSON.stringify(v))
  await waitClipGone()
  await page.waitForTimeout(250)
  s = await getState()
  check('camera flips to black after the castle clip', s.bottomColor === 'b' && s.turn === 'b', `bottom=${s.bottomColor}`)

  // ------------------------------------------------------------------ 3. en passant
  await newGame()
  await page.waitForTimeout(1100)
  const trayReset = await page.evaluate(() => {
    const card = (side) => document.querySelector(`.cap-card[data-side="${side}"]`)
    return {
      wScore: card('w')?.querySelector('.tray-score')?.textContent?.trim(),
      bScore: card('b')?.querySelector('.tray-score')?.textContent?.trim(),
      pieces: document.querySelectorAll('.cap-cards .cap-piece').length,
    }
  })
  check('starting a new game clears both capture cards', trayReset.wScore === 'Even' && trayReset.bScore === 'Even' && trayReset.pieces === 0, JSON.stringify(trayReset))
  for (const [from, to] of [
    ['e2', 'e4'],
    ['a7', 'a6'],
    ['e4', 'e5'],
    ['d7', 'd5'],
  ]) {
    await clickMove(from, to, { settle: 120 })
    await settleCamera()
  }
  s = await getState()
  check('en passant setup reached (white pawn e5, black pawn d5)', s.board.some((p) => p.square === 'e5' && p.type === 'p' && p.color === 'w') && s.board.some((p) => p.square === 'd5' && p.type === 'p' && p.color === 'b'))
  await clickMove('e5', 'd6', { settle: 280 })
  s = await getState()
  check('en passant triggers the enPassant deck on d6', s.activeClip?.deck === 'enPassant' && s.activeClip?.square === 'd6' && !!s.activeClip?.clipId, JSON.stringify(s.activeClip))
  check('en passant flashes the captured pawn square d5', s.flashes.some((f) => f.square === 'd5'))
  check('en passant removes the black pawn from d5', !s.board.some((p) => p.square === 'd5'))
  const trayEp = await page.evaluate(() => {
    const card = (side) => document.querySelector(`.cap-card[data-side="${side}"]`)
    const w = card('w')
    const b = card('b')
    return w && b
      ? {
          wScore: w.querySelector('.tray-score')?.textContent?.trim(),
          bScore: b.querySelector('.tray-score')?.textContent?.trim(),
          wCount: w.querySelectorAll('.cap-piece').length,
          bCount: b.querySelectorAll('.cap-piece').length,
          wLabel: w.getAttribute('aria-label'),
        }
      : null
  })
  check(
    "en passant adds the captured pawn to the White card ('+1', Black '−1')",
    !!trayEp &&
      trayEp.wScore === '+1' &&
      trayEp.bScore === '\u22121' &&
      trayEp.wCount === 1 &&
      trayEp.bCount === 0 &&
      /1 pawn/.test(trayEp.wLabel || '') &&
      /ahead by 1/.test(trayEp.wLabel || ''),
    JSON.stringify(trayEp),
  )
  const epClipId = s.activeClip?.clipId
  await waitVideoPlaying(epClipId).catch(() => {})
  await shot('shots/e2e-08-enpassant-clip.png')
  await waitClipGone()
  await page.waitForTimeout(300)

  // ------------------------------------------------------------------ 4. promotion picker + cancel + promotion clip
  await newGame()
  await page.waitForTimeout(1100)
  // 1.h4 g5 2.hxg5 h6 3.gxh6 a6 4.h7 a5 5.hxg8=Q  (captures the g8 knight and promotes; the f8 bishop blocks check)
  for (const [from, to] of [
    ['h2', 'h4'],
    ['g7', 'g5'],
    ['h4', 'g5'],
    ['h7', 'h6'],
    ['g5', 'h6'],
    ['a7', 'a6'],
    ['h6', 'h7'],
    ['a6', 'a5'],
  ]) {
    await clickMove(from, to, { settle: 120 })
    await settleCamera()
  }
  s = await getState()
  check(
    'promotion setup reached (white pawn h7, black knight g8, white to move)',
    s.board.some((p) => p.square === 'h7' && p.type === 'p' && p.color === 'w') &&
      s.board.some((p) => p.square === 'g8' && p.type === 'n' && p.color === 'b') &&
      s.turn === 'w' &&
      s.bottomColor === 'w',
    `turn=${s.turn} bottom=${s.bottomColor} seq=${s.moveSeq}`,
  )
  await waitIdle()
  await clickSquare('h7')
  await waitFor(() => window.__memeChess.store.getState().selected === 'h7')
  await clickSquare('g8')
  await page.waitForTimeout(200)
  s = await getState()
  check('promotion move pauses for the picker and does not move yet', s.pendingPromotion?.from === 'h7' && s.pendingPromotion?.to === 'g8' && s.board.some((p) => p.square === 'h7' && p.type === 'p'), JSON.stringify(s.pendingPromotion))
  const promoDialog = page.getByRole('dialog', { name: /Promote your pawn/i })
  check('promotion picker dialog offers 4 choices', (await promoDialog.locator('.promo-btn').count()) === 4)
  await page.screenshot({ path: 'shots/e2e-09-promotion-picker.png' })
  await page.getByRole('button', { name: /Cancel move/i }).click()
  await promoDialog.waitFor({ state: 'detached' })
  s = await getState()
  check('cancelling the picker leaves the pawn un-moved and ready to try again', s.pendingPromotion === null && s.board.some((p) => p.square === 'h7' && p.type === 'p') && s.activeClip === null && s.selected === 'h7')
  await clickSquare('g8')
  await page.waitForTimeout(200)
  await page.getByRole('button', { name: /Promote to Queen/i }).click()
  await page.waitForTimeout(300)
  s = await getState()
  check(
    'choosing Queen promotes on g8 and plays the promotion deck there',
    s.activeClip?.deck === 'promotion' && s.activeClip?.square === 'g8' && !!s.activeClip?.clipId && s.board.some((p) => p.square === 'g8' && p.type === 'q' && p.color === 'w') && !s.inCheck,
    JSON.stringify(s.activeClip),
  )
  check('promotion auto-flip also waits for its clip', s.bottomColor === 'w' && s.pendingBottom === 'b', `bottom=${s.bottomColor} pending=${s.pendingBottom}`)
  await waitVideoPlaying(s.activeClip?.clipId).catch(() => {})
  await shot('shots/e2e-10-promotion-clip.png')
  await waitClipGone()
  await page.waitForTimeout(300)

  // ------------------------------------------------------------------ 5. check clip, checkmate clip -> skip / auto modal -> play again -> main menu
  await newGame()
  await page.waitForTimeout(1100)
  // 1.e4 e5 2.Bc4 Nc6 3.Qh5 g6 4.Qxe5+ (capture with check -> check deck on e8)
  for (const [from, to] of [
    ['e2', 'e4'],
    ['e7', 'e5'],
    ['f1', 'c4'],
    ['b8', 'c6'],
    ['d1', 'h5'],
    ['g7', 'g6'],
  ]) {
    await clickMove(from, to, { settle: 120 })
    await settleCamera()
  }
  await clickMove('h5', 'e5', { settle: 280 })
  s = await getState()
  check('a capture with check uses the check deck on the checked king square e8', s.activeClip?.deck === 'check' && s.activeClip?.square === 'e8' && s.inCheck === true && s.checkSquare === 'e8', JSON.stringify(s.activeClip))
  let checkVideoOk = true
  try {
    await waitVideoPlaying(s.activeClip?.clipId)
  } catch {
    checkVideoOk = false
  }
  v = await getVideo()
  check('check clip is playing with audio', checkVideoOk && !!v && !v.paused && v.muted === false, JSON.stringify(v))
  await shot('shots/e2e-11-check-clip.png')
  await waitClipGone()
  await page.waitForTimeout(300)

  // restart then fool's mate
  await newGame()
  await page.waitForTimeout(1100)
  for (const [from, to] of [
    ['f2', 'f3'],
    ['e7', 'e5'],
    ['g2', 'g4'],
  ]) {
    await clickMove(from, to, { settle: 120 })
    await settleCamera()
  }
  await clickSquare('d8')
  await waitFor(() => window.__memeChess.store.getState().selected === 'd8')
  await clickSquare('h4')
  await page.waitForTimeout(260)
  s = await getState()
  check("fool's mate triggers the checkmate deck on the mated king square e1", s.activeClip?.deck === 'checkmate' && s.activeClip?.square === 'e1' && !!s.activeClip?.clipId && s.activeClip?.terminal === true, JSON.stringify(s.activeClip))
  check('result is checkmate for black, modal waits for the clip, input is locked', s.result?.reason === 'checkmate' && s.result?.winner === 'b' && s.showResult === false && s.lock === true)
  let mateVideoOk = true
  try {
    await waitVideoPlaying(s.activeClip?.clipId)
  } catch {
    mateVideoOk = false
  }
  v = await getVideo()
  check('checkmate clip is playing with audio', mateVideoOk && !!v && !v.paused && v.muted === false && v.currentTime > 0.03 && v.src.includes(s.activeClip?.clipId), JSON.stringify(v))
  check('Skip clip button is shown while the terminal clip plays', await page.getByRole('button', { name: /Skip clip/i }).isVisible())
  await shot('shots/e2e-12-checkmate-clip.png')
  await page.getByRole('button', { name: /Skip clip/i }).click()
  await page.waitForTimeout(300)
  s = await getState()
  v = await getVideo()
  const endDialog = page.getByRole('dialog', { name: /Checkmate/i })
  check('Skip clip reveals the game-over modal and stops the clip', s.showResult === true && s.activeClip === null && (await endDialog.isVisible()), JSON.stringify(s.activeClip))
  check('skipping pauses the video', !!v && v.paused === true, JSON.stringify(v))
  const endText = await endDialog.innerText()
  check('game-over modal announces the winner', /Checkmate!/i.test(endText) && /Black wins\./i.test(endText), endText.replace(/\n/g, ' | '))
  await page.waitForTimeout(350) // let the pop-in animation finish before the screenshot
  await shot('shots/e2e-13-checkmate-modal.png')

  // play again resets everything
  await page.getByRole('button', { name: /Play again/i }).click()
  await page.waitForTimeout(900)
  s = await getState()
  check('Play again starts a fresh game (start position, white at bottom, no result)', s.result === null && s.showResult === false && s.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP') && s.bottomColor === 'w' && s.moveSeq === 0 && s.activeClip === null && s.lock === false, s.fen)
  check('game-over modal is gone after Play again', !(await page.getByRole('dialog').isVisible().catch(() => false)))

  // second fool's mate: modal must appear on its own after the terminal clip finishes
  for (const [from, to] of [
    ['f2', 'f3'],
    ['e7', 'e5'],
    ['g2', 'g4'],
  ]) {
    await clickMove(from, to, { settle: 120 })
    await settleCamera()
  }
  await clickSquare('d8')
  await waitFor(() => window.__memeChess.store.getState().selected === 'd8')
  await clickSquare('h4')
  await page.waitForTimeout(300)
  const before = await getState()
  check('second fool\'s mate: modal is not shown immediately', before.showResult === false && before.activeClip?.deck === 'checkmate')
  await waitFor(() => window.__memeChess.store.getState().showResult === true, null, 6500)
  s = await getState()
  check('modal appears automatically after the checkmate clip finishes', s.showResult === true && s.activeClip === null)
  const modal = page.getByRole('dialog', { name: /Checkmate/i })
  await modal.waitFor()
  await page.getByRole('button', { name: 'Main menu', exact: true }).click()
  await page.waitForTimeout(400)
  check('Main menu from the game-over modal returns to the menu', await page.getByRole('button', { name: /Start game/i }).isVisible())
  check('returning to the menu clears the game state', (await getState()).screen === 'menu' && (await getState()).activeClip === null)

  // ------------------------------------------------------------------ 6. vs Stockfish (play as White, Easy)
  await page.getByRole('button', { name: /vs Stockfish/i }).click()
  await page.getByRole('button', { name: /^Easy$/i }).click()
  await page.getByRole('button', { name: /^White$/i }).click()
  await page.screenshot({ path: 'shots/e2e-14-bot-menu.png' })
  await startPvp()
  await page.waitForTimeout(1200)
  s = await getState()
  check('PvB starts as white with the player at the bottom and no Flip button', s.mode === 'pvb' && s.playerColor === 'w' && s.bottomColor === 'w' && (await page.getByRole('button', { name: /Auto-flip/i }).count()) === 0)
  await clickMove('e2', 'e4', { settle: 120 })
  s = await getState()
  check('the players move is applied at once and it becomes the bots turn', s.turn === 'b' && s.lock === true && s.fen.startsWith('rnbqkbnr/pppppppp/8/8/4P3/'), s.fen)
  // The bot is asked after the piece animation + a short beat, so wait for the thinking indicator.
  let sawThinking = true
  try {
    await waitFor(() => window.__memeChess.store.getState().botThinking === true, null, 4000)
  } catch {
    sawThinking = false
  }
  check('after the piece settles, Stockfish shows the thinking state', sawThinking)
  await waitFor(() => {
    const st = window.__memeChess.store.getState()
    return st.moveSeq >= 2 && st.turn === 'w' && !st.botThinking && !st.lock
  }, null, 20000)
  s = await getState()
  check(
    'Stockfish answers with a legal black move (move 2, no error)',
    s.moveSeq === 2 && s.turn === 'w' && s.botError === null && s.lastMove && '78'.includes(s.lastMove.from[1]) && s.board.filter((p) => p.color === 'b').length === 16,
    `seq=${s.moveSeq} last=${JSON.stringify(s.lastMove)} err=${s.botError} fen=${s.fen}`,
  )
  const engineLoaded = await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('stockfish-19-lite-single')))
  check('Stockfish WASM files were actually loaded', engineLoaded)
  check('PvB keeps the player view (no auto-flip) after the bot reply', s.bottomColor === 'w')
  await page.waitForTimeout(900)
  if ((await getState()).activeClip) {
    check('bot capture/check reply (if any) plays a clip', true)
  } else {
    check('bot reply was a quiet move (no clip)', (await getState()).activeClip === null)
  }
  await shot('shots/e2e-15-bot-game.png')
  await waitClipGone(6000).catch(() => {})
  await page.waitForTimeout(500)

  // ------------------------------------------------------------------ 7. mobile layout + touch taps
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const m = await mobile.newPage()
  const mobileErrors = []
  m.on('pageerror', (e) => mobileErrors.push(e.message))
  await m.goto(BASE, { waitUntil: 'networkidle' })
  await m.waitForTimeout(500)
  await m.screenshot({ path: 'shots/e2e-20-mobile-menu.png' })
  const menuOverflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  check('mobile menu has no horizontal overflow', menuOverflow === false)
  await m.getByRole('button', { name: /Start game/i }).click()
  await m.waitForTimeout(1700)
  await m.screenshot({ path: 'shots/e2e-21-mobile-game.png' })
  const tapSquare = async (sq) => {
    const pos = await m.evaluate((x) => window.__memeChess.project(x), sq)
    await m.touchscreen.tap(pos.x, pos.y)
  }
  await tapSquare('e2')
  await m.waitForFunction(() => window.__memeChess.store.getState().selected === 'e2', null, { timeout: 3000 })
  await tapSquare('e4')
  await m.waitForFunction(() => window.__memeChess.store.getState().turn === 'b' && !window.__memeChess.store.getState().lock, null, { timeout: 3000 })
  const ms = await m.evaluate(() => {
    const s = window.__memeChess.store.getState()
    return { turn: s.turn, fen: s.fen, bottomColor: s.bottomColor, selected: s.selected }
  })
  check('touch tap-tap moves a pawn on mobile (e2->e4) and auto-flips', ms.turn === 'b' && ms.bottomColor === 'b' && ms.selected === null, JSON.stringify(ms))
  await m.waitForTimeout(1300)
  // mobile capture clip (tap d7-d5 then exd5)
  await tapSquare('d7')
  await m.waitForFunction(() => window.__memeChess.store.getState().selected === 'd7', null, { timeout: 3000 })
  await tapSquare('d5')
  await m.waitForFunction(() => window.__memeChess.store.getState().turn === 'w' && !window.__memeChess.store.getState().lock, null, { timeout: 3000 })
  await m.waitForTimeout(1400)
  await tapSquare('e4')
  await m.waitForFunction(() => window.__memeChess.store.getState().selected === 'e4', null, { timeout: 3000 })
  await tapSquare('d5')
  await m
    .waitForFunction(
      () => {
        const v = document.querySelector('video')
        return !!v && !v.paused && v.readyState >= 2 && v.currentTime > 0.03
      },
      null,
      { timeout: 3500 },
    )
    .catch(() => {})
  await m.waitForTimeout(200)
  const mClip = await m.evaluate(() => {
    const s = window.__memeChess.store.getState()
    const v = document.querySelector('video')
    return { clip: s.activeClip && { deck: s.activeClip.deck, sq: s.activeClip.square, failed: s.activeClip.failed }, video: v && { paused: v.paused, muted: v.muted, t: v.currentTime, ready: v.readyState }, bottom: s.bottomColor }
  })
  check('mobile capture plays a clip on d5', mClip.clip?.deck === 'capture' && mClip.clip?.sq === 'd5' && mClip.video && !mClip.video.paused && mClip.video.t > 0.03 && mClip.bottom === 'w', JSON.stringify(mClip))
  await m.screenshot({ path: 'shots/e2e-22-mobile-clip.png', timeout: 15000 }).catch(() => {})
  const hudOverflow = await m.evaluate(() => {
    const bar = document.querySelector('.hud-row')?.getBoundingClientRect()
    const status = document.querySelector('.status')?.getBoundingClientRect()
    const skip = document.querySelector('.btn-skip')?.getBoundingClientRect()
    const foot = document.querySelector('.hud-foot')?.getBoundingClientRect()
    const by = document.querySelector('.hud-foot .by-samar')?.getBoundingClientRect()
    const cards = [...document.querySelectorAll('.cap-card')].map((el) => el.getBoundingClientRect())
    const w = window.innerWidth
    const h = window.innerHeight
    const inside = (r) => !r || (r.left >= -1 && r.right <= w + 1)
    const insideY = (r) => !r || (r.top >= -1 && r.bottom <= h + 1)
    // board outer rectangle from the projected corner squares
    const p1 = window.__memeChess.project('a8')
    const p2 = window.__memeChess.project('h1')
    const pad = Math.abs(p2.x - p1.x) * 0.1025
    const board = { l: Math.min(p1.x, p2.x) - pad, r: Math.max(p1.x, p2.x) + pad, t: Math.min(p1.y, p2.y) - pad, b: Math.max(p1.y, p2.y) + pad }
    const hit = (r) => r.left < board.r && r.right > board.l && r.top < board.b && r.bottom > board.t
    return {
      bar: inside(bar),
      status: inside(status),
      skip: inside(skip),
      foot: inside(foot) && insideY(foot),
      by: inside(by) && insideY(by),
      cards: cards.length === 2 && cards.every((r) => inside(r) && insideY(r)),
      cardsOnBoard: cards.some(hit),
      statusOnBoard: !!status && hit(status),
      footOnBoard: !!foot && hit(foot),
      scrollW: document.documentElement.scrollWidth,
      w,
    }
  })
  check(
    'mobile HUD (footer, byline, White/Black cards) stays in viewport and clear of the board',
    hudOverflow.bar &&
      hudOverflow.status &&
      hudOverflow.skip &&
      hudOverflow.foot &&
      hudOverflow.by &&
      hudOverflow.cards &&
      !hudOverflow.cardsOnBoard &&
      !hudOverflow.statusOnBoard &&
      !hudOverflow.footOnBoard &&
      hudOverflow.scrollW <= hudOverflow.w + 1,
    JSON.stringify(hudOverflow),
  )
  check('mobile page produced no runtime errors', mobileErrors.length === 0, mobileErrors.join(' | '))
  await mobile.close()

  // ------------------------------------------------------------------ 8. runtime errors
  check('no uncaught page errors during the desktop run', pageErrors.length === 0, pageErrors.join(' | '))
  check('no unexpected console errors during the desktop run', consoleErrors.length === 0, consoleErrors.join(' | '))
} catch (err) {
  failed += 1
  console.error('SMOKE RUN ABORTED:', err && err.stack ? err.stack : err)
  try {
    await page.screenshot({ path: 'shots/e2e-abort.png' })
    console.error('state at abort:', JSON.stringify(await getState()))
  } catch {
    /* ignore */
  }
} finally {
  await browser.close().catch(() => {})
  if (server) server.kill()
}

const failedChecks = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failedChecks}/${results.length} checks passed, ${failedChecks} failed${failed > failedChecks ? ' (run aborted early)' : ''}`)
process.exit(failed > 0 ? 1 : 0)
