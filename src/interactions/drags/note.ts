/**
 * The note/rest drag — **one press, two gestures, decided from the movement.** Vertical wins →
 * re-pitch. Horizontal wins → NOTE SPACING (docs/plans/note-spacing-plan.md §5), which is why a REST arms
 * this too: it has no pitch to drag, but it occupies a column exactly as a note does.
 *
 * ⭐ **The decision reads the SHAPE of the movement, ⛔ not its age.** Nothing happens until the
 * cursor leaves a small dead zone, so a click cannot nudge anything — and the gate is a DISTANCE
 * because a time gate can only answer "has the user committed to dragging", never "to what": under
 * one, a horizontal drag that wandered a staff step re-pitched the note on the first frame past
 * the threshold, in whichever direction the cursor happened to be.
 *
 * ⭐ **Once decided, the axis is FIXED for the rest of the press.** Re-deciding per frame would let
 * a curved drag re-pitch a note it had already started spacing — and both are real writes to the
 * score, not previews you can take back by moving the mouse elsewhere.
 *
 * ## The spacing half
 *
 * A space belongs to a COLUMN — a (measure, beat) — never to the grabbed note; for a fanned member
 * it is the member's own gap, not its group's (`MusicEngine.spacingColumnOf`, because the flat note
 * carries the SLOT's beat). The column follows the cursor and everything right of it slides along;
 * frames preview, the drop records one undo entry.
 *
 * - The leftward FLOOR is measured once, against the picture the user grabbed
 *   (`noteSpacingRoom`). Re-measuring per frame would judge the gesture against a score that is
 *   moving because of the gesture. ⛔ `null` = the last render cannot answer, and then the spacing
 *   half never arms: the column is not moved by a made-up amount.
 * - The scale is the grabbed note's OWN staff's line spacing, measured at the press. No zoom
 *   division: the coordinates are already layout px, the zoom transform undone.
 *
 * ## The pitch half
 *
 * The cursor gives a diatonic position — a LETTER, read on the note's OWN staff (its bar, its clef) and
 * stopping at the registry's A0…C8 clamp — and its alteration is whatever is in force
 * there: the bar's running accidental, else the KEY (`entryAlteration`, the rule click entry and
 * the arrow keys read). Without it, dragging a note in G major lands an F♮ wearing a natural nobody
 * asked for. ⚠️ Each change of pitch is written through `updateNote` as it happens — its own undo
 * entry — so the drop has nothing left to record for this half.
 *
 * ⚠️ The note is read through the ENGINE (`getNote`), ⛔ not a walk of a measure's notes: that walk
 * reads `slot.notes` and is blind to a FANNED MEMBER, which would leave the drag silently doing
 * nothing on exactly the notes that were made draggable.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import type { Fraction, Note } from '../../types/music'
import { dbg } from '../../utils/debug'
import { staffOf } from '../../utils/lanes'
import { formatPitch } from '../../utils/pitchSpelling'
import { samePitch } from '../../utils/pitchOrder'
import type { EditorState } from '../state/EditorState'
import { entryAlteration } from '../../engine/models/entryAlteration'
import { isGraceNote } from '../../engine/models/graceOps'
import { isBracketedGrace } from '../../engine/models/bracketedGraceOps'
import { DRAG_DISTANCE_THRESHOLD_PX, type DragHost, type Gesture } from './gesture'

/** What the horizontal half needs, captured at the press. */
interface SpacingGrab {
  measure: number
  beat: Fraction
  /** The space already there, as DRAWN at the press — the delta rides on top of it, and `units` says what to store. */
  baseline: number
  /** The leftward floor, drawn. */
  minSpace: number
  staffSpacePx: number
  units: ReturnType<MusicEngine['handSpaceIn']>
}

function grabSpacing(engine: MusicEngine, note: Note | undefined): SpacingGrab | null {
  if (!note) return null
  const column = engine.spacingColumnOf(note.id)
  if (!column) return null
  const room = engine.noteSpacingRoom(column.measure, column.beat, note.id)
  if (room === null) return null
  const stored = engine.getNoteSpacing(column.measure, column.beat)
  const units = engine.handSpaceIn(column.measure, stored)
  const baseline = units.drawn(stored)
  return {
    measure: column.measure,
    beat: column.beat,
    baseline,
    minSpace: baseline - room,
    units,
    staffSpacePx: engine.getElementRegistry().getStaffGeometry(note.measure, staffOf(note))?.lineSpacing ?? 10,
  }
}

/** A grabbed GRACE's — or BRACKETED grace's — offset at the press, and its staff's scale; null for
 *  anything else. Both have no column of their own: the horizontal drag offsets them. */
