import type { Deck, MemeClip, MemeManifest, Square } from '../game/types'

export const DECKS: Deck[] = ['capture', 'check', 'castle', 'enPassant', 'promotion', 'checkmate', 'result']

export const DECK_LABELS: Record<Deck, string> = {
  capture: 'Capture',
  check: 'Check',
  castle: 'Castling',
  enPassant: 'En passant',
  promotion: 'Promotion',
  checkmate: 'Checkmate',
  result: 'Draw',
}

/** Last-resort pop-art captions, used when no clip is available or playback fails. */
export const DECK_CAPTIONS: Record<Deck, string[]> = {
  capture: ['BONK!', 'OOF!', 'GOTCHA!', 'YEET!', 'CHOMP!'],
  check: ['UH OH!', 'RUN!', 'DANGER!', 'NOT LIKE THIS!'],
  castle: ['SWAP!', 'SCOOT!', 'TUCK IN!'],
  enPassant: ['SNEAK!', 'PSYCH!', 'GOTCHA!'],
  promotion: ['UPGRADE!', 'GLOW UP!', 'LEVEL UP!'],
  checkmate: ['CHECKMATE!', 'GG!', "IT'S OVER!", 'KING DOWN!'],
  result: ['DRAW!', 'NOBODY WINS!', 'TIE!', 'SHARED CROWN?'],
}

export const DECK_COLORS: Record<Deck, string> = {
  capture: '#ff6a3d',
  check: '#ff2d55',
  castle: '#ffd23f',
  enPassant: '#ffb020',
  promotion: '#3fd8ff',
  checkmate: '#ffd23f',
  result: '#c49bff',
}

let manifest: MemeManifest | null = null
let loadPromise: Promise<MemeManifest | null> | null = null

export function getManifest(): MemeManifest | null {
  return manifest
}

/** Used by tests to inject a manifest. */
export function setManifestForTests(m: MemeManifest | null): void {
  manifest = m
}

export function manifestUrl(): string {
  return `${import.meta.env.BASE_URL}memes/manifest.json`
}

export function loadManifest(): Promise<MemeManifest | null> {
  if (!loadPromise) {
    loadPromise = fetch(manifestUrl(), { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`manifest request failed (${res.status})`)
        return res.json() as Promise<MemeManifest>
      })
      .then((m) => {
        if (!m || typeof m !== 'object' || !m.decks || typeof m.decks !== 'object') {
          throw new Error('manifest has no decks')
        }
        manifest = m
        return m
      })
      .catch((err) => {
        console.warn('[memes] clip manifest unavailable — caption cards will be used.', err)
        manifest = null
        return null
      })
  }
  return loadPromise
}

export interface ClipChoice {
  clip: MemeClip | null
  caption: string
}

function captionFor(deck: Deck, square: string): string {
  const list = DECK_CAPTIONS[deck]
  // Deterministic per square + deck so the board feels consistent between sessions.
  let hash = 0
  for (const ch of `${square}:${deck}`) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return list[hash % list.length]
}

/** Clips longer than this are discarded: never selected at runtime, never written to the manifest. */
export const MAX_CLIP_MS = 6500

function deckClips(m: MemeManifest | null, deck: Deck): MemeClip[] {
  const list = m?.decks?.[deck]
  if (!Array.isArray(list)) return []
  return list.filter(
    (c) =>
      c &&
      typeof c.id === 'string' &&
      (c.mp4 || c.webm) &&
      !(typeof c.durationMs === 'number' && c.durationMs > MAX_CLIP_MS),
  )
}

/**
 * Selection order: per-square override (if present) -> event deck.
 * Avoids repeating the previous clip when there is an alternative.
 */
export function pickClipFor(
  m: MemeManifest | null,
  deck: Deck,
  square: Square,
  lastClipId: string | undefined,
  rng: () => number = Math.random,
): ClipChoice {
  const all = deckClips(m, deck)
  const overrideIds = m?.squareOverrides?.[square]?.[deck]
  let candidates = all
  if (Array.isArray(overrideIds) && overrideIds.length > 0) {
    const mined = overrideIds
      .map((id) => all.find((c) => c.id === id))
      .filter((c): c is MemeClip => !!c)
    if (mined.length > 0) candidates = mined
  }
  if (candidates.length === 0) {
    return { clip: null, caption: captionFor(deck, square) }
  }
  let pool = candidates
  if (candidates.length > 1 && lastClipId) {
    const filtered = candidates.filter((c) => c.id !== lastClipId)
    if (filtered.length > 0) pool = filtered
  }
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)))
  const clip = pool[idx]
  return { clip, caption: clip.caption || captionFor(deck, square) }
}
