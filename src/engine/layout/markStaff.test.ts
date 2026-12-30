import { describe, expect, it } from 'vitest'
import type { ElementInfo, StaffGeometry } from '../ElementRegistry'
import { staffOfMark } from './markStaff'

const staff = (measure: number, index: number, top: number) => ({
  measure, staff: index, lineYPositions: [0, 1, 2, 3, 4].map(n => top + n * 10),
}) as unknown as StaffGeometry
const NOTE = { type: 'note', id: 'N', measure: 2, staff: 1 } as ElementInfo
const STAVES = [staff(1, 0, 100), staff(1, 1, 240), staff(2, 0, 500), staff(2, 1, 640), staff(3, 0, 900)]
const registry = { getById: (id: string) => (id === 'N' ? NOTE : null), allStaffGeometries: () => STAVES }
const topOf = (mark: Partial<ElementInfo>) =>
  staffOfMark(registry, { type: 'trill', bbox: { x: 0, y: 0, width: 1, height: 1 }, ...mark })?.lineYPositions[0]

describe('staffOfMark', () => {
  it('is the one the mark names, in its bar', () => {
    expect(topOf({ measure: 1, staff: 1 })).toBe(240)
    expect(topOf({ measure: 2, staff: 0 })).toBe(500)
  })
  it('is its first note’s for a slur, which names no bar', () => {
    expect(topOf({ type: 'slur', fromNoteId: 'N' })).toBe(640)
  })
  it('is the one nearest what it hangs off, for a mark that names no staff', () => {
    expect(topOf({ measure: 1, guides: [{ from: { x: 0, y: 200 }, to: { x: 0, y: 250 } }] })).toBe(240)
    expect(topOf({ measure: 3 }), 'the only one there is').toBe(900)
    expect(topOf({ measure: 1 }), 'never a guess').toBeUndefined()
  })
})
