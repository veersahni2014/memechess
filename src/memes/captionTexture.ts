import * as THREE from 'three'
import type { Deck } from '../game/types'
import { DECK_COLORS } from './manifest'

/**
 * Pop-art caption cards, drawn on a canvas. Used when:
 *  - no clip is available for a deck (manifest missing / deck empty), or
 *  - every video source failed to load.
 */
const cache = new Map<string, THREE.CanvasTexture>()

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, points: number): void {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i * Math.PI) / points - Math.PI / 2
    const x = cx + Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line)
      line = w
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

export function getCaptionTexture(deck: Deck, caption: string): THREE.CanvasTexture {
  const key = `${deck}|${caption}`
  const hit = cache.get(key)
  if (hit) return hit

  const S = 512
  const canvas = document.createElement('canvas')
  canvas.width = S
  canvas.height = S
  const ctx = canvas.getContext('2d')!

  // Burst background in the deck's colour.
  ctx.fillStyle = DECK_COLORS[deck]
  ctx.fillRect(0, 0, S, S)
  ctx.save()
  ctx.translate(S / 2, S / 2)
  ctx.fillStyle = 'rgba(255, 248, 234, 0.24)'
  for (let i = 0; i < 16; i += 2) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, S, (i * Math.PI) / 8, ((i + 1) * Math.PI) / 8)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // Halftone dots in two corners.
  ctx.fillStyle = 'rgba(23, 17, 13, 0.2)'
  for (let y = 26; y < 150; y += 22) {
    for (let x = 26; x < 150; x += 22) {
      if ((x + y) % 44 === 0) {
        ctx.beginPath()
        ctx.arc(x, y, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  for (let y = S - 140; y < S; y += 22) {
    for (let x = S - 150; x < S; x += 22) {
      if ((x + y) % 44 === 0) {
        ctx.beginPath()
        ctx.arc(x, y, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // Thick comic border.
  ctx.lineWidth = 26
  ctx.strokeStyle = '#17110d'
  ctx.strokeRect(13, 13, S - 26, S - 26)

  // Caption with heavy outline, auto-fitted.
  const maxW = S - 110
  let fontSize = 142
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.lineJoin = 'round'
  let lines: string[] = []
  for (; fontSize >= 44; fontSize -= 6) {
    ctx.font = `900 ${fontSize}px Impact, "Arial Black", "Haettenschweiler", sans-serif`
    lines = wrapLines(ctx, caption, maxW)
    const fitsWidth = lines.every((l) => ctx.measureText(l).width <= maxW)
    if (lines.length <= 3 && fitsWidth) break
  }
  const lineH = fontSize * 1.02
  const startY = S / 2 - (lines.length * lineH) / 2 + fontSize * 0.8

  // Drop shadow
  ctx.fillStyle = '#17110d'
  lines.forEach((l, i) => ctx.fillText(l, S / 2 + 9, startY + i * lineH + 12))
  // Outline
  ctx.lineWidth = Math.max(8, fontSize * 0.16)
  ctx.strokeStyle = '#17110d'
  lines.forEach((l, i) => ctx.strokeText(l, S / 2, startY + i * lineH))
  // Fill
  ctx.fillStyle = '#fff8ea'
  lines.forEach((l, i) => ctx.fillText(l, S / 2, startY + i * lineH))

  // Sparkles
  ctx.fillStyle = '#fff8ea'
  star(ctx, 74, 82, 30, 12, 5)
  star(ctx, S - 78, S - 86, 30, 12, 5)
  ctx.fillStyle = '#17110d'
  star(ctx, S - 72, 84, 18, 7, 4)
  star(ctx, 78, S - 82, 18, 7, 4)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  cache.set(key, tex)
  return tex
}
