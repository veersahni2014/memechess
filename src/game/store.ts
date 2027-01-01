import { create } from 'zustand'
import { Chess, type Move } from 'chess.js'
import { classifyMove, findKing, tallyCaptures } from './chessEvents'
import { botEngine, type EngineMove } from './engine'
import type {
  ActiveClip,
  BoardPiece,
  Color,
  Deck,
  Difficulty,
  Flash,
  GameMode,
  GameResult,
  LegalTarget,
  MemeManifest,
  MoveAnim,
  PieceSymbol,
  Screen,
  Settings,
  SfxName,
  Square,
} from './types'
import { DECK_COLORS, pickClipFor } from '../memes/manifest'
import { getVideo } from '../memes/videoPool'
import * as sfx from '../audio/sfx'

export const MOVE_ANIM_MS = 300
const CLIP_MIN_MS = 800
const CAPTION_CARD_MS = 1700
const SETTINGS_KEY = 'memechess.settings.v2'

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

interface StartOptions {
  mode: GameMode
  playerColor: Color
  difficulty: Difficulty
}

export interface GameStore {
  screen: Screen
  mode: GameMode
  playerColor: Color
  difficulty: Difficulty
  settings: Settings
  manifest: MemeManifest | null

  // Position (snapshot of the module-level Chess instance)
  board: BoardPiece[]
  fen: string
  turn: Color
  inCheck: boolean
  checkSquare: Square | null
  /** Captured pieces per side: `w` = black pieces White has taken, `b` = white pieces Black has taken. */
  captured: Record<Color, PieceSymbol[]>

  // Interaction
  selected: Square | null
  legalTargets: LegalTarget[]
  lastMove: { from: Square; to: Square } | null
  pendingPromotion: { from: Square; to: Square } | null

  // Animation / flow
  anim: MoveAnim | null
  lock: boolean
  botThinking: boolean
  botError: string | null
  result: GameResult | null
  showResult: boolean
  bottomColor: Color
  /** Auto-flip requested while a clip is playing: applied as soon as the square goes quiet again. */
  pendingBottom: Color | null
  gameId: number
  moveSeq: number

  // Memes
  activeClip: ActiveClip | null
  lastClipByDeck: Partial<Record<Deck, string>>
  flashes: Flash[]
  soundBlocked: boolean

  // Actions
  setManifest(m: MemeManifest | null): void
  startGame(opts: StartOptions): void
  restart(): void
  backToMenu(): void
  onSquareClick(sq: Square): void
  choosePromotion(piece: PromotionPiece): void
  cancelPromotion(): void
  settleAnim(id: number): void
  revealResult(): void
  requestBotMove(): void
  retryBot(): void
  toggleMuted(): void
  toggleAutoFlip(): void
  setSoundBlocked(v: boolean): void
  stopClip(seq: number): void
  clipFailed(seq: number): void
  removeFlash(id: number): void
}

// ---------------------------------------------------------------------------
// Module-level game state (not reactive)
// ---------------------------------------------------------------------------

let chess = new Chess()
let gameIdSeq = 0
let clipSeq = 0
let flashSeq = 0
let botToken = 0

type TimerKey = 'settle' | 'reveal' | 'botDelay' | 'clip'
const timers: Record<TimerKey, ReturnType<typeof setTimeout> | null> = {
  settle: null,
  reveal: null,
  botDelay: null,
  clip: null,
}

function clearTimer(key: TimerKey): void {
  const t = timers[key]
  if (t !== null) {
    clearTimeout(t)
    timers[key] = null
  }
}

function clearAllTimers(): void {
  ;(Object.keys(timers) as TimerKey[]).forEach(clearTimer)
}

function loadSettings(): Settings {
  const fallback: Settings = { muted: false, autoFlip: true }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<Settings>
    return { muted: parsed.muted === true, autoFlip: parsed.autoFlip !== false }
  } catch {
    return fallback
  }
}

function persistSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    /* storage can be unavailable in private mode */
  }
}

function boardFromChess(c: Chess): BoardPiece[] {
  const out: BoardPiece[] = []
  for (const row of c.board()) {
    for (const p of row) {
      if (p) out.push({ square: p.square, type: p.type, color: p.color })
    }
  }
  return out
}

