import { bus } from '@/bus'
import type { LyricOffsetOverride } from '@/types/music'
import { buildMarkOffsetRow } from '../rows'
import { live, overrideOf, type PanelRows } from './panel'

/** A selected SYLLABLE's hand offset, across and down (his ask, 2026-12-30): the override the arrows and the drag write. */
export const lyricSyllableRows: PanelRows<'lyricSyllable'> = (element) => {
  const id = live(element.data)?.id
  if (!id) return []
  const entry = overrideOf<LyricOffsetOverride>(element, 'lyricOffset')
  return [buildMarkOffsetRow({ x: entry?.x ?? 0, y: entry?.y ?? 0 }, (x, y) => bus.lyricOffset.set({ id, x, y }))]
}
