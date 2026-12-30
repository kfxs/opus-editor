/**
 * ⭐ **THE SUNG WORDS — commands** (docs/plans/lyrics-plan.md §2, §5): the editor's half — the ops call and the
 * undo entry, one per syllable. Reached as `engine.lyric.<command>(…)`. What the words ARE is
 * `engine/models/lyricOps`.
 *
 * ⛔ No `mutate` when nothing changed: stepping through words already written leaves no undo entries.
 */
import { lyricHost, lyricOn, nextSungNote, removeLyric, setHeld, setSyllable } from '../models/lyricOps'
import type { Lyric, LyricLine } from '@/types/music'
import { collapseEmptyVoices } from '../models/voiceOps'
import {
  findSyllable, moveSyllable, neighbourSyllable, previousSungNote, previousSyllableNote, setSyllableOffset, sungNoteId, syllableOffset,
} from '../models/syllableOps'
import { pasteLyricRun, type LyricRun, type LyricRunPlace } from '../models/lyricRunOps'
import { moveHoldEnd, removeConnector, stopHolding } from '../models/heldOps'
import type { CommandContext } from './commandContext'

export type LyricCommands = ReturnType<typeof lyricCommands>

export function lyricCommands(ctx: CommandContext) {
  const score = () => ctx.model().getScore()
  const recorded = (changed: boolean, description: string): boolean => {
    if (changed) ctx.mutate(description)
    return changed
  }
  const nudged = (id: string, dx: number, dy: number): boolean => {
    if (!ctx.limits.nudgeStaysOnPage('lyricSyllable', id, dx, dy)) return false
    const now = syllableOffset(score(), id)
    return setSyllableOffset(score(), id, now.x + dx, now.y + dy)
  }
  /** The word was all that kept a second voice of rests alive (`models/restWords`). */
  const leftARest = (host: ReturnType<typeof lyricHost>): void => {
    if (host?.type === 'rest') collapseEmptyVoices(score(), host.measure)
  }
  return {
    /** Write a syllable on the note's chord; `continues` = the word goes on after it. */
    write(noteId: string, line: LyricLine, text: string, continues: boolean): boolean {
      return recorded(setSyllable(score(), noteId, line, text, continues), 'Write lyric')
    },
    /** *Still singing the previous syllable* on this note. */
    hold(noteId: string, line: LyricLine, continues?: boolean): boolean {
      return recorded(setHeld(score(), noteId, line, continues), 'Hold lyric')
    },
    remove(noteId: string, line: LyricLine): boolean {
      const host = lyricHost(score(), noteId)
      const removed = removeLyric(score(), noteId, line)
      if (removed) leftARest(host)
      return recorded(removed, 'Delete lyric')
    },
    /** What the note's chord carries on that line. */
    on(noteId: string, line: LyricLine): Lyric | undefined {
      const chord = lyricHost(score(), noteId)
      return chord && lyricOn(chord, line)
    },
    /** The next note to sing, or null after the last (`lyricOps.nextSungNote`). */
    next(noteId: string): string | null {
      return nextSungNote(score(), noteId)
    },
    /** The note sung just before this one, or null. */
    previous(noteId: string): string | null {
      return previousSungNote(score(), noteId)
    },
    /** The nearest note before this one with a syllable on `line`, or null. */
    previousSyllable(noteId: string, line: LyricLine): string | null {
      return previousSyllableNote(score(), noteId, line)
    },

    // ── One syllable already written, by its own id (`models/syllableOps`) ──

    /** The note (or rest) it stands on, and its line. */
    whereIs(id: string): { noteId: string; line: LyricLine } | null {
      const found = findSyllable(score(), id)
      return found ? { noteId: sungNoteId(found.slot), line: found.syllable.line } : null
    },
    /** The syllable after / before it on its line, and the note it is on; null at the end. */
    neighbour(id: string, direction: 1 | -1): { id: string; noteId: string } | null {
      const to = neighbourSyllable(score(), id, direction)
      return to && { id: to.syllable.id, noteId: sungNoteId(to.slot) }
    },
    /** Delete it; the hyphens or the line after it go too (`models/heldRuns`). */
    removeSyllable(id: string): boolean {
      const at = this.whereIs(id)
      return !!at && this.remove(at.noteId, at.line)
    },
    /** To the next / previous note. ⛔ Refused where another syllable stands. */
    move(id: string, direction: 1 | -1): boolean {
      const from = findSyllable(score(), id)?.slot
      const moved = moveSyllable(score(), id, direction)
      if (moved) leftARest(from)
      return recorded(moved, 'Move lyric')
    },
    /** Words copied without their notes, put down note by note from `at` (`models/lyricRunOps`). @returns the new ids. */
    paste(run: LyricRun, at: LyricRunPlace, onLine?: LyricLine): string[] {
      const made = pasteLyricRun(score(), run, at, onLine)
      recorded(made.length > 0, 'Paste lyrics')
      return made
    },
    // ── The line or the hyphens after it (`models/heldOps`) ──

    /** From this note on, the word is no longer held. */
    stopHolding(noteId: string, line: LyricLine): boolean {
      return recorded(stopHolding(score(), noteId, line), 'Shorten lyric line')
    },
    /** Its end one note on / back. ⛔ Refused onto another syllable. */
    moveHoldEnd(id: string, direction: 1 | -1): boolean {
      return recorded(moveHoldEnd(score(), id, direction), direction === 1 ? 'Lengthen lyric line' : 'Shorten lyric line')
    },
    removeConnector(id: string): boolean {
      return recorded(removeConnector(score(), id), 'Delete lyric line')
    },
    offsetOf(id: string): { x: number; y: number } {
      return syllableOffset(score(), id)
    },
    /** The arrows: its ink by (`dx`, `dy`) staff spaces, +down. ⛔ Refused at the page's edge. */
    nudge(id: string, dx: number, dy: number): boolean {
      return recorded(nudged(id, dx, dy), 'Move lyric')
    },
    /** The Properties boxes: its offset is exactly (`x`, `y`), +down. ONE undo entry, the same limit. */
    setOffset(id: string, x: number, y: number): boolean {
      const now = syllableOffset(score(), id)
      return this.nudge(id, x - now.x, y - now.y)
    },
    /** A drag frame: no undo entry — {@link commitDrag} records the drop. */
    previewNudge(id: string, dx: number, dy: number): boolean {
      const moved = nudged(id, dx, dy)
      if (moved) ctx.markDirty()
      return moved
    },
    commitDrag(): void {
      ctx.commitPreviewed('Move lyric')
    },
    /** Back to its place on the row. DECLINES when it was never moved. */
    reset(id: string): boolean {
      const { x, y } = syllableOffset(score(), id)
      return recorded((x !== 0 || y !== 0) && setSyllableOffset(score(), id, 0, 0), 'Reset lyric position')
    },
  }
}
