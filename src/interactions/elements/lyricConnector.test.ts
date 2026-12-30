/** Subject: `./lyricConnector` — a press near the line picks it by its syllable; `←/→` leave it for a word. */
import { describe, it, expect, vi } from 'vitest'
import { ElementRegistry } from '@/engine/ElementRegistry'
import type { ElementChainDeps, MouseDownCtx } from './chain'
import { LYRIC_CONNECTOR_ELEMENT, LYRIC_CONNECTOR_KEYS } from './lyricConnector'

describe('LYRIC_CONNECTOR_ELEMENT', () => {
  const registry = new ElementRegistry()
  registry.add({ type: 'lyricConnector', syllableId: 'si', measure: 1, staff: 0, bbox: { x: 100, y: 80, width: 60, height: 1 } })
  const press = (x: number, y: number) => {
    const pick = vi.fn(() => true as const)
    LYRIC_CONNECTOR_ELEMENT.hit({ registry, x, y, closestElement: null } as unknown as MouseDownCtx, { pick } as unknown as ElementChainDeps)
    return pick.mock.calls
  }

  it('is picked from a few pixels away', () => {
    expect(press(130, 84)).toEqual([[{ kind: 'lyricConnector', id: 'si' }]])
    expect(press(130, 86)).toEqual([])
  })

  it('`←` goes to its own word, `→` to the next', () => {
    const state = { selectedElement: null as unknown }
    const lyric = { whereIs: () => ({ noteId: 'n1', line: 1 }), neighbour: () => ({ id: 'la', noteId: 'n4' }) }
    const ctx = { engine: { lyric }, state, render: vi.fn() } as never
    LYRIC_CONNECTOR_KEYS.step!(ctx, { kind: 'lyricConnector', id: 'si' }, -1)
    expect(state.selectedElement).toEqual({ kind: 'lyricSyllable', id: 'si' })
    LYRIC_CONNECTOR_KEYS.step!(ctx, { kind: 'lyricConnector', id: 'si' }, 1)
    expect(state.selectedElement).toEqual({ kind: 'lyricSyllable', id: 'la' })
  })
})
