import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { useGame } from '../game/store'
import { bridge } from '../game/testBridge'
import { squareToPosition } from './coords'
import { BoardLayer } from './BoardLayer'
import { Pieces } from './Pieces'
import { MemeScreen } from './MemeScreen'
import { Flashes } from './Flashes'

/** Soft studio reflections so the turned wooden pieces read nicely. */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const rt = pmrem.fromScene(room, 0.04)
    scene.environment = rt.texture
    scene.environmentIntensity = 0.42
    return () => {
      scene.environment = null
      rt.dispose()
      pmrem.dispose()
      room.dispose()
    }
  }, [gl, scene])
  return null
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.16} color="#ffe9d2" />
      <hemisphereLight args={['#ffe2bd', '#2a170e', 0.26]} />
      <directionalLight
        position={[5.5, 13, 6.5]}
        intensity={2.0}
        color="#ffdcb0"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={7.5}
        shadow-camera-bottom={-7.5}
        shadow-camera-near={1}
        shadow-camera-far={32}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[-7, 8, -5]} intensity={0.45} color="#ffc999" />
      <pointLight position={[0, 6.5, 2]} intensity={8} distance={20} decay={2} color="#ffd6ad" />
    </>
  )
}

/**
 * Top-down camera (straight down on the board, narrow 24° lens so it reads like a 2D board).
 * Flipping sides spins the view 180°: the camera's up vector rotates while the pieces
 * counter-rotate to stay upright on screen — exactly how a chess.com board flip feels.
 */
function CameraRig() {
  const bottomColor = useGame((s) => s.bottomColor)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)

  // Debug / e2e helper: project a square's centre to viewport pixels.
  useEffect(() => {
    const v = new THREE.Vector3()
    bridge.project = (square: string) => {
      const { x, z } = squareToPosition(square as Parameters<typeof squareToPosition>[0])
      v.set(x, 0.02, z).project(camera)
      const rect = gl.domElement.getBoundingClientRect()
      return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height }
    }
    return () => {
      bridge.project = null
      bridge.camera = null
    }
  }, [camera, gl])

  const target = useMemo(() => new THREE.Vector3(0, 0.02, 0), [])
  const up = useMemo(() => new THREE.Vector3(0, 0, -1), [])
  // Flip transition: current azimuth, start/end azimuth, start time.
  const flip = useRef({ current: 0, from: 0, to: 0, start: 0, ready: false })

  const aspect = size.width / Math.max(1, size.height)
  const FOV = 24
  // Layout-aware fit, so the board is never covered by the HUD:
  //  - rail mode (landscape, width ≥ 860, height > 560): the White/Black capture cards sit in a
  //    left rail; the board is centred and stays clear of it on both sides.
  //  - top-row mode (portrait / narrow / short windows): the cards sit in a row under the status
  //    chip; the board is fitted between that row and the footer and shifted down to centre it there.
  const topRow = aspect <= 1 || size.width < 860 || size.height <= 560
  let need: number
  let shiftPx: number
  if (topRow) {
    const topReserve = size.height <= 560 ? 128 : 190
    const bottomReserve = size.height <= 560 ? 8 : 92
    const availH = Math.max(160, size.height - topReserve - bottomReserve)
    need = Math.max((4.78 * size.height) / (0.96 * availH), 4.78 / (0.94 * aspect))
    shiftPx = (topReserve - bottomReserve) / 2
  } else {
    const rail = 224
    const availH = Math.max(160, size.height - 144)
    need = Math.max((4.78 * size.height) / (0.96 * availH), (4.78 * size.height) / Math.max(1, size.width - 2 * rail))
    shiftPx = 0
  }
  const radius = need / Math.tan(THREE.MathUtils.degToRad(FOV) / 2)

  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    if (cam.isPerspectiveCamera) {
      cam.fov = FOV
      cam.near = 0.5
      cam.far = Math.max(160, radius * 2 + 20)
      cam.updateProjectionMatrix()
    }
  }, [camera, radius])

  useFrame(() => {
    const targetAz = bottomColor === 'b' ? Math.PI : 0
    const now = performance.now()
    const f = flip.current
    const TAU = Math.PI * 2
    const normalizedTo = ((f.to % TAU) + TAU) % TAU
    const normalizedTarget = ((targetAz % TAU) + TAU) % TAU
    if (!f.ready) {
      // Snap to the starting side on first frame (no animation on game start).
      f.ready = true
      f.current = targetAz
      f.from = targetAz
      f.to = targetAz
      f.start = now
    } else if (Math.abs(normalizedTarget - normalizedTo) > 0.0001) {
      // Start a new 180-degree spin from wherever we are right now.
      const from = f.current
      const diff = Math.atan2(Math.sin(targetAz - from), Math.cos(targetAz - from))
      f.from = from
      f.to = from + diff
      f.start = now
    }
    const FLIP_MS = 850
    const p = Math.min(1, Math.max(0, (now - f.start) / FLIP_MS))
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
    f.current = f.from + (f.to - f.from) * e
    bridge.camera = { azimuth: f.current, progress: p, targetAzimuth: targetAz, topDown: true }

    // Tiny push-in/out mid-spin so the flip has some life.
    const r = radius * (1 + 0.035 * Math.sin(Math.PI * p))
    up.set(-Math.sin(f.current), 0, -Math.cos(f.current))
    // Layout shift (top-row modes) slides the look target along screen-up so the board is centred
    // between the cards and the footer. It fades to 0 mid-spin so the board never orbits off-centre.
    const shift = ((shiftPx * 2 * need) / Math.max(1, size.height)) * (1 - Math.sin(Math.PI * p))
    target.set(up.x * shift, 0.02, up.z * shift)
    camera.position.set(target.x, target.y + r, target.z)
    camera.up.copy(up)
    camera.lookAt(target)
  })

  return null
}

export function BoardCanvas() {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: 24, near: 0.5, far: 200, position: [0, 32, 0] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.94
      }}
    >
      <color attach="background" args={['#190f0a']} />
      <StudioEnvironment />
      <Lights />
      <CameraRig />
      <BoardLayer />
      <Flashes />
      <MemeScreen />
      <Pieces />
    </Canvas>
  )
}
