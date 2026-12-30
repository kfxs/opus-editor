/**
 * ⭐ **HOW LOW A LINE OF WORDS STANDS** (docs/plans/lyrics-plan.md §3) — pure arithmetic, in the staff's own
 * spaces below its top line (`./inkBand`'s axis).
 *
 * ⭐ ONE level row per system, staff and line: the lowest ink anywhere on that staff's system pushes the WHOLE
 * row (Gould p. 439). So the band handed in is the system's, ⛔ not a note's.
 *
 * Every number is one house style's DEFAULT, changeable here; ⛔ none is a law.
 */
import { clearanceBaseline, type InkBand, type MarkInk } from './inkBand'

export const LYRIC_ROW = {
  /** The first line's baseline never stands nearer the bottom staff line than this. MEASURED on Gould's plates. */
  minBaselineSpaces: 3.6,
  /** Clear air between the lowest ink and the words — MuseScore and Verovio; Ross p. 64. */
  paddingSpaces: 1,
  /** Baseline to baseline, line to line. MEASURED on Gould's plates. */
  lineSpaces: 3,
}

/** The FIRST line's baseline over everything `band` holds. */
export function lyricRowBaseline(band: InkBand | null, ink: MarkInk): number {
  return clearanceBaseline(band, 'below', ink, {
    padding: LYRIC_ROW.paddingSpaces,
    minFromStaff: LYRIC_ROW.minBaselineSpaces - ink.above,
  })
}

/** How far below the first line's baseline line `line` stands. */
export function lyricLineDrop(line: number): number {
  return (line - 1) * LYRIC_ROW.lineSpaces
}
