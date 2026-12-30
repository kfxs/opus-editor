/**
 * ⭐ **HOW WIDE A SYLLABLE IS**, for the spacing (`layout/lyricRoom`, which may not measure text itself) — the
 * drawing's own ruler and font, so the room asked for is the room the word takes. ⚠️ All 0 in jsdom.
 */
import { sungCore } from '@/engine/engrave/marks/lyricText'
import type { WordShape } from '@/engine/layout/lyricRoom'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { measureTextRun } from '../../painter/glyphPainter'
import { keepSpaces } from '../../painter/keepSpaces'
import { lyricFont } from './lyricStyle'

export function measureWord(text: string): WordShape {
  const font = lyricFont()
  const spaces = (part: string): number =>
    part ? measureTextRun('lyricLayout.text', keepSpaces(part), font).width / STAFF_SPACE_PX : 0
  const { before, core } = sungCore(text)
  return { before: spaces(before), core: spaces(core), width: spaces(text) }
}
