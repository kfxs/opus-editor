import { describe, it, expect } from 'vitest'
import type { BarNumberStatement } from '@/types/music'
import { ScoreModel } from './ScoreModel'
import {
  measureNumbersShown, printedMeasureNumber, setMeasureNumbersShown, showsMeasureNumber,
} from './measureNumberOps'

function scoreOf(bars: number): ScoreModel {
  const model = new ScoreModel()
  while (model.getScore().measures.length < bars) model.addMeasure()
  return model
}
const printed = (model: ScoreModel) =>
  model.getScore().measures.map((_, i) => printedMeasureNumber(model.getScore(), i))

describe('printedMeasureNumber', () => {
  it('counts the bars from 1', () => {
    expect(printed(scoreOf(3))).toEqual(['1', '2', '3'])
  })

  it('does not count a pickup: the first complete bar is 1', () => {
    const model = scoreOf(3)
    model.setMeasureActualDuration(1, { num: 1, den: 1 })
    expect(printed(model)).toEqual([null, '1', '2'])
    model.setMeasureActualDuration(1, null)
    expect(printed(model)).toEqual(['1', '2', '3'])
  })

  it('counts a short bar that is not the first', () => {
    const model = scoreOf(3)
    model.setMeasureActualDuration(2, { num: 1, den: 1 })
    expect(printed(model)).toEqual(['1', '2', '3'])
  })

  it('counts on by itself when a bar is added or removed', () => {
    const model = scoreOf(2)
    model.insertMeasureAfter(0)
    expect(printed(model)).toEqual(['1', '2', '3'])
    model.removeMeasure(1)
    expect(printed(model)).toEqual(['1', '2'])
  })

  it('has no number for a bar that is not there', () => {
    expect(printedMeasureNumber(scoreOf(1).getScore(), 5)).toBeNull()
  })
})

describe('showsMeasureNumber', () => {
  it('shows nothing until it is asked for', () => {
    expect(showsMeasureNumber(scoreOf(4).getScore(), 2, true)).toBe(false)
  })

  it('shows at the start of each system except the first', () => {
    const score = scoreOf(4).getScore()
    setMeasureNumbersShown(score, true)
    expect(showsMeasureNumber(score, 0, true)).toBe(false)
    expect(showsMeasureNumber(score, 2, true)).toBe(true)
    expect(showsMeasureNumber(score, 3, false)).toBe(false)
  })
})

describe('setMeasureNumbersShown', () => {
  it('switches on and off, says nothing changed the second time, and leaves no trace', () => {
    const score = scoreOf(1).getScore()
    expect(setMeasureNumbersShown(score, true)).toBe(true)
    expect(setMeasureNumbersShown(score, true)).toBe(false)
    expect(score.layout).toEqual({ barNumbers: [{ show: 'systems' }] })
    expect(setMeasureNumbersShown(score, false)).toBe(true)
    expect(setMeasureNumbersShown(score, false)).toBe(false)
    expect('layout' in score).toBe(false)
  })

  it('never touches a statement that names a bar', () => {
    const score = scoreOf(1).getScore()
    const later = { measureId: 'm', startAt: 50 } as unknown as BarNumberStatement
    score.layout = { barNumbers: [later] }
    expect(measureNumbersShown(score)).toBe(false)
    setMeasureNumbersShown(score, true)
    expect(score.layout.barNumbers).toEqual([{ show: 'systems' }, later])
    setMeasureNumbersShown(score, false)
    expect(score.layout.barNumbers).toEqual([later])
  })

  it('survives a round trip through JSON', () => {
    const model = scoreOf(2)
    setMeasureNumbersShown(model.getScore(), true)
    expect(measureNumbersShown(ScoreModel.fromJSON(model.toJSON()).getScore())).toBe(true)
  })
})
