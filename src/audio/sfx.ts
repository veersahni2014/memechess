import type { SfxName } from '../game/types'

/**
 * Tiny synthesised sound effects (WebAudio, no asset files).
 * Master volume is also how mute is implemented; video audio is muted separately.
 */
let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let muted = false

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    try {
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      master.connect(ctx.destination)
    } catch {
      return null
    }
  }
  return ctx
}

/** Call from a user gesture. Also creates the context if needed. */
export function unlockSfx(): void {
  const c = ensureCtx()
  if (c && c.state === 'suspended') {
    void c.resume().catch(() => {})
  }
}

export function setSfxMuted(m: boolean): void {
  muted = m
  if (master && ctx) {
    master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.012)
  }
}

function tone(
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; slideTo?: number } = {},
): void {
  const c = ctx
  const m = master
  if (!c || !m) return
  const t0 = c.currentTime + start
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = opts.type ?? 'triangle'
  osc.frequency.setValueAtTime(freq, t0)
  if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + dur)
  const peak = opts.gain ?? 0.14
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  g.connect(m)
  osc.start(t0)
  osc.stop(t0 + dur + 0.04)
}

function noise(start: number, dur: number, gain = 0.1, freq = 1800): void {
  const c = ctx
  const m = master
  if (!c || !m) return
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const t0 = c.currentTime + start
  const src = c.createBufferSource()
  src.buffer = noiseBuffer
  const filt = c.createBiquadFilter()
  filt.type = 'lowpass'
  filt.frequency.value = freq
  const g = c.createGain()
  g.gain.setValueAtTime(gain, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(filt)
  filt.connect(g)
  g.connect(m)
  src.start(t0)
  src.stop(t0 + dur + 0.03)
}

export function playSfx(name: SfxName): void {
  if (muted) return
  const c = ensureCtx()
  if (!c) return
  if (c.state === 'suspended') void c.resume().catch(() => {})

  switch (name) {
    case 'select':
      tone(720, 0, 0.045, { type: 'square', gain: 0.028 })
      break
    case 'move':
      tone(210, 0, 0.085, { type: 'triangle', gain: 0.15, slideTo: 120 })
      noise(0, 0.045, 0.07, 1100)
      break
    case 'capture':
      tone(330, 0, 0.16, { type: 'square', gain: 0.085, slideTo: 70 })
      tone(180, 0.03, 0.12, { gain: 0.13, slideTo: 80 })
      noise(0, 0.11, 0.13, 2400)
      break
    case 'castle':
      tone(205, 0, 0.075, { gain: 0.14, slideTo: 125 })
      noise(0, 0.04, 0.06, 1200)
      tone(215, 0.12, 0.08, { gain: 0.14, slideTo: 125 })
      noise(0.12, 0.04, 0.06, 1200)
      break
    case 'check':
      tone(880, 0, 0.1, { type: 'square', gain: 0.05 })
      tone(1108, 0.12, 0.13, { type: 'square', gain: 0.05 })
      break
    case 'promotion':
      tone(660, 0, 0.16, { type: 'sine', gain: 0.09 })
      tone(880, 0.07, 0.16, { type: 'sine', gain: 0.09 })
      tone(1320, 0.14, 0.22, { type: 'sine', gain: 0.08 })
      break
    case 'checkmate':
      // Little victory fanfare; the clip's own audio carries most of the moment.
      ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.24, { type: 'triangle', gain: 0.1 }))
      tone(1318.5, 0.46, 0.42, { type: 'triangle', gain: 0.1 })
      break
    case 'draw':
      tone(440, 0, 0.16, { type: 'triangle', gain: 0.09 })
      tone(440, 0.2, 0.24, { type: 'triangle', gain: 0.09 })
      break
    case 'illegal':
      tone(140, 0, 0.12, { type: 'sine', gain: 0.12, slideTo: 85 })
      break
    case 'ui':
      tone(540, 0, 0.04, { type: 'square', gain: 0.028 })
      break
  }
}
