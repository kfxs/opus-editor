/**
 * ⭐ **ALT+L — TYPE THE WORDS UNDER A MELODY** (docs/plans/lyrics-plan.md §5), `Shift+Alt+L` a second line, the Insert menu any of five: open the box on the selected note,
 * and go from note to note as `-` and `space` are typed. A selected syllable: Enter opens it, `Space` moves it (L4). One syllable's box is `./LyricTextSource`; the chain is
 * here, in its own module because the controllers are hubs at their ceilings (`lint:hubs`) — it registers its
 * action through `wireShortcuts(…).register`, as `./techniqueEntry` does.
 *
 * ⚠️ On a rest without a word, or with nothing selected, it does nothing. After the last note, typing simply finishes.
 */
import type { LyricLine } from '../../types/music'
import type { Rect } from '../../engine/ViewportModel'
import type { EditorState } from '../state/EditorState'
import type { MarkEditorDeps } from './markEditors'
import { lyricLineDrop } from '../../engine/layout/lyricRow'
import { isSyllable, lyricHost, lyricOn } from '../../engine/models/lyricOps'
import { LyricTextSource } from './LyricTextSource'
import { selectLyricRow } from './lyricRowSelect'
import { dbg } from '../../utils/debug'
import { logLyricKey } from '../elements/lyricLog'

export interface LyricEntryDeps {
  state: EditorState
  editors: MarkEditorDeps
  /** Bring a rectangle of the score into view. */
  ensureVisible: (rect: Rect) => void
}

/** How a box is opened: `fromElement`, on a SELECTED syllable, so leaving selects the one it was left on. */
interface Opening { fromElement?: boolean; caret?: 'start' }

/** Open the box for `line` on this note's chord. @returns whether it opened. */
function openLyric(deps: LyricEntryDeps, noteId: string, line: LyricLine, how: Opening = {}): boolean {
  const engine = deps.editors.getEngine()
  const textEdit = deps.editors.getTextEdit()
  // A grace's or a fan member's words are its chord's.
  const host = engine && lyricHost(engine.getScore(), noteId)
  // A rest only has a box for a word that was left on it (`models/restWords`).
  if (host?.type === 'rest' && !isSyllable(lyricOn(host, line))) return false
  const sung = host?.type === 'rest' ? host.id : host?.notes[0]?.id
  if (!engine || !textEdit || !sung) return false
  // What was selected is not the word being typed.
  if (deps.state.selectedElement?.kind === 'lyricSyllable' || deps.state.selectedElement?.kind === 'lyricConnector') deps.state.selectedElement = null
  bringIntoView(deps, sung, line)
  textEdit.open(new LyricTextSource({
    engine,
    getCanvas: deps.editors.getCanvas,
    render: deps.editors.render,
    onward: (from, on) => {
      const next = engine.lyric.next(from)
      if (next) openLyric(deps, next, on, { fromElement: how.fromElement })
    },
    backFrom: (from, on) => {
      const before = engine.lyric.previous(from)
      if (before) openLyric(deps, before, on, { fromElement: how.fromElement })
    },
    goTo: (to, on, caret) => { openLyric(deps, to, on, { ...how, caret }) },
    finished: how.fromElement ? (at, on) => {
      const left = engine.lyric.on(at, on)
      if (isSyllable(left)) deps.editors.select({ kind: 'lyricSyllable', id: left.id })
    } : undefined,
    caret: how.caret,
  }, sung, line))
  return true
}

/**
 * The box is placed from the DRAWN note, and a note off the screen may not be drawn at all (bars outside the
 * window are culled): scroll there first, then render. The words' row counts as part of what must be seen.
 */
function bringIntoView(deps: LyricEntryDeps, noteId: string, line: LyricLine): void {
  const engine = deps.editors.getEngine()
  const scroll = (): void => {
    const rect = engine?.getScrollRectForNote(noteId)
    if (!engine || !rect) return
    const note = engine.getElementById(noteId)
    const staff = note?.measure !== undefined && engine.getElementRegistry().getStaffGeometry(note.measure, note.staff ?? 0)
    const row = staff && staff.lyricRowY !== undefined ? staff.lyricRowY + (lyricLineDrop(line) + 1) * staff.lineSpacing : 0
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
  const noteId = deps.state.selectedNoteId ?? selectedSyllable(deps)?.noteId
  if (!noteId || deps.state.editingText) return false
  const opened = openLyric(deps, noteId, line)
  if (opened) dbg(`✓ Lyrics: line ${line} from note ${noteId}`)
  return opened
}

function selectedSyllable(deps: LyricEntryDeps): { id: string; noteId: string; line: LyricLine } | null {
  const element = deps.state.selectedElement
  if (element?.kind !== 'lyricSyllable') return null
  const at = deps.editors.getEngine()?.lyric.whereIs(element.id)
  return at ? { id: element.id, ...at } : null
}

/** Enter on a selected syllable, and a double-click on any: open its box. DECLINES when none is selected. */
export function editSelectedLyric(deps: LyricEntryDeps): boolean {
  const at = selectedSyllable(deps)
  return !!at && !deps.state.editingText && openLyric(deps, at.noteId, at.line, { fromElement: true })
}

/** `Space` / `Shift+Space`: a selected syllable to the next / previous note; the line or hyphens after one, a note
 *  longer / shorter. @returns whether one is selected. */
export function moveSelectedLyric(deps: LyricEntryDeps, direction: 1 | -1): boolean {
  const element = deps.state.selectedElement
  if (element?.kind !== 'lyricSyllable' && element?.kind !== 'lyricConnector') return false
  const engine = deps.editors.getEngine()
  if (!engine) return true
  const { kind, id } = element
  const moved = kind === 'lyricSyllable' ? engine.lyric.move(id, direction) : engine.lyric.moveHoldEnd(id, direction)
  logLyricKey(engine, id, kind === 'lyricSyllable'
    ? `move to the ${direction > 0 ? 'next' : 'previous'} note` : `its line a note ${direction > 0 ? 'longer' : 'shorter'}`, moved)
  if (moved) deps.editors.render()
  // Taken either way: at the end, or against another word, `Space` must not start note entry.
  return true
}

/** The actions `ShortcutConfig` names, for `wireShortcuts(…).register`. `pressSpace`: what `Space` does otherwise. */
export function lyricActions(deps: LyricEntryDeps, pressSpace: () => void): Record<string, () => void | boolean> {
  deps.editors.openLyric = id => {
    const at = deps.editors.getEngine()?.lyric.whereIs(id)
    if (at) openLyric(deps, at.noteId, at.line, { fromElement: true })
  }
  return {
    insertLyricOnSelection: () => { insertLyricOnSelection(deps) },
    insertSecondLyricOnSelection: () => { insertLyricOnSelection(deps, 2) },
    moveLyricOrPressSpace: () => { if (!moveSelectedLyric(deps, 1)) pressSpace() },
    moveLyricBack: () => moveSelectedLyric(deps, -1),
    selectLyricRow: () => selectLyricRow({ state: deps.state, getEngine: deps.editors.getEngine, render: deps.editors.render }),
  }
}
