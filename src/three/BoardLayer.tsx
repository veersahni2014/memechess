import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useGame } from '../game/store'
import type { Square } from '../game/types'
import { FILES, pointToSquare, squareToPosition } from './coords'

const POP_YELLOW = '#ffd23f'
const POP_CYAN = '#2ee6ff'
const POP_RED = '#ff4b3e'
const POP_WHITE = '#fff8ea'

/** Scale-pulsing wrapper for pop-art highlights. */
function Pulse({ children, amount = 0.05, speed = 5 }: { children: ReactNode; amount?: number; speed?: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const g = ref.current
    if (g) g.scale.setScalar(1 + amount * Math.sin(clock.elapsedTime * speed))
  })
  return <group ref={ref}>{children}</group>
}

/** A flat tinted square laid on top of a tile. */
function SquareTint({
  square,
  color,
  opacity,
  y,
  pulse = false,
}: {
  square: Square
  color: string
  opacity: number
  y: number
  pulse?: boolean
}) {
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const { x, z } = squareToPosition(square)
  useFrame(({ clock }) => {
    if (pulse && mat.current) {
      mat.current.opacity = opacity * (0.65 + 0.35 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 6)))
    }
  })
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[0.965, 0.965]} />
      <meshBasicMaterial ref={mat} color={color} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}

