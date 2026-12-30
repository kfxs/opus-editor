/**
 * ⭐ **THE LINE BREAK'S ICON** — a return arrow above the top staff, at the barline the line was ended on
 * (docs/plans/line-break-plan.md §4). Our own drawing: SMuFL has no glyph for it.
 *
 * ⚠️ It is not music: it never prints, takes no room in the spacing and pushes no other mark. It stands wherever a
 * break is STORED, acting or not — linear view and the score's last bar included — or it could not be removed there.
 */
import type { Score } from '@/types/music'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { BARLINE_BOX_STRADDLE_PX } from '@/engine/layout/barlineSign'
import type { RenderPass } from '../RenderPass'
import type { RenderAudience } from '../hiddenElements'

export const LINE_BREAK_MARK_CLASS = 'linebreakmark'

/** The class and id of one break's group — how the highlight finds its ink again. */
export const lineBreakMarkId = (breakId: string): string => `linebreak-${breakId}`

/** Changeable rows, in staff spaces. Place and colour are Sibelius's, measured off a screenshot of it
 *  (`reference/line-break/`); the shape is his pick of five, 2026-12-30: *"C thin solid arrow"*, and so is the size:
 *  taller than Sibelius's 1.3, because a thin arrow reads smaller (*"should be biguer"*), its shaft kept short. */
export const LINE_BREAK_MARK_STYLE = {
  /** Its blue — his choice, 2026-12-30: *"i prefer blue like sibelius"*. */
  color: '#6352D1',
  width: 1.6,
  height: 1.8,
  /** The arrow's foot above the staff's top line. */
  above: 3.2,
  /** How far its right edge stands past the barline. */
  pastBarline: 0.3,
  thickness: 0.21,
  /** The bend's OUTER radius. */
  bend: 0.56,
  /** The arrowhead: how long, how tall, and how much its corners are softened. */
  headLength: 0.74,
  headHeight: 0.94,
  headSoftness: 0.1,
}

type Point = readonly [x: number, y: number]
/** One step of the outline: a straight line, or a curve with its two control points. */
type Step = readonly [Point] | readonly [Point, Point, Point]

/**
 * The arrow's outline, clockwise from the stem's top left — in spaces from its box's top-left corner. ⭐ ONE closed
 * shape, never a stroke plus a head: no seam can show, and one fill recolours it.
 */
function arrowOutline(): { start: Point; steps: Step[] } {
  const { width: right, height, thickness: t, bend, headLength, headHeight, headSoftness } = LINE_BREAK_MARK_STYLE
  const shaft = height - headHeight / 2
  const [over, under] = [shaft - t / 2, shaft + t / 2]
  const left = right - t
  const inner = bend - t
  const foot: Point = [headLength, height]
  const tip: Point = [0, shaft]
  const crown: Point = [headLength, height - headHeight]
  return {
    start: [left, t / 2],
    steps: [
      [[left, -t / 6], [right, -t / 6], [right, t / 2]], // the stem's round end
      [[right, under - bend]],
      quarterTurn([right, under - bend], [right, under], [right - bend, under]),
      [[headLength, under]],
      ...softened([headLength, under], foot, tip, headSoftness),
      ...softened(foot, tip, crown, headSoftness),
      ...softened(tip, crown, [headLength, over], headSoftness),
      [[headLength, over]],
      [[left - inner, over]],
      quarterTurn([left - inner, over], [left, over], [left, over - inner]),
    ],
  }
}

const between = (a: Point, b: Point, share: number): Point => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]

/** A quarter circle from one side of a square corner to the other. */
function quarterTurn(from: Point, corner: Point, to: Point): Step {
  const circle = 0.5523
  return [between(from, corner, circle), between(to, corner, circle), to]
}

/** Into a corner and out of it, cut `by` short on each side and curved between. */
function softened(before: Point, corner: Point, after: Point, by: number): Step[] {
  const toward = (p: Point) => between(corner, p, by / Math.hypot(p[0] - corner[0], p[1] - corner[1]))
  return [[toward(before)], [corner, corner, toward(after)]]
}

/** Draw every stored break whose bar is on the page, and register each one's box for the press. */
export function renderLineBreakMarks(pass: RenderPass, score: Score, audience: RenderAudience): void {
  if (audience === 'print' || !score.layout?.breaks) return
  const registry = pass.elementRegistry
  const barlines = registry.getByType('barline')
  for (const { id, measureId } of score.layout.breaks) {
    const measure = score.measures.find(m => m.id === measureId)?.number
    if (measure === undefined || !registry.isPainted(measure, 0)) continue
    // ⭐ Read off what this render registered for the bar: page space already, whatever the staff's size.
    const barline = barlines.find(el => el.measure === measure && (el.staff ?? 0) === 0)?.bbox
    const topLine = registry.getStaffGeometry(measure, 0)?.lineYPositions[0]
    if (!barline || topLine === undefined) continue

    const { width, height, above, pastBarline, color } = LINE_BREAK_MARK_STYLE
    const boundary = barline.x + barline.width - BARLINE_BOX_STRADDLE_PX
    const box = {
      x: boundary + (pastBarline - width) * STAFF_SPACE_PX,
      y: topLine - (above + height) * STAFF_SPACE_PX,
      width: width * STAFF_SPACE_PX,
      height: height * STAFF_SPACE_PX,
    }
    paintArrow(pass.context, id, box, color)
    registry.add({ type: 'lineBreak', id, measure, staff: 0, bbox: box })
  }
}

function paintArrow(ctx: RenderPass['context'], id: string, at: { x: number; y: number }, color: string): void {
  ctx.openGroup(LINE_BREAK_MARK_CLASS, lineBreakMarkId(id))
  ctx.save()
  ctx.setFillStyle(color)
  ctx.beginPath()
  const { start, steps } = arrowOutline()
  const px = ([x, y]: Point) => [at.x + x * STAFF_SPACE_PX, at.y + y * STAFF_SPACE_PX] as const
  ctx.moveTo(...px(start))
  for (const step of steps) {
    if (step.length === 1) ctx.lineTo(...px(step[0]))
    else ctx.bezierCurveTo(...px(step[0]), ...px(step[1]), ...px(step[2]))
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.closeGroup()
}
