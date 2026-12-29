import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MusicEngine } from '../../engine/MusicEngine'
import { ClipboardController } from './ClipboardController'
import type { RenderController } from '../controllers/RenderController'
import type { SelectionController } from '../controllers/SelectionController'
import { createEditorState, type EditorState } from '../state/EditorState'
import { fracCreate as frac, fracToNumber } from '../../utils/fraction'

/**
 * THE DISPATCH: one clipboard, two things it can hold (the music, or one element), and the paste
 * that has to pick without asking. Subject: {@link ClipboardController}, sitting beside this file —
 * WHAT travels is `./elementClipboard`'s spec and WHERE it lands is `./pasteAnchor`'s.
 */
vi.mock('../../engine/rendering/ScoreRenderer', async () => (await import('@/testing/engineStubs')).scoreRendererStub())
vi.mock('../../engine/audio/PlaybackEngine', async () => (await import('@/testing/engineStubs')).playbackEngineStub())

describe('ClipboardController — copying one element', () => {
  let engine: MusicEngine
  let state: EditorState
  let clipboard: ClipboardController
  let ids: string[]
  let dynamicId: string

  const dynamics = () => engine.getScore().measures.flatMap(m =>
    (m.dynamics ?? []).map(d => `${m.number}@${fracToNumber(d.beat)}:${d.text}`))

  beforeEach(() => {
    engine = new MusicEngine({ container: {} as unknown as HTMLElement, width: 800, height: 400 })
    engine.addMeasure()
    state = createEditorState()
    ids = (['C', 'D', 'E', 'F'] as const).map((step, i) =>
      engine.addNoteAtBeat({ step, octave: 4, duration: 'q', measure: 1, beat: frac(i, 1) })!.id)
    dynamicId = engine.dynamic.addDynamic(1, { beat: frac(0, 1), text: 'dolce', voice: 0, placement: 'below' })!.id
    const selection = { selectNote: vi.fn(), selectNotes: vi.fn() } as unknown as SelectionController
    const render = { renderScore: vi.fn() } as unknown as RenderController
    clipboard = new ClipboardController(() => engine, state, selection, render)
  })

  /** Copy the expression, then select `element` and paste. ⚠️ Clears the note selection with it —
   *  selecting an element IS clearing (`elementDeps.pick`), and a stale note would out-rank it. */
  const copyThenPasteOn = (element: EditorState['selectedElement']) => {
    state.selectedElement = { kind: 'dynamic', id: dynamicId }
    clipboard.copy()
    state.selectedItems = new Map()
    state.selectedElement = element
    clipboard.paste()
  }

  it('pastes the copied expression onto a SELECTED NOTE', () => {
    state.selectedElement = { kind: 'dynamic', id: dynamicId }
    clipboard.copy()
    state.selectedElement = null
    state.selectedItems = new Map([['note:' + ids[2], { kind: 'note', id: ids[2] }]])
    clipboard.paste()
    expect(dynamics()).toEqual(['1@0:dolce', '1@2:dolce'])
    expect(state.selectedElement).toEqual({ kind: 'dynamic', id: expect.any(String) })
  })

  it('⭐ pastes at the NEAREST point when what is selected is a barline', () => {
    copyThenPasteOn({ kind: 'barline', measure: 1 })
    expect(dynamics()).toEqual(['1@0:dolce', '2@0:dolce'])
  })

  it('⭐ arms click-to-place when NOTHING is selected', () => {
    state.selectedElement = { kind: 'dynamic', id: dynamicId }
    clipboard.copy()
    state.selectedElement = null
    clipboard.paste()
    expect(state.pastePlacementArmed).toBe(true)
    expect(dynamics()).toEqual(['1@0:dolce'])

    // …and the click commits it where it landed.
    clipboard.pasteAt(2, frac(1, 1), 0)
    expect(state.pastePlacementArmed).toBe(false)
    expect(dynamics()).toEqual(['1@0:dolce', '2@1:dolce'])
  })

  it('⭐⭐ the clip carries the SELECTED marks, not everything the note window encloses', () => {
    // His report: three notes and a slur Ctrl-picked, and the dynamic under them pasted anyway.
    // ⚠️ The notes must ENCLOSE the dynamic (it sits on beat 0), or the window would leave it out
    // by itself and the case would prove nothing — the next one is the same selection plus it.
    const notes = [ids[0], ids[1]]
    state.selectedItems = new Map(notes.map(id => [`note:${id}`, { kind: 'note', id }]))
    clipboard.copy()
    clipboard.pasteAt(2, frac(0, 1), 0)
    expect(dynamics(), 'the unselected dynamic stayed behind').toEqual(['1@0:dolce'])
  })

  it('…and carries it when it IS selected', () => {
    const notes = [ids[0], ids[1]]
    state.selectedItems = new Map<string, { kind: 'note' | 'dynamic'; id: string }>([
      ...notes.map(id => [`note:${id}`, { kind: 'note' as const, id }] as const),
      ['dynamic:' + dynamicId, { kind: 'dynamic', id: dynamicId }],
    ])
    clipboard.copy()
    clipboard.pasteAt(2, frac(0, 1), 0)
    expect(dynamics()).toEqual(['1@0:dolce', '2@0:dolce'])
  })

  it('⭐ a selected TEMPO mark travels with the clip and lands at the paste', () => {
    const tempoId = engine.tempo.addTempoMark(1, { beat: frac(0, 1), text: 'Allegro' })!.id
    const notes = [ids[0], ids[1]]
    state.selectedItems = new Map<string, { kind: 'note' | 'tempo'; id: string }>([
      ...notes.map(id => [`note:${id}`, { kind: 'note' as const, id }] as const),
      ['tempo:' + tempoId, { kind: 'tempo', id: tempoId }],
    ])
    clipboard.copy()
    clipboard.pasteAt(2, frac(0, 1), 0)
    const pasted = engine.getScore().measures[1].tempos ?? []
    expect(pasted.map(t => t.text)).toEqual(['Allegro'])
    expect(pasted[0].id, 'a paste mints a new mark').not.toBe(tempoId)
  })

  it('…and stays behind when it is NOT selected', () => {
    engine.tempo.addTempoMark(1, { beat: frac(0, 1), text: 'Allegro' })
    const notes = [ids[0], ids[1]]
    state.selectedItems = new Map(notes.map(id => [`note:${id}`, { kind: 'note', id }]))
    clipboard.copy()
    clipboard.pasteAt(2, frac(0, 1), 0)
    expect(engine.getScore().measures[1].tempos ?? []).toEqual([])
  })

  it('⭐ copies a GROUP OF RESTS and selects the silence it pasted', () => {
    // His report: a note copies and pastes, a rest does not. The clip carries no EVENTS (a rest is
    // a gap the relay regenerates), so the paste reports no created notes — and the selection has
    // to come from the window, or a successful paste looks like nothing happened.
    engine.convertToRest(ids[1])
    engine.convertToRest(ids[2])
    const rests = engine.getScore().measures[0].slots
      .filter(sl => sl.type === 'rest').map(sl => sl.id)
    expect(rests).toHaveLength(2)
    state.selectedItems = new Map(rests.map(id => [`note:${id}`, { kind: 'note', id }]))
    clipboard.copy()
    expect(clipboard.hasContent(), 'the copy is not refused').toBe(true)

    // ⚠️ Bar 2 is FILLED first: an empty bar is already a rest, so pasting silence into it would
    // agree with the fixture and prove nothing.
    const filling = ['G', 'A', 'B', 'C'] as const
    filling.forEach((step, i) =>
      engine.addNoteAtBeat({ step, octave: 4, duration: 'q', measure: 2, beat: frac(i, 1) }))
    clipboard.pasteAt(2, frac(0, 1), 0)

    const bar2 = engine.getScore().measures[1].slots
      .slice().sort((a, b) => fracToNumber(a.beat) - fracToNumber(b.beat))
    expect(bar2.map(sl => `${sl.type}@${fracToNumber(sl.beat)}`))
      .toEqual(['rest@0', 'rest@1', 'chord@2', 'chord@3']) // the two rests, as themselves
    expect(state.selectedItems.size, 'the pasted silence is selected').toBeGreaterThan(0)
  })

  it('holds ONE thing: copying notes drops the element, and copying an element drops the notes', () => {
    state.selectedItems = new Map([['note:' + ids[0], { kind: 'note', id: ids[0] }]])
    clipboard.copy()
    expect(clipboard.hasContent()).toBe(true)

    // The element copy replaces it, so this paste writes a mark and no notes.
    copyThenPasteOn({ kind: 'barline', measure: 1 })
    expect(dynamics()).toEqual(['1@0:dolce', '2@0:dolce'])
    expect(engine.getScore().measures[1].slots.filter(s => s.type === 'chord')).toHaveLength(0)
  })
})

