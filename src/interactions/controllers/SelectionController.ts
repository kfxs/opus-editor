import { dbg } from '@/utils/debug'
import type { Accidental, Note, Measure, PitchStep, Clef, Score } from '../../types/music'
import { diatonicPosForStaffLine } from '../../utils/clefUtils'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { Rect } from '../../engine/ViewportModel'
import type { EditorState } from '../state/EditorState'
import { modelVoiceToActive, selectedOf } from '../state/EditorState'
import { buildVoiceNavBeatMap, notesInBox } from '../../utils/beatMap'
import { locateStop, withGraceStops } from '../walks/graceStops'
import { rangeStep } from '../walks/rangeStep'
import { isMarkKind, marksInBox, type MarkKind } from '../clipboard/enclosedMarks'
import { fracCreate, fracEq, fracCompare, fracToNumber } from '../../utils/fraction'
import { getMeasureNotes, measureAccidentalNotes } from '../../utils/musicUtils'
import { formatPitch, spellingDiatonicPos } from '../../utils/pitchSpelling'
import { comparePitch, MIDDLE_C_POSITION, staffPosition } from '../../utils/pitchOrder'
import { restShiftOverrideOf, restPositionKey } from '../../engine/models/engravingOverrides'
import { keyStaffId, staffSlots } from '../../engine/models/staffContent'
import { keyAt } from '../../utils/keySignature'
import { entryAlteration } from '../../engine/models/entryAlteration'
import { alterationInForceAt } from '../../utils/accidentalState'
import { accidentalOfAlteration, sameAlteration } from '../../utils/alterationSigns'
import { itemKey, selectedNoteIds, selectedArticulationNoteIds, type SelectionItem } from '../state/selection'
import { isUnseenBarline, isUnseenRest } from '../state/unseen'
import { staffOf, voiceOf } from '@/utils/lanes'
import { restDrawnDuration, restLineInStaff, restNeutralLine } from '@/engine/layout/restVoicePlacement'

/**
 * Handles note selection, navigation, pitch adjustment, and scroll-into-view.
 * Framework-agnostic: reads/writes EditorState directly, no Vue/React/Angular imports.
 */
export class SelectionController {
  constructor(
    private getEngine: () => MusicEngine | null,
    private state: EditorState,
    /** Scroll a content-coordinate rect into the viewport (ViewportModel-backed). */
    private ensureVisible: (rect: Rect) => void,
    private renderScore: () => void,
  ) {}

  /**
   * Compute which accidental sign would actually be displayed for a note, given the
   * running accidental state of its measure up to that beat — and, where the bar is silent at that
   * position, ⭐ **the KEY SIGNATURE** (`accidentalState.alterationInForce`, the same rule the drawing
   * reads). Returns null if no sign is shown, `'natural'` for a cautionary natural — and a double its own sign.
   */
  private computeDisplayedAccidental(note: Note, measure: Measure, score: Score): Accidental | null {
    if (note.isRest || note.tiedFrom) return null
    if (note.forceAccidental && note.alteration) return accidentalOfAlteration(note.alteration, note.naturalBefore)!

    // The fanned members count here as well — the sign this reports must be the one the renderer
    // engraves, and that walk sees them (docs/plans/fanned-beam-pitches-plan.md §2).
    const governing = alterationInForceAt(
      measureAccidentalNotes(measure), note.beat,
      keyAt(score, note.measure, keyStaffId(score, note.staff)), note.step!, note.octave!,
    )
    if (note.alteration) {
      return sameAlteration(governing, note.alteration) ? null : accidentalOfAlteration(note.alteration, note.naturalBefore)!
    } else {
      if (governing) return 'natural'
      if (note.forceAccidental) return 'natural'
      return null
    }
  }

  /**
   * Drop the single-select element (articulation/accidental/tie/clef/dynamic/…) and the beam the
   * palette shows. Notes are mutually exclusive with the element selection, so selecting a note
   * clears it.
   *
   * ⭐ ONE assignment. This used to name seventeen fields and was one of FOUR such lists, which had
   * already diverged: it missed the dynamic, the tempo mark and the tuplet, so selecting notes while
   * a dynamic was picked left the dynamic selected. See {@link SelectedElement} — the union is what
   * makes that list unwritable rather than merely correct today.
   */
  private clearElementSelection(): void {
    this.state.selectedBeam = 'auto'
    this.state.selectedElement = null
  }

  /**
   * ⭐⭐ **CARRY THE ONE SELECTED ELEMENT INTO THE SET** before a Ctrl-click grows it. His report,
   * 2026-08-19: *"i select dynamic and ctr click the hairpin, however ctr click the hairpin clear
   * the dynamic"*.
   *
   * ⭐ The asymmetry it fixes: a plain click on a NOTE puts that note IN the set, so growing a group
   * from one has always worked — while a plain click on a MARK puts it in `selectedElement`, which
   * the toggles then cleared. The first thing you picked was thrown away by the act of picking a
   * second, and the only way to get both was to Ctrl-click the first one again.
   *
   * ⚠️ Only the kinds the set can hold travel ({@link MarkKind}). A clef, a barline or a measure box
   * is cleared as before: a group has nowhere to put it, and pretending otherwise would make
   * `selectedItems` hold something no reader of it expects.
   */
  private absorbElementIntoSet(): void {
    const element = this.state.selectedElement
    if (!element || !isMarkKind(element.kind) || !('id' in element)) return
    const item: SelectionItem = { kind: element.kind, id: element.id }
    this.state.selectedItems.set(itemKey(item), item)
  }

