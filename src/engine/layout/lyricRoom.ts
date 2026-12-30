/**
 * ⭐ **THE ROOM THE SUNG WORDS ASK OF THE SPACING** (docs/plans/lyrics-plan.md §4).
 *
 * ⭐ **A word pushes only the NEXT WORD OF ITS OWN ROW** — ⛔ not the notes, the other verses or the other
 * staves (MuseScore, LilyPond and Verovio agree). The two may have any number of columns between them, so the
 * request is a minimum over a SPAN (`spacing.Column.spanRods`), HARD: words never overlap, however the bar is
 * squeezed.
 *
 * ⭐ **Across a barline** the words may pass under it, and the EARLIER bar widens (Verovio). So a bar's request
 * depends on whether the next one stands beside it: `next` absent means this bar ends its system, and its last
 * word stays inside the margin. `MeasureLayout` asks the first question while it fills a line and the second
 * when it closes one. ⚠️ Only the bar right after is looked at: a word longer than a whole bar without words is
 * not foreseen. ⚠️ Nor is the LEFT margin: a line opens with a clef, and no syllable's half is as wide.
 *
 * ⛔ `layout/` may not measure text (it may not import `rendering/`): the ruler is handed in. In staff spaces.
 */
import type { ChordRest, Fraction, LyricLine, Measure, Score } from '@/types/music'
import { glyphBox, noteheadInk, restGlyph } from '@/engine/fonts/fontMetrics'
import { isSyllable } from '@/engine/models/lyricOps'
import { sustainedSyllables } from '@/engine/models/lyricSpans'
import { staffIndexOfId } from '@/engine/models/staffContent'
import { fracCompare, fracEq } from '@/utils/fraction'
import type { SpanRoom, StaffSizeResolver } from './measureColumns'
import { evenRuns, type PushedSpan } from './lyricEvenness'
import { armedLyricGap } from './lyricGap'
import { minimumWidth, type Column } from './spacing'

/** How wide a syllable is drawn, staff spaces: the punctuation before its letters, the letters, all of it. */
export interface WordShape { before: number; core: number; width: number }
export type WordRuler = (text: string) => WordShape

/** One syllable, and how far it reaches either side of its column's x. */
interface PlacedWord { staff: number; beat: Fraction; left: number; right: number; continues: boolean }

/** What of the NEXT bar on the same system a bar's last word meets. */
export interface NextBar {
  measure: Measure
  /** From the barline to its first column, staff spaces. */
  lead: number
  columns: () => Column[]
}

/** Where the drawing puts it: `rendering/marks/lyrics/lyricLayout` centres the letters on the head. */
function reachOf(slot: ChordRest, sustained: boolean, shape: WordShape): { left: number; right: number } {
  // ⚠️ A bar-long rest is moved to the middle of its bar, word and all: then the bar must simply be wide enough.
  if (sustained || (slot.type === 'rest' && slot.isMeasureRest)) return { left: 0, right: shape.width }
  const glyph = slot.type === 'rest' ? glyphBox(restGlyph(slot.duration)).right : noteheadInk(slot.duration)
  const start = glyph / 2 - shape.before - shape.core / 2
  return { left: -start, right: start + shape.width }
}

/**
 * The words' requests, bar by bar, for ONE layout of `score`.
 * @returns a function from a bar (and the bar beside it on its system) to what its words ask.
 */
export function lyricRoom(
  score: Score, ruler: WordRuler, sizeFor: StaffSizeResolver,
): (measure: Measure, next?: NextBar) => SpanRoom[] {
  let sustained: Set<string> | undefined
  const known = new Map<Measure, Map<string, PlacedWord[]>>()

  /** A bar's words by ROW — a staff and a line — in order. */
  const rowsOf = (measure: Measure): Map<string, PlacedWord[]> => {
    const seen = known.get(measure)
    if (seen) return seen
    const rows = new Map<string, PlacedWord[]>()
    known.set(measure, rows)
    for (const slot of [...measure.slots].sort((a, b) => fracCompare(a.beat, b.beat))) {
      for (const word of slot.lyrics ?? []) {
        if (!isSyllable(word)) continue
        sustained ??= sustainedSyllables(score)
        const size = sizeFor(slot.staffId)
        const { left, right } = reachOf(slot, sustained.has(word.id), ruler(word.text))
        const staff = staffIndexOfId(score, slot.staffId)
        const key = rowKey(staff, word.line)
        const row = rows.get(key) ?? []
        rows.set(key, row)
        row.push({ staff, beat: slot.beat, left: left * size, right: right * size, continues: !!word.continues })
      }
    }
    return rows
  }

  return (measure, next) => {
    const out: SpanRoom[] = []
    const ask = (from: Fraction, to: Fraction | null, length: number): void => {
      if (length > 0) out.push({ from, to, length })
    }
    const pushed: PushedSpan[] = []
    for (const [key, row] of rowsOf(measure)) {
      row.forEach((word, i) => {
        const after = row[i + 1]
        // Two voices singing the same line at one moment stand on one column: no spacing can part them.
        if (!after || fracEq(after.beat, word.beat)) return
        const length = clear(word, after)
        ask(word.beat, after.beat, length)
        pushed.push({ staff: word.staff, from: word.beat, to: after.beat, length })
      })
      const last = row[row.length - 1]
      if (!next) {
        // …and the hyphen that ends the system, if its word goes on (`rendering/marks/lyrics/lyricConnectorPass`).
        ask(last.beat, null, last.right + (last.continues ? armedLyricGap().hyphen : 0))
        continue
      }
      const first = rowsOf(next.measure).get(key)?.[0]
      if (first) ask(last.beat, null, clear(last, first) - next.lead - leastBefore(first.beat, next.columns()))
    }
    const { even } = armedLyricGap()
    if (even !== null) out.push(...evenRuns(measure.slots, slot => staffIndexOfId(score, slot.staffId), pushed, even))
    return out
  }
}

const rowKey = (staff: number, line: LyricLine): string => `${staff}|${line}`

/** From one word's column to the next one's. */
function clear(word: PlacedWord, after: PlacedWord): number {
  return word.right + (word.continues ? armedLyricGap().hyphen : armedLyricGap().word) + after.left
}

/** The least there can be between a bar's first column and the one at `beat`. */
function leastBefore(beat: Fraction, columns: Column[]): number {
  const at = columns.findIndex(c => fracEq(c.beat, beat))
  return at > 0 ? minimumWidth(columns.slice(0, at + 1)) : 0
}
