import * as THREE from 'three'
import type { Color, PieceSymbol } from '../game/types'

/**
 * Procedural chess pieces built from lathed profiles (pawns, rooks, bishops,
 * queens, kings), stacked primitives and one extruded silhouette (knights).
 * No external model files, so the board works fully offline.
 */

type Profile = [number, number][]

const PAWN: Profile = [
  [0, 0], [0.30, 0], [0.315, 0.02], [0.315, 0.045], [0.29, 0.075], [0.22, 0.10], [0.16, 0.125],
  [0.125, 0.155], [0.12, 0.20], [0.14, 0.235], [0.155, 0.255], [0.11, 0.27], [0.085, 0.285],
  [0.085, 0.31], [0.12, 0.33], [0.165, 0.355], [0.19, 0.395], [0.19, 0.44], [0.165, 0.48],
  [0.115, 0.505], [0.05, 0.517], [0, 0.52],
]

const ROOK: Profile = [
  [0, 0], [0.31, 0], [0.325, 0.02], [0.325, 0.045], [0.30, 0.075], [0.23, 0.10], [0.19, 0.125],
  [0.17, 0.16], [0.165, 0.22], [0.17, 0.32], [0.18, 0.37], [0.215, 0.395], [0.235, 0.42],
  [0.235, 0.475], [0, 0.475],
]

const BISHOP: Profile = [
  [0, 0], [0.31, 0], [0.325, 0.02], [0.325, 0.045], [0.30, 0.075], [0.23, 0.10], [0.19, 0.125],
  [0.14, 0.15], [0.115, 0.185], [0.115, 0.215], [0.14, 0.245], [0.155, 0.265], [0.11, 0.28],
  [0.09, 0.30], [0.085, 0.34], [0.095, 0.42], [0.12, 0.49], [0.155, 0.54], [0.185, 0.585],
  [0.19, 0.64], [0.165, 0.685], [0.115, 0.715], [0.06, 0.73], [0.03, 0.745], [0, 0.75],
]

const QUEEN: Profile = [
  [0, 0], [0.325, 0], [0.34, 0.02], [0.34, 0.045], [0.315, 0.075], [0.25, 0.10], [0.20, 0.125],
  [0.15, 0.155], [0.125, 0.19], [0.12, 0.23], [0.14, 0.27], [0.165, 0.295], [0.12, 0.31],
  [0.095, 0.33], [0.09, 0.39], [0.10, 0.47], [0.125, 0.55], [0.155, 0.60], [0.18, 0.63],
  [0.205, 0.665], [0.235, 0.705], [0.26, 0.74], [0.27, 0.775], [0.255, 0.795], [0.20, 0.775],
  [0.12, 0.735], [0, 0.715],
]

const KING: Profile = [
  [0, 0], [0.325, 0], [0.34, 0.02], [0.34, 0.045], [0.315, 0.075], [0.25, 0.10], [0.20, 0.125],
  [0.15, 0.155], [0.125, 0.19], [0.12, 0.23], [0.14, 0.27], [0.165, 0.295], [0.12, 0.31],
  [0.095, 0.33], [0.09, 0.40], [0.10, 0.50], [0.12, 0.58], [0.145, 0.65], [0.175, 0.71],
  [0.205, 0.75], [0.225, 0.785], [0.225, 0.815], [0.19, 0.83], [0.12, 0.80], [0, 0.78],
]

const KNIGHT_BASE: Profile = [
  [0, 0], [0.31, 0], [0.325, 0.02], [0.325, 0.045], [0.30, 0.075], [0.24, 0.10], [0.21, 0.125],
  [0.21, 0.15], [0.18, 0.16], [0, 0.16],
]

const geoCache = new Map<string, THREE.BufferGeometry>()

function lathe(key: string, pts: Profile, segments = 44): THREE.BufferGeometry {
  let g = geoCache.get(key)
  if (!g) {
    const vectors = pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y))
    g = new THREE.LatheGeometry(vectors, segments)
    g.computeVertexNormals()
    geoCache.set(key, g)
  }
  return g
}

