/**
 * ⭐ **DRAGGING TECHNIQUE TEXT** (docs/plans/technique-text-plan.md T4b) — the expression's drag, his call 2026-12-29:
 * the ink follows the hand and, once it reaches the next event of its lane, the ANCHOR comes along
 * (`../walks/techniqueWalk.dragTechnique`) — so a technique dragged far away belongs to the note it was dropped near,
 * and the arrows and the mouse leave the model in the same state after the same journey. dy is a plain offset.
 * Each frame writes with no undo entry and renders; the drop records ONE entry (`engine.technique.commitDrag`).
 *
 * ⚠️ A frame is a full render — technique text has no preview family of its own yet (`bodyDrag` needs one).
 */
import { dbg } from '../../utils/debug'
import { dragTechnique } from '../walks/techniqueWalk'
import { DRAG_DISTANCE_THRESHOLD_PX, type DragHost, type Gesture } from './gesture'

/** ⛔ null = the technique is not drawn — the press stays a plain selection. */
export function beginTechniqueDrag(host: DragHost, id: string, press: { x: number; y: number }): Gesture | null {
  const engine = host.getEngine()
  if (!engine || !engine.getElementRegistry().getById(id)) return null
  // The cursor point the last ACCEPTED frame was measured from — a refused frame keeps it, so the gesture
  // re-synchronises when the hand comes back instead of the mark jumping by a distance it never travelled.
  let last = press
  let live = false
  let changed = false

  return {
    kind: 'techniqueText',

    move(eng, x, y) {
      // A press that has not yet travelled is still a click (it selected the technique).
      if (!live && Math.hypot(x - press.x, y - press.y) < DRAG_DISTANCE_THRESHOLD_PX) return false
      live = true
      const moved = dragTechnique(eng, id, x, x - last.x, y - last.y)
      if (moved) {
        last = { x, y }
        changed = true
        host.render.renderScore()
      }
      return true
    },

    end() {
      const eng = host.getEngine()
      if (eng && changed) {
        eng.technique.commitDrag()
        dbg(`Technique moved | offset ${JSON.stringify(eng.technique.offsetOf(id))} sp`)
      }
      host.release()
    },
  }
}
