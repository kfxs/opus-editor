/**
 * ⭐ **ALIGN IN A ROW — `Ctrl+Shift+R` on a group of marks** puts them on ONE line: Sibelius's
 * *Layout › Align in a Row* (his ask, 2026-09-22: *"you have two hairpin that does not have the same
 * y position cause they are offseted both vertical… you press the shortcut and it makes the hairpins
 * you have selected all the same line"*).
 *
 * ⭐ **Each member keeps to ITS OWN STAFF** (his ask, 2026-12-30): the row is one DISTANCE from the staff, not one height on
 * the page, so marks on two systems or two staves each line up beside theirs. Sibelius's manual: *"aligns them to the same
 * distance above or below the staff to which they are attached"*. Two hairpins of two systems used to meet between them.
 *
 * ⭐ **The row is the AVERAGE of where the members were drawn** — Sibelius's rule, and the one that
 * makes the verb symmetric: nobody wins, the group meets in the middle. Where a member IS, vertically,
 * is the centre of its box in the last render (the registry's), and that is not a rough choice for
 * the dynamics family: a dynamic's registered box runs `baseline − above … baseline + below`
 * (`rendering/marks/dynamics/DynamicsLayout`), so its centre is `baseline + (below − above) / 2` —
 * exactly the hairpin's axis (`HairpinRenderer.axisOffsetSpaces`). A `p` and a wedge aligned here
 * land on the same dynamics LINE, which is the alignment Sibelius's own command famously gets wrong
 * (its hairpins sit low against the letters, because it aligns a position attribute, not the line).
 *
 * ⭐ **Nothing about moving a mark is reinvented here** — `./groupKeys`'s arrangement: each member is
 * handed to ITS OWN kind's `keys.nudge` with the vertical distance to the row, in that mark's own
 * staff-spaces (its drawn staff's, `layout/markStaff`, so a small staff's mark travels the right number
 * of pixels), inside one `runBatch` — one undo entry, one render. A member its family refuses (the
 * page limit, the band) stays put; the others still meet.
 *
 * ⛔ **Marks ONLY, two or more, DRAWN.** A selection holding a note declines (`markGroup`'s rule). A
 * member the last render did not draw (culled, linear view) has no y to average and is left out; if
 * fewer than two remain there is no row to make and the verb declines.
 *
 * ⛔ No *Align in a Column* (`Ctrl+Shift+C`), and no reset: `Ctrl+Backspace` on the group already puts
 * every member back to the engraver's place (`./groupKeys.resetMarkGroup`), his call.
 */
import type { ElementType } from '../../engine/ElementRegistry'
import type { SelectedElement } from '../state/EditorState'
import { staffOfMark } from '@/engine/layout/markStaff'
import { ELEMENT_SPECS } from './chain'
import { markGroup, overGroup } from './groupKeys'
import type { KeysCtx } from './keys'

/** A press whose whole journey is under this many staff-spaces is no press at all. */
const ALREADY_IN_ROW_SS = 1e-6

/** Where one member stands in the last render, and the scale its nudge is measured in. */
interface DrawnMember {
  key: string
  /** The centre of its drawn box, page pixels. */
  y: number
  /** Its staff's outer lines. */
  top: number
  bottom: number
  /** Pixels per staff-space where it was drawn. */
  spacePx: number
}

/** The member's drawn position — null when the last render drew it nowhere, or does not say on which staff. */
function drawnMember(ctx: Pick<KeysCtx, 'engine'>, element: SelectedElement): DrawnMember | null {
  if (!('id' in element)) return null
  const registry = ctx.engine.getElementRegistry()
  const kind = element.kind as ElementType
  const drawn = registry.getByType(kind).find(e => e.id === element.id)
  if (!drawn) return null
  const staff = staffOfMark(registry, drawn)
  if (!staff || !(staff.lineSpacing > 0)) return null
  return {
    key: `${element.kind}:${element.id}`, y: drawn.bbox.y + drawn.bbox.height / 2,
    top: staff.lineYPositions[0], bottom: staff.lineYPositions[4], spacePx: staff.lineSpacing,
  }
}

/** The selected marks a row can be made of, by key — or null when there are not two of them. */
function rowMembers(ctx: Pick<KeysCtx, 'engine' | 'state'>): Map<string, DrawnMember> | null {
  if (ctx.state.selectedElement) return null
  const drawn = new Map<string, DrawnMember>()
  for (const item of markGroup(ctx) ?? []) {
    const member = drawnMember(ctx, item as SelectedElement)
    if (member) drawn.set(member.key, member)
  }
  return drawn.size < 2 ? null : drawn
}

/** Whether there is anything to align — what the menu's row is lit by (*Edit ▸ Align ▸ Row*). */
export function canAlignMarkRow(state: KeysCtx['state'], engine: KeysCtx['engine'] | null): boolean {
  return engine !== null && rowMembers({ state, engine }) !== null
}

/** `Ctrl+Shift+R`: every selected mark to one distance from its own staff, the average of theirs. */
export function alignMarkRow(ctx: KeysCtx): boolean {
  const drawn = rowMembers(ctx)
  if (!drawn) return false
  const members = [...drawn.values()]
  // From the line they all stand beyond: a small staff's two lines are nearer each other than a full one's.
  const allBelow = members.every(member => member.y > (member.top + member.bottom) / 2)
  const fromStaff = (member: DrawnMember): number => member.y - (allBelow ? member.bottom : member.top)
  const row = members.reduce((sum, member) => sum + fromStaff(member), 0) / members.length

  return overGroup(ctx, 'Align marks in a row', (quiet, element) => {
    const member = 'id' in element ? drawn.get(`${element.kind}:${element.id}`) : undefined
    if (!member) return false
    const dy = (row - fromStaff(member)) / member.spacePx // SCREEN staff-spaces: +down, the rows' convention
    if (Math.abs(dy) < ALREADY_IN_ROW_SS) return false
    return ELEMENT_SPECS[element.kind].keys?.nudge?.(quiet, element, 0, dy) ?? false
  })
}
