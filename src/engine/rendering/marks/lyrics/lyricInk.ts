/**
 * ⭐ **ONE SYLLABLE'S INK**: its text, and a small tie under each sinalefa (`engrave/marks/lyricText` ELISION, Gould
 * p. 446). As wide as `./lyricRuler` says.
 */
import { elidedParts, LYRIC_ELISION } from '@/engine/engrave/marks/lyricText'
import { smuflGlyph } from '@/engine/fonts/smuflGlyphs'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { MUSIC_FONT_SIZE_PT } from '@/engine/engrave/inheritedFonts'
import type { DrawContext } from '@/engine/paint/DrawContext'
import { drawGlyph, drawTextRun } from '../../painter/glyphPainter'
import { keepSpaces } from '../../painter/keepSpaces'
import { plainWidth } from './lyricRuler'
import { lyricFont } from './lyricStyle'

export function drawSyllable(ctx: DrawContext, text: string, x: number, baseline: number): void {
  elidedParts(text).forEach((part, i) => {
    if (i > 0) {
      const tie = smuflGlyph(LYRIC_ELISION.glyph)
      const gap = LYRIC_ELISION.gap * STAFF_SPACE_PX
      if (tie) {
        const middle = ((tie.box.left + tie.box.right) / 2) * STAFF_SPACE_PX
        const top = baseline + (LYRIC_ELISION.drop + tie.box.up) * STAFF_SPACE_PX
        drawGlyph(ctx, 'lyricInk.elision', tie.char, x + gap / 2 - middle, top, MUSIC_FONT_SIZE_PT)
      }
      x += gap
    }
    if (part) drawTextRun(ctx, 'lyricLayout.text', keepSpaces(part), x, baseline, lyricFont())
    x += plainWidth(part)
  })
}
