import { describe, it, expect } from 'vitest'
import { ScoreModel } from './ScoreModel'
import { HeldRuns } from './heldRuns'
import { isSyllable, lyricOn, lyricHost, removeLyric, setHeld, setSyllable } from './lyricOps'
import {
  findSyllable, moveSyllable, neighbourSyllable, previousSungNote, previousSyllableNote, setSyllableOffset, syllableOffset,
} from './syllableOps'
import { fracCreate as frac } from '@/utils/fraction'

/** Subject: `./syllableOps` — one syllable already written, by its own id (lyrics plan L4). */
function setup() {
  const model = new ScoreModel('words')
  const score = model.getScore()
  // C D (rest) F
  const ids = [0, 1, 3].map(b => model.addNote({ step: 'C', octave: 4, duration: 'q', measure: 1, beat: frac(b, 1) })!.id)
  const write = (i: number, text: string) => {
    setSyllable(score, ids[i], 1, text, false)
    return (lyricOn(lyricHost(score, ids[i])!, 1) as { id: string }).id
  }
  const words = () => ids.map(id => lyricOn(lyricHost(score, id)!, 1)).map(l => !l ? '.' : isSyllable(l) ? l.text : '_').join(' ')
  return { score, ids, write, words }
}

describe('moveSyllable', () => {
  it('⭐ goes to the next / previous note, over a rest, keeping its id', () => {
    const { score, write, words } = setup()
    const id = write(1, 'love')
    expect(moveSyllable(score, id, 1)).toBe(true)
    expect(words()).toBe('. . love')
    expect(findSyllable(score, id)?.syllable.text).toBe('love')
    moveSyllable(score, id, -1)
    moveSyllable(score, id, -1)
    expect(words()).toBe('love . .')
    expect(moveSyllable(score, id, -1), 'no note before it').toBe(false)
  })

  it('⛔ never onto another syllable; a held mark gives way', () => {
    const { score, ids, write, words } = setup()
    const a = write(0, 'a')
    setHeld(score, ids[1], 1)
    const b = write(2, 'b')
    expect(moveSyllable(score, a, 1)).toBe(true)
    expect(words()).toBe('. a b')
    expect(moveSyllable(score, a, 1)).toBe(false)
    expect(moveSyllable(score, b, -1)).toBe(false)
    expect(words()).toBe('. a b')
  })

  it('drops the sideways nudge and keeps the lift', () => {
    const { score, write } = setup()
    const id = write(0, 'a')
    setSyllableOffset(score, id, 2, -1)
    moveSyllable(score, id, 1)
    expect(syllableOffset(score, id)).toEqual({ x: 0, y: -1 })
  })
})

it('the note before, and the syllable before (over a held one)', () => {
  const { score, ids, write } = setup()
  write(0, 'a')
  setHeld(score, ids[1], 1)
  expect(previousSungNote(score, ids[2])).toBe(ids[1])
  expect(previousSyllableNote(score, ids[2], 1)).toBe(ids[0])
  expect(previousSungNote(score, ids[0])).toBeNull()
  expect(previousSyllableNote(score, ids[0], 1)).toBeNull()
})

it('⭐ the neighbour is on the same LINE, over held notes and rests; null at either end', () => {
  const { score, ids, write } = setup()
  const [a, b] = [write(0, 'a'), write(2, 'b')]
  setHeld(score, ids[1], 1)
  setSyllable(score, ids[1], 2, 'other line', false)
  expect(neighbourSyllable(score, a, 1)?.syllable.id).toBe(b)
  expect(neighbourSyllable(score, b, -1)?.syllable.id).toBe(a)
  expect(neighbourSyllable(score, b, 1)).toBeNull()
  expect(neighbourSyllable(score, a, -1)).toBeNull()
})

describe('the hand offset', () => {
  it('(0, 0) leaves no entry', () => {
    const { score, write } = setup()
    const id = write(0, 'a')
    setSyllableOffset(score, id, 1, 0)
    expect(score.engravingOverrides?.[id]).toHaveLength(1)
    setSyllableOffset(score, id, 0, 0)
    expect(score.engravingOverrides?.[id]).toBeUndefined()
  })

  it('⭐ goes with its syllable when the score settles, and only then', () => {
    const { score, ids, write } = setup()
    const [a, b] = [write(0, 'a'), write(1, 'b')]
    setSyllableOffset(score, a, 1, 0)
    setSyllableOffset(score, b, 1, 0)
    removeLyric(score, ids[0], 1)
    new HeldRuns().settle(score)
    expect(syllableOffset(score, a)).toEqual({ x: 0, y: 0 })
    expect(syllableOffset(score, b)).toEqual({ x: 1, y: 0 })
  })
})
