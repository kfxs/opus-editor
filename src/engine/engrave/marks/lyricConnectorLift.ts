/**
 * ⭐ **HOW FAR DOWN THE HYPHENS OR THE HELD LINE GO WHEN THEIR WORDS WERE MOVED BY HAND** (his report, 2026-12-30: a row of
 * words nudged down left its hyphens behind) — staff spaces, +down. MuseScore's line follows its words too
 * (`LyricsLayout::adjustLyricsLineYOffset`); Dorico moves the whole line of words as one; Verovio has no nudge.
 *
 * - HYPHENS stand halfway between the word before and the word after: with both moved alike they stay level with them,
 *   and with one moved they belong to neither more than the other (MuseScore gives them the second word's height).
 * - A HELD LINE stands on ITS word's baseline.
 * - Past a system break only the word on that system counts, where there is one.
 */
export function connectorLift(
  { hyphens, first, last, before, after }:
  /** `first` / `last`: this piece is on the system of the word before / after. `after`: absent where no word follows. */
  { hyphens: boolean; first: boolean; last: boolean; before: number; after?: number },
): number {
  if (after === undefined) return before
  if (first) return hyphens && last ? (before + after) / 2 : before
  return last ? after : (before + after) / 2
}