  /**
   * Sync ONLY the active lane (voice + staff) to a note. A caret advance needs this and nothing
   * more: HighlightController.applyKeyboardCursor resolves its beat stream through
   * activeVoice/activeStaff, so without it the cursor drifts into another voice's stream. The
   * palette is deliberately left alone here — see moveCaretTo. No-op if not found.
   */
  private syncActiveLaneToNote(noteId: string): void {
    const engine = this.getEngine()
    if (!engine) return
    // ⚠️ Through the ENGINE, never a `getMeasureNotes` walk: that walk reads `slot.notes` and is
    // blind to a FANNED MEMBER (docs/plans/fanned-beam-pitches-plan.md §2 P3). Selecting a member has to
    // make its lane active like any other note, or the next keystroke lands in another voice.
    const note = engine.getNote(noteId)
    if (!note) return
    // Selecting/landing on a note makes its voice the active voice, so keyboard entry
    // continues in that voice (and the cursor advances along its stream) rather than
    // silently falling back to voice 1.
    this.state.activeVoice = modelVoiceToActive(note.voice)
    // Likewise its staff becomes active, so keyboard entry/nav stays on that staff.
    this.state.activeStaff = staffOf(note)
  }

  /**
   * Sync the palette (duration, accidental, dots, beam) AND the active lane to a note's properties.
   * This is the SELECTION half — "click a note, see its properties". A caret advance wants the
   * lane only (moveCaretTo): the palette holds what you are about to TYPE, not what you landed on.
   * No-op if not found.
   */
  private syncPaletteToNote(noteId: string): void {
    const engine = this.getEngine()
    if (!engine) return
    // Same rule as `syncActiveLaneToNote`: the engine's projection, which sees a fanned member too.
    // A member's DURATION is the slot's — one event — and its accidental is its own.
    const note = engine.getNote(noteId)
    const score = engine.getScore()
    const measure = note && score.measures.find(m => m.number === note.measure)
    if (note && measure) {
      this.state.selectedDuration = note.duration
      this.state.selectedAccidental = this.computeDisplayedAccidental(note, measure, score)
      this.state.selectedDots = note.dots || 0
    }
    // The beam, from the ENGINE's projection and not the loop above: `getMeasureNotes` doesn't carry
    // `beam` (it projects the slot's dots, stem and articulations, but not this one), so reading it
    // there would quietly hand back undefined for every note. `clearElementSelection` has already
    // reset it to 'auto', which is the whole bug this line fixes — the palette said 'auto' about
    // every note you clicked, including one you had explicitly beamed.
    // Stored as absent when it IS auto (ScoreModel drops 'auto'), so `?? 'auto'` reads it back.
    this.state.selectedBeam = engine.getNote(noteId)?.beam ?? 'auto'
    this.syncActiveLaneToNote(noteId)
  }

  /** Recompute the anchor (selectedNoteId) as the last note item in the set, or null. */
  private recomputeAnchor(): void {
    const ids = selectedNoteIds(this.state.selectedItems.values())
    this.state.selectedNoteId = ids.length ? ids[ids.length - 1] : null
  }

  /**
   * Shared body for selectNote / moveCaretTo — clears the selection down to this single note (or
   * null), resets the Shift pivot/base, and clears the element selection. The only difference
   * between the two acts is the final sync: `syncPalette=true` is a SELECTION (show the note's
   * duration/accidental/dots); `false` is a CARET ADVANCE that keeps the palette (it holds what
   * you'll type next) and moves only the active lane so the cursor stream stays in this voice/staff.
   */
  private selectNoteInternal(noteId: string | null, syncPalette: boolean): void {
    this.state.selectedItems.clear()
    if (noteId) {
      const item: SelectionItem = { kind: 'note', id: noteId }
      this.state.selectedItems.set(itemKey(item), item)
    }
    this.state.selectedNoteId = noteId
    // A plain click (re)sets the Shift pivot and the range base = this single note.
    this.state.selectionPivotId = noteId
    this.state.selectionBase = noteId ? [{ kind: 'note', id: noteId }] : []
    this.clearElementSelection()
    if (noteId) {
      if (syncPalette) this.syncPaletteToNote(noteId)
      else this.syncActiveLaneToNote(noteId)
    }
  }

  /**
   * REPLACE the selection with a single note by ID (or clear it with null), and
   * sync the palette to that note. Also clears the element selection.
   * This is the plain-click / navigation path.
   */
  selectNote(noteId: string | null): void {
    this.selectNoteInternal(noteId, true)
  }

  /**
   * Clear the ENTIRE selection: the multi-select set + note anchor + the element selection. The
   * Esc / deselect-everything path.
   *
   * It used to name the dynamic, the tempo and the tuplet on top of `selectNote(null)`, because
   * `clearScalarSubSelections` did not cover them — the second of the four clear-lists, and the one
   * that made the first one's omission look deliberate. There is one field now, so there is nothing
   * left to add here.
   */
  deselectAll(): void {
    this.selectNote(null)
    // Clearing the selection returns entry to the default voice 1 / staff 0 (Sibelius-style).
    this.state.activeVoice = 1
    this.state.activeStaff = 0
  }

