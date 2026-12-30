/**
 * What the arrows do to a selected SYLLABLE (docs/plans/lyrics-plan.md L4): they nudge its ink, plain = fine, `Ctrl` =
 * coarse, and `Ctrl+Backspace` takes that back. `Ctrl+Shift+←/→` moves it to another NOTE, as `Space` / `Shift+Space`
 * do (Sibelius's keys, `../text/lyricEntry`).
 */
import type { KeysOf } from './keys'

export const LYRIC_SYLLABLE_KEYS: KeysOf<'lyricSyllable'> = {
  nudge({ engine, render }, { id }, dx, dy) {
    const moved = engine.lyric.nudge(id, dx, dy)
    if (moved) render()
    return moved
  },
  /** DECLINES where there is no note, or its place is taken. */
  reanchor({ engine, render }, { id }, direction) {
    const moved = engine.lyric.move(id, direction)
    if (moved) render()
    return moved
  },
  reset({ engine, render }, { id }) {
    const was = engine.lyric.reset(id)
    if (was) render()
    return was
  },
}