function legalTargetsFor(square: Square): LegalTarget[] {
  const seen = new Map<Square, boolean>()
  for (const m of chess.moves({ square, verbose: true })) {
    // A promotion produces four moves to the same square; keep one target.
    seen.set(m.to, (seen.get(m.to) ?? false) || !!m.captured)
  }
  return [...seen.entries()].map(([sq, capture]) => ({ square: sq, capture }))
}

function pauseVideo(): void {
  try {
    getVideo().pause()
  } catch {
    /* ignore */
  }
}

function stopActiveClipState(): void {
  clearTimer('clip')
  pauseVideo()
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useGame = create<GameStore>((set, get) => ({
  screen: 'menu',
  mode: 'pvp',
  playerColor: 'w',
  difficulty: 'normal',
  settings: loadSettings(),
  manifest: null,

  board: boardFromChess(chess),
  fen: chess.fen(),
  turn: 'w',
  inCheck: false,
  checkSquare: null,
  captured: { w: [], b: [] },

  selected: null,
  legalTargets: [],
  lastMove: null,
  pendingPromotion: null,

  anim: null,
  lock: false,
  botThinking: false,
  botError: null,
  result: null,
  showResult: false,
  bottomColor: 'w',
  pendingBottom: null,
  gameId: 0,
  moveSeq: 0,

  activeClip: null,
  lastClipByDeck: {},
  flashes: [],
  soundBlocked: false,

  setManifest: (m) => set({ manifest: m }),

  startGame: (opts) => {
    clearAllTimers()
    botToken += 1
    botEngine.cancel()
    stopActiveClipState()
    chess = new Chess()
    const gid = ++gameIdSeq
    set({
      screen: 'game',
      mode: opts.mode,
      playerColor: opts.playerColor,
      difficulty: opts.difficulty,
      board: boardFromChess(chess),
      fen: chess.fen(),
      turn: 'w',
      inCheck: false,
      checkSquare: null,
      captured: { w: [], b: [] },
      selected: null,
      legalTargets: [],
      lastMove: null,
      pendingPromotion: null,
      anim: null,
      lock: false,
      botThinking: false,
      botError: null,
      result: null,
      showResult: false,
      bottomColor: opts.mode === 'pvb' ? opts.playerColor : 'w',
      pendingBottom: null,
      gameId: gid,
      moveSeq: 0,
      activeClip: null,
      lastClipByDeck: {},
      flashes: [],
      soundBlocked: false,
    })
    // If the player has chosen Black against the bot, White (Stockfish) opens.
    if (opts.mode === 'pvb' && opts.playerColor === 'b') {
      timers.botDelay = setTimeout(() => {
        const s = get()
        if (s.gameId === gid && s.screen === 'game') s.requestBotMove()
      }, 700)
    }
  },

  restart: () => {
    const s = get()
    s.startGame({ mode: s.mode, playerColor: s.playerColor, difficulty: s.difficulty })
  },

  backToMenu: () => {
    clearAllTimers()
    botToken += 1
    botEngine.cancel()
    stopActiveClipState()
    set({
      screen: 'menu',
      activeClip: null,
      flashes: [],
      anim: null,
      lock: false,
      pendingPromotion: null,
      botThinking: false,
      botError: null,
      selected: null,
      legalTargets: [],
      showResult: false,
      pendingBottom: null,
      result: null,
      captured: { w: [], b: [] },
    })
  },

  onSquareClick: (sq) => {
    const s = get()
    if (s.screen !== 'game' || s.lock || s.result || s.pendingPromotion) return
    if (s.mode === 'pvb' && (s.turn !== s.playerColor || s.botThinking)) return
    const piece = chess.get(sq)

    if (s.selected) {
      if (sq === s.selected) {
        set({ selected: null, legalTargets: [] })
        return
      }
      if (s.legalTargets.some((t) => t.square === sq)) {
        const from = s.selected
        const moving = chess.get(from)
        const isPromotion = moving?.type === 'p' && (sq[1] === '8' || sq[1] === '1')
        if (isPromotion) {
          set({ pendingPromotion: { from, to: sq } })
          sfx.playSfx('select')
          return
        }
        applyMove(from, sq)
        return
      }
      if (piece && piece.color === s.turn) {
        set({ selected: sq, legalTargets: legalTargetsFor(sq) })
        sfx.playSfx('select')
        return
      }
      set({ selected: null, legalTargets: [] })
      return
    }

    if (piece && piece.color === s.turn) {
      set({ selected: sq, legalTargets: legalTargetsFor(sq) })
      sfx.playSfx('select')
    }
  },

  choosePromotion: (piece) => {
    const p = get().pendingPromotion
    if (!p) return
    set({ pendingPromotion: null })
    applyMove(p.from, p.to, piece)
  },

  cancelPromotion: () => set({ pendingPromotion: null }),

  settleAnim: (id) => {
    const s = get()
    if (!s.anim || s.anim.id !== id) return
    set({ anim: null, lock: !!s.result })
    if (s.result) {
      // If a terminal clip is on the square, stopClip() schedules the modal when it finishes.
      // With no clip (or after the caption card has gone) reveal straight away.
      if (!s.activeClip) scheduleReveal(260, s.gameId)
      return
    }
    if (s.mode === 'pvb' && s.turn !== s.playerColor) {
      const gid = s.gameId
      clearTimer('botDelay')
      timers.botDelay = setTimeout(() => {
        const cur = get()
        if (cur.gameId === gid && cur.screen === 'game' && !cur.result) cur.requestBotMove()
      }, 380)
    }
  },

  revealResult: () => {
    const s = get()
    if (!s.result) return
    clearTimer('reveal')
    stopActiveClipState()
    set({ showResult: true, activeClip: null, flashes: [], pendingBottom: null })
  },

  requestBotMove: () => {
    const s = get()
    if (s.mode !== 'pvb' || s.screen !== 'game' || s.result || s.lock || s.turn === s.playerColor) return
    if (s.botThinking) return
    const gid = s.gameId
    const token = ++botToken
    set({ botThinking: true, botError: null })
    botEngine
      .findMove(chess.fen(), s.difficulty, token)
      .then((move: EngineMove | null) => {
        const cur = get()
        if (cur.gameId !== gid || token !== botToken) return
        if (!move) {
          set({ botThinking: false })
          return
        }
        if (cur.result || cur.lock) {
          set({ botThinking: false })
          return
        }
        const legal = chess
          .moves({ verbose: true })
          .some((m) => m.from === move.from && m.to === move.to && (m.promotion ?? '') === (move.promotion ?? ''))
        if (!legal) {
          set({ botThinking: false, botError: 'Stockfish suggested a move the board did not accept. Tap retry.' })
          return
        }
        set({ botThinking: false })
        applyMove(move.from as Square, move.to as Square, move.promotion)
      })
      .catch((err: unknown) => {
        const cur = get()
        if (cur.gameId !== gid || token !== botToken) return
        set({
          botThinking: false,
          botError: err instanceof Error ? err.message : 'Stockfish could not be reached. Tap retry.',
        })
      })
  },

  retryBot: () => {
    const s = get()
    if (s.mode !== 'pvb' || s.result || s.lock) return
    set({ botError: null, botThinking: false })
    if (s.turn !== s.playerColor) s.requestBotMove()
  },

  toggleMuted: () => {
    const s = get()
    const next: Settings = { ...s.settings, muted: !s.settings.muted }
    persistSettings(next)
    sfx.setSfxMuted(next.muted)
    set({ settings: next })
    const active = s.activeClip
    if (active && active.clip && !active.failed) {
      const v = getVideo()
      if (next.muted) {
        v.muted = true
      } else {
        // If the browser still refuses unmuted playback, the clip stays muted until the next tap.
        v.muted = false
        void v.play().catch(() => {})
      }
    }
    if (!next.muted) sfx.playSfx('ui')
  },

  toggleAutoFlip: () => {
    const s = get()
    const next: Settings = { ...s.settings, autoFlip: !s.settings.autoFlip }
    persistSettings(next)
    set({ settings: next })
    if (next.autoFlip && s.screen === 'game' && s.mode === 'pvp' && !s.result) {
      // If a clip is on screen, let it finish before swinging the camera.
      if (s.activeClip) set({ pendingBottom: s.turn })
      else set({ bottomColor: s.turn })
    }
    sfx.playSfx('ui')
  },

  setSoundBlocked: (v) => {
    if (get().soundBlocked !== v) set({ soundBlocked: v })
  },

  stopClip: (seq) => {
    const s = get()
    const a = s.activeClip
    if (!a || a.seq !== seq) return
    clearTimer('clip')
    pauseVideo()
    // Auto-flip waits for the square to go quiet so the clip plays on a steady camera.
    const flipTo = s.pendingBottom
    const canFlip = flipTo !== null && s.mode === 'pvp' && s.settings.autoFlip && !s.result
    const revealAfter = !!s.result && !s.showResult
    set({ activeClip: null, pendingBottom: null, ...(canFlip ? { bottomColor: flipTo } : {}) })
    if (revealAfter) scheduleReveal(260, s.gameId)
  },

  clipFailed: (seq) => {
    const a = get().activeClip
    if (!a || a.seq !== seq || a.failed) return
    pauseVideo()
    set({ activeClip: { ...a, failed: true } })
    // Show the pop-art caption card for a moment instead of the broken video.
    clearTimer('clip')
    timers.clip = setTimeout(() => useGame.getState().stopClip(seq), 1500)
  },

  removeFlash: (id) => {
    const s = get()
    if (!s.flashes.some((f) => f.id === id)) return
    set({ flashes: s.flashes.filter((f) => f.id !== id) })
  },
}))

// ---------------------------------------------------------------------------
// Flow helpers
// ---------------------------------------------------------------------------

function scheduleReveal(waitMs: number, gid: number): void {
  clearTimer('reveal')
  timers.reveal = setTimeout(() => {
    const s = useGame.getState()
    if (s.gameId !== gid || !s.result) return
    s.revealResult()
  }, Math.max(0, waitMs))
}

function addFlash(square: Square, color: string, durationMs = 650): void {
  const id = ++flashSeq
  const flash: Flash = { id, square, color, startedAt: performance.now(), durationMs }
  useGame.setState({ flashes: [...useGame.getState().flashes, flash] })
  // Safety net in case the 3D layer is not mounted / frames are throttled.
  setTimeout(() => useGame.getState().removeFlash(id), durationMs + 600)
}

/** Choose and start a clip (or caption card) on a square. Returns its duration. */
function playMeme(deck: Deck, square: Square, terminal: boolean): { durationMs: number } {
  const s = useGame.getState()
  const pick = pickClipFor(s.manifest, deck, square, s.lastClipByDeck[deck])
  clearTimer('clip')
  pauseVideo()
  const seq = ++clipSeq
  const durationMs = pick.clip ? Math.max(CLIP_MIN_MS, pick.clip.durationMs) : CAPTION_CARD_MS
  const active: ActiveClip = {
    seq,
    deck,
    square,
    clip: pick.clip,
    caption: pick.caption,
    startedAt: performance.now(),
    durationMs,
    terminal,
    failed: false,
  }
  useGame.setState({
    activeClip: active,
    lastClipByDeck: pick.clip ? { ...s.lastClipByDeck, [deck]: pick.clip.id } : s.lastClipByDeck,
  })
  // Real clips normally clear themselves on the video's "ended" event; the timer is a generous
  // safety net (source loading and decoding can delay the start by a few hundred milliseconds).
  // Caption cards have no media, so they clear on their own shorter timer.
  timers.clip = setTimeout(
    () => useGame.getState().stopClip(seq),
    pick.clip ? durationMs + 1500 : CAPTION_CARD_MS + 300,
  )
  return { durationMs }
}

function sfxForEvent(event: ReturnType<typeof classifyMove>, result: GameResult | null): SfxName {
  if (result) return result.reason === 'checkmate' ? 'checkmate' : 'draw'
  switch (event.deck) {
    case 'check':
      return 'check'
    case 'castle':
      return 'castle'
    case 'promotion':
      return 'promotion'
    case 'capture':
    case 'enPassant':
      return 'capture'
    default:
      return 'move'
  }
}

/**
 * Apply a legal move to the chess.js instance, update the snapshot and kick off
 * the 3D animation, sound and meme reaction.
 */
function applyMove(from: Square, to: Square, promotion?: PromotionPiece): void {
  const state = useGame.getState()
  if (state.lock || state.result || state.screen !== 'game') return

  const before = new Map<Square, BoardPiece>(state.board.map((p) => [p.square, p]))
  const moving = before.get(from)
  if (!moving) return

  let move: Move
  try {
    move = chess.move({ from, to, promotion })
  } catch {
    sfx.playSfx('illegal')
    return
  }
  if (!move) return

  const now = performance.now()
  const seq = state.moveSeq + 1

  // --- Pieces to animate -----------------------------------------------------
  const capturedSquare: Square = move.isEnPassant() ? ((`${to[0]}${from[1]}`) as Square) : to
  const capturedBefore = move.isCapture() ? before.get(capturedSquare) : undefined
  const captured: MoveAnim['captured'] = move.isCapture()
    ? capturedBefore
      ? { type: capturedBefore.type, color: capturedBefore.color, square: capturedSquare }
      : move.captured
        ? { type: move.captured as PieceSymbol, color: moving.color === 'w' ? 'b' : 'w', square: capturedSquare }
        : undefined
    : undefined

  let rook: MoveAnim['rook']
  if (move.isKingsideCastle()) {
    rook = { from: `h${from[1]}` as Square, to: `f${from[1]}` as Square }
  } else if (move.isQueensideCastle()) {
    rook = { from: `a${from[1]}` as Square, to: `d${from[1]}` as Square }
  }

  const anim: MoveAnim = {
    id: seq,
    piece: moving.type,
    color: moving.color,
    from,
    to,
    captured,
    rook,
    durationMs: MOVE_ANIM_MS,
    startedAt: now,
  }

  // --- Rules outcome & meme event -------------------------------------------
  const event = classifyMove(move, chess)
  const inCheck = chess.inCheck()
  const checkSquare = inCheck ? findKing(chess, chess.turn()) : null

  let result: GameResult | null = null
  if (chess.isCheckmate()) result = { winner: move.color, reason: 'checkmate' }
  else if (chess.isStalemate()) result = { winner: null, reason: 'stalemate' }
  else if (chess.isThreefoldRepetition()) result = { winner: null, reason: 'threefold' }
  else if (chess.isInsufficientMaterial()) result = { winner: null, reason: 'insufficient' }
  else if (chess.isDraw()) result = { winner: null, reason: 'fifty' }

  const nextTurn = chess.turn()
  const clipWillPlay = !!(event.deck && event.square)
  // Camera: PvB stays on the player's side. PvP auto-flip swings to the side about to move,
  // but waits for any playing/starting clip so the meme stays upright in a steady frame.
  let bottomColor: Color = state.bottomColor
  let pendingBottom: Color | null = null
  if (state.mode === 'pvb') {
    bottomColor = state.playerColor
  } else if (state.settings.autoFlip && nextTurn !== state.bottomColor) {
    if (clipWillPlay || state.activeClip) pendingBottom = nextTurn
    else bottomColor = nextTurn
  }

  useGame.setState({
    board: boardFromChess(chess),
    fen: chess.fen(),
    turn: nextTurn,
    inCheck,
    checkSquare,
    captured: tallyCaptures(chess),
    selected: null,
    legalTargets: [],
    lastMove: { from, to },
    anim,
    lock: true,
    pendingPromotion: null,
    moveSeq: seq,
    result,
    showResult: false,
    bottomColor,
    pendingBottom,
    botThinking: false,
    botError: null,
  })

  // --- Meme on the square -----------------------------------------------------
  if (event.deck && event.square) {
    playMeme(event.deck, event.square, !!result)
    addFlash(event.square, DECK_COLORS[event.deck], 650)
  }
  if (event.secondarySquare) {
    addFlash(event.secondarySquare, '#ffd23f', 700)
  }

  sfx.playSfx(sfxForEvent(event, result))

  // --- Unlock input after the piece animation --------------------------------
  clearTimer('settle')
  timers.settle = setTimeout(() => useGame.getState().settleAnim(seq), MOVE_ANIM_MS + 30)
}

/** Test-only hooks to drive positions quickly. */
export const __test = {
  getChess: () => chess,
  setChess: (c: Chess) => {
    chess = c
  },
  clearAllTimers,
}
