/**
 * ⭐⭐ **SPACE ADDED BY HAND, STORED AT ITS NATURAL SIZE** (his decision, 2026-12-30: *"both like sibelius"* —
 * docs/plans/line-break-plan.md §7). A stored space means "this much, before the line is stretched"; justification
 * then spreads it with the music round it. So one number means the same thing on any line it lands on.
 *
 * This is the two readings of that rule: how far a line spreads it ({@link handSpread}, the layout's), and what a
 * GESTURE must store for the space it wants on the page ({@link handSpaceOn}). ⛔ One arithmetic, or the note slides
 * out from under the pointer.
 */
import type { MeasureWidthInfo } from './layoutConfig'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'

type SpringBar = Pick<MeasureWidthInfo, 'minWidth' | 'naturalWidth' | 'userSpace' | 'overhead'>

/** The bar at stretch 1, the hand's space taken out. */
const naturalOf = (m: SpringBar) => (m.naturalWidth ?? m.minWidth) - (m.userSpace ?? 0)
const sum = (of: (m: SpringBar) => number) => (line: readonly SpringBar[]) => line.reduce((total, m) => total + of(m), 0)
const handTotal = sum(m => m.userSpace ?? 0)
const everything = sum(m => naturalOf(m) + (m.userSpace ?? 0))
/** What can stretch: the music and the hand's space. ⛔ Not the clef, the meter or the barline's padding. */
const springs = sum(m => Math.max(0, naturalOf(m) - (m.overhead ?? 0)) + (m.userSpace ?? 0))

/**
 * How many times its natural size a line of this width draws the hand's space — the same factor its music gets.
 * With room to spare only the springs take it; a line too full squeezes everything alike.
 */
export function handSpread(line: readonly SpringBar[], availableWidth: number, maxShare: number): number {
  const needed = everything(line)
  const spare = availableWidth - needed
  const claim = springs(line)
  const spread = needed <= 0 ? 1 : spare > 0 && claim > 0 ? 1 + spare / claim : availableWidth / needed
  // ⚠️ However far it is spread, a line's dead gaps may not take the music's room.
  const total = handTotal(line)
  const cap = availableWidth * maxShare
  return total * spread > cap ? cap / total : spread
}

/** One stored space ⇄ its size on the page, both in staff spaces. */
export interface HandSpace {
  drawn(stored: number): number
  stored(drawn: number): number
}

/** Ten-thousandths of a staff space: what a gesture stores, so going there and back returns to exactly nothing. */
const GRAIN = 1e4
const settled = (space: number) => (Math.abs(space) < 1e-3 ? 0 : Math.round(space * GRAIN) / GRAIN)

/**
 * The conversion for ONE space in this bar, off the last render. ⭐ It is not a division: the space is one of the
 * springs, so making it bigger tightens the line it is measured on. Solved for that, the page moves by what the hand
 * did. ⚠️ `now` is the space as stored at the grab; ask once and keep the answer for the whole drag.
 */
export function handSpaceOn(
  layout: ReadonlyMap<number, MeasureWidthInfo>, measureNumber: number, now: number,
): HandSpace {
  const info = layout.get(measureNumber)
  const spread = info?.handSpread
  if (!info || spread === undefined) return { drawn: s => s, stored: s => s } // nothing justified: natural IS drawn
  const line = [...layout.values()].filter(m => m.lineNumber === info.lineNumber)
  const claim = (spread >= 1 ? springs(line) : everything(line)) / STAFF_SPACE_PX
  const others = claim - now
  const width = claim * spread
  return {
    drawn: s => s * width / (others + s),
    // ⚠️ A space asking for the whole line has no natural size; hold it just short.
    stored: d => settled(d * others / (width - Math.min(d, width * 0.95))),
  }
}
