/**
 * ⭐ **The BAR NUMBERS' command** — the editor's half of showing them: the ops call and the undo entry. Reached as
 * `engine.measureNumbers.<command>(…)`. What a printed number IS is `engine/models/measureNumberOps`.
 */
import { measureNumbersShown, setMeasureNumbersShown } from '../models/measureNumberOps'
import type { CommandContext } from './commandContext'

export type MeasureNumberCommands = ReturnType<typeof measureNumberCommands>

export function measureNumberCommands(ctx: CommandContext) {
  return {
    /** Show the bar numbers, or hide them if they show. ONE undo entry. */
    toggle(): void {
      const score = ctx.model().getScore()
      const on = !measureNumbersShown(score)
      setMeasureNumbersShown(score, on)
      ctx.mutate(on ? 'Show bar numbers' : 'Hide bar numbers')
    },
  }
}