  /**
   * REPLACE the selection with a PASSAGE: the given notes/rests PLUS every mark they enclose —
   * the dynamics under them, and each slur, hairpin, trill, octave line and pedal fully covered
   * by them (`./enclosedMarks`, the same "what's enclosed" rule the copy uses). The last id
   * becomes the anchor and the Shift pivot; the palette syncs to it. Empty list clears it.
   *
   * ⭐ **The marks come along wherever the notes came from**, which is why the paste calls this too
   * (his report, 2026-08-19: *"when pasting we just select the notes… but all element pasted should
   * be selected"*). A paste writes the clip's dynamics and spans as well as its notes, so selecting
   * only the notes understated what had just landed.
   *
   * Ties need no explicit item: a tie's arc highlights with the note that OWNS it (see
   * `elements/tie.paintNoteTie`).
   */
  selectNotes(noteIds: string[]): void {
    const engine = this.getEngine()
    this.state.selectedItems.clear()
    for (const id of noteIds) {
      const item: SelectionItem = { kind: 'note', id }
      this.state.selectedItems.set(itemKey(item), item)
    }
    if (engine) {
      for (const item of marksInBox(engine.getScore(), noteIds)) {
        this.state.selectedItems.set(itemKey(item), item)
      }
    }
    const anchor = noteIds.length ? noteIds[noteIds.length - 1] : null
    this.state.selectedNoteId = anchor
    this.state.selectionPivotId = anchor
    this.state.selectionBase = Array.from(this.state.selectedItems.values())
    this.clearElementSelection()
    if (anchor) this.syncPaletteToNote(anchor)
  }

  /**
   * The Sibelius-style plain-click PASSAGE selection of one bar — {@link selectNotes} under the
   * name the gesture has. `noteIds` should already be scoped to one measure + staff.
   *
   * ⚠️ It was a near-copy of `selectNotes` (the marks pull was the only difference) until
   * 2026-08-19, when the paste needed the same thing and the two became one.
   */
  selectMeasureContents(noteIds: string[]): void {
    this.selectNotes(noteIds)
  }

  /**
   * TOGGLE a note in/out of the multi-selection (ctrl/cmd-click). Adding a note
   * makes it the anchor and syncs the palette; removing one recomputes the anchor
   * to the remaining last note. Also clears the element selection, since notes are
   * mutually exclusive with the other element kinds.
   */
  toggleNote(noteId: string): void {
    // A Ctrl-click GROWS what you have, whether what you have is a note or a mark ({@link
    // absorbElementIntoSet}).
    this.absorbElementIntoSet()
    const item: SelectionItem = { kind: 'note', id: noteId }
    const key = itemKey(item)
    if (this.state.selectedItems.has(key)) {
      this.state.selectedItems.delete(key)
      this.recomputeAnchor()
      if (this.state.selectedNoteId) this.syncPaletteToNote(this.state.selectedNoteId)
    } else {
      this.state.selectedItems.set(key, item)
      this.state.selectedNoteId = noteId
      this.syncPaletteToNote(noteId)
    }
    // The last Ctrl-clicked note becomes the Shift pivot; the range base is the
    // current selection, so a following Shift-click keeps these notes.
    this.state.selectionPivotId = noteId
    this.state.selectionBase = Array.from(this.state.selectedItems.values())
    this.clearElementSelection()
  }

  /**
   * ⭐ TOGGLE one MARK in/out of the multi-selection (ctrl/cmd-click) — {@link toggleNote}'s twin
   * for the kinds the set can hold ({@link MarkKind}: dynamic, slur, hairpin, trill, ottava, pedal,
   * tempo). His ask, 2026-08-19: the group gesture was notes-only, and a box had already made the
   * set hold marks.
   *
   * ⚠️ It touches NO note anchor. `selectedNoteId` and the Shift pivot are what note navigation,
   * the palette sync and the range gesture read, and a mark is none of those things — a hairpin
   * cannot be the note you carry on typing from. Clearing the single-element selection is the one
   * thing it shares with the note toggle: a mark in a GROUP shows its colour, not its handles.
   */
  toggleMark(mark: { kind: MarkKind; id: string }): void {
    // ⭐ FIRST, so a Ctrl-click on the mark that is already singly selected still REMOVES it (the
    // note toggle's behaviour) rather than absorbing it back in after the toggle.
    this.absorbElementIntoSet()
    const item: SelectionItem = { kind: mark.kind, id: mark.id }
    const key = itemKey(item)
    if (this.state.selectedItems.has(key)) this.state.selectedItems.delete(key)
    else this.state.selectedItems.set(key, item)
    this.state.selectionBase = Array.from(this.state.selectedItems.values())
    this.clearElementSelection()
  }

