import { useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame } from '../game/store'
import { bridge } from '../game/testBridge'
import type { Color, MoveAnim, PieceSymbol, Square } from '../game/types'
import { PIECE_SPRITE_SIZE, PIECE_SPRITE_Y, usePieceTextures } from './pieceTextures'
import { squareToPosition } from './coords'

/** Opacity a piece drops to while the meme screen plays on its square. */
const GHOST_OPACITY = 0.12
/** How quickly the piece fades out / back in (higher = snappier). */
const FADE_SPEED = 18

/**
 * The flat sprites are drawn "upright" for the player at the bottom of the screen.
 * Reading the live camera azimuth lets them counter-rotate during the 180° auto-flip so they
 * stay upright on screen while the board spins underneath (just like flipping on chess.com).
 */
function viewAzimuth(): number {
  return bridge.camera?.azimuth ?? 0
}

interface FadeState {
  opacity: number
  applied: number
}

function stepFade(state: FadeState, ghost: boolean, delta: number): number | null {
  const target = ghost ? GHOST_OPACITY : 1
  if (state.opacity !== target) {
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * FADE_SPEED)
    state.opacity += (target - state.opacity) * k
    if (Math.abs(target - state.opacity) < 0.004) state.opacity = target
  }
  if (Math.abs(state.opacity - state.applied) < 0.001) return null
  state.applied = state.opacity
  return state.opacity
}

/** Flat piece sprite lying on the board (top-down view). */
function PieceView({
  square,
  ghost,
  map,
}: {
  square: Square
  ghost: boolean
  map: THREE.Texture
}) {
  const group = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const fade = useRef<FadeState>({ opacity: 1, applied: -1 })
  const { x, z } = squareToPosition(square)
  useFrame((_, delta) => {
    const g = group.current
    const m = mat.current
    if (!g || !m) return
    g.rotation.y = viewAzimuth()
    const opacity = stepFade(fade.current, ghost, delta)
    if (opacity !== null) {
      m.opacity = opacity
      bridge.pieceOpacity[square] = opacity
    }
  })
  return (
    <group ref={group} position={[x, PIECE_SPRITE_Y, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <planeGeometry args={[PIECE_SPRITE_SIZE, PIECE_SPRITE_SIZE]} />
        <meshBasicMaterial ref={mat} map={map} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** A piece sliding to its destination (castling rook included). */
function MovingPiece({
  anim,
  from,
  to,
  ghost,
  map,
}: {
  anim: MoveAnim
  from: Square
  to: Square
  ghost: boolean
  map: THREE.Texture
}) {
  const group = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const fade = useRef<FadeState>({ opacity: 1, applied: -1 })
  const a = squareToPosition(from)
  const b = squareToPosition(to)
  useFrame((_, delta) => {
    const g = group.current
    const m = mat.current
    if (!g || !m) return
    const time = performance.now()
    const t = Math.min(1, Math.max(0, (time - anim.startedAt) / anim.durationMs))
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    g.position.set(a.x + (b.x - a.x) * e, PIECE_SPRITE_Y, a.z + (b.z - a.z) * e)
    g.rotation.y = viewAzimuth()
    // Small scale pop mid-slide gives the move a little life in the flat view.
    g.scale.setScalar(1 + 0.1 * Math.sin(Math.PI * e))
    const opacity = stepFade(fade.current, ghost, delta)
    if (opacity !== null) {
      m.opacity = opacity
      bridge.pieceOpacity[to] = opacity
    }
  })
  return (
    <group ref={group} position={[a.x, PIECE_SPRITE_Y, a.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <planeGeometry args={[PIECE_SPRITE_SIZE, PIECE_SPRITE_SIZE]} />
        <meshBasicMaterial ref={mat} map={map} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** The captured piece spins, shrinks and fades away. */
function GhostPiece({
  piece,
  durationMs,
  startedAt,
  map,
}: {
  piece: { type: PieceSymbol; color: Color; square: Square }
  durationMs: number
  startedAt: number
  map: THREE.Texture
}) {
  const group = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const { x, z } = squareToPosition(piece.square)
  useFrame(() => {
    const g = group.current
    const m = mat.current
    if (!g || !m) return
    const k = Math.min(1, Math.max(0, (performance.now() - startedAt) / (durationMs + 60)))
    g.visible = k < 1
    g.scale.setScalar(Math.max(0.001, 1 - k * k))
    g.rotation.y = viewAzimuth() + k * 1.3
    g.position.y = PIECE_SPRITE_Y - 0.035 * k
    m.opacity = 1 - k * k
  })
  return (
    <group ref={group} position={[x, PIECE_SPRITE_Y, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[PIECE_SPRITE_SIZE, PIECE_SPRITE_SIZE]} />
        <meshBasicMaterial ref={mat} map={map} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function Pieces() {
  const board = useGame((s) => s.board)
  const anim = useGame((s) => s.anim)
  const active = useGame((s) => s.activeClip)
  const textures = usePieceTextures()

  // Whatever plays on the square (video clip or caption card) ghosts the piece standing there.
  const ghostSquare = active ? active.square : null

  // Pieces that are currently being animated are rendered by the animated components instead.
  const hidden = new Set<Square>()
  if (anim) {
    hidden.add(anim.to)
    if (anim.rook) hidden.add(anim.rook.to)
  }

  // Sprites are loaded once on first game start (a few ms from local files).
  if (!textures) return null

  return (
    <group>
      {board.map((p) =>
        hidden.has(p.square) ? null : (
          <PieceView
            key={`${p.square}-${p.type}-${p.color}`}
            square={p.square}
            ghost={p.square === ghostSquare}
            map={textures[`${p.color}${p.type}`]}
          />
        ),
      )}
      {anim && (
        <>
          <MovingPiece
            key={`mv-${anim.id}`}
            anim={anim}
            from={anim.from}
            to={anim.to}
            ghost={anim.to === ghostSquare}
            map={textures[`${anim.color}${anim.piece}`]}
          />
          {anim.rook && (
            <MovingPiece
              key={`rk-${anim.id}`}
              anim={anim}
              from={anim.rook.from}
              to={anim.rook.to}
              ghost={anim.rook.to === ghostSquare}
              map={textures[`${anim.color}r`]}
            />
          )}
          {anim.captured && (
            <GhostPiece
              key={`gh-${anim.id}`}
              piece={anim.captured}
              durationMs={anim.durationMs}
              startedAt={anim.startedAt}
              map={textures[`${anim.captured.color}${anim.captured.type}`]}
            />
          )}
        </>
      )}
    </group>
  )
}
