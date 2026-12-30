/**
 * ⭐ **THE PRINTED BAR NUMBER** — above the clef of the top staff, at the start of a system
 * (docs/plans/measure-number-plan.md §4). It is engraving: the PDF has it too.
 *
 * ⛔ Which bars show one, and what it says, is not decided here: `models/measureNumberOps` answers bar by bar. This
 * tells it which bars open a line, and draws.
 *
 * It takes no room in the spacing. It stands over the signs that open the line, so the CLEF is what it clears; it
 * files no claim on the ladder, since the marks above the music begin after those signs.
 * ⚠️ A number of four figures reaches past a lone clef, over the first notes: the first thing to fix if his eye
 * finds a case.
 */
import type { Clef, Score } from '@/types/music'
import { CLEF_LINES } from '@/engine/engrave/header/clefSign'
import { textRoleFamily, textRoleSizePt, textRoleSlant, textRoleWeight } from '@/engine/engrave/textRoles'
import { clefGlyph, glyphBox } from '@/engine/fonts/fontMetrics'
import { printedMeasureNumber, showsMeasureNumber } from '@/engine/models/measureNumberOps'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import type { RenderPass } from '../RenderPass'
import { drawTextRun, measureTextRun } from '../painter/glyphPainter'

export const MEASURE_NUMBER_CLASS = 'measurenumber'

/** Changeable rows, in the top staff's own spaces. */
export const MEASURE_NUMBER_STYLE = {
  /** The figures' baseline above the staff's top line — Finale's default. MuseScore's and Dorico's 2.0 stood a little
   *  far to his eye; Gould's 2.4 goes with her larger figures. The industry research, §6b. */
  baseline: 1.83,
  /** The least white between the clef's top and the figures — Finale 2014.5, measured (Gould p. 490: 0.53). */
  clefGap: 0.4,
}

/** What the drawing needs of a `MeasurePlacement`, declared structurally as the ladder's passes do. */
interface OpeningBar {
  measureNumber: number
  staffIndex: number
  isFirstInLine: boolean
  /** The bar's left end, in page px. */
  x: number
  clef: Clef
  /** This staff's drawn scale. */
  scale: number
}

/** How far above the top line the figures stand over this clef, in the staff's spaces. */
export function measureNumberBaseline(clef: Clef): number {
  const clefTop = glyphBox(clefGlyph(clef)).up - CLEF_LINES[clef]
  return Math.max(MEASURE_NUMBER_STYLE.baseline, clefTop + MEASURE_NUMBER_STYLE.clefGap)
}

/** Draw the number of every bar on the page that shows one. */
export function renderMeasureNumbers(pass: RenderPass, score: Score, placements: readonly OpeningBar[]): void {
  const registry = pass.elementRegistry
  for (const { measureNumber, staffIndex, isFirstInLine, x, clef, scale } of placements) {
    if (staffIndex !== 0) continue
    const index = score.measures.findIndex(m => m.number === measureNumber)
    if (!showsMeasureNumber(score, index, isFirstInLine)) continue
    const text = printedMeasureNumber(score, index)
    const topLine = registry.getStaffGeometry(measureNumber, 0)?.lineYPositions[0]
    if (text === null || topLine === undefined || !registry.isPainted(measureNumber, 0)) continue

    const font = {
      family: textRoleFamily('measureNumber'),
      sizePt: textRoleSizePt('measureNumber') * scale,
      weight: textRoleWeight('measureNumber'),
      style: textRoleSlant('measureNumber'),
    }
    // ⭐ Its INK is flush with the staff's left end, not its origin: an italic figure starts a little inside its own
    //   box (`left` is the reach to the LEFT of the origin, so it is negative there).
    const left = x + measureTextRun('MeasureNumber.text', text, font).left
    const ctx = pass.context
    ctx.openGroup(MEASURE_NUMBER_CLASS, `measurenumber-${score.measures[index].id}`)
    ctx.save()
    ctx.setFillStyle('#000000')
    drawTextRun(ctx, 'MeasureNumber.text', text, left, topLine - measureNumberBaseline(clef) * STAFF_SPACE_PX * scale, font)
    ctx.restore()
    ctx.closeGroup()
  }
}
