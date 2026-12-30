import { describe, expect, it } from 'vitest'
import type { ChordRest, Fraction } from '@/types/music'
import { fracAdd, fracCreate as frac } from '@/utils/fraction'
import { evenRuns, type PushedSpan } from './lyricEvenness'

/** A voice written as durations; a negative one is a rest. */
function voice(durations: Fraction[], voiceNumber: 0 | 1 = 0): ChordRest[] {
  let beat = frac(0, 1)
  return durations.map((d, i) => {
    const actualDuration = frac(Math.abs(d.num), d.den)
    const slot = { id: `${voiceNumber}${i}`, type: d.num < 0 ? 'rest' : 'chord', beat, actualDuration, voice: voiceNumber } as unknown as ChordRest
    beat = fracAdd(beat, actualDuration)
    return slot
  })
}
const Q = frac(1, 1), E = frac(1, 2), REST = frac(-1, 2)
const push = (from: Fraction, to: Fraction, length: number, staff = 0): PushedSpan => ({ staff, from, to, length })
const at = (rooms: ReturnType<typeof evenRuns>) => rooms.map(r => [r.from.num / r.from.den, r.length])

describe('equal notes beside a pushed one', () => {
  it('⭐ his report: com-ba pushes te co open, up to the ratio; the quarters are another run', () => {
    const asks = evenRuns(voice([Q, E, E, E, E, Q]), () => 0, [push(frac(1, 1), frac(3, 2), 4.2), push(frac(2, 1), frac(5, 2), 2)], 1.2)
    expect(at(asks)).toEqual([[1.5, 3.5], [2, 3.5], [2.5, 3.5]].map(([b, l]) => [b, expect.closeTo(l, 6)]))
    expect(asks.every(r => r.yields)).toBe(true)
  })

  it('1 = as wide as the widest', () => {
    expect(at(evenRuns(voice([E, E, E]), () => 0, [push(frac(0, 1), frac(1, 2), 5)], 1))).toEqual([[0.5, 5]])
  })

  it('⛔ a rest ends the run (the note before it still counts), and so does another duration', () => {
    const wide = [push(frac(0, 1), frac(1, 2), 5)]
    expect(evenRuns(voice([E, E, REST, E, E, E]), () => 0, wide, 1.2).map(r => r.from.num / r.from.den)).toEqual([0.5])
    expect(evenRuns(voice([E, E, Q, Q, Q]), () => 0, wide, 1.2).map(r => r.from.num / r.from.den)).toEqual([0.5])
  })

  it('a word held over two notes is shared between them', () => {
    expect(at(evenRuns(voice([E, E, E, E]), () => 0, [push(frac(0, 1), frac(1, 1), 8)], 1))).toEqual([[1, 4]])
  })

  it('⛔ another staff\'s words push nobody here', () => {
    expect(evenRuns(voice([E, E, E]), () => 0, [push(frac(0, 1), frac(1, 2), 5, 1)], 1.2)).toEqual([])
  })
})
