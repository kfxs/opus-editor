/**
 * ⭐ **The PRINTED bar number** — the editorial one, for rehearsal and reference (docs/plans/measure-number-plan.md).
 * Free functions on a `Score`.
 *
 * ⛔ It is never `Measure.number`: that is the bar's place in the list, the address the editor finds it by. Whatever
 * prints a bar number asks the two questions here, bar by bar — WHAT does it say, and does it SHOW — and never
 * "are bar numbers on?", so the day either changes along the score no reader changes.
 */
import type { BarNumberStatement, Score } from '@/types/music'
import { fracGte } from '@/utils/fraction'
import { getMeasureDurationFrac } from '@/utils/measureCapacity'
import { dropEmptyLayout } from './scoreLayout'

/** Does the score open with a pickup — a first bar shorter than its meter? */
function opensWithPickup(score: Score): boolean {
  const first = score.measures[0]
  const actual = first?.actualDurationOverride
  return actual !== undefined && !fracGte(actual, getMeasureDurationFrac(first.timeSignature))
}

/**
 * What the bar at `index` (0-based) prints, or null when it has no number.
 *
 * ⭐ Counted from the first COMPLETE bar: *"The first complete bar (and not an up-beat) is bar 1"* (Gould p. 484).
 * Text, not a number: one day it may say `12a`.
 */
export function printedMeasureNumber(score: Score, index: number): string | null {
  if (!score.measures[index]) return null
  const number = opensWithPickup(score) ? index : index + 1
  return number === 0 ? null : String(number)
}

/**
 * Does the bar at `index` (0-based) show its number?
 *
 * `opensLine` is the caller's to say, because only it knows how the music was laid out — and music on a curved
 * staff may open no line at all.
 */
export function showsMeasureNumber(score: Score, index: number, opensLine: boolean): boolean {
  if (!measureNumbersShown(score)) return false
  // The first bar of the score opens the first system, which carries no number (Gould p. 484).
  return opensLine && index > 0 && printedMeasureNumber(score, index) !== null
}

/** The statement that holds from the beginning. ⭐ One that names a bar is a later kind, written by a later version
 *  of this editor: kept, and not read. */
const fromTheBeginning = (s: BarNumberStatement): boolean => !('measureId' in s)

/** Do bar numbers show from the beginning — the menu's tick. */
export function measureNumbersShown(score: Score): boolean {
  return score.layout?.barNumbers?.some(s => fromTheBeginning(s) && s.show === 'systems') ?? false
}

/** Show them from the beginning, or stop. ⭐ Only that one statement is touched. @returns whether the score changed. */
export function setMeasureNumbersShown(score: Score, on: boolean): boolean {
  if (on === measureNumbersShown(score)) return false
  const later = (score.layout?.barNumbers ?? []).filter(s => !fromTheBeginning(s))
  const barNumbers: BarNumberStatement[] = on ? [{ show: 'systems' }, ...later] : later
  const layout = (score.layout ??= {})
  if (barNumbers.length > 0) layout.barNumbers = barNumbers
  else delete layout.barNumbers
  dropEmptyLayout(score)
  return true
}