  /**
   * SHIFT-click: ADDITIVELY grow the selection to the RECTANGULAR bounding box that encloses
   * everything currently selected plus `targetId` — the beat extent × the staff extent of all
   * those notes. The box can only expand, so a Shift-click never drops notes: `click 3 →
   * shift 6 → shift 1` accumulates 1…6 (not a re-flow back to 1…3), and shift-clicking a note
   * on another staff fills in the whole grand-staff rectangle between them rather than a jagged
   * staircase. Whole chords and interior rests are included. With no pivot yet, falls back to a
   * plain single-select.
   */
  extendSelectionTo(targetId: string): void {
    const engine = this.getEngine()
    if (!engine) return
    if (!this.state.selectionPivotId) {
      this.selectNote(targetId)
      return
    }

    // Bounding box over the current selection + the new target — and ⛔ NOTHING the user did not
    // span. A box edge landing mid-tie used to grab the whole held note (2026-06-12); his rule since
    // 2026-09-29: *"the selection should be what the user does, the engine should not change the
    // user selection"* — so a tied partner outside the box stays out, and so do the marks under it.
    const currentIds = selectedNoteIds(this.state.selectedItems.values())
    const boxIds = notesInBox(engine.getScore(), currentIds, targetId)

    this.state.selectedItems.clear()
    for (const id of boxIds) {
      const item: SelectionItem = { kind: 'note', id }
      this.state.selectedItems.set(itemKey(item), item)
    }
    // A box that encloses notes also grabs the marks under them — the dynamics, and every span
    // fully covered by it — so they highlight with the selection (they ride along on copy via the
    // same rule; `./enclosedMarks`).
    for (const item of marksInBox(engine.getScore(), boxIds)) {
      this.state.selectedItems.set(itemKey(item), item)
    }
    // Bake the grown box in as the base and move the pivot + nav anchor to the target.
    this.state.selectionBase = Array.from(this.state.selectedItems.values())
    this.state.selectionPivotId = targetId
    this.state.selectedNoteId = targetId
    this.clearElementSelection()
    this.syncPaletteToNote(targetId)
  }

  /**
   * REPLACE the selection with a single articulation GROUP (all articulations on
   * `noteId`) — the plain-click path. Clears the note set and the element selection,
   * then records this note as the articulation anchor.
   */
  selectArticulation(noteId: string): void {
    this.state.selectedItems.clear()
    const item: SelectionItem = { kind: 'articulation', noteId, type: '' }
    this.state.selectedItems.set(itemKey(item), item)
    this.state.selectedNoteId = null
    this.state.selectionPivotId = null
    this.state.selectionBase = []
    this.clearElementSelection()
    // Mark the group selection (type null) so highlight/delete/flip act on the whole note.
    this.state.selectedElement = { kind: 'articulation', noteId, type: null }
  }

  /**
   * TOGGLE an articulation GROUP in/out of the multi-selection (ctrl/cmd-click).
   * Articulation groups are mutually exclusive with notes, so toggling one
   * onto a note selection starts a fresh articulation-only set. The anchor follows the
   * last remaining group.
   */
  toggleArticulation(noteId: string): void {
    // Mixing kinds isn't supported yet: a Ctrl-click onto a note selection (or any
    // other kind) restarts the set as articulations-only.
    const onlyArticulations = [...this.state.selectedItems.values()].every(i => i.kind === 'articulation')
    if (!onlyArticulations) this.state.selectedItems.clear()

    const item: SelectionItem = { kind: 'articulation', noteId, type: '' }
    const key = itemKey(item)
    if (this.state.selectedItems.has(key)) {
      this.state.selectedItems.delete(key)
    } else {
      this.state.selectedItems.set(key, item)
    }
    this.state.selectedNoteId = null
    this.state.selectionPivotId = null
    this.state.selectionBase = []
    this.clearElementSelection()
    // The anchor follows the last remaining group — the articulation twin of `recomputeAnchor`.
    const ids = selectedArticulationNoteIds(this.state.selectedItems.values())
    this.state.selectedElement = ids.length
      ? { kind: 'articulation', noteId: ids[ids.length - 1], type: null }
      : null
  }

  /**
   * Select a single note AND notify the engine's undo manager. Use this instead of
   * selectNote when the change should be tracked for undo/redo (note entry, chord-note
   * entry, rest entry — anywhere a model edit lands a fresh selection).
   *
   * It must run the FULL selectNote sync, not just set selectedNoteId: the highlight is
   * driven by state.selectedItems, so setting only the anchor leaves the previous note
   * highlighted while navigation/edits target the new one. That split is what made
   * Alt+Up after entering a chord note a no-op (selectedNoteId was the new top note, but
   * selectedItems still held the lower note, so chord nav was already "at the top").
   */
  setSelectedNote(id: string | null): void {
    this.selectNote(id)
    const engine = this.getEngine()
    if (engine) engine.updateUndoNoteId(id)
  }

  /**
   * Advance the keyboard/mouse CARET onto a freshly entered (or just-typed) note, and notify the
   * undo manager — exactly like setSelectedNote (same body, including updateUndoNoteId; entry is
   * undoable) EXCEPT it does NOT re-arm the palette from the landed note.
   *
   * A caret advance is "I am here", not "show me this note". The palette holds what you are about
   * to TYPE (the armed duration/accidental/dots); the note under the caret is what the BARLINE
   * allowed — a whole capped to a dotted half, a note split into a tied tail, an A# whose sharp
   * must not leak onto the next note. Syncing the palette to it silently redefines the armed value
   * (and used to, until every entry path put it back by hand). The active lane (voice/staff) IS
   * still synced, because the cursor's beat stream resolves through it.
   */
  moveCaretTo(id: string | null): void {
    this.selectNoteInternal(id, false)
    const engine = this.getEngine()
    if (engine) engine.updateUndoNoteId(id)
  }

