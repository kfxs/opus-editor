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
import { techniqueMarkInk, techniqueSymbolRaisePx, techniqueSymbolSizePt, techniqueTextFont } from './techniqueStyle'
import { fracToNumber } from '@/utils/fraction'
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
 * @param staffIndex which staff this lane is — what the registry files the mark's box under (T4).
 */
export function drawTechniques(
  pass: RenderPass,
  view: Measure,
  stave: EngravedStave,
  slots: readonly ChordRest[],
  notes: readonly EngravedNote[],
  staffIndex: number,
): void {
  if (!view.techniques?.length) return
  const frame = staveFrame(stave)
  const ctx = pass.context
  for (const mark of view.techniques) {
    if (mark.text.trim() === '') continue
    if (mark.id === pass.suppressedTextId) continue // being typed in: the editor shows it instead
    const head = eventHeadPoint(mark, slots, notes, stave)
    const x = head.left
    const y = staffLineY(frame, techniqueOriginLine(mark))
    const group = ctx.openGroup('technique', mark.id) as SVGGElement | undefined
    try {
      drawTechniqueText(ctx, mark.text, x, y)
    } finally {
      ctx.closeGroup() // never leave the group open — everything after would nest inside it
    }
    // ⭐ Its box, for the press and the highlight (T4) — HORIZONTALLY the drawn group (a font measurement:
    //   0 wide in jsdom), VERTICALLY its baseline and the mark's own ink extents, ⛔ never the group's y:
    //   a symbol run's em box reaches far above and below the words (the tempo mark's lesson). The line pass
    //   moves it with the ink.
    const ink = techniqueMarkInk(mark.text)
    const sp = frame.spacePx
    let left = x
    let width = 0
    try {
      const box = group?.getBBox?.()
      if (box && box.width > 0) { left = box.x; width = box.width }
    } catch { /* not laid out (jsdom) — a zero-wide box at the anchor */ }
    const above = mark.placement !== 'below'
    pass.elementRegistry.add({
      type: 'techniqueText',
      id: mark.id,
      measure: view.number,
      staff: staffIndex,
      beat: fracToNumber(mark.beat),
      bbox: { x: left, y: y - ink.above * sp, width, height: (ink.above + ink.below) * sp },
      // ⭐ THE ATTACHMENT GUIDE to its note (the symbol's and the dynamic's): from the words' ink nearest the note
      //   to the head it belongs to. The line pass moves `from` with the words and leaves `to` on the note.
      ...(head.y !== null ? {
        guides: [{
          from: { x, y: above ? y + ink.below * sp : y - ink.above * sp },
          to: { x: head.x, y: head.y },
        }],
      } : {}),
    })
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
