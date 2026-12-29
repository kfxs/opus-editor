/**
 * ⭐⭐ **MANUAL MODE: a collision is answered ONCE, when the mark is made — and written into its OFFSET** (his call,
 * 2026-12-29: *"the system detect first it will collide and then offset… so the properties is not lying"*).
 *
 * A point mark (an expression, a technique) has ONE automatic place: where it stands ALONE on its note. Its offset
 * is measured from there, for every mark, so offset 0 always means the same thing. When a new mark would land on one
 * already standing at its beat, this finds the first free ROW outward from the staff and the creating command stores
 * that as the new mark's offset — nothing at render time stacks or pushes anything. So the Properties window shows
 * the whole reason a mark is where it is, adding a mark never moves another, deleting one never moves the rest, and
 * a hand can still drag one over another.
 *
 * ⏭️ An AUTOMATIC mode may come one day (MuseScore's model — a layout push the offset does not show,
 * docs/research/colocated-dynamics-research.md); this is not it.
 *
 * Pure: the caller says which offsets are taken and how tall a row is (the family's ink + its gap, a house default).
 */

/** Staff spaces, y DOWN: `above` grows upward (negative), `below` downward. */
export type MarkSide = 'above' | 'below'

/**
 * The vertical offset for a new mark: 0 when no mark at its beat stands within a row of its natural place, else the
 * nearest free row beyond, going OUTWARD from the staff. `taken` are the vertical offsets of the marks already there.
 */
export function freeRowOffset(taken: readonly number[], side: MarkSide, rowSpaces: number): number {
  if (!(rowSpaces > 0)) return 0
  const outward = side === 'above' ? -1 : 1
  let y = 0
  // Each step lands one row past the OUTERMOST mark it hit — so a mark a hand moved half a row is cleared from where
  // it IS. Bounded: there are only as many marks to step past as there are marks.
  for (let i = 0; i <= taken.length; i++) {
    const hit = taken.filter(t => Math.abs(t - y) < rowSpaces - 1e-6)
    if (!hit.length) return y
    y = (outward > 0 ? Math.max(...hit) : Math.min(...hit)) + outward * rowSpaces
  }
  return y
}
