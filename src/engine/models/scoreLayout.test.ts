import { describe, it, expect } from 'vitest'
import { ScoreModel } from './ScoreModel'
import { setLineBreakAfter } from './lineBreakOps'
import { setMeasureNumbersShown } from './measureNumberOps'
import { dropEmptyLayout } from './scoreLayout'

describe('dropEmptyLayout', () => {
  it('deletes an empty compartment and keeps one that says something', () => {
    const score = new ScoreModel().getScore()
    score.layout = {}
    dropEmptyLayout(score)
    expect('layout' in score).toBe(false)
    score.layout = { barNumbers: [{ show: 'systems' }] }
    dropEmptyLayout(score)
    expect(score.layout).toBeDefined()
  })

  it('lets breaks and bar numbers come and go without taking each other', () => {
    const score = new ScoreModel().getScore()
    setMeasureNumbersShown(score, true)
    setLineBreakAfter(score, 1, true)
    setLineBreakAfter(score, 1, false)
    expect(score.layout).toEqual({ barNumbers: [{ show: 'systems' }] })
    setLineBreakAfter(score, 1, true)
    setMeasureNumbersShown(score, false)
    expect(Object.keys(score.layout!)).toEqual(['breaks'])
    setLineBreakAfter(score, 1, false)
    expect('layout' in score).toBe(false)
  })
})
