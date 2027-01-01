import { unlockSfx } from './sfx'
import { getVideo, primeVideos } from '../memes/videoPool'

/**
 * Audio can only start inside a user gesture. We prime on the Start button and
 * keep track of whether a clip had to fall back to muted playback.
 */
export const audioState = {
  primed: false,
  /** True when a clip tried to play with sound but the browser blocked it. */
  soundBlocked: false,
}

export function unlockAudio(opts: { prime?: boolean } = {}): void {
  unlockSfx()
  if (opts.prime && !audioState.primed) {
    audioState.primed = true
    primeVideos()
  }
  if (audioState.soundBlocked) {
    audioState.soundBlocked = false
    const v = getVideo()
    if (v.src) {
      v.muted = false
      const p = v.play()
      if (p && typeof p.catch === 'function') p.catch(() => {})
    }
  }
}