function grabGraceOffset(
  engine: MusicEngine, note: Note | undefined,
): { id: string; baseline: number; staffSpacePx: number; bracketed: boolean } | null {
  if (!note) return null
  const bracketed = isBracketedGrace(engine.getScore(), note.id)
  if (!bracketed && !isGraceNote(engine.getScore(), note.id)) return null
  return {
    id: note.id,
    bracketed,
    baseline: engine.getNoteOffset(note.id),
    staffSpacePx: engine.getElementRegistry().getStaffGeometry(note.measure, staffOf(note))?.lineSpacing ?? 10,
  }
}

/**
 * @param state The grabbed note is the SELECTED one — the press selected it — and is read from the
 *   selection on every frame, so a selection that goes away mid-press leaves the move to the
 *   controller.
 */
export function beginNoteDrag(
  host: DragHost, state: EditorState, engine: MusicEngine, noteId: string, x: number, y: number,
): Gesture {
  const grabbed = engine.getNote(noteId)
  /** A rest has nothing to re-pitch; its vertical drag is owned and does nothing. */
  const pitched = !!grabbed?.step
  const spacing = grabSpacing(engine, grabbed)
  const graceOffset = grabGraceOffset(engine, grabbed)
  let axis: 'undecided' | 'pitch' | 'spacing' = 'undecided'
  let spacingChanged = false
  let offsetChanged = false

  /** A GRACE has no column to space: its horizontal half is its OFFSET (his call, 2026-09-22). */
  const dragGraceOffset = (eng: MusicEngine, id: string, mx: number): void => {
    if (!graceOffset) return
    const to = graceOffset.baseline + (mx - x) / graceOffset.staffSpacePx
    if (graceOffset.bracketed ? eng.bracketed.previewOffset(id, to) : eng.grace.previewOffset(id, to)) {
      offsetChanged = true
      host.render.renderScore()
    }
  }

  const dragSpacing = (eng: MusicEngine, mx: number): void => {
    if (!spacing) return
    const dx = (mx - x) / spacing.staffSpacePx
    if (eng.previewNoteSpacing(spacing.measure, spacing.beat, spacing.units.stored(spacing.baseline + dx), spacing.units.stored(spacing.minSpace))) {
      spacingChanged = true
      host.render.renderScore()
    }
  }

  const dragPitch = (eng: MusicEngine, id: string, mx: number, my: number): void => {
    const note = eng.getNote(id)
    if (!note || note.isRest) return
    // ⭐ Read against the note's OWN bar and staff, ⛔ never `pixelToPosition`: that is the ENTRY
    // lookup, which re-decides the staff and the bar from the pointer — so a pointer nearer the staff
    // below (or the next system) was read in THEIR frame, and a drag past the bottom jumped back up
    // (A0 → G6). A drag never changes a note's staff or bar; the registry's A0…C8 clamp is the stop.
    const spelling = eng.getElementRegistry().pixelYToPitch(my, note.measure, mx, staffOf(note))
    if (!spelling) return
    const { step, octave } = spelling
    const alteration = entryAlteration(
      eng.getScore(), { measure: note.measure, beat: note.beat, staff: note.staff }, step, octave)
    const from = { step: note.step!, alteration: note.alteration, octave: note.octave! }
    if (samePitch({ step, alteration, octave }, from)) return
    dbg(`Drag pitch change | ${formatPitch(from)} -> ${formatPitch({ step, alteration, octave })}`)
    eng.updateNote(id, { step, alteration, octave })
    host.render.renderScore()
  }

  return {
    kind: 'note',

    move(eng, mx, my) {
      const id = state.selectedNoteId
      if (!id) return false
      if (axis === 'undecided') {
        const dx = mx - x
        const dy = my - y
        if (Math.hypot(dx, dy) < DRAG_DISTANCE_THRESHOLD_PX) return true // dead zone: still a click
        axis = Math.abs(dx) > Math.abs(dy) ? 'spacing' : 'pitch'
        dbg(`Note drag axis | ${axis} (dx:${dx.toFixed(1)} dy:${dy.toFixed(1)})`)
      }
      if (axis === 'spacing') {
        if (graceOffset) dragGraceOffset(eng, id, mx)
        else dragSpacing(eng, mx)
      }
      else if (pitched) dragPitch(eng, id, mx, my)
      return true
    },

    end() {
      const eng = host.getEngine()
      if (axis === 'spacing' && spacingChanged && eng && spacing) {
        eng.commitNoteSpacing()
        dbg(`Note spacing set | bar ${spacing.measure} beat ${spacing.beat.num}/${spacing.beat.den}`
          + ` → ${eng.getNoteSpacing(spacing.measure, spacing.beat)} ss`)
      }
      if (axis === 'spacing' && offsetChanged && eng && graceOffset) {
        if (graceOffset.bracketed) eng.bracketed.commitOffset()
        else eng.grace.commitOffset()
        dbg(`Grace offset set | ${graceOffset.id} → ${eng.getNoteOffset(graceOffset.id)} ss`)
      }
      host.release()
    },
  }
}
