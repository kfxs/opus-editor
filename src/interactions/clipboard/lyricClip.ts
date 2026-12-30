/**
 * ⭐ **THE WORDS ON THEIR OWN, on the clipboard** (docs/plans/lyrics-plan.md L6c): syllables selected and nothing else — one,
 * several, or a line (`Ctrl+Shift+A`). What travels and how it lands is `engine/models/lyricRunOps`; notes copied with their
 * words are the music clip's (`./clipboard`).
 */
import type { LyricCommands } from '../../engine/commands/lyricCommands'
import type { MusicEngine } from '../../engine/MusicEngine'
import { copyLyricRun, linesOfRun, type LyricRun } from '../../engine/models/lyricRunOps'
import type { EditorState } from '../state/EditorState'
import type { SelectionItem } from '../state/selection'
import type { PasteAnchor } from './pasteAnchor'

type LyricClipEngine = Pick<MusicEngine, 'getScore'> & { lyric: Pick<LyricCommands, 'paste' | 'whereIs'> }

/** The ids of the selected syllables; empty when nothing, or anything else, is selected. */
export function selectedSyllables(state: EditorState): string[] {
  if (state.selectedElement) return state.selectedElement.kind === 'lyricSyllable' ? [state.selectedElement.id] : []
  const items = [...state.selectedItems.values()]
  return items.every(item => item.kind === 'lyricSyllable') ? items.map(item => item.id) : []
}

export function copySyllables(engine: LyricClipEngine, state: EditorState): LyricRun | null {
  const ids = selectedSyllables(state)
  return ids.length ? copyLyricRun(engine.getScore(), new Set(ids)) : null
}

/** Paste at `anchor`: onto a selected SYLLABLE, words of one line take ITS line (verse 1 copied under itself as verse 2). */
export function pasteSyllables(engine: LyricClipEngine, state: EditorState, run: LyricRun, anchor: PasteAnchor): SelectionItem[] {
  const onto = state.selectedElement?.kind === 'lyricSyllable' ? engine.lyric.whereIs(state.selectedElement.id)?.line : undefined
  return engine.lyric.paste(run, anchor, linesOfRun(run).length === 1 ? onto : undefined).map(id => ({ kind: 'lyricSyllable', id }))
}
