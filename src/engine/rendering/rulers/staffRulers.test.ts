/** What the staff rulers measure, and where they stand. */
import { describe, expect, it } from 'vitest'
import { staffRulers, type RuledStaff, type Sheet } from './staffRulers'

const staff = (line: number, index: number, top: number, more: Partial<RuledStaff> = {}): RuledStaff =>
  ({ line, staff: index, top, bottom: top + 40, left: 100, spaceSetByHand: false, ...more })
const canvas = (): Sheet => ({ left: 0, musicLeft: 100, paper: null })
const spans = (rulers: ReturnType<typeof staffRulers>, axis = 'vertical') =>
  rulers.filter(r => r.axis === axis).map(r => [r.from, r.to])

describe('staffRulers', () => {
  it('measures bottom line to top line, between staves and between systems', () => {
    expect(spans(staffRulers([staff(0, 0, 50), staff(0, 1, 150), staff(1, 0, 300)], canvas, 30))).toEqual([[90, 150], [190, 300]])
  })

  it('has only those on the canvas, which has no edge to measure to', () => {
    const rulers = staffRulers([staff(0, 0, 50)], canvas, 30)
    expect(rulers).toEqual([])
  })

  it('on paper it reaches the edges of each system\'s OWN sheet, and never crosses from one to the next', () => {
    // Two sheets of different size and margin, side by side.
    const sheets: Sheet[] = [
      { left: 0, musicLeft: 100, paper: { page: 0, top: 0, bottom: 500 } },
      { left: 1000, musicLeft: 1040, paper: { page: 1, top: 0, bottom: 300 } },
    ]
    const rulers = staffRulers([staff(0, 0, 50), staff(1, 0, 80, { left: 1040 })], line => sheets[line], 30)
    expect(spans(rulers)).toEqual([[0, 50], [90, 500], [0, 80], [120, 300]])
    expect(spans(rulers, 'horizontal')).toEqual([[0, 100], [1000, 1040]])
    expect(rulers.filter(r => r.axis === 'vertical').map(r => r.at)).toEqual([70, 70, 1020, 1020])
  })

  it('stands in the middle of a strip too narrow to stand away from the music', () => {
    const narrow = (): Sheet => ({ left: 0, musicLeft: 20, paper: null })
    expect(staffRulers([staff(0, 0, 50), staff(0, 1, 150)], narrow, 30)[0].at).toBe(10)
  })

  it('knows a gap the user set: it belongs to the staff BELOW it', () => {
    const rulers = staffRulers([staff(0, 0, 50), staff(0, 1, 150, { spaceSetByHand: true }), staff(0, 2, 250)], canvas, 30)
    expect(rulers.map(r => r.byHand)).toEqual([true, false])
  })

  it('shows nothing between staves pushed over one another', () => {
    expect(staffRulers([staff(0, 0, 50), staff(0, 1, 80)], canvas, 30)).toEqual([])
  })
})
