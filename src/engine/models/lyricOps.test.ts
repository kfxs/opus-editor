import { describe, it, expect } from 'vitest'
import { ScoreModel } from './ScoreModel'
import { lyricHost, mergeLyrics, nextSungNote, removeLyric, setHeld, setSyllable, sustainedSyllables } from './lyricOps'
import { fracCreate as frac } from '@/utils/fraction'
import type { Chord, Lyric, PitchStep } from '@/types/music'

/** Subject: `./lyricOps`. What a words-ignorant edit does to them is `engine/__tests__/lyricsTravel`. */
function bar(steps: (PitchStep | null)[]) {
  const model = new ScoreModel('words')
  const ids = steps.map((step, i) => step
    ? model.addNote({ step, octave: 4, duration: 'q', measure: 1, beat: frac(i, 1) })!.id : null)
  return { model, score: model.getScore(), ids: ids as string[] }
}
const at = (s: ReturnType<typeof bar>, i: number) => lyricHost(s.score, s.ids[i])!.lyrics

describe('setSyllable', () => {
  it('writes, re-writes under the same id, and says when nothing changed', () => {
    const s = bar(['C'])
    expect(setSyllable(s.score, s.ids[0], 1, 'Al', true)).toBe(true)
    const id = (at(s, 0)![0] as { id: string }).id
    expect(at(s, 0)).toEqual([{ id, line: 1, text: 'Al', continues: true }])
    expect(setSyllable(s.score, s.ids[0], 1, 'Al', true)).toBe(false)
    setSyllable(s.score, s.ids[0], 1, 'All', false)
    expect(at(s, 0)).toEqual([{ id, line: 1, text: 'All' }])
  })

  it('lines are kept apart and in order; removing the last leaves NO field', () => {
    const s = bar(['C'])
    setSyllable(s.score, s.ids[0], 2, 'two', false)
    setSyllable(s.score, s.ids[0], 1, 'one', false)
    expect(at(s, 0)!.map(l => l.line)).toEqual([1, 2])
    removeLyric(s.score, s.ids[0], 1)
    removeLyric(s.score, s.ids[0], 2)
    expect(lyricHost(s.score, s.ids[0])).not.toHaveProperty('lyrics')
  })

  it('a rest is not sung', () => {
    const s = bar(['C'])
    const rest = s.score.measures[0].slots.find(x => x.type === 'rest')!
    expect(setSyllable(s.score, rest.id, 1, 'x', false)).toBe(false)
  })
})

describe('setHeld', () => {
  it('⭐ continues the word before it, over a rest', () => {
    const s = bar(['C', null, 'E'])
    setSyllable(s.score, s.ids[0], 1, 'ah', false)
    expect(setHeld(s.score, s.ids[2], 1)).toBe(true)
    expect(at(s, 2)).toEqual([{ line: 1, held: true }])
  })

  it('⛔ writes nothing with no word before it, or past a note that has none', () => {
    const s = bar(['C', 'D', 'E'])
    expect(setHeld(s.score, s.ids[0], 1)).toBe(false)
    setSyllable(s.score, s.ids[0], 1, 'ah', false)
    expect(setHeld(s.score, s.ids[2], 1)).toBe(false)
    expect(setHeld(s.score, s.ids[1], 2), 'another line\'s word is not this one\'s').toBe(false)
  })

  it('on an emptied syllable that nothing reaches, it just takes the syllable away', () => {
    const s = bar(['C'])
    setSyllable(s.score, s.ids[0], 1, 'ah', false)
    expect(setHeld(s.score, s.ids[0], 1)).toBe(true)
    expect(at(s, 0)).toBeUndefined()
  })
})

describe('nextSungNote', () => {
  it('⭐ skips rests, and crosses the barline', () => {
    const s = bar(['C', null, 'E'])
    s.model.addMeasure()
    const over = s.model.addNote({ step: 'G', octave: 4, duration: 'q', measure: 2, beat: frac(1, 1) })!.id
    expect(nextSungNote(s.score, s.ids[0])).toBe(s.ids[2])
    expect(nextSungNote(s.score, s.ids[2])).toBe(over)
    expect(nextSungNote(s.score, over)).toBeNull()
  })

  it('⭐ skips a tied continuation, and stays in its own voice', () => {
    const s = bar(['C', 'C', 'E'])
    s.model.addNote({ step: 'A', octave: 4, duration: 'q', measure: 1, beat: frac(2, 1), voice: 1 })
    const [a, b] = [(lyricHost(s.score, s.ids[0]) as Chord).notes[0], (lyricHost(s.score, s.ids[1]) as Chord).notes[0]]
    a.tiedTo = b.id
    b.tiedFrom = a.id
    expect(nextSungNote(s.score, s.ids[0])).toBe(s.ids[2])
  })
})

it('mergeLyrics — mine stay, theirs fill the lines I have nothing on', () => {
  const w = (line: number, text: string): Lyric => ({ id: text, line, text })
  expect(mergeLyrics([w(2, 'mine')], [w(1, 'a'), w(2, 'b')])).toEqual([w(1, 'a'), w(2, 'mine')])
  expect(mergeLyrics(undefined, undefined)).toBeUndefined()
})

describe('sustainedSyllables — which stand LEFT-aligned', () => {
  const ids = (s: ReturnType<typeof bar>) => [...sustainedSyllables(s.score)]
  const idAt = (s: ReturnType<typeof bar>, i: number) => (at(s, i)![0] as { id: string }).id

  it('⭐ one held on, across a rest too; ⛔ not one sung on its own note', () => {
    const s = bar(['C', null, 'E', 'F'])
    setSyllable(s.score, s.ids[0], 1, 'ah', false)
    setHeld(s.score, s.ids[2], 1)
    setSyllable(s.score, s.ids[3], 1, 'men', false)
    expect(ids(s)).toEqual([idAt(s, 0)])
  })

  it('⭐ one whose note is TIED on — unless the tied note has a syllable of its own', () => {
    const s = bar(['C', 'C'])
    ;(lyricHost(s.score, s.ids[1]) as Chord).notes[0].tiedFrom = s.ids[0]
    setSyllable(s.score, s.ids[0], 1, 'ah', false)
    expect(ids(s)).toEqual([idAt(s, 0)])
    setSyllable(s.score, s.ids[1], 1, 'oh', false)
    expect(ids(s)).toEqual([])
  })
})
