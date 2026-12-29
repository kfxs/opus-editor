/**
 * ⭐⭐ **THE INTERPOLATING WALK, FOR TECHNIQUE TEXT** — the expression's (`./dynamicWalk`), his call 2026-12-29:
 * technique text moves through the music *"like the expression"* (docs/plans/technique-text-plan.md T4b). ←/→ and a
 * drag move its INK, and once the ink reaches the next event of its lane the ANCHOR goes with it — invisibly: the
 * anchor takes the gap and the offset gives it back (`./markWalk`'s identity). `Ctrl+Shift+←/→` is the whole-stop
 * move, and both read the ONE candidate rule (`models/techniqueSlotOps.nextTechniqueSlot`).
 *
 * What differs from the expression is only what a stop IS — an event of the technique's own staff AND voice — and
 * what is left out, for now: ⛔ no jump to another staff on a drag (the expression's is exploratory), and ⛔ no wrap
 * across a system break (the arrows stop there; `Ctrl+Shift+←/→` crosses it).
 *
 * ⛔ The vertical is not in here: ↑/↓ and a drag's dy are a plain offset — a lane runs sideways.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import type { TechniqueSlotTarget } from '../../engine/models/techniqueSlotOps'
import { techniqueAddress } from '../../engine/models/techniqueSlotOps'
import { getTechniqueTextById, techniqueOffsetOf } from '../../engine/models/techniqueTextOps'
import { headCentreX } from '../../engine/ElementRegistry'
import { fracCompare } from '../../utils/fraction'
import type { MarkWalkPort } from './markWalk'
import { dragFrame, walkPress } from './markDrive'
import { withoutAnEntry } from './keyRun'

type Engine = Pick<MusicEngine, 'getScore' | 'getElementRegistry' | 'runBatch' | 'technique'>

/** The writes a port makes — a KEY press records (inside its one batch), a DRAG frame previews. */
interface Writes {
  reanchor(id: string, target: TechniqueSlotTarget): boolean
  nudge(id: string, dx: number, dy: number): boolean
  rebase(id: string, dx: number): boolean
}

/**
 * ⭐ **THE TECHNIQUE'S PORT** — where its stops are drawn and which writes move it; the arithmetic is `./markWalk`'s.
 * A stop's x is the drawn head of the event at that address in the technique's voice — the same point for the anchor
 * and every candidate, so the gap between two is honest. ⛔ No guessing: a stop not drawn answers null.
 */
function techniquePort(engine: Engine, id: string, write: Writes): MarkWalkPort {
  const registry = () => engine.getElementRegistry()
  const drawn = () => registry().getById(id)
  const stopX = (stop: TechniqueSlotTarget): number | null => {
    const mark = getTechniqueTextById(engine.getScore(), id)
    const staff = drawn()?.staff ?? 0
    const measure = engine.getScore().measures.find(m => m.number === stop.measure)
    const slot = measure?.slots.find(s => fracCompare(s.beat, stop.beat) === 0 && (s.voice ?? 0) === (mark?.voice ?? 0))
    const eventId = slot ? (slot.type === 'rest' ? slot.id : slot.notes[0]?.id) : undefined
    const el = eventId ? registry().getById(eventId) : undefined
    return el && (el.staff ?? 0) === staff ? headCentreX(el) : null
  }
  return {
    label: 'Technique',
    nextStop: direction => engine.technique.nextSlot(id, direction),
    stopX: stop => stopX(stop as TechniqueSlotTarget),
    anchorX: () => {
      const here = techniqueAddress(engine.getScore(), id)
      return here ? stopX(here) : null
    },
    staffSpacePx: () => {
      const el = drawn()
      return el ? registry().getStaffGeometry(el.measure ?? 0, el.staff ?? 0)?.lineSpacing ?? null : null
    },
    offsetX: () => techniqueOffsetOf(engine.getScore(), id)?.x ?? 0,
    reanchor: stop => write.reanchor(id, stop as TechniqueSlotTarget),
    nudge: (dx, dy) => write.nudge(id, dx, dy),
    rebase: dx => write.rebase(id, dx),
  }
}

/**
 * ⭐ **ONE HORIZONTAL ARROW PRESS** — nudge the ink by `dx` staff spaces and hand the anchor along if it arrived at
 * the next event. ONE undo entry for the whole press, crossing or not (the recording writes, inside one batch).
 * @returns true when the model changed.
 */
export function walkTechnique(engine: Engine, id: string, dx: number): boolean {
  if (dx === 0) return false
  const port = techniquePort(engine, id, {
    reanchor: (i, target) => engine.technique.stepKeepingOffset(i, target),
    nudge: (i, ddx, ddy) => engine.technique.nudge(i, ddx, ddy),
    rebase: (i, ddx) => engine.technique.rebaseOffset(i, ddx),
  })
  let moved = false
  engine.runBatch('Move technique', () => { moved = walkPress({ port, label: 'Move technique', runBatch: withoutAnEntry }, dx) })
  return moved
}

/**
 * ⭐ **ONE DRAG FRAME** — the same walk with the cursor's delta in PIXELS, both axes (dy a plain offset), no entry:
 * the drop commits once (`engine.technique.commitDrag`). ⛔ No latch — a technique is placed by eye, the
 * expression's call. @returns null when the technique is not drawn (no scale to convert pixels with), false when
 * the frame was refused (the page limit) — the caller then keeps its cursor anchor where it was.
 */
export function dragTechnique(engine: Engine, id: string, cursorX: number, dxPx: number, dyPx: number): boolean | null {
  const port = techniquePort(engine, id, {
    reanchor: (i, target) => engine.technique.previewStepKeepingOffset(i, target),
    nudge: (i, ddx, ddy) => engine.technique.previewNudge(i, ddx, ddy),
    rebase: (i, ddx) => engine.technique.previewRebase(i, ddx),
  })
  if (!port.staffSpacePx()) return null
  return dragFrame({ port, latch: false }, cursorX, dxPx, dyPx)?.moved ?? null
}
