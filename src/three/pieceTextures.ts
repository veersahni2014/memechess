import { useEffect, useState } from 'react'
import * as THREE from 'three'
import type { Color, PieceSymbol } from '../game/types'

/** World-space size of one piece sprite (the tile is 1 × 1). */
export const PIECE_SPRITE_SIZE = 0.99
/** Sprites lie flat just above the meme screen so a ghosted piece stays visible over a playing clip. */
export const PIECE_SPRITE_Y = 0.09

export type PieceTextureKey = `${Color}${PieceSymbol}`

const KEYS: PieceTextureKey[] = []
for (const c of ['w', 'b'] as Color[]) {
  for (const t of ['p', 'n', 'b', 'r', 'q', 'k'] as PieceSymbol[]) KEYS.push(`${c}${t}`)
}

let cache: Record<PieceTextureKey, THREE.Texture> | null = null
let pending: Promise<Record<PieceTextureKey, THREE.Texture>> | null = null

function loadAll(): Promise<Record<PieceTextureKey, THREE.Texture>> {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    const loader = new THREE.TextureLoader()
    pending = Promise.all(
      KEYS.map(
        (key) =>
          new Promise<[PieceTextureKey, THREE.Texture]>((resolve, reject) => {
            loader.load(
              `${import.meta.env.BASE_URL}pieces/${key}.png`,
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace
                tex.anisotropy = 8
                tex.minFilter = THREE.LinearMipmapLinearFilter
                tex.magFilter = THREE.LinearFilter
                resolve([key, tex])
              },
              undefined,
              () => reject(new Error(`piece texture failed to load: ${key}`)),
            )
          }),
      ),
    ).then((entries) => {
      cache = Object.fromEntries(entries) as Record<PieceTextureKey, THREE.Texture>
      return cache
    })
  }
  return pending
}

/**
 * Loads the 12 flat piece sprites (chess.com-style classic set, see public/pieces/CREDITS.md) once
 * and shares them between every piece. Returns null until they are ready.
 */
export function usePieceTextures(): Record<PieceTextureKey, THREE.Texture> | null {
  const [textures, setTextures] = useState<Record<PieceTextureKey, THREE.Texture> | null>(cache)
  useEffect(() => {
    let alive = true
    loadAll()
      .then((t) => {
        if (alive) setTextures(t)
      })
      .catch((err) => console.warn('[pieces] sprite textures unavailable', err))
    return () => {
      alive = false
    }
  }, [])
  return textures
}
