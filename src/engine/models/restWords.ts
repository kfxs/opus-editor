/**
 * ⭐ **WORDS ON A SILENCE** — his call, 2026-12-30: a note that goes silent leaves its words on the rest, so
 * nothing typed is lost by accident; the user takes them off by hand. Dorico's behaviour (MuseScore drops them).
 *
 * - The rest that STARTS at the word's beat holds it, and the next note entered there takes it back
 *   (`restGraceOps`, which already hands a rest's graces on — the words ride with them).
 * - A cleared PASSAGE is refilled by the meter, which would run one rest over several words: the refill is cut
 *   where a SYLLABLE needs a rest of its own (`restFillOps.fillGapsWithRests`' `cuts`). A `held` mark asks for
 *   no cut, and goes when no rest starts at its beat.
 * - ⛔ Wiping a whole BAR (`ScoreModel.clearMeasureStaff`) is not this: it takes everything in the box.
 */
import type { ChordRest, Fraction, Lyric, Score } from '@/types/music'
import { dbg } from '@/utils/debug'
import { fracEq, fracToNumber } from '@/utils/fraction'
import { voiceOf } from '@/utils/lanes'
import { isSyllable, mergeLyrics } from './lyricOps'
import { matchesStaff } from './staffContent'

/** A slot's words, with the address they stood at. */
export interface PlacedWords {
  measure: number
  beat: Fraction
  voice: number
  staffId: string | undefined
  lyrics: readonly Lyric[]
}

/** What this slot carries — taken BEFORE it leaves the bar, for {@link leaveWords} after. */
export function wordsOn(slot: ChordRest | undefined): PlacedWords[] {
  return slot?.lyrics
    ? [{ measure: slot.measure, beat: slot.beat, voice: voiceOf(slot), staffId: slot.staffId, lyrics: slot.lyrics }]
    : []
}

/** Those that need a rest starting at their own beat. */
export function wordsNeedingARest(words: readonly PlacedWords[], measure: number): PlacedWords[] {
  return words.filter(w => w.measure === measure && w.lyrics.some(isSyllable))
}

/** Hang each on the slot that now starts at its beat. */
export function leaveWords(score: Score, words: readonly PlacedWords[]): void {
  for (const w of words) {
    const home = score.measures.find(m => m.number === w.measure)?.slots.find(s =>
      fracEq(s.beat, w.beat) && voiceOf(s) === w.voice && matchesStaff(s.staffId, w.staffId, score))
    const lyrics = mergeLyrics(home?.lyrics, w.lyrics)
    if (home && lyrics) home.lyrics = lyrics
    else dbg(`[lyrics] nothing starts at m${w.measure} b${fracToNumber(w.beat).toFixed(3)} any more — its words are dropped`)
  }
}

/** Whether a rest is kept by the word on it: its voice may not collapse as if it were empty. */
export function restHoldsAWord(slot: ChordRest): boolean {
  return slot.type === 'rest' && !!slot.lyrics?.some(isSyllable)
}
