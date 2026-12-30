/**
 * ⭐ **WHAT OF A SYLLABLE IS CENTRED ON ITS NOTE** (docs/plans/lyrics-plan.md §3): its letters. Punctuation at
 * the ends is left out — `“love,”` centres on *love* (Sibelius, MuseScore; the books are silent).
 */

/** @returns the punctuation before the letters, and the letters themselves — all of it when there are none. */
export function sungCore(text: string): { before: string; core: string } {
  const before = /^[^\p{L}\p{M}\p{N}]+/u.exec(text)?.[0] ?? ''
  const core = text.slice(before.length).replace(/[^\p{L}\p{M}\p{N}]+$/u, '')
  return core ? { before, core } : { before: '', core: text }
}
