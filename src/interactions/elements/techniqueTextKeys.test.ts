/** Subject: `./techniqueTextKeys` — ←/→ walk through the music, ↑/↓ a plain offset, Ctrl+Shift+←/→ re-anchor (T4b). */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { KeysCtx } from './keys'
import { TECHNIQUE_TEXT_KEYS } from './techniqueTextKeys'
import { ELEMENT_SPECS } from './chain'

const walk = vi.fn(() => true)
vi.mock('../walks/techniqueWalk', () => ({ walkTechnique: (...a: unknown[]) => walk(...(a as [])) }))

describe('TECHNIQUE_TEXT_KEYS', () => {
  const engine = { technique: { nudge: vi.fn(() => true), reset: vi.fn(() => true), moveBySlot: vi.fn(() => true) } }
  let ctx: KeysCtx
  const mark = { kind: 'techniqueText', id: 'T1' } as const

  beforeEach(() => {
    vi.clearAllMocks()
    ctx = { engine: engine as unknown as MusicEngine, state: {} as KeysCtx['state'], render: vi.fn(), afterMarkPress: vi.fn() }
  })

  it('is the technique row of ELEMENT_SPECS, and re-anchors — it moves through the music like the expression', () => {
    expect(ELEMENT_SPECS.techniqueText.keys).toBe(TECHNIQUE_TEXT_KEYS)
    expect(TECHNIQUE_TEXT_KEYS.reanchor).toBeDefined()
  })

  it('⭐ ←/→ go through the WALK; ↑/↓ are a plain offset', () => {
    expect(TECHNIQUE_TEXT_KEYS.nudge!(ctx, mark, -0.25, 0)).toBe(true)
    expect(walk).toHaveBeenCalledWith(engine, 'T1', -0.25)
    expect(engine.technique.nudge).not.toHaveBeenCalled()
    expect(TECHNIQUE_TEXT_KEYS.nudge!(ctx, mark, 0, -0.25)).toBe(true)
    expect(engine.technique.nudge).toHaveBeenCalledWith('T1', 0, -0.25)
    expect(ctx.render).toHaveBeenCalledTimes(2)
  })

  it('Ctrl+Shift+←/→ moves it to the previous / next event; declines at the end of its lane', () => {
    expect(TECHNIQUE_TEXT_KEYS.reanchor!(ctx, mark, 1)).toBe(true)
    expect(engine.technique.moveBySlot).toHaveBeenCalledWith('T1', 1)
    engine.technique.moveBySlot.mockReturnValueOnce(false)
    expect(TECHNIQUE_TEXT_KEYS.reanchor!(ctx, mark, -1)).toBe(false)
  })

  it('a refused nudge (off the page) renders nothing; a reset that declines falls through', () => {
    engine.technique.nudge.mockReturnValueOnce(false)
    expect(TECHNIQUE_TEXT_KEYS.nudge!(ctx, mark, 0, 1)).toBe(false)
    engine.technique.reset.mockReturnValueOnce(false)
    expect(TECHNIQUE_TEXT_KEYS.reset!(ctx, mark)).toBe(false)
    expect(ctx.render).not.toHaveBeenCalled()
  })
})
