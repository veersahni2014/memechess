import * as THREE from 'three'
import type { MemeClip } from '../game/types'
import { getManifest } from './manifest'

/**
 * One hidden <video> element feeds a single THREE.VideoTexture.
 * Only one clip ever plays at a time, so a pool of one is all we need.
 */
let video: HTMLVideoElement | null = null
let texture: THREE.VideoTexture | null = null
let container: HTMLDivElement | null = null
let primeRun = 0

export function getVideo(): HTMLVideoElement {
  if (!video) {
    const el = document.createElement('video')
    el.playsInline = true
    el.setAttribute('playsinline', '')
    el.setAttribute('webkit-playsinline', '')
    el.preload = 'auto'
    el.muted = true
    el.loop = false
    el.width = 512
    el.height = 512
    el.className = 'meme-video-pool'
    container = document.createElement('div')
    container.className = 'meme-video-pool-wrap'
    container.setAttribute('aria-hidden', 'true')
    container.appendChild(el)
    document.body.appendChild(container)
    video = el
  }
  return video
}

export function getVideoTexture(): THREE.VideoTexture {
  if (!texture) {
    texture = new THREE.VideoTexture(getVideo())
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = false
  }
  return texture
}

/** Manifest paths are relative to the site base so the build can be hosted under a sub-path. */
export function resolveAssetUrl(url: string): string {
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url
  return `${import.meta.env.BASE_URL}${url.replace(/^\.?\//, '')}`
}

/** Browsers can be picky about codecs, so we probe and return candidates in preference order. */
export function getSources(clip: MemeClip): { url: string; kind: 'webm' | 'mp4' }[] {
  const v = getVideo()
  const canWebm = v.canPlayType('video/webm; codecs="vp9, opus"') !== ''
  const canMp4 = v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"') !== ''
  const webm = clip.webm ? { url: resolveAssetUrl(clip.webm), kind: 'webm' as const } : null
  const mp4 = clip.mp4 ? { url: resolveAssetUrl(clip.mp4), kind: 'mp4' as const } : null
  const out: { url: string; kind: 'webm' | 'mp4' }[] = []
  if (canWebm && webm) out.push(webm)
  if (canMp4 && mp4) out.push(mp4)
  // Last resort: try whatever URLs exist even if the browser did not advertise support.
  if (webm && !out.some((s) => s.url === webm.url)) out.push(webm)
  if (mp4 && !out.some((s) => s.url === mp4.url)) out.push(mp4)
  return out
}

function firstClip(): MemeClip | null {
  const m = getManifest()
  if (!m?.decks) return null
  const order: (keyof typeof m.decks)[] = ['capture', 'check', 'castle', 'promotion']
  for (const deck of order) {
    const clip = m.decks[deck]?.find((c) => c && (c.mp4 || c.webm))
    if (clip) return clip
  }
  return null
}

/**
 * Warm up the video element inside a user gesture so later programmatic
 * unmuted playback (triggered by a bot move, for example) is allowed.
 * On iOS Safari this is what makes sound-on-clip work at all.
 */
export function primeVideos(): void {
  const clip = firstClip()
  if (!clip) return
  const v = getVideo()
  const src = getSources(clip)[0]
  if (!src) return
  const run = ++primeRun
  try {
    v.muted = true
    if (v.dataset.primed !== src.url) {
      v.dataset.primed = src.url
      v.src = src.url
      v.load()
    }
    const p = v.play()
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (run !== primeRun) return
        try {
          v.pause()
          v.currentTime = 0
        } catch {
          /* ignore */
        }
      }).catch(() => {
        /* priming is best-effort */
      })
    }
  } catch {
    /* priming is best-effort */
  }
}

/** Call when a real clip starts so a pending prime() cannot pause it. */
export function invalidatePrime(): void {
  primeRun += 1
}

/** Stop and unload whatever the hidden video is holding. */
export function unloadVideo(): void {
  primeRun += 1
  if (!video) return
  try {
    video.pause()
    video.removeAttribute('src')
    video.load()
  } catch {
    /* ignore */
  }
}
