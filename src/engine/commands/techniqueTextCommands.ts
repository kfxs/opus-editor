/**
 * ⭐ **TECHNIQUE TEXT — commands** (docs/plans/technique-text-plan.md T1): the editor's half of an edit to a
 * technique — the ops call and the undo entry. Reached as `engine.technique.<command>(…)`. What a technique
 * IS is `engine/models/techniqueTextOps`.
 *
 * ⛔ No `mutate` on a refusal: an edit that changed nothing leaves no undo entry.
 */
import { addTechniqueTextToEvent, removeTechniqueText } from '../models/techniqueTextOps'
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

    /** Delete a technique (and any override keyed by it). ONE undo entry. @returns false when there was none. */
    remove(id: string): boolean {
      const removed = removeTechniqueText(score(), id)
      if (removed) ctx.mutate('Delete technique')
      return removed
    },
  }
}
