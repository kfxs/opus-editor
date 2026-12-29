/**
 * What the arrows do to a selected TECHNIQUE (docs/plans/technique-text-plan.md T4b) — the expression's row
 * (`./dynamicKeys`), his call 2026-12-29: technique text moves through the music *"like the expression"*.
 *
 * ⭐ ←/→ go through the INTERPOLATING WALK (`../walks/techniqueWalk`): the ink moves, and once it reaches the next
 * event of the technique's lane the anchor comes along — ONE undo entry per press, crossing or not. ↑/↓ stay a
 * plain offset (a lane runs sideways). Plain = fine, `Ctrl` = coarse; a move off the page is refused.
 *
 * ⭐ `Ctrl+Shift+←/→` re-anchors outright: the previous / next event of its staff and voice, its sideways nudge
 * cleared (*"not that note"*), its lift kept.
 */
import { walkTechnique } from '../walks/techniqueWalk'
import type { KeysOf } from './keys'

export const TECHNIQUE_TEXT_KEYS: KeysOf<'techniqueText'> = {
  nudge({ engine, render }, { id }, dx, dy) {
    const moved = dy === 0 && dx !== 0 ? walkTechnique(engine, id, dx) : engine.technique.nudge(id, dx, dy)
    if (moved) render()
    return moved
  },

  /** DECLINES at the end of the lane, so the key falls through to what is behind it. */
  reanchor({ engine, render }, { id }, direction) {
    const moved = engine.technique.moveBySlot(id, direction)
    if (moved) render()
    return moved
  },

  /** DECLINES when the technique was never moved, so the key falls through to what is behind it. */
  reset({ engine, render }, { id }) {
    const was = engine.technique.reset(id)
    if (was) render()
    return was
  },
}
