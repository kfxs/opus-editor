/**
 * ⭐ **CTRL+SHIFT+A ON A SYLLABLE — select its LINE of words** (docs/plans/lyrics-plan.md L6b; Sibelius's *Select More*, his
 * yes 2026-12-30): first the words of that line, on that staff, in that SYSTEM; pressed again, through the whole piece. Then the
 * group's own keys serve them (`../elements/groupKeys`), so the row moves and stays level (Gould 439).
 *
 * Several syllables selected: each one's row. ⛔ DECLINES when anything but syllables is selected.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import { findSyllable, syllablesOnLine } from '../../engine/models/syllableOps'
import { dbg } from '../../utils/debug'
import type { EditorState } from '../state/EditorState'
import { itemKey, type SelectionItem } from '../state/selection'

export interface LyricRowDeps {
  state: EditorState
  getEngine: () => MusicEngine | null
  render: () => void
}
export type LyricReach = 'system' | 'piece'

/** The selected syllables' ids; empty when nothing, or anything else, is selected. */
function selectedWords(state: EditorState): string[] {
  if (state.selectedElement) return state.selectedElement.kind === 'lyricSyllable' ? [state.selectedElement.id] : []
  const items = [...state.selectedItems.values()]
  return items.every(item => item.kind === 'lyricSyllable') ? items.map(item => item.id) : []
}

function wordsOnRows(engine: MusicEngine, from: readonly string[], reach: LyricReach): Set<string> {
  const score = engine.getScore()
  const found = new Set<string>()
  for (const id of from) {
    if (found.has(id)) continue
    const at = findSyllable(score, id)
    if (!at) continue
    const system = engine.systemOpenerOf(at.slot.measure)
    const within = reach === 'piece' ? undefined : (bar: number) => engine.systemOpenerOf(bar) === system
    for (const word of syllablesOnLine(score, id, within)) found.add(word.id)
  }
  return found
}

/** `reach` absent: the key's own, the system's row, or the whole piece when that row is already what is selected. */
export function selectLyricRow({ state, getEngine, render }: LyricRowDeps, reach?: LyricReach): boolean {
  const engine = getEngine()
  const from = selectedWords(state)
  if (!engine || state.editingText || from.length === 0) return false
  let words = wordsOnRows(engine, from, reach ?? 'system')
  // One word picked by a click is not a row yet, even where it is alone on it.
  const widened = !reach && !state.selectedElement && words.size === from.length
  if (widened) words = wordsOnRows(engine, from, 'piece')
  const items = [...words].map((id): SelectionItem => ({ kind: 'lyricSyllable', id }))
  state.selectedElement = null
  state.selectedItems = new Map(items.map(item => [itemKey(item), item]))
  state.selectionBase = items
  dbg(`[Lyrics] ✓ line of words selected | ${reach ?? (widened ? 'piece' : 'system')} | ${items.length} syllables`)
  render()
  return true
}

/** Its rows under the right-click menu's `Select`: none unless a syllable is selected. */
export function lyricRowMenu(deps: LyricRowDeps): { label: string; shortcut?: string; select: () => void }[] {
  if (selectedWords(deps.state).length === 0) return []
  return [
    // A display echo of ShortcutConfig's 'Ctrl+Shift+a'; keep them in step.
    { label: 'Line of Lyrics in This System', shortcut: 'Ctrl+Shift+A', select: () => { selectLyricRow(deps, 'system') } },
    { label: 'Line of Lyrics in the Whole Piece', select: () => { selectLyricRow(deps, 'piece') } },
  ]
}
