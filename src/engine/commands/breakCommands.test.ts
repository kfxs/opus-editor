import { describe, it, expect } from 'vitest'
import { breakCommands } from './breakCommands'
import { fakeCommandContext } from './fakeCommandContext'
import { lineBreakAfter } from '../models/lineBreakOps'

describe('breakCommands', () => {
  it('toggles: one undo entry to break, one to join', () => {
    const ctx = fakeCommandContext()
    const commands = breakCommands(ctx)
    expect(commands.toggleLineAfter(1)).toBe(true)
    expect(lineBreakAfter(ctx.score.getScore(), 1)).toBeDefined()
    expect(commands.toggleLineAfter(1)).toBe(true)
    expect(lineBreakAfter(ctx.score.getScore(), 1)).toBeUndefined()
    expect(ctx.log).toEqual(['mutate:Add line break', 'mutate:Remove line break'])
  })

  it('records nothing for a bar that is not there', () => {
    const ctx = fakeCommandContext()
    expect(breakCommands(ctx).toggleLineAfter(99)).toBe(false)
    expect(ctx.undoEntries()).toBe(0)
  })

  it('removes one break by its id, once', () => {
    const ctx = fakeCommandContext()
    const commands = breakCommands(ctx)
    commands.toggleLineAfter(1)
    const { id } = lineBreakAfter(ctx.score.getScore(), 1)!
    expect(commands.remove(id)).toBe(true)
    expect(ctx.score.getScore().layout).toBeUndefined()
    expect(commands.remove(id)).toBe(false)
    expect(ctx.undoEntries()).toBe(2)
  })
})
