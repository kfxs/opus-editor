/**
 * ⭐ **HOW WIDE A SYLLABLE IS** — the one ruler of its spacing (`layout/lyricRoom`, which may not measure text itself), its
 * drawing and its hyphens, so the room asked for is the room the word takes. ⚠️ All 0 in jsdom, but for a sinalefa's gap.
 */
import { elidedParts, LYRIC_ELISION, sungCore } from '@/engine/engrave/marks/lyricText'
import type { WordShape } from '@/engine/layout/lyricRoom'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { measureTextRun } from '../../painter/glyphPainter'
import { keepSpaces } from '../../painter/keepSpaces'
import { lyricFont } from './lyricStyle'

/** One piece with no sinalefa in it, px. */
export function plainWidth(text: string): number {
  return text ? measureTextRun('lyricLayout.text', keepSpaces(text), lyricFont()).width : 0
}

/** Any part of a syllable, px. */
function widthOf(text: string): number {
  const parts = elidedParts(text)
  return parts.reduce((sum, part) => sum + plainWidth(part), 0) + (parts.length - 1) * LYRIC_ELISION.gap * STAFF_SPACE_PX
}

export function measureWord(text: string): WordShape {
  const { before, core } = sungCore(text)
  return {
    before: widthOf(before) / STAFF_SPACE_PX, core: widthOf(core) / STAFF_SPACE_PX, width: widthOf(text) / STAFF_SPACE_PX,
  }
}

/** From a head's left edge to where a syllable's text begins when its letters are centred on that head, px. */
export function centreShift(glyphWidth: number, text: string): number {
  const { before, core } = sungCore(text)
  return glyphWidth / 2 - widthOf(before) - widthOf(core) / 2
}
