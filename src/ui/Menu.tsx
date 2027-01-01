import { useState } from 'react'
import { useGame } from '../game/store'
import { DIFFICULTY, DIFFICULTY_ORDER } from '../game/engine'
import type { Color, Difficulty, GameMode } from '../game/types'
import { unlockAudio } from '../audio/unlock'
import * as sfx from '../audio/sfx'
import { BySamar } from './BySamar'
import { CreditsModal } from './CreditsModal'

const MODES: { id: GameMode; name: string; desc: string }[] = [
  { id: 'pvp', name: 'Pass & Play', desc: 'Two players, one screen. The board auto-flips every turn.' },
  { id: 'pvb', name: 'vs Stockfish', desc: 'Play a real chess engine running right in your browser.' },
]

function SwitchRow({
  checked,
  onChange,
  icon,
  label,
  hint,
}: {
  checked: boolean
  onChange: () => void
  icon: string
  label: string
  hint: string
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={`switch-row ${checked ? 'on' : ''}`} onClick={onChange}>
      <span className="switch-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="switch-text">
        <span className="switch-label">{label}</span>
        <span className="switch-hint">{hint}</span>
      </span>
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
    </button>
  )
}

export function Menu() {
  const startGame = useGame((s) => s.startGame)
  const settings = useGame((s) => s.settings)
  const toggleMuted = useGame((s) => s.toggleMuted)
  const toggleAutoFlip = useGame((s) => s.toggleAutoFlip)

  const [mode, setMode] = useState<GameMode>('pvp')
  const [playerColor, setPlayerColor] = useState<Color>('w')
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [creditsOpen, setCreditsOpen] = useState(false)

  const handleStart = () => {
    sfx.playSfx('ui')
    startGame({ mode, playerColor, difficulty })
    // Must run inside the click gesture so video + WebAudio are unlocked.
    unlockAudio({ prime: true })
  }

  return (
    <div className="menu">
      <div className="menu-inner">
        <header className="hero">
          <div className="hero-copy">
            <div className="hero-kicker">Wooden board · Ruthless engine · Questionable reactions</div>
            <BySamar className="by-samar--hero" />
            <h1 className="logo">
              <span>Meme</span>
              <span className="logo-accent">Chess</span>
              <span className="logo-badge">3D</span>
            </h1>
            <p className="tagline">
              Normal chess. Until somebody does something big — then that square turns into a tiny meme screen with sound.
            </p>
          </div>
          <div className="hero-strip" aria-hidden="true">
            <span className="hero-tile t1">OOF!</span>
            <span className="hero-tile t2">BONK!</span>
            <span className="hero-tile t3">GG!</span>
            <span className="hero-tile t4">RUN!</span>
          </div>
        </header>

        <section className="panel" aria-labelledby="choose-title">
          <h2 className="panel-title" id="choose-title">
            <span className="step">1</span> Choose your game
          </h2>
          <div className="mode-grid" role="group" aria-label="Game mode">
            {MODES.map((m) => {
              const active = mode === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`mode-card ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    setMode(m.id)
                    sfx.playSfx('select')
                  }}
                >
                  <span className="mode-icon" aria-hidden="true">
                    <span className="chip chip-w">♔</span>
                    <span className={`chip ${m.id === 'pvp' ? 'chip-b' : 'chip-bot'}`}>{m.id === 'pvp' ? '♚' : '🤖'}</span>
                  </span>
                  <span className="mode-body">
                    <span className="mode-name">{m.name}</span>
                    <span className="mode-desc">{m.desc}</span>
                  </span>
                  <span className="mode-check" aria-hidden="true">
                    {active ? '✓' : ''}
                  </span>
                </button>
              )
            })}
          </div>

          {mode === 'pvb' && (
            <div className="bot-options">
              <fieldset className="option-group">
                <legend>Play as</legend>
                <div className="seg">
                  <button
                    type="button"
                    className="seg-btn"
                    aria-pressed={playerColor === 'w'}
                    onClick={() => {
                      setPlayerColor('w')
                      sfx.playSfx('select')
                    }}
                  >
                    <span className="seg-dot w" aria-hidden="true" /> White
                  </button>
                  <button
                    type="button"
                    className="seg-btn"
                    aria-pressed={playerColor === 'b'}
                    onClick={() => {
                      setPlayerColor('b')
                      sfx.playSfx('select')
                    }}
                  >
                    <span className="seg-dot b" aria-hidden="true" /> Black
                  </button>
                </div>
              </fieldset>
              <fieldset className="option-group">
                <legend>Difficulty</legend>
                <div className="seg">
                  {DIFFICULTY_ORDER.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className="seg-btn"
                      aria-pressed={difficulty === d}
                      onClick={() => {
                        setDifficulty(d)
                        sfx.playSfx('select')
                      }}
                    >
                      {DIFFICULTY[d].label}
                    </button>
                  ))}
                </div>
                <p className="option-hint">{DIFFICULTY[difficulty].blurb}</p>
              </fieldset>
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="settings-title">
          <h2 className="panel-title" id="settings-title">
            <span className="step">2</span> Table settings
          </h2>
          <div className="switch-grid">
            <SwitchRow
              checked={!settings.muted}
              onChange={toggleMuted}
              icon={settings.muted ? '🔇' : '🔊'}
              label="Sound"
              hint="Piece sounds and clip audio. Mute any time in game."
            />
            <SwitchRow
              checked={settings.autoFlip}
              onChange={toggleAutoFlip}
              icon="🔄"
              label="Auto-flip board"
              hint="Pass & Play only: swing the camera to the player about to move."
            />
          </div>
        </section>

        <button type="button" className="btn-start" onClick={handleStart}>
          Start game <span className="arrow" aria-hidden="true">→</span>
        </button>

        <footer className="menu-footer">
          <button type="button" className="link-btn" onClick={() => setCreditsOpen(true)}>
            Clip credits &amp; licenses
          </button>
          <span>
            Big moments only: captures, checks, castling, en passant, promotion, checkmate and draws. Quiet moves stay quiet.
          </span>
        </footer>
      </div>

      {creditsOpen && <CreditsModal onClose={() => setCreditsOpen(false)} />}
    </div>
  )
}
