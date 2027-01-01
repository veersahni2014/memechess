import { useGame } from './store'

/**
 * Tiny debug / end-to-end-test bridge on `window.__memeChess`.
 * It only exposes the store and a helper that projects a square to client
 * coordinates (so tests can click the real canvas instead of faking events).
 */
export interface MemeChessBridge {
  store: typeof useGame
  project: ((square: string) => { x: number; y: number } | null) | null
  /** Live camera flip diagnostics (azimuth in radians, progress 0..1, target side). */
  camera: { azimuth: number; progress: number; targetAzimuth: number } | null
  /** Current opacity of the piece standing on each square (1 = solid, ~0.1 = ghosted under a playing clip). */
  pieceOpacity: Record<string, number>
}

export const bridge: MemeChessBridge = { store: useGame, project: null, camera: null, pieceOpacity: {} }

if (typeof window !== 'undefined') {
  ;(window as unknown as { __memeChess?: MemeChessBridge }).__memeChess = bridge
}
