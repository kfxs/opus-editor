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
    const { paintSelectionRulers } = await at('interactions/elements/selectionRulers.ts')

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
      paintSelectionRulers(layer.context()!)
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
