import { useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame } from '../game/store'
import type { Color, MoveAnim, PieceSymbol, Square } from '../game/types'
import { PieceModel } from './PieceModel'
import { squareToPosition } from './coords'

const now = () => performance.now()

/**
 * Shared "float out of the way while a clip plays" curve.
 * The piece lifts high enough that the square below it becomes readable.
 */
function hopOffset(startedAt: number, time: number): number {
  const dt = (time - startedAt) / 1000
  if (dt <= 0) return 0
  const t = Math.min(1, dt / 0.24)
  const rise = 1 - Math.pow(1 - t, 3)
  const bob = Math.sin(Math.max(0, dt - 0.24) * 7.5) * 0.04
  // High enough that the piece's base clears the whole square on screen, leaving the clip unobstructed.
  return rise * 0.6 + rise * bob
}

function PieceView({
  type,
  color,
  square,
  hopAt,
}: {
  type: PieceSymbol
  color: Color
  square: Square
  hopAt: number | null
}) {
  const ref = useRef<THREE.Group>(null)
  const wasHopping = useRef(false)
  const drop = useRef<{ from: number; start: number } | null>(null)
  const { x, z } = squareToPosition(square)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const time = now()
    if (hopAt != null) {
      wasHopping.current = true
      drop.current = null
      g.position.y = hopOffset(hopAt, time)
      return
    }
    if (wasHopping.current) {
      wasHopping.current = false
      drop.current = { from: g.position.y, start: time }
    }
    const d = drop.current
    if (d) {
      const k = Math.min(1, (time - d.start) / 0.24)
      const e = 1 - Math.pow(1 - k, 3)
      g.position.y = d.from * (1 - e)
      if (k >= 1) drop.current = null
    } else {
      g.position.y = 0
    }
  })
  return (
    <group ref={ref} position={[x, 0, z]}>
      <PieceModel type={type} color={color} />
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
  hopAt,
  spin = 0,
}: {
  anim: MoveAnim
  piece: PieceSymbol
  color: Color
  from: Square
  to: Square
  arc: number
  hopAt: number | null
  spin?: number
}) {
  const ref = useRef<THREE.Group>(null)
  const a = squareToPosition(from)
  const b = squareToPosition(to)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const time = now()
    const t = Math.min(1, Math.max(0, (time - anim.startedAt) / anim.durationMs))
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    let y = Math.sin(Math.PI * e) * arc
    if (hopAt != null) y += hopOffset(hopAt, time)
    g.position.set(a.x + (b.x - a.x) * e, y, a.z + (b.z - a.z) * e)
    g.rotation.y = Math.sin(Math.PI * e) * spin
  })
  return (
    <group ref={ref}>
      <PieceModel type={piece} color={color} />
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
    const k = Math.min(1, Math.max(0, (now() - startedAt) / (durationMs + 60)))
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

  const hopSquare = active && !active.failed ? active.square : null
  const hopAt = active ? active.startedAt : null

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
            hopAt={p.square === hopSquare ? hopAt : null}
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
            hopAt={anim.to === hopSquare ? hopAt : null}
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
              hopAt={null}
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
