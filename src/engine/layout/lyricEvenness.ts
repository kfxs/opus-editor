/**
 * ⭐ **EQUAL NOTES STAY NEARLY EQUAL when a word pushes one of them** (his report, 2026-12-30: *com-ba* stood much
 * wider than *te co*, all four quavers).
 *
 * Gould p. 440: long syllables *"can distort spacing"*, so space is given elsewhere *"to minimise distortion"*. The
 * Sibelius 6 manual p. 611 says how, by hand: *"if you have a beat or a bar with an extra-wide syllable in it, adjust
 * the spacing of all notes in that beat or bar to match."* This does it by rule. ⚠️ No engine we have read does; the
 * reach (a run of equal notes, not the beat) is ours, and the ratio is measured (`./lyricGap`).
 *
 * In each RUN of equal notes of one voice, with no rest between, every gap asks for the widest PUSHED gap ÷ `even`.
 * ⭐ The request YIELDS (`spacing.Column.spanRods`): a tight line closes it before it squeezes anything.
 * ⛔ The run ends at the barline.
 */
import type { ChordRest, Fraction } from '@/types/music'
import { slotLength } from '@/utils/durations'
import { fracAdd, fracCompare, fracEq, fracToNumber } from '@/utils/fraction'
import { voiceOf } from '@/utils/lanes'
import type { SpanRoom } from './measureColumns'

/** What one word asks up to the next of its row, staff spaces. */
export interface PushedSpan { staff: number; from: Fraction; to: Fraction; length: number }

/** One note of a run and where the next slot of its voice stands. */
interface Step { from: Fraction; to: Fraction; duration: Fraction }

export function evenRuns(
  slots: readonly ChordRest[], staffOf: (slot: ChordRest) => number, pushed: readonly PushedSpan[], even: number,
): SpanRoom[] {
  if (pushed.length === 0) return []
  const voices = new Map<string, ChordRest[]>()
  for (const slot of [...slots].sort((a, b) => fracCompare(a.beat, b.beat))) {
    const key = `${staffOf(slot)}|${voiceOf(slot)}`
    voices.set(key, [...(voices.get(key) ?? []), slot])
  }
  return [...voices.values()].flatMap(voice => {
    const words = pushed.filter(span => span.staff === staffOf(voice[0]))
    return words.length === 0 ? [] : runsOf(voice).flatMap(run => evenRun(run, words, even))
  })
}

function evenRun(run: Step[], words: readonly PushedSpan[], even: number): SpanRoom[] {
  const asked = run.map(step => Math.max(0, ...words.map(span => shareOf(step, span))))
  const least = Math.max(...asked) / even
  return run.flatMap(({ from, to }, i) => (asked[i] < least ? [{ from, to, length: least, yields: true }] : []))
}

/** The part of a word's request that falls on one note: a word over several notes is shared by their length. */
function shareOf(step: Step, span: PushedSpan): number {
  if (fracCompare(step.from, span.from) < 0 || fracCompare(step.to, span.to) > 0) return 0
  return span.length * (fracToNumber(step.to) - fracToNumber(step.from)) / (fracToNumber(span.to) - fracToNumber(span.from))
}

/** A voice's runs of equal notes. The bar's last slot has nothing after it to stand away from. */
function runsOf(voice: ChordRest[]): Step[][] {
  const runs: Step[][] = []
  let open: Step[] | null = null
  voice.forEach((slot, i) => {
    const next = voice[i + 1]
    if (slot.type !== 'chord' || !next || !fracEq(fracAdd(slot.beat, slotLength(slot)), next.beat)) {
      open = null
      return
    }
    const step = { from: slot.beat, to: next.beat, duration: slotLength(slot) }
    if (open && fracEq(open[0].duration, step.duration)) open.push(step)
    else runs.push(open = [step])
  })
  return runs.filter(run => run.length > 1)
}
