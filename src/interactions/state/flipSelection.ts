/**
 * ⭐ **WHAT `x` FLIPS** — the whole answer to one key, in one table.
 *
 * A module of its own, not a seventh `if` in `shortcutWiring`, per CLAUDE.md's rule: what was there
 * had grown to a chain of six per-kind branches (slur, hairpin, trill, tie, tuplet, articulation)
 * ending in the note-stem fallback, and the ottava would have been the seventh. **A slice too thin
 * to be logic is still a slice** — so the family gets a table ({@link FLIP_ELEMENT}) and a ROW,
 * and the controller keeps one delegating line.
 *
 * ⭐⭐ **The chain was never a chain.** `selectedElement` holds exactly ONE element
 * (`interactions/state/EditorState.ts` — "selecting IS clearing"), so six ordered `selectedOf(state, …)`
 * questions could only ever have one yes. Written as a lookup on `.kind` there is no order left to
 * get wrong, which is what {@link EditorState.selectedOf}'s own doc-comment recommends for a
 * dispatch. ⚠️ What DOES stay ordered is the tail: the articulation branch reads the multi-select
 * (`selectedItems`, which rides alongside a selected element) and the stem is the fallback for
 * "nothing else answered", so those two must be tried after the table and in that order.
 *
 * ## What "flip" means is not the same thing in every row, deliberately
 *
 *  - a SIDE (slur, trill, tie, tuplet, articulation, stem): which side of the staff the mark sits,
 *    nothing about what it means;
 *  - a MEANING (hairpin `cresc` ↔ `dim`, ottava `8va` ↔ `8vb`): the mark says something else
 *    afterwards, and the ottava's row is the only one that changes what the music SOUNDS.
 *
 * ⛔ That is not an inconsistency to tidy into two keys. `x` is "turn the selected thing around",
 * and for a wedge or an octave line there is only one thing anyone would ever want one key for
 * (his call for the hairpin, 2026-08-12; for the ottava, 2026-08-17).
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import { stemFlipTargets } from '../../engine/models/stemOps'
import type { EditorState, SelectedElement } from './EditorState'
import { selectedArticulationNoteIds, selectedNoteIds } from './selection'

/** The kinds `x` answers for — every other member of {@link SelectedElement} has no two sides. */
type FlippableKind =
  | 'slur' | 'hairpin' | 'dynamic' | 'trill' | 'ottava' | 'tie' | 'tuplet' | 'beamGroup' | 'glyphMark' | 'techniqueText'

/**
 * ONE ROW PER FLIPPABLE ELEMENT. A new kind that can be turned around adds a row here and nothing
 * else; a kind that cannot is simply absent, which is why this is a partial map and not a total one
 * over {@link SelectedElement} (a `measureRange` has no other side).
 *
 * ⚠️ Each row calls a MusicEngine method that already exists and already records its own undo entry
 * — nothing about flipping is invented here.
 */
