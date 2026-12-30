/**
 * **THE RULERS OF A RENDER** — what this page has to measure, collected for `./staffRulers`, and drawn
 * (docs/plans/rulers-plan.md). The last ink of the page: it is about the picture, never part of it.
 */
import type { StaffSpacingLayout } from '@/engine/layout/layoutConfig'
import type { SurfaceMetrics } from '@/engine/layout/surface'
import type { Rect } from '@/engine/ViewportModel'
import type { RenderAudience } from '../hiddenElements'
import { pageOriginPx } from '../PagePass'
import type { RenderPass } from '../RenderPass'
import { drawRuler, RULER_STYLE } from './drawRuler'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { staffRulers, type RuledStaff, type Ruler, type Sheet } from './staffRulers'

/** What it needs of a `MeasurePlacement`. */
interface OpeningBar {
  measureNumber: number
  staffIndex: number
  isFirstInLine: boolean
  line: number
  x: number
}

export interface RuledPage {
  spacing: StaffSpacingLayout
  surface: SurfaceMetrics
  /** What a system's start signs take, left of its staves. */
  startSignsPx: number
  /** Only what is near the screen is drawn; null draws all. */
  window: Rect | null
}

export function renderStaffRulers(pass: RenderPass, placements: readonly OpeningBar[], page: RuledPage, audience: RenderAudience): void {
  if (audience === 'print') return
  const { spacing, surface, startSignsPx, window } = page

  const staves: RuledStaff[] = placements.filter(p => p.isFirstInLine).flatMap(({ measureNumber, staffIndex, line, x }) => {
    const lines = pass.elementRegistry.getStaffGeometry(measureNumber, staffIndex)?.lineYPositions
    return lines ? [{
      line, staff: staffIndex, top: lines[0], bottom: lines[4], left: x,
      spaceSetByHand: spacing.spaceSetByHand[line]?.[staffIndex] ?? false,
    }] : []
  })

  const sheetOf = (line: number): Sheet => {
    const number = spacing.pageOfLine[line] ?? 0
    const origin = pageOriginPx(surface, number)
    return {
      left: origin.x,
      musicLeft: spacing.lineLeftPx[line] - startSignsPx,
      paper: surface.heightPx === null ? null : { page: number, top: origin.y, bottom: origin.y + surface.heightPx },
    }
  }

  for (const ruler of staffRulers(staves, sheetOf, RULER_STYLE.away * STAFF_SPACE_PX)) {
    if (!window || touches(ruler, window)) drawRuler(pass.context, ruler)
  }
}

function touches({ axis, from, to, at }: Ruler, { x, y, width, height }: Rect): boolean {
  const [along, across] = axis === 'vertical' ? [[y, y + height], [x, x + width]] : [[x, x + width], [y, y + height]]
  return to >= along[0] && from <= along[1] && at >= across[0] && at <= across[1]
}
