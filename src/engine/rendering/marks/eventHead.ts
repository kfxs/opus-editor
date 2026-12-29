/**
 * ⭐ **THE HEAD A BEAT-ANCHORED MARK STANDS OVER** — for the marks addressed `(beat, voice)` on a staff
 * and drawn at their event: the user's symbols (`./glyphMarks/glyphMarkLayout`) and technique text
 * (`./technique/techniqueLayout`). One answer for both, so the two cannot disagree about which note a
 * mark at the same address belongs to.
 */
import type { EngravedNote } from '../engraved/EngravedNote'
import type { EngravedStave } from '../engraved/EngravedStave'
import type { ChordRest, Fraction } from '@/types/music'
import { fracCompare } from '@/utils/fraction'
import { barFrame } from '../staff/staveFrame'
import { noteRuler } from '../engraved/noteRuler'

/** What the lookup needs of a mark: its address, and which side of the staff it stands. */
interface EventAddress {
  beat: Fraction
  voice?: 0 | 1 | 2 | 3
  placement?: 'above' | 'below'
}

/**
 * The index of the slot a mark belongs to: the one at its beat in its voice; else any at its beat
 * (the voice emptied under it); else the first after it (a re-bar clamped its beat between onsets).
 * -1 when the bar has nothing at or after the beat.
 */
export function eventSlotIndex(mark: EventAddress, slots: readonly ChordRest[]): number {
  const voice = mark.voice ?? 0
  const at = (s: ChordRest): boolean => fracCompare(s.beat, mark.beat) === 0
  const exact = slots.findIndex(s => at(s) && (s.voice ?? 0) === voice)
  if (exact !== -1) return exact
  const any = slots.findIndex(at)
  if (any !== -1) return any
  return slots.findIndex(s => fracCompare(s.beat, mark.beat) > 0)
}

/**
 * The point of the head a mark stands over, in the stave's own coordinates: `x` its CENTRE, `left` its LEFT
 * edge (where LilyPond's text script starts), `y` the head
 * NEAREST the mark (a chord's top head for a mark above, its bottom one below) — or null when the note
 * gives none, and the mark then draws no guide (⛔ a guide is never a guess). With no event under the
 * mark, `x` is the bar's opening.
 */
export function eventHeadPoint(
  mark: EventAddress, slots: readonly ChordRest[], notes: readonly EngravedNote[], stave: EngravedStave,
): { x: number; left: number; y: number | null } {
  const i = eventSlotIndex(mark, slots)
  if (i !== -1 && notes[i]) {
    try {
      const ruler = noteRuler(notes[i])
      const ys = ruler.headYs
      const y = ys.length ? (mark.placement === 'below' ? Math.max(...ys) : Math.min(...ys)) : null
      return { x: ruler.originX + ruler.glyphWidth / 2, left: ruler.originX, y }
    } catch {
      // not formatted — fall through to the bar's opening
    }
  }
  const start = barFrame(stave).noteStartX
  return { x: start, left: start, y: null }
}
