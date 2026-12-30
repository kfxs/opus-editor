/**
 * ⭐ **THE SUNG WORDS, DRAWN IN THEIR BAR** (docs/plans/lyrics-plan.md §3). Called once per bar and staff, after
 * the notes: a syllable at its head's LEFT edge, on the bottom staff line.
 *
 * ⚠️ Neither is where it ends up. The row is a fact about the SYSTEM, and whether a syllable is centred depends on
 * the notes AFTER it, maybe in the next bar — so `./lyricRowPass` moves it, over drawn and reused bars alike. What
 * only this bar's fonts and heads can say, how far to the right the CENTRED place is, it leaves on the group.
 */
import type { Chord, ChordRest } from '@/types/music'
import { staffLineY } from '@/engine/engrave/staff/staffFrame'
import { sungCore } from '@/engine/engrave/marks/lyricText'
import { isSyllable } from '@/engine/models/lyricOps'
import type { EngravedNote } from '../../engraved/EngravedNote'
import type { EngravedStave } from '../../engraved/EngravedStave'
import { noteRuler } from '../../engraved/noteRuler'
import { drawTextRun, measureTextRun } from '../../painter/glyphPainter'
import { keepSpaces } from '../../painter/keepSpaces'
import type { RenderPass } from '../../RenderPass'
import { staveFrame } from '../../staff/staveFrame'
import { lyricFont } from './lyricStyle'

/** The staff line the words are drawn on before their row is known, on `InkBox`'s axis. */
export const LYRIC_ORIGIN_LINE = 4

/** On a syllable's group: the move right, in px, that centres its letters on the head. */
export const CENTRE_ATTR = 'data-lyric-centre'

/** From a head's left edge to where a syllable's text begins when its letters are centred on that head, px. */
export function centreShift(glyphWidth: number, text: string): number {
  const { before, core } = sungCore(text)
  const width = (part: string): number => measureTextRun('lyricLayout.text', keepSpaces(part), lyricFont()).width
  return glyphWidth / 2 - width(before) - width(core) / 2
}

/** Draw every syllable of this lane, each in a group carrying its id. The one being typed in is left out. */
export function drawLyrics(
  pass: RenderPass, stave: EngravedStave, slots: readonly ChordRest[], notes: readonly EngravedNote[],
): void {
  const ctx = pass.context
  slots.forEach((slot, i) => {
    if (!slot.lyrics || !notes[i]) return
    const ruler = noteRuler(notes[i])
    const y = staffLineY(staveFrame(stave), LYRIC_ORIGIN_LINE)
    for (const lyric of (slot as Chord).lyrics!) {
      if (!isSyllable(lyric) || lyric.id === pass.suppressedTextId) continue
      const font = lyricFont()
      const centre = centreShift(ruler.glyphWidth, lyric.text)
      const group = ctx.openGroup('lyric', lyric.id) as SVGGElement | undefined
      try {
        group?.setAttribute?.(CENTRE_ATTR, String(centre))
        drawTextRun(ctx, 'lyricLayout.text', keepSpaces(lyric.text), ruler.originX, y, font)
      } finally {
        ctx.closeGroup() // never leave the group open — everything after would nest inside it
      }
    }
  })
}
