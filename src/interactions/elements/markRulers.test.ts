// @vitest-environment jsdom
/** Which marks get a ruler, and when. What each one measures is `markRuler.test.ts`'s. */
import { describe, expect, it } from 'vitest'
import { ElementRegistry, type StaffGeometry } from '@/engine/ElementRegistry'
import type { MusicEngine } from '@/engine/MusicEngine'
import type { EngravingOverride } from '@/types/music'
import { HighlightController } from '../controllers/HighlightController'
import { createEditorState, type EditorState } from '../state/EditorState'
import { flipInvisible } from '../state/invisibles'
import { movedVertically, paintMarkRulers } from './markRulers'

function rulersFor(select: (state: EditorState) => void, shown: 'selectionRulers' | 'objectRulers' | null = 'selectionRulers') {
  const registry = new ElementRegistry()
  const lines = [100, 110, 120, 130, 140]
  registry.allStaffGeometries = () => [{ measure: 1, staff: 0, lineYPositions: lines } as unknown as StaffGeometry]
  for (const [id, x] of [['T1', 70], ['T2', 170]] as const) {
    registry.add({ type: 'trill', id, measure: 1, staff: 0, bbox: { x, y: 50, width: 20, height: 20 } })
  }
  registry.add({ type: 'note', id: 'N1', measure: 1, bbox: { x: 70, y: 100, width: 10, height: 10 } })
  registry.add({ type: 'slur', id: 'S1', fromNoteId: 'N1', points: [{ x: 70, y: 90 }], bbox: { x: 70, y: 60, width: 90, height: 30 } })
  const engine = { getElementRegistry: () => registry, getScore: () => ({}) } as unknown as MusicEngine
  const canvas = document.createElement('div')
  canvas.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
  const state = createEditorState()
  if (shown) state.invisibles = flipInvisible(state.invisibles, shown)
  select(state)
  const highlight = new HighlightController(() => engine, () => canvas, state)
  paintMarkRulers(highlight.context()!)
  const drawn = canvas.querySelectorAll('g.ruler').length
  highlight.clearHighlights()
  return { drawn, left: canvas.querySelectorAll('g.ruler').length }
}

describe('paintMarkRulers', () => {
  it('draws one for the clicked mark, and takes it off with the highlight', () => {
    expect(rulersFor(s => { s.selectedElement = { kind: 'trill', id: 'T1' } })).toEqual({ drawn: 1, left: 0 })
  })
  it('draws one for each mark of a box', () => {
    expect(rulersFor(s => {
      s.selectedItems = new Map([['a', { kind: 'trill', id: 'T1' }], ['b', { kind: 'trill', id: 'T2' }]])
    }).drawn).toBe(2)
  })
  it('draws one for every mark with the object rulers, and none twice', () => {
    expect(rulersFor(() => {}, 'objectRulers')).toEqual({ drawn: 3, left: 0 })
    expect(rulersFor(s => { s.selectedElement = { kind: 'trill', id: 'T1' } }, 'objectRulers').drawn).toBe(3)
  })
  it('finds a slur’s staff from its first note', () => {
    expect(rulersFor(s => { s.selectedElement = { kind: 'slur', id: 'S1' } }).drawn).toBe(1)
  })
  it('draws none at first, and none with nothing selected', () => {
    expect(rulersFor(s => { s.selectedElement = { kind: 'trill', id: 'T1' } }, null).drawn).toBe(0)
    expect(rulersFor(() => {}).drawn).toBe(0)
  })
})

describe('movedVertically', () => {
  it.each([
    [undefined, false],
    [[{ kind: 'dynamicOffset', x: 2, y: 0 }], false],
    [[{ kind: 'dynamicOffset', x: 0, y: 1 }], true],
    [[{ kind: 'trillOffset', outward: -1 }], true],
    [[{ kind: 'endpointOffset', start: { x: 0, y: 1 } }], true],
    [[{ kind: 'endpointOffset', end: { x: 0, y: 1 } }], false],
  ] as [EngravingOverride[] | undefined, boolean][])('%j → %s', (overrides, moved) => {
    expect(movedVertically(overrides)).toBe(moved)
  })
  it('asks the end that is measured', () => {
    expect(movedVertically([{ kind: 'hairpinEndpointOffset', end: { x: 0, y: 1 } } as EngravingOverride], 'end')).toBe(true)
  })
})
