import { describe, it, expect } from 'vitest'
import { ScoreModel } from '../models/ScoreModel'
import { setHeld, setSyllable } from '../models/lyricOps'
import { crossingInk } from './crossingInk'
import { fracCreate as frac } from '@/utils/fraction'

describe('crossingInk', () => {
  it('⭐ a word that goes on over a barline needs both its bars; one inside its bar asks nothing', () => {
    const model = new ScoreModel('words')
    model.addMeasure()
    model.addMeasure()
    const put = (measure: number, beat: number) =>
      model.addNote({ step: 'B', octave: 4, duration: 'q', measure, beat: frac(beat, 1) })!.id
    const [a, b, c] = [put(1, 0), put(1, 1), put(2, 0)]
    const score = model.getScore()
    setSyllable(score, a, 1, 'a', true)
    setSyllable(score, b, 1, 'men', false)
    expect(crossingInk(score)).toEqual([])
    setHeld(score, c, 1)
    expect(crossingInk(score)).toEqual([{ lo: 1, hi: 2, needs: [1, 2], staffIndex: 0 }])
  })

  it('🚨 hyphens need every bar they pass: they keep from under its heads', () => {
    const model = new ScoreModel('words')
    model.addMeasure()
    model.addMeasure()
    const [a, b, c] = [1, 2, 3].map(measure =>
      model.addNote({ step: 'B', octave: 4, duration: 'q', measure, beat: frac(0, 1) })!.id)
    const score = model.getScore()
    setSyllable(score, a, 1, 'a', true)
    setHeld(score, b, 1)
    setSyllable(score, c, 1, 'men', false)
    expect(crossingInk(score).map(ink => ink.needs)).toEqual([[1, 3], [2, 2]])
  })
})
