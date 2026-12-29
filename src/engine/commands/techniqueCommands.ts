/**
 * ⭐ **TECHNIQUE TEXT — commands** (docs/plans/technique-text-plan.md T1–T2): the editor's half of an edit to
 * a technique — the ops call and the undo entry. Reached as `engine.technique.<command>(…)`. What a technique
 * IS is `engine/models/techniqueTextOps`.
 *
 * ⛔ No `mutate` on a refusal: an edit that changed nothing leaves no undo entry.
 */
import {
  addTechniqueText, addTechniqueTextToEvent, flipTechniquePlacement, getTechniqueTextById, nudgeTechniqueOffset, removeTechniqueText,
  setTechniqueOffset, setTechniqueText, techniqueOffsetOf, techniqueTextMeasure,
} from '../models/techniqueTextOps'
import { freeRowOffset } from '../models/coLocatedOffset'
import { matchesStaff } from '../models/staffContent'
import { fracCompare } from '@/utils/fraction'
import { techniqueRowSpaces } from '../rendering/marks/technique/techniqueStyle'
import {
  moveTechniqueBySlot, nextTechniqueSlot, rebaseTechniqueOffset, setTechniqueAtSlotKeepingOffset,
  type TechniqueSlotTarget,
} from '../models/techniqueSlotOps'
import type { Score, TechniqueText } from '@/types/music'
import type { CommandContext } from './commandContext'

export type TechniqueCommands = ReturnType<typeof techniqueCommands>

/**
 * ⭐ MANUAL MODE (`models/coLocatedOffset`, his call 2026-12-29): a new technique that would land on one already at
 * its beat — same staff, same side — is given the first free ROW (outward) as its own offset, once, here. Nothing at
 * render time stacks, so the offset Properties shows is the whole truth. ⛔ Never re-run on an existing mark.
 */
function offsetClearOfPartners(score: Score, id: string): void {
  const measure = techniqueTextMeasure(score, id)
  const mark = getTechniqueTextById(score, id)
  if (!measure || !mark) return
  const side = mark.placement === 'below' ? 'below' : 'above'
  const taken = (measure.techniques ?? [])
    .filter(t => t.id !== id && fracCompare(t.beat, mark.beat) === 0
      && (t.placement === 'below' ? 'below' : 'above') === side && matchesStaff(t.staffId, mark.staffId, score))
    .map(t => techniqueOffsetOf(score, t.id)?.y ?? 0)
  const y = freeRowOffset(taken, side, techniqueRowSpaces())
  if (y !== 0) nudgeTechniqueOffset(score, id, 0, y)
}

