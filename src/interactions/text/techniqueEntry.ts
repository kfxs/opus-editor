/**
 * ⭐ **ALT+T — TYPE A TECHNIQUE ON THE SELECTED NOTE; ENTER — RE-OPEN A SELECTED ONE** (docs/plans/technique-text-plan.md
 * T2, T4a). The tempo's and the expression's flow, in its own module because the mouse controller and
 * `shortcutWiring` are hubs at their line ceilings (`lint:hubs`): it registers itself through
 * `wireShortcuts(…).register`, as `crossStaffKeys` does, and opens the box through `./markEditors`.
 *
 * Alt+T places the mark as a PREVIEW carrying a placeholder — only so it renders a box the editor can measure —
 * opens the box BLANK over it, and lets the commit write placement + words as ONE undo entry
 * (`techniqueCommands.placeForTyping`). Both renders run before the browser paints, so the placeholder never
 * shows. An empty or cancelled box leaves nothing behind; a committed one leaves the TECHNIQUE selected.
 *
 * Alt+T is HIS key (2026-12-29): Sibelius's Ctrl+T is Chrome's new tab and never reaches the page.
 * ⚠️ With nothing selected it does nothing — a click-to-place tool (the tempo's) is not in the plan.
 */
import type { EditorState } from '../state/EditorState'
import { openMarkEditor, type MarkEditorDeps } from './markEditors'
import { getTechniqueTextById } from '../../engine/models/techniqueTextOps'
import { dbg } from '../../utils/debug'

/** Never seen: it only gives the freshly placed mark ink to measure before the box covers it. */
const PLACEHOLDER = 'technique'

export interface TechniqueEntryDeps {
  state: EditorState
  /** The door every inline box opens through (`MouseController.markEditors`). */
  editors: MarkEditorDeps
}

/** Open the inline box for a new technique on the selected note or rest. @returns whether it opened. */
export function insertTechniqueOnSelection(deps: TechniqueEntryDeps): boolean {
  const engine = deps.editors.getEngine()
  if (!engine || !deps.editors.getTextEdit() || deps.state.editingText) return false
  const noteId = deps.state.selectedNoteId
  if (!noteId) return false
  const mark = engine.technique.placeForTyping(noteId, PLACEHOLDER)
  if (!mark) return false
  // Render so the mark is in the DOM for the source to measure; opening then suppresses + re-renders it.
  deps.editors.render()
  openMarkEditor(deps.editors, 'technique', mark.id, true, '')
  dbg(`✓ Insert technique on selection (note ${noteId})`)
  return true
}

/**
 * Enter on a SELECTED technique re-opens its words — the keyboard twin of double-clicking it (the dynamic's
 * Enter). @returns false — DECLINE — when no technique is selected, so the key goes on to the next answer.
 */
export function editSelectedTechnique(deps: TechniqueEntryDeps): boolean {
  const element = deps.state.selectedElement
  if (deps.state.editingText || element?.kind !== 'techniqueText') return false
  const engine = deps.editors.getEngine()
  if (!engine || !getTechniqueTextById(engine.getScore(), element.id)) return false
  openMarkEditor(deps.editors, 'technique', element.id, false)
  return true
}

/** The action `ShortcutConfig` names, for `wireShortcuts(…).register`. */
export function techniqueActions(deps: TechniqueEntryDeps): Record<string, () => void> {
  return {
    insertTechniqueOnSelection: () => { insertTechniqueOnSelection(deps) },
  }
}
