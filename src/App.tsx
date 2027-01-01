import { useEffect } from 'react'
import { useGame } from './game/store'
import { audioState, unlockAudio } from './audio/unlock'
import { loadManifest } from './memes/manifest'
import { BoardCanvas } from './three/BoardCanvas'
import { Menu } from './ui/Menu'
import { GameShell } from './ui/GameShell'

export default function App() {
  const screen = useGame((s) => s.screen)

  // Load the clip manifest once at startup.
  useEffect(() => {
    let alive = true
    void loadManifest().then((m) => {
      if (alive) useGame.getState().setManifest(m)
    })
    return () => {
      alive = false
    }
  }, [])

  // Any tap/click after a blocked clip unlocks sound for the rest of the session.
  useEffect(() => {
    const onPointerDown = () => {
      if (audioState.soundBlocked) {
        unlockAudio()
        useGame.getState().setSoundBlocked(false)
      }
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [])

  return (
    <div className="app">
      {screen === 'game' && (
        <div className="scene" role="img" aria-label="3D wooden chess board">
          <BoardCanvas />
        </div>
      )}
      {screen === 'menu' ? <Menu /> : <GameShell />}
    </div>
  )
}
