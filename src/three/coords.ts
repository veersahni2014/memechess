import type { Square } from '../game/types'

export const FILES = 'abcdefgh'

/** World position of a square's centre on the board plane (y is added by callers). */
export function squareToPosition(square: Square): { x: number; z: number } {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1])
  return { x: file - 3.5, z: 3.5 - (rank - 1) }
}

/** Convert a point on the board plane into a square, or null when outside the 8x8 grid. */
export function pointToSquare(x: number, z: number): Square | null {
  if (x < -4 || x > 4 || z < -4 || z > 4) return null
  const col = Math.min(7, Math.max(0, Math.floor(x + 4)))
  const row = Math.min(7, Math.max(0, Math.floor(z + 4)))
  const rank = 8 - row
  return `${FILES[col]}${rank}` as Square
}

/** Top surface of the wooden tiles. Pieces stand on y = 0. */
export const TILE_TOP = 0
