import { useGame } from '../game/store'
import { DIFFICULTY } from '../game/engine'
import type { Color } from '../game/types'
import { unlockAudio } from '../audio/unlock'
import * as sfx from '../audio/sfx'
import { BySamar } from './BySamar'
import { CapturedTray } from './CapturedTray'
import { GameOverModal } from './GameOverModal'
import { PromotionPicker } from './PromotionPicker'

const sideName = (c: Color) => (c === 'w' ? 'White' : 'Black')

export function GameShell() {
  const screen = useGame((s) => s.screen)
  const mode = useGame((s) => s.mode)
  const playerColor = useGame((s) => s.playerColor)
  const difficulty = useGame((s) => s.difficulty)
  const turn = useGame((s) => s.turn)
  const inCheck = useGame((s) => s.inCheck)
  const result = useGame((s) => s.result)
  const showResult = useGame((s) => s.showResult)
  const botThinking = useGame((s) => s.botThinking)
  const botError = useGame((s) => s.botError)
  const activeClip = useGame((s) => s.activeClip)
  const muted = useGame((s) => s.settings.muted)
  const autoFlip = useGame((s) => s.settings.autoFlip)
  const soundBlocked = useGame((s) => s.soundBlocked)

  const backToMenu = useGame((s) => s.backToMenu)
  const restart = useGame((s) => s.restart)
  const toggleMuted = useGame((s) => s.toggleMuted)
  const toggleAutoFlip = useGame((s) => s.toggleAutoFlip)
  const retryBot = useGame((s) => s.retryBot)
  const revealResult = useGame((s) => s.revealResult)
  const setSoundBlocked = useGame((s) => s.setSoundBlocked)

  if (screen !== 'game') return null

  const sub = mode === 'pvp' ? 'Pass & Play' : `You are ${sideName(playerColor)} · Stockfish ${DIFFICULTY[difficulty].label}`
  let main = `${sideName(turn)} to move`
  if (result) {
    if (result.reason === 'checkmate' && result.winner) {
      if (mode === 'pvb') main = result.winner === playerColor ? 'You win!' : 'Stockfish wins'
      else main = `${sideName(result.winner)} wins!`
    } else {
      main = result.reason === 'stalemate' ? 'Stalemate — draw' : 'Draw'
    }
  } else if (mode === 'pvb' && botThinking) {
    main = 'Stockfish is thinking'
  } else if (mode === 'pvb' && turn === playerColor) {
    main = inCheck ? 'Your move — check!' : 'Your move'
  } else if (inCheck) {
    main = `${sideName(turn)} to move — check!`
  }

  const showSkip = !!result && !showResult && !!activeClip
  const isCheckChip = inCheck && !result

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="hud-row">
          <button
            type="button"
            className="btn-chrome"
            onClick={() => {
              sfx.playSfx('ui')
              backToMenu()
            }}
            aria-label="Back to main menu"
          >
            <span aria-hidden="true">←</span> Menu
          </button>
          <div className="hud-actions">
            <button
              type="button"
              className="btn-chrome icon"
              onClick={toggleMuted}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              title={muted ? 'Sound is off' : 'Sound is on'}
            >
              <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
              <span className="btn-label">Sound</span>
            </button>
            {mode === 'pvp' && (
              <button
                type="button"
                className="btn-chrome icon"
                onClick={toggleAutoFlip}
                aria-pressed={autoFlip}
                aria-label="Auto-flip the board each turn"
                title={autoFlip ? 'Auto-flip is on' : 'Auto-flip is off'}
              >
                <span aria-hidden="true">🔄</span>
                <span className="btn-label">Flip</span>
              </button>
            )}
            <button
              type="button"
              className="btn-chrome"
              onClick={() => {
                sfx.playSfx('ui')
                restart()
              }}
              aria-label="Start a new game"
            >
              New
            </button>
          </div>
        </div>

        <div className={`status ${isCheckChip ? 'is-check' : ''}`} role="status" aria-live="polite">
          <div className="status-main">
            {!result && <span className={`turn-dot ${turn}`} aria-hidden="true" />}
            <span>
              {main}
              {botThinking && !result && (
                <span className="thinking-dots" aria-hidden="true">
                  <i>.</i>
                  <i>.</i>
                  <i>.</i>
                </span>
              )}
            </span>
          </div>
          <div className="status-sub">{sub}</div>
        </div>

        <CapturedTray />

        {botError && (
          <div className="bot-error" role="alert">
            <span>{botError}</span>
            <button type="button" className="btn-mini" onClick={retryBot}>
              Retry
            </button>
          </div>
        )}
      </div>

      {soundBlocked && !muted && (
        <button
          type="button"
          className="sound-chip"
          onClick={() => {
            unlockAudio()
            setSoundBlocked(false)
          }}
        >
          <span aria-hidden="true">🔈</span> Tap for sound
        </button>
      )}

      {showSkip && (
        <button type="button" className="btn-skip" onClick={revealResult}>
          Skip clip <span aria-hidden="true">▸</span>
        </button>
      )}

      <footer className="hud-foot">
        <span className="hint">Tap a piece, then tap a highlighted square.</span>
        <BySamar className="by-samar--hud" />
      </footer>

      <PromotionPicker />
      <GameOverModal />
    </div>
  )
}
