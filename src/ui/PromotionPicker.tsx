import { useEffect } from 'react'
import { useGame, type PromotionPiece } from '../game/store'
import * as sfx from '../audio/sfx'

const OPTIONS: { type: PromotionPiece; white: string; black: string; name: string }[] = [
  { type: 'q', white: '♕', black: '♛', name: 'Queen' },
  { type: 'r', white: '♖', black: '♜', name: 'Rook' },
  { type: 'b', white: '♗', black: '♝', name: 'Bishop' },
  { type: 'n', white: '♘', black: '♞', name: 'Knight' },
]

export function PromotionPicker() {
  const pending = useGame((s) => s.pendingPromotion)
  const turn = useGame((s) => s.turn)
  const choosePromotion = useGame((s) => s.choosePromotion)
  const cancelPromotion = useGame((s) => s.cancelPromotion)

  useEffect(() => {
    if (!pending) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelPromotion()
      const key = e.key.toLowerCase()
      if (key === 'q' || key === 'r' || key === 'b' || key === 'n') {
        choosePromotion(key)
        sfx.playSfx('select')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pending, cancelPromotion, choosePromotion])

  if (!pending) return null

  return (
    <div className="modal-backdrop">
      <div className="modal-card promo-card" role="dialog" aria-modal="true" aria-labelledby="promo-title">
        <h2 id="promo-title" className="promo-title">
          Promote your pawn
        </h2>
        <p className="promo-sub">Pick what it becomes. The clip plays right after you choose.</p>
        <div className="promo-grid">
          {OPTIONS.map((o) => (
            <button
              key={o.type}
              type="button"
              className={`promo-btn ${turn === 'w' ? 'white' : 'black'}`}
              onClick={() => {
                sfx.playSfx('select')
                choosePromotion(o.type)
              }}
              aria-label={`Promote to ${o.name}`}
            >
              <span className="promo-glyph" aria-hidden="true">
                {turn === 'w' ? o.white : o.black}
              </span>
              <span className="promo-name">{o.name}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn-secondary promo-cancel"
          onClick={() => {
            sfx.playSfx('ui')
            cancelPromotion()
          }}
        >
          Cancel move
        </button>
      </div>
    </div>
  )
}
