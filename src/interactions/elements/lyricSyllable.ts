/**
 * One SYLLABLE of the sung words (docs/plans/lyrics-plan.md L4), by its own id: a click selects it, a double-click opens
 * its box, a press that travels drags its ink (`../drags/lyricSyllable`), the arrows nudge it (`./lyricSyllableKeys`).
 * Hyphens and held lines follow their words; they are picked as `./lyricConnector`.
 */
import { dbg } from '@/utils/debug'
import { ELEMENT_SELECTION_FILL } from '@/utils/selectionColors'
import { beginSyllableDrag } from '../drags/lyricSyllable'
import type { ClickableElementSpec } from './chain'
import { LYRIC_SYLLABLE_KEYS } from './lyricSyllableKeys'
import { paintTextMark } from './recolour'

/** How far outside its box a press still lands on it. */
const PAD_PX = 2

export const LYRIC_SYLLABLE_ELEMENT: ClickableElementSpec = {
  kind: 'lyricSyllable',
  hit({ event, registry, x, y, closestElement }, deps) {
    // Two words may stand closer than the slack: the one whose middle is nearest.
    const off = (b: { x: number; width: number }) => Math.abs(x - b.x - b.width / 2) - b.width / 2
    const at = registry.getByType('lyricSyllable').filter(({ bbox: b }) =>
      x >= b.x - PAD_PX && x <= b.x + b.width + PAD_PX && y >= b.y - PAD_PX && y <= b.y + b.height + PAD_PX)
      .sort((a, b) => off(a.bbox) - off(b.bbox))[0]
    if (!at?.id) return false
    // A low note can reach down into the words.
    if (closestElement && registry.hitsNoteOrRestBody(closestElement, x, y)) return false
    const id = at.id
    if (deps.isDoubleClick('lyric', id)) {
      // …so the browser's own focus handling does not take the focus back from the box.
      event.preventDefault()
      deps.openEditor('lyric', id)
      return true
    }
    dbg(`✓ Syllable selected | id:${id}`)
    return deps.pick({ kind: 'lyricSyllable', id }, () => deps.arm(door => beginSyllableDrag(door.host, id, { x, y }), event))
  },
  highlight: () => {}, // nothing a lone one gets beyond its `ink`
  // Every selected one: the click's, and each a `Ctrl`+click or a box took in.
  ink: (ctx, id) => {
    const group = ctx.svg.querySelector(`[id="${id}"]`)
    if (group) paintTextMark(ctx, group, ELEMENT_SELECTION_FILL, 'selected-lyric')
  },
  keys: LYRIC_SYLLABLE_KEYS,
}
