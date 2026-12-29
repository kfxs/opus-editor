/**
 * ⭐ **ALT+T — TYPE A TECHNIQUE ON THE SELECTED NOTE** (docs/plans/technique-text-plan.md T2). The tempo's and
 * the expression's flow (`MouseController.editTempoAt` / `editDynamicOnSelection`), in its own module because
 * the controller and `shortcutWiring` are hubs at their line ceilings (`lint:hubs`): it registers itself
 * through `wireShortcuts(…).register`, as `crossStaffKeys` does.
 *
 * Place the mark as a PREVIEW carrying a placeholder — only so it renders a box the editor can measure —
 * open the box BLANK over it, and let the commit write placement + words as ONE undo entry
 * (`techniqueTextCommands.placeForTyping`). Both renders run before the browser paints, so the placeholder
 * never shows. An empty or cancelled box leaves nothing behind.
 *
 * Alt+T is HIS key (2026-12-29): Sibelius's Ctrl+T is Chrome's new tab and never reaches the page.
 * ⚠️ With nothing selected it does nothing yet — a click-to-place tool (the tempo's) is not in the plan.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import type { EditorState } from '../state/EditorState'
import type { TextEditController } from './TextEditController'
import { TechniqueTextSource } from './TechniqueTextSource'
import { dbg } from '../../utils/debug'

/** Never seen: it only gives the freshly placed mark ink to measure before the box covers it. */
const PLACEHOLDER = 'technique'

export interface TechniqueEntryDeps {
  getEngine: () => MusicEngine | null
  state: EditorState
  getTextEdit: () => TextEditController | null
  getCanvas: () => HTMLElement | null
  render: () => void
  getZoom: () => number
}

/** Open the inline box for a new technique on the selected note or rest. @returns whether it opened. */
export function insertTechniqueOnSelection(deps: TechniqueEntryDeps): boolean {
  const engine = deps.getEngine()
  const textEdit = deps.getTextEdit()
  if (!engine || !textEdit || deps.state.editingText) return false
  const noteId = deps.state.selectedNoteId
  if (!noteId) return false
  const mark = engine.technique.placeForTyping(noteId, PLACEHOLDER)
  if (!mark) return false
  // Render so the mark is in the DOM for the source to measure; opening then suppresses + re-renders it.
  deps.render()
  textEdit.open(new TechniqueTextSource(mark.id, true, engine, deps.getCanvas, deps.render, deps.getZoom, ''))
  dbg(`✓ Insert technique on selection (note ${noteId})`)
  return true
}

/** The action `ShortcutConfig` names, for `wireShortcuts(…).register`. */
export function techniqueActions(deps: TechniqueEntryDeps): Record<string, () => void> {
  return {
    insertTechniqueOnSelection: () => { insertTechniqueOnSelection(deps) },
  }
}
