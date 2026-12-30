/**
 * **ONE RULER'S INK** — a thin line with a filled arrowhead at each end and its length in the middle, in staff spaces
 * (docs/plans/rulers-plan.md §4). What it measures is the caller's: `./staffRulers`, `./markRuler`.
 *
 * ⛔ Not music: it never prints, takes no room, and no press lands on it.
 */
import type { DrawContext } from '@/engine/paint/DrawContext'
import { textFamily } from '@/engine/fonts/textFont'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { drawTextRun, measureTextRun } from '../painter/glyphPainter'
import type { Ruler } from './staffRulers'

export const RULER_CLASS = 'ruler'

/** Changeable rows, in staff spaces. Measured off Sibelius 2020 by the pixel, except where they say otherwise. */
export const RULER_STYLE = {
  /** The layout marks' blue, his choice for that family (`LINE_BREAK_MARK_STYLE`). */
  color: '#6352D1',
  thickness: 0.1,
  dash: 0.25,
  /** ⭐ Filled: his pick, 2026-12-30 (*"i think we can do filled arrow"*). Sibelius's are open. */
  arrow: { length: 0.65, width: 0.44 },
  /** How far left of the music the rulers stand, where the page has the room. */
  away: 3,
  /** …and how far from a mark its own stands (1.85 on Sibelius's product page). */
  awayFromMark: 1.85,
  number: {
    /** The em, and the height of its figures as a share of it. */
    size: 1.6, digits: 0.7,
    /** The em of a mark's: figures 0.95 tall, off Sibelius's product page. */
    ofMark: 1.35,
    /** …and never more than this share of the strip it stands in, so a narrow margin gets a smaller number. */
    ofStrip: 0.6,
    /** The most of the strip's width a number may take. */
    widest: 0.85,
    /** The white between the figures and the line. */
    gap: 0.3,
  },
  /** From the measured edge to the ruler. */
  witness: { color: '#B1B1B1', thickness: 0.08, dash: 0.5, gap: 0.55 },
}

/** Its length in FULL-SIZE staff spaces — one unit for the whole page, whatever a staff's own size. */
export function rulerLabel(ruler: Pick<Ruler, 'from' | 'to'>): string {
  return String(Math.round((ruler.to - ruler.from) / STAFF_SPACE_PX * 10) / 10)
}

const px = (spaces: number): number => spaces * STAFF_SPACE_PX

export function drawRuler(ctx: DrawContext, ruler: Ruler): void {
  const { color, thickness, dash, arrow, number, witness } = RULER_STYLE
  const { axis, from, to, at } = ruler
  const upright = axis === 'vertical'
  /** A point `along` the ruler and `across` it. */
  const point = (along: number, across: number) => (upright ? [across, along] : [along, across]) as [number, number]

  ctx.openGroup(RULER_CLASS)
  ctx.save()

  ctx.setLineWidth(px(witness.thickness))
  ctx.setStrokeStyle(witness.color)
  ctx.setLineDash([px(witness.dash), px(witness.dash)])
  for (const edge of ruler.witness ?? []) {
    const inward = Math.sign(edge.to - at)
    stroke(ctx, point(edge.at, edge.to - inward * px(witness.gap)), point(edge.at, at - inward * px(arrow.width)))
  }

  const text = rulerLabel(ruler)
  const room = ruler.strip?.width ?? Infinity
  const fontAt = (size: number) => ({ family: textFamily('regular'), sizePt: size * 0.75 })
  const usual = Math.min(px(ruler.ofMark ? number.ofMark : number.size), room * number.ofStrip)
  const usualWidth = measureTextRun('Ruler.number', text, fontAt(usual)).width
  // A long number (12.5) in a narrow strip is set smaller still, ⛔ never over the music.
  const fit = usualWidth > 0 ? Math.min(1, room * number.widest / usualWidth) : 1
  const [size, width, font] = [usual * fit, usualWidth * fit, fontAt(usual * fit)]
  const digits = size * number.digits
  const middle = (from + to) / 2
  const inLine = (upright ? digits : width) / 2 + px(number.gap)
  const beside = ruler.ofMark === true && middle - inLine < from + px(arrow.length)
  const half = beside ? 0 : inLine
  // Beside, it stands on the side away from the mark.
  const outward = at > (ruler.witness?.[0]?.to ?? at) ? 1 : -1

  ctx.setLineWidth(px(thickness))
  ctx.setStrokeStyle(color)
  ctx.setFillStyle(color)
  ctx.setLineDash(ruler.byHand ? [] : [px(dash), px(dash)])
  // ⭐ A distance too short for all of it gives up its line first, then its arrowheads; the number always stands.
  const head = Math.min(px(arrow.length), middle - half - from)
  if (middle - half > from + head) {
    stroke(ctx, point(from + head, at), point(middle - half, at))
    stroke(ctx, point(to - head, at), point(middle + half, at))
  }
  ctx.setLineDash([])
  if (head > 0) {
    for (const [tip, back] of [[from, from + head], [to, to - head]]) {
      ctx.beginPath()
      ctx.moveTo(...point(tip, at))
      ctx.lineTo(...point(back, at - px(arrow.width) / 2))
      ctx.lineTo(...point(back, at + px(arrow.width) / 2))
      ctx.closePath()
      ctx.fill()
    }
  }

  const centre = point(middle, beside ? at + outward * (px(arrow.width / 2 + number.gap) + width / 2) : at)
  drawTextRun(ctx, 'Ruler.number', text, centre[0] - width / 2, centre[1] + digits / 2, font)

  ctx.restore()
  ctx.closeGroup()
}

function stroke(ctx: DrawContext, a: [number, number], b: [number, number]): void {
  ctx.beginPath()
  ctx.moveTo(...a)
  ctx.lineTo(...b)
  ctx.stroke()
}
