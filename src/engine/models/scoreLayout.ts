/**
 * The LAYOUT compartment itself (`Score.layout`) — what its several kinds of statement share. Each kind has its own
 * ops: `lineBreakOps`, `measureNumberOps`.
 */
import type { Score } from '@/types/music'

/** ⭐ A layout that says nothing is DELETED, so "nothing decided" has one spelling in the file. */
export function dropEmptyLayout(score: Score): void {
  if (score.layout && Object.keys(score.layout).length === 0) delete score.layout
}
