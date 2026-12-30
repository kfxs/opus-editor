/** Subject: `./lyricSyllable` — a drag moves the ink by the hand; ONE undo entry, on the drop (lyrics plan L4). */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { DragHost } from './gesture'
import { beginSyllableDrag } from './lyricSyllable'

describe('beginSyllableDrag', () => {
  const lyric = { previewNudge: vi.fn(() => true), commitDrag: vi.fn(), offsetOf: vi.fn(() => ({ x: 0, y: 0 })) }
  const registry = { getById: vi.fn((): object | null => ({ measure: 1, staff: 0 })), getStaffGeometry: () => ({ lineSpacing: 10 }) }
  const engine = { lyric, getElementRegistry: () => registry } as unknown as MusicEngine
  let host: DragHost
  beforeEach(() => {
    vi.clearAllMocks()
    host = { getEngine: () => engine, render: { previewMarks: vi.fn(), renderScore: vi.fn() }, release: vi.fn(), setCursor: vi.fn() }
  })

  it('stays a click inside the dead zone, then nudges in staff spaces since the last ACCEPTED frame', () => {
    const g = beginSyllableDrag(host, 's', { x: 100, y: 50 })!
    expect(g.move(engine, 102, 51)).toBe(false)
    g.move(engine, 120, 40)
    expect(lyric.previewNudge).toHaveBeenLastCalledWith('s', 2, -1)
    lyric.previewNudge.mockReturnValueOnce(false)
    g.move(engine, 130, 40)
    g.move(engine, 140, 40)
    expect(lyric.previewNudge).toHaveBeenLastCalledWith('s', 2, 0)
    g.end()
    expect(lyric.commitDrag).toHaveBeenCalledTimes(1)
    expect(host.release).toHaveBeenCalled()
  })

  it('a press that never moved records nothing; one on nothing drawn declines', () => {
    beginSyllableDrag(host, 's', { x: 0, y: 0 })!.end()
    expect(lyric.commitDrag).not.toHaveBeenCalled()
    registry.getById.mockReturnValueOnce(null)
    expect(beginSyllableDrag(host, 's', { x: 0, y: 0 })).toBeNull()
  })
})
