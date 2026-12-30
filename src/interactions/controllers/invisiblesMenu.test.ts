// @vitest-environment jsdom
/** View ▸ Invisibles on a real engine: the ink goes, the music stays put, and nothing unseen is left in hand. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MusicEngine } from '@/engine/MusicEngine'
import { fracCreate } from '@/utils/fraction'
import type { NoteParams } from '@/types/music'
import { createEditorState, selectedOf } from '../state/EditorState'
import { isUnseenBarline, isUnseenRest } from '../state/unseen'
import { BARLINE_ELEMENT } from '../elements/barline'
import type { MouseDownCtx } from '../elements/chain'
import { createInvisibles } from './invisiblesMenu'
import { SelectionController } from './SelectionController'

function scene() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const engine = new MusicEngine({ container, width: 900, height: 500 })
  engine.addMeasure(); engine.addMeasure()
  engine.addNoteAtBeat({ step: 'C', octave: 5, duration: 'h', measure: 1, beat: fracCreate(0, 1) } as NoteParams)
  const measures = engine.getScore().measures
  const rest = measures[0].slots.find(s => s.type === 'rest')!.id
  engine.toggleRestHidden(rest)
  measures[1].barline = { style: 'invisible' }
  engine.breaks.toggleLineAfter(1)
  const state = createEditorState()
  const invisibles = createInvisibles({
    getEngine: () => engine, state,
    deselectAll: () => { state.selectedElement = null; state.selectedItems = new Map() },
    render: () => engine.renderScore(),
  })
  engine.renderScore()
  const registry = () => engine.getElementRegistry()
  const boxes = () => registry().getAll().filter(e => e.type === 'note' || e.type === 'rest').map(e => [e.id, e.bbox.x])
  return { engine, state, invisibles, rest, registry, boxes, container }
}

describe('View ▸ Invisibles', () => {
  beforeEach(() => localStorage.clear())

  it('Layout marks: the arrow goes and the line stays broken', () => {
    const { engine, state, invisibles, registry } = scene()
    const icon = registry().getByType('lineBreak')[0]
    state.selectedElement = { kind: 'lineBreak', id: icon.id! }
    invisibles.row('layoutMarks').toggle()
    expect(registry().getByType('lineBreak')).toHaveLength(0)
    expect(selectedOf(state, 'lineBreak')).toBeNull()
    expect(engine.getScore().layout?.breaks).toHaveLength(1)
    invisibles.row('layoutMarks').toggle()
    expect(registry().getByType('lineBreak')).toHaveLength(1)
  })

  it('Hidden objects: no ink, no press, no movement of the music', () => {
    const { engine, invisibles, rest, registry, boxes, container } = scene()
    const before = boxes()
    const group = () => container.querySelector(`[id="${engine.getStaveNoteSVGGroup(rest)?.group.id}"]`)
    expect(group()).not.toBeNull()
    const { x, y } = registry().getById(rest)!.bbox
    invisibles.row('hiddenObjects').toggle()
    expect(engine.getStaveNoteSVGGroup(rest)?.group.isConnected ?? false).toBe(false)
    expect(registry().getById(rest)?.unseen).toBe(true)
    expect(registry().noteOrRestAtBody(x, y)?.id).not.toBe(rest)
    expect(isUnseenRest(engine, rest)).toBe(true)
    expect(isUnseenBarline(engine, 2)).toBe(true)
    expect(isUnseenBarline(engine, 1)).toBe(false)
    expect(boxes()).toEqual(before)
    invisibles.row('hiddenObjects').toggle()
    expect(engine.getStaveNoteSVGGroup(rest)!.group.isConnected).toBe(true)
    expect(registry().getById(rest)?.unseen).toBeFalsy()
  })

  it('Hidden objects: ← and → pass over what is not there to see', () => {
    const { engine, state, invisibles, rest } = scene()
    const selection = new SelectionController(() => engine, state, () => {}, () => {})
    const first = engine.getScore().measures[0].slots.find(s => s.type === 'chord')!
    const walk = () => { selection.selectNote(first.notes[0].id); selection.navigateSelection(1); return state.selectedNoteId }
    expect(walk()).toBe(rest)
    invisibles.row('hiddenObjects').toggle()
    expect(walk()).not.toBe(rest)
    expect(walk()).not.toBeNull()
    state.selectedItems = new Map(); state.selectedNoteId = null
    state.selectedElement = { kind: 'barline', measure: 1 }
    selection.navigateBarline(1)
    expect(selectedOf(state, 'barline')?.measure).toBe(3)
  })

  it('Hidden objects: a press on a barline nobody can see is not the barline’s', () => {
    const { engine, state, invisibles, registry } = scene()
    const { x, y, width } = registry().getByType('barline').find(b => b.measure === 2)!.bbox
    const pick = vi.fn(() => true)
    const press = () => BARLINE_ELEMENT.hit(
      { engine, registry: registry(), x: x + width / 2, y: y + 5, closestElement: null } as unknown as MouseDownCtx,
      { pick, state } as never)
    press()
    expect(pick).toHaveBeenCalledTimes(1)
    invisibles.row('hiddenObjects').toggle()
    expect(press()).toBe(false)
    expect(pick).toHaveBeenCalledTimes(1)
  })

  it('is taken up again by the next session', () => {
    scene().invisibles.hideAll.toggle()
    const next = scene()
    next.invisibles.restore()
    expect(next.invisibles.hideAll.isOn()).toBe(true)
    expect(next.engine.getInvisibles().layoutMarks).toBe(false)
  })
})
