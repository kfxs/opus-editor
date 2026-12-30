/**
 * ⭐ **INK THAT RUNS FROM ONE BAR INTO ANOTHER, AND NEEDS BOTH DRAWN** — read by `ScoreRenderer.spanAnchors` for the
 * bars outside the window: only a drawn bar has notes to ask where they stand.
 *
 * ⭐ A LIST of families, so a new one is a row here and ⛔ not a loop (and a kind word) in `ScoreRenderer`.
 * ⚠️ It does NOT stop a bar being moved instead of redrawn: a family here must carry its x's to where the bar is
 * now (`staff/staveFrame.placedNoteX`).
 */
import type { Score } from '@/types/music'
import { goesOn, lyricSpans } from '@/engine/models/lyricSpans'
import { staffIndexOfId } from '@/engine/models/staffContent'

/** Ink from bar `lo` to bar `hi`: with any of it in the window, the bars it `needs` are drawn. */
export interface CrossingInk { lo: number; hi: number; needs: [number, number]; staffIndex: number }

/**
 * The hyphens and held lines: from a syllable to the note its ink ends at, and to the word that limits it.
 * 🚨 Hyphens need the bars BETWEEN too: they keep from under every head, so with one missing they would move as the
 * page is scrolled.
 */
function sungWords(score: Score): CrossingInk[] {
  return lyricSpans(score).flatMap(span => {
    const { from, heldTo, next, nextNote } = span
    const ends = goesOn(span) ? [next ?? nextNote] : heldTo ? [heldTo, next] : []
    const staffIndex = staffIndexOfId(score, from.slot.staffId)
    return ends.flatMap(end => {
      if (!end || end.measure === from.measure) return []
      const ink = { lo: from.measure, hi: end.measure, staffIndex }
      const between = goesOn(span) ? new Set(span.over?.map(at => at.measure).filter(m => m > ink.lo && m < ink.hi)) : []
      return [{ ...ink, needs: [ink.lo, ink.hi] as [number, number] }, ...[...between].map(m => ({ ...ink, needs: [m, m] as [number, number] }))]
    })
  })
}

const FAMILIES: ReadonlyArray<(score: Score) => CrossingInk[]> = [sungWords]

export function crossingInk(score: Score): CrossingInk[] {
  return FAMILIES.flatMap(family => family(score))
}
