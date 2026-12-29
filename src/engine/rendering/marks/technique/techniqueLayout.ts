/**
 * ⭐ **TECHNIQUE TEXT, DRAWN IN ITS BAR** — the render side of {@link TechniqueText}
 * (docs/plans/technique-text-plan.md T1). Called once per measure and staff from the measure loop, after
 * the voices are drawn (a note's x does not exist before), beside the symbols.
 *
 * ⚠️ **The y drawn here is NOT the mark's row — it is an ORIGIN**, the staff's near line, for the symbols'
 * reason: the row depends on the SYSTEM, so `./techniqueLinePass` translates each mark onto it afterwards
 * (a system-scope y here would have to join the bar's shape key, `rendering/MeasureRedrawKey`).
 *
 * ⭐ **Horizontally it starts at the notehead's LEFT edge, running right — LilyPond's rule.** His rule,
 * 2026-12-29: *"if is not clear in gould we should use lilypond"*, and no book states one. LilyPond's
 * `TextScript` has `self-alignment-X #f` and `parent-alignment-X #f` (`scm/define-grobs.scm`), so
 * `Self_alignment_interface::aligned_on_parent` adds nothing (`lily/self-alignment-interface.cc:159-175`):
 * the text's origin sits on its parent's — the NOTE COLUMN (`lily/text-engraver.cc:85-98`), whose origin is
 * the head's left edge. MuseScore agrees. ⚠️ Not the expression words' point (the head's centre,
 * `dynamics/dynamicMarkAnchor`) — half a head to the right.
 */
import type { EngravedNote } from '../../engraved/EngravedNote'
import type { EngravedStave } from '../../engraved/EngravedStave'
import type { ChordRest, Measure, TechniqueText } from '@/types/music'
import { staffLineY } from '@/engine/engrave/staff/staffFrame'
import type { RenderPass } from '../../RenderPass'
import { drawGlyph, drawTextRun } from '../../painter/glyphPainter'
import { keepSpaces } from '../../painter/keepSpaces'
import { staveFrame } from '../../staff/staveFrame'
import { eventHeadPoint } from '../eventHead'
import { techniqueSymbolRaisePx, techniqueSymbolSizePt, techniqueTextFont } from './techniqueStyle'
import { techniqueRuns } from './techniqueRuns'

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
    if (mark.id === pass.suppressedTextId) continue // being typed in: the editor shows it instead
    const x = eventHeadPoint(mark, slots, notes, stave).left
    const y = staffLineY(frame, techniqueOriginLine(mark))
    ctx.openGroup('technique', mark.id)
    try {
      drawTechniqueText(ctx, mark.text, x, y)
    } finally {
      ctx.closeGroup() // never leave the group open — everything after would nest inside it
    }
  }
}

/**
 * Draw a technique's string at (x, y), its baseline — the runs laid end to end, each answering how wide it
 * was drawn: words in the `technique` row's face, each symbol in the music face at `techniqueSymbol`'s size,
 * raised to stand on the words' baseline (`./techniqueStyle`).
 */
export function drawTechniqueText(ctx: RenderPass['context'], text: string, x: number, y: number): void {
  for (const run of techniqueRuns(text)) {
    x += run.kind === 'words'
      ? drawTextRun(ctx, 'techniqueLayout.text', keepSpaces(run.text), x, y, techniqueTextFont())
      : drawGlyph(ctx, 'techniqueLayout.glyph', run.glyph.char, x, y - techniqueSymbolRaisePx(run.glyph), techniqueSymbolSizePt())
  }
}
