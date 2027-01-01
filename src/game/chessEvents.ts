import type { Chess, Move, PieceSymbol, Square } from 'chess.js'
import type { Color, Deck } from './types'

export interface MoveEvent {
  /** Null means "quiet move — no meme". */
  deck: Deck | null
  /** Square that should play the clip. */
  square: Square | null
  /** Secondary square that only gets a pop-art flash (rook in castling, captured pawn in en passant). */
  secondarySquare?: Square
}

/** Locate the king of the given colour on a chess.js instance. */
export function findKing(game: Chess, color: 'w' | 'b'): Square | null {
  for (const row of game.board()) {
    for (const piece of row) {
      if (piece && piece.type === 'k' && piece.color === color) return piece.square
    }
  }
  return null
}

/**
 * Pieces each side has captured so far, read from the move history.
 * `w` holds the black pieces White took; `b` holds the white pieces Black took.
 * Derived from history so en passant and promotion captures are counted exactly.
 */
export function tallyCaptures(game: Chess): Record<Color, PieceSymbol[]> {
  const out: Record<Color, PieceSymbol[]> = { w: [], b: [] }
  for (const m of game.history({ verbose: true })) {
    if (m.captured) out[m.color].push(m.captured as PieceSymbol)
  }
  return out
}

/**
 * Classify a move that has already been applied to `game`.
 *
 * Priority (highest first): checkmate / draw > check > promotion > en passant > castle > capture.
 * Quiet moves return { deck: null }.
 */
export function classifyMove(move: Move, game: Chess): MoveEvent {
  // chess.js exposes check / draw helpers on the game (after the move), not on Move.
  if (game.isCheckmate()) {
    return { deck: 'checkmate', square: findKing(game, game.turn()) ?? move.to }
  }
  if (game.isStalemate() || game.isThreefoldRepetition() || game.isInsufficientMaterial() || game.isDraw()) {
    return { deck: 'result', square: move.to }
  }
  if (game.inCheck()) {
    return { deck: 'check', square: findKing(game, game.turn()) ?? move.to }
  }
  if (move.isPromotion()) {
    return { deck: 'promotion', square: move.to }
  }
  if (move.isEnPassant()) {
    // The captured pawn sits on the destination file but the origin rank.
    const capturedSquare = `${move.to[0]}${move.from[1]}` as Square
    return { deck: 'enPassant', square: move.to, secondarySquare: capturedSquare }
  }
  if (move.isKingsideCastle()) {
    return { deck: 'castle', square: move.to, secondarySquare: `f${move.from[1]}` as Square }
  }
  if (move.isQueensideCastle()) {
    return { deck: 'castle', square: move.to, secondarySquare: `d${move.from[1]}` as Square }
  }
  if (move.isCapture()) {
    return { deck: 'capture', square: move.to }
  }
  return { deck: null, square: null }
}
