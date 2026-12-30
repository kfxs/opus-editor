/**
 * ⭐ **THE HYPHENS AND THE HELD LINES, DRAWN** (docs/plans/lyrics-plan.md §3, L3) — a score-level pass, run by
 * `./lyricRowPass` once every row has its height: a word crosses barlines and systems, so no bar's group can hold it.
 * How many, how long and clear of which heads is `engrave/marks/lyricConnectors` by the row `./lyricHyphenRule` arms; from where to where is `models/lyricSpans`.
 *
 * ⚠️ Drawn afresh every render, from notes that may stand in a REUSED bar: each x is carried to where its bar is now
 * (`placedNoteX`). A bar outside the window has no notes at all: `../../crossingInk` has the two ends drawn.
 *
 * At a break (Gould pp. 447–448): both stop before the closing barline and whatever warns there. A line resumes just
 * before the first note, where a slur would; a hyphen is repeated before the next syllable.
 */
import type { Syllable } from '@/types/music'
import { connectorLift } from '@/engine/engrave/marks/lyricConnectorLift'
import { LYRIC_HELD_LINE, LYRIC_HYPHEN, heldLineIn, hyphensIn } from '@/engine/engrave/marks/lyricConnectors'
import { staveLineWidthPx } from '@/engine/engrave/staff/staffLines'
import { lyricLineDrop } from '@/engine/layout/lyricRow'
import { goesOn, lyricSpans, type SungAt } from '@/engine/models/lyricSpans'
import { sungNoteId, syllableOffset } from '@/engine/models/syllableOps'
import { staffIndexOfId } from '@/engine/models/staffContent'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { noteRuler } from '../../engraved/noteRuler'
import { drawGroupOf } from '../../painter/svgDrawGroup'
import type { RenderPass } from '../../RenderPass'
import { inStaffSpace } from '../../staff/staffScaleGroup'
import { placedBarFrame, placedNoteX, type PlacedBar } from '../../staff/staveFrame'
import { lineHeaderInkX, lineLeftCurveX, lineRightEdgeX } from '../../staff/systemEdges'
import { armedLyricHyphens } from './lyricHyphenRule'
import { centreShift, measureWord } from './lyricRuler'
import { lyricXHeightSpaces } from './lyricStyle'

export interface ConnectorPlacement extends PlacedBar {
  measureNumber: number
  staffIndex: number
  line: number
}

/** `system|staff` → the first line's baseline there, px, in the staff's own space. */
export type RowBaselines = ReadonlyMap<string, number>
export const rowKey = (p: { line: number; staffIndex: number }): string => `${p.line}|${p.staffIndex}`

/** A note's ink along the staff, in its staff's own px, where its bar is this render. */
interface NoteEdges { line: number; left: number; right: number; origin: number; glyphWidth: number }

