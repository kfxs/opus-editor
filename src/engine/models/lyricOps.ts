/**
 * ⭐ **THE SUNG WORDS — the operations**, free functions over a `Score` (docs/plans/lyrics-plan.md §2).
 *
 * The words belong to the CHORD (`Chord.lyrics`), at most one entry per line: a SYLLABLE, or `held` —
 * *still singing the previous one*. Everything drawn between them (hyphens, held lines, the row) is derived.
 *
 * ⚠️ **A `Lyric` and its array are never mutated in place: always replaced.** The clipboard and a re-bar hold
 * them by reference, and {@link HeldRuns} knows a `held` mark by its identity.
 *
 * ⛔ No op here cleans up the `held` marks an edit orphaned: that is `./heldRuns`, at the ONE place every edit
 * passes (`MusicEngine.markModelDirty`), because most edits that lose a syllable know nothing of words.
 */
import { v4 as uuidv4 } from 'uuid'
import type { Chord, ChordRest, Fraction, Lyric, LyricLine, Note, Score, Syllable } from '@/types/music'
import type { RebarEvent } from '@/utils/rebar'
import { dbg } from '@/utils/debug'
import { fracCompare, fracEq } from '@/utils/fraction'
import { voiceOf } from '@/utils/lanes'
import { findSlot } from './slotLookup'
import { matchesStaff, staffIdAtIndex } from './staffContent'

/** Whether this entry is a syllable (as opposed to a `held` mark). */
export function isSyllable(lyric: Lyric | undefined): lyric is Syllable {
  return lyric !== undefined && !('held' in lyric)
}

/** What this chord carries on `line`, if anything. */
export function lyricOn(chord: Pick<ChordRest, 'lyrics'>, line: LyricLine): Lyric | undefined {
  return chord.lyrics?.find(l => l.line === line)
}

/** ⭐ A chord every head of which is tied FROM the one before: it is not sung again, so it needs no word and
 *  no `held` mark (a re-bar joins and splits ties by itself). */
export function isTiedContinuation(chord: Chord): boolean {
  return chord.notes.length > 0 && chord.notes.every(n => !!n.tiedFrom)
}

/** The slot whose words this id edits: a head's, a fan member's or a grace's → its chord. ⭐ A REST only while it
 *  still holds the words of the note it replaced (`./restWords`): they can be edited or taken off, never begun. */
export function lyricHost(score: Score, noteId: string): ChordRest | undefined {
  const found = findSlot(score, noteId, { fanMembers: true, graceNotes: true, bracketed: true })
  if (found?.type === 'rest') return found.rest.lyrics ? found.rest : undefined
  return found?.chord
}

/** One lane's chords, and the rests that hold words — same staff, same voice — in order. */
export function lyricLane(score: Score, chord: Pick<ChordRest, 'voice' | 'staffId'>): ChordRest[] {
  return [...score.measures]
    .sort((a, b) => a.number - b.number)
    .flatMap(m => m.slots
      .filter(s => (s.type === 'chord' || !!s.lyrics) && voiceOf(s) === voiceOf(chord) && matchesStaff(s.staffId, chord.staffId, score))
      .sort((a, b) => fracCompare(a.beat, b.beat)))
}

/**
 * ⭐ **The next note to SING** after this one: same staff and voice, over rests and tied continuations, across
 * barlines and systems. @returns one of its heads' ids, or null after the last.
 */
export function nextSungNote(score: Score, noteId: string): string | null {
  const chord = lyricHost(score, noteId)
  if (!chord) return null
  const lane = lyricLane(score, chord)
  return lane.slice(lane.indexOf(chord) + 1).find((c): c is Chord => c.type === 'chord' && !isTiedContinuation(c))?.notes[0]?.id ?? null
}

/** The chord whose syllable is still being sung on `line` just before this one, over any `held` marks. */
function singerBefore(score: Score, chord: ChordRest, line: LyricLine): ChordRest | undefined {
  const lane = lyricLane(score, chord)
  return lane.slice(0, lane.indexOf(chord)).reverse().find(c => isSyllable(lyricOn(c, line)))
}

/** Whether a `held` on this chord would continue something: the note sung just before it carries this line.
 *  ⛔ A stray `space` must not stretch a word across bars that have none. */
function continuesARun(score: Score, chord: ChordRest, line: LyricLine): boolean {
  const lane = lyricLane(score, chord)
  for (let i = lane.indexOf(chord) - 1; i >= 0; i--) {
    if (lyricOn(lane[i], line)) return true
    const before = lane[i]
    if (before.type === 'rest' || !isTiedContinuation(before)) return false
  }
  return false
}

/** Put `next` on its line, or take the line's entry away. Absent when nothing is left, ⛔ never `[]`. */
export function replaceLine(chord: ChordRest, line: LyricLine, next: Lyric | undefined): void {
  const rest = (chord.lyrics ?? []).filter(l => l.line !== line)
  const all = next ? [...rest, next].sort((a, b) => a.line - b.line) : rest
  if (all.length) chord.lyrics = all
  else delete chord.lyrics
}

/**
 * Write a syllable. A syllable already there is RE-WRITTEN and keeps its id. `continues`: the word goes on.
 * @returns whether anything changed.
 */
