/**
 * ⭐ **TECHNIQUE TEXT AS RUNS — words, and the SYMBOLS set inside them** (docs/plans/technique-text-plan.md T3).
 * The mark IS its text, the tempo's and the expression's way (his call (c)): a ♯ or a ♩ is a CHARACTER in
 * the string — a SMuFL codepoint the word menu or a Ctrl+key put there — and the drawing splits the string
 * into runs, each set in its own face.
 *
 * A character is a symbol when the SMuFL table knows it (`fonts/smuflGlyphs.smuflGlyphByChar`); everything
 * else is words. Pure — no DOM, no font measurement (the advances are the painter's, at the draw).
 */
import { smuflGlyphByChar, type SmuflGlyph } from '@/engine/fonts/smuflGlyphs'

export type TechniqueRun =
  | { kind: 'words'; text: string }
  | { kind: 'symbol'; glyph: SmuflGlyph }

/** Split `text` into runs, left to right: consecutive letters form one words run; each symbol is its own. */
export function techniqueRuns(text: string): TechniqueRun[] {
  const runs: TechniqueRun[] = []
  let words = ''
  for (const ch of text) {
    const glyph = smuflGlyphByChar(ch)
    if (!glyph) { words += ch; continue }
    if (words) runs.push({ kind: 'words', text: words })
    words = ''
    runs.push({ kind: 'symbol', glyph })
  }
  if (words) runs.push({ kind: 'words', text: words })
  return runs
}
