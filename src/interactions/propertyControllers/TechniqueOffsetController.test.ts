import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { TechniqueOffsetController } from './TechniqueOffsetController'
import { bus } from '@/bus'
import type { MusicEngine } from '../../engine/MusicEngine'

/** {@link TechniqueOffsetController} — a technique's Properties offset becomes `engine.technique.setOffset` (T4c-3). */
describe('TechniqueOffsetController', () => {
  let controller: TechniqueOffsetController
  let render: ReturnType<typeof vi.fn<() => void>>
  const technique = { setOffset: vi.fn(() => true) }

  beforeEach(() => {
    vi.clearAllMocks()
    render = vi.fn<() => void>()
    controller = new TechniqueOffsetController(() => ({ technique }) as unknown as MusicEngine, render)
  })
  afterEach(() => { controller.destroy() })

  it('an absolute offset through setOffset, and a repaint; a refused one repaints nothing', () => {
    bus.techniqueOffset.set({ id: 't1', x: 1, y: -0.5 })
    expect(technique.setOffset).toHaveBeenCalledWith('t1', 1, -0.5)
    expect(render).toHaveBeenCalledTimes(1)
    technique.setOffset.mockReturnValueOnce(false)
    bus.techniqueOffset.set({ id: 't1', x: 99, y: 0 })
    expect(render).toHaveBeenCalledTimes(1)
  })
})
