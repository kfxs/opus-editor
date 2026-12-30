import { describe, it, expect } from 'vitest'
import { lineBreakCommands } from './lineBreakCommands'
import { fakeCommandContext } from './fakeCommandContext'
import { lineBreakAfter } from '../models/lineBreakOps'

describe('lineBreakCommands', () => {
  it('toggles: one undo entry to break, one to join', () => {
    const ctx = fakeCommandContext()
    const commands = lineBreakCommands(ctx)
    expect(commands.toggleAfter(1)).toBe(true)
    expect(lineBreakAfter(ctx.score.getScore(), 1)).toBeDefined()
    expect(commands.toggleAfter(1)).toBe(true)
    expect(lineBreakAfter(ctx.score.getScore(), 1)).toBeUndefined()
    expect(ctx.log).toEqual(['mutate:Add line break', 'mutate:Remove line break'])
  })

  it('records nothing for a bar that is not there', () => {
    const ctx = fakeCommandContext()
    expect(lineBreakCommands(ctx).toggleAfter(99)).toBe(false)
    expect(ctx.undoEntries()).toBe(0)
  })
})
