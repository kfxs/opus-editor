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
import { isSyllable, sustainedSyllables } from '@/engine/models/lyricOps'
import { matchesStaff } from '@/engine/models/staffContent'
import { fracAdd } from '@/utils/fraction'
import { measureCapacityFrac } from '@/utils/measureCapacity'
import type { EngravedStave } from '../../engraved/EngravedStave'
import type { RenderPass } from '../../RenderPass'
import { staveFrame } from '../../staff/staveFrame'
import { staffSpacesToPixels } from '../../staff/staffSpace'
import { CENTRE_ATTR, LYRIC_ORIGIN_LINE } from './lyricLayout'
import { lyricInk } from './lyricStyle'

/** What the pass needs of a `MeasurePlacement`. */
interface LyricPlacement {
  measureNumber: number
  scale: number
  staffIndex: number
  /** Which system it is on: with the staff, the scope of one row. */
  line: number
  system: { columns: Column[] }
  stave: EngravedStave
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
  for (const p of placements) {
    const key = `${p.line}|${p.staffIndex}`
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
    const frame = staveFrame(first.stave)

    const music = staffInkBand(bars.flatMap(b => b.system.columns), staffId, staffIds[0])
    const marks = bandOver(pass.occupiedBands, first.line, staffId, 'below', from, to, staffIds[0])
    const curves = curveObstacleBand(
      pass.drawnCurves, { staff: first.staffIndex, line: first.line, fromX: -Infinity, toX: Infinity }, frame)
    const baseline = lyricRowBaseline(mergeInkBands(mergeInkBands(music, marks), curves), ink)

    let lowest = 0
    for (const bar of bars) {
      const y = staffLineY(staveFrame(bar.stave), 0) + staffSpacesToPixels(baseline, frame)
      pass.elementRegistry.setLyricRowY(bar.measureNumber, bar.staffIndex, y * bar.scale)
      for (const slot of byNumber.get(bar.measureNumber)?.slots ?? []) {
        if (!slot.lyrics || !matchesStaff(slot.staffId, staffId, pass.score)) continue
        for (const lyric of slot.lyrics) {
          if (!isSyllable(lyric)) continue
          lowest = Math.max(lowest, lyric.line)
          const el = svg?.querySelector(`[id="${lyric.id}"]`)
          if (!el) continue
          const dx = held.has(lyric.id) ? 0 : Number(el.getAttribute(CENTRE_ATTR)) || 0
          const dy = staffSpacesToPixels(baseline + lyricLineDrop(lyric.line) - LYRIC_ORIGIN_LINE, frame)
          el.setAttribute('transform', `translate(${dx}, ${dy})`)
        }
      }
    }
    if (lowest > 0) {
      const top = markBand(baseline, ink)
      const bottom = markBand(baseline + lyricLineDrop(lowest), ink)
      pass.occupiedBands.push({ line: first.line, staffId, side: 'below', from, to, band: { top: top.top, bottom: bottom.bottom } })
    }
  }
}
