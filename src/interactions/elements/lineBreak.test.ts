// @vitest-environment jsdom
/** A LINE BREAK's icon: what a press picks, and what the picked one looks like. */
import { describe, it, expect, vi } from 'vitest'
import { HighlightController } from '../controllers/HighlightController'
import { createEditorState } from '../state/EditorState'
import { ElementRegistry } from '@/engine/ElementRegistry'
import type { MusicEngine } from '@/engine/MusicEngine'
import { lineBreakMarkId } from '@/engine/rendering/staff/lineBreakMark'
import { ELEMENT_SELECTION_FILL } from '@/utils/selectionColors'
import type { ElementChainDeps, MouseDownCtx } from './chain'
import { LINE_BREAK_ELEMENT } from './lineBreak'

const SVG_NS = 'http://www.w3.org/2000/svg'

function setup() {
  const registry = new ElementRegistry()
  registry.add({ type: 'lineBreak', id: 'b1', measure: 2, bbox: { x: 100, y: 50, width: 14, height: 13 } })
  registry.add({ type: 'lineBreak', id: 'b2', measure: 5, bbox: { x: 100, y: 250, width: 14, height: 13 } })
  return registry
}

describe('a line break icon', () => {
  it('a press on it picks that break; beside it, the press goes on', () => {
    const pick = vi.fn(() => true as const)
    const press = (x: number, y: number) =>
      LINE_BREAK_ELEMENT.hit({ registry: setup(), x, y } as unknown as MouseDownCtx, { pick } as unknown as ElementChainDeps)
    expect(press(107, 256)).toBe(true)
    expect(pick).toHaveBeenCalledWith({ kind: 'lineBreak', id: 'b2' })
    expect(press(107, 150)).toBe(false)
  })

  it('the picked one is recoloured AND framed, the other is left alone, and both come off', () => {
    const canvas = document.createElement('div')
    const svg = document.createElementNS(SVG_NS, 'svg')
    canvas.appendChild(svg)
    const inks = ['b1', 'b2'].map(id => {
      const g = document.createElementNS(SVG_NS, 'g')
      g.setAttribute('id', lineBreakMarkId(id))
      svg.appendChild(g)
      return g.appendChild(document.createElementNS(SVG_NS, 'path'))
    })
    const registry = setup()
    const state = createEditorState()
    state.selectedElement = { kind: 'lineBreak', id: 'b1' }
    const layer = new HighlightController(
      () => ({ getElementRegistry: () => registry }) as unknown as MusicEngine, () => canvas, state)
    LINE_BREAK_ELEMENT.highlight(layer.context()!)
    expect(inks.map(el => el.getAttribute('fill'))).toEqual([ELEMENT_SELECTION_FILL, null])
    expect(svg.querySelectorAll('rect.line-break-frame')).toHaveLength(1)

    layer.clearHighlights()
    expect(inks[0].getAttribute('fill')).toBeNull()
    expect(svg.querySelectorAll('rect.line-break-frame')).toHaveLength(0)
  })
})
