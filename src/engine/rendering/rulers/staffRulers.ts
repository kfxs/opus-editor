/**
 * **WHAT THE STAFF RULERS MEASURE** — Sibelius's *View ▸ Rulers ▸ Staff Rulers* (docs/plans/rulers-plan.md). Pure: staves
 * and sheets in, distances out. The drawing is `./drawRuler`, and knows no staff; another kind of ruler (a selected
 * mark to its staff) is another module like this one, handing over the same {@link Ruler}s.
 *
 * ⭐ **It reads what was laid out, ⛔ never a layout setting**: where the staves stand and where their OWN sheet ends,
 * asked per system. Margins, page sizes and what decides them can all change, and a ruler still tells the truth.
 */

/** One distance. `from` < `to`, along `axis`; `at` is where the line stands on the other axis. */
export interface Ruler {
  axis: 'vertical' | 'horizontal'
  from: number
  to: number
  at: number
  /** Set by the user ⇒ drawn solid; decided by the layout ⇒ dashed. */
  byHand: boolean
  /** The edges measured, as short lines back to what they belong to: none where the edge is the sheet's own. */
  witness?: { at: number; to: number }[]
  /** The free strip an upright ruler stands in, from the sheet's edge to the music: its number must live there. */
  strip?: { width: number }
  /** A mark's own: a smaller number, which stands beside the line where the distance is too short to hold it. */
  ofMark?: boolean
}

/** The first bar's staff of one system, as drawn. */
export interface RuledStaff {
  /** The system, counted down the score. */
  line: number
  staff: number
  /** Its outer lines. */
  top: number
  bottom: number
  /** Where its lines begin. */
  left: number
  /** Whether the user set the space above it, on this system. */
  spaceSetByHand: boolean
}

/** The surface one system stands on. */
export interface Sheet {
  left: number
  /** Where the music's own room begins on it — left of the staves by whatever stands at a system's start (a brace). */
  musicLeft: number
  /** Paper has a top and a bottom to measure to; the endless canvas has neither. */
  paper: { page: number; top: number; bottom: number } | null
}

export function staffRulers(staves: readonly RuledStaff[], sheetOf: (line: number) => Sheet, awayFromMusic: number): Ruler[] {
  const inOrder = [...staves].sort((a, b) => a.line - b.line || a.staff - b.staff)
  const rulers: Ruler[] = []
  inOrder.forEach((staff, i) => {
    const sheet = sheetOf(staff.line)
    const at = columnAt(sheet, awayFromMusic)
    const above = inOrder[i - 1]
    const below = inOrder[i + 1]
    const sameSheet = (other: RuledStaff | undefined): other is RuledStaff =>
      other !== undefined && sheetOf(other.line).paper?.page === sheet.paper?.page
    const vertical = { axis: 'vertical', at, strip: { width: sheet.musicLeft - sheet.left } } as const
    const topWitness = { at: staff.top, to: staff.left }

    if (sameSheet(above)) {
      rulers.push({ ...vertical, from: above.bottom, to: staff.top, byHand: staff.spaceSetByHand,
        witness: [{ at: above.bottom, to: above.left }, topWitness] })
    } else if (sheet.paper) {
      rulers.push({ ...vertical, from: sheet.paper.top, to: staff.top, byHand: staff.spaceSetByHand, witness: [topWitness] })
    }
    if (sheet.paper && !sameSheet(below)) {
      rulers.push({ ...vertical, from: staff.bottom, to: sheet.paper.bottom, byHand: false,
        witness: [{ at: staff.bottom, to: staff.left }] })
    }
    // ⭐ Solid, as Sibelius draws it. One per system: its staves all begin together.
    if (sheet.paper && staff.staff === 0) {
      rulers.push({ axis: 'horizontal', from: sheet.left, to: staff.left, at: (staff.top + staff.bottom) / 2, byHand: true })
    }
  })
  // Staves pushed over one another have no distance between them to show.
  return rulers.filter(r => r.to > r.from)
}

/** Where the rulers stand: in the free strip left of the music, and in its middle once that is narrow. */
function columnAt({ left, musicLeft }: Sheet, away: number): number {
  return Math.max(musicLeft - away, (left + musicLeft) / 2)
}
