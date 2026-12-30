/**
 * **THE STAFF A MARK BELONGS TO, as last drawn** — what its distance is measured from: by the selection rulers
 * (`rendering/rulers/markRuler`) and by *Align in a row* (`interactions/elements/alignRow`).
 *
 * ⛔ Never a guess: undefined when the render does not say.
 */
import type { ElementInfo, ElementRegistry, StaffGeometry } from '../ElementRegistry'

export function staffOfMark(
  registry: Pick<ElementRegistry, 'getById' | 'allStaffGeometries'>, mark: ElementInfo,
): StaffGeometry | undefined {
  // A slur's entry names no bar, only the note it begins on.
  const note = mark.measure === undefined && mark.fromNoteId ? registry.getById(mark.fromNoteId) : null
  const measure = note ? note.measure : mark.measure
  const staff = note ? note.staff ?? 0 : mark.staff
  const staves = registry.allStaffGeometries().filter(s => s.measure === measure)
  if (staff !== undefined) return staves.find(s => (s.staff ?? 0) === staff)
  if (staves.length <= 1) return staves[0]
  // A dynamic's and a tempo's name no staff: theirs is the one nearest what they hang off.
  const y = mark.guides?.[0]?.to.y
  if (y === undefined) return undefined
  const away = ({ lineYPositions: l }: StaffGeometry): number => Math.max(l[0] - y, y - l[4], 0)
  return [...staves].sort((a, b) => away(a) - away(b))[0]
}
