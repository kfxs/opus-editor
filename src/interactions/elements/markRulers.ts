/**
 * **THE RULERS OF THE MARKS** — how far each stands from its staff (docs/plans/rulers-plan.md): *View ▸ Rulers ▸ Selection
 * rulers* for the selected ones, a click's one and a passage box's many; *Object rulers* for every one drawn. The distance is
 * `rendering/rulers/markRuler`'s; which marks, and whether each was moved by hand, is here.
 *
 * ⭐ A new kind of mark is measured by joining `MARK_KINDS`, as it must for the box and the group: ⛔ no list of its own here.
 */
import { staffOfMark } from '@/engine/layout/markStaff'
import type { ElementInfo } from '@/engine/ElementRegistry'
import { markRuler, measuredEnd } from '@/engine/rendering/rulers/markRuler'
import { RULER_STYLE } from '@/engine/rendering/rulers/drawRuler'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { rulerNodes } from '@/engine/rendering/rulers/rulerNodes'
import type { EngravingOverride } from '@/types/music'
import { MARK_KINDS, type MarkKind } from '../clipboard/enclosedMarks'
import { selectedIdsOf } from '../state/EditorState'
import { shownInvisibles } from '../state/invisibles'
import type { HighlightContext } from './highlightContext'

export function paintMarkRulers(ctx: HighlightContext): void {
  const { objectRulers, selectionRulers } = shownInvisibles(ctx.state.invisibles)
  if (!objectRulers && !selectionRulers) return
  const overrides = ctx.engine.getScore().engravingOverrides
  const rulers = [...MARK_KINDS as ReadonlySet<MarkKind>].flatMap(kind => {
    const drawn = piecesById(ctx.registry.getByType(kind))
    const ids = objectRulers ? drawn.keys() : selectedIdsOf(ctx.state, kind)
    return [...ids].flatMap(id => {
      const pieces = drawn.get(id)
      if (!pieces) return []
      const { piece, end } = measuredEnd(pieces)
      const staff = staffOfMark(ctx.registry, piece)
      const ruler = staff && markRuler({ piece, end }, staff, movedVertically(overrides?.[id], end),
        RULER_STYLE.awayFromMark * STAFF_SPACE_PX)
      return ruler ? [ruler] : []
    })
  })
  if (rulers.length > 0) ctx.addNode(ctx.svg, rulerNodes(rulers))
}

/** A mark's pieces, one per system it crosses, in the order drawn. */
function piecesById(entries: readonly ElementInfo[]): Map<string, ElementInfo[]> {
  const byId = new Map<string, ElementInfo[]>()
  for (const entry of entries) {
    if (entry.id === undefined || entry.unseen) continue
    const pieces = byId.get(entry.id)
    if (pieces) pieces.push(entry)
    else byId.set(entry.id, [entry])
  }
  return byId
}

/** Whether a hand moved it up or down, the whole mark or the `measured` end of it. ⭐ Read by FIELD, so a new kind's offset counts. */
export function movedVertically(overrides: readonly EngravingOverride[] | undefined, measured: 'start' | 'end' = 'start'): boolean {
  return (overrides ?? []).some(o => {
    const { y, outward, [measured]: end } = o as { y?: number; outward?: number; start?: { y?: number } | number; end?: { y?: number } | number }
    return !!y || !!outward || (typeof end === 'object' && !!end.y)
  })
}