export function drawLyricConnectors(
  pass: RenderPass, placements: readonly ConnectorPlacement[], baselines: RowBaselines,
): void {
  const all = lyricSpans(pass.score)
  const spans = all.filter(s => s.syllable.continues || s.heldTo)
  if (!spans.length) return
  const held = new Set(all.filter(s => s.heldTo).map(s => s.syllable.id))
  const bars = new Map(placements.map(p => [`${p.measureNumber}|${p.staffIndex}`, p]))
  const firstBars = new Map<string, ConnectorPlacement>()
  for (const p of placements) {
    const first = firstBars.get(rowKey(p))
    if (!first || p.measureNumber < first.measureNumber) firstBars.set(rowKey(p), p)
  }

  const edgesOf = (at: SungAt | undefined, staffIndex: number): NoteEdges | undefined => {
    const bar = at && bars.get(`${at.measure}|${staffIndex}`)
    const note = at && pass.staveNoteMap.get(sungNoteId(at.slot))?.staveNote
    if (!bar || !note) return undefined // its bar was not drawn
    const ruler = noteRuler(note)
    return {
      line: bar.line, glyphWidth: ruler.glyphWidth,
      left: placedNoteX(bar, ruler.headLeftX), right: placedNoteX(bar, ruler.headRightX), origin: placedNoteX(bar, ruler.originX),
    }
  }
  /** Where a syllable's text begins — `lyricRowPass`'s own placing, its hand offset included. */
  const wordLeft = (at: NoteEdges, { id, text }: Syllable): number =>
    at.origin + (held.has(id) ? 0 : centreShift(at.glyphWidth, text)) + syllableOffset(pass.score, id).x * STAFF_SPACE_PX

  for (const span of spans) {
    const { syllable, from, heldTo, next, nextNote } = span
    const hyphens = goesOn(span)
    // The box of the one being typed is over its place, and no longer the width of what is stored.
    if (syllable.id === pass.suppressedTextId || next?.syllable.id === pass.suppressedTextId) continue
    const staffIndex = staffIndexOfId(pass.score, from.slot.staffId)
    const start = edgesOf(from, staffIndex)
    if (!start) continue
    const wordEnd = wordLeft(start, syllable) + measureWord(syllable.text).width * STAFF_SPACE_PX
    const following = edgesOf(next, staffIndex)
    const followingLeft = following && wordLeft(following, next!.syllable)

    let end: { line: number; x: number } | undefined
    if (hyphens) {
      if (following) end = { line: following.line, x: followingLeft! }
      else if (!next) {
        const waiting = edgesOf(nextNote, staffIndex)
        if (waiting) end = { line: waiting.line, x: waiting.left }
      }
    } else {
      const last = edgesOf(heldTo, staffIndex)
      const gap = LYRIC_HELD_LINE.gap * STAFF_SPACE_PX
      // Never into the next word, which may reach back under the last note.
      if (last) end = { line: last.line, x: following?.line === last.line ? Math.min(last.right, followingLeft! - gap) : last.right }
    }
    if (!end) continue

    const before = syllableOffset(pass.score, syllable.id).y
    const after = next && syllableOffset(pass.score, next.syllable.id).y
    const heads = hyphens ? (span.over ?? []).flatMap(at => edgesOf(at, staffIndex) ?? []) : []
    const scale = pass.staffScale(staffIndex)
    const rects: { x: number; y: number; width: number; height: number }[] = []
    for (let line = start.line; line <= end.line; line++) {
      const baseline = baselines.get(rowKey({ line, staffIndex }))
      if (baseline === undefined) continue
      const lift = connectorLift({ hyphens, first: line === start.line, last: line === following?.line, before, after })
      const y = baseline + (lyricLineDrop(syllable.line) + lift) * STAFF_SPACE_PX
      const piece = pieceOn(pass, line, scale, line === start.line ? wordEnd : undefined, line === end.line ? end.x : undefined, hyphens)
      if (!piece) continue
      const [left, right] = [piece.left / STAFF_SPACE_PX, piece.right / STAFF_SPACE_PX]
      if (hyphens) {
        const first = firstBars.get(rowKey({ line, staffIndex }))
        const resumed = line === start.line || !first ? undefined : { edge: placedBarFrame(first).x / STAFF_SPACE_PX }
        const height = LYRIC_HYPHEN.thickness * STAFF_SPACE_PX
        const middle = y - (lyricXHeightSpaces() / 2) * STAFF_SPACE_PX
        const above = heads.filter(h => h.line === line).map(h => ({ left: h.left / STAFF_SPACE_PX, right: h.right / STAFF_SPACE_PX }))
        for (const h of hyphensIn(armedLyricHyphens(), left, right, above, resumed)) {
          rects.push({ x: h.x * STAFF_SPACE_PX, y: middle - height / 2, width: h.length * STAFF_SPACE_PX, height })
        }
      } else {
        const stroke = heldLineIn(left, right)
        const height = staveLineWidthPx()
        // It stands ON the baseline, as the letters do.
        if (stroke) rects.push({ x: stroke.x0 * STAFF_SPACE_PX, y: y - height, width: (stroke.x1 - stroke.x0) * STAFF_SPACE_PX, height })
      }
    }
    if (!rects.length) continue
    // For the press, in the PAGE's space like every entry: one box per stroke, all naming their syllable.
    for (const r of rects) {
      pass.elementRegistry.add({
        type: 'lyricConnector', syllableId: syllable.id, measure: from.measure, staff: staffIndex,
        bbox: { x: r.x * scale, y: r.y * scale, width: r.width * scale, height: r.height * scale },
      })
    }
    const group = drawGroupOf(pass.context.openGroup('lyric-connector', `lyric-connector-${syllable.id}`))
    try {
      inStaffSpace(pass, staffIndex, group, () => {
        for (const r of rects) pass.context.fillRect(r.x, r.y, r.width, r.height)
      })
    } finally {
      pass.context.closeGroup() // never leave the group open — everything after would nest inside it
    }
  }
}

/** What one system gives the span to fill, px in the staff's space. An absent end is the system's own. */
function pieceOn(
  pass: RenderPass, line: number, scale: number, wordEnd: number | undefined, end: number | undefined, hyphens: boolean,
): { left: number; right: number } | undefined {
  const resumesAt = hyphens ? lineHeaderInkX(pass, line) : lineLeftCurveX(pass, line)
  const systemEnd = lineRightEdgeX(pass, line)
  const left = wordEnd !== undefined ? wordEnd + (hyphens ? 0 : LYRIC_HELD_LINE.gap * STAFF_SPACE_PX)
    : resumesAt === undefined ? undefined : resumesAt / scale
  const right = end ?? (systemEnd === undefined ? undefined : systemEnd / scale)
  return left === undefined || right === undefined ? undefined : { left, right }
}
