/**
 * ⭐ **HOW TECHNIQUE TEXT SITS — the rows** (docs/plans/technique-text-plan.md T1). Each number is one
 * house style's DEFAULT, sourced and changeable; ⛔ none is a finding about what a technique must be.
 */
import type { Clearance, MarkInk } from '@/engine/layout/inkBand'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { musicOnlyStack } from '@/engine/fonts/musicFont'
import { textRoleFamily, textRoleSizePt, textRoleSlant, textRoleWeight } from '@/engine/engrave/textRoles'
import { drawnFontPx } from '../../painter/drawnFontSize'
import type { TextRunFont } from '../../painter/glyphPainter'

/**
 * The face the words are set in — the `technique` row (roman, Gould p. 492), with the music faces BEHIND
 * it for a symbol inside the words (the tempo mark's arrangement, `tempoStyle.tempoTextFont`: led by the
 * music font, a space would be a music font's next-to-nothing space).
 */
export function techniqueTextFont(): TextRunFont {
  return {
    family: `${textRoleFamily('technique')}, ${musicOnlyStack()}`,
    sizePt: textRoleSizePt('technique'),
    weight: textRoleWeight('technique'),
    style: textRoleSlant('technique'),
  }
}

/**
 * ⚠️ **First cut BY EYE**, as `tempoStyle`'s 0.75/0.22 and `dynamicStyle`'s 0.68/0.18 were — a glyph
 * measures 0×0 in jsdom. **Above** is an ascender (`l`, `d` of `sul tasto`, `col legno`); **below** a
 * descender — the `p` of `pizz.` is the commonest word there is and reaches under its baseline.
 */
export function techniqueInkAbove(): number {
  return drawnFontPx(textRoleSizePt('technique')) * 0.72
}
export function techniqueInkBelow(): number {
  return drawnFontPx(textRoleSizePt('technique')) * 0.22
}

/** How far a technique's ink reaches either side of its baseline, in staff spaces. */
export function techniqueInk(): MarkInk {
  return { above: techniqueInkAbove() / STAFF_SPACE_PX, below: techniqueInkBelow() / STAFF_SPACE_PX }
}

/**
 * Where the stack's first mark stands. **padding 0.5** = MuseScore's staff text `minDistance`
 * (`styledef.cpp`, docs/research/technique-text-engines-research.md); **minFromStaff 0.5** = LilyPond's
 * `TextScript` `staff-padding` — the grob `^"pizz."` is. ⚠️ No book states a distance; Gould's p. 492 plate
 * measures a baseline ≈ 1.35 sp above the top line (docs/research/technique-text-books-research.md), which
 * this pair lands near for a word with a descender.
 */
export const TECHNIQUE_LINE: Clearance = {
  padding: 0.5,
  minFromStaff: 0.5,
}

/** Between two techniques at one beat, ink to ink — the symbols' 0.4 (`glyphMarkStyle`), for one rule of
 *  stacking above a note. Gould stacks combined instructions (p. 493) and gives no gap. */
export const TECHNIQUE_STACK_GAP = 0.4
