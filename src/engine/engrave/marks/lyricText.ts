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

/** ⭐ The SINALEFA, as it is stored inside a syllable's text: two vowels sung on one note, `mio‿a` (Gould p. 446). */
export const ELISION = '\u203F'

/**
 * How it is drawn: a small tie UNDER the text. Gould's, MEASURED on her p. 446 plate: 1.5 sp wide and 0.55 deep, the
 * words 1.2–1.35 sp apart. Bravura's narrow glyph is 1.46 by 0.57. Rows, ⛔ not laws.
 */
export const LYRIC_ELISION = {
  glyph: 'lyricsElisionNarrow',
  /** Between the two texts, staff spaces. */
  gap: 1.25,
  /** From the baseline down to the top of the tie. */
  drop: 0.35,
}

/** A syllable's text cut at its ties: `mio‿a` → `mio`, `a`. One piece when it has none. */
export const elidedParts = (text: string): string[] => text.split(ELISION)
