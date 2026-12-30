/**
 * ⭐ **HOW LONG EACH SYLLABLE IS SUNG, AND WHAT COMES AFTER IT** (docs/plans/lyrics-plan.md §2) — derived from the
 * `held` marks and the ties, ⛔ never stored. One walk per lane: the hyphens, the held lines and "centred or
 * left-aligned" all read it.
 */
import type { Chord, ChordRest, LyricLine, Score, Syllable } from '@/types/music'
import { fracCompare } from '@/utils/fraction'
import { voiceOf } from '@/utils/lanes'
import { isSyllable, isTiedContinuation, lyricOn } from './lyricOps'
import { firstStaffId } from './staffContent'

/** A slot and the bar it is in. */
export interface SungAt<S extends ChordRest = ChordRest> { slot: S; measure: number }

export interface LyricSpan {
  syllable: Syllable
  from: SungAt
  /** The last chord it is held over — by a mark or by a tie. Absent when it is sung on its own note alone. */
  heldTo?: SungAt<Chord>
  /** Every chord that sounds between it and `next`: what its hyphens keep from standing under. */
  over?: SungAt<Chord>[]
  /** The next syllable of the same line, in the same lane. */
  next?: SungAt & { syllable: Syllable }
  /** With no `next`: the next note to sing, where a word that `continues` is waiting to go on. */
  nextNote?: SungAt<Chord>
  /** Between the last note it is held over and `next`, a note carries nothing, or a whole bar is silent. */
  brokenOff?: true
}

/**
 * ⭐ **HYPHENS, OR A LINE?** Hyphens inside a word, a line after one (all four books). `-` says the word goes on — but
 * a word HELD on that way with no syllable to go on to has ended, whatever the key said: a line (his report,
 * 2026-12-30: *a - - - -* and nothing after it). ⛔ Not guessed when a syllable does follow: *glo - - - ria* and
 * *que - - - la* are the same notes and marks, and only the key tells them apart.
 */
export function goesOn(span: LyricSpan): boolean {
  return !!span.syllable.continues && !(span.heldTo && (!span.next || span.brokenOff))
}

/** Every syllable's span, in the order they are sung. */
export function lyricSpans(score: Score): LyricSpan[] {
  const out: LyricSpan[] = []
  // Most scores have no words: nothing to sort, nothing to walk.
  if (!score.measures.some(m => m.slots.some(s => s.lyrics))) return out
  /** Per lane: what each line is singing, and the chord just before. */
  const lanes = new Map<string, { singing: Map<LyricLine, LyricSpan>; before?: Chord }>()
  for (const { number: measure, slots } of [...score.measures].sort((a, b) => a.number - b.number)) {
    for (const slot of [...slots].sort((a, b) => fracCompare(a.beat, b.beat))) {
      const key = `${slot.staffId ?? firstStaffId(score)}|${voiceOf(slot)}`
      if (slot.type === 'rest' && !slot.lyrics) {
        if (slot.isMeasureRest) for (const span of lanes.get(key)?.singing.values() ?? []) if (!span.next) span.brokenOff = true
        continue
      }
      const lane = lanes.get(key) ?? { singing: new Map<LyricLine, LyricSpan>() }
      lanes.set(key, lane)
      for (const [line, span] of lane.singing) {
        const mark = lyricOn(slot, line)
        if (isSyllable(mark)) {
          span.next = { slot, measure, syllable: mark }
          delete span.nextNote
        } else if (slot.type === 'chord') { // a silence sustains nothing
          (span.over ??= []).push({ slot, measure })
          const tiedOn = isTiedContinuation(slot)
          if (mark || (tiedOn && lane.before === (span.heldTo ?? span.from).slot)) {
            span.heldTo = { slot, measure }
            delete span.nextNote
            delete span.brokenOff
          } else if (!tiedOn) {
            span.nextNote ??= { slot, measure }
            span.brokenOff = true
          }
        }
      }
      for (const lyric of slot.lyrics ?? []) {
        if (!isSyllable(lyric)) continue
        const span: LyricSpan = { syllable: lyric, from: { slot, measure } }
        out.push(span)
        lane.singing.set(lyric.line, span)
      }
      if (slot.type === 'chord') lane.before = slot
    }
  }
  return out
}

/**
 * ⭐ The syllables sung over MORE than their own note. They stand with their left edge at the head's; every other
 * one is centred (all four books).
 */
export function sustainedSyllables(score: Score): Set<string> {
  return new Set(lyricSpans(score).filter(s => s.heldTo).map(s => s.syllable.id))
}