  /**
   * Navigate selection left/right. Chords are treated as a single unit.
   * Past the first/last beat clears selection.
   */
  navigateSelection(direction: number): void {
    const engine = this.getEngine()
    const at = this.navLane()
    if (!engine || !at) return
    const { lane, allFlat, currentIndex } = at

    let newIndex = currentIndex + direction
    // ⛔ Never onto a rest nobody can see (View ▸ Invisibles ▸ Hidden objects off).
    while (lane.stops[newIndex] && isUnseenRest(engine, lane.stops[newIndex].id)) newIndex += direction
    if (newIndex < 0 || newIndex >= lane.stops.length) {
      this.selectNote(null)
      this.renderScore()
      return
    }

    const dest = lane.stops[newIndex]
    const destNote = allFlat.find(n => n.id === dest.id) ?? engine.getNote(dest.id)
    const destDesc = destNote
      ? (destNote.isRest ? `rest m${dest.measureNumber} beat:${dest.beat.num / dest.beat.den}` : `${formatPitch(destNote)} m${dest.measureNumber} beat:${dest.beat.num / dest.beat.den}`)
      : `id:${dest.id}`
    dbg(`[Nav] ${direction > 0 ? '→' : '←'} → ${destDesc} (tool:${this.state.selectedTool})`)
    this.selectNote(dest.id)
    this.renderScore()
    this.scrollSelectedNoteIntoView()
  }

  /**
   * Shift+←/→ — grow or shrink the note selection by one stop, text-editor style
   * (`../walks/rangeStep`): the head (`selectedNoteId`) walks, the far end stays, and everything
   * between them is selected — whole chords and interior rests, the same box a Shift-click makes
   * (`notesInBox`). Off either end of the lane it does nothing. @returns false when there is no
   * note selection to extend, so the key is free.
   */
  extendSelectionStep(direction: 1 | -1): boolean {
    const engine = this.getEngine()
    const at = this.navLane()
    if (!engine || !at) return false
    const { score, lane, currentIndex } = at

    const selected = selectedNoteIds(this.state.selectedItems.values()).map(id => {
      // A grace is found by its id alone, so a note the flat API does not know still gets a lookup.
      const n = engine.getNote(id)
      return locateStop(score, lane, id, n ? { measure: n.measure, beat: n.beat } : { measure: -1, beat: fracCreate(0, 1) })
    })
    const step = rangeStep(selected, currentIndex, direction, lane.stops.length)
    if (!step) return true

    const anchorId = lane.stops[step.anchor].id
    const headId = lane.stops[step.head].id
    const boxIds = notesInBox(score, [anchorId], headId)
    this.state.selectedItems.clear()
    for (const id of boxIds) {
      const item: SelectionItem = { kind: 'note', id }
      this.state.selectedItems.set(itemKey(item), item)
    }
    for (const item of marksInBox(score, boxIds)) this.state.selectedItems.set(itemKey(item), item)
    this.state.selectionBase = Array.from(this.state.selectedItems.values())
    this.state.selectionPivotId = anchorId
    this.state.selectedNoteId = headId
    this.clearElementSelection()
    this.syncPaletteToNote(headId)
    dbg(`[Nav] Shift+${direction > 0 ? '→' : '←'} range: ${boxIds.length} note(s), head stop ${step.head}, anchor stop ${step.anchor}`)
    this.renderScore()
    this.scrollSelectedNoteIntoView()
    return true
  }

  /**
   * The lane the arrows walk from the selected note, and where that note stands on it — or null
   * when there is no note selection (or the selection tool is not armed).
   */
  private navLane() {
    const engine = this.getEngine()
    if (this.state.selectedTool !== 'selection' || !this.state.selectedNoteId || !engine) return null

    const score = engine.getScore()
    // Arrow nav stays within the selected note's own voice (independent streams), but
    // with a per-measure fallback to voice 0: stepping out of a non-default voice into
    // a measure that lacks it lands on the default voice there rather than losing the
    // selection (see buildVoiceNavBeatMap).
    const selectedNote = engine.getNote(this.state.selectedNoteId)
    const selectedVoice = selectedNote?.voice ?? 0
    // Arrow nav is also confined to the selected note's STAFF — the vertical staff axis is a
    // hard boundary (no fallback), so stepping never crosses from one staff into another.
    const selectedStaff = selectedNote?.staff ?? 0
    const { allFlat, beats } = buildVoiceNavBeatMap(score, selectedVoice, selectedStaff)

    // ⚠️ A FANNED MEMBER is not in the flat map (it lives inside the slot's `fan`, and
    // `getMeasureNotes` walks `slot.notes`), so it navigates from the SLOT it belongs to — the same
    // (measure, beat) it sounds at. Without this a member is a dead end: you click one and the
    // arrows do nothing at all, with nothing on screen to say why
    // (docs/plans/fanned-beam-pitches-plan.md §2 P3).
    const selectedPos = selectedNote
    const currentNote = allFlat.find(n => n.id === this.state.selectedNoteId)
      ?? (selectedPos && allFlat.find(n =>
        n.measureNumber === selectedPos.measure && fracEq(n.beat, selectedPos.beat)))
    if (!currentNote) return null
    // ⭐ The GRACES are stops too, each beside its main note (`walks/graceStops`) — his report,
    //    2026-09-22: the arrows walked past a grace, and from a grace skipped its own note.
    // …and the BRACKETED graces, where they are drawn (his report, 2026-09-23).
    const lane = withGraceStops(score, beats, { bracketed: true })
    const currentIndex = locateStop(score, lane, this.state.selectedNoteId,
      { measure: currentNote.measureNumber, beat: currentNote.beat })
    if (currentIndex === -1) return null
    return { score, lane, allFlat, currentIndex }
  }

