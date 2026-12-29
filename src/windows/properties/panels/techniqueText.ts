import { bus } from '@/bus'
import type { TechniqueOffsetOverride } from '@/types/music'
import { buildMarkOffsetRow } from '../rows'
import { live, overrideOf, type PanelRows } from './panel'

/**
 * ⭐ A selected TECHNIQUE gets its hand offset as two numbers (docs/plans/technique-text-plan.md T4c-3) — the symbol's
 * row, read from the same override the arrows, the drag and the creation's free row (manual mode) write, so they always
 * agree. Publishes to `bus.techniqueOffset`.
 */
export const techniqueTextRows: PanelRows<'techniqueText'> = (element) => {
  const id = live(element.data)?.id
  if (!id) return []
  const entry = overrideOf<TechniqueOffsetOverride>(element, 'techniqueOffset')
  return [buildMarkOffsetRow({ x: entry?.x ?? 0, y: entry?.y ?? 0 }, (x, y) => bus.techniqueOffset.set({ id, x, y }))]
}
