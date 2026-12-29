/**
 * ⭐ **THE USER'S SYMBOLS, DRAWN IN THEIR BAR** — the render side of {@link GlyphMark}
 * (docs/plans/symbol-plan.md P1). Called once per measure and staff from the measure loop, after the
 * voices are drawn (a note's x does not exist before), exactly where the tempo marks are.
 *
 * ⚠️ **The y drawn here is NOT the symbol's row — it is an ORIGIN**, the staff's near line. Where the
 * row is depends on the SYSTEM (the music under the mark, and every family placed before it), so
 * `./glyphMarkLinePass` translates each symbol onto its row afterwards — the tempo mark's arrangement,
 * and for its reason: a system-scope y computed here would have to join the bar's shape key
 * (`rendering/MeasureRedrawKey`), and every bar would re-engrave whenever one note moved.
 *
 * Horizontally a symbol is CENTRED on the notehead of the event it was added to — its glyph's own
 * centre (`smuflGlyph.centerX`) over the head's centre (plan §4 (f)).
 */
import type { EngravedNote } from '../../engraved/EngravedNote'
import type { EngravedStave } from '../../engraved/EngravedStave'
import type { ChordRest, GlyphMark, Measure } from '@/types/music'
import { fracToNumber } from '@/utils/fraction'
import { smuflGlyph } from '@/engine/fonts/smuflGlyphs'
import { staffLineY } from '@/engine/engrave/staff/staffFrame'
import type { RenderPass } from '../../RenderPass'
import { drawGlyph } from '../../painter/glyphPainter'
import { staveFrame } from '../../staff/staveFrame'
import { eventHeadPoint } from '../eventHead'
import { GLYPH_MARK_SIZE_PT } from './glyphMarkStyle'

/** The staff line (on `InkBox`'s axis) a symbol is drawn on before its row is known — the near line. */
export function glyphMarkOriginLine(mark: GlyphMark): number {
  return mark.placement === 'below' ? 4 : 0
}

/**
 * Draw every symbol of this staff's lane of the bar, each in its own group carrying the mark's id
 * (`'#<id>'` — what the line pass, and later the registry and the highlight, address it by).
 *
 * @param view this staff's lane of the measure (`staffMeasureView`), so `glyphMarks` is already this
 *   staff's alone.
 * @param slots / notes the lane's slots and their drawn notes, index for index.
 * @param staffIndex which staff this lane is — what the registry files the symbol's box under.
 */
export function drawGlyphMarks(
  pass: RenderPass,
  view: Measure,
  stave: EngravedStave,
  slots: readonly ChordRest[],
  notes: readonly EngravedNote[],
  staffIndex: number,
): void {
  if (!view.glyphMarks?.length) return
  const frame = staveFrame(stave)
  const ctx = pass.context
  for (const mark of view.glyphMarks) {
    const glyph = smuflGlyph(mark.glyph)
    if (!glyph) continue // an unknown name draws nothing — ⛔ never a stand-in glyph
    const head = eventHeadPoint(mark, slots, notes, stave)
    const x = head.x - glyph.centerX * frame.spacePx
    const y = staffLineY(frame, glyphMarkOriginLine(mark))
    ctx.openGroup('glyphMark', mark.id)
    try {
      drawGlyph(ctx, 'glyphMarkLayout.glyph', glyph.char, x, y, GLYPH_MARK_SIZE_PT)
    } finally {
      ctx.closeGroup() // never leave the group open — everything after would nest inside it
    }
    // ⭐ Its box, for the press and the highlight (P3) — the glyph's INK from the table, placed where it
    //   was just stamped: data, so it is the same box in jsdom as in the browser, and ⛔ never the
    //   `<text>`'s em box, which is taller than any glyph in it. The line pass moves it with the ink.
    const sp = frame.spacePx
    pass.elementRegistry.add({
      type: 'glyphMark',
      id: mark.id,
      measure: view.number,
      staff: staffIndex,
      beat: fracToNumber(mark.beat),
      bbox: {
        x: x - glyph.box.left * sp,
        y: y - glyph.box.up * sp,
        width: (glyph.box.left + glyph.box.right) * sp,
        height: (glyph.box.up + glyph.box.down) * sp,
      },
      // ⭐ THE ATTACHMENT GUIDE (his ask, 2026-09-28) — the dotted line a selected dynamic and tempo mark
      //   already show (`interactions/elements/anchorGuideLine`). `from` is the symbol's INK nearest its note
      //   — the bottom of the ink for a symbol above, the top below — at its centre; `to` is the head it
      //   belongs to. The line pass moves `from` with the symbol and leaves `to` on the note.
      ...(head.y !== null ? {
        guides: [{
          from: { x: head.x, y: mark.placement === 'below' ? y - glyph.box.up * sp : y + glyph.box.down * sp },
          to: { x: head.x, y: head.y },
        }],
      } : {}),
    })
  }
}
