/**
 * TECHNIQUE TEXT (`pizz.`, `arco`) — words above (or below) a staff at an event (docs/plans/technique-text-plan.md
 * T4). Selected by its own id, since several may stand on one note — the symbol's arrangement (`./glyphMark`).
 *
 * A double-click re-opens its words in the inline box (the tempo's and the dynamic's gesture); a press that travels
 * drags its ink (`../drags/techniqueText`); the arrows nudge it (`./techniqueTextKeys`).
 */
import { dbg } from '@/utils/debug'
import type { ClickableElementSpec } from './chain'
import { ELEMENT_SELECTION_FILL } from '@/utils/selectionColors'
import { paintTextMark } from './recolour'
import { paintAnchorGuideLine } from './anchorGuideLine'
import { TECHNIQUE_TEXT_KEYS } from './techniqueTextKeys'
import { beginTechniqueDrag } from '../drags/techniqueText'

/** How far outside its box a press still lands on it — the symbol's slack. */
const PAD_PX = 3

export const TECHNIQUE_TEXT_ELEMENT: ClickableElementSpec = {
  kind: 'techniqueText',
  hit({ event, registry, x, y, closestElement }, deps) {
    const at = registry.getByType('techniqueText').find(el => {
      const b = el.bbox
      return x >= b.x - PAD_PX && x <= b.x + b.width + PAD_PX
        && y >= b.y - PAD_PX && y <= b.y + b.height + PAD_PX
    }) ?? null
    if (!at?.id) return false
    // Never steal a press that lands on a note or rest body — a high note can reach up into the box.
    if (closestElement && registry.hitsNoteOrRestBody(closestElement, x, y)) return false
    // Double-click → edit the words in place. `preventDefault` so the browser's mousedown focus does not take
    // the focus back from the box the moment it opens (the tempo's note).
    if (deps.isDoubleClick('technique', at.id)) {
      event.preventDefault()
      dbg(`✓ Editing technique | id:${at.id}`)
      deps.openEditor('technique', at.id)
      return true
    }
    dbg(`✓ Technique selected | id:${at.id}`)
    // Click = select; a press that travels drags its ink — armed inside `pick`, the order every mark uses:
    // assignment, then arm, then repaint.
    const id = at.id
    return deps.pick(
      { kind: 'techniqueText', id },
      () => deps.arm(door => beginTechniqueDrag(door.host, id, { x, y }), event),
    )
  },
  // ⭐ The dotted ATTACHMENT GUIDE to its note — the symbol's, drawn from the two ends the render measured
  //   (`rendering/marks/technique/techniqueLayout`).
  highlight: ctx => paintAnchorGuideLine(ctx),
  // ⭐ Its words, recoloured inside its OWN `<g>` (opened as `#<id>`) — asked for EVERY selected technique, the one a
  //   click picked and each one a passage box swept in (T4c-2).
  ink: (ctx, id) => {
    const group = ctx.svg.querySelector(`[id="${id}"]`)
    if (group) paintTextMark(ctx, group, ELEMENT_SELECTION_FILL, 'selected-technique')
  },
  keys: TECHNIQUE_TEXT_KEYS,
}
