import { describe, it, expect } from 'vitest'
import { ScoreModel } from '@/engine/models/ScoreModel'
import { setHeld, setSyllable } from '@/engine/models/lyricOps'
import { fracCreate as frac } from '@/utils/fraction'
import { LYRIC_ROW } from './lyricRow'
import { STAFF_GAP_SPACES, SYSTEM_GAP_SPACES } from './staffStride'
import { WORD_ROOM, wordRoom, wordsReach } from './wordRoom'

/** Subject: `./wordRoom` — the extra room, px, that the words under a staff need. */
const ink = { above: 1.5, below: 0.5 }

/** Two staves, a bar per system. `low` / `high`: the octave of the upper staff's note / of the lower one's. */
function setup(low = 5, high = 4) {
  const model = new ScoreModel('words')
  model.addStaffBelow(0)
  model.addMeasure()
  const score = model.getScore()
  const add = (measure: number, octave: number, staff: number) =>
    model.addNote({ step: 'C', octave, duration: 'q', measure, beat: frac(0, 1), staff })!.id
  const [top, bottom] = [add(1, low, 0), add(1, high, 1)]
  const room = () => wordRoom(score, n => n - 1, ink)
  return { score, top, bottom, add, room }
}

describe('wordRoom', () => {
  it('⛔ nothing without words, however low the notes; nothing for one line over ordinary music', () => {
    const low = setup(3)
    expect(low.room().size).toBe(0)
    const plain = setup()
    setSyllable(plain.score, plain.top, 1, 'la', false)
    expect(plain.room().size).toBe(0)
  })

  it('⭐ a second line opens the gap under it, by exactly what it lacks', () => {
    const { score, top, room } = setup()
    setSyllable(score, top, 2, 'la', false)
    const needed = LYRIC_ROW.minBaselineSpaces + LYRIC_ROW.lineSpaces + ink.below + WORD_ROOM.clearToStaffSpaces
    expect(room().get(0)!.above).toEqual([0, expect.closeTo((needed - STAFF_GAP_SPACES) * 10)])
    expect(room().get(0)!.below).toBe(0)
    expect(room().has(1), 'the next system has no words').toBe(false)
  })

  it('a low note over the words, and a high one under them, each open it more', () => {
    const gap = (low: number, high: number) => {
      const { score, top, room } = setup(low, high)
      setSyllable(score, top, 1, 'la', false)
      return room().get(0)?.above[1] ?? 0
    }
    expect(gap(3, 4)).toBeGreaterThan(20)
    expect(gap(5, 6)).toBeGreaterThan(gap(5, 4))
    expect(gap(3, 6)).toBeGreaterThan(gap(3, 4))
  })

  it('⭐ the LAST staff\'s words open the space to the next system, whose own high notes count', () => {
    const { score, bottom, add, room } = setup(5, 5)
    setSyllable(score, bottom, 3, 'la', false)
    const before = room().get(0)!
    expect(before.above).toEqual([0, 0])
    expect(before.below).toBeCloseTo((wordsReach(null, 3, ink) + WORD_ROOM.clearToSystemSpaces - SYSTEM_GAP_SPACES) * 10)
    add(2, 7, 0)
    expect(room().get(0)!.below).toBeGreaterThan(before.below + 20)
  })

  it('a line only HELD on through the system needs its room too', () => {
    const { score, top, add, room } = setup()
    setSyllable(score, top, 2, 'la', false)
    expect(setHeld(score, add(2, 5, 0), 2)).toBe(true)
    expect(room().get(1)!.above[1]).toBeGreaterThan(0)
  })
})
