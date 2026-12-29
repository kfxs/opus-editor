/** Subject: `./techniqueText` — dragging a technique walks it through the music; ONE undo entry on the drop (T4b). */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { DragHost } from './gesture'
import { beginTechniqueDrag } from './techniqueText'

const drag = vi.fn((): boolean | null => true)
vi.mock('../walks/techniqueWalk', () => ({ dragTechnique: (...a: unknown[]) => drag(...(a as [])) }))

describe('beginTechniqueDrag', () => {
  const technique = { commitDrag: vi.fn(), offsetOf: vi.fn(() => ({ x: 0, y: 0 })) }
  const registry = { getById: vi.fn(() => ({ measure: 1, staff: 0 })) }
  const engine = { technique, getElementRegistry: () => registry } as unknown as MusicEngine
  let host: DragHost

  beforeEach(() => {
    vi.clearAllMocks()
    host = { getEngine: () => engine, render: { previewMarks: vi.fn(), renderScore: vi.fn() }, release: vi.fn(), setCursor: vi.fn() }
  })

  it('stays a click inside the dead zone, then walks by the cursor delta since the last ACCEPTED frame', () => {
    const g = beginTechniqueDrag(host, 'T1', { x: 100, y: 50 })!
    expect(g.move(engine, 102, 51)).toBe(false) // still a click
    expect(drag).not.toHaveBeenCalled()
    g.move(engine, 120, 40)
    expect(drag).toHaveBeenLastCalledWith(engine, 'T1', 120, 20, -10)
    drag.mockReturnValueOnce(false) // refused (the page): the anchor point stays where it was
    g.move(engine, 130, 40)
    g.move(engine, 140, 40)
    expect(drag).toHaveBeenLastCalledWith(engine, 'T1', 140, 20, 0)
    expect(host.render.renderScore).toHaveBeenCalledTimes(2)
    g.end()
    expect(technique.commitDrag).toHaveBeenCalledTimes(1)
    expect(host.release).toHaveBeenCalled()
  })

  it('a press that never moved records nothing', () => {
    const g = beginTechniqueDrag(host, 'T1', { x: 100, y: 50 })!
    g.end()
    expect(technique.commitDrag).not.toHaveBeenCalled()
  })

  it('declines when the technique is not drawn', () => {
    registry.getById.mockReturnValueOnce(null as never)
    expect(beginTechniqueDrag(host, 'T1', { x: 0, y: 0 })).toBeNull()
  })
})
