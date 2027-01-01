import { describe, expect, it } from 'vitest'
import type { MemeClip, MemeManifest } from '../game/types'
import { DECK_CAPTIONS, pickClipFor } from './manifest'

const clip = (id: string): MemeClip => ({
  id,
  mp4: `memes/capture/${id}.mp4`,
  webm: `memes/capture/${id}.webm`,
  durationMs: 2400,
  caption: `CAPTION ${id}`,
})

const manifest: MemeManifest = {
  version: 1,
  decks: {
    capture: [clip('cap-1'), clip('cap-2'), clip('cap-3')],
    check: [clip('check-1')],
  },
  squareOverrides: {
    d5: { capture: ['cap-3'] },
    e4: { capture: ['does-not-exist'] },
  },
}

describe('pickClipFor', () => {
  it('picks from the event deck using the provided rng', () => {
    expect(pickClipFor(manifest, 'capture', 'd4', undefined, () => 0)?.clip?.id).toBe('cap-1')
    expect(pickClipFor(manifest, 'capture', 'd4', undefined, () => 0.99)?.clip?.id).toBe('cap-3')
  })

  it('prefers a per-square override when present', () => {
    expect(pickClipFor(manifest, 'capture', 'd5', undefined, () => 0)?.clip?.id).toBe('cap-3')
  })

  it('ignores overrides that point at unknown clips', () => {
    expect(pickClipFor(manifest, 'capture', 'e4', undefined, () => 0)?.clip?.id).toBe('cap-1')
  })

  it('avoids repeating the previous clip when there is an alternative', () => {
    // With last = cap-1 the pool becomes [cap-2, cap-3]
    expect(pickClipFor(manifest, 'capture', 'd4', 'cap-1', () => 0)?.clip?.id).toBe('cap-2')
    // Single-clip decks are allowed to repeat.
    expect(pickClipFor(manifest, 'check', 'e1', 'check-1', () => 0)?.clip?.id).toBe('check-1')
    // Override deck of one clip also repeats rather than falling back.
    expect(pickClipFor(manifest, 'capture', 'd5', 'cap-3', () => 0)?.clip?.id).toBe('cap-3')
  })

  it('falls back to a deterministic pop-art caption when the deck has no clips', () => {
    const a = pickClipFor(null, 'checkmate', 'e1', undefined)
    const b = pickClipFor({ version: 1, decks: {} }, 'checkmate', 'e1', undefined)
    expect(a.clip).toBeNull()
    expect(a.caption).toBe(b.caption)
    expect(DECK_CAPTIONS.checkmate).toContain(a.caption)
  })

  it('uses the clip caption when it has one', () => {
    expect(pickClipFor(manifest, 'capture', 'd4', undefined, () => 0).caption).toBe('CAPTION cap-1')
  })

  it('discards clips longer than 6.5 seconds (deck and square overrides)', () => {
    const exact: MemeClip = { ...clip('cap-exact'), durationMs: 6500 }
    const tooLong: MemeClip = { ...clip('cap-long'), durationMs: 6501 }
    const m: MemeManifest = {
      version: 1,
      decks: { capture: [tooLong, exact] },
      squareOverrides: { d5: { capture: ['cap-long'] } },
    }
    expect(pickClipFor(m, 'capture', 'd4', undefined, () => 0).clip?.id).toBe('cap-exact')
    // An override that points at a discarded clip is ignored and the deck is used instead.
    expect(pickClipFor(m, 'capture', 'd5', undefined, () => 0).clip?.id).toBe('cap-exact')

    const onlyLong: MemeManifest = { version: 1, decks: { capture: [tooLong] }, squareOverrides: {} }
    const pick = pickClipFor(onlyLong, 'capture', 'd4', undefined, () => 0)
    expect(pick.clip).toBeNull()
    expect(DECK_CAPTIONS.capture).toContain(pick.caption)
  })
})
