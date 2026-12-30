/**
 * ⭐ **OPEN THE INLINE BOX ON A MARK — one door for every text kind** (docs/plans/technique-text-plan.md T4a).
 * What a double-click, Enter, Ctrl+E, Alt+Shift+T or a placed mark ask for: build the kind's
 * {@link EditableTextSource} and hand it to the shared {@link TextEditController}.
 *
 * Moved out of `MouseController` (two private builders, one per kind) when technique text became the third:
 * that controller is a hub at its line ceiling (`lint:hubs`), and a kind's editor is the kind's business.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import type { SelectedElement } from '../state/EditorState'
import type { TextEditController } from './TextEditController'
import { DynamicTextSource } from './DynamicTextSource'
import { TempoTextSource } from './TempoTextSource'
import { TechniqueTextSource } from './TechniqueTextSource'

/** What building a source needs from the app — the controller's getters, handed down once. */
export interface MarkEditorDeps {
  getEngine: () => MusicEngine | null
  getTextEdit: () => TextEditController | null
  getCanvas: () => HTMLElement | null
  render: () => void
  getZoom: () => number
  /** Leaving the box selects the MARK, not the note the gesture began on (his report, 2026-09-29) — the
   *  same `pick` a click on the mark runs. */
  select: (element: SelectedElement) => void
  /** A syllable's box is a chain from note to note: `./lyricEntry` puts its own door here. */
  openLyric?: (id: string) => void
}

export type EditableMark = 'dynamic' | 'tempo' | 'technique' | 'lyric'

/**
 * Open the box on mark `id` of kind `mark`. `seedText` opens it with other text than the model holds — `''` for
 * a freshly placed mark (its placeholder exists only so it renders a box to measure). No-op before the editor
 * is wired.
 */
export function openMarkEditor(
  deps: MarkEditorDeps, mark: EditableMark, id: string, isNew: boolean, seedText?: string,
): void {
  if (mark === 'lyric') return deps.openLyric?.(id)
  const engine = deps.getEngine()
  const textEdit = deps.getTextEdit()
  if (!engine || !textEdit) return
  const { getCanvas, render, getZoom, select } = deps
  if (mark === 'dynamic') textEdit.open(new DynamicTextSource(id, isNew, engine, getCanvas, render, getZoom, seedText, select))
  else if (mark === 'tempo') textEdit.open(new TempoTextSource(id, isNew, engine, getCanvas, render, getZoom, seedText))
  else textEdit.open(new TechniqueTextSource(id, isNew, engine, getCanvas, render, getZoom, seedText, select))
}
