// @vitest-environment jsdom
/** Subject: `./lyricSyllable` — which syllable a press lands on, and what a double-click does (lyrics plan L4). */
import { describe, it, expect, vi } from 'vitest'
import { LYRIC_SYLLABLE_ELEMENT } from './lyricSyllable'
import { ElementRegistry } from '@/engine/ElementRegistry'
import type { ElementChainDeps, MouseDownCtx } from './chain'

describe('LYRIC_SYLLABLE_ELEMENT.hit', () => {
  const press = (x: number, y: number, double = false) => {
    const registry = new ElementRegistry()
    const word = (id: string, left: number, width: number) =>
      registry.add({ type: 'lyricSyllable', id, measure: 1, staff: 0, bbox: { x: left, y: 80, width, height: 12 } })
    word('glo', 100, 40)
    word('ri', 142, 10) // 2 px on: both pads cover the gap
    const deps = {
      pick: vi.fn((_el: unknown, arm?: () => void) => { arm?.(); return true as const }),
      arm: vi.fn(), isDoubleClick: vi.fn(() => double), openEditor: vi.fn(),
    }
    const event = new MouseEvent('mousedown', { cancelable: true })
    const hit = LYRIC_SYLLABLE_ELEMENT.hit(
      { registry, x, y, closestElement: null, event } as unknown as MouseDownCtx, deps as unknown as ElementChainDeps)
    return { hit, deps, event }
  }
  const picked = (x: number, y = 86) => press(x, y).deps.pick.mock.calls[0]?.[0]

  it('selects the word under the press and arms its drag; between two, the nearer', () => {
    expect(picked(110)).toEqual({ kind: 'lyricSyllable', id: 'glo' })
    expect(press(110, 86).deps.arm).toHaveBeenCalled()
    expect(picked(140.5)).toEqual({ kind: 'lyricSyllable', id: 'glo' })
    expect(picked(141.6)).toEqual({ kind: 'lyricSyllable', id: 'ri' })
    expect(press(110, 60).hit).toBe(false)
  })

  it('⭐ a double-click opens its box, and keeps the browser from taking the focus', () => {
    const { deps, event } = press(110, 86, true)
    expect(deps.openEditor).toHaveBeenCalledWith('lyric', 'glo')
    expect(deps.pick).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)
  })
})