describe('ClipboardController — the user\'s SYMBOLS (docs/plans/symbol-plan.md P5)', () => {
  let engine: MusicEngine
  let state: EditorState
  let clipboard: ClipboardController

  const symbols = () => engine.getScore().measures.flatMap(m =>
    (m.glyphMarks ?? []).map(g => `${m.number}@${fracToNumber(g.beat)}:${g.glyph}`))

  beforeEach(() => {
    engine = new MusicEngine({ container: {} as unknown as HTMLElement, width: 800, height: 400 })
    engine.addMeasure()
    engine.addMeasure()
    state = createEditorState()
    const selection = { selectNote: vi.fn(), selectNotes: vi.fn() } as unknown as SelectionController
    const render = { renderScore: vi.fn() } as unknown as RenderController
    clipboard = new ClipboardController(() => engine, state, selection, render)
  })

  it('⭐ his case: a coda on a REST travels with a copied bar of rests, and lands on the pasted bar', () => {
    const rest = engine.getScore().measures[0].slots[0]
    expect(engine.glyphMark.add(rest.id, 'coda')).not.toBeNull()
    state.selectedItems = new Map([[`note:${rest.id}`, { kind: 'note', id: rest.id }]])
    clipboard.copy()
    clipboard.pasteAt(3, frac(0, 1), 0)
    expect(symbols()).toEqual(['1@0:coda', '3@0:coda'])
  })

  it('a paste over an event with a symbol replaces it with the clip\'s — the overwritten event takes its own', () => {
    const [m1, m2] = engine.getScore().measures
    engine.glyphMark.add(m1.slots[0].id, 'coda')
    engine.glyphMark.add(m2.slots[0].id, 'segno')
    state.selectedItems = new Map([[`note:${m1.slots[0].id}`, { kind: 'note', id: m1.slots[0].id }]])
    clipboard.copy()
    clipboard.pasteAt(2, frac(0, 1), 0)
    expect(symbols()).toEqual(['1@0:coda', '2@0:coda'])
  })

  it('⭐ Ctrl+C on a selected symbol, Ctrl+V on a note: the same glyph and side, on that note\'s event', () => {
    const n = engine.addNoteAtBeat({ step: 'E', octave: 4, duration: 'q', measure: 2, beat: frac(1, 1) })!
    const g = engine.glyphMark.add(engine.getScore().measures[0].slots[0].id, 'fermataAbove')!
    engine.glyphMark.flip(g.id)
    state.selectedElement = { kind: 'glyphMark', id: g.id }
    clipboard.copy()
    state.selectedElement = null
    state.selectedItems = new Map([[`note:${n.id}`, { kind: 'note', id: n.id }]])
    clipboard.paste()
    const pasted = engine.getScore().measures[1].glyphMarks!
    expect(pasted.map(p => [fracToNumber(p.beat), p.glyph, p.placement])).toEqual([[1, 'fermataAbove', 'below']])
    expect(state.selectedElement).toEqual({ kind: 'glyphMark', id: pasted[0].id })
  })
})


