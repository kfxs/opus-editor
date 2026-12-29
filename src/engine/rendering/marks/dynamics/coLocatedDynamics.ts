/**
 * ⭐ **SEVERAL EXPRESSIONS ON ONE NOTE — the house-style row** (his call, 2026-12-29: *"for the moment the editor
 * should be in manual mode"*). Two layouts, one switch:
 *
 * - **`'manual'`** (the default): every mark is drawn where ITS NOTE puts it — exactly as it would alone — plus its
 *   offset. Nothing at render time moves a mark. A collision is answered ONCE, when the mark is made: it is given the
 *   first free row as its OFFSET (`models/coLocatedOffset`, called by `commands/dynamicCommands`), so the Properties
 *   window tells the truth, and a hand may drag one right over another.
 * - **`'row'`**: the older layout — the marks laid left-to-right on one line (`DynamicsLayout.layoutCoLocatedDynamics`).
 *   Kept, not deleted: it is the seed of a future AUTOMATIC mode.
 *
 * ⚠️ The gap is one house style's default (the technique stack's 0.4, `techniqueStyle.TECHNIQUE_STACK_GAP`) — no
 * book states one; docs/research/dynamics-stacking-books-research.md is where that question lives.
 */
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { dynamicGlyphInkAbove, dynamicGlyphInkBelow } from './dynamicStyle'

export const CO_LOCATED_DYNAMICS: { layout: 'manual' | 'row'; gapSpaces: number } = {
  layout: 'manual',
  gapSpaces: 0.4,
}

/**
 * How tall one ROW of the dynamics line is, in staff spaces — the line's own ink (a level glyph's reach, the same
 * for a word, `dynamicsLinePass.markInk`) plus the gap. What a new mark is offset by to clear one already there.
 */
export function dynamicRowSpaces(): number {
  return (dynamicGlyphInkAbove() + dynamicGlyphInkBelow()) / STAFF_SPACE_PX + CO_LOCATED_DYNAMICS.gapSpaces
}
