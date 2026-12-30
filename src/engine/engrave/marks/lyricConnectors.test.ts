import { describe, it, expect } from 'vitest'
import { LYRIC_HELD_LINE, LYRIC_HYPHEN, heldLineIn, hyphensIn as hyphensBy } from './lyricConnectors'
import { LYRIC_HYPHEN_RULES } from './lyricHyphenPlaces'

const hyphensIn = (left: number, right: number, resumed?: { edge: number }) =>
  hyphensBy(LYRIC_HYPHEN_RULES.gould, left, right, [], resumed)
const middles = (hs: { x: number; length: number }[]) => hs.map(h => h.x + h.length / 2)

describe('hyphensIn', () => {
  it('⭐ one, in the middle; more as the gap grows — as many as Gould draws', () => {
    expect(middles(hyphensIn(10, 14))).toEqual([12])
    expect([6.8, 8.5, 12.3].map(gap => hyphensIn(0, gap).length)).toEqual([1, 1, 2])
    expect(middles(hyphensIn(0, 12)).map(x => +x.toFixed(6))).toEqual([3, 9])
  })

  it('⭐ shrinks where there is little room, and goes where there is none', () => {
    expect(hyphensIn(0, 1.1)[0].length, 'Gould at her tightest').toBeCloseTo(LYRIC_HYPHEN.length)
    expect(hyphensIn(0, 0.9)[0].length, 'shorter, with the same air').toBeCloseTo(0.5)
    expect(hyphensIn(0, 0.5)[0].length).toBeCloseTo(LYRIC_HYPHEN.minLength)
    expect(hyphensIn(0, 0.4)).toEqual([])
    expect(hyphensIn(0, -2)).toEqual([])
  })

  it('⭐ opening a system: just before the syllable when there is no room after the clef, ⛔ never off the staff', () => {
    expect(middles(hyphensIn(5, 9, { edge: 0 })), 'room: in the middle, as anywhere').toEqual([7])
    expect(middles(hyphensIn(5, 4, { edge: 0 }))[0]).toBeCloseTo(4 - 0.55)
    expect(hyphensIn(5, 0.2, { edge: 0 })).toEqual([])
  })
})

describe('heldLineIn', () => {
  it('⭐ none where the word already fills its notes', () => {
    expect(heldLineIn(3, 8)).toEqual({ x0: 3, x1: 8 })
    expect(heldLineIn(3, 3 + LYRIC_HELD_LINE.minLength / 2)).toBeNull()
    expect(heldLineIn(3, 1)).toBeNull()
  })
})
