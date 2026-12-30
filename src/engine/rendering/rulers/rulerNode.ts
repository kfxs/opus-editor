/**
 * **A RULER AS A NODE**, for the highlight layer: what follows the selection is drawn over the page and taken off again,
 * with no render. The ink is `./drawRuler`'s own.
 */
import { SvgPainter } from '../painter/SvgPainter'
import { drawRuler, RULER_CLASS } from './drawRuler'
import type { Ruler } from './staffRulers'

export function rulerNode(ruler: Ruler): SVGGElement {
  const holder = document.createElement('div')
  drawRuler(new SvgPainter(holder), ruler)
  const node = holder.querySelector<SVGGElement>(`g.${RULER_CLASS}`)!
  // A press goes through to the music.
  node.style.pointerEvents = 'none'
  return node
}
