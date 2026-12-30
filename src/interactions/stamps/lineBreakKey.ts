/**
 * ⭐ **ENTER — END THE LINE HERE** (docs/plans/line-break-plan.md; his key, Sibelius's own). With a barline or a
 * bar selected the next bar starts a new line; pressed again, the two lines join. The selection stays, so the
 * second press is the way back.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import type { EditorState } from '../state/EditorState'
import { lineBreakMeasure } from '../state/selectedLine'
import { dbg } from '../../utils/debug'

export interface LineBreakKeyDeps {
  state: EditorState
  getEngine: () => MusicEngine | null
  render: () => void
}

/** @returns false — DECLINE — when neither a barline nor a bar is selected, so the key goes on. */
export function toggleLineBreakAtSelection({ state, getEngine, render }: LineBreakKeyDeps): boolean {
  const measure = state.editingText ? undefined : lineBreakMeasure(state)
  if (measure === undefined || !getEngine()?.breaks.toggleLineAfter(measure)) return false
  render()
  dbg(`✓ Line break toggled after bar ${measure}`)
  return true
}
