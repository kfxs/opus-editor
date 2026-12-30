// @vitest-environment jsdom
/** The printed BAR NUMBER, read off the scene: which bars, what it says, and where its baseline stands. */
import { describe, it, expect } from 'vitest'
import { ScoreModel } from '../../models/ScoreModel'
import { setLineBreakAfter } from '../../models/lineBreakOps'
import { setMeasureNumbersShown } from '../../models/measureNumberOps'
import { sceneGroups, scenePrimitives } from '@/engine/scene/Scene'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { ScoreRenderer } from '../ScoreRenderer'
import { MEASURE_NUMBER_CLASS, MEASURE_NUMBER_STYLE as STYLE, measureNumberBaseline } from './measureNumberMark'

/** Six bars, broken after 2 and 4 — so bars 3 and 5 open the second and third lines. */
function render(
  { on = true, view = 'wrapped' as 'wrapped' | 'linear', print = false } = {},
  edit: (model: ScoreModel) => void = () => {},
) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const renderer = new ScoreRenderer(container)
  renderer.initialize(1200, 800)
  renderer.setViewMode(view)
  if (print) renderer.setAudience('print')
  const model = new ScoreModel()
  while (model.getScore().measures.length < 6) model.addMeasure()
  for (const bar of [2, 4]) setLineBreakAfter(model.getScore(), bar, true)
  setMeasureNumbersShown(model.getScore(), on)
  edit(model)
  const { scene } = renderer.recordScene(() => renderer.renderScore(model.getScore()))
  const numbers = sceneGroups(scene, MEASURE_NUMBER_CLASS).flatMap(g => scenePrimitives(g)).map(p => {
    if (p.kind !== 'text') throw new Error('a bar number is text')
    return p
  })
  return { numbers, texts: numbers.map(n => n.text), registry: renderer.getElementRegistry() }
}

describe('the printed bar numbers', () => {
  it('stand at the start of each system except the first', () => {
    expect(render().texts).toEqual(['3', '5'])
  })

  it('are not there until asked for', () => {
    expect(render({ on: false }).texts).toEqual([])
  })

  it('print', () => {
    expect(render({ print: true }).texts).toEqual(['3', '5'])
  })

  it('do not show in linear view, which is one system', () => {
    expect(render({ view: 'linear' }).texts).toEqual([])
  })

  it('do not count a pickup', () => {
    expect(render({}, m => m.setMeasureActualDuration(1, { num: 1, den: 1 })).texts).toEqual(['2', '4'])
  })

  it('are drawn once per system, over the TOP staff', () => {
    const { numbers, texts, registry } = render({}, m => m.addStaffBelow(0))
    expect(texts).toEqual(['3', '5'])
    const top = registry.getStaffGeometry(3, 0)!.lineYPositions[0]
    expect(top - numbers[0].y).toBeCloseTo(STYLE.baseline * STAFF_SPACE_PX, 3)
  })
})

describe('measureNumberBaseline', () => {
  it('is the row over every clef that leaves it room, the treble included', () => {
    for (const clef of ['treble', 'bass', 'alto', 'tenor'] as const) {
      expect(measureNumberBaseline(clef)).toBe(STYLE.baseline)
    }
  })

  it('rises to keep its white above a taller clef', () => {
    const row = STYLE.clefGap
    STYLE.clefGap = 2
    expect(measureNumberBaseline('treble')).toBeGreaterThan(STYLE.baseline)
    STYLE.clefGap = row
  })
})
