import { describe, it, expect, vi } from 'vitest'
import { makeEngine } from '@/testing/makeEngine'
import { measureNumbersShown } from '../models/measureNumberOps'
import { fakeCommandContext } from './fakeCommandContext'
import { measureNumberCommands } from './measureNumberCommands'

vi.mock('../rendering/ScoreRenderer', async () => (await import('@/testing/engineStubs')).scoreRendererStub())
vi.mock('../audio/PlaybackEngine', async () => (await import('@/testing/engineStubs')).playbackEngineStub())

describe('measureNumberCommands', () => {
  it('toggles, one undo entry each way', () => {
    const ctx = fakeCommandContext()
    const commands = measureNumberCommands(ctx)
    commands.toggle()
    expect(measureNumbersShown(ctx.score.getScore())).toBe(true)
    commands.toggle()
    expect(measureNumbersShown(ctx.score.getScore())).toBe(false)
    expect(ctx.log).toEqual(['mutate:Show bar numbers', 'mutate:Hide bar numbers'])
  })

  it('is undone and redone like any other edit of the score', () => {
    const engine = makeEngine()
    const shown = () => measureNumbersShown(engine.getScore())
    engine.measureNumbers.toggle()
    expect(shown()).toBe(true)
    engine.undo()
    expect(shown()).toBe(false)
    engine.redo()
    expect(shown()).toBe(true)
  })
})