export function techniqueCommands(ctx: CommandContext) {
  const score = () => ctx.model().getScore()
  return {
    /**
     * Add `text` to the event `noteId` belongs to (a chord head or a rest). ONE undo entry.
     * @returns the mark, or null when the words are blank or the id names no event.
     */
    add(noteId: string, text: string): TechniqueText | null {
      const mark = addTechniqueTextToEvent(score(), noteId, text)
      if (mark) {
        offsetClearOfPartners(score(), mark.id)
        ctx.mutate('Add technique')
      }
      return mark
    },

    /**
     * Add a technique at an ADDRESS (measure, beat, staff, voice) — what a PASTE of one technique does (T4c): it
     * takes the event it lands on, ⛔ not where it was copied. The new mark is cleared of a partner there (manual
     * mode). ONE undo entry; null when the measure does not exist or the words are blank.
     */
    addAt(measureNumber: number, mark: Omit<TechniqueText, 'id'>): TechniqueText | null {
      const created = addTechniqueText(score(), measureNumber, mark)
      if (created) {
        offsetClearOfPartners(score(), created.id)
        ctx.mutate('Paste technique')
      }
      return created
    },

    /**
     * ⭐ **A TYPED-IN TECHNIQUE IS ONE EDIT — placement and words together**, the tempo's and the dynamic's
     * rule (`tempoCommands.placeTempoMarkForTyping`): the placement is a PREVIEW (dirty, no entry), carrying
     * `placeholder` only so the mark renders a box the editor can stand on; {@link commitTyped} is the one
     * entry, and {@link discardTyped} takes an abandoned box away leaving no trace.
     */
    placeForTyping(noteId: string, placeholder: string): TechniqueText | null {
      const mark = addTechniqueTextToEvent(score(), noteId, placeholder)
      if (mark) {
        offsetClearOfPartners(score(), mark.id)
        ctx.markDirty()
      }
      return mark
    },

    /** The typed words land, and placement + words become ONE undo entry. Blank words are refused. */
    commitTyped(id: string, text: string): boolean {
      if (!setTechniqueText(score(), id, text)) return false
      // ⚠️ `mutate`, not `commitPreviewed` — the tempo's reason: the write must mark the model dirty.
      ctx.mutate('Add technique')
      return true
    },

    /** The box was closed empty or cancelled: the previewed mark goes, and no undo entry says it was there. */
    discardTyped(id: string): boolean {
      const removed = removeTechniqueText(score(), id)
      if (removed) ctx.markDirty()
      return removed
    },

    /** Edit an existing technique's words. ONE undo entry; ⛔ none for blank or unchanged words. */
    setText(id: string, text: string): boolean {
      if (getTechniqueTextById(score(), id)?.text === text) return false
      if (!setTechniqueText(score(), id, text)) return false
      ctx.mutate('Edit technique')
      return true
    },

    /** Delete a technique (and any override keyed by it). ONE undo entry. @returns false when there was none. */
    remove(id: string): boolean {
      const removed = removeTechniqueText(score(), id)
      if (removed) ctx.mutate('Delete technique')
      return removed
    },

    /** A technique's hand offset in staff spaces (`x` +right, `y` +down) — (0, 0) when it has none. */
    offsetOf(id: string): { x: number; y: number } {
      const o = techniqueOffsetOf(score(), id)
      return { x: o?.x ?? 0, y: o?.y ?? 0 }
    },

    /**
     * The arrows (T4b): move a technique's ink by (`dx`, `dy`) staff spaces, screen-signed. ONE undo entry.
     * ⛔ Refused — no write, no entry — when the move would take its drawn ink off the page (the symbol's rule).
     */
    nudge(id: string, dx: number, dy: number): boolean {
      if (!ctx.limits.nudgeStaysOnPage('techniqueText', id, dx, dy)) return false
      if (!nudgeTechniqueOffset(score(), id, dx, dy)) return false
      ctx.mutate('Move technique')
      return true
    },

    /** Set the offset to exactly (`x`, `y`) — the Properties boxes one day (T4c). ONE undo entry; the same limit. */
    setOffset(id: string, x: number, y: number): boolean {
      const now = techniqueOffsetOf(score(), id)
      const dx = x - (now?.x ?? 0)
      const dy = y - (now?.y ?? 0)
      if (dx === 0 && dy === 0) return false
      if (!ctx.limits.nudgeStaysOnPage('techniqueText', id, dx, dy)) return false
      if (!setTechniqueOffset(score(), id, x, y)) return false
      ctx.mutate('Move technique')
      return true
    },

    /** `Ctrl+Backspace`: back to where the ladder put it. DECLINES (false, no entry) when it was never moved. */
    reset(id: string): boolean {
      if (!techniqueOffsetOf(score(), id)) return false
      setTechniqueOffset(score(), id, 0, 0)
      ctx.mutate('Reset technique position')
      return true
    },

    /** One drag frame: the offset set to (`x`, `y`) with NO undo entry — the drop's {@link commitDrag} records it. */
    previewOffset(id: string, x: number, y: number): boolean {
      if (!setTechniqueOffset(score(), id, x, y)) return false
      ctx.markDirty()
      return true
    },

    /** The drop of a drag the screen already shows: ONE undo entry. */
    commitDrag(): void {
      ctx.commitPreviewed('Move technique')
    },

    /** Move a technique to the other side of the staff (the `x` key). ONE undo entry. @returns false when there was none. */
    flip(id: string): boolean {
      const flipped = flipTechniquePlacement(score(), id)
      if (flipped) ctx.mutate('Flip technique')
      return flipped
    },

    // ── Moving through the MUSIC — the expression's re-anchoring (his call, 2026-12-29; `models/techniqueSlotOps`) ──

    /** The stop one step away in its lane — the ONE candidate rule the walk and `Ctrl+Shift+←/→` share. */
    nextSlot(id: string, direction: 1 | -1): TechniqueSlotTarget | null {
      return nextTechniqueSlot(score(), id, direction)
    },

    /** `Ctrl+Shift+←/→`: onto the previous / next event, the sideways nudge cleared. ONE entry; false at the lane's end. */
    moveBySlot(id: string, direction: 1 | -1): boolean {
      if (!moveTechniqueBySlot(score(), id, direction)) return false
      ctx.mutate('Move technique')
      return true
    },

    /** A KEY press's crossing (inside the press's one batch): onto `target`, keeping the offset. */
    stepKeepingOffset(id: string, target: TechniqueSlotTarget): boolean {
      if (!setTechniqueAtSlotKeepingOffset(score(), id, target)) return false
      ctx.mutate('Move technique')
      return true
    },

    /** A KEY press's re-base — bookkeeping, ⛔ never judged by the page limit (`markWalk`'s rule). */
    rebaseOffset(id: string, dx: number, dy = 0): boolean {
      if (!rebaseTechniqueOffset(score(), id, dx, dy)) return false
      ctx.mutate('Move technique')
      return true
    },

    /** A DRAG frame's crossing: the same write, no entry (the drop commits once). */
    previewStepKeepingOffset(id: string, target: TechniqueSlotTarget): boolean {
      if (!setTechniqueAtSlotKeepingOffset(score(), id, target)) return false
      ctx.markDirty()
      return true
    },

    /** A DRAG frame's ink: add (`dx`, `dy`) to the offset, judged by the page limit; no entry. */
    previewNudge(id: string, dx: number, dy: number): boolean {
      if (!ctx.limits.nudgeStaysOnPage('techniqueText', id, dx, dy)) return false
      if (!nudgeTechniqueOffset(score(), id, dx, dy)) return false
      ctx.markDirty()
      return true
    },

    /** A DRAG frame's re-base: bookkeeping, no limit, no entry. */
    previewRebase(id: string, dx: number, dy = 0): boolean {
      if (!rebaseTechniqueOffset(score(), id, dx, dy)) return false
      ctx.markDirty()
      return true
    },
  }
}