  /**
   * ←/→ on a selected BARLINE walks to the previous/next one.
   *
   * Dispatched on WHAT IS SELECTED, the same way `Shift+Alt+←/→` is note spacing on a note and bar
   * width on a barline (docs/plans/bar-width-plan.md §6). A barline selection and a note selection are
   * disjoint — picking a barline clears the note first — so this is a guard on the arrow handlers,
   * not a mode.
   *
   * **A barline is named by the measure it ENDS**, so walking them is walking measure numbers: the
   * one after bar `n` is the one ending bar `n + 1`. That is the whole navigation, and it is why
   * this needs no geometry — the identity is positional (`SelectedElement`'s `barline` kind).
   *
   * ⚠️ **Clamps at both ends rather than deselecting.** Note navigation drops the selection when it
   * runs off the end, which suits it: a note is one of thousands and losing it costs a click. There
   * are far fewer barlines and you are usually holding one *because you are working on it* — width,
   * mostly, where each press is one of many. Silently letting go at the edge would throw that away
   * for a keystroke that meant "no further".
   *
   * Re-renders rather than repainting: the barline highlight is applied in RenderController's
   * post-render pass, which is also what clears the previous one — same path a click takes.
   *
   * @returns true when a barline was selected and the key belongs to this gesture (including at the
   * ends, where it is consumed and nothing moves).
   */
  navigateBarline(direction: number): boolean {
    const engine = this.getEngine()
    const selected = selectedOf(this.state, 'barline')
    const current = selected?.measure ?? null
    if (!engine || current === null) return false

    const last = engine.getScore().measures.length
    let next = current + direction
    while (next >= 1 && next <= last && isUnseenBarline(engine, next)) next += direction
    const target = next < 1 || next > last ? current : next
    if (target === current) {
      dbg(`[Nav] barline ${direction > 0 ? '→' : '←'} — already at the ${direction > 0 ? 'last' : 'first'} barline`)
      return true
    }

    // ⭐ The staff comes along unchanged: walking the barlines does not move you off the staff you
    // were on, and it is what the join squares are offered on (`SelectedElement`'s `barline`).
    this.state.selectedElement = {
      kind: 'barline', measure: target, staff: selected?.staff, pressedAt: selected?.pressedAt,
    }
    dbg(`[Nav] barline ${direction > 0 ? '→' : '←'} → ends measure:${target}`)
    this.renderScore()
    // Tier-1 geometry, so it answers for bars that virtualization has never drawn — which is
    // exactly when scrolling matters. See getScrollRectForNote's note on the same fallback.
    const rect = engine.getMeasureRect(target)
    if (rect) this.ensureVisible(rect)
    return true
  }

  /**
   * Navigate within a chord by pitch (up/down). Clamped at top/bottom note.
   * Scoped to the selected note's OWN voice — in a multi-voice bar this must not walk
   * into the other voice's noteheads at the same beat (that's navigateVoice's job).
   */
  navigateChord(direction: number): void {
    const engine = this.getEngine()
    if (this.state.selectedTool !== 'selection' || !this.state.selectedNoteId || !engine) return

    const note = engine.getNote(this.state.selectedNoteId)
    if (!note || note.isRest) return

    const score = engine.getScore()
    const measure = score.measures.find(m => m.number === note.measure)
    if (!measure) return

    const noteVoice = voiceOf(note)
    const noteStaff = staffOf(note)
    // ⭐ Inside a FAN, the chord is the MEMBER — the pitches stacked on this head, not the slot's
    // (docs/plans/fanned-beam-pitches-plan.md §2 P3). Resolving it positionally, as the ordinary path
    // does, hands back the slot's own pitches, the selected member is not among them, and Alt+↑/↓
    // silently does nothing (his report). Same rule as `Shift`+letter, which stacks onto the member.
    const chordNotes = (engine.fanMemberPitches(this.state.selectedNoteId) ?? getMeasureNotes(measure, score)
      .filter(n => !n.isRest && fracEq(n.beat, note.beat) && voiceOf(n) === noteVoice && staffOf(n) === noteStaff))
      .sort((a, b) => comparePitch({ step: a.step!, alteration: a.alteration, octave: a.octave! }, { step: b.step!, alteration: b.alteration, octave: b.octave! }))

    if (chordNotes.length <= 1) return

    const currentIndex = chordNotes.findIndex(n => n.id === this.state.selectedNoteId)
    if (currentIndex === -1) return

    const newIndex = Math.max(0, Math.min(chordNotes.length - 1, currentIndex + direction))
    if (newIndex === currentIndex) return

    this.selectNote(chordNotes[newIndex].id)
    this.renderScore()
  }

