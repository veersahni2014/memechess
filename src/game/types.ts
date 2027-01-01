import type { Color, PieceSymbol, Square } from 'chess.js'

export type { Color, PieceSymbol, Square }

export type Screen = 'menu' | 'game'
export type GameMode = 'pvp' | 'pvb'
export type Difficulty = 'easy' | 'normal' | 'hard'

/** A meme deck is tied to what happened, not to how loud it was. */
export type Deck =
  | 'capture'
  | 'check'
  | 'castle'
  | 'enPassant'
  | 'promotion'
  | 'checkmate'
  | 'result'

export type ResultReason = 'checkmate' | 'stalemate' | 'threefold' | 'insufficient' | 'fifty'

export interface Settings {
  muted: boolean
  autoFlip: boolean
}

export interface BoardPiece {
  square: Square
  type: PieceSymbol
  color: Color
}

export interface LegalTarget {
  square: Square
  capture: boolean
}

export interface GameResult {
  winner: Color | null
  reason: ResultReason
}

/** Everything the 3D layer needs to animate the move that just happened. */
export interface MoveAnim {
  id: number
  piece: PieceSymbol
  color: Color
  from: Square
  to: Square
  captured?: { type: PieceSymbol; color: Color; square: Square }
  rook?: { from: Square; to: Square }
  durationMs: number
  startedAt: number
}

export interface MemeClip {
  id: string
  title?: string
  mp4?: string
  webm?: string
  /** Real length of the clip in milliseconds. */
  durationMs: number
  volume?: number
  caption?: string
  license?: string
  author?: string
  source?: string
  notes?: string
}

export interface MemeManifest {
  version: number
  generatedAt?: string
  notes?: string
  decks: Partial<Record<Deck, MemeClip[]>>
  /** Optional per-square clip ids, e.g. { e4: { capture: ["cap-03"] } } */
  squareOverrides?: Record<string, Partial<Record<Deck, string[]>>>
}

/** The single clip / caption card that is currently playing on the board. */
export interface ActiveClip {
  seq: number
  deck: Deck
  square: Square
  clip: MemeClip | null
  caption: string
  startedAt: number
  durationMs: number
  terminal: boolean
  /** True when every source failed to load and the caption card is showing. */
  failed: boolean
}

export interface Flash {
  id: number
  square: Square
  color: string
  startedAt: number
  durationMs: number
}

export type SfxName =
  | 'select'
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'checkmate'
  | 'promotion'
  | 'draw'
  | 'illegal'
  | 'ui'
