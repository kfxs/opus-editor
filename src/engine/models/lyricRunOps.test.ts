import { describe, it, expect } from 'vitest'
import { fracCreate as frac } from '@/utils/fraction'
import { ScoreModel } from './ScoreModel'
import { isSyllable, lyricHost, lyricOn, setHeld, setSyllable } from './lyricOps'
import { copyLyricRun, linesOfRun, pasteLyricRun } from './lyricRunOps'

/** Subject: `./lyricRunOps` — words copied without their notes. Bar 1: four quarters. Bar 2: C C (rest) C. */
function setup() {
  const model = new ScoreModel('run')
  while (model.getScore().measures.length < 3) model.addMeasure()
  const score = model.getScore()
  const add = (measure: number, beat: number) =>
    model.addNote({ step: 'C', octave: 4, duration: 'q', measure, beat: frac(beat, 1) })!.id
  const one = [0, 1, 2, 3].map(b => add(1, b))
  const two = [0, 1, 3].map(b => add(2, b))
  const on = (note: string, line = 1) => lyricOn(lyricHost(score, note)!, line)
  const write = (note: string, text: string, continues = false, line = 1): string => {
    setSyllable(score, note, line, text, continues)
    return (on(note, line) as { id: string }).id
  }
  const row = (notes: string[], line = 1) => notes.map(n => on(n, line))
    .map(l => !l ? '.' : isSyllable(l) ? l.text + (l.continues ? '-' : '') : '_').join(' ')
  return { score, one, two, write, row }
}
const bar2 = { measure: 2, beat: frac(0, 1), staff: 0, voice: 0 }

describe('a run of words', () => {
  it('⭐ lands note by note, over a rest, with its held marks; new ids', () => {
    const { score, one, two, write, row } = setup()
    const ids = [write(one[0], 'glo', true), write(one[2], 'ria')]
    setHeld(score, one[1], 1)
    const run = copyLyricRun(score, new Set(ids))!
    const made = pasteLyricRun(score, run, bar2)
    expect(row(two)).toBe('glo- _ ria')
    expect(row(one)).toBe('glo- _ ria .')
    expect(made).toHaveLength(2)
    expect(made.some(id => ids.includes(id))).toBe(false)
  })

  it('a note between them with no word copied is a step, and what is there stays', () => {
    const { score, one, two, write, row } = setup()
    const run = copyLyricRun(score, new Set([write(one[0], 'a'), write(one[2], 'c')]))!
    write(one[1], 'b')
    write(two[1], 'old')
    write(two[2], 'gone')
    pasteLyricRun(score, run, bar2)
    expect(row(two)).toBe('a old c')
  })

  it('⛔ not the marks of a word that was not taken', () => {
    const { score, one, two, write, row } = setup()
    const a = write(one[0], 'a')
    write(one[1], 'b')
    setHeld(score, one[2], 1)
    pasteLyricRun(score, copyLyricRun(score, new Set([a]))!, bar2)
    expect(row(two)).toBe('a . .')
  })

  it('starts at the first note at or after the place, and leaves out what passes the last', () => {
    const { score, one, two, write, row } = setup()
    const run = copyLyricRun(score, new Set([write(one[0], 'a'), write(one[1], 'b')]))!
    expect(pasteLyricRun(score, run, { ...bar2, beat: frac(2, 1) })).toHaveLength(1)
    expect(row(two)).toBe('. . a')
  })

  it('onto another line', () => {
    const { score, one, write, row } = setup()
    const run = copyLyricRun(score, new Set([write(one[0], 'a'), write(one[1], 'b')]))!
    expect(linesOfRun(run)).toEqual([1])
    pasteLyricRun(score, run, { ...bar2, measure: 1 }, 2)
    expect(row(one)).toBe('a b . .')
    expect(row(one, 2)).toBe('a b . .')
  })

  it('null when none of them is there', () => {
    expect(copyLyricRun(setup().score, new Set(['nobody']))).toBeNull()
  })
})
