/**
 * ⭐ **THE WORDS ONTO THEIR ROW** (docs/plans/lyrics-plan.md §3) — the post-measure pass that moves every
 * syllable from where `./lyricLayout` drew it to its level row, and centres it unless it is held.
 *
 * ## Its rung — the order of the calls in `ScoreRenderer` IS the ladder
 *
 * Wired in after the PEDALS: the words stand outside everything else below the staff (all three engines). It
 * reads what the others took — the notes' ink, `pass.occupiedBands`, the drawn slurs and ties — over the WHOLE
 * system, and files its own claim. ⛔ No priority table.
 *
 * A TRANSLATE that is SET, never added, so it is idempotent over a reused bar.
 *
 * ⭐ The row is worked out for a staff with NO words too: the box a first syllable is typed in has to stand
 * where the word will (`ElementRegistry.setLyricRowY`).
 */
import type { Measure } from '@/types/music'
import type { Column } from '@/engine/layout/spacing'
import { mergeInkBands, staffInkBand } from '@/engine/layout/inkBand'
import { bandOver, markBand, measureStartOffsets } from '@/engine/layout/outsideStaffBand'
import { curveObstacleBand } from '@/engine/layout/curveObstacleBand'
import { lyricLineDrop, lyricRowBaseline } from '@/engine/layout/lyricRow'
import { staffLineY } from '@/engine/engrave/staff/staffFrame'
import { isSyllable } from '@/engine/models/lyricOps'
import { sustainedSyllables } from '@/engine/models/lyricSpans'
import { sungNoteId, syllableOffset } from '@/engine/models/syllableOps'
import { matchesStaff } from '@/engine/models/staffContent'
import { fracAdd } from '@/utils/fraction'
import { measureCapacityFrac } from '@/utils/measureCapacity'
import type { RenderPass } from '../../RenderPass'
import { noteRuler } from '../../engraved/noteRuler'
import { placedNoteX, placedStaffFrame, type PlacedBar } from '../../staff/staveFrame'
import { staffSpacesToPixels } from '../../staff/staffSpace'
import { drawLyricConnectors, rowKey } from './lyricConnectorPass'
import { CENTRE_ATTR, LYRIC_ORIGIN_LINE } from './lyricLayout'
import { measureWord } from './lyricRuler'
import { lyricInk } from './lyricStyle'

/** What the pass needs of a `MeasurePlacement`. */
interface LyricPlacement extends PlacedBar {
  measureNumber: number
  staffIndex: number
  /** Which system it is on: with the staff, the scope of one row. */
  line: number
  system: { columns: Column[] }
}

export function placeLyricsOnRow(
  pass: RenderPass, placements: readonly LyricPlacement[], staffIds: readonly (string | undefined)[],
): void {
  const svg = pass.painter?.svg as SVGSVGElement | undefined
  const starts = measureStartOffsets(pass.score)
  // From the SCORE, ⛔ not a placement's view — a preview's placements are older than the score.
  const byNumber = new Map<number, Measure>(pass.score.measures.map(m => [m.number, m]))
  const held = sustainedSyllables(pass.score)
  const ink = lyricInk()

  const rows = new Map<string, LyricPlacement[]>()
  const baselines = new Map<string, number>()
  for (const p of placements) {
    const key = rowKey(p)
    const row = rows.get(key)
    if (row) row.push(p)
    else rows.set(key, [p])
  }

  for (const row of rows.values()) {
    const bars = [...row].sort((a, b) => a.measureNumber - b.measureNumber)
    const [first, last] = [bars[0], bars[bars.length - 1]]
    const lastBar = byNumber.get(last.measureNumber)
    const from = starts.get(first.measureNumber)
    const lastStart = starts.get(last.measureNumber)
    if (!lastBar || !from || !lastStart) continue
    const to = fracAdd(lastStart, measureCapacityFrac(lastBar))
    const staffId = staffIds[first.staffIndex]
    // ⭐ Where the staff is THIS render: the curves were drawn there, and a reused bar's stave says where it was.
    const frame = placedStaffFrame(first)

    const music = staffInkBand(bars.flatMap(b => b.system.columns), staffId, staffIds[0])
    const marks = bandOver(pass.occupiedBands, first.line, staffId, 'below', from, to, staffIds[0])
    const curves = curveObstacleBand(
      pass.drawnCurves, { staff: first.staffIndex, line: first.line, fromX: -Infinity, toX: Infinity }, frame)
    const baseline = lyricRowBaseline(mergeInkBands(mergeInkBands(music, marks), curves), ink)

    baselines.set(rowKey(first), staffLineY(frame, 0) + staffSpacesToPixels(baseline, frame))

    let lowest = 0
    for (const bar of bars) {
      const y = staffLineY(placedStaffFrame(bar), 0) + staffSpacesToPixels(baseline, frame)
      pass.elementRegistry.setLyricRowY(bar.measureNumber, bar.staffIndex, y * bar.scale)
      for (const slot of byNumber.get(bar.measureNumber)?.slots ?? []) {
        if (!slot.lyrics || !matchesStaff(slot.staffId, staffId, pass.score)) continue
        for (const lyric of slot.lyrics) {
          if (!isSyllable(lyric)) continue
          lowest = Math.max(lowest, lyric.line)
          const el = svg?.querySelector(`[id="${lyric.id}"]`)
          if (!el) continue
          // The hand offset is this word's alone: the row, its claim and the spacing do not hear of it.
          const hand = syllableOffset(pass.score, lyric.id)
          const dx = (held.has(lyric.id) ? 0 : Number(el.getAttribute(CENTRE_ATTR)) || 0) + staffSpacesToPixels(hand.x, frame)
          const fromTop = baseline + lyricLineDrop(lyric.line) + hand.y
          const dy = staffSpacesToPixels(fromTop - LYRIC_ORIGIN_LINE, frame)
          el.setAttribute('transform', `translate(${dx}, ${dy})`)
          const note = pass.staveNoteMap.get(sungNoteId(slot))?.staveNote
          if (!note) continue
          // Its box, for the press: in the PAGE's space, like every entry.
          const px = (spaces: number): number => staffSpacesToPixels(spaces, frame) * bar.scale
          pass.elementRegistry.add({
            type: 'lyricSyllable', id: lyric.id, measure: bar.measureNumber, staff: bar.staffIndex,
            bbox: {
              x: (placedNoteX(bar, noteRuler(note).originX) + dx) * bar.scale,
              y: staffLineY(placedStaffFrame(bar), 0) * bar.scale + px(fromTop - ink.above),
              width: px(measureWord(lyric.text).width), height: px(ink.above + ink.below),
            },
          })
        }
      }
    }
    if (lowest > 0) {
      const top = markBand(baseline, ink)
      const bottom = markBand(baseline + lyricLineDrop(lowest), ink)
      pass.occupiedBands.push({ line: first.line, staffId, side: 'below', from, to, band: { top: top.top, bottom: bottom.bottom } })
    }
  }
  drawLyricConnectors(pass, placements, baselines)
}
