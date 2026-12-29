// @vitest-environment jsdom
/** Subject: `./techniqueText` — where a press finds a technique, and what a double-click does (technique plan T4a). */
import { describe, it, expect, vi } from 'vitest'
import { TECHNIQUE_TEXT_ELEMENT } from './techniqueText'
import { ElementRegistry } from '@/engine/ElementRegistry'
import type { ElementChainDeps, MouseDownCtx } from './chain'

describe('TECHNIQUE_TEXT_ELEMENT.hit', () => {
  const press = (x: number, y: number, double = false) => {
    const registry = new ElementRegistry()
    registry.add({ type: 'techniqueText', id: 't1', measure: 1, staff: 0, bbox: { x: 100, y: 20, width: 40, height: 12 } })
    const deps = {
      pick: vi.fn((_el: unknown, arm?: () => void) => { arm?.(); return true as const }),
      arm: vi.fn(),
      isDoubleClick: vi.fn(() => double),
      openEditor: vi.fn(),
    }
    const event = new MouseEvent('mousedown', { cancelable: true })
    const hit = TECHNIQUE_TEXT_ELEMENT.hit(
      { registry, x, y, closestElement: null, event } as unknown as MouseDownCtx,
      deps as unknown as ElementChainDeps,
    )
    return { hit, deps, event }
  }

  it('selects the technique a press lands on — its box, a few pixels padded — by its own id', () => {
    const { hit, deps } = press(110, 25)
    expect(hit).toBe(true)
    expect(deps.pick).toHaveBeenCalledWith({ kind: 'techniqueText', id: 't1' }, expect.any(Function))
    expect(deps.arm).toHaveBeenCalled() // …arming its drag (T4b)
    expect(press(142, 34).hit).toBe(true) // inside the pad
  })

  it('declines a press outside it', () => {
    const { hit, deps } = press(110, 60)
    expect(hit).toBe(false)
    expect(deps.pick).not.toHaveBeenCalled()
  })

  it('⭐ a DOUBLE-click opens its words in the inline box, and keeps the browser from stealing the focus', () => {
    const { hit, deps, event } = press(110, 25, true)
    expect(hit).toBe(true)
    expect(deps.isDoubleClick).toHaveBeenCalledWith('technique', 't1')
    expect(deps.openEditor).toHaveBeenCalledWith('technique', 't1')
    expect(deps.pick).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)
  })
})
