/**
 * ⭐ **ALT+L — TYPE THE WORDS UNDER A MELODY** (docs/plans/lyrics-plan.md §5): open the box on the selected note,
 * and go from note to note as `-` and `space` are typed. One syllable's box is `./LyricTextSource`; the chain is
 * here, in its own module because the controllers are hubs at their ceilings (`lint:hubs`) — it registers its
 * action through `wireShortcuts(…).register`, as `./techniqueEntry` does.
 *
 * ⚠️ On a rest without a word, or with nothing selected, it does nothing. After the last note, typing simply finishes.
 */
import type { LyricLine } from '../../types/music'
import type { Rect } from '../../engine/ViewportModel'
import type { EditorState } from '../state/EditorState'
import type { MarkEditorDeps } from './markEditors'
import { isSyllable, lyricHost, lyricOn } from '../../engine/models/lyricOps'
import { LyricTextSource } from './LyricTextSource'
import { dbg } from '../../utils/debug'

export interface LyricEntryDeps {
  state: EditorState
  editors: MarkEditorDeps
  /** Bring a rectangle of the score into view. */
  ensureVisible: (rect: Rect) => void
}

/** Open the box for `line` on this note's chord. @returns whether it opened. */
function openLyric(deps: LyricEntryDeps, noteId: string, line: LyricLine): boolean {
  const engine = deps.editors.getEngine()
  const textEdit = deps.editors.getTextEdit()
  // A grace's or a fan member's words are its chord's.
  const host = engine && lyricHost(engine.getScore(), noteId)
  // A rest only has a box for a word that was left on it (`models/restWords`).
  if (host?.type === 'rest' && !isSyllable(lyricOn(host, line))) return false
  const sung = host?.type === 'rest' ? host.id : host?.notes[0]?.id
  if (!engine || !textEdit || !sung) return false
  bringIntoView(deps, sung)
  textEdit.open(new LyricTextSource({
    engine,
    getCanvas: deps.editors.getCanvas,
    render: deps.editors.render,
    onward: (from, on) => {
      const next = engine.lyric.next(from)
      if (next) openLyric(deps, next, on)
    },
  }, sung, line))
  return true
}

/**
 * The box is placed from the DRAWN note, and a note off the screen may not be drawn at all (bars outside the
 * window are culled): scroll there first, then render. The words' row counts as part of what must be seen.
 */
function bringIntoView(deps: LyricEntryDeps, noteId: string): void {
  const engine = deps.editors.getEngine()
  const scroll = (): void => {
    const rect = engine?.getScrollRectForNote(noteId)
    if (!engine || !rect) return
    const note = engine.getElementById(noteId)
    const staff = note?.measure !== undefined && engine.getElementRegistry().getStaffGeometry(note.measure, note.staff ?? 0)
    const row = staff && staff.lyricRowY !== undefined ? staff.lyricRowY + staff.lineSpacing : 0
    const bottom = Math.max(rect.y + rect.height, row)
    deps.ensureVisible({ ...rect, height: bottom - rect.y })
  }
  const drawn = !!engine?.getElementById(noteId)
  scroll()
  deps.editors.render()
  if (!drawn) {
    // The first scroll could only aim at its BAR; now that it is drawn, aim at the note.
    scroll()
    deps.editors.render()
  }
}

export function insertLyricOnSelection(deps: LyricEntryDeps, line: LyricLine = 1): boolean {
  const noteId = deps.state.selectedNoteId
  if (!noteId || deps.state.editingText) return false
  const opened = openLyric(deps, noteId, line)
  if (opened) dbg(`✓ Lyrics: line ${line} from note ${noteId}`)
  return opened
}

/** The action `ShortcutConfig` names, for `wireShortcuts(…).register`. */
export function lyricActions(deps: LyricEntryDeps): Record<string, () => void> {
  return { insertLyricOnSelection: () => { insertLyricOnSelection(deps) } }
}
