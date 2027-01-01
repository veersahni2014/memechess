import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame } from '../game/store'
import { bridge } from '../game/testBridge'
import type { Color, MoveAnim, PieceSymbol, Square } from '../game/types'
import { PieceModel, basePieceMaterial } from './PieceModel'
import { squareToPosition } from './coords'

/** Opacity a piece drops to while the meme screen plays on its square. */
const GHOST_OPACITY = 0.1
/** How quickly the piece fades out / back in (higher = snappier). */
const FADE_SPEED = 18

interface FadeState {
  opacity: number
  applied: number
}

/**
 * Drives one piece's fade. A piece standing on the square where a clip (or caption card)
 * is playing turns see-through so the screen under it stays readable, then fades back in
 * when the clip ends. Each piece owns a cloned material, so only that piece is affected.
 */
function usePieceFade(color: Color, square: Square) {
  const material = useMemo(() => basePieceMaterial(color).clone(), [color])
  const state = useRef<FadeState>({ opacity: 1, applied: -1 })

  const update = (group: THREE.Group | null, ghost: boolean, delta: number) => {
    const st = state.current
    const target = ghost ? GHOST_OPACITY : 1
    if (st.opacity !== target) {
      const k = 1 - Math.exp(-Math.min(delta, 0.1) * FADE_SPEED)
      st.opacity += (target - st.opacity) * k
      if (Math.abs(target - st.opacity) < 0.004) st.opacity = target
    }
    if (Math.abs(st.opacity - st.applied) < 0.001) return
    st.applied = st.opacity
    bridge.pieceOpacity[square] = st.opacity
    const translucent = st.opacity < 0.999
    if (material.transparent !== translucent) {
      material.transparent = translucent
      material.depthWrite = !translucent
      material.needsUpdate = true
    }
    material.opacity = st.opacity
    if (group) {
      // A ghosted piece must not cast a solid shadow onto the screen below it.
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.isMesh && mesh.castShadow === translucent) mesh.castShadow = !translucent
      })
    }
  }

  return { material, update }
}

function PieceView({
  type,
  color,
  square,
  ghost,
}: {
  type: PieceSymbol
  color: Color
  square: Square
  /** True while the meme screen is playing on this piece's square. */
  ghost: boolean
}) {
  const ref = useRef<THREE.Group>(null)
  const { x, z } = squareToPosition(square)
  const { material, update } = usePieceFade(color, square)
  useFrame((_, delta) => update(ref.current, ghost, delta))
  return (
    <group ref={ref} position={[x, 0, z]}>
      <PieceModel type={type} color={color} material={material} />
    </group>
  )
}

function MovingPiece({
  anim,
  piece,
  color,
  from,
  to,
  arc,
  ghost,
  spin = 0,
}: {
  anim: MoveAnim
  piece: PieceSymbol
  color: Color
  from: Square
  to: Square
  arc: number
  ghost: boolean
  spin?: number
}) {
  const ref = useRef<THREE.Group>(null)
  const a = squareToPosition(from)
  const b = squareToPosition(to)
  const { material, update } = usePieceFade(color, to)
  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    const time = performance.now()
    const t = Math.min(1, Math.max(0, (time - anim.startedAt) / anim.durationMs))
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    g.position.set(a.x + (b.x - a.x) * e, Math.sin(Math.PI * e) * arc, a.z + (b.z - a.z) * e)
    g.rotation.y = Math.sin(Math.PI * e) * spin
    update(g, ghost, delta)
  })
  return (
    <group ref={ref}>
      <PieceModel type={piece} color={color} material={material} />
    </group>
  )
}

function GhostPiece({
  piece,
  durationMs,
  startedAt,
}: {
  piece: { type: PieceSymbol; color: Color; square: Square }
  durationMs: number
  startedAt: number
}) {
  const ref = useRef<THREE.Group>(null)
  const { x, z } = squareToPosition(piece.square)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const k = Math.min(1, Math.max(0, (performance.now() - startedAt) / (durationMs + 60)))
    const e = k * k
    g.visible = k < 1
    g.scale.setScalar(Math.max(0.001, 1 - e))
    g.position.y = -0.28 * e + 0.06 * Math.sin(k * Math.PI)
    g.rotation.y = k * 1.4
  })
  return (
    <group ref={ref} position={[x, 0, z]}>
      <PieceModel type={piece.type} color={piece.color} />
    </group>
  )
}

export function Pieces() {
  const board = useGame((s) => s.board)
  const anim = useGame((s) => s.anim)
  const active = useGame((s) => s.activeClip)

  // Whatever plays on the square (video clip or caption card) ghosts the piece standing there.
  const ghostSquare = active ? active.square : null

  // Pieces that are currently being animated are rendered by the animated components instead.
  const hidden = new Set<Square>()
  if (anim) {
    hidden.add(anim.to)
    if (anim.rook) hidden.add(anim.rook.to)
  }

  return (
    <group>
      {board.map((p) =>
        hidden.has(p.square) ? null : (
          <PieceView
            key={`${p.square}-${p.type}-${p.color}`}
            type={p.type}
            color={p.color}
            square={p.square}
            ghost={p.square === ghostSquare}
          />
        ),
      )}
      {anim && (
        <>
          <MovingPiece
            key={`mv-${anim.id}`}
            anim={anim}
            piece={anim.piece}
            color={anim.color}
            from={anim.from}
            to={anim.to}
            arc={anim.piece === 'n' ? 0.4 : 0.24}
            ghost={anim.to === ghostSquare}
            spin={anim.piece === 'n' ? 0.22 : 0}
          />
          {anim.rook && (
            <MovingPiece
              key={`rk-${anim.id}`}
              anim={anim}
              piece="r"
              color={anim.color}
              from={anim.rook.from}
              to={anim.rook.to}
              arc={0.1}
              ghost={anim.rook.to === ghostSquare}
            />
          )}
          {anim.captured && (
            <GhostPiece
              key={`gh-${anim.id}`}
              piece={anim.captured}
              durationMs={anim.durationMs}
              startedAt={anim.startedAt}
            />
          )}
        </>
      )}
    </group>
  )
}
