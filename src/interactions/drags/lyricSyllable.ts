/**
 * ⭐ **DRAGGING A SYLLABLE** (docs/plans/lyrics-plan.md L4): its ink follows the hand, a plain offset both ways. ⛔ It never
 * changes note, unlike an expression: which note a syllable is sung on is the text itself, so that is a key of its
 * own (`Space` / `Shift+Space`). Each frame writes with no undo entry and renders; the drop records ONE.
 */
import { dbg } from '../../utils/debug'
import { DRAG_DISTANCE_THRESHOLD_PX, type DragHost, type Gesture } from './gesture'

/** ⛔ null = it is not drawn — the press stays a plain selection. */
export function beginSyllableDrag(host: DragHost, id: string, press: { x: number; y: number }): Gesture | null {
  const registry = host.getEngine()?.getElementRegistry()
  const drawn = registry?.getById(id)
  const space = drawn && registry?.getStaffGeometry(drawn.measure ?? 0, drawn.staff ?? 0)?.lineSpacing
  if (!space) return null
  // Measured from the last ACCEPTED frame: one refused at the page's edge does not make the word jump later.
  let last = press
  let live = false
  let changed = false
  return {
    kind: 'lyricSyllable',
    move(engine, x, y) {
      if (!live && Math.hypot(x - press.x, y - press.y) < DRAG_DISTANCE_THRESHOLD_PX) return false
      live = true
      if (engine.lyric.previewNudge(id, (x - last.x) / space, (y - last.y) / space)) {
        last = { x, y }
        changed = true
        host.render.renderScore()
      }
      return true
    },
    end() {
      const engine = host.getEngine()
      if (engine && changed) {
        engine.lyric.commitDrag()
        dbg(`Syllable moved | offset ${JSON.stringify(engine.lyric.offsetOf(id))} sp`)
      }
      host.release()
    },
  }
}
