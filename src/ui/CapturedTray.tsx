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

/**
 * One side's captured-pieces card: the pieces this player has taken (queens first) and their
 * material balance. White's card holds the black pieces White captured (solid ink glyphs);
 * Black's card holds the white pieces Black captured (cream glyphs with an ink outline).
 */
function CapturedCard({ side, taken, balance }: { side: Color; taken: PieceSymbol[]; balance: number }) {
  const isWhite = side === 'w'
  const name = isWhite ? 'White' : 'Black'
  const scoreText = balance > 0 ? `+${balance}` : balance < 0 ? `−${-balance}` : 'Even'
  const scoreClass = balance > 0 ? (isWhite ? 'is-white' : 'is-black') : balance < 0 ? 'is-behind' : 'is-even'
  const spoken =
    balance > 0 ? `${name} is ahead by ${balance}` : balance < 0 ? `${name} is behind by ${-balance}` : 'material is even'

  return (
    <aside
      className={`cap-card cap-card--${isWhite ? 'white' : 'black'}`}
      aria-label={`${name}: captured ${describe(taken)}; ${spoken}`}
      data-side={side}
    >
      <div className="cap-card-head">
        <span className={`tray-side side-${side}`} aria-hidden="true">
          {isWhite ? 'W' : 'B'}
        </span>
        <span className="cap-card-name">{name}</span>
        <span className={`tray-score ${scoreClass}`} aria-live="polite" title={`Material: ${spoken}`}>
          {scoreText}
        </span>
      </div>
      <div className="tray-pieces" aria-hidden="true">
        {taken.length === 0 ? (
          <span className="tray-empty">—</span>
        ) : (
          taken.map((p, i) => (
            <span key={`${p}-${i}`} className={`cap-piece ${isWhite ? 'cap-dark' : 'cap-light'}`}>
              {GLYPH[p]}
              {TEXT}
            </span>
          ))
        )}
      </div>
    </aside>
  )
}

/**
 * Captured pieces + material score, split into a White card and a Black card so the pair
 * never covers the board: stacked in a left rail beside the board in landscape, and side by
 * side under the status chip in portrait / short windows.
 */
export function CapturedTray() {
  const captured = useGame((s) => s.captured)
  const whiteTook = byValue(captured.w)
  const blackTook = byValue(captured.b)
  const diff = material(whiteTook) - material(blackTook)

  return (
    <div className="cap-cards" role="group" aria-label="Captured pieces and material score">
      <CapturedCard side="w" taken={whiteTook} balance={diff} />
      <CapturedCard side="b" taken={blackTook} balance={-diff} />
    </div>
  )
}
