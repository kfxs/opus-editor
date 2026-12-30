// @vitest-environment jsdom
/** The LINE BREAK's icon, read off the scene: where it stands, and who never sees it. */
import { describe, it, expect } from 'vitest'
import { ScoreModel } from '../../models/ScoreModel'
import { setLineBreakAfter } from '../../models/lineBreakOps'
import { sceneGroups, scenePrimitives } from '@/engine/scene/Scene'
import { BARLINE_BOX_STRADDLE_PX } from '@/engine/layout/barlineSign'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { ScoreRenderer } from '../ScoreRenderer'
import { LINE_BREAK_MARK_CLASS, LINE_BREAK_MARK_STYLE as STYLE } from './lineBreakMark'

function render({ after = [2], view = 'wrapped' as 'wrapped' | 'linear', print = false } = {}) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const renderer = new ScoreRenderer(container)
  renderer.initialize(1200, 800)
  renderer.setViewMode(view)
  if (print) renderer.setAudience('print')
  const model = new ScoreModel()
  for (let i = 1; i < 4; i++) model.addMeasure()
  for (const bar of after) setLineBreakAfter(model.getScore(), bar, true)
  const { scene } = renderer.recordScene(() => renderer.renderScore(model.getScore()))
  return { registry: renderer.getElementRegistry(), marks: sceneGroups(scene, LINE_BREAK_MARK_CLASS) }
}

describe('the line break icon', () => {
  it('stands above the top staff at the barline the line ends on', () => {
    const { registry, marks } = render()
    expect(marks).toHaveLength(1)
    const [arrow] = scenePrimitives(marks[0])
    if (arrow.kind !== 'path') throw new Error('the arrow is one filled path')
    expect(arrow.style.fill).toBe(STYLE.color)
    const points = arrow.ops.flatMap(op => op.op === 'closePath' ? [] : [{ x: op.x, y: op.y }])

    const line = registry.getByType('barline').find(b => b.measure === 2)!.bbox
    const boundary = line.x + line.width - BARLINE_BOX_STRADDLE_PX
    expect(Math.max(...points.map(p => p.x))).toBeCloseTo(boundary + STYLE.pastBarline * STAFF_SPACE_PX, 3)
    const top = registry.getStaffGeometry(2, 0)!.lineYPositions[0]
    // …its foot, which the head's softened corner stops just short of.
    const foot = Math.max(...points.map(p => p.y))
    expect(top - STYLE.above * STAFF_SPACE_PX - foot).toBeGreaterThanOrEqual(0)
    expect(top - STYLE.above * STAFF_SPACE_PX - foot).toBeLessThan(STYLE.headSoftness * STAFF_SPACE_PX)
  })

  it('registers the box it was drawn in, by the break’s id', () => {
    const { registry, marks } = render()
    const [box] = registry.getByType('lineBreak')
    expect(marks[0].id).toContain(box.id!)
    expect(box.measure).toBe(2)
    expect(box.bbox.width).toBeCloseTo(STYLE.width * STAFF_SPACE_PX, 3)
  })

  it('shows a break that is not acting: the last bar’s, and any in linear view', () => {
    expect(render({ after: [4] }).marks).toHaveLength(1)
    expect(render({ view: 'linear' }).marks).toHaveLength(1)
  })

  it('⛔ never prints, and draws nothing without a break', () => {
    expect(render({ print: true }).marks).toHaveLength(0)
    expect(render({ after: [] }).marks).toHaveLength(0)
  })
})