describe('ClipboardController — TECHNIQUE TEXT (docs/plans/technique-text-plan.md T4c)', () => {
  let engine: MusicEngine
  let state: EditorState
  let clipboard: ClipboardController

  const techniques = () => engine.getScore().measures.flatMap(m =>
    (m.techniques ?? []).map(t => `${m.number}@${fracToNumber(t.beat)}:${t.text}`))

  beforeEach(() => {
    engine = new MusicEngine({ container: {} as unknown as HTMLElement, width: 800, height: 400 })
    engine.addMeasure()
    engine.addMeasure()
    state = createEditorState()
    const selection = { selectNote: vi.fn(), selectNotes: vi.fn() } as unknown as SelectionController
    const render = { renderScore: vi.fn() } as unknown as RenderController
    clipboard = new ClipboardController(() => engine, state, selection, render)
  })

  it('⭐ a technique travels with its copied event — and its hand offset with it', () => {
    const n = engine.addNoteAtBeat({ step: 'E', octave: 4, duration: 'q', measure: 1, beat: frac(0, 1) })!
    const t = engine.technique.add(n.id, 'pizz.')!
    engine.technique.nudge(t.id, 1, -0.5)
    state.selectedItems = new Map([[`note:${n.id}`, { kind: 'note', id: n.id }]])
    clipboard.copy()
    clipboard.pasteAt(3, frac(0, 1), 0)
    expect(techniques()).toEqual(['1@0:pizz.', '3@0:pizz.'])
    const pasted = engine.getScore().measures[2].techniques![0]
    expect(engine.technique.offsetOf(pasted.id)).toEqual({ x: 1, y: -0.5 })
  })

  it('a paste over an event with a technique replaces it — the overwritten event takes its own', () => {
    const [m1, m2] = engine.getScore().measures
    engine.technique.add(m1.slots[0].id, 'arco')
    engine.technique.add(m2.slots[0].id, 'pizz.')
    state.selectedItems = new Map([[`note:${m1.slots[0].id}`, { kind: 'note', id: m1.slots[0].id }]])
    clipboard.copy()
    clipboard.pasteAt(2, frac(0, 1), 0)
    expect(techniques()).toEqual(['1@0:arco', '2@0:arco'])
  })

  it('⭐ Ctrl+C on a selected technique, Ctrl+V on a note: the same words and side, on that note — cleared of one there', () => {
    const n = engine.addNoteAtBeat({ step: 'E', octave: 4, duration: 'q', measure: 2, beat: frac(1, 1) })!
    const there = engine.technique.add(n.id, 'arco')!
    const t = engine.technique.add(engine.getScore().measures[0].slots[0].id, 'sul pont.')!
    engine.technique.flip(t.id)
    engine.technique.flip(there.id) // both BELOW, so they collide
    state.selectedElement = { kind: 'techniqueText', id: t.id }
    clipboard.copy()
    state.selectedElement = null
    state.selectedItems = new Map([[`note:${n.id}`, { kind: 'note', id: n.id }]])
    clipboard.paste()
    const pasted = engine.getScore().measures[1].techniques!.find(p => p.text === 'sul pont.')!
    expect([fracToNumber(pasted.beat), pasted.placement]).toEqual([1, 'below'])
    expect(engine.technique.offsetOf(pasted.id).y).toBeGreaterThan(0) // one row DOWN, clear of the `arco`
    expect(state.selectedElement).toEqual({ kind: 'techniqueText', id: pasted.id })
  })

  it('⭐⭐ his case: Ctrl+click a DYNAMIC and a TECHNIQUE, Ctrl+C, select another note, Ctrl+V — both land on it, no notes', () => {
    const a = engine.addNoteAtBeat({ step: 'E', octave: 4, duration: 'q', measure: 1, beat: frac(0, 1) })!
    const b = engine.addNoteAtBeat({ step: 'G', octave: 4, duration: 'q', measure: 2, beat: frac(2, 1) })!
    const dyn = engine.dynamic.addDynamic(1, { beat: frac(0, 1), text: 'dolce' })!
    const tec = engine.technique.add(a.id, 'pizz.')!
    const chordsBefore = engine.getScore().measures.flatMap(m => m.slots.filter(s => s.type === 'chord')).length
    state.selectedItems = new Map([
      [`dynamic:${dyn.id}`, { kind: 'dynamic', id: dyn.id }],
      [`techniqueText:${tec.id}`, { kind: 'techniqueText', id: tec.id }],
    ])
    clipboard.copy()
    expect(clipboard.hasContent()).toBe(true)
    state.selectedItems = new Map([[`note:${b.id}`, { kind: 'note', id: b.id }]])
    clipboard.paste()
    expect(techniques()).toEqual(['1@0:pizz.', '2@2:pizz.'])
    expect(engine.getScore().measures[1].dynamics!.map(d => [fracToNumber(d.beat), d.text])).toEqual([[2, 'dolce']])
    expect(engine.getScore().measures.flatMap(m => m.slots.filter(s => s.type === 'chord')).length).toBe(chordsBefore)
    expect([...state.selectedItems.values()].map(i => i.kind).sort()).toEqual(['dynamic', 'techniqueText'])
    expect(engine.undo()).toBe(true) // ONE entry takes both away
    expect(techniques()).toEqual(['1@0:pizz.'])
  })
})
