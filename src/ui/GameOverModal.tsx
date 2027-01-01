import { useGame } from '../game/store'
import { DIFFICULTY } from '../game/engine'
import * as sfx from '../audio/sfx'

function resultCopy(
  reason: 'checkmate' | 'stalemate' | 'threefold' | 'insufficient' | 'fifty',
  winner: 'w' | 'b' | null,
  mode: 'pvp' | 'pvb',
  playerColor: 'w' | 'b',
  difficulty: 'easy' | 'normal' | 'hard',
): { title: string; line: string; badge: string } {
  if (reason === 'checkmate' && winner) {
    const badge = winner === 'w' ? '1 – 0' : '0 – 1'
    if (mode === 'pvb') {
      const won = winner === playerColor
      const level = DIFFICULTY[difficulty].label
      return won
        ? { title: 'You win!', line: `Checkmate. Stockfish (${level}) has no answer.`, badge }
        : { title: 'Checkmate!', line: `Stockfish (${level}) takes this one. Run it back?`, badge }
    }
    return { title: 'Checkmate!', line: `${winner === 'w' ? 'White' : 'Black'} wins.`, badge }
  }
  switch (reason) {
    case 'stalemate':
      return { title: 'Stalemate!', line: 'Draw — no legal moves, but the king is not in check.', badge: '½ – ½' }
    case 'threefold':
      return { title: 'Draw!', line: 'Threefold repetition.', badge: '½ – ½' }
    case 'insufficient':
      return { title: 'Draw!', line: 'Insufficient material to force a mate.', badge: '½ – ½' }
    default:
      return { title: 'Draw!', line: 'Fifty-move rule.', badge: '½ – ½' }
  }
}

export function GameOverModal() {
  const result = useGame((s) => s.result)
  const showResult = useGame((s) => s.showResult)
  const mode = useGame((s) => s.mode)
  const playerColor = useGame((s) => s.playerColor)
  const difficulty = useGame((s) => s.difficulty)
  const restart = useGame((s) => s.restart)
  const backToMenu = useGame((s) => s.backToMenu)

  if (!result || !showResult) return null

  const copy = resultCopy(result.reason, result.winner, mode, playerColor, difficulty)
  const modeLabel = mode === 'pvp' ? 'Pass & Play' : `Vs Stockfish · ${DIFFICULTY[difficulty].label}`

  return (
    <div className="modal-backdrop">
      <div className="modal-card result-card" role="dialog" aria-modal="true" aria-labelledby="result-title">
        <div className="result-burst" aria-hidden="true">
          {copy.badge}
        </div>
        <div className="result-kicker">{modeLabel}</div>
        <h2 id="result-title" className="result-title">
          {copy.title}
        </h2>
        <p className="result-line">{copy.line}</p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn-primary"
            autoFocus
            onClick={() => {
              sfx.playSfx('ui')
              restart()
            }}
          >
            Play again
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              sfx.playSfx('ui')
              backToMenu()
            }}
          >
            Main menu
          </button>
        </div>
      </div>
    </div>
  )
}
