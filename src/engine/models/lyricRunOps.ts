/**
 * ⭐ **A RUN OF WORDS, COPIED WITHOUT ITS NOTES** (docs/plans/lyrics-plan.md L6c) — a verse taken to another passage or staff.
 *
 * ⭐ It goes down NOTE BY NOTE, ⛔ not beat by beat: the third note sung after the first takes what the third note carried, so
 * with the same rhythm it is Sibelius's row paste, and with another one no word falls where there is no note. Rests and tied
 * continuations are stepped over, as when typing. A note that had no word stays a step, and what is there is left alone.
 *
 * What travels: each syllable, whether its word goes on, its line, and the `held` marks after it. ⛔ Not its hand offset.
 */
import { v4 as uuidv4 } from 'uuid'
import type { ChordRest, Fraction, Lyric, LyricLine, Score } from '@/types/music'
import { fracAdd, fracCompare, fracSub } from '@/utils/fraction'
import { voiceOf } from '@/utils/lanes'
import { measureStartOffsets } from '@/utils/measureCapacity'
import { isSyllable, isTiedContinuation, lyricLane, replaceLine } from './lyricOps'
import { staffIdAtIndex, staffIndexOfId } from './staffContent'

interface RunLane {
  /** Staves below the run's topmost. */
  staff: number
  voice: number
  /** Beats after the run's earliest word. */
  offset: Fraction
  entries: { step: number; lyrics: readonly Lyric[] }[]
}
export interface LyricRun { lanes: RunLane[] }
export interface LyricRunPlace { measure: number; beat: Fraction; staff?: number; voice?: number }

const isSung = (slot: ChordRest): boolean => slot.type === 'chord' && !isTiedContinuation(slot)

/** The run these syllables make, or null when none of them is there. */
export function copyLyricRun(score: Score, ids: ReadonlySet<string>): LyricRun | null {
  const starts = measureStartOffsets(score.measures)
  const seen = new Set<string>()
  const lanes: (Omit<RunLane, 'offset'> & { at: Fraction })[] = []
  for (const slot of score.measures.flatMap(m => m.slots)) {
    if (!slot.lyrics?.some(l => isSyllable(l) && ids.has(l.id))) continue
    const staff = staffIndexOfId(score, slot.staffId)
    const voice = voiceOf(slot)
    if (seen.has(`${staff}|${voice}`)) continue
    seen.add(`${staff}|${voice}`)
    /** The lines whose last syllable was taken: the marks holding it go too. */
    const taking = new Set<LyricLine>()
    const entries: RunLane['entries'] = []
    let first: ChordRest | undefined
    let from = 0
    lyricLane(score, slot).filter(s => isSung(s) || s.lyrics).forEach((s, step) => {
      const lyrics = (s.lyrics ?? []).filter(l => {
        if (!isSyllable(l)) return taking.has(l.line)
        if (ids.has(l.id)) taking.add(l.line)
        else taking.delete(l.line)
        return ids.has(l.id)
      })
      if (!lyrics.length) return
      if (!first) { first = s; from = step }
      entries.push({ step: step - from, lyrics })
    })
    const start = first && starts.get(first.measure)
    if (first && start) lanes.push({ staff, voice, at: fracAdd(start, first.beat), entries })
  }
  if (!lanes.length) return null
  const top = Math.min(...lanes.map(l => l.staff))
  const earliest = lanes.reduce((min, l) => (fracCompare(l.at, min) < 0 ? l.at : min), lanes[0].at)
  return { lanes: lanes.map(({ at, ...lane }) => ({ ...lane, staff: lane.staff - top, offset: fracSub(at, earliest) })) }
}

/** Every line the run has words on. */
export function linesOfRun(run: LyricRun): LyricLine[] {
  return [...new Set(run.lanes.flatMap(l => l.entries.flatMap(e => e.lyrics.map(w => w.line))))].sort()
}

/**
 * Put the run down from the first note to sing at or after `at`. The words it lands on are replaced, as a paste replaces
 * notes. A run from ONE voice goes into the place's own voice. `onLine`: that line instead of its own. What passes the last
 * note is left out. @returns the new syllables' ids.
 */
export function pasteLyricRun(score: Score, run: LyricRun, at: LyricRunPlace, onLine?: LyricLine): string[] {
  const starts = measureStartOffsets(score.measures)
  const origin = starts.get(at.measure)
  if (!origin) return []
  const made: string[] = []
  for (const lane of run.lanes) {
    const from = fracAdd(fracAdd(origin, at.beat), lane.offset)
    const staff = (at.staff ?? 0) + lane.staff
    const staffId = staffIdAtIndex(score, staff)
    if (staffId === undefined && staff > 0) continue
    const sungIn = (voice: number): ChordRest[] =>
      lyricLane(score, { staffId, voice: voice as ChordRest['voice'] }).filter(s => {
        const start = starts.get(s.measure)
        return isSung(s) && !!start && fracCompare(fracAdd(start, s.beat), from) >= 0
      })
    const own = sungIn(run.lanes.length === 1 ? at.voice ?? 0 : lane.voice)
    const notes = own.length ? own : sungIn(0)
    for (const { step, lyrics } of lane.entries) {
      const note = notes[step]
      if (!note) continue
      for (const lyric of lyrics) {
        const line = onLine ?? lyric.line
        if (isSyllable(lyric)) {
          const id = uuidv4()
          made.push(id)
          replaceLine(note, line, { ...lyric, id, line })
        } else replaceLine(note, line, { line, held: true })
      }
    }
  }
  return made
}
