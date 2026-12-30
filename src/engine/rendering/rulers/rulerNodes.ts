/**
 * **RULERS AS ONE NODE**, for the highlight layer: what follows the selection, or a mark being dragged, is drawn over the
 * page and taken off again with no render. The ink is `./drawRuler`'s own.
 */
import { SvgPainter } from '../painter/SvgPainter'
import { drawRuler } from './drawRuler'
import type { Ruler } from './staffRulers'

export function rulerNodes(rulers: readonly Ruler[]): SVGGElement {
  const painter = new SvgPainter(document.createElement('div'))
  const all = painter.openGroup('mark-rulers')
  for (const ruler of rulers) drawRuler(painter, ruler)
  painter.closeGroup()
  // A press goes through to the music.
  all.style.pointerEvents = 'none'
  return all
}
