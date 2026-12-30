import { describe, it, expect } from 'vitest'
import { ScoreModel } from './ScoreModel'
import { lyricHost, setHeld, setSyllable } from './lyricOps'
import { goesOn, lyricSpans, sustainedSyllables } from './lyricSpans'
import { fracCreate as frac } from '@/utils/fraction'
import type { Chord, PitchStep } from '@/types/music'

function bar(steps: (PitchStep | null)[]) {
  const model = new ScoreModel('words')
  const ids = steps.map((step, i) => step
    ? model.addNote({ step, octave: 4, duration: 'q', measure: 1, beat: frac(i, 1) })!.id : null)
  return { score: model.getScore(), ids: ids as string[] }
}
const at = (s: ReturnType<typeof bar>, i: number) => lyricHost(s.score, s.ids[i])!.lyrics
const beatOf = (a?: { slot: { beat: { num: number; den: number } } }) => a && a.slot.beat.num / a.slot.beat.den

describe('lyricSpans', () => {
  it('⭐ from a syllable to the last note it is held over, and to the next syllable', () => {
    const s = bar(['C', 'D', 'E', 'F'])
    setSyllable(s.score, s.ids[0], 1, 'glo', true)
    setHeld(s.score, s.ids[1], 1)
    setSyllable(s.score, s.ids[3], 1, 'ria', false)
    const [glo, ria] = lyricSpans(s.score)
    expect([beatOf(glo.from), beatOf(glo.heldTo), beatOf(glo.next)]).toEqual([0, 1, 3])
    expect(glo.next!.syllable.text).toBe('ria')
    expect(glo.over!.map(beatOf), 'marked or not: a head to keep clear of').toEqual([1, 2])
    expect(glo.nextNote, 'the word that comes is the answer').toBeUndefined()
    expect([ria.heldTo, ria.next, ria.nextNote]).toEqual([undefined, undefined, undefined])
  })

  it('⭐ a tie carries a held one further', () => {
    const s = bar(['C', 'D', 'D', 'F'])
    setSyllable(s.score, s.ids[0], 1, 'ah', false)
    setHeld(s.score, s.ids[1], 1)
    ;(lyricHost(s.score, s.ids[2]) as Chord).notes[0].tiedFrom = s.ids[1]
    expect(beatOf(lyricSpans(s.score)[0].heldTo)).toBe(2)
  })

  it('a word still waiting to go on names the note it waits at — after everything it is held over', () => {
    const s = bar(['C', 'D', 'E', 'F'])
    setSyllable(s.score, s.ids[0], 1, 'glo', true)
    expect(beatOf(lyricSpans(s.score)[0].nextNote)).toBe(1)
    setHeld(s.score, s.ids[1], 1)
    setHeld(s.score, s.ids[2], 1)
    // …and a note put in the middle of the run later on, which has no mark of its own.
    delete lyricHost(s.score, s.ids[1])!.lyrics
    expect(beatOf(lyricSpans(s.score)[0].nextNote)).toBe(3)
  })

  it('the lines are apart', () => {
    const s = bar(['C', 'D'])
    setSyllable(s.score, s.ids[0], 1, 'one', false)
    setSyllable(s.score, s.ids[1], 2, 'two', false)
    expect(lyricSpans(s.score).map(x => x.next)).toEqual([undefined, undefined])
  })
})

describe('goesOn — hyphens, or a line', () => {
  const held = (steps: (PitchStep | null)[], marks: number[]) => {
    const s = bar(steps)
    setSyllable(s.score, s.ids[0], 1, 'a', true)
    for (const i of marks) setHeld(s.score, s.ids[i], 1, true)
    return s
  }

  it('⭐ typed with `-` and held to the end, with no syllable after: the word has ended', () => {
    const s = held(['C', 'D', 'E', 'F'], [1, 2])
    expect(goesOn(lyricSpans(s.score)[0])).toBe(false)
    setSyllable(s.score, s.ids[3], 1, 'men', false)
    expect(goesOn(lyricSpans(s.score)[0]), 'the next note has its other half').toBe(true)
  })

  it('⭐ a word further on, past a note that carries nothing, is another word', () => {
    const s = held(['C', 'D', 'E', 'F'], [1])
    setSyllable(s.score, s.ids[3], 1, 'men', false)
    expect(goesOn(lyricSpans(s.score)[0])).toBe(false)
  })

  it('one just typed, held over nothing yet, still shows its hyphen', () => {
    expect(goesOn(lyricSpans(held(['C', 'D'], []).score)[0])).toBe(true)
  })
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
