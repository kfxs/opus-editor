/**
 * ⭐ **ONE SYLLABLE ALREADY WRITTEN, by its own id** (docs/plans/lyrics-plan.md L4) — where it is, moving it a note
 * along the melody, and its hand offset. Writing and holding words is `./lyricOps`.
 */
import type { ChordRest, LyricLine, LyricOffsetOverride, Score, Syllable } from '@/types/music'
import { dbg } from '@/utils/debug'
import { engravingOverrideOf } from './engravingOverrides'
import { isSyllable, isTiedContinuation, lyricHost, lyricLane, lyricOn, nextSungNote, replaceLine } from './lyricOps'
import { clearEngravingOverride, setEngravingOverride } from './overrideOps'
import { matchesStaff } from './staffContent'

export interface SyllableAt { slot: ChordRest; syllable: Syllable }

export function findSyllable(score: Score, id: string): SyllableAt | undefined {
  for (const { slots } of score.measures) {
    for (const slot of slots) {
      const syllable = slot.lyrics?.find((l): l is Syllable => isSyllable(l) && l.id === id)
      if (syllable) return { slot, syllable }
    }
  }
  return undefined
}

/** The id a slot's words are edited through (`lyricOps.lyricHost`): a head's, or the rest's own. */
export function sungNoteId(slot: ChordRest): string {
  return slot.type === 'chord' ? slot.notes[0]?.id ?? slot.id : slot.id
}

/** The note sung just before this one, or null at the first — {@link nextSungNote}'s other direction. */
export function previousSungNote(score: Score, noteId: string): string | null {
  const at = lyricHost(score, noteId)
  if (!at) return null
  const lane = lyricLane(score, at)
  const before = lane.slice(0, lane.indexOf(at)).reverse()
    .find(s => s.type === 'chord' && !isTiedContinuation(s))
  return before ? sungNoteId(before) : null
}

/** The nearest slot before this one with a syllable on `line`, or null: over held notes, onto a rest that kept its word. */
export function previousSyllableNote(score: Score, noteId: string, line: LyricLine): string | null {
  const at = lyricHost(score, noteId)
  if (!at) return null
  const lane = lyricLane(score, at)
  const before = lane.slice(0, lane.indexOf(at)).reverse().find(s => isSyllable(lyricOn(s, line)))
  return before ? sungNoteId(before) : null
}

/** The syllable after / before this one on its own line, or null at the end of the words. */
export function neighbourSyllable(score: Score, id: string, direction: 1 | -1): SyllableAt | null {
  const at = findSyllable(score, id)
  if (!at) return null
  const row = lyricLane(score, at.slot).flatMap((slot): SyllableAt[] => {
    const syllable = lyricOn(slot, at.syllable.line)
    return isSyllable(syllable) ? [{ slot, syllable }] : []
  })
  return row[row.findIndex(s => s.syllable.id === id) + direction] ?? null
}

/**
 * ⭐ Move a syllable to the next / previous note to sing (Sibelius's `Space` / `Shift+Space` on a selected one). A
 * `held` mark standing there gives way. ⛔ REFUSED where another syllable stands: a word is never lost by moving one.
 * Its sideways nudge goes, tuned against the note it leaves; its lift stays.
 */
export function moveSyllable(score: Score, id: string, direction: 1 | -1): boolean {
  const found = findSyllable(score, id)
  if (!found) return false
  const { slot, syllable } = found
  const from = sungNoteId(slot)
  const to = direction === 1 ? nextSungNote(score, from) : previousSungNote(score, from)
  const target = to === null ? undefined : lyricHost(score, to)
  if (!target || isSyllable(lyricOn(target, syllable.line))) return false
  replaceLine(slot, syllable.line, undefined)
  replaceLine(target, syllable.line, syllable)
  const offset = syllableOffset(score, id)
  if (offset.x) setSyllableOffset(score, id, 0, offset.y)
  dbg(`[lyrics] "${syllable.text}" moved to m${target.measure}`)
  return true
}

/** Its hand offset, staff spaces (+right, +down) — (0, 0) when it has none. */
export function syllableOffset(score: Score, id: string): { x: number; y: number } {
  const o = engravingOverrideOf(score, id, 'lyricOffset') as LyricOffsetOverride | undefined
  return { x: o?.x ?? 0, y: o?.y ?? 0 }
}

/** (0, 0) CLEARS it: absent is the only spelling of "where the row put it". */
export function setSyllableOffset(score: Score, id: string, x: number, y: number): boolean {
  if (!findSyllable(score, id)) return false
  if (x === 0 && y === 0) clearEngravingOverride(score, id, 'lyricOffset')
  else setEngravingOverride(score, id, { kind: 'lyricOffset', x, y } as LyricOffsetOverride)
  return true
}

/** ⭐ Offsets whose syllable is gone, by whatever road: dropped where every edit settles (`./heldRuns`). */
export function dropOrphanOffsets(score: Score, living: ReadonlySet<string>): void {
  for (const [id, overrides] of Object.entries(score.engravingOverrides ?? {})) {
    if (!living.has(id) && overrides.some(o => o.kind === 'lyricOffset')) clearEngravingOverride(score, id, 'lyricOffset')
  }
}

/** Every syllable on a slot one of these notes or rests belongs to, in score order. */
export function syllablesOnEvents(score: Score, ids: ReadonlySet<string>): Syllable[] {
  return score.measures.flatMap(m => m.slots)
    .filter(s => s.lyrics && (ids.has(s.id) || (s.type === 'chord' && s.notes.some(n => ids.has(n.id)))))
    .flatMap(s => s.lyrics!.filter(isSyllable))
}

/** Every syllable on this one's line and STAFF, in whichever voice (they are one row on the page), in the bars `within` takes. */
export function syllablesOnLine(score: Score, id: string, within: (bar: number) => boolean = () => true): Syllable[] {
  const at = findSyllable(score, id)
  if (!at) return []
  return score.measures.filter(m => within(m.number)).flatMap(m => m.slots)
    .filter(s => matchesStaff(s.staffId, at.slot.staffId, score))
    .map(s => lyricOn(s, at.syllable.line)).filter(isSyllable)
}