const FLIP_ELEMENT: {
  [K in FlippableKind]: (engine: MusicEngine, element: Extract<SelectedElement, { kind: K }>) => void
} = {
  // A slur flips SIDE — above ↔ below.
  slur: (engine, el) => engine.slur.flipSlur(el.id),
  // ⭐⭐ A hairpin flips its LANE — above the staff ↔ below it — like every other row here.
  //
  // 🚨 **It used to flip the TYPE** (`<` ↔ `>`), his call of 2026-08-12, on the reasoning that *"a
  // wedge's side is `placement`, shared with every dynamic on its line and impossible to move
  // alone, while `<` vs `>` is the only thing about a wedge you would ever want one key for"*.
  // Both halves of that have since stopped being true, which is why this changed rather than being
  // tidied: a wedge's side moves alone perfectly well (the body drag has done it since 2026-08-20,
  // `hairpinWalk.flipPlacement`, from his *"we can draw a hairpin up or down the staff"*), and the
  // type now has its own instrument — the Properties dropdown, built the same day this changed. So
  // the key that had the type only because nothing else did gives it back and takes the side, which
  // is what `x` means everywhere else in this table.
  //
  // ⚠️ The translation drops the VERTICAL offsets and keeps the horizontal — the drag's rule, stated
  // once in `hairpinOps.flipHairpinPlacement`. A CONTENT edit, hence the undo entry it commits.
  hairpin: (engine, el) => engine.hairpin.flipHairpinPlacement(el.id),
  // ⭐⭐ …and a DYNAMIC flips the same lane — his ask, 2026-08-22: *"now we have to do the same with
  // expression"*. A level and an expression WORD are one object in the model (`utils/dynamics` splits
  // the text, nothing else does), so this row moves either.
  //
  // 🚨 `Dynamic.placement` rendered but had no instrument at all — the trill's own argument for this
  // key: *"a field with no way to set it is a dead field"*. Same rule about the offsets as the wedge
  // above, stated once in `dynamicOps.flipDynamicPlacement`.
  dynamic: (engine, el) => engine.dynamic.flipDynamicPlacement(el.id),
  // ⭐ A trill flips its SIDE, and unlike the hairpin above it really is a side: `placement` is the
  // trill's own field and it shares no line with anything (a trill is not a baseline family), so
  // moving it moves nothing else. `below` is the multi-voice case (docs/plans/trill-plan.md §1 rule 2),
  // which is exactly when a user reaches for this key.
  trill: (engine, el) => engine.trill.toggleTrillPlacement(el.id),
  // ⭐⭐ An OTTAVA flips its DIRECTION — 8va ↔ 8vb, 15ma ↔ 15mb (his request, 2026-08-17: *"we should
  // use shortcut x to switch 8va to 8vb when selected"*). The hairpin's kind of flip, one degree
  // stronger: `shift` is what the covered notes SOUND, so this is the only row on the table that
  // moves the music rather than the ink. The sign is NEGATED, so the distance survives the flip.
  ottava: (engine, el) => engine.ottava.toggleOttavaDirection(el.id),
  // A tie flips its curve direction (up ↔ below), staying notehead-anchored. ⚠️ Keyed by the note it
  // comes FROM, not by an id of its own — a tie is a relation between two notes.
  tie: (engine, el) => engine.tie.flipTie(el.fromNoteId),
  // A tuplet flips its bracket/number side (above ↔ below).
  tuplet: (engine, el) => engine.tuplet.flip(el.id),
  // ⭐ A BEAM flips its GROUP's stems — exactly what `x` does on a note of the group (his ask, 2026-09-28: *"the same
  //   rule that if a note of the group is selected"*): the stems turn and the beam goes to the other side. Its hand
  //   offset is stored RELATIVE to the stems (`BeamOffsetOverride`), so a pushed or tilted beam keeps its shape. The
  //   anchor keeps its id, so the beam stays selected through the flip.
  beamGroup: (engine, el) => { engine.flipStemDirection(el.noteId) },
  // ⭐ A user SYMBOL flips SIDE — above the staff ↔ below it (docs/plans/symbol-plan.md P3).
  glyphMark: (engine, el) => { engine.glyphMark.flip(el.id) },
  // ⭐ TECHNIQUE TEXT flips side too — always above to start, the user decides (his call, technique plan §5 b).
  techniqueText: (engine, el) => { engine.technique.flip(el.id) },
}

/**
 * Flip whatever is selected: the element in {@link FLIP_ELEMENT}, else every selected articulation,
 * else the stem of every selected note.
 *
 * ⚠️ DECLINES — returns false without touching the score — when nothing selected has two sides. The
 * caller must not repaint on a false: `x` with an empty selection is a key that did nothing, and a
 * render to show no change is the reflex `feedback_think_before_rendering` names.
 *
 * @returns true if something was flipped (the caller then re-renders).
 */
export function flipSelection(state: EditorState, engine: MusicEngine): boolean {
  const element = state.selectedElement
  if (element && element.kind in FLIP_ELEMENT) {
    const flip = FLIP_ELEMENT[element.kind as FlippableKind] as (e: MusicEngine, el: SelectedElement) => void
    flip(engine, element)
    return true
  }

  // The MULTI-select tail: articulations live in `selectedItems`, not in `selectedElement`, so they
  // are asked after the table rather than in it — and every selected group flips as ONE undoable
  // action, because "flip these" is one gesture however many notes it lands on.
  const articulationNoteIds = selectedArticulationNoteIds(state.selectedItems.values())
  if (articulationNoteIds.length) {
    engine.runBatch(`Flip articulations on ${articulationNoteIds.length} note(s)`, () => {
      for (const noteId of articulationNoteIds) engine.flipArticulation(noteId)
    })
    return true
  }

  // …and the fallback that gives the key its name: with plain notes selected, `x` flips their stems.
  // ⭐ EVERY selected note, as one undoable action — his report, 2026-09-21: *"i select all that
  //   notes, and hit X but only the first is flipping"*. This used to read `selectedNoteId` alone,
  //   the selection's ANCHOR. Each beam group is turned once however many of its notes are selected
  //   (`models/stemOps.stemFlipTargets`); the anchor is still the answer when it is all there is.
  // ⭐ GRACES flip their GROUP's stems (P6) — a grace's direction is its group's, not its own — and
  //    the other notes flip as before, all in ONE undo entry.
  const allIds = selectedNoteIds(state.selectedItems.values())
  const graceIds = allIds.filter(id => engine.isGraceNote(id))
  if (graceIds.length) {
    const others = allIds.filter(id => !graceIds.includes(id))
    return engine.runBatch('Flip stems', () => {
      engine.grace.flipGraceStems(graceIds)
      for (const noteId of stemFlipTargets(engine.getScore(), others)) engine.flipStemDirection(noteId)
    })
  }
  const noteIds = allIds
  if (noteIds.length > 1) {
    const targets = stemFlipTargets(engine.getScore(), noteIds)
    return engine.runBatch(`Flip ${targets.length} stem(s)`, () => {
      for (const noteId of targets) engine.flipStemDirection(noteId)
    })
  }
  if (!state.selectedNoteId) return false
  engine.flipStemDirection(state.selectedNoteId)
  return true
}
