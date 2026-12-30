/** A hand-made space is stored at its natural size (docs/plans/line-break-plan.md §7): the line spreads it, and a
 *  gesture still moves the page by exactly what the hand did. */
import { describe, expect, it } from 'vitest'
import { ScoreModel } from '../models/ScoreModel'
import { spacingPositionKey } from '../models/engravingOverrides'
import { STAFF_SPACE_PX } from '../models/staffSize'
import { resolveStaffClefs } from '@/utils/clefUtils'
import { fracCreate } from '@/utils/fraction'
import { calculateMeasureWidths } from './MeasureLayout'
import { handSpaceOn, handSpread } from './handSpace'

const bar = (natural: number, overhead: number, userSpace = 0) =>
  ({ minWidth: natural + userSpace, naturalWidth: natural + userSpace, overhead, userSpace })

describe('handSpread', () => {
  it('gives the space the same factor as the music when there is room to spare', () => {
    // 80 + 80 of music and 40 of space can stretch; 40 of signs cannot. 440 − 240 = 200 to hand out.
    expect(handSpread([bar(100, 20, 40), bar(100, 20)], 440, 1)).toBeCloseTo(2, 9)
  })
  it('squeezes with everything else on a line too full', () => {
    expect(handSpread([bar(100, 20, 40), bar(100, 20)], 120, 1)).toBeCloseTo(0.5, 9)
  })
  it('never hands the line over to dead gaps', () => {
    expect(100 * handSpread([bar(20, 10, 100)], 600, 0.6)).toBeCloseTo(360, 6)
  })
})

describe('handSpaceOn — what a gesture stores', () => {
  const scene = (mode: 'wrapped' | 'linear') => {
    const model = new ScoreModel()
    while (model.getScore().measures.length < 4) model.addMeasure()
    const key = spacingPositionKey(model.getScore().measures[1].id, fracCreate(1, 1))
    const widths = () => calculateMeasureWidths(
      model.getScore(), new Map([[undefined, resolveStaffClefs(model.getScore(), undefined)]]), { mode, justifyLastLine: true })
    const set = (space: number) => { model.setNoteSpacing(key, space, -100) }
    const drawn = () => { const i = widths().get(2)!; return i.userSpace! * (i.handSpread ?? 1) / STAFF_SPACE_PX }
    return { widths, set, drawn }
  }

  it.each([2, -1, 6])('draws exactly the %s spaces the hand asked for', wanted => {
    const { widths, set, drawn } = scene('wrapped')
    set(handSpaceOn(widths(), 2, 0).stored(wanted))
    expect(drawn()).toBeCloseTo(wanted, 2)
  })
  it('goes on from a space already there, and back to nothing at all', () => {
    const { widths, set, drawn } = scene('wrapped')
    set(1.5)
    const units = handSpaceOn(widths(), 2, 1.5)
    expect(units.drawn(1.5)).toBeCloseTo(drawn(), 6)
    set(units.stored(units.drawn(1.5) + 2))
    expect(drawn()).toBeCloseTo(units.drawn(1.5) + 2, 2)
    expect(units.stored(0)).toBe(0)
  })
  it('stores what was asked where nothing is justified', () => {
    expect(handSpaceOn(scene('linear').widths(), 2, 0).stored(2)).toBe(2)
  })
})
