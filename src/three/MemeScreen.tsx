import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame } from '../game/store'
import { bridge } from '../game/testBridge'
import { audioState } from '../audio/unlock'
import { getCaptionTexture } from '../memes/captionTexture'
import { DECK_COLORS } from '../memes/manifest'
import { getSources, getVideo, getVideoTexture, invalidatePrime } from '../memes/videoPool'
import { squareToPosition } from './coords'

/** While a clip plays, the display is drawn 20% larger than the tile. */
export const MEME_SCALE = 1.2

/**
 * The square-sized "meme screen": a flat video plane sitting just above the
 * affected tile, inside a dark bezel. Because it is real 3D geometry it stays
 * glued to the square, and it is rotated to stay upright when the camera flips
 * to the other player's side.
 */
export function MemeScreen() {
  const active = useGame((s) => s.activeClip)
  const bottomColor = useGame((s) => s.bottomColor)
  const muted = useGame((s) => s.settings.muted)
  const stopClip = useGame((s) => s.stopClip)
  const clipFailed = useGame((s) => s.clipFailed)
  const setSoundBlocked = useGame((s) => s.setSoundBlocked)

  const seq = active?.seq ?? null

  // Playback: runs once per clip. Sources are tried in order (webm -> mp4);
  // an autoplay-with-sound refusal falls back to muted playback plus a prompt.
  useEffect(() => {
    if (seq == null || !active || !active.clip) return
    const clip = active.clip
    const video = getVideo()
    const sources = getSources(clip)
    if (sources.length === 0) {
      clipFailed(seq)
      return
    }
    invalidatePrime()

    let disposed = false
    let idx = 0
    let activeIdx = -1

    const play = () => {
      if (disposed || activeIdx < 0) return
      const which = activeIdx
      const wantSound = !useGame.getState().settings.muted
      video.muted = !wantSound
      video.volume = Math.min(1, Math.max(0, clip.volume ?? 0.85))
      let p: Promise<void> | undefined
      try {
        p = video.play()
      } catch {
        fail(which)
        return
      }
      if (!p || typeof p.then !== 'function') return
      p.catch((err: unknown) => {
        if (disposed || which !== activeIdx) return
        const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : ''
        if (name === 'NotAllowedError') {
          if (!video.muted) {
            // Sound blocked by autoplay policy: show the clip muted and ask for a tap.
            audioState.soundBlocked = true
            setSoundBlocked(true)
            video.muted = true
            try {
              const p2 = video.play()
              if (p2 && typeof p2.catch === 'function') p2.catch(() => fail(which))
            } catch {
              fail(which)
            }
            return
          }
          fail(which)
          return
        }
        if (name === 'AbortError') return
        fail(which)
      })
    }

    const fail = (which: number) => {
      if (disposed || which !== activeIdx) return
      activeIdx = -1
      idx += 1
      load()
    }

    const load = () => {
      if (disposed) return
      if (idx >= sources.length) {
        clipFailed(seq)
        return
      }
      activeIdx = idx
      video.src = sources[idx].url
      video.load()
      play()
    }

    const onEnded = () => {
      if (activeIdx >= 0 && useGame.getState().activeClip?.seq === seq) stopClip(seq)
    }
    const onError = () => {
      if (activeIdx >= 0) fail(activeIdx)
    }

    video.addEventListener('ended', onEnded)
    video.addEventListener('error', onError)
    load()

    return () => {
      disposed = true
      video.removeEventListener('ended', onEnded)
      video.removeEventListener('error', onError)
      video.pause()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq])

  // Mute toggle while a clip is playing.
  useEffect(() => {
    if (!active || !active.clip || active.failed) return
    const v = getVideo()
    if (muted) {
      v.muted = true
    } else if (!v.paused) {
      v.muted = false
    } else if (v.src) {
      v.muted = false
      void v.play().catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muted])

  // Pop to 120% of the tile while a clip plays (eased) so the meme reads clearly.
  const groupRef = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    const g = groupRef.current
    if (!g) {
      bridge.memeScale = null
      return
    }
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 18)
    const next = g.scale.x + (MEME_SCALE - g.scale.x) * k
    const s = Math.abs(MEME_SCALE - next) < 0.002 ? MEME_SCALE : next
    g.scale.setScalar(s)
    bridge.memeScale = s
  })

  if (!active) return null

  const { x, z } = squareToPosition(active.square)
  const rotY = bottomColor === 'b' ? Math.PI : 0
  const showVideo = !!active.clip && !active.failed
  const texture = showVideo ? getVideoTexture() : null

  return (
    <group ref={groupRef} position={[x, 0.081, z]} rotation={[0, rotY, 0]}>
      {/* Bezel (1.09 at rest → 1.31 once popped to 120%) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[1.09, 1.09]} />
        <meshBasicMaterial color="#140d09" toneMapped={false} />
      </mesh>
      {/* Inner rim highlight */}
      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}>
        <planeGeometry args={[1.05, 1.05]} />
        <meshBasicMaterial color={DECK_COLORS[active.deck]} toneMapped={false} />
      </mesh>
      {/* Screen: video or caption card — exactly one tile at rest, so at MEME_SCALE (1.2) the
          clip itself fills 120% of the square (20% bigger than the tile while the meme plays). */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={6}>
        <planeGeometry args={[1, 1]} />
        {showVideo && texture ? (
          <meshBasicMaterial map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial map={getCaptionTexture(active.deck, active.caption)} toneMapped={false} />
        )}
      </mesh>
    </group>
  )
}
