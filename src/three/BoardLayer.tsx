import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useGame } from '../game/store'
import { bridge } from '../game/testBridge'
import type { Square } from '../game/types'
import { makeGlyphTexture, makeWoodTexture } from './boardTextures'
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
  // Procedural wood textures + materials for tiles, frame and the engraved rank/file labels.
  const assets = useMemo(() => {
    const lightA = makeWoodTexture({ base: '#e4c28f', light: '#f8e3bf', dark: '#c39a66', seed: 11, lines: 34 })
    const lightB = makeWoodTexture({ base: '#dcb884', light: '#f2dcb4', dark: '#b88c58', seed: 29, lines: 30 })
    const darkA = makeWoodTexture({ base: '#9a6640', light: '#bc8455', dark: '#6a4023', seed: 23, lines: 38 })
    const darkB = makeWoodTexture({ base: '#90603c', light: '#b07b4e', dark: '#5d3920', seed: 41, lines: 34 })
    const frame = makeWoodTexture({ base: '#432616', light: '#6f4627', dark: '#22120a', seed: 53, lines: 46, grain: 1.4 })
    frame.repeat.set(2, 1)
    const textures = [lightA, lightB, darkA, darkB, frame]
    const std = (opts: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(opts)
    return {
      textures,
      lightA: std({ map: lightA, roughness: 0.56, metalness: 0.02 }),
      lightB: std({ map: lightB, color: '#f7efe3', roughness: 0.6, metalness: 0.02 }),
      darkA: std({ map: darkA, roughness: 0.54, metalness: 0.03 }),
      darkB: std({ map: darkB, color: '#f3e9de', roughness: 0.58, metalness: 0.03 }),
      frame: std({ map: frame, roughness: 0.48, metalness: 0.05 }),
      frameDark: std({ color: '#21120b', roughness: 0.7 }),
      gold: std({ color: '#c8953f', roughness: 0.3, metalness: 0.75 }),
      slab: std({ color: '#1c0f09', roughness: 0.85 }),
      table: std({ color: '#20120c', roughness: 0.93 }),
    }
  }, [])

  useEffect(
    () => () => {
      for (const t of assets.textures) t.dispose()
    },
    [assets],
  )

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
      <mesh position={[0, -0.47, 0]} receiveShadow material={assets.table}>
        <cylinderGeometry args={[17, 17, 0.5, 72]} />
      </mesh>
      {/* Dark plinth under the frame */}
      <mesh position={[0, -0.27, 0]} receiveShadow material={assets.frameDark}>
        <boxGeometry args={[9.86, 0.24, 9.86]} />
      </mesh>
      {/* Slab visible through hairline gaps between tiles */}
      <mesh position={[0, -0.07, 0]} receiveShadow material={assets.slab}>
        <boxGeometry args={[8.3, 0.1, 8.3]} />
      </mesh>
      {tiles.map((t) => (
        <mesh
          key={t.sq}
          position={[t.x, -0.06, t.z]}
          receiveShadow
          material={t.light ? (t.variant ? assets.lightA : assets.lightB) : t.variant ? assets.darkA : assets.darkB}
        >
          <boxGeometry args={[0.985, 0.12, 0.985]} />
        </mesh>
      ))}
      {/* Wooden frame */}
      <mesh position={[0, -0.055, -center]} material={assets.frame} castShadow receiveShadow>
        <boxGeometry args={[frameLen, 0.26, thickness]} />
      </mesh>
      <mesh position={[0, -0.055, center]} material={assets.frame} castShadow receiveShadow>
        <boxGeometry args={[frameLen, 0.26, thickness]} />
      </mesh>
      <mesh position={[-center, -0.055, 0]} material={assets.frame} castShadow receiveShadow>
        <boxGeometry args={[thickness, 0.26, sideLen]} />
      </mesh>
      <mesh position={[center, -0.055, 0]} material={assets.frame} castShadow receiveShadow>
        <boxGeometry args={[thickness, 0.26, sideLen]} />
      </mesh>
      {/* Brass inlay around the playing area */}
      <mesh position={[0, 0.062, -trimPos]} material={assets.gold}>
        <boxGeometry args={[trimPos * 2 + trimW, 0.036, trimW]} />
      </mesh>
      <mesh position={[0, 0.062, trimPos]} material={assets.gold}>
        <boxGeometry args={[trimPos * 2 + trimW, 0.036, trimW]} />
      </mesh>
      <mesh position={[-trimPos, 0.062, 0]} material={assets.gold}>
        <boxGeometry args={[trimW, 0.036, trimPos * 2 - trimW]} />
      </mesh>
      <mesh position={[trimPos, 0.062, 0]} material={assets.gold}>
        <boxGeometry args={[trimW, 0.036, trimPos * 2 - trimW]} />
      </mesh>
    </group>
  )
}

const CHARS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', '1', '2', '3', '4', '5', '6', '7', '8']

/**
 * Rank & file coordinates printed in the corner of the edge squares (like a real tournament
 * board): files along the bottom row, ranks along the left column, always oriented for the
 * player at the bottom. Hidden while the camera swings to the other side.
 */
function Coords() {
  const bottomColor = useGame((s) => s.bottomColor)
  const group = useRef<THREE.Group>(null)

  const glyphs = useMemo(() => {
    const ink: Record<string, THREE.Texture> = {}
    const cream: Record<string, THREE.Texture> = {}
    for (const ch of CHARS) {
      ink[ch] = makeGlyphTexture(ch, '#3b2213', 'rgba(255, 243, 220, 0.35)')
      cream[ch] = makeGlyphTexture(ch, '#fff3dc', 'rgba(18, 9, 4, 0.6)')
    }
    return { ink, cream }
  }, [])

  useEffect(
    () => () => {
      for (const t of [...Object.values(glyphs.ink), ...Object.values(glyphs.cream)]) t.dispose()
    },
    [glyphs],
  )

  useFrame(() => {
    const g = group.current
    if (!g) return
    const cam = bridge.camera
    // During the 180° auto-flip the labels would sit on the wrong edges — hide them until it lands.
    g.visible = !cam || cam.progress >= 1
  })

  const white = bottomColor === 'w'
  const items: { key: string; ch: string; x: number; z: number; light: boolean }[] = []
  const rank = white ? 1 : 8
  const rowZ = 8 - rank - 3.5
  for (let col = 0; col < 8; col++) {
    items.push({
      key: `f-${FILES[col]}`,
      ch: FILES[col],
      x: col - 3.5 + (white ? 0.335 : -0.335),
      z: rowZ + (white ? 0.335 : -0.335),
      light: (col + rank) % 2 === 0,
    })
  }
  const fileCol = white ? 0 : 7
  for (let r = 1; r <= 8; r++) {
    items.push({
      key: `r-${r}`,
      ch: String(r),
      x: fileCol - 3.5 + (white ? -0.335 : 0.335),
      z: 8 - r - 3.5 + (white ? -0.335 : 0.335),
      light: (fileCol + r) % 2 === 0,
    })
  }

  return (
    <group ref={group}>
      {items.map((it) => (
        <group key={it.key} position={[it.x, 0.0045, it.z]} rotation={[0, white ? 0 : Math.PI, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
            <planeGeometry args={[0.31, 0.31]} />
            <meshBasicMaterial
              map={it.light ? glyphs.ink[it.ch] : glyphs.cream[it.ch]}
              transparent
              opacity={0.9}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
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
      <Coords />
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
