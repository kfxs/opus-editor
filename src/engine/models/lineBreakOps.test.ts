import { describe, it, expect } from 'vitest'
import { ScoreModel } from './ScoreModel'
import { brokenAfterIds, lineBreakAfter, setLineBreakAfter } from './lineBreakOps'

function scoreOf(bars: number): ScoreModel {
  const model = new ScoreModel()
  while (model.getScore().measures.length < bars) model.addMeasure()
  return model
}
const barsBroken = (model: ScoreModel) =>
  model.getScore().measures.filter(m => brokenAfterIds(model.getScore()).has(m.id)).map(m => m.number)

describe('lineBreakOps', () => {
  it('puts one break after a bar, and says nothing changed the second time', () => {
    const score = scoreOf(4).getScore()
    expect(setLineBreakAfter(score, 2, true)).toBe(true)
    expect(setLineBreakAfter(score, 2, true)).toBe(false)
    expect(score.layout?.breaks).toHaveLength(1)
    expect(lineBreakAfter(score, 2)).toMatchObject({ measureId: score.measures[1].id, kind: 'line' })
    expect(lineBreakAfter(score, 3)).toBeUndefined()
  })

  it('leaves no trace in the score once the last break is gone', () => {
    const score = scoreOf(4).getScore()
    setLineBreakAfter(score, 2, true)
    expect(setLineBreakAfter(score, 2, false)).toBe(true)
    expect('layout' in score).toBe(false)
    expect(setLineBreakAfter(score, 2, false)).toBe(false)
  })

  it('refuses a bar that is not there', () => {
    const score = scoreOf(2).getScore()
    expect(setLineBreakAfter(score, 9, true)).toBe(false)
    expect('layout' in score).toBe(false)
  })

  it('stays with its bar when bars are added and removed around it', () => {
    const model = scoreOf(4)
    setLineBreakAfter(model.getScore(), 2, true)
    model.insertMeasureAfter(0)
    expect(barsBroken(model)).toEqual([3])
    model.insertMeasureAfter(3) // the new bar comes after the break
    expect(barsBroken(model)).toEqual([3])
    model.removeMeasure(1)
    expect(barsBroken(model)).toEqual([2])
  })

  it('goes with its bar when that bar is removed', () => {
    const model = scoreOf(4)
    setLineBreakAfter(model.getScore(), 2, true)
    setLineBreakAfter(model.getScore(), 3, true)
    model.removeMeasure(2)
    expect(barsBroken(model)).toEqual([2])
    model.removeMeasure(2)
    expect('layout' in model.getScore()).toBe(false)
  })

  it('survives a meter change and a round trip through JSON', () => {
    const model = scoreOf(4)
    setLineBreakAfter(model.getScore(), 2, true)
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(barsBroken(model)).toEqual([2])
    expect(barsBroken(ScoreModel.fromJSON(model.toJSON()))).toEqual([2])
  })
})
