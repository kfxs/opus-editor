/**
 * **WHAT A MARK'S RULER MEASURES** — from its staff to the mark, straight up or down (docs/plans/rulers-plan.md, the
 * selection rulers). Pure: the {@link ElementRegistry}'s answers in, one {@link Ruler} out, or none.
 *
 * ⭐ **At the mark's BEGINNING, to its ink NEAREST the staff** — but a dynamic to its middle and a hairpin to its CLOSED
 * POINT, which both stand on the dynamics line (`interactions/elements/alignRow` aligns by it). His two reports,
 * 2026-12-30: a `<` and a `>` in one row read 3.8 and 3.3, measured to the nearest ink; and an arrow to the middle of an
 * open mouth points at nothing. ⭐ Marks on one line show one number, and an arrow ends on ink.
 * A mark that reaches into the staff has no distance to it, and gets no ruler.
 */
import type { ElementInfo, StaffGeometry } from '@/engine/ElementRegistry'
import type { Ruler } from './staffRulers'

/** Where a mark is measured: the piece of it (one per system it crosses), and which of its ends. */
export interface MeasuredEnd { piece: ElementInfo; end: 'start' | 'end' }

/** A mark is measured where it begins; a hairpin where its two arms meet. `pieces` in the order drawn. */
export function measuredEnd(pieces: readonly ElementInfo[]): MeasuredEnd {
  const ends = pieces.flatMap(piece => (['start', 'end'] as const).map(end => ({ piece, end })))
  if (pieces[0].type !== 'hairpin') return ends[0]
  const open = ({ piece, end }: MeasuredEnd): number => {
    const [upper, lower] = arms(piece, end)
    return Math.abs(lower.y - upper.y)
  }
  return ends.reduce((best, one) => (open(one) < open(best) ? one : best))
}

/** A wedge's two arms at one end. Its outline walks the top arm, then the bottom one back. */
function arms({ points, bbox }: ElementInfo, end: 'start' | 'end'): [{ x: number; y: number }, { x: number; y: number }] {
  if (points?.length !== 4) return [bbox, { x: bbox.x, y: bbox.y + bbox.height }]
  return end === 'start' ? [points[0], points[3]] : [points[1], points[2]]
}

/** `staves` are those of the bar the measured piece is in; `away` is how far beside the mark the ruler stands. */
export function markRuler({ piece, end }: MeasuredEnd, staves: readonly StaffGeometry[], byHand: boolean, away = 0): Ruler | null {
  const staff = staffOf(piece, staves)
  if (!staff) return null
  const [top, bottom] = [staff.lineYPositions[0], staff.lineYPositions[4]]
  const tip = piece.type === 'hairpin' ? arms(piece, end) : null
  const x = tip ? tip[0].x : piece.bbox.x
  // ⭐ Beside the mark, on its outer side, with dashes back to what it measures: Sibelius's product page.
  const at = end === 'start' ? x - away : x + away
  const ys = tip ? [(tip[0].y + tip[1].y) / 2] : beginning(piece)
  const lowest = Math.max(...ys)
  const highest = Math.min(...ys)
  const ruler = { axis: 'vertical', at, byHand, ofMark: true } as const
  const witness = (y: number) => [{ at: y, to: x }]
  if (lowest < top) return { ...ruler, from: lowest, to: top, witness: witness(lowest) }
  if (highest > bottom) return { ...ruler, from: bottom, to: highest, witness: witness(highest) }
  return null
}

/** The ink's reach where the mark begins. */
function beginning({ type, guides, points, bbox }: ElementInfo): number[] {
  if (type === 'dynamic') return [bbox.y + bbox.height / 2]
  // ⚠️ A slur's box is its whole arc, and its guide exists only once it was moved: its first point is its tip.
  if (type === 'slur' && points?.length) return [points[0].y]
  // The guide leaves from the ink nearest the staff.
  return guides?.length ? [guides[0].from.y] : [bbox.y, bbox.y + bbox.height]
}

/** Its own staff; for a kind that does not say which, the one nearest what it hangs off. ⛔ Never a guess beyond that. */
function staffOf({ staff, guides }: ElementInfo, staves: readonly StaffGeometry[]): StaffGeometry | undefined {
  if (staff !== undefined) return staves.find(s => (s.staff ?? 0) === staff)
  if (staves.length === 1) return staves[0]
  const y = guides?.[0]?.to.y
  if (y === undefined) return undefined
  const away = ({ lineYPositions: l }: StaffGeometry): number => Math.max(l[0] - y, y - l[4], 0)
  return [...staves].sort((a, b) => away(a) - away(b))[0]
}
