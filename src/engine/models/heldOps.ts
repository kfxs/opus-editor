/**
 * ⭐ **THE HELD LINE (or the hyphens) AFTER A SYLLABLE, edited** (docs/plans/lyrics-plan.md L4, his report 2026-12-30).
 * It is derived (`./lyricSpans`), so what an edit changes is its `held` marks and whether the word goes on.
 *
 * - longer / shorter by a note: Sibelius 6 manual p. 224 (`Space` / `Shift+Space` on its end);
 * - deleted: the marks go and the word is whole again, as MuseScore resets both (`edit.cpp`, `LYRICSLINE_SEGMENT`).
 */
import type { ChordRest, LyricLine, Score } from '@/types/music'
import { isSyllable, lyricHost, lyricLane, lyricOn, nextSungNote, replaceLine, setHeld } from './lyricOps'
import { lyricSpans } from './lyricSpans'
import { findSyllable, previousSungNote, sungNoteId } from './syllableOps'

/** Take off every mark from this slot on, up to the next syllable. @returns whether there was one. */
function dropMarks(score: Score, first: ChordRest, line: LyricLine): boolean {
  const lane = lyricLane(score, first)
  let dropped = false
  for (const slot of lane.slice(lane.indexOf(first))) {
    const lyric = lyricOn(slot, line)
    if (isSyllable(lyric)) break
    if (!lyric) continue
    replaceLine(slot, line, undefined)
    dropped = true
  }
  return dropped
}

/** The word is no longer held on THIS note, nor on any after it. ⛔ Nothing where no mark stands here. */
export function stopHolding(score: Score, noteId: string, line: LyricLine): boolean {
  const at = lyricHost(score, noteId)
  const mark = at && lyricOn(at, line)
  if (!at || !mark || isSyllable(mark)) return false
  dropMarks(score, at, line)
  // A run needs no mark but its last: the note before may carry none, and it is the last now.
  const before = previousSungNote(score, noteId)
  const slot = before === null ? undefined : lyricHost(score, before)
  if (slot && !lyricOn(slot, line)) replaceLine(slot, line, { line, held: true })
  return true
}

/** One note longer (1) or shorter (-1). ⛔ Refused onto another syllable, and where only a tie holds it. */
export function moveHoldEnd(score: Score, syllableId: string, direction: 1 | -1): boolean {
  const span = lyricSpans(score).find(s => s.syllable.id === syllableId)
  if (!span) return false
  const { line } = span.syllable
  const last = span.heldTo ?? span.from
  if (direction === 1) {
    const next = nextSungNote(score, sungNoteId(last.slot))
    const target = next === null ? undefined : lyricHost(score, next)
    return !!target && !isSyllable(lyricOn(target, line)) && setHeld(score, next!, line)
  }
  return !!span.heldTo && stopHolding(score, sungNoteId(span.heldTo.slot), line)
}

/** ⭐ Delete it: nothing holds the word any more, and no hyphen follows it. */
export function removeConnector(score: Score, syllableId: string): boolean {
  const found = findSyllable(score, syllableId)
  if (!found) return false
  const { slot, syllable } = found
  const { id, line, text } = syllable
  const lane = lyricLane(score, slot)
  const after = lane[lane.indexOf(slot) + 1]
  const dropped = !!after && dropMarks(score, after, line)
  if (syllable.continues) replaceLine(slot, line, { id, line, text })
  return dropped || !!syllable.continues
}