  /**
   * The vertical staff position of an element, used to order voices geometrically.
   * A note uses its diatonic pitch position; a rest has no pitch, so we place it in its
   * voice's rendered lane (upper voice above the middle line, lower voice below) — the
   * same V1-up / V2-down separation the renderer draws. All values share one clef-aware
   * diatonic scale so notes and rests across voices are directly comparable.
   *
   * UNISON / SAME-PITCH VOICES: two voices at the same pitch (a unison) share the same
   * diatonic position, which would make them geometrically indistinguishable and break
   * the up/down hop. To keep voices orderable we add a sub-integer voice rank: a lower
   * voice index sits slightly higher (voice 0 above voice 1 above voice 2…), matching
   * the renderer's V1-up / V2-down lane convention and generalising to N voices. The
   * offset is < 1, so it only ever breaks ties — it never reorders genuinely different
   * pitches (which differ by whole diatonic steps).
   *
   * REST POSITIONING: ⭐⭐ a rest sits where `restLineForVoice` puts it — **the same rule the
   * renderer draws with, IMPORTED** (`engine/layout/restVoicePlacement.ts`) — plus any manual
   * vertical shift the user applied (Alt+Shift+↑/↓, engraving client #5).
   *
   * 🚨 It used to be a SECOND COPY of that rule (`lane = voice === 0 ? 2 : -2`), whose comment
   * claimed the two *"stay in lockstep by construction"*. They did not, and had not since the
   * ladder was written: the lane was in DIATONIC units where the renderer's was staff SPACES, and
   * the user's own `steps` was added to a diatonic scale unconverted, moving the hop at half
   * strength. ⛔ The import IS the lockstep — not a comment promising one, and not a copy.
   * (docs/plans/multi-voice-rest-position-plan.md §4.2.)
   */
  private elementVerticalPos(n: Note, clef: Clef, score: Score, measure: Measure): number {
    const voice = voiceOf(n)
    // Tiebreak only: lower voice index ranks higher. < 1 so it never crosses a real
    // pitch step. (Supports many voices before the cumulative offset approaches 1.)
    const voiceRank = -voice * 0.01
    if (n.isRest) {
      const staffId = keyStaffId(score, n.staff)
      // This staff's LANE — every voice of it and nothing else, the rule's whole context.
      const slots = staffSlots(measure, staffId, score)
      const line = new Set(slots.map(voiceOf)).size > 1
        ? restLineInStaff(slots, n, clef)
        : restNeutralLine(restDrawnDuration(n))
      const shift = restShiftOverrideOf(score, restPositionKey(measure.id, voice, n.beat, staffId))?.steps ?? 0
      // ONE conversion, at the boundary: a line and a `steps` are both staff SPACES; this scale is
      // DIATONIC, two units to the space.
      return diatonicPosForStaffLine(line + shift, clef) + voiceRank
    }
    return spellingDiatonicPos(n.step!, n.octave!) + voiceRank
  }

  /**
   * Jump the selection to the nearest element in an ADJACENT voice (Alt+Shift+up/down),
   * Sibelius-style — a direct voice-to-voice hop, NOT a walk through the current chord
   * (that's navigateChord on Alt+up/down). "Above/below" is decided geometrically by
   * vertical staff position, so voice-crossing is handled automatically: pressing up
   * lands in whichever voice sits higher AT THIS BEAT, regardless of voice number.
   * Notes and rests are both valid landing targets.
   */
  navigateVoice(direction: number): void {
    const engine = this.getEngine()
    if (this.state.selectedTool !== 'selection' || !this.state.selectedNoteId || !engine) return

    const current = engine.getNote(this.state.selectedNoteId)
    if (!current) return

    const score = engine.getScore()
    const measure = score.measures.find(m => m.number === current.measure)
    if (!measure) return

    const currentVoice = voiceOf(current)
    const currentStaff = staffOf(current)
    const clef = engine.getEffectiveClefAt(current.measure, current.beat, currentStaff)
    const currentPos = this.elementVerticalPos(current, clef, score, measure)

    // Candidate elements live in OTHER voices OF THE SAME STAFF (a voice hop never targets our
    // own chord, and never crosses into another staff — that's a different vertical axis).
    const others = getMeasureNotes(measure, score).filter(n => voiceOf(n) !== currentVoice && staffOf(n) === currentStaff)
    if (!others.length) return

    // Prefer elements sounding at this exact beat; only if no other voice has anything
    // here (rhythmically offset) fall back to the nearest beat that does.
    let pool = others.filter(n => fracEq(n.beat, current.beat))
    if (!pool.length) {
      const nearest = Math.min(...others.map(n => Math.abs(fracToNumber(n.beat) - fracToNumber(current.beat))))
      pool = others.filter(n => Math.abs(fracToNumber(n.beat) - fracToNumber(current.beat)) === nearest)
    }

    // Keep only the elements in the requested vertical direction, then pick the closest
    // one (nearest notehead/rest above for up, below for down). No match → no jump
    // (e.g. pressing up from the top voice). Ties break toward the nearer beat.
    const dirElements = pool
      .map(n => ({ n, pos: this.elementVerticalPos(n, clef, score, measure) }))
      .filter(({ pos }) => direction > 0 ? pos > currentPos : pos < currentPos)
    if (!dirElements.length) return

    dirElements.sort((a, b) => {
      const da = Math.abs(a.pos - currentPos)
      const db = Math.abs(b.pos - currentPos)
      if (da !== db) return da - db
      return Math.abs(fracToNumber(a.n.beat) - fracToNumber(current.beat)) -
             Math.abs(fracToNumber(b.n.beat) - fracToNumber(current.beat))
    })

    this.selectNote(dirElements[0].n.id)
    this.renderScore()
  }

