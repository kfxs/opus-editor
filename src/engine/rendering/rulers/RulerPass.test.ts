// @vitest-environment jsdom
/** The rulers of a real render: when they are there, and that they follow what was laid out. */
import { describe, expect, it } from 'vitest'
import { A4_NORMAL } from '@/engine/layout/surface'
import { sceneGroups, scenePrimitives } from '@/engine/scene/Scene'
import { ScoreModel } from '../../models/ScoreModel'
import { INVISIBLES_AT_FIRST } from '../invisibles'
import { ScoreRenderer } from '../ScoreRenderer'
import { RULER_CLASS } from './drawRuler'

function setup({ on = true, paper = false, print = false } = {}) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const renderer = new ScoreRenderer(container)
  renderer.initialize(1200, 800)
  if (paper) renderer.setSurface(A4_NORMAL)
  if (print) renderer.setAudience('print')
  renderer.setInvisibles({ ...INVISIBLES_AT_FIRST, staffRulers: on })
  const model = new ScoreModel()
  model.addStaffBelow(0)
  const labels = () => sceneGroups(renderer.recordScene(() => renderer.renderScore(model.getScore())).scene, RULER_CLASS)
    .flatMap(g => scenePrimitives(g)).flatMap(p => (p.kind === 'text' ? [p.text] : []))
  return { container, renderer, model, labels }
}

describe('the staff rulers', () => {
  it('are off until asked for, and never print', () => {
    expect(setup({ on: false }).labels()).toEqual([])
    expect(setup({ print: true }).labels()).toEqual([])
  })

  it('show the space between two staves: the default', () => {
    expect(setup().labels()).toEqual(['6.5'])
  })

  it('on a page they add the way to its top, its bottom and its side', () => {
    expect(setup({ paper: true }).labels()).toHaveLength(4)
  })

  it('leave nothing behind when drawn twice, or switched off', () => {
    const { container, renderer, model, labels } = setup()
    labels(); labels()
    expect(container.querySelectorAll(`g.${RULER_CLASS}`)).toHaveLength(1)
    renderer.setInvisibles({ ...INVISIBLES_AT_FIRST, staffRulers: false })
    renderer.renderScore(model.getScore())
    expect(container.querySelectorAll(`g.${RULER_CLASS}`)).toHaveLength(0)
  })
})
