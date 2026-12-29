/**
 * ⭐ **TECHNIQUE TEXT — commands** (docs/plans/technique-text-plan.md T1–T2): the editor's half of an edit to
 * a technique — the ops call and the undo entry. Reached as `engine.technique.<command>(…)`. What a technique
 * IS is `engine/models/techniqueTextOps`.
 *
 * ⛔ No `mutate` on a refusal: an edit that changed nothing leaves no undo entry.
 */
import { addTechniqueTextToEvent, getTechniqueTextById, removeTechniqueText, setTechniqueText } from '../models/techniqueTextOps'
import type { TechniqueText } from '@/types/music'
import type { CommandContext } from './commandContext'

export type TechniqueTextCommands = ReturnType<typeof techniqueTextCommands>

export function techniqueTextCommands(ctx: CommandContext) {
  const score = () => ctx.model().getScore()
  return {
    /**
     * Add `text` to the event `noteId` belongs to (a chord head or a rest). ONE undo entry.
     * @returns the mark, or null when the words are blank or the id names no event.
     */
    add(noteId: string, text: string): TechniqueText | null {
      const mark = addTechniqueTextToEvent(score(), noteId, text)
      if (mark) ctx.mutate('Add technique')
      return mark
    },

    /**
     * ⭐ **A TYPED-IN TECHNIQUE IS ONE EDIT — placement and words together**, the tempo's and the dynamic's
     * rule (`tempoCommands.placeTempoMarkForTyping`): the placement is a PREVIEW (dirty, no entry), carrying
     * `placeholder` only so the mark renders a box the editor can stand on; {@link commitTyped} is the one
     * entry, and {@link discardTyped} takes an abandoned box away leaving no trace.
     */
    placeForTyping(noteId: string, placeholder: string): TechniqueText | null {
      const mark = addTechniqueTextToEvent(score(), noteId, placeholder)
      if (mark) ctx.markDirty()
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
  }
}
