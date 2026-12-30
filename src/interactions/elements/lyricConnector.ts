/**
 * The held LINE, or the HYPHENS, after a syllable (docs/plans/lyrics-plan.md L4; his report 2026-12-30) — picked as one thing,
 * by the syllable it follows, wherever it is pressed: `Delete` takes it off, and `Space` / `Shift+Space` (or
 * `Ctrl+Shift+←/→`) make it a note longer / shorter, Sibelius's keys (6.1 manual p. 224). `←` / `→` go to the
 * syllable before / after it. ⛔ It has no hand offset: it is drawn from its words.
 */
import { dbg } from '@/utils/debug'
import { ELEMENT_SELECTION_FILL } from '@/utils/selectionColors'
import { selectedOf } from '../state/EditorState'
import type { ClickableElementSpec } from './chain'
import type { KeysOf } from './keys'
import { logLyricKey } from './lyricLog'

/** How far from the ink a press still lands: a line is a staff line's thickness. */
const PAD_PX = 4

export const LYRIC_CONNECTOR_KEYS: KeysOf<'lyricConnector'> = {
  step({ engine, state, render, reveal }, { id }, direction) {
    const own = engine.lyric.whereIs(id)
    const to = direction === -1 ? own && { id, noteId: own.noteId } : engine.lyric.neighbour(id, 1)
    if (to) {
      state.selectedElement = { kind: 'lyricSyllable', id: to.id }
      render()
      reveal?.(to.noteId)
    }
    return true
  },
  reanchor({ engine, render }, { id }, direction) {
    const moved = engine.lyric.moveHoldEnd(id, direction)
    logLyricKey(engine, id, `its line a note ${direction > 0 ? 'longer' : 'shorter'}`, moved)
    if (moved) render()
    return moved
  },
  nudge: () => false,
  reset: () => false,
}

export const LYRIC_CONNECTOR_ELEMENT: ClickableElementSpec = {
  kind: 'lyricConnector',
  hit({ registry, x, y, closestElement }, deps) {
    const at = registry.getByType('lyricConnector').find(({ bbox: b }) =>
      x >= b.x - PAD_PX && x <= b.x + b.width + PAD_PX && y >= b.y - PAD_PX && y <= b.y + b.height + PAD_PX)
    if (!at?.syllableId) return false
    // A low note can reach down into the words.
    if (closestElement && registry.hitsNoteOrRestBody(closestElement, x, y)) return false
    dbg(`✓ Lyric line / hyphens selected | after syllable ${at.syllableId}`)
    return deps.pick({ kind: 'lyricConnector', id: at.syllableId })
  },
  highlight: ctx => {
    const element = selectedOf(ctx.state, 'lyricConnector')
    const group = element && ctx.svg.querySelector(`[id="lyric-connector-${element.id}"]`)
    group?.querySelectorAll<SVGElement>('rect').forEach(el => {
      ctx.setAttr(el, 'fill', ELEMENT_SELECTION_FILL)
      ctx.setStyleProp(el, 'fill', ELEMENT_SELECTION_FILL)
      ctx.addClass(el, 'selected-lyric')
    })
  },
  keys: LYRIC_CONNECTOR_KEYS,
}
