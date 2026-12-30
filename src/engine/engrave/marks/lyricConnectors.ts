/**
 * ⭐ **WHAT STANDS BETWEEN TWO SUNG SYLLABLES** (docs/plans/lyrics-plan.md §3) — hyphens inside a word, a line after a
 * word held over more notes. Pure arithmetic, in staff spaces; `left` and `right` are what the piece may fill, on
 * ONE system. The drawing is `rendering/marks/lyrics/lyricConnectorPass`.
 *
 * Every number is one house style's DEFAULT, changeable here; ⛔ none is a law.
 */

import { hyphenPlaces, type HeadSpan, type LyricHyphenRule } from './lyricHyphenPlaces'

export const LYRIC_HYPHEN = {
  /** MEASURED on 33 of Gould's (pp. 435–451): 0.61–0.79, mostly 0.7. */
  length: 0.7,
  /** What it may shrink to where the syllables leave less — LilyPond's `minimum-length`. Under that: none. */
  minLength: 0.3,
  /** MEASURED on Gould's plates. */
  thickness: 0.1,
  /** Air between the hyphen and a letter: the hyphen gets shorter before this does. MEASURED: her least is ≈ 0.2. */
  air: 0.2,
  /** …and all there is left when the hyphen can get no shorter. */
  leastAir: 0.1,
}

export const LYRIC_HELD_LINE = {
  /** From the end of the word, its punctuation included, to the line. MEASURED on Gould's plates (0.23, 0.34). */
  gap: 0.3,
  /** Shorter than this is not drawn: the word already fills its notes (Stone p. 299; Gould's p. 447 plate).
   *  The length is the shortest Gerou & Lusk draw (p. 86). MuseScore 1.0. */
  minLength: 0.5,
}

export interface HyphenAt { x: number; length: number }

/**
 * The hyphens of one piece. How many and where is `rule`'s (`./lyricHyphenPlaces`), kept from under `heads`.
 *
 * `resumed`: the piece opens a system. ⭐ A hyphen is repeated there even when the next syllable is on the
 * first note (Gould p. 448, "clearest"; ⚠️ Sibelius does not): with no room after the clef it stands just before
 * the syllable, under the clef, as far left as `edge`.
 */
export function hyphensIn(
  rule: LyricHyphenRule, left: number, right: number, heads: readonly HeadSpan[] = [], resumed?: { edge: number },
): HyphenAt[] {
  const { length, minLength, air, leastAir } = LYRIC_HYPHEN
  const whole = length + 2 * air
  const from = resumed && right - left < whole ? Math.max(resumed.edge, right - whole) : left
  const gap = right - from
  const fits = Math.min(length, Math.max(gap - 2 * air, Math.min(minLength, gap - 2 * leastAir)))
  // ⚠️ The spacing gives a tight pair exactly its room: a rounding error may not cost it its hyphen.
  if (fits < minLength - 1e-6) return []
  return hyphenPlaces(rule, from, right, fits, air, heads).map(middle => ({ x: middle - fits / 2, length: fits }))
}

/** The line of one piece — `left` is already clear of the word — or null when it is too short to say anything. */
export function heldLineIn(left: number, right: number): { x0: number; x1: number } | null {
  return right - left >= LYRIC_HELD_LINE.minLength ? { x0: left, x1: right } : null
}
