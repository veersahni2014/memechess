import { useGame } from '../game/store'
import type { Color, PieceSymbol } from '../game/types'

/** Standard piece values for the material score. */
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/** Solid glyphs; rendered in ink (black pieces) or cream with an ink outline (white pieces). */
const GLYPH: Record<PieceSymbol, string> = { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟', k: '♚' }
const NAMES: Record<PieceSymbol, [string, string]> = {
  q: ['queen', 'queens'],
  r: ['rook', 'rooks'],
  b: ['bishop', 'bishops'],
  n: ['knight', 'knights'],
  p: ['pawn', 'pawns'],
  k: ['king', 'kings'],
}
const ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p']
/** U+FE0E forces text presentation so the glyphs never turn into colour emoji. */
const TEXT = '\uFE0E'

const byValue = (list: PieceSymbol[]): PieceSymbol[] => ORDER.flatMap((t) => list.filter((p) => p === t))
const material = (list: PieceSymbol[]): number => list.reduce((sum, p) => sum + (VALUE[p] ?? 0), 0)

function describe(list: PieceSymbol[]): string {
  if (list.length === 0) return 'nothing yet'
  return ORDER.filter((t) => list.includes(t))
    .map((t) => {
      const n = list.filter((p) => p === t).length
      return `${n} ${NAMES[t][n === 1 ? 0 : 1]}`
    })
    .join(', ')
}

function CapturedRow({ side, taken, label }: { side: Color; taken: PieceSymbol[]; label: string }) {
  // side = the player who did the capturing; the glyphs show the colour of the pieces they took.
  return (
    <div className="tray-row" data-side={side} aria-label={`${label}: ${describe(taken)}`}>
      <span className={`tray-side side-${side}`} aria-hidden="true">
        {side === 'w' ? 'W' : 'B'}
      </span>
      <span className="tray-pieces" aria-hidden="true">
        {taken.length === 0 ? (
          <span className="tray-empty">—</span>
        ) : (
          taken.map((p, i) => (
            <span key={`${p}-${i}`} className={`cap-piece ${side === 'w' ? 'cap-dark' : 'cap-light'}`}>
              {GLYPH[p]}
              {TEXT}
            </span>
          ))
        )}
      </span>
    </div>
  )
}

/**
 * Captured-pieces tray with the material score.
 * White's row shows the black pieces White has taken (and vice versa); the header chip
 * shows who is ahead on material and by how much.
 */
export function CapturedTray() {
  const captured = useGame((s) => s.captured)
  const whiteTook = byValue(captured.w)
  const blackTook = byValue(captured.b)
  const diff = material(whiteTook) - material(blackTook)
  const scoreClass = diff > 0 ? 'is-white' : diff < 0 ? 'is-black' : 'is-even'
  const scoreText = diff === 0 ? 'Even' : `${diff > 0 ? 'White' : 'Black'} +${Math.abs(diff)}`

  return (
    <aside className="tray" aria-label="Captured pieces and material score">
      <div className="tray-head">
        <span className="tray-title">Captured</span>
        <span className={`tray-score ${scoreClass}`} aria-live="polite" title="Material advantage">
          {scoreText}
        </span>
      </div>
      <CapturedRow side="w" taken={whiteTook} label="White captured" />
      <CapturedRow side="b" taken={blackTook} label="Black captured" />
    </aside>
  )
}
