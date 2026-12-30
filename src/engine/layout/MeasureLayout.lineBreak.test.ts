/** A line ends where the USER ended it (docs/plans/line-break-plan.md §3) — arithmetic only, no drawing. */
import { describe, it, expect } from 'vitest'
import { ScoreModel } from '../models/ScoreModel'
import { setLineBreakAfter } from '../models/lineBreakOps'
import { calculateMeasureWidths } from './MeasureLayout'
import { resolveSurface, SKETCH_CANVAS } from './surface'
import { resolveStaffClefs } from '@/utils/clefUtils'
import { barWidthKey, spacingPositionKey } from '../models/engravingOverrides'
import { STAFF_SPACE_PX } from '../models/staffSize'
import { fracCreate } from '@/utils/fraction'
import type { BarWidthOverride, LeadingSpaceOverride } from '@/types/music'
import type { ViewMode } from './layoutConfig'

const AVAILABLE = resolveSurface(SKETCH_CANVAS).contentWidthPx

function layout(bars: number, breaksAfter: number[], mode: ViewMode = 'wrapped') {
  const model = new ScoreModel()
  while (model.getScore().measures.length < bars) model.addMeasure()
  for (const bar of breaksAfter) setLineBreakAfter(model.getScore(), bar, true)
  const score = model.getScore()
  const clefs = new Map(score.staves!.map(s => [s.id as string | undefined, resolveStaffClefs(score, s.id)]))
  const widths = [...calculateMeasureWidths(score, clefs, { mode }).values()]
  const lines: number[][] = []
  for (const w of widths) (lines[w.lineNumber] ??= []).push(w.measureNumber)
  const widthOf = (line: number) => widths.filter(w => w.lineNumber === line).reduce((sum, w) => sum + w.finalWidth, 0)
  return { lines, widthOf }
}

describe('MeasureLayout — a line break made by hand', () => {
  it('starts a new line after the bar, and fills the line it ended', () => {
    const { lines, widthOf } = layout(4, [2])
    expect(lines).toEqual([[1, 2], [3, 4]])
    expect(widthOf(0)).toBeCloseTo(AVAILABLE, 6)
  })

  it('holds for one bar alone, and for breaks one after another', () => {
    const { lines, widthOf } = layout(4, [1, 2])
    expect(lines).toEqual([[1], [2], [3, 4]])
    expect(widthOf(0)).toBeCloseTo(AVAILABLE, 6)
  })

  it('leaves the automatic breaks alone where the music does not fit first', () => {
    const natural = layout(60, []).lines[0].length
    const { lines } = layout(60, [natural + 2])
    expect(lines[0]).toHaveLength(natural)
    expect(lines[1]).toEqual([natural + 1, natural + 2])
    expect(lines[2][0]).toBe(natural + 3)
  })

  it('changes nothing where the line ended anyway, or after the last bar', () => {
    const plain = layout(60, []).lines
    expect(layout(60, [plain[0].length]).lines).toEqual(plain)
    expect(layout(4, [4]).lines).toEqual([[1, 2, 3, 4]])
  })

  it('is ignored in linear view', () => {
    expect(layout(4, [2], 'linear').lines).toEqual([[1, 2, 3, 4]])
  })
})

describe('MeasureLayout — what the user widened stays widened after a break', () => {
  /** Four quarters a bar, so there is music to stretch; `edit` is the hand's own change. */
  const line = (edit: (model: ScoreModel, id: string) => void, broken = true) => {
    const model = new ScoreModel()
    while (model.getScore().measures.length < 24) model.addMeasure()
    for (let measure = 1; measure <= 24; measure++) {
      for (const beat of [0, 1, 2, 3]) model.addNote({ step: 'C', octave: 5, duration: 'q', measure, beat: fracCreate(beat, 1) })
    }
    const score = model.getScore()
    edit(model, score.measures[1].id)
    if (broken) setLineBreakAfter(score, 3, true)
    const clefs = new Map(score.staves!.map(s => [s.id as string | undefined, resolveStaffClefs(score, s.id)]))
    const widths = calculateMeasureWidths(score, clefs, { mode: 'wrapped' })
    return { widened: widths.get(2)!.finalWidth, neighbour: widths.get(3)!.finalWidth }
  }

  it('⭐ a bar made wider keeps its ratio to its neighbours, however few share the line', () => {
    const widen = (model: ScoreModel, id: string) => {
      model.getScore().engravingOverrides = { [barWidthKey(id)]: [{ kind: 'barWidth', stretch: 1.5 } as BarWidthOverride] }
    }
    // The music alone: what a bar spends on its barlines does not stretch.
    const plain = line(() => {})
    const added = ({ widened, neighbour }: { widened: number; neighbour: number }) => widened - neighbour
    expect(plain.widened).toBeCloseTo(plain.neighbour, 6)
    const full = line(widen, false)
    const short = line(widen)
    expect(added(full)).toBeGreaterThan(0)
    expect(added(short), 'more room on the short line, so more of it here too').toBeGreaterThan(added(full) * 1.2)
  })

  it('a space added inside a bar is spread with the short line too, like Sibelius', () => {
    const add = (model: ScoreModel, id: string) => {
      model.getScore().engravingOverrides = {
        [spacingPositionKey(id, fracCreate(2, 1))]: [{ kind: 'leadingSpace', space: 3 } as LeadingSpaceOverride],
      }
    }
    const added = ({ widened, neighbour }: { widened: number; neighbour: number }) => widened - neighbour
    expect(added(line(add, false))).toBeGreaterThan(3 * STAFF_SPACE_PX - 1e-6)
    expect(added(line(add))).toBeGreaterThan(added(line(add, false)) * 1.2)
  })
})
