/**
 * ⭐ **A LINE BREAK's commands** — the editor's half of making one: the ops call and the undo entry. Reached as
 * `engine.lineBreak.<command>(…)`. What a break IS is `engine/models/lineBreakOps`.
 */
import { lineBreakAfter, setLineBreakAfter } from '../models/lineBreakOps'
import type { CommandContext } from './commandContext'

export type LineBreakCommands = ReturnType<typeof lineBreakCommands>

export function lineBreakCommands(ctx: CommandContext) {
  return {
    /** End the line after this bar, or join it again if it is already ended there. ONE undo entry.
     *  @returns whether anything changed — false for a bar that is not there. */
    toggleAfter(measureNumber: number): boolean {
      const score = ctx.model().getScore()
      const on = lineBreakAfter(score, measureNumber) === undefined
      if (!setLineBreakAfter(score, measureNumber, on)) return false
      ctx.mutate(on ? 'Add line break' : 'Remove line break')
      return true
    },
  }
}