  /** Adjust pitch of EVERY selected note by one diatonic step. Rests are skipped. */
  adjustPitch(direction: number): void {
    const engine = this.getEngine()
    if (!engine) return
    if (this.state.selectedTool !== 'selection' && this.state.selectedTool !== 'entry') return

    const ids = selectedNoteIds(this.state.selectedItems.values())
    // One undoable action for the whole selection (a single Ctrl-Z reverts it all).
    const moved = engine.runBatch(`Transpose ${ids.length} note(s)`, () => {
      const score = engine.getScore()
      for (const id of ids) {
        const note = engine.getNote(id)
        if (!note || note.isRest) continue
        const newSpelling = this.movePitchDiatonically(note.step!, note.octave!, direction)
        // ⭐ The new LETTER takes the alteration in force at ITS position — the bar's running
        //   accidental, else the key ({@link entryAlteration}). ⛔ Not the old note's `alteration`, which
        //   is what this did: a step up from F♯ in G major came out G♯ instead of G♮, because the
        //   sharp belonged to the F it left behind.
        const alteration = entryAlteration(
          score, { measure: note.measure, beat: note.beat, staff: note.staff },
          newSpelling.step, newSpelling.octave,
        )
        engine.updateNote(id, {
          step: newSpelling.step, alteration, octave: newSpelling.octave,
        })
      }
    })
    if (!moved) return
    dbg(`[Pitch] ${direction > 0 ? '↑' : '↓'} → ${ids.length} note(s) (tool:${this.state.selectedTool})`)
    this.renderScore()
  }

  /** Adjust pitch of EVERY selected note by one octave. Rests are skipped. */
  adjustOctave(direction: number): void {
    const engine = this.getEngine()
    if (!engine) return
    if (this.state.selectedTool !== 'selection' && this.state.selectedTool !== 'entry') return

    const ids = selectedNoteIds(this.state.selectedItems.values())
    // One undoable action for the whole selection (a single Ctrl-Z reverts it all).
    const moved = engine.runBatch(`Octave ${ids.length} note(s)`, () => {
      for (const id of ids) {
        const note = engine.getNote(id)
        if (!note || note.isRest) continue
        engine.updateNote(id, { octave: note.octave! + direction })
      }
    })
    if (!moved) return
    dbg(`[Pitch] octave${direction > 0 ? '↑' : '↓'} → ${ids.length} note(s)`)
    this.renderScore()
  }

  /**
   * The STAFF POSITION a typed letter is placed nearest to, from the neighbouring notes: the average of
   * the nearest prev/next non-rest notes, or middle C if none exist. Counted in staff steps, like the
   * letter it places (`utils/pitchOrder`).
   */
  getContextPosition(): number {
    const engine = this.getEngine()
    if (!engine || !this.state.selectedNoteId) return MIDDLE_C_POSITION

    const score = engine.getScore()
    // The octave reference must come from the SELECTED note's OWN voice — scanning all
    // voices lets an adjacent voice's pitch (e.g. a voice-1 note stacked at the same beat)
    // hijack the guess, so editing a voice-2 rest to a letter lands an octave off. Filter
    // to the selected note's voice before finding the nearest prev/next pitch.
    const selNote = engine.getNote(this.state.selectedNoteId)
    const selVoice = selNote?.voice ?? 0
    const selStaff = selNote?.staff ?? 0
    const allNotes = score.measures
      .flatMap(m => getMeasureNotes(m, score).map(n => ({ ...n, measureNumber: m.number })))
      .filter(n => voiceOf(n) === selVoice && staffOf(n) === selStaff)
      .sort((a, b) =>
        a.measureNumber !== b.measureNumber
          ? a.measureNumber - b.measureNumber
          : fracCompare(a.beat, b.beat),
      )

    const currentIndex = allNotes.findIndex(n => n.id === this.state.selectedNoteId)
    if (currentIndex === -1) return MIDDLE_C_POSITION

    let prev: number | null = null
    let next: number | null = null

    for (let i = currentIndex - 1; i >= 0; i--) {
      const n = allNotes[i]
      if (!n.isRest && n.step) { prev = staffPosition({ step: n.step, octave: n.octave! }); break }
    }
    for (let i = currentIndex + 1; i < allNotes.length; i++) {
      const n = allNotes[i]
      if (!n.isRest && n.step) { next = staffPosition({ step: n.step, octave: n.octave! }); break }
    }

    if (prev !== null && next !== null) return Math.round((prev + next) / 2)
    if (prev !== null) return prev
    if (next !== null) return next
    return MIDDLE_C_POSITION
  }

  /**
   * Scroll the viewport so the selected note is visible. The both-axis, leading-edge math now
   * lives in `ViewportModel.ensureVisible`; this just resolves the element's bbox (engine-side,
   * no DOM) and hands it to the injected `ensureVisible`, which the `useViewport` host applies to
   * the real scroll element. The bbox is in SVG-internal coordinates — the same space the old
   * inline version compared against `scrollLeft/Top`, so behavior is preserved (the ~padding
   * absorbs the content-surface inset).
   */
  scrollSelectedNoteIntoView(noteId: string | null = this.state.selectedNoteId): void {
    const engine = this.getEngine()
    if (!engine || !noteId) return

    // Not `getElementById`. Under P6 the note may not be drawn — that is precisely when scrolling to
    // it matters — so the engine falls back to its measure's (tier-1) box. See getScrollRectForNote.
    const rect = engine.getScrollRectForNote(noteId)
    if (!rect) return

    this.ensureVisible(rect)
  }

  /** The next LETTER up or down, and nothing else — the alteration is `entryAlteration`'s answer at
   *  the position this lands on, not a property carried over from the note being moved. */
  private movePitchDiatonically(
    step: PitchStep, octave: number, direction: number,
  ): { step: PitchStep; octave: number } {
    const STEPS: PitchStep[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
    let idx = STEPS.indexOf(step)
    let newOctave = octave
    idx += direction
    if (idx > 6) { idx = 0; newOctave++ }
    else if (idx < 0) { idx = 6; newOctave-- }
    return { step: STEPS[idx], octave: newOctave }
  }
}
