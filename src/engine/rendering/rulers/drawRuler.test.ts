/** One ruler's ink, as values. */
import { describe, expect, it } from 'vitest'
import { SceneRecorder } from '@/engine/scene/SceneRecorder'
import { sceneGroups, scenePrimitives } from '@/engine/scene/Scene'
import { drawRuler, RULER_CLASS, rulerLabel } from './drawRuler'
import type { Ruler } from './staffRulers'

const ruler = (more: Partial<Ruler> = {}): Ruler => ({ axis: 'vertical', from: 100, to: 200, at: 50, byHand: false, ...more })
const kinds = (r: Ruler) => {
  const recorder = new SceneRecorder()
  drawRuler(recorder, r)
  return sceneGroups(recorder.scene, RULER_CLASS).flatMap(g => scenePrimitives(g)).map(p => p.kind)
}

describe('rulerLabel', () => {
  it.each([[0, 65, '6.5'], [0, 120, '12'], [0, 66.66, '6.7']])('%s to %s px reads %s', (from, to, text) => {
    expect(rulerLabel({ from, to })).toBe(text)
  })
})

describe('drawRuler', () => {
  it('draws two half lines, two filled heads and one number', () => {
    const drawn = kinds(ruler())
    expect(drawn.filter(k => k === 'text')).toHaveLength(1)
    expect(drawn.length).toBe(5)
  })
  it('gives up its line, then its heads, but never its number, when the distance is short', () => {
    expect(kinds(ruler({ to: 125 })).length).toBe(3)
    expect(kinds(ruler({ to: 108 }))).toEqual(['text'])
  })
  it('keeps its line and heads in a short distance when the number stands beside it', () => {
    expect(kinds(ruler({ to: 120, ofMark: true })).length).toBe(5)
  })
})
