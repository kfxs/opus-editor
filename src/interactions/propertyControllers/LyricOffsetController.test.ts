import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { LyricOffsetController } from './LyricOffsetController'
import { bus } from '@/bus'
import type { MusicEngine } from '../../engine/MusicEngine'

/** {@link LyricOffsetController} — a syllable's Properties offset becomes `engine.lyric.setOffset` (lyrics plan L6). */
describe('LyricOffsetController', () => {
  let controller: LyricOffsetController
  let render: ReturnType<typeof vi.fn<() => void>>
  const lyric = { setOffset: vi.fn(() => true) }

  beforeEach(() => {
    vi.clearAllMocks()
    render = vi.fn<() => void>()
    controller = new LyricOffsetController(() => ({ lyric }) as unknown as MusicEngine, render)
  })
  afterEach(() => { controller.destroy() })

  it('an absolute offset through setOffset, and a repaint; a refused one repaints nothing', () => {
    bus.lyricOffset.set({ id: 't1', x: 1, y: -0.5 })
    expect(lyric.setOffset).toHaveBeenCalledWith('t1', 1, -0.5)
    expect(render).toHaveBeenCalledTimes(1)
    lyric.setOffset.mockReturnValueOnce(false)
    bus.lyricOffset.set({ id: 't1', x: 99, y: 0 })
    expect(render).toHaveBeenCalledTimes(1)
  })
})
