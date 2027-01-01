import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame } from '../game/store'
import type { Flash } from '../game/types'
import { squareToPosition } from './coords'

/**
 * Expanding pop-art square rings. One is fired on the square that plays a clip,
 * plus a secondary yellow ring on the rook square (castling) or the captured
 * pawn's square (en passant).
 */
function FlashRing({ flash }: { flash: Flash }) {
  const group = useRef<THREE.Group>(null)
  const barMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: flash.color,
        transparent: true,
        opacity: 0.95,
        toneMapped: false,
        depthWrite: false,
      }),
    [flash.color],
  )
  const removeFlash = useGame((s) => s.removeFlash)
  const done = useRef(false)
  const { x, z } = squareToPosition(flash.square)

  useEffect(() => () => barMat.dispose(), [barMat])

  useFrame(() => {
    const g = group.current
    if (!g || done.current) return
    const t = Math.min(1, Math.max(0, (performance.now() - flash.startedAt) / flash.durationMs))
    const e = 1 - Math.pow(1 - t, 3)
    g.scale.setScalar(0.99 + 0.5 * e)
    barMat.opacity = 0.95 * (1 - t) * (1 - t)
    if (t >= 1) {
      done.current = true
      removeFlash(flash.id)
    }
  })

  const h = 0.5
  return (
    <group ref={group} position={[x, 0.036, z]}>
      <mesh position={[0, 0, -h]} material={barMat}>
        <boxGeometry args={[1.06, 0.02, 0.085]} />
      </mesh>
      <mesh position={[0, 0, h]} material={barMat}>
        <boxGeometry args={[1.06, 0.02, 0.085]} />
      </mesh>
      <mesh position={[-h, 0, 0]} material={barMat}>
        <boxGeometry args={[0.085, 0.02, 1.06]} />
      </mesh>
      <mesh position={[h, 0, 0]} material={barMat}>
        <boxGeometry args={[0.085, 0.02, 1.06]} />
      </mesh>
    </group>
  )
}

export function Flashes() {
  const flashes = useGame((s) => s.flashes)
  return (
    <group>
      {flashes.map((f) => (
        <FlashRing key={f.id} flash={f} />
      ))}
    </group>
  )
}
