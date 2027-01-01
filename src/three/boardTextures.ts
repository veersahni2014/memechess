import * as THREE from 'three'

/** Small deterministic PRNG so the wood grain is identical on every load. */
function makeRng(seed: number): () => number {
  let s = (seed >>> 0) || 1
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

export interface WoodPalette {
  base: string
  light: string
  dark: string
  seed: number
  /** Number of wavy grain lines. */
  lines?: number
  /** Amplitude multiplier for the waves. */
  grain?: number
}

/**
 * Procedural wood-grain texture (256×256 canvas): tonal bands, wavy grain lines and fine pores.
 * Drawn at runtime, so the board needs no image assets.
 */
export function makeWoodTexture({ base, light, dark, seed, lines = 40, grain = 1 }: WoodPalette): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.CanvasTexture(canvas)
  const rnd = makeRng(seed)

  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)

  // Soft tonal bands so larger surfaces (the frame) read as planks rather than a flat colour.
  const bands = 6
  for (let b = 0; b < bands; b++) {
    const y = (b / bands) * size
    const g = ctx.createLinearGradient(0, y, 0, y + size / bands)
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.055)')
    g.addColorStop(0.5, 'rgba(0,0,0,0)')
    g.addColorStop(1, rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)')
    ctx.fillStyle = g
    ctx.fillRect(0, y, size, size / bands + 1)
  }

  // Wavy grain lines running left → right.
  for (let i = 0; i < lines; i++) {
    const y0 = rnd() * size
    const amp = (1 + rnd() * 5) * grain
    const freq = 0.006 + rnd() * 0.02
    const phase = rnd() * Math.PI * 2
    ctx.strokeStyle = rnd() > 0.45 ? dark : light
    ctx.globalAlpha = 0.06 + rnd() * 0.14
    ctx.lineWidth = 0.6 + rnd() * 2.4
    ctx.beginPath()
    for (let x = -4; x <= size + 4; x += 5) {
      const y =
        y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase * 1.9) * amp * 0.4
      if (x === -4) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // Fine dark pores along the grain.
  for (let i = 0; i < 90; i++) {
    const y = rnd() * size
    const x = rnd() * size
    const len = 6 + rnd() * 26
    ctx.strokeStyle = dark
    ctx.globalAlpha = 0.12 + rnd() * 0.16
    ctx.lineWidth = 0.6 + rnd() * 0.8
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + len, y + (rnd() - 0.5) * 1.6)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

/**
 * A single engraved-looking letter (canvas 128×128, transparent background) used for the
 * small rank/file coordinates printed in the corner of the edge squares.
 */
export function makeGlyphTexture(label: string, fill: string, shadow: string): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, size, size)
    ctx.font = '900 96px Impact, "Arial Black", "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = shadow
    ctx.fillText(label, size / 2 + 4, size / 2 + 7)
    ctx.fillStyle = fill
    ctx.fillText(label, size / 2, size / 2 + 3)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
