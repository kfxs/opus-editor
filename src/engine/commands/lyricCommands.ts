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
import type { CommandContext } from './commandContext'

export type LyricCommands = ReturnType<typeof lyricCommands>

export function lyricCommands(ctx: CommandContext) {
  const score = () => ctx.model().getScore()
  const recorded = (changed: boolean, description: string): boolean => {
    if (changed) ctx.mutate(description)
    return changed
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
      // The word was all that kept a second voice of rests alive (`models/restWords`).
      if (removed && host?.type === 'rest') collapseEmptyVoices(score(), host.measure)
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
  }
}
