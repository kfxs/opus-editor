import { test, expect } from './fixtures'

/**
 * THE SELECTION RULERS on engraved marks: the number each one shows is the distance its own ink has to its staff. In a
 * browser because the marks' ink is read off drawn text (docs/plans/rulers-plan.md).
 */
test('an opening wedge, a closing one and a dynamic aligned in a row show one number', async ({ score }) => {
  const shown = await score.evaluate(async () => {
    const h = window.__h
    const at = (path: string) => import(/* @vite-ignore */ `/opus-editor/src/${path}`)
    const { markRuler, measuredEnd } = await at('engine/rendering/rulers/markRuler.ts')
    const { staffOfMark } = await at('engine/layout/markStaff.ts')
    const { rulerLabel } = await at('engine/rendering/rulers/drawRuler.ts')
    for (let b = 0; b < 4; b++) h.engine.addNoteAtBeat({ step: 'A', octave: 4, duration: 'q', measure: 1, beat: h.frac(b, 1) })
    const ids = [
      h.engine.dynamic.addDynamic(1, { beat: h.frac(0, 1), text: '\uE522' })!.id,
      h.engine.hairpin.addHairpin(1, { type: 'cresc', beat: h.frac(1, 1), length: h.frac(1, 1) })!.id,
      h.engine.hairpin.addHairpin(1, { type: 'dim', beat: h.frac(2, 1), length: h.frac(2, 1) })!.id,
    ]
    await h.render()
    const registry = h.engine.getElementRegistry()
    return ids.map(id => rulerLabel(markRuler(measuredEnd([registry.getById(id)]), staffOfMark(registry, registry.getById(id)), false)))
  })
  expect(new Set(shown).size, shown.join(' ')).toBe(1)
})

test('each selected mark shows its distance to its staff, and a nudge changes it', async ({ score }) => {
  const seen = await score.evaluate(async () => {
    const h = window.__h
    const at = (path: string) => import(/* @vite-ignore */ `/opus-editor/src/${path}`)
    const { HighlightController } = await at('interactions/controllers/HighlightController.ts')
    const { createEditorState } = await at('interactions/state/EditorState.ts')
    const { flipInvisible } = await at('interactions/state/invisibles.ts')
    const { paintMarkRulers } = await at('interactions/elements/markRulers.ts')

    const notes = [0, 1, 2, 3].map(b => h.engine.addNoteAtBeat({ step: 'A', octave: 4, duration: 'q', measure: 1, beat: h.frac(b, 1) })!)
    const tempo = h.engine.tempo.addTempoMark(1, { beat: h.frac(0, 1), text: 'Allegro', bpm: 120 })!
    const dynamic = h.engine.dynamic.addDynamic(1, { beat: h.frac(1, 1), text: 'mf' })!
    await h.render()

    const canvas = document.querySelector('svg')!.parentElement!
    const state = createEditorState()
    state.invisibles = flipInvisible(state.invisibles, 'selectionRulers')
    state.selectedItems = new Map([['t', { kind: 'tempo', id: tempo.id }], ['d', { kind: 'dynamic', id: dynamic.id }]])
    const layer = new HighlightController(() => h.engine, () => canvas, state)
    const read = () => {
      paintMarkRulers(layer.context()!)
      const out = [...canvas.querySelectorAll('g.ruler')].map(g => ({
        spaces: Number(g.querySelector('text')!.textContent),
        dashed: [...g.querySelectorAll('path')].some(p => p.getAttribute('stroke') !== '#B1B1B1' && /\d/.test(p.getAttribute('stroke-dasharray') ?? '')),
        x: (g as SVGGElement).getBBox().x, right: (g as SVGGElement).getBBox().x + (g as SVGGElement).getBBox().width,
      }))
      layer.clearHighlights()
      return out
    }
    const before = read()
    h.engine.dynamic.nudgeDynamicOffset(dynamic.id, 0, 2)
    await h.render()
    return { before, after: read(), notes: notes.length }
  })
  const [dynamicBefore, tempoBefore] = seen.before
  const [dynamicAfter, tempoAfter] = seen.after
  expect(seen.before).toHaveLength(2)
  expect(dynamicBefore.spaces).toBeGreaterThan(0)
  expect(tempoBefore.spaces).toBeGreaterThan(0)
  expect(dynamicBefore.dashed && tempoBefore.dashed, 'where the layout put them').toBe(true)
  expect(dynamicAfter.spaces - dynamicBefore.spaces, 'two spaces further out').toBeCloseTo(2, 1)
  expect(dynamicAfter.dashed, 'solid once moved by hand').toBe(false)
  expect(tempoAfter).toEqual(tempoBefore)
})

test('every KIND of mark gets its ruler — a new one in MARK_KINDS needs a case here', async ({ score }) => {
  const seen = await score.evaluate(async () => {
    const h = window.__h
    const e = h.engine
    const at = (path: string) => import(/* @vite-ignore */ `/opus-editor/src/${path}`)
    const { HighlightController } = await at('interactions/controllers/HighlightController.ts')
    const { createEditorState } = await at('interactions/state/EditorState.ts')
    const { flipInvisible } = await at('interactions/state/invisibles.ts')
    const { paintMarkRulers } = await at('interactions/elements/markRulers.ts')
    const { MARK_KINDS } = await at('interactions/clipboard/enclosedMarks.ts')
    while (e.getScore().measures.length < 3) e.addMeasure()
    const notes = [1, 2, 3].flatMap(measure => [0, 1, 2, 3].map(b =>
      e.addNoteAtBeat({ step: 'A', octave: 5, duration: 'q', measure, beat: h.frac(b, 1) })!))
    const start = h.frac(0, 1)
    const whole = h.frac(4, 1)
    const make: Record<string, () => unknown> = {
      dynamic: () => e.dynamic.addDynamic(1, { beat: start, text: '\uE522' }),
      slur: () => e.slur.createSlur([notes[1].id, notes[3].id]),
      hairpin: () => e.hairpin.addHairpin(1, { type: 'cresc', beat: h.frac(1, 1), length: h.frac(3, 1) }),
      trill: () => e.trill.addTrill({ startNoteId: notes[4].id }),
      ottava: () => e.ottava.addOttava(3, { beat: start, length: whole, shift: 1 }),
      pedal: () => e.pedal.addPedal(2, { beat: start, length: whole }),
      tempo: () => e.tempo.addTempoMark(1, { beat: start, text: 'Allegro', bpm: 120 }),
      glyphMark: () => e.glyphMark.add(notes[6].id, 'stringsDownBow'),
      techniqueText: () => e.technique.add(notes[7].id, 'pizz.'),
      lyricSyllable: () => e.lyric.write(notes[8].id, 1, 'la', false),
    }
    const canvas = document.querySelector('svg')!.parentElement!
    const state = createEditorState()
    state.invisibles = flipInvisible(state.invisibles, 'objectRulers')
    const layer = new HighlightController(() => e, () => canvas, state)
    const added: Record<string, number> = {}
    let before = 0
    for (const kind of MARK_KINDS as Set<string>) {
      make[kind]?.()
      await h.render()
      paintMarkRulers(layer.context()!)
      const now = canvas.querySelectorAll('g.ruler').length
      layer.clearHighlights()
      added[kind] = now - before
      before = now
    }
    return added
  })
  for (const [kind, count] of Object.entries(seen)) expect(count, kind).toBe(1)
  expect(Object.keys(seen).length).toBeGreaterThan(0)
})
