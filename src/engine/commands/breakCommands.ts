/**
 * ⭐ **The BREAKS' commands** — the editor's half of ending a line by hand: the ops call and the undo entry. Reached
 * as `engine.breaks.<command>(…)`, the name of `Score.layout.breaks`. What a break IS is `engine/models/lineBreakOps`.
 */
import { lineBreakAfter, removeLineBreak, setLineBreakAfter } from '../models/lineBreakOps'
import type { CommandContext } from './commandContext'

export type BreakCommands = ReturnType<typeof breakCommands>

export function breakCommands(ctx: CommandContext) {
  return {
    /** End the line after this bar, or join it again if it is already ended there. ONE undo entry.
     *  @returns whether anything changed — false for a bar that is not there. */
    toggleLineAfter(measureNumber: number): boolean {
      const score = ctx.model().getScore()
      const on = lineBreakAfter(score, measureNumber) === undefined
      if (!setLineBreakAfter(score, measureNumber, on)) return false
      ctx.mutate(on ? 'Add line break' : 'Remove line break')
      return true
    },

    /** Take away ONE break, by its own id — Delete on its icon. ONE undo entry.
     *  @returns whether it was there. */
    remove(id: string): boolean {
      if (!removeLineBreak(ctx.model().getScore(), id)) return false
      ctx.mutate('Remove line break')
      return true
    },
  }
}