export function setSyllable(score: Score, noteId: string, line: LyricLine, text: string, continues: boolean): boolean {
  const chord = lyricHost(score, noteId)
  if (!chord || text === '') return false
  const was = lyricOn(chord, line)
  if (chord.type === 'rest' && !was) return false
  if (isSyllable(was) && was.text === text && !!was.continues === continues) return false
  replaceLine(chord, line, { id: isSyllable(was) ? was.id : uuidv4(), line, text, ...(continues && { continues: true as const }) })
  dbg(`[lyrics] line ${line} "${text}${continues ? '-' : ''}" @ m${chord.measure}`)
  return true
}

/**
 * Write `held` — *still singing the previous one* — replacing a syllable that was emptied. Writes nothing when no
 * word reaches this note.
 *
 * ⭐ `continues`: what the KEY said of the word being held — `space`, it is finished (a line); `-`, it goes on
 * (hyphens). The last key wins over the one its syllable was left with, as in MuseScore: hyphens stand only inside a
 * word and a line only after one (all four books), so *que* held on is a line however it was typed.
 * @returns whether anything changed.
 */
export function setHeld(score: Score, noteId: string, line: LyricLine, continues?: boolean): boolean {
  const chord = lyricHost(score, noteId)
  if (!chord) return false
  const was = lyricOn(chord, line)
  const held = was !== undefined && !isSyllable(was)
  if (!held) {
    if (chord.type === 'rest' || !continuesARun(score, chord, line)) return was ? removeLyric(score, noteId, line) : false
    replaceLine(chord, line, { line, held: true })
    dbg(`[lyrics] line ${line} held @ m${chord.measure}`)
  }
  const singer = continues === undefined ? undefined : singerBefore(score, chord, line)
  const syllable = singer && lyricOn(singer, line)
  if (!singer || !isSyllable(syllable) || !!syllable.continues === continues) return !held
  const { id, text } = syllable
  replaceLine(singer, line, { id, line, text, ...(continues && { continues: true as const }) })
  dbg(`[lyrics] line ${line} "${text}" ${continues ? 'goes on' : 'is a whole word'}`)
  return true
}

/** Take this line's entry off the note. @returns whether there was one. */
export function removeLyric(score: Score, noteId: string, line: LyricLine): boolean {
  const chord = lyricHost(score, noteId)
  if (!chord || !lyricOn(chord, line)) return false
  replaceLine(chord, line, undefined)
  return true
}

// ── What travels ────────────────────────────────────────────────────────────────────────────────

/** Two chords' words on one chord: `mine` stay, line by line, and `theirs` fill the lines it has none on. */
export function mergeLyrics(mine: readonly Lyric[] | undefined, theirs: readonly Lyric[] | undefined): Lyric[] | undefined {
  const all = [...(mine ?? []), ...(theirs ?? []).filter(t => !mine?.some(m => m.line === t.line))]
  return all.length ? all.sort((a, b) => a.line - b.line) : undefined
}

/** One bar-lane's words by the beat they stand on — see {@link wordsOfBar}. */
export type BarWords = readonly { beat: Fraction; lyrics: readonly Lyric[] }[]

/**
 * ⭐ **A note REPLACED at its beat keeps its words** (§2) — and note entry replaces by DELETING the chord and
 * building another. So the entry takes this before it overwrites, and {@link giveWordsBack} after.
 */
export function wordsOfBar(score: Score, measureNumber: number, voice: number, staff: number): BarWords {
  const staffId = staffIdAtIndex(score, staff)
  return (score.measures.find(m => m.number === measureNumber)?.slots ?? []).flatMap(s =>
    s.lyrics && voiceOf(s) === voice && matchesStaff(s.staffId, staffId, score)
      ? [{ beat: s.beat, lyrics: s.lyrics }] : [])
}

/** The other half of {@link wordsOfBar}: the entered note (or rest: `./restWords`) takes the words that stood on its own beat. */
export function giveWordsBack(score: Score, entered: Note | null, words: BarWords): void {
  if (!entered) return
  const found = findSlot(score, entered.id)
  const chord = found?.type === 'rest' ? found.rest : found?.chord
  const was = words.find(w => fracEq(w.beat, entered.beat))
  if (!chord || !was) return
  const lyrics = mergeLyrics(chord.lyrics, was.lyrics)
  if (lyrics) chord.lyrics = lyrics
}

/**
 * ⭐ A clip's words, ready to be put down: FRESH ids (one clip may be pasted twice), and ⛔ no `held` before the
 * lane's first syllable — a copy that began inside a melisma would otherwise extend whatever word precedes it.
 */
export function freshClipLyrics(events: readonly RebarEvent[]): RebarEvent[] {
  const begun = new Set<LyricLine>()
  const fresh = (lyrics: readonly Lyric[] | undefined): Lyric[] | undefined => {
    const out = (lyrics ?? []).flatMap((l): Lyric[] => {
      if (isSyllable(l)) {
        begun.add(l.line)
        return [{ ...l, id: uuidv4() }]
      }
      return begun.has(l.line) ? [{ ...l }] : []
    })
    return out.length ? out : undefined
  }
  return events.map(e => {
    if (e.payload) {
      const slots = e.payload.slots.map(s => (s.lyrics ? { ...s, lyrics: fresh(s.lyrics) } : s))
      return { ...e, payload: { ...e.payload, slots } }
    }
    return e.lyrics ? { ...e, lyrics: fresh(e.lyrics) } : e
  })
}
