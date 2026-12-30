/**
 * ⭐ **LINE BREAKS the user made** — where a line of music ends because someone said so
 * (docs/plans/line-break-plan.md). Free functions on a `Score`.
 *
 * ⭐ A break is APPEARANCE, not music: it lives in `Score.layout` and names the bar it comes AFTER by id.
 * The bar knows nothing of it. Where the lines then fall is `layout/MeasureLayout`'s.
 */
import { v4 as uuidv4 } from 'uuid'
import type { LineBreak, Score } from '@/types/music'
import { dropEmptyLayout } from './scoreLayout'

const measureIdOf = (score: Score, measureNumber: number): string | undefined =>
  score.measures.find(m => m.number === measureNumber)?.id

/** The break after this bar, or undefined. */
export function lineBreakAfter(score: Score, measureNumber: number): LineBreak | undefined {
  const id = measureIdOf(score, measureNumber)
  return id === undefined ? undefined : score.layout?.breaks?.find(b => b.measureId === id)
}

/** The ids of every bar a break comes after — the casting-off's one question. */
export function brokenAfterIds(score: Score): ReadonlySet<string> {
  return new Set(score.layout?.breaks?.map(b => b.measureId))
}

/** Put a break after this bar, or take it away. @returns whether the score changed. */
export function setLineBreakAfter(score: Score, measureNumber: number, on: boolean): boolean {
  const measureId = measureIdOf(score, measureNumber)
  if (measureId === undefined || on === (lineBreakAfter(score, measureNumber) !== undefined)) return false
  if (on) {
    const layout = (score.layout ??= {})
    ;(layout.breaks ??= []).push({ id: uuidv4(), measureId, kind: 'line' })
  } else keepBreaks(score, b => b.measureId !== measureId)
  return true
}

/** Take one break away by its id. @returns whether it was there. */
export function removeLineBreak(score: Score, id: string): boolean {
  if (!score.layout?.breaks?.some(b => b.id === id)) return false
  keepBreaks(score, b => b.id !== id)
  return true
}

/** Drop the breaks whose bar is gone — a break goes with its bar. */
export function pruneLineBreaks(score: Score): void {
  const ids = new Set(score.measures.map(m => m.id))
  keepBreaks(score, b => ids.has(b.measureId))
}

/** ⭐ An emptied list is DELETED, and the compartment with it when nothing else is in it: "no breaks" has one
 *  spelling in the file. */
function keepBreaks(score: Score, keep: (b: LineBreak) => boolean): void {
  if (!score.layout?.breaks) return
  score.layout.breaks = score.layout.breaks.filter(keep)
  if (score.layout.breaks.length === 0) delete score.layout.breaks
  dropEmptyLayout(score)
}