function knightHead(): THREE.BufferGeometry {
  const key = 'knightHead'
  const hit = geoCache.get(key)
  if (hit) return hit
  const s = new THREE.Shape()
  s.moveTo(-0.17, 0.0)
  s.quadraticCurveTo(-0.27, 0.1, -0.26, 0.22)
  s.quadraticCurveTo(-0.25, 0.3, -0.34, 0.34)
  s.lineTo(-0.41, 0.38)
  s.quadraticCurveTo(-0.45, 0.43, -0.42, 0.47)
  s.quadraticCurveTo(-0.38, 0.51, -0.3, 0.49)
  s.quadraticCurveTo(-0.2, 0.48, -0.15, 0.56)
  s.lineTo(-0.12, 0.64)
  s.lineTo(-0.1, 0.72)
  s.lineTo(-0.03, 0.62)
  s.lineTo(0.05, 0.71)
  s.quadraticCurveTo(0.1, 0.56, 0.16, 0.48)
  s.quadraticCurveTo(0.22, 0.36, 0.24, 0.22)
  s.quadraticCurveTo(0.25, 0.1, 0.2, 0.0)
  s.lineTo(-0.17, 0.0)
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.028,
    bevelSegments: 3,
    curveSegments: 14,
  })
  g.computeBoundingBox()
  const bb = g.boundingBox
  if (bb) g.translate(0, 0, -(bb.min.z + bb.max.z) / 2)
  g.computeVertexNormals()
  geoCache.set(key, g)
  return g
}

const WHITE = new THREE.MeshStandardMaterial({ color: '#e7d2ad', roughness: 0.42, metalness: 0.03 })
const BLACK = new THREE.MeshStandardMaterial({ color: '#2b1c16', roughness: 0.34, metalness: 0.06 })

/** Shared opaque material for a colour. Callers that need to fade one piece clone it. */
export function basePieceMaterial(color: Color): THREE.MeshStandardMaterial {
  return color === 'w' ? WHITE : BLACK
}

const ROOK_RING = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2)
const QUEEN_PEARLS = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 + Math.PI / 8)

export function PieceModel({
  type,
  color,
  material,
}: {
  type: PieceSymbol
  color: Color
  /** Optional per-piece material (used to fade the piece under a playing clip). */
  material?: THREE.Material
}) {
  const mat = material ?? basePieceMaterial(color)
  switch (type) {
    case 'p':
      return <mesh geometry={lathe('pawn', PAWN)} material={mat} castShadow receiveShadow />
    case 'r':
      return (
        <group>
          <mesh geometry={lathe('rook', ROOK)} material={mat} castShadow receiveShadow />
          <mesh position={[0, 0.515, 0]} material={mat} castShadow receiveShadow>
            <cylinderGeometry args={[0.235, 0.235, 0.085, 40]} />
          </mesh>
          {ROOK_RING.map((a, i) => (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.185, 0.59, Math.sin(a) * 0.185]}
              rotation-y={-a}
              material={mat}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.085, 0.075, 0.11]} />
            </mesh>
          ))}
        </group>
      )
    case 'n':
      return (
        <group>
          <mesh geometry={lathe('knightBase', KNIGHT_BASE)} material={mat} castShadow receiveShadow />
          <mesh
            geometry={knightHead()}
            material={mat}
            position={[0, 0.105, 0]}
            rotation={[0, color === 'w' ? -Math.PI / 2 : Math.PI / 2, 0]}
            scale={0.92}
            castShadow
            receiveShadow
          />
        </group>
      )
    case 'b':
      return (
        <group>
          <mesh geometry={lathe('bishop', BISHOP)} material={mat} castShadow receiveShadow />
          <mesh position={[0, 0.775, 0]} material={mat} castShadow>
            <sphereGeometry args={[0.05, 24, 16]} />
          </mesh>
        </group>
      )
    case 'q':
      return (
        <group>
          <mesh geometry={lathe('queen', QUEEN)} material={mat} castShadow receiveShadow />
          {QUEEN_PEARLS.map((a, i) => (
            <mesh key={i} position={[Math.cos(a) * 0.245, 0.805, Math.sin(a) * 0.245]} material={mat} castShadow>
              <sphereGeometry args={[0.045, 20, 14]} />
            </mesh>
          ))}
          <mesh position={[0, 0.83, 0]} material={mat} castShadow>
            <sphereGeometry args={[0.07, 24, 16]} />
          </mesh>
        </group>
      )
    case 'k':
      return (
        <group>
          <mesh geometry={lathe('king', KING)} material={mat} castShadow receiveShadow />
          <mesh position={[0, 0.825, 0]} rotation-x={Math.PI / 2} material={mat} castShadow>
            <torusGeometry args={[0.18, 0.035, 16, 48]} />
          </mesh>
          <mesh position={[0, 0.94, 0]} material={mat} castShadow>
            <boxGeometry args={[0.075, 0.24, 0.075]} />
          </mesh>
          <mesh position={[0, 0.965, 0]} material={mat} castShadow>
            <boxGeometry args={[0.2, 0.075, 0.075]} />
          </mesh>
        </group>
      )
  }
}
