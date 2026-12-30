/**
 * **What is in the score but not on the screen** — an object the user hid, while View ▸ Invisibles ▸ Hidden objects is
 * off. It can be neither pressed nor walked onto (Sibelius: *"invisible and uneditable"*).
 *
 * ⭐ Asked of the MODEL, so it answers for a bar that is scrolled out of sight too. A new hideable object is one more
 * question here (docs/how-it-works/invisibles.md).
 */
import type { MusicEngine } from '@/engine/MusicEngine'
import { signAtBoundary } from '@/engine/models/boundarySign'
import type { EditorState } from './EditorState'
import { selectedOf } from './EditorState'
import { selectedNoteIds } from './selection'

const hiddenObjectsOff = (engine: MusicEngine) => !engine.getInvisibles().hiddenObjects

export function isUnseenRest(engine: MusicEngine, id: string): boolean {
  return hiddenObjectsOff(engine) && engine.isRestHidden(id)
}

/** The line that ENDS this bar. */
export function isUnseenBarline(engine: MusicEngine, measure: number): boolean {
  if (!hiddenObjectsOff(engine)) return false
  return signAtBoundary(engine.getScore().measures.find(m => m.number === measure), undefined) === 'invisible'
}

/** Is the ONE thing selected now unseen? ⚠️ A passage is not: it is music that happens to hold a hidden rest. */
export function selectionIsUnseen(engine: MusicEngine, state: EditorState): boolean {
  if (selectedOf(state, 'lineBreak')) return !engine.getInvisibles().layoutMarks
  const barline = selectedOf(state, 'barline')
  if (barline) return isUnseenBarline(engine, barline.measure)
  const dot = selectedOf(state, 'dot')
  if (dot) return isUnseenRest(engine, dot.noteId)
  const notes = selectedNoteIds(state.selectedItems.values())
  return notes.length > 0 && notes.every(id => isUnseenRest(engine, id))
}
