import { describe, expect, it } from 'vitest'
import { DIFFICULTY, DIFFICULTY_ORDER, parseUciBestMove } from './engine'
import manifest from '../../public/memes/manifest.json'

describe('parseUciBestMove', () => {
  it('parses quiet moves', () => {
    expect(parseUciBestMove('e2e4')).toEqual({ from: 'e2', to: 'e4', promotion: undefined })
  })
  it('parses promotions', () => {
    expect(parseUciBestMove('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' })
    expect(parseUciBestMove('a2b1n')).toEqual({ from: 'a2', to: 'b1', promotion: 'n' })
  })
  it('rejects garbage', () => {
    expect(parseUciBestMove('(none)')).toBeNull()
    expect(parseUciBestMove('0000')).toBeNull()
    expect(parseUciBestMove('z9z9')).toBeNull()
  })
})

describe('difficulty settings', () => {
  it('gets stronger and slower from easy to hard', () => {
    const cfgs = DIFFICULTY_ORDER.map((d) => DIFFICULTY[d])
    expect(cfgs.map((c) => c.skill)).toEqual([...cfgs.map((c) => c.skill)].sort((a, b) => a - b))
    expect(cfgs.map((c) => c.movetimeMs)).toEqual([...cfgs.map((c) => c.movetimeMs)].sort((a, b) => a - b))
    expect(new Set(cfgs.map((c) => c.skill)).size).toBe(3)
  })
})

describe('bundled clip manifest', () => {
  it('covers every deck with the planned number of real clips', () => {
    const expected: Record<string, number> = {
      capture: 7,
      check: 4,
      castle: 2,
      enPassant: 2,
      promotion: 3,
      checkmate: 4,
      result: 3,
    }
    for (const [deck, count] of Object.entries(expected)) {
      const list = (manifest.decks as Record<string, { id: string; mp4?: string; webm?: string; durationMs: number; license?: string; source?: string; author?: string }[]>)[deck]
      expect(list, deck).toHaveLength(count)
      for (const c of list) {
        expect(c.mp4, `${c.id} mp4`).toBeTruthy()
        expect(c.webm, `${c.id} webm`).toBeTruthy()
        expect(c.durationMs, `${c.id} duration`).toBeGreaterThanOrEqual(1500)
        expect(c.durationMs, `${c.id} duration`).toBeLessThanOrEqual(6500)
        expect(c.license, `${c.id} license`).toBeTruthy()
        expect(c.author, `${c.id} author`).toBeTruthy()
        expect(c.source, `${c.id} source`).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/)
      }
    }
  })

  it('has unique clip ids and square overrides that resolve', () => {
    const all = Object.values(manifest.decks).flat() as { id: string }[]
    const ids = all.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    const byDeck = manifest.decks as Record<string, { id: string }[]>
    for (const [square, decks] of Object.entries(manifest.squareOverrides || {})) {
      for (const [deck, clipIds] of Object.entries(decks as Record<string, string[]>)) {
        for (const id of clipIds) {
          expect(byDeck[deck]?.some((c) => c.id === id), `${square}/${deck}/${id}`).toBe(true)
        }
      }
    }
  })
})
