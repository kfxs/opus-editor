/**
 * ⭐ **HOW THE SUNG WORDS LOOK** — the face and size from the `lyric` text role, and how far its letters reach.
 * Where the row stands is `layout/lyricRow`.
 */
import type { MarkInk } from '@/engine/layout/inkBand'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { textRoleFamily, textRoleSizePt, textRoleSlant, textRoleWeight } from '@/engine/engrave/textRoles'
import { drawnFontPx } from '../../painter/drawnFontSize'
import type { TextRunFont } from '../../painter/glyphPainter'

export function lyricFont(): TextRunFont {
  return {
    family: textRoleFamily('lyric'),
    sizePt: textRoleSizePt('lyric'),
    weight: textRoleWeight('lyric'),
    style: textRoleSlant('lyric'),
  }
}

/** The em on the page, px at a full-size staff. */
export const lyricFontPx = (): number => drawnFontPx(textRoleSizePt('lyric'))

/** ⚠️ An ascender and a descender as fractions of the em — `techniqueStyle`'s two, for its reason: a letter
 *  measures 0×0 in jsdom. The SAME for every word, so the row is level whatever is sung. */
export function lyricInk(): MarkInk {
  return { above: (lyricFontPx() * 0.72) / STAFF_SPACE_PX, below: (lyricFontPx() * 0.22) / STAFF_SPACE_PX }
}

/** How tall a small letter is, staff spaces — 1.0 at the default size, Gould's (p. 438). As fractions of the em, like
 *  {@link lyricInk}. */
export const lyricXHeightSpaces = (): number => (lyricFontPx() * 0.47) / STAFF_SPACE_PX
