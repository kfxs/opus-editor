/** What a mark's ruler measures, on fabricated entries: the arithmetic, not the glyphs. */
import { describe, expect, it } from 'vitest'
import type { ElementInfo, StaffGeometry } from '@/engine/ElementRegistry'
import { markRuler as rulerAt, measuredEnd } from './markRuler'

const staff = (top: number, index = 0) => ({
  measure: 1, staff: index, lineYPositions: [0, 1, 2, 3, 4].map(n => top + n * 10),
}) as unknown as StaffGeometry
const mark = (more: Partial<ElementInfo>): ElementInfo => ({
  type: 'trill', id: 'm', measure: 1, staff: 0, bbox: { x: 70, y: 50, width: 40, height: 20 }, ...more,
})
const markRuler = (one: ElementInfo, staves: StaffGeometry[], byHand: boolean) => rulerAt(measuredEnd([one]), staves, byHand)
/** Its staff's lines run from 100 to 140. */
const STAVES = [staff(100), staff(240, 1)]

describe('markRuler', () => {
  it('measures a mark above from its foot to the top line, at its left edge', () => {
    expect(markRuler(mark({}), STAVES, false)).toMatchObject({ axis: 'vertical', from: 70, to: 100, at: 70, byHand: false })
  })
  it('measures a mark below from the bottom line to its head', () => {
    expect(markRuler(mark({ bbox: { x: 70, y: 165, width: 9, height: 9 } }), STAVES, true))
      .toMatchObject({ from: 140, to: 165, byHand: true })
  })
  it('shows one number for an opening wedge, a closing one and a dynamic on the same line', () => {
    const wedge = (left: number, right: number) => mark({ type: 'hairpin', bbox: { x: 70, y: 174, width: 60, height: 12 },
      points: [{ x: 70, y: 180 - left }, { x: 130, y: 180 - right }, { x: 130, y: 180 + right }, { x: 70, y: 180 + left }] })
    const letter = mark({ type: 'dynamic', bbox: { x: 70, y: 170, width: 9, height: 20 } })
    for (const [one, at] of [[wedge(0, 6), 70], [wedge(6, 0), 130], [letter, 70]] as const) {
      expect(markRuler(one, STAVES, false), 'a wedge at its closed point').toMatchObject({ from: 140, to: 180, at })
    }
  })
  it('stands beside the mark, on its outer side, with a dash back to the point measured', () => {
    expect(rulerAt(measuredEnd([mark({})]), STAVES, false, 18)).toMatchObject({ at: 52, witness: [{ at: 70, to: 70 }] })
    const closing = mark({ type: 'hairpin', points: [{ x: 70, y: 174 }, { x: 130, y: 180 }, { x: 130, y: 180 }, { x: 70, y: 186 }] })
    expect(rulerAt(measuredEnd([closing]), STAVES, false, 18)).toMatchObject({ at: 148, witness: [{ at: 180, to: 130 }] })
  })
  it('finds the closed point of a wedge cut by a system break on the piece that has it', () => {
    const piece = (id: string, left: number, right: number) => mark({ type: 'hairpin', id, points: [
      { x: 70, y: 180 - left }, { x: 130, y: 180 - right }, { x: 130, y: 180 + right }, { x: 70, y: 180 + left }] })
    expect(measuredEnd([piece('a', 6, 3), piece('b', 3, 0)])).toMatchObject({ piece: { id: 'b' }, end: 'end' })
    expect(measuredEnd([piece('a', 0, 3), piece('b', 3, 6)])).toMatchObject({ piece: { id: 'a' }, end: 'start' })
  })
  it('measures a slur from the tip it begins with', () => {
    const points = [{ x: 70, y: 90 }, { x: 90, y: 60 }, { x: 110, y: 95 }]
    expect(markRuler(mark({ type: 'slur', points }), STAVES, false)).toMatchObject({ from: 90, to: 100 })
  })
  it('draws none for a mark that reaches into its staff', () => {
    expect(markRuler(mark({ bbox: { x: 70, y: 90, width: 9, height: 20 } }), STAVES, false)).toBeNull()
  })
  it('measures from its own staff, or the one it hangs off where it does not say', () => {
    const low = { x: 70, y: 215, width: 9, height: 10 }
    expect(markRuler(mark({ staff: 1, bbox: low }), STAVES, false)).toMatchObject({ from: 225, to: 240 })
    const guides = [{ from: { x: 70, y: 225 }, to: { x: 80, y: 250 } }]
    expect(markRuler(mark({ staff: undefined, bbox: low, guides }), STAVES, false)).toMatchObject({ from: 225, to: 240 })
    expect(markRuler(mark({ staff: undefined, bbox: low }), STAVES, false), 'never a guess').toBeNull()
  })
})