/** Thick comic-style square outline made of four bars. */
function SquareFrame({
  square,
  color,
  y = 0.02,
  size = 0.9,
  thickness = 0.075,
  height = 0.022,
}: {
  square: Square
  color: string
  y?: number
  size?: number
  thickness?: number
  height?: number
}) {
  const { x, z } = squareToPosition(square)
  const half = size / 2
  const bars: [number, number, number, number][] = [
    [0, -half, size + thickness, thickness],
    [0, half, size + thickness, thickness],
    [-half, 0, thickness, size - thickness],
    [half, 0, thickness, size - thickness],
  ]
  return (
    <group position={[x, y, z]}>
      {bars.map(([dx, dz, sx, sz], i) => (
        <mesh key={i} position={[dx, 0, dz]}>
          <boxGeometry args={[sx, height, sz]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

function BoardTiles() {
  const mats = useMemo(() => {
    const std = (color: string, roughness: number, metalness = 0.02) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness })
    return {
      lightA: std('#e5c592', 0.62),
      lightB: std('#dbb987', 0.66),
      darkA: std('#9a6740', 0.6),
      darkB: std('#8d5c38', 0.64),
      frame: std('#3f2516', 0.5, 0.04),
      frameDark: std('#21120b', 0.7),
      gold: std('#c8953f', 0.3, 0.75),
      slab: std('#1c0f09', 0.85),
      table: std('#20120c', 0.93),
    }
  }, [])

  const tiles = useMemo(() => {
    const list: { sq: Square; x: number; z: number; light: boolean; variant: boolean }[] = []
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const rank = 8 - row
        list.push({
          sq: `${FILES[col]}${rank}` as Square,
          x: col - 3.5,
          z: row - 3.5,
          light: (col + rank) % 2 === 0,
          variant: (col * 3 + row * 5) % 7 < 3,
        })
      }
    }
    return list
  }, [])

  // Frame geometry: inner lip starts just outside the 8x8 playing area.
  const outer = 4.78
  const innerEdge = 4.12
  const thickness = outer - innerEdge
  const center = (outer + innerEdge) / 2
  const frameLen = outer * 2
  const sideLen = 2 * (outer - thickness)
  const trimPos = 4.06
  const trimW = 0.075

  return (
    <group>
      {/* Table */}
      <mesh position={[0, -0.47, 0]} receiveShadow material={mats.table}>
        <cylinderGeometry args={[17, 17, 0.5, 72]} />
      </mesh>
      {/* Dark plinth under the frame */}
      <mesh position={[0, -0.27, 0]} receiveShadow material={mats.frameDark}>
        <boxGeometry args={[9.86, 0.24, 9.86]} />
      </mesh>
      {/* Slab visible through hairline gaps between tiles */}
      <mesh position={[0, -0.07, 0]} receiveShadow material={mats.slab}>
        <boxGeometry args={[8.3, 0.1, 8.3]} />
      </mesh>
      {tiles.map((t) => (
        <mesh
          key={t.sq}
          position={[t.x, -0.06, t.z]}
          receiveShadow
          material={t.light ? (t.variant ? mats.lightA : mats.lightB) : t.variant ? mats.darkA : mats.darkB}
        >
          <boxGeometry args={[0.985, 0.12, 0.985]} />
        </mesh>
      ))}
      {/* Wooden frame */}
      <mesh position={[0, -0.055, -center]} material={mats.frame} castShadow receiveShadow>
        <boxGeometry args={[frameLen, 0.26, thickness]} />
      </mesh>
      <mesh position={[0, -0.055, center]} material={mats.frame} castShadow receiveShadow>
        <boxGeometry args={[frameLen, 0.26, thickness]} />
      </mesh>
      <mesh position={[-center, -0.055, 0]} material={mats.frame} castShadow receiveShadow>
        <boxGeometry args={[thickness, 0.26, sideLen]} />
      </mesh>
      <mesh position={[center, -0.055, 0]} material={mats.frame} castShadow receiveShadow>
        <boxGeometry args={[thickness, 0.26, sideLen]} />
      </mesh>
      {/* Brass inlay around the playing area */}
      <mesh position={[0, 0.062, -trimPos]} material={mats.gold}>
        <boxGeometry args={[trimPos * 2 + trimW, 0.036, trimW]} />
      </mesh>
      <mesh position={[0, 0.062, trimPos]} material={mats.gold}>
        <boxGeometry args={[trimPos * 2 + trimW, 0.036, trimW]} />
      </mesh>
      <mesh position={[-trimPos, 0.062, 0]} material={mats.gold}>
        <boxGeometry args={[trimW, 0.036, trimPos * 2 - trimW]} />
      </mesh>
      <mesh position={[trimPos, 0.062, 0]} material={mats.gold}>
        <boxGeometry args={[trimW, 0.036, trimPos * 2 - trimW]} />
      </mesh>
    </group>
  )
}

function Highlights({ hover }: { hover: Square | null }) {
  const selected = useGame((s) => s.selected)
  const legalTargets = useGame((s) => s.legalTargets)
  const lastMove = useGame((s) => s.lastMove)
  const checkSquare = useGame((s) => s.checkSquare)

  const hoverIsInteresting =
    hover !== null &&
    hover !== selected &&
    !legalTargets.some((t) => t.square === hover) &&
    hover !== checkSquare

  return (
    <group>
      {lastMove && (
        <>
          <SquareTint square={lastMove.from} color={POP_YELLOW} opacity={0.2} y={0.005} />
          <SquareTint square={lastMove.to} color={POP_YELLOW} opacity={0.26} y={0.0055} />
        </>
      )}
      {hoverIsInteresting && hover && <SquareTint square={hover} color={POP_WHITE} opacity={0.12} y={0.007} />}

      {checkSquare && (
        <>
          <SquareTint square={checkSquare} color={POP_RED} opacity={0.3} y={0.011} pulse />
          <Pulse amount={0.025} speed={7}>
            <SquareFrame square={checkSquare} color={POP_RED} size={0.955} thickness={0.075} y={0.02} />
          </Pulse>
        </>
      )}

      {selected && (
        <>
          <SquareTint square={selected} color={POP_YELLOW} opacity={0.22} y={0.013} />
          <Pulse amount={0.022} speed={5}>
            <SquareFrame square={selected} color={POP_YELLOW} size={0.94} thickness={0.08} y={0.024} />
          </Pulse>
        </>
      )}

      {legalTargets.map((t) =>
        t.capture ? (
          <group key={t.square}>
            <SquareTint square={t.square} color={POP_RED} opacity={0.16} y={0.012} />
            <Pulse amount={0.03} speed={6}>
              <SquareFrame square={t.square} color={POP_RED} size={0.9} thickness={0.085} y={0.02} />
            </Pulse>
          </group>
        ) : (
          <group key={t.square} position={[squareToPosition(t.square).x, 0.018, squareToPosition(t.square).z]}>
            <mesh>
              <cylinderGeometry args={[0.155, 0.155, 0.018, 30]} />
              <meshBasicMaterial color="#17110d" toneMapped={false} />
            </mesh>
            <mesh position-y={0.007}>
              <cylinderGeometry args={[0.112, 0.112, 0.018, 30]} />
              <meshBasicMaterial color={POP_CYAN} toneMapped={false} />
            </mesh>
          </group>
        ),
      )}
    </group>
  )
}

export function BoardLayer() {
  const [hover, setHover] = useState<Square | null>(null)

  const cursor = useGame((s) => {
    if (!hover || s.lock || s.result || s.pendingPromotion) return 'default'
    if (s.mode === 'pvb' && (s.turn !== s.playerColor || s.botThinking)) return 'default'
    if (s.legalTargets.some((t) => t.square === hover)) return 'pointer'
    const piece = s.board.find((p) => p.square === hover)
    return piece && piece.color === s.turn ? 'pointer' : 'default'
  })

  useEffect(() => {
    document.body.style.cursor = cursor
    return () => {
      document.body.style.cursor = 'default'
    }
  }, [cursor])

  const squareAt = (e: ThreeEvent<PointerEvent>): Square | null => pointToSquare(e.point.x, e.point.z)

  return (
    <group>
      <BoardTiles />
      <Highlights hover={hover} />
      {/* Invisible tap / click catcher covering the playing area */}
      <mesh
        rotation-x={-Math.PI / 2}
        position-y={0.1}
        onPointerMove={(e) => {
          const sq = squareAt(e)
          setHover((prev) => (prev === sq ? prev : sq))
        }}
        onPointerOut={() => setHover(null)}
        onPointerDown={(e) => {
          e.stopPropagation()
          const sq = squareAt(e)
          if (sq) useGame.getState().onSquareClick(sq)
        }}
      >
        <planeGeometry args={[8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}
