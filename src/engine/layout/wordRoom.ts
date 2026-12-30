/**
 * ⭐ **THE STAVES AND SYSTEMS MOVE APART TO FIT THE WORDS** (docs/plans/lyrics-plan.md L5b): what the words under a
 * staff need beyond the ordinary gap (`./staffStride`), per system.
 *
 * ⚠️ It is worked out BEFORE anything is drawn, because it decides the page breaks. So the row's height is
 * ESTIMATED from the notes' ink alone, by the rule that later places it (`./lyricRow`): a dynamic, a slur or a pedal
 * under the staff can still push the row lower than this heard of.
 *
 * ⛔ Only where there are words: a staff without them keeps its gap whatever its notes do. And it is added UNDER
 * the hand's own space-above, which stays an offset from what the music needs.
 *
 * Every number is one house style's DEFAULT, changeable here; ⛔ none is a law.
 */
import type { Measure, Score } from '@/types/music'
import { firstStaffId, getStaves, matchesStaff } from '@/engine/models/staffContent'
import { resolveStaffSize, STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { resolveStaffClefs } from '@/utils/clefUtils'
import { resolveStaffKeys } from '@/utils/keySignature'
import { mergeInkBands, staffInkBand, type InkBand, type MarkInk } from './inkBand'
import { lyricLineDrop, lyricRowBaseline } from './lyricRow'
import { clefResolverFor, keyResolverFor, measureColumns } from './measureColumns'
import { STAFF_GAP_SPACES, SYSTEM_GAP_SPACES } from './staffStride'

export const WORD_ROOM = {
  /** Clear air from the last line of words to the next staff's highest ink. MuseScore `lyricsMinBottomDistance` and
   *  LilyPond `nonstaff-unrelatedstaff-spacing.padding`, both 1.5; Ross p. 64 allows 1. */
  clearToStaffSpaces: 1.5,
  /** …and to the next SYSTEM: ours, twice as much, since the books ask only that systems stand wider apart than
   *  staves (Gould p. 488). */
  clearToSystemSpaces: 3,
}

/** One system's extra room, px. */
export interface WordRoom {
  /** `above[i]` — more space above staff `i`, for the words of the staff over it. */
  above: number[]
  /** More space under the system, for its last staff's words. */
  below: number
}

/** How far the words reach under the bottom staff line, in the staff's own spaces. */
export function wordsReach(band: InkBand | null, lines: number, ink: MarkInk): number {
  return lyricRowBaseline(band, ink) + lyricLineDrop(lines) + ink.below - 4
}

/** By system (`lineNumber`); a system with no words has no entry. */
export function wordRoom(
  score: Score,
  lineOf: (measureNumber: number) => number | undefined,
  ink: MarkInk,
): Map<number, WordRoom> {
  const rooms = new Map<number, WordRoom>()
  if (!score.measures.some(m => m.slots.some(s => s.lyrics?.length))) return rooms

  const staves = getStaves(score)
  const ids: (string | undefined)[] = staves.length ? staves.map(s => s.id) : [firstStaffId(score)]
  const sizes = ids.map(id => (id ? resolveStaffSize(score, id) : 1))
  const clefsByStaff = new Map(ids.map(id => [id, resolveStaffClefs(score, id)]))
  const keysByStaff = new Map(ids.map(id => [id, resolveStaffKeys(score, id)]))
  const systems = new Map<number, Measure[]>()
  for (const measure of score.measures) {
    const line = lineOf(measure.number)
    if (line === undefined) continue
    const bars = systems.get(line)
    if (bars) bars.push(measure)
    else systems.set(line, [measure])
  }

  /** Each staff's band over one system. Kept: a system is read for its own words and for those above it. */
  const bands = new Map<number, (InkBand | null)[]>()
  const bandsOf = (line: number): (InkBand | null)[] => {
    let found = bands.get(line)
    if (!found) {
      found = ids.map(() => null)
      for (const bar of systems.get(line) ?? []) {
        const columns = measureColumns(bar, clefResolverFor(bar, clefsByStaff, ids[0]), undefined, keyResolverFor(bar, keysByStaff, ids[0]))
        found = found.map((band, i) => mergeInkBands(band, staffInkBand(columns, ids[i], ids[0])))
      }
      bands.set(line, found)
    }
    return found
  }

  for (const [line, bars] of systems) {
    /** What staff `i`'s words lack of `gap` spaces down to a staff reaching `next` above its own top line. */
    const lacking = (i: number, gap: number, clear: number, next: InkBand | null | undefined, nextSize: number): number => {
      const lines = Math.max(0, ...bars.flatMap(b => b.slots)
        .filter(s => s.lyrics?.length && matchesStaff(s.staffId, ids[i], score))
        .flatMap(s => s.lyrics!.map(l => l.line)))
      if (!lines) return 0
      const needed = wordsReach(bandsOf(line)[i], lines, ink) * sizes[i] + clear + Math.max(0, -(next?.top ?? 0)) * nextSize
      return Math.max(0, needed - gap) * STAFF_SPACE_PX
    }
    const last = ids.length - 1
    const above = ids.map((_, i) => i === 0 ? 0
      : lacking(i - 1, STAFF_GAP_SPACES, WORD_ROOM.clearToStaffSpaces, bandsOf(line)[i], sizes[i]))
    const below = lacking(last, SYSTEM_GAP_SPACES, WORD_ROOM.clearToSystemSpaces,
      systems.has(line + 1) ? bandsOf(line + 1)[0] : null, sizes[0])
    if (below || above.some(Boolean)) rooms.set(line, { above, below })
  }
  return rooms
}
