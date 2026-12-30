/**
 * **THE SELECTION RULERS** — *View ▸ Rulers ▸ Selection rulers*: how far each selected mark stands from its staff
 * (docs/plans/rulers-plan.md). Every selected mark, a click's one and a passage box's many. The distance is
 * `rendering/rulers/markRuler`'s; which marks, and whether each was moved by hand, is here.
 */
import { staffOfMark } from '@/engine/layout/markStaff'
import { markRuler, measuredEnd } from '@/engine/rendering/rulers/markRuler'
import { RULER_STYLE } from '@/engine/rendering/rulers/drawRuler'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { rulerNode } from '@/engine/rendering/rulers/rulerNode'
import type { EngravingOverride } from '@/types/music'
import { MARK_KINDS, type MarkKind } from '../clipboard/enclosedMarks'
import { selectedIdsOf } from '../state/EditorState'
import { shownInvisibles } from '../state/invisibles'
import type { HighlightContext } from './highlightContext'

export function paintSelectionRulers(ctx: HighlightContext): void {
  if (!shownInvisibles(ctx.state.invisibles).selectionRulers) return
  const { registry } = ctx
  const overrides = ctx.engine.getScore().engravingOverrides
  for (const kind of MARK_KINDS as ReadonlySet<MarkKind>) {
    for (const id of selectedIdsOf(ctx.state, kind)) {
      const pieces = registry.getByType(kind).filter(entry => entry.id === id)
      if (pieces.length === 0) continue
      const { piece, end } = measuredEnd(pieces)
      const staff = staffOfMark(registry, piece)
      if (!staff) continue
      const ruler = markRuler({ piece, end }, staff, movedVertically(overrides?.[id], end),
        RULER_STYLE.awayFromMark * STAFF_SPACE_PX)
      if (ruler) ctx.addNode(ctx.svg, rulerNode(ruler))
    }
  }
}

/** Whether a hand moved it up or down, the whole mark or the `measured` end of it. ⭐ Read by FIELD, so a new kind's offset counts. */
export function movedVertically(overrides: readonly EngravingOverride[] | undefined, measured: 'start' | 'end' = 'start'): boolean {
  return (overrides ?? []).some(o => {
    const { y, outward, [measured]: end } = o as { y?: number; outward?: number; start?: { y?: number } | number; end?: { y?: number } | number }
    return !!y || !!outward || (typeof end === 'object' && !!end.y)
  })
}
