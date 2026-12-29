/**
 * ⭐ **TECHNIQUE TEXT, DRAWN IN ITS BAR** — the render side of {@link TechniqueText}
 * (docs/plans/technique-text-plan.md T1). Called once per measure and staff from the measure loop, after
 * the voices are drawn (a note's x does not exist before), beside the symbols.
 *
 * ⚠️ **The y drawn here is NOT the mark's row — it is an ORIGIN**, the staff's near line, for the symbols'
 * reason: the row depends on the SYSTEM, so `./techniqueLinePass` translates each mark onto it afterwards
 * (a system-scope y here would have to join the bar's shape key, `rendering/MeasureRedrawKey`).
 *
 * ⭐ **Horizontally it starts where expression words start** — the text's left edge on the notehead's
 * CENTRE, running right (his call, 2026-12-29: `dynamics/dynamicMarkAnchor` anchors prose there).
 */
import type { EngravedNote } from '../../engraved/EngravedNote'
import type { EngravedStave } from '../../engraved/EngravedStave'
import type { ChordRest, Measure, TechniqueText } from '@/types/music'
import { staffLineY } from '@/engine/engrave/staff/staffFrame'
import type { RenderPass } from '../../RenderPass'
import { drawTextRun } from '../../painter/glyphPainter'
import { staveFrame } from '../../staff/staveFrame'
import { eventHeadPoint } from '../eventHead'
import { techniqueTextFont } from './techniqueStyle'

/** The staff line (on `InkBox`'s axis) a technique is drawn on before its row is known — the near line. */
export function techniqueOriginLine(mark: TechniqueText): number {
  return mark.placement === 'below' ? 4 : 0
}

/**
 * Draw every technique of this staff's lane of the bar, each in its own group carrying the mark's id
 * (`'#<id>'` — what the line pass addresses it by).
 *
 * @param view this staff's lane of the measure (`staffMeasureView`), so `techniques` is this staff's alone.
 * @param slots / notes the lane's slots and their drawn notes, index for index.
 */
export function drawTechniques(
  pass: RenderPass,
  view: Measure,
  stave: EngravedStave,
  slots: readonly ChordRest[],
  notes: readonly EngravedNote[],
): void {
  if (!view.techniques?.length) return
  const frame = staveFrame(stave)
  const ctx = pass.context
  for (const mark of view.techniques) {
    if (mark.text.trim() === '') continue
    const x = eventHeadPoint(mark, slots, notes, stave).x
    const y = staffLineY(frame, techniqueOriginLine(mark))
    ctx.openGroup('technique', mark.id)
    try {
      drawTextRun(ctx, 'techniqueLayout.text', mark.text, x, y, techniqueTextFont())
    } finally {
      ctx.closeGroup() // never leave the group open — everything after would nest inside it
    }
  }
}
