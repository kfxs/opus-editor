/**
 * A LINE BREAK's icon — click it, and Delete joins the two lines again (docs/plans/line-break-plan.md P3). The
 * drawing and its box are `engine/rendering/staff/lineBreakMark`'s.
 */
import { dbg } from '@/utils/debug'
import { ELEMENT_SELECTION_FILL } from '@/utils/selectionColors'
import { lineBreakMarkId } from '@/engine/rendering/staff/lineBreakMark'
import { selectedOf } from '../state/EditorState'
import type { ClickableElementSpec } from './chain'
import { paintFill } from './recolour'

/** Forgiveness round a small icon, and the air inside the selected one's frame. */
const PRESS_PAD_PX = 4

export const LINE_BREAK_ELEMENT: ClickableElementSpec = {
  kind: 'lineBreak',

  hit({ registry, x, y }, deps) {
    const pad = PRESS_PAD_PX
    const icon = registry.getByType('lineBreak').find(({ bbox: b }) =>
      x >= b.x - pad && x <= b.x + b.width + pad && y >= b.y - pad && y <= b.y + b.height + pad)
    if (!icon?.id) return false
    dbg(`✓ Line break selected | after measure:${icon.measure}`)
    return deps.pick({ kind: 'lineBreak', id: icon.id })
  },

  // ⭐ The icon is blue already, so the selection colour alone would hardly show: a FRAME says "picked".
  highlight: ctx => {
    const id = selectedOf(ctx.state, 'lineBreak')?.id
    const box = id && ctx.registry.getByType('lineBreak').find(el => el.id === id)?.bbox
    if (!box) return
    paintFill(ctx, ctx.svg.querySelectorAll<SVGElement>(`[id="${lineBreakMarkId(id)}"] path`), ELEMENT_SELECTION_FILL)
    const frame = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    for (const [name, value] of Object.entries({
      x: box.x - PRESS_PAD_PX, y: box.y - PRESS_PAD_PX,
      width: box.width + 2 * PRESS_PAD_PX, height: box.height + 2 * PRESS_PAD_PX, rx: 2,
      fill: ELEMENT_SELECTION_FILL, 'fill-opacity': 0.12, stroke: ELEMENT_SELECTION_FILL, 'stroke-width': 1,
      class: 'line-break-frame', 'pointer-events': 'none',
    })) frame.setAttribute(name, String(value))
    ctx.addNode(ctx.svg, frame)
  },
}
