/** What a key did to a selected syllable, or to the line after it, in the console (his ask, 2026-12-30). */
import type { MusicEngine } from '@/engine/MusicEngine'
import { dbg, debugEnabled } from '@/utils/debug'
import { fracToNumber } from '@/utils/fraction'

/** `id`: the syllable's, read AFTER the key, so what is printed is where it is now. */
export function logLyricKey(engine: MusicEngine, id: string, what: string, done = true): void {
  if (!debugEnabled()) return
  const at = engine.lyric.whereIs(id)
  const word = at && engine.lyric.on(at.noteId, at.line)
  const note = at && engine.getNote(at.noteId)
  const { x, y } = engine.lyric.offsetOf(id)
  dbg(`[Lyrics] ${done ? '✓' : '✗ refused:'} ${what} | "${word && 'text' in word ? word.text : '?'}" line ${at?.line ?? '?'}`
    + ` | m${note?.measure ?? '?'} beat ${note ? +(fracToNumber(note.beat) + 1).toFixed(3) : '?'}`
    + ` | offset x ${+x.toFixed(3)}, y ${+y.toFixed(3)} sp | id:${id}`)
}
