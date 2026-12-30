/**
 * What the arrows do to a selected SYLLABLE (docs/plans/lyrics-plan.md L4; his rule, 2026-12-30 — the notes' own pairs):
 *
 * - `←` / `→` go to the syllable before / after, along its line;
 * - `Ctrl+←/→` nudge its ink sideways, `↑` / `↓` (`Ctrl`: coarse) up and down; `Ctrl+Backspace` takes that back;
 * - `Ctrl+Shift+←/→` move it to another NOTE, as `Space` / `Shift+Space` do (Sibelius's keys, `../text/lyricEntry`).
 */
import type { KeysOf } from './keys'
import { logLyricKey } from './lyricLog'

/** One `Ctrl+←/→`, staff spaces: what the same chord moves a note by. A whole space is most of a short word. */
const SIDEWAYS_STEP = 0.25

export const LYRIC_SYLLABLE_KEYS: KeysOf<'lyricSyllable'> = {
  step({ engine, state, render, reveal }, { id }, direction) {
    const to = engine.lyric.neighbour(id, direction)
    if (to) {
      state.selectedElement = { kind: 'lyricSyllable', id: to.id }
      render()
      reveal?.(to.noteId)
    }
    logLyricKey(engine, to?.id ?? id, to ? `${direction > 0 ? '→ next' : '← previous'} syllable` : 'no more syllables that way', !!to)
    // Taken at the last word too: it must not turn into a nudge.
    return true
  },
  nudge({ engine, render }, { id }, dx, dy) {
    const moved = engine.lyric.nudge(id, Math.sign(dx) * SIDEWAYS_STEP, dy)
    logLyricKey(engine, id, `nudge by x ${Math.sign(dx) * SIDEWAYS_STEP}, y ${dy} sp`, moved)
    if (moved) render()
    return moved
  },
  /** DECLINES where there is no note, or its place is taken. */
  reanchor({ engine, render }, { id }, direction) {
    const moved = engine.lyric.move(id, direction)
    logLyricKey(engine, id, `move to the ${direction > 0 ? 'next' : 'previous'} note`, moved)
    if (moved) render()
    return moved
  },
  reset({ engine, render }, { id }) {
    const was = engine.lyric.reset(id)
    logLyricKey(engine, id, 'reset position', was)
    if (was) render()
    return was
  },
}
