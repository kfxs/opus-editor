import { DEFAULT_INVISIBLES, type InvisiblesChoice } from './invisibles'
import type { Accidental, NoteDuration, BeamMode, Clef, TimeSignature, KeySignature, DynamicLevel, ArticulationType, Fraction, TupletFormat, TremoloMark } from '../../types/music'
import type { DrawnSignId } from '@/types/music'
import type { StaffGroup } from '@/types/music'
import { deriveTupletM } from '../../utils/musicUtils'
import type { SelectionItem } from './selection'
import type { ViewMode } from '@/engine/layout/layoutConfig'
// TYPE-ONLY, and it has to be: `barlineStamp` imports this file for `selectedOf`, so a value import
// here would close a runtime cycle. The sign vocabulary lives with the gesture that places it.
import type { BarlineSign } from '../stamps/barlineStamp'
import type { ScoreTextField } from '@/engine/models/scoreTextOps'
import type { GraceForm } from '@/engine/models/graceOps'
import type { AccidentalEnclosure, GraceSide, HairpinBreakEndAddress, HairpinPieceAddress, HeadEnclosure } from '@/types/music'
import type { BracketedSide } from '@/utils/bracketedGraces'

/** A value armed on the dynamics palette: an interpreted level, or the custom-text tool. */
export type DynamicTool = DynamicLevel | 'text'

/**
 * A tempo mark armed on the palette, ready to be placed by the next canvas click. The
 * palette's preset words pre-FILL this (they are not an enum of legal values — the word is
 * free text, see decision D2), and the metronome builder fills unit/dots/bpm. It carries
 * everything except the beat, which the click supplies.
 */
export type TempoTool = {
  text?: string
  unit?: NoteDuration
  dots?: number
  bpm?: number
  showMetronome?: boolean
}

type ToolMode = 'entry' | 'selection'
export type PlaybackState = 'stopped' | 'playing' | 'paused'

/**
 * The tool armed for placement — ONE of eight, or none. Arming one switches to entry mode, hides the
 * keyboard cursor, previews itself as a ghost at the pointer, and makes the next canvas click place
 * or stamp rather than enter a note.
 *
 * WHY ONE FIELD. These were eight independent fields (`selectedClef`, `selectedTieTool`, …). They are
 * mutually exclusive, but nothing said so: the type could express "the tie and the dot are both
 * armed" — a sentence with no meaning — and the only thing preventing it was eight arm-sites each
 * remembering to clear the other seven, plus every press handler naming its siblings to switch. That
 * is N² edits to keep in sync, and a missed one is SILENT. It bit us: `dac5f42` fixed a press that
 * armed TWO tools, because the check had been written naming only the sibling that existed that day.
 *
 * Holding the armed tool in one value makes the illegal states unrepresentable rather than merely
 * unreached: arming IS clearing, so there is nothing to keep in sync. Dispatch by `switch (t.kind)`
 * with an exhaustiveness check ({@link assertNeverTool}) and a NINTH tool cannot be added without the
 * compiler naming every site that must handle it.
 *
 * The two "stamp value" kinds carry what they arm; the two valueless stamps carry nothing, because
 * there is nothing to carry (a note is tied, or it is not).
 */
export type MarkingTool =
  /** `cautionary` rides along for the same reason the time signature's does: the dialog decides it
   *  and the target bar is not known until the click. */
  | { kind: 'clef'; clef: Clef; cautionary?: boolean }
  /** `cautionary` rides along because the decision is made in the DIALOG and the target bar is not
   *  known until the click — so it has nowhere else to wait. It is a property of the change that is
   *  about to be made, which is exactly what an armed stamp is. */
  | { kind: 'timeSignature'; timeSignature: TimeSignature; cautionary?: boolean; pickup?: Fraction | null }
  /**
   * ⭐ The KEY SIGNATURE stamp — a click puts `key` at the head of the bar it lands on
   * (`interactions/stamps/keySignatureStamp.ts`, docs/plans/key-signature-plan.md §5).
   *
   * ⭐ **It CARRIES THE SIGNATURE ITSELF**, ⛔ never a `fifths` integer: the model stores a LIST of
   * altered letters precisely so a custom signature (mixed sharps and flats, authored order) is
   * expressible, and a tool that carried the shorthand would be a second model that cannot say what
   * the first one can. The classical palette's five buttons arm five `keyFromFifths(n)` results —
   * the constructor, not the storage (`utils/keySignature.ts`).
   *
   * ⛔ **No `cautionary` field, unlike the clef and the meter above.** Theirs rides along because a
   * DIALOG decided it before the target bar was known; nothing decides a key's courtesy today —
   * the cautionary at a system break is P6's, and it is the ENGRAVING's own answer rather than a
   * property of the click (plan §10). A field with no feature behind it would be a promise this
   * union cannot keep.
   *
   * ⛔ It carries no LENGTH — a signature is a boundary statement (`false` in
   * {@link MARKING_TOOL_USES_ARMED_LENGTH}).
   *
   * ⭐ It DOES ghost — the row of signs follows the pointer (`engine/rendering/ghosts/KeySignatureGhost.ts`),
   * so this tool is NOT in {@link scoreCursorClass}'s blue-pointer list. His standing call, from the
   * barline's day: *"we need ghosts for every case using the glyph"* — and five palette buttons that
   * arm identically behind one blue caret is the `8va`/`8vb` case exactly.
   */
  | { kind: 'keySignature'; key: KeySignature }
  /**
   * ⭐⭐ The GROUPING-SIGN stamp — a click puts a brace or a bracket on the staff it lands on
   * (P5 of docs/plans/braces-brackets-plan.md, `interactions/stamps/groupStamp.ts`).
   *
   * ⭐ **It is the ARM half of his rule of 2026-08-29**: *"if no staff is selected we arm a stamp and
   * apply to the staff we click."* The APPLY half never reaches here — a selection that names staves
   * writes immediately and arms nothing (`PaletteController.pressGroupSymbol`).
   *
   * ⭐ **It carries the SYMBOL**, like the hairpin's `cresc`/`dim` and for the same reason: the brace
   * and the bracket are two palette rows that must light independently, ⛔ not one tool with a
   * setting.
   *
   * ⛔ It carries no LENGTH — a click names a STAFF, and the armed duration says nothing about that
   * (`false` in {@link MARKING_TOOL_USES_ARMED_LENGTH}).
   *
   * ⭐ **It DOES ghost** — the sign follows the pointer (`engine/rendering/ghosts/GroupSignGhost.ts`), so
   * this tool is NOT in {@link scoreCursorClass}'s blue-pointer list. ⚠️ It shipped ghostless in P5
   * on the objection that *"a grouping sign's preview needs the STAFF SPAN the click will make"* —
   * which was the BARLINE's objection verbatim and wrong for its reason: the armed click applies to
   * ONE staff, and the cursor says WHAT the click makes, not where the engraver puts it.
   *
   * ⛔ `subBracket` has no ghost — SMuFL has no glyph for it, and it cannot be armed anyway (no
   * palette button by his call; the console applies rather than arms).
   */
  | { kind: 'group'; symbol: NonNullable<StaffGroup['symbol']> }
  | { kind: 'dynamic'; dynamic: DynamicTool }
  | { kind: 'tempo'; tempo: TempoTool }
  /** ADDITIVE: pressing another articulation key grows the set; all get stamped together. Emptying
   *  it disarms. Distinct from the `accent`/`staccato`/`tenuto` flags, which arm for the next note
   *  ENTERED — this stamps notes that already exist. */
  | { kind: 'articulation'; types: ArticulationType[] }
  /** SINGLE-valued: a note has one accidental state, so a different key SWAPS rather than stacks.
   *  Distinct from `selectedAccidental`, which arms for the next note ENTERED. */
  | { kind: 'accidental'; sign: Accidental }
  /** SINGLE-valued for the accidental's reason: a note carries ONE tremolo, so pressing another
   *  mark swaps it. Marks notes that already have their length, like the accidental stamp.
   *  Distinct from {@link EditorState.selectedTremolo}, which arms the mark for the next note
   *  ENTERED — the same split the accidental has. See docs/plans/tremolo-plan.md §2 and §10. */
  | { kind: 'tremolo'; tremolo: TremoloMark }
  /** ⭐ A PARENTHESISED head's brackets (docs/plans/parenthesised-note-plan.md P4b): a click puts `shape`
   *  on the head clicked — a note's or a grace's. ⛔ ADDITIVE ONLY — a head already in brackets is left as
   *  it is (his word: *"like clicking a sharp on a note that already has a sharp"*). Distinct from
   *  {@link EditorState.selectedEnclosure}, which enters notes born in brackets — the tremolo's split. */
  | { kind: 'headEnclosure'; shape: HeadEnclosure }
  /** ⭐ VALUELESS — a GLISSANDO from the head clicked (docs/plans/glissando-plan.md; his ask, 2026-09-25: the
   *  `gliss` button with nothing selected arms it). ⛔ ADDITIVE ONLY, the brackets' rule — a head that already
   *  carries one is left as it is. Named `glissandoLine`, the selected kind's name (`lint:hubs`). */
  | { kind: 'glissandoLine' }
  /** VALUELESS — a note ties to the next slot or it does not. */
  | { kind: 'tie' }
  /** The COUNT a click writes — 1, 2 or 3 (docs/plans/multiple-dots-plan.md D5). The one stamp that also
   *  applies to RESTS. */
  | { kind: 'dot'; count: number }
  /** VALUELESS, but not for the others' reason: a rest is nothing WITHOUT a length, so rather than
   *  carry its own it READS the armed one (`selectedDuration` + `selectedDots`) — the very fields the
   *  duration and dot keys already set. One source of truth: a `{ duration }` here would be a second
   *  copy to keep in step, which is the N² problem this union was built to delete. It is why this is
   *  the only tool the note-entry keys stay LIVE under — see {@link MARKING_TOOL_USES_ARMED_LENGTH}. */
  | { kind: 'rest' }
  /**
   * ⭐ The FEATHER stamp, armed by the Feathered Beam window's OK — a click places ONE note carrying
   * a fan of `attacks` attacks over that note's own written length.
   *
   * It carries its OWN length (`unit` + `dots`) where the rest stamp reads the armed one, and the
   * difference is not a style choice: a rest tool is armed by a KEY, beside the duration keys that
   * are still lit and still working, so reading them is reading what you can see. This tool is armed
   * by a DIALOG in which you have just said, in as many words, how long the gesture lasts. Taking
   * that from `selectedDuration` instead would make the dialog's own answer a suggestion the next
   * press of `3` could quietly overrule — hence `false` in {@link MARKING_TOOL_USES_ARMED_LENGTH}.
   *
   * `direction` is the model's own (`FanMark.direction`), so nothing between here and `setFan`
   * translates it.
   */
  | { kind: 'fan'; attacks: number; unit: NoteDuration; dots: number; direction: 'accel' | 'rit' }
  /**
   * ⭐ The GRACE stamp (`docs/plans/grace-notes-plan.md` §3, D6 — decided 2026-09-22): a click on a
   * note hangs a grace on it, at the click's PITCH, drawn as the ARMED length — the rest tool's rule,
   * and for its reason: the tool is armed beside the duration keys, which stay lit and live, so what
   * you see is what it places ({@link MARKING_TOOL_USES_ARMED_LENGTH}). `form` is read only when the
   * click CREATES the group (the slash is the group's, Gould p. 126); `side` — ⏭️ P5 brings `after`.
   */
  | { kind: 'grace'; form: GraceForm; side: GraceSide }
  /**
   * ⭐ The BRACKETED grace stamp (`docs/plans/bracketed-grace-plan.md` P2): a click on a note puts a
   * bracketed grace beside it, at the click's PITCH, its head drawn as the ARMED length — the grace's
   * rule (B7 revised: a half's head is hollow). `side` — ⏭️ P5 brings `after`.
   */
  | { kind: 'bracketedGrace'; side: BracketedSide }
  /** VALUELESS — Ctrl+E with nothing selected. The click-to-type expression tool: it places a
   *  custom-text dynamic and opens the inline editor BLANK (no placeholder to clear), rather than
   *  dropping a placeholder like `{ kind:'dynamic'; dynamic:'text' }`. It previews NO ghost — a blue
   *  cursor signals placement instead — so it is the one marking tool with nothing to draw at the
   *  pointer. Always the custom-text/inline flavour, so it carries nothing. See
   *  MouseController.placeDynamicEntryAtClick. */
  | { kind: 'dynamicEntry' }
  /**
   * VALUELESS — the SLUR stamp, armed by `s` (or the Lines window) with no notes selected. A slur
   * is a relation between notes that already exist, so there is nothing to carry: WHICH notes it
   * spans is resolved at click time, exactly as the tie stamp's is.
   *
   * It previews NO ghost — the blue pointer says "click a note to place one" — because a slur is
   * drawn between two notes and there is no such pair until the click picks the first. See
   * {@link scoreCursorClass} and `interactions/stamps/slurStamp.ts`.
   */
  | { kind: 'slur' }
  /**
   * The HAIRPIN stamp, armed by `H` (cresc.) / `Shift+H` (dim.) — or the Lines window — with
   * nothing selected. A click on a note places a wedge from it through the end of the next slot.
   *
   * ⭐ It CARRIES ITS TYPE, where the slur beside it carries nothing, and the difference is real:
   * `cresc` and `dim` are two tools with two keys and two palette rows, not one tool with a
   * setting. Arming the other one must replace this (which `armMarkingTool` does by reassigning the
   * field), and the palette's two buttons must be able to light independently.
   *
   * ⛔ NO ghost — the blue pointer, like the slur, and for the slur's reason: a wedge is drawn
   * BETWEEN two points and the click has only picked one, so a ghost wedge at the pointer would be
   * previewing a length the click is not going to make. See {@link scoreCursorClass} and
   * `interactions/stamps/hairpinStamp.ts`.
   */
  | { kind: 'hairpin'; type: 'cresc' | 'dim' }
  /**
   * The OTTAVA stamp, armed from the Lines window with nothing selected. A click on a note puts an
   * octave line over that note.
   *
   * ⭐ **It CARRIES ITS SHIFT**, like the hairpin beside it and for the hairpin's reason: `8va` and
   * `8vb` are two tools with two palette rows that must light independently, not one tool with a
   * setting. ⚠️ Signed and ranged exactly as `Ottava.shift`, so `15ma` is a third row and not a
   * second field — the same "one signed number IS the statement" the model rests on.
   *
   * ⛔ It carries no LENGTH: a click's line covers the note it lands on, and a longer one takes its
   * extent from the notes it is placed over — never from the armed duration (`false` in
   * {@link MARKING_TOOL_USES_ARMED_LENGTH}).
   *
   * ⭐ It DOES ghost — the NUMERAL follows the pointer (`engine/rendering/ghosts/OttavaGhost.ts`), so this
   * tool is NOT in {@link scoreCursorClass}'s blue-pointer list. His call, 2026-08-17, the day after
   * the trill's and in the same words (*"same thing"*), and this is the tool it helps most: two
   * palette rows differing in one signed number armed IDENTICALLY behind a blue caret. ⛔ The
   * BRACKET is not previewed — a dashed line has a length the click has not picked. See
   * {@link toolGhost} and `interactions/ottavaStamp.ts`.
   */
  | { kind: 'ottava'; shift: -3 | -2 | -1 | 1 | 2 | 3 }
  /**
   * VALUELESS — the TRILL stamp, armed from the Lines window with nothing selected. A click on a
   * note trills that note.
   *
   * It carries nothing, unlike the hairpin beside it: `cresc` and `dim` are two tools, but there is
   * only one trill. And it carries no LENGTH either — a one-note trill is a finished ornament whose
   * extent comes from the ties, so there is nothing for a click to size (`false` in
   * {@link MARKING_TOOL_USES_ARMED_LENGTH}).
   *
   * ⭐ It DOES ghost — a `tr` follows the pointer (`engine/rendering/ghosts/TrillGhost.ts`), and so it is
   * NOT in {@link scoreCursorClass}'s blue-pointer list. It was, until his call of 2026-08-17: the
   * old reading was that a trill is drawn ABOVE music the click has not picked, so a ghost would
   * preview a position nothing has chosen — but what the cursor has to say is WHAT the click makes.
   * See {@link toolGhost} and `interactions/trillStamp.ts`.
   *
   * ⛔ And no keyboard shortcut arms it — his call, 2026-08-13. See docs/plans/trill-plan.md §6.
   */
  | { kind: 'trill' }
  /**
   * VALUELESS — the SUSTAIN PEDAL stamp, armed from the Lines window with nothing selected. A click
   * on a note puts a pedal under it, held through that note.
   *
   * It carries nothing, like the trill above and unlike the two hairpin rows: `cresc` and `dim` are
   * two tools with two buttons, but there is only one sustain pedal — sostenuto and una corda, when
   * they come, are two more ROWS and a `type` on the model, not a field here.
   *
   * ⛔ It carries no LENGTH either: a click's pedal holds the note it lands on, and a longer one
   * takes its extent from the notes it is placed over — never from the armed duration (`false` in
   * {@link MARKING_TOOL_USES_ARMED_LENGTH}).
   *
   * ⭐ It DOES ghost — `Ped.` follows the pointer (`engine/rendering/ghosts/PedalGhost.ts`), parked BELOW it
   * since that is the side of the staff the mark goes, so this tool is NOT in
   * {@link scoreCursorClass}'s blue-pointer list. His call, 2026-08-17, completing the ladder family
   * the trill and the ottava started that day. ⛔ The LIFT (`✻`) is not previewed — a pedalling has a
   * length the click has not picked. See {@link toolGhost} and `interactions/pedalStamp.ts`.
   *
   * ⛔ And no keyboard shortcut arms it — his call, the trill's and the ottava's. Sibelius spells it
   * `P`, and ours is taken: `p` is PLAY (docs/plans/pedal-plan.md §7).
   */
  | { kind: 'pedal' }
  /** VALUELESS — Ctrl+Alt+T with nothing selected. The tempo twin of `dynamicEntry`: places a
   *  placeholder tempo mark and opens the edit box BLANK to type the whole mark. Same NO-ghost +
   *  blue-cursor treatment. See MouseController.placeTempoEntryAtClick. */
  | { kind: 'tempoEntry' }
  /**
   * ⭐ The BARLINE stamp — the final bar, the open repeat, the end repeat — armed by a palette press
   * with nothing (or a note) selected. A click puts the sign on the clicked BAR, on that sign's own
   * SIDE of it (`interactions/stamps/barlineStamp.ts`, docs/plans/barline-types-plan.md P4).
   *
   * ⭐ It CARRIES ITS SIGN, like the hairpin's `type` and the ottava's `shift` and for their reason:
   * three palette buttons that must light independently, not one tool with a setting.
   *
   * ⛔ It carries no LENGTH — a barline is a BOUNDARY, and the armed duration means nothing to it
   * (`false` in {@link MARKING_TOOL_USES_ARMED_LENGTH}).
   *
   * ⭐ It DOES ghost — the SIGN follows the pointer (`engine/rendering/ghosts/BarlineGhost.ts`), so this
   * tool is NOT in {@link scoreCursorClass}'s blue-pointer list. It shipped without one, on the
   * argument that a barline stands on a boundary and never at the pointer; ⭐⭐ HIS call the same
   * day — *"where is the ghost? … we need ghosts for every case using the glyph"* — and the argument
   * was the pedal's, already answered: the cursor's job is WHAT the click makes, not where the
   * engraver puts it. Three buttons that arm identically are exactly the `8va`/`8vb` case.
   */
  | { kind: 'barline'; sign: BarlineSign }
  /**
   * ⭐ The STAMPED full-bar rest (docs/plans/voice-measure-rest-plan.md P2, `interactions/stamps/barRestStamp.ts`)
   * — a click on a bar says *"this voice is silent for the whole bar"*, in the ACTIVE voice
   * ({@link EditorState.activeVoice}), voice 1 included. VALUELESS: the voice is read at the click,
   * so switching voice while it is armed just changes which lane the next click writes.
   *
   * ⛔ No LENGTH — a full-bar rest has the BAR's (`false` in {@link MARKING_TOOL_USES_ARMED_LENGTH}).
   * ⚠️ Named `barRest`, not `measureRest`: `lint:hubs` reads a kind as a word sequence, and
   * `measureRest` would match every `isMeasureRest`.
   */
  | { kind: 'barRest' }

/**
 * The length the editor starts from, and returns to. A quarter, undotted — the value
 * `createEditorState` mints, `PaletteController.resetToDefaults` restores, and a fresh rest stamp
 * arms with. It was written out at each of those sites; naming it is what makes "the default
 * duration" a thing the code can say rather than three `'q'`s that happen to agree.
 */
export const DEFAULT_DURATION: NoteDuration = 'q'
export const DEFAULT_DOTS = 0
/** Beaming left to the engraver — the value `createEditorState` mints and `resetToDefaults` restores. */
export const DEFAULT_BEAM: BeamMode = 'auto'

/**
 * Does the armed tool USE the note-entry armed length (`selectedDuration` + `selectedDots`)?
 *
 * This is the ONE question that decides whether the duration and dot keys stay live while a tool is
 * armed. The answer used to be "never": every marking tool arms into entry mode but enters no note,
 * so a lit duration key would claim a quarter note was coming while what was really armed was a clef
 * (`92fbe3d`). The rest tool is the first counter-example — a rest IS a duration, so its keys must
 * keep working, and pressing one must retune the armed rest instead of ending it.
 *
 * A Record and not `kind === 'rest'`, for the reason `MEASURE_RENDER_ROLE` is one: a tenth tool
 * cannot be added without answering this, and the answer is not guessable from the outside. An
 * earlier list of "the stamp kinds" encoded no real distinction and rotted; this one encodes a real
 * property — does the tool have a length of its own to place?
 */
export const MARKING_TOOL_USES_ARMED_LENGTH: Record<MarkingTool['kind'], boolean> = {
  rest: true,        // a rest is nothing without a length
  grace: true,       // a grace is DRAWN as a written value (never counted), read off the lit keys like the rest's
  bracketedGrace: true, // its HEAD is drawn as a written value (B7 revised: a half is hollow), read off the lit keys like the grace's
  fan: false,        // ALSO a length — but its OWN, typed in the dialog that armed it (see the member)
  clef: false,       // the four below place OBJECTS — a length means nothing to them
  timeSignature: false,
  keySignature: false, // a signature is a BOUNDARY statement — "this bar is in E♭" — like the meter
                       //   beside it: there is no length for a click to give it
  group: false,      // a click names a STAFF, and a duration says nothing about which staff
  dynamic: false,
  dynamicEntry: false, // places a text mark; a length means nothing to it (like `dynamic`)
  tempo: false,
  tempoEntry: false, // places a tempo mark; a length means nothing to it (like `tempo`)
  articulation: false, // the four stamps mark notes that ALREADY have their length
  accidental: false,
  tie: false,
  glissandoLine: false, // a line from the head clicked — no length of its own
  slur: false,        // a relation between notes that already have their lengths, like the tie
  trill: false,       // ⭐ a one-note trill is COMPLETE, and a longer one takes its extent from the
                      //    notes it is placed over — never from the armed duration
  ottava: false,      // ⭐ it HAS a length — the MUSIC's, taken from the notes it is placed over.
                      //    Identical to the hairpin below, and for exactly the same reason.
  pedal: false,       // ⭐ …and so does the pedal, on the same terms: how long the damper is down is
                      //    a fact about the music it is placed over, ⛔ never the lit duration keys.
  hairpin: false,     // ⭐ it HAS a length — but a MUSICAL one, taken from the notes it is placed
                      //    over, never from the armed duration. The rest stamp's `true` means "read
                      //    the lit duration keys"; a hairpin never does.
  dot: false,
  tremolo: false,     // marks a note that already has its length, like the accidental stamp
  headEnclosure: false, // a mark on a head that ALREADY has its length and pitch (P4b)
  barline: false,     // ⭐ a BOUNDARY between bars — it has no length of its own and reads nobody's
  barRest: false,     // ⭐ a full-bar rest has the BAR's length, never the armed one
}

/**
 * The armed tuplet's NORMAL side, in the shape the creation calls take — or `undefined`, which is
 * both "nothing armed" and "both sides are the same note value" (they are the same instruction to
 * `createTuplet`, which is why one helper covers both).
 *
 * A free function so the two entry sites — mouse and keyboard — cannot spell the unwrapping
 * differently, which is how one of them ends up quietly dropping the field.
 */
export function armedNormalSide(
  armed: EditorState['armedTuplet'],
): { duration: NoteDuration; dots?: number; count?: number } | undefined {
  if (!armed?.normalDuration) return undefined
  return { duration: armed.normalDuration, dots: armed.normalDots, count: armed.normalCount }
}

/**
 * SPEND the armed tuplet: a tuplet that has just been created is no longer waiting to be created.
 *
 * A tuplet arms like a stamp but is not used like one. A stamp stays armed because you place several
 * — five staccatos, three clefs — and each press is a whole act. A tuplet's press builds a GROUP, and
 * what you do next is fill it: the notes after the first belong INSIDE the group you just made, and
 * they get there through the ordinary entry path (which joins the tuplet at that beat). Left armed,
 * the next click outside the group silently starts a SECOND tuplet — a ratio you set once and got
 * twice.
 *
 * Only on success. A refused placement has spent nothing, and disarming there would make a
 * mis-aimed click cost you the setting.
 *
 * Reassigned, never mutated — the observable Proxy traps the SET (see the note at the top of this
 * file). A free function for the same reason {@link armedNormalSide} is one: two entry sites, one
 * rule, spelled once.
 */
export function spendArmedTuplet(state: EditorState): void {
  state.armedTuplet = null
}

/**
 * The armed tuplet's M **for the bar it is about to land in** — derived from the meter when the
 * arming asked for that, and otherwise exactly what was armed.
 *
 * A free function for the same reason {@link armedNormalSide} is one: the mouse, the keyboard and the
 * ghost all have to answer it identically, and the ghost showing `5:4` over a bar that will get 5:3
 * is a preview of a different tuplet.
 *
 * The fallback is the point of `Ctrl+2` in 4/4: the meter has no duplet, so the rule declines, and
 * the preset's own 2:3 is armed instead — an unusual tuplet, deliberately chosen, and the mark says
 * so by printing the ratio (see `autoNumberStyle`).
 */
export function armedTupletM(
  armed: NonNullable<EditorState['armedTuplet']>,
  unit: NoteDuration,
  unitDots: number,
  meter: TimeSignature,
  beat: Fraction,
): number {
  if (!armed.deriveM) return armed.notesOccupied
  return deriveTupletM(armed.numNotes, unit, unitDots, meter, beat) ?? armed.notesOccupied
}

/**
 * ⭐ **Does the tool place a PITCH of its own?** — then an accidental press is a statement about THAT
 * pitch, exactly as in note entry, and it arms `selectedAccidental` for the next click instead of
 * swapping to the accidental stamp (his report, 2026-09-22: *"i select the grace to stamp, then select
 * the accidental … what is expected is that we arm grace + accidental"*).
 *
 * The same shape as {@link MARKING_TOOL_USES_ARMED_LENGTH} and for its reason: total over the union
 * (`lint:tables`), so a new tool cannot arrive without answering it.
 */
export const MARKING_TOOL_ENTERS_PITCH: Record<MarkingTool['kind'], boolean> = {
  grace: true,          // a grace is a NOTE, at the click's pitch — the one tool that writes a pitch
  bracketedGrace: true, // …and so is a bracketed grace: an accidental press is a statement about ITS pitch
  rest: false,          // a rest has no pitch
  fan: false,           // its pitch is the click's, but the fan is ENTRY of its own (the dialog's)
  clef: false,
  timeSignature: false,
  keySignature: false,
  group: false,
  dynamic: false,
  dynamicEntry: false,
  tempo: false,
  tempoEntry: false,
  articulation: false,
  accidental: false,    // it IS the accidental — a press swaps or disarms it (`setAccidental` case 0)
  tie: false,
  glissandoLine: false, // a line FROM a note — no pitch of its own
  slur: false,
  trill: false,
  ottava: false,
  pedal: false,
  hairpin: false,
  dot: false,
  tremolo: false,
  headEnclosure: false, // a mark on a head that ALREADY has its length and pitch (P4b)
  barline: false,
  barRest: false,       // a rest has no pitch
}

/** The articulations armed for the next note entered — or the next GRACE stamped (the note-entry
 *  flags `accent` / `staccato` / `tenuto`); undefined when none. */
export function pendingArticulations(state: EditorState): ArticulationType[] | undefined {
  const arts: ArticulationType[] = []
  if (state.accent) arts.push('accent')
  if (state.staccato) arts.push('staccato')
  if (state.tenuto) arts.push('tenuto')
  return arts.length ? arts : undefined
}

/** Whether the armed tool (if any) places a pitch of its own — see {@link MARKING_TOOL_ENTERS_PITCH}. */
export function armedToolEntersPitch(state: EditorState): boolean {
  const tool = state.selectedMarkingTool
  return tool ? MARKING_TOOL_ENTERS_PITCH[tool.kind] : false
}

/** Whether the armed tool (if any) uses the armed length — see {@link MARKING_TOOL_USES_ARMED_LENGTH}.
 *  False with nothing armed: the keys are live then for the ordinary reason (note entry). */
export function armedToolUsesLength(state: EditorState): boolean {
  const tool = state.selectedMarkingTool
  return tool ? MARKING_TOOL_USES_ARMED_LENGTH[tool.kind] : false
}

/**
 * The armed tool IF it is of `kind`, else null — the read half of {@link MarkingTool}, typed so the
 * payload narrows: `armedTool(state, 'clef')?.clef` is a `Clef`. Prefer narrowing on `.kind`
 * directly inside a dispatch; this is for the one-kind-or-nothing reads (a palette button asking
 * "am I the armed one?").
 */
export function armedTool<K extends MarkingTool['kind']>(
  state: EditorState,
  kind: K,
): Extract<MarkingTool, { kind: K }> | null {
  const tool = state.selectedMarkingTool
  return tool?.kind === kind ? (tool as Extract<MarkingTool, { kind: K }>) : null
}

/** Compile-time exhaustiveness: a `switch` over {@link MarkingTool} that forgets a kind fails to
 *  build here, which is what makes adding a ninth tool safe instead of a memory test. */
export function assertNeverTool(tool: never): never {
  throw new Error(`Unhandled marking tool: ${JSON.stringify(tool)}`)
}

/** Which OPEN join of a cross-system slur is armed for keyboard nudging — set by clicking an
 *  orange segment-endpoint square (docs/plans/multisystem-slur-segment-endpoint-offset-plan.md). */
export type SlurSegmentEndpoint =
  | { role: 'begin' }
  | { role: 'end' }
  | { role: 'middle'; ordinal: number; side: 'left' | 'right' }

/**
 * WHICH round (amber) shape handle is picked — the pair of Bézier control points that bend the arc.
 *
 * ⭐ Addressed by SEGMENT, not just by index: a cross-system slur draws its own pair of dots per
 * segment, so `cpIndex` alone would light up one dot on every system at once. `segmentRole` absent
 * means the single-arc case, which has exactly one pair. (Same address the drag already reads off
 * the handle — `MouseController.handleSlurHandleMouseDown` — so nothing new is being derived.)
 */
export interface SlurControlPointHandle {
  cpIndex: 0 | 1
  segmentRole?: 'begin' | 'middle' | 'end'
  segmentOrdinal?: number
}

/**
 * The ONE on-score element that is selected, or none — the single-select half of the selection.
 *
 * WHY ONE FIELD, the same argument as {@link MarkingTool} one axis over. These were twenty-odd
 * independent scalars (`selectedClefMeasure`, `selectedDynamicId`, `selectedSlurId`, …). They are
 * mutually exclusive — you have picked a clef, or a dynamic, or a barline, never two — but nothing
 * said so, and the only thing preventing "the dynamic and the tie are both selected" was FOUR
 * hand-maintained clear-lists covering different subsets of the fields, in four different files.
 *
 * They had already diverged, exactly as the marking tools did before their union: `selectNotes` →
 * `clearScalarSubSelections` named seventeen fields and missed the dynamic, the tempo mark and the
 * tuplet, so replacing the selection with notes left a picked dynamic selected — highlighted, and
 * still what Delete would act on. Nothing was wrong with any one of those lists; there were four.
 *
 * Holding it in one value makes that unrepresentable rather than merely unreached: **selecting IS
 * clearing**, so there is nothing to keep in sync, and the four lists collapse to `= null`. Dispatch
 * by `switch (el.kind)` with an exhaustiveness check ({@link assertNeverElement}) — a fifteenth kind
 * cannot be added without the compiler naming every site that must handle it.
 *
 * ⛔ **Notes are deliberately NOT here.** `selectedItems` / `selectedNoteId` / `selectionPivotId` /
 * `selectionBase` stay their own thing: notes are a genuine MULTI-selection with an anchor and a
 * pivot, and the kinds below are single-select. Folding them together would destroy that
 * distinction rather than clarify it. Two of the kinds below (`articulation` and `measureRange`)
 * ride ALONGSIDE the set — the union field is their anchor, exactly as `selectedNoteId` is the
 * note set's.
 *
 * ⚠️ Always REASSIGNED, never mutated in place: the observable Proxy traps the SET on
 * `selectedElement`, so `state.selectedElement.endpoint = 'start'` changes the value and tells
 * nobody. Read it by narrowing on `.kind`, or with {@link selectedOf} for one-kind-or-nothing.
 */
export type SelectedElement =
  /** A clef change, addressed POSITIONALLY — there is no clef object to hold an id, so the
   *  (measure, beat, staff) triple IS the identity. `beat` 0 is the opening clef. */
  | { kind: 'clef'; measure: number; beat: number; staff: number }
  /** The on-score time-signature glyph in a measure. Distinct from the armed
   *  `{ kind: 'timeSignature' }` MARKING tool (the meter waiting to be placed). */
  | { kind: 'timeSignature'; measure: number }
  /**
   * ⭐ A KEY SIGNATURE — the row of signs drawn at a bar's head, on one staff.
   *
   * Positional and per-STAFF, the clef's shape exactly and for the clef's reason: the model stores
   * a key change per staff (`Measure.keys`, `staffId` absent = staff 0), because Bartók writes four
   * sharps in one hand against four flats in the other. So the (measure, staff) pair IS the
   * identity — there is no signature object to hold an id.
   *
   * ⚠️ **The measure is the one the signs are DRAWN in, which is not always the one that CHANGED
   * the key**: a system head reprints the signature in force, so selecting it names that bar. Both
   * `keyOps.setKeyAt` and `removeKeyAt` are addressed the same way and normalize on their own —
   * asking for the key already in force at a reprint stores nothing, and removing where nothing is
   * stored answers false. ⛔ So this selection never has to know which of the two it is looking at.
   *
   * ⛔ A C-major signature has NO ink and so cannot be selected at all — the first kind whose valid
   * state is zero glyphs, and what the SIGNPOST is owed for (docs/plans/key-signature-plan.md §5).
   */
  | { kind: 'keySignature'; measure: number; staff: number }
  /**
   * The line that ENDS this measure.
   *
   * Positional, and with no staff, because a barline has no object in the model at all: the
   * `measures` array IS the barline spine, so what is selected is a BOUNDARY. And it is one line
   * per system, not per staff: a barline is a system-wide statement like the time signature (which
   * is why the highlight paints every staff of the measure), unlike a clef, which each staff
   * states for itself.
   */
  | {
      kind: 'barline'
      measure: number
      /**
       * ⭐⭐ **WHICH STAFF THE PRESS LANDED ON — ⛔ NOT part of the boundary's identity.** The
       * selection above is still ONE system-wide line: the highlight lights every staff, Delete
       * removes the sign from all of them, and the Properties panel reports the boundary. This field
       * says only *where you were standing when you picked it*.
       *
       * ⭐ It exists for the JOIN SQUARES, his call 2026-08-28: *"we should show the blue square just
       * in the stave we clicked and not in all staves"*. A three-staff system offers four handles,
       * and all four writing one score-wide fact is a lot of blue for one gesture; the staff you
       * clicked names the one or two that are about the gaps you can see yourself working in
       * (`interactions/elements/barlineJoinHandles`).
       *
       * ⚠️ **Absent is legal and means "no staff in particular"** — a selection made by the keyboard
       * walk carries the one it came from, but a programmatic one (playback's start line) has no
       * press behind it, and then EVERY gap's squares are offered. ⛔ Not "staff 0": that would be a
       * guess about where the user is, and it would hide half the handles for no reason.
       *
       * ⭐⭐ **AND A JOIN DRAG MOVES IT** — the press sets the pair, the drag carries it across the
       * gap (`squareAtPointer`, and `MouseController.moveJoinSquare`). So read this pair as *where
       * the square is standing*, of which the press is only the first answer.
       */
      staff?: number
      /**
       * ⭐⭐ **WHERE ON THE LINE THE PRESS LANDED** — and so which ONE join square is offered: `top`
       * shows the square over the staff (the gap above it), `bottom` the square under it (the gap
       * below), and **`gap` offers NONE**.
       *
       * ⭐ **`gap` is a press on the ink BETWEEN two staves**, which a joined barline now answers
       * (`ElementInfo`'s `'barline-gap'`). His call, 2026-08-28: *"when i select the barline in the
       * midle, in the white space i dont need to see the square, the square is related just to the
       * stave"*. Right — a handle marks the END of a staff's line, and a press out in the gap is at
       * no end: the line is already there, and what you wanted was the barline, not a handle.
       * ⛔ It is NOT the same as absent, which means *no press told us* and offers every square.
       *
       * ⭐ **THE SPOT YOU CLICK IS THE CHOICE** — his call, 2026-08-28: *"the spot to click is
       * critical… if the user click in that area we show the blue square related with that"*. It is
       * Sibelius's own gesture, and the research holds the sentence: *"Click carefully at the top or
       * bottom of a normal barline… a purple square 'handle' will appear"* (Reference 2022.3 §4.5,
       * p. 343). MuseScore 4 shows ONE grip too — `BarLine::gripsPositions` returns exactly one, at
       * the bottom, the top one commented out. ⇒ ⛔ never two at once, which is what he saw and what
       * made him ask.
       *
       * ⚠️ Absent means the spot is unknown (a keyboard walk that never had a press to read), and
       * then BOTH of that staff's squares are offered rather than a guessed one.
       *
       * ⭐⭐ **A JOIN DRAG REWRITES IT MID-GESTURE.** Pulling the square past the middle of its gap
       * flips the join AND teleports the square to the far end of that gap — his call, 2026-08-28:
       * *"so is clear visually of the gesture"* — and this field with {@link staff} is exactly how
       * that is drawn, since the far square was built already and only filtered out. ⛔ So the name
       * is now half the story: it is the square's END, and the press merely sets it first.
       */
      pressedAt?: 'top' | 'bottom' | 'gap'
    }
  /**
   * ⭐⭐ **THE OPEN REPEAT** (`|:`) — the line that OPENS this measure, and the one barline sign that
   * is NOT a boundary selection.
   *
   * 🚨 **HIS REPORT, 2026-08-26** — *"I can not highlight open repeat on the beginning of the
   * score"*, and it is not a missing hit-box: `barline` above names *the line that ENDS bar N*, so
   * the sign opening bar 1 has no measure to be named by. Two facts make this its own kind rather
   * than a `side` field on that one:
   *
   *  - **it can stand at no boundary at all.** A bar with a header pushes its repeat past the
   *    clef/key/meter (Gould p. 234, `BarlineRenderer.displacedRepeatX`) — and bar 1 always has one;
   *  - **at a `:||:` junction two statements meet on one line**, and each has to be separately
   *    selectable so Delete and the highlight act on the half that was clicked (his second report the
   *    same day). ONE OWNER PER LINE is the model's rule; this is its selection.
   *
   * Positional and staff-less for `barline`'s reasons: a repeat is a system-wide statement
   * (docs/plans/barline-types-plan.md §2), drawn once per staff, and `measure.repeatStart` is where the
   * model keeps it.
   */
  | { kind: 'repeatStart'; measure: number }
  /**
   * 🚧 **ONE LINE OF THE SKETCHED HEADER at the top of the first page** — the title or the composer
   * (`engine/rendering/ScoreHeaderPass` — read its ⛔ note before building on any of this).
   *
   * ⭐ **ONE KIND FOR BOTH, discriminated by `field`.** They differ in nothing a selection cares
   * about — same press, same paint, same Delete — so two kinds would be two rows in six tables
   * saying the same thing. ⚠️ `field` is the `ScoreTextField` the whole family carries
   * (`engine/models/scoreTextOps`), ⛔ never a second copy of that union.
   *
   * ⭐ **No id and no position**, and that is the honest shape of what is there today: every other
   * kind carries one because the model holds an object (or a boundary) behind it, where these are
   * two optional strings on `Score`. ⛔ **A fact about the SKETCH, not a design.** The real thing is
   * a FRAME of text items each with its own id, placement and overrides; when it arrives this member
   * is replaced by one carrying that id, not extended with fields.
   */
  | { kind: 'scoreText'; field: ScoreTextField }
  /** An on-score dynamic, selected for removal/edit. Distinct from the armed
   *  `{ kind: 'dynamic' }` marking tool. */
  | { kind: 'dynamic'; id: string }
  /** An on-score tempo mark, selected for removal/edit. Distinct from the armed
   *  `{ kind: 'tempo' }` marking tool. */
  | { kind: 'tempo'; id: string }
  /** ⭐ A user SYMBOL — a SMuFL glyph anchored to an event (docs/plans/symbol-plan.md P3), by its own id:
   *  several may share one note, so the note cannot name it. */
  | { kind: 'glyphMark'; id: string }
  // Technique text (`pizz.`) — by its own id: several may stand on one note (docs/plans/technique-text-plan.md T4).
  | { kind: 'techniqueText'; id: string }
  /** One SYLLABLE of the sung words, by its own id (docs/plans/lyrics-plan.md L4). */
  | { kind: 'lyricSyllable'; id: string }
  /** The held line or the hyphens after a syllable, by THAT SYLLABLE's id: they are derived from it. */
  | { kind: 'lyricConnector'; id: string }
  | { kind: 'tuplet'; id: string }
  /**
   * An on-score slur, plus WHICH of its handles (if any) the arrows nudge.
   *
   * `endpoint` is a true end (a blue square); `segmentEndpoint` is an OPEN join of a cross-system
   * slur (an orange one); `controlPoint` is a round SHAPE handle. All three are mutually exclusive —
   * picking one drops the others — which is now one object's business rather than fields that had
   * to be cleared together at seven sites. `segmentSpanCount` is the live system count captured when
   * the join was armed, passed to `nudgeSlurSegmentEndpoint` as the override's reset signature.
   *
   * ⭐ `controlPoint` began as a field to be SEEN rather than nudged — grabbing a round handle
   * already disarmed whatever square was armed, and the only thing missing was that nothing on
   * screen said which dot you had picked (his ask, 2026-08-17). The arrows reached the curve dots
   * later the same day (`./slurHandleNudge`), and they read exactly this field.
   */
  | {
      kind: 'slur'
      id: string
      endpoint?: 'start' | 'end'
      segmentEndpoint?: SlurSegmentEndpoint
      segmentSpanCount?: number
      controlPoint?: SlurControlPointHandle
    }
  /**
   * A hairpin wedge, by id — plus WHICH END (if any) is armed.
   *
   * ⭐ `endpoint` arrived 2026-08-17 with the two blue squares a selected wedge now draws, reached by
   * clicking one or by Tab (`./elements/hairpinHandles`). ⛔ It arms NOTHING yet: a hairpin's extent
   * is MUSICAL — `Ctrl+←/→` rewrites `length` on the model rather than nudging a cosmetic offset
   * (docs/plans/dynamics-line-and-hairpins-plan.md §4) — so unlike the slur's `endpoint` there is no
   * override behind it. It is the selection an edit would read when there is one to make.
   */
  //
  // ⭐ `breakEnd` (2026-12-29) is an ORANGE square at a system break — the slur's `segmentEndpoint`,
  // one family over — and `piece` is ONE FRAGMENT of a split wedge, picked by clicking it, so the
  // drag and the arrows move that piece alone. All three are exclusive. `spanCount` is the live
  // system count captured when either was picked, the override's reset signature (`models/hairpinBreakOps`).
  | {
      kind: 'hairpin'; id: string; endpoint?: 'start' | 'end'
      breakEnd?: HairpinBreakEndAddress; piece?: HairpinPieceAddress; spanCount?: number
    }
  /**
   * A TRILL, by id — plus WHICH END (if any) is armed.
   *
   * ⭐ `endpoint` arrived 2026-08-18 with the two blue squares a selected trill now draws, reached by
   * clicking one or by Tab (`./elements/trillHandles`) — the fifth span to get the pair, after the
   * slur, the wedge, the bracket and the pedal. ⛔ It arms NOTHING yet.
   *
   * ⭐⭐ **And when it does, it will be the SLUR's road, not the pedal's**: a trill's two anchors are
   * NOTES (`startNoteId` and an optional `endNoteId`), where a hairpin's, an ottava's and a pedal's
   * are positions in time. So an edit off one of these squares re-anchors to a neighbouring note
   * (`setTrillEnd`), never to a beat.
   *
   * ⚠️ There is no `placement` here even though the model carries one: `x` flips it on the MODEL,
   * exactly as it flips a hairpin's type, so nothing about the side needs to live in the selection.
   */
  | { kind: 'trill'; id: string; endpoint?: 'start' | 'end' }
  /**
   * An OCTAVE LINE — the numeral and its dashed bracket — plus WHICH END (if any) is armed.
   *
   * The id is the whole address, the trill's and hairpin's shape: everything about the line (which
   * staff, how much music, which way) is on the stored object, and ⭐ unlike every other span here
   * it has no VOICE to carry — an ottava governs the whole staff (see `Ottava.staffId`).
   *
   * ⭐ `endpoint` arrived 2026-08-17 with the two blue squares a selected bracket now draws, reached
   * by clicking one or by Tab (`./elements/ottavaHandles`). ⛔ It arms NOTHING yet — the hairpin's
   * own first step, and the same reason to expect the same answer later: a bracket's extent is
   * MUSICAL (which notes are displaced), so an edit off one of these squares would rewrite
   * `beat`/`length` on the model rather than nudge a cosmetic offset.
   */
  | { kind: 'ottava'; id: string; endpoint?: 'start' | 'end' }
  /**
   * A SUSTAIN PEDAL — `Ped.` and its release `✻` — plus WHICH END (if any) is armed. Named by id,
   * the ottava's shape and for its reasons: everything about it (which staff, how much music) is on
   * the stored object, and it has no VOICE — one damper serves the whole staff.
   *
   * ⚠️ **The id names the PEDAL, not the sign that was clicked**, and that is deliberate: the two
   * glyphs register separately so a press can only land on ink (docs/plans/pedal-plan.md §6.2), but they
   * are one statement, so pressing either selects the whole thing.
   *
   * ⭐ `endpoint` arrived 2026-08-18 with the two blue squares a selected pedal now draws, reached by
   * clicking one or by Tab (`./elements/pedalHandles`) — the ottava's row verbatim, and ⛔ it arms
   * NOTHING yet. ⚠️ It is not how the pedal is EDITED today either: `Ctrl+←/→` moves the LIFT
   * whichever glyph you picked and whether or not a square is armed (`resizeSelectedPedal`), which
   * predates these squares. So a selection with no `endpoint` is the ordinary one, not a degenerate
   * case.
   *
   * ⛔ And no `placement`, unlike the trill's row: a pedal is always below, so `x` has nothing to
   * flip.
   */
  | { kind: 'pedal'; id: string; endpoint?: 'start' | 'end' }
  /** A tie arc, named by the note it starts FROM (a tie is a property of that note). */
  | { kind: 'tie'; fromNoteId: string }
  /**
   * A whole articulation GROUP on one note (Sibelius-style: clicking one glyph picks them all).
   * `type` is the clicked glyph, carried for context; `null` means the group as a whole, which is
   * what every current selection path sets.
   *
   * Rides ALONGSIDE `selectedItems`, which holds the multi-selection of groups — this is its
   * ANCHOR, the last group added, exactly as `selectedNoteId` is the note set's.
   */
  | { kind: 'articulation'; noteId: string; type: string | null }
  /** An accidental glyph, named by its note plus which sign was drawn. */
  | { kind: 'accidental'; noteId: string; type: DrawnSignId | null }
  /**
   * A slot's augmentation DOTS. ONE id for ALL of them: `dots` is a single value on the
   * `Chord`/`Rest` (it modifies the duration), even though VexFlow draws one dot per notehead per
   * dot — so a chord's dots select and delete together, and "dot one head of a chord" has no
   * representation. Holds the chord's lowest pitch id (the anchor its dots register against, like
   * articulations) or a rest's own id — a rest IS its slot. No companion count: it is read live off
   * the note, exactly as the tie is read off `tiedTo`.
   */
  | { kind: 'dot'; noteId: string }
  /**
   * ⭐ A PARENTHESISED head's BRACKETS — both of them, one pair (docs/plans/parenthesised-note-plan.md
   * N10, reversed by his ask 2026-09-23: *"i want to be able to select just the parenthesis too so i can
   * remove it with delete key"*). Named by the head's pitch id: the brackets are `NotePitch.enclosure`,
   * so each head of a chord has its own pair to select. Delete takes them off, the note stays.
   */
  | { kind: 'headEnclosure'; noteId: string }
  /**
   * ⭐ A BRACKETED accidental's brackets — both, one pair (alteration-signs K3, his ask 2026-10-10: *"i should be
   * also able to select the parenthesis individual so i can delete it"*). Named by the pitch id: the brackets
   * are `NotePitch.accidentalEnclosure`. Delete takes them off; the note stays.
   */
  | { kind: 'accidentalEnclosure'; noteId: string }
  /**
   * ⭐ A GLISSANDO's line (docs/plans/glissando-plan.md P4), by its id. Delete removes it; the notes stay.
   * ⚠️ Named `glissandoLine`, ⛔ not `glissando`: `lint:hubs` reads every kind name as a word, and
   * `MusicEngine`'s facade already says `glissando` (`engine.glissando`, the commands) — the
   * `headEnclosure` precedent.
   */
  | { kind: 'glissandoLine'; id: string }
  /**
   * A slot's STEM — the anchor note id the stem registers against. A chord has ONE stem, anchored
   * on its lowest pitch, exactly as its dots and articulations are, so "the stem of one head of a
   * chord" has no representation.
   *
   * Selection ONLY, for now: nothing acts on a selected stem (no delete, no flip — `x` still flips
   * from the note). It is the pointer half of what already exists on the render side, where the
   * stem is a registered element with its own ink rect (ElementRegistry `'stem'`); a stem-length
   * drag is the obvious next thing to hang off it.
   */
  | { kind: 'stem'; noteId: string }
  /**
   * A slot's FLAG — the hook on an unbeamed 8th, 16th… — by the anchor note id, like the stem it hangs from
   * (his ask, 2026-09-28: the stem and the accidentals were selectable, the flag was not). A chord has ONE flag.
   * Selection ONLY, as the stem: nothing acts on a selected flag yet, and Delete declines — the flag is what a
   * flagged duration looks like, not an object to remove. ⚠️ Named `noteFlag`, not `flag`: `lint:hubs` counts
   * a kind's name as a WORD, and "flag" is an everyday word in the renderer (`hasFlag`, `shouldDrawFlag`).
   */
  | { kind: 'noteFlag'; noteId: string }
  /**
   * A BEAM — the whole beam of a beamed group, every line of it — by its ANCHOR, the group's first NOTE (a
   * chord's lowest pitch; a beamed rest is passed over): the id that names the same beam from one render to the next (his
   * ask, 2026-09-28). Selection ONLY, for now: nothing acts on a selected beam yet, and Delete declines.
   * ⚠️ Named `beamGroup`, not `beam`: `lint:hubs` counts a kind's name as a WORD, and "beam" is everywhere.
   */
  | {
    kind: 'beamGroup'
    noteId: string
    /** ⭐ One END of the beam PICKED by its square (his ask, 2026-09-28): the arrows then move that end only (the
     *  angle), and its square wears the armed look. Absent = the whole beam (a press on the beam itself). */
    endpoint?: 'start' | 'end'
  }
  /**
   * A slot's TREMOLO mark — the anchor note id, like the stem it rides. A slot carries ONE tremolo
   * (`setTremolo` replaces, never stacks), so there is one mark to select however many strokes it
   * draws. Its mutual exclusion with the stem used to be a comment on two fields; it is now the
   * union's doing (the marks overlap on screen and the click resolves which one you meant).
   */
  | { kind: 'tremolo'; noteId: string }
  /**
   * A contiguous run of MEASURES outlined by a blue box — a selection of bars, not of anything
   * inside them. `anchor`/`focus` hold the span's low/high bounds (every measure between them
   * inclusive). `staff` is the 0-based staff the box-select landed on — the reference staff the
   * "Staff: + Above / + Below" buttons insert relative to.
   *
   * `boxStyle` picks which box, and they are different gestures: `'double'` is the visual-only
   * Ctrl+Shift+click marker (two nested rectangles, NO objects selected), and a repeat
   * Ctrl+Shift+click GROWS the span — it only ever gets bigger. `'single'` is the Sibelius-style
   * plain-click passage selection: ONE rectangle around a single bar whose contents (notes/rests +
   * enclosed dynamics/slurs) ARE selected — so this one rides alongside a populated
   * `selectedItems`, like the articulation anchor above.
   */
  /**
   * ⭐⭐ A GROUPING SIGN — the brace, bracket or sub-bracket at a system's left edge.
   *
   * 🚨 His report, 2026-08-29: *"i'm not able to select bracket or brace… i should be able to click
   * on it and select."* ⭐ It carries the GROUP'S ID, not a staff range: the sign IS the group, and
   * Delete removes that group wherever it spans. Its box is registered from the pen in SVG space
   * (`rendering/staff/systemStart.registerSignBox`), because the brace's non-uniform scale has no
   * representation in `ElementRegistry.withScale`.
   */
  /** The icon of a line break, by the break's own id (docs/plans/line-break-plan.md P3). ⛔ Not the barline under it. */
  | { kind: 'lineBreak'; id: string }
  | { kind: 'staffGroup'; groupId: string; symbol: 'brace' | 'bracket' | 'subBracket' }
  | {
    kind: 'measureRange'
    anchor: number
    focus: number
    /**
     * ⭐ The ANCHOR staff — where the selection started. ⛔ Not "the staff this is about" in the
     * plural case: a passage may span several, and {@link focusStaff} is the other end.
     *
     * ⚠️ It keeps the anchor's meaning because ~21 sites read it for a PER-STAFF operation (the
     * size toggle, the add-staff-above/below reference, the key and barline stamps), and every one
     * of them is correct for the single-staff case it was written for. ⏭️ Each can grow to the
     * whole span when its own feature wants it — `interactions/state/measurePassage.passageOf` is the
     * one place that normalises the two ends.
     */
    staff: number
    /**
     * ⭐⭐ The other end of the STAFF span — equal to {@link staff} for a one-staff selection.
     *
     * 🚨 His report, 2026-08-29: click a bar on staff 0, shift-click it on staff 1, expecting *"the
     * measure but in both staves"*. It fell through to the note-range path because a two-staff
     * measure selection was **not representable** — this field is what makes it so.
     */
    focusStaff: number
    boxStyle: 'single' | 'double'
  }

/**
 * The selected element IF it is of `kind`, else null — the read half of {@link SelectedElement},
 * typed so the payload narrows: `selectedOf(state, 'slur')?.endpoint` is a slur endpoint. Prefer
 * narrowing on `.kind` directly inside a dispatch; this is for the one-kind-or-nothing reads (a
 * command asking "is a barline what's selected?"). The twin of {@link armedTool}.
 */
export function selectedOf<K extends SelectedElement['kind']>(
  state: EditorState,
  kind: K,
): Extract<SelectedElement, { kind: K }> | null {
  const el = state.selectedElement
  return el?.kind === kind ? (el as Extract<SelectedElement, { kind: K }>) : null
}

/**
 * ⭐ **Every id of `kind` that is selected — from BOTH halves of the selection**: the single-click
 * `selectedElement` and the `selectedItems` set a passage box fills. The two are deliberately
 * separate ({@link SelectedElement}'s note), so a command that acts on "the selected hairpins" has
 * to ask both, and asking only one is a bug that hides until someone drags a box.
 *
 * ⚠️ Kinds addressed by something other than an `id` (a clef's triple, a tie's start note) are not
 * reachable here — `'id' in x` is the gate, and they have their own readers.
 *
 * Lifted out of `HighlightController`, where it was private, when `markVoiceScope` needed the same
 * question (docs/plans/dynamic-voice-scope-plan.md P4). ⛔ Not copied: two answers to "what is selected"
 * is exactly the drift this file exists to prevent.
 */
export function selectedIdsOf(state: EditorState, kind: SelectionItem['kind']): Set<string> {
  const ids = new Set<string>()
  const element = state.selectedElement
  if (element?.kind === kind && 'id' in element) ids.add(element.id)
  for (const item of state.selectedItems.values()) {
    if (item.kind === kind && 'id' in item) ids.add(item.id)
  }
  return ids
}

/** Compile-time exhaustiveness: a `switch` over {@link SelectedElement} that forgets a kind fails
 *  to build here, which is what makes adding a fifteenth kind safe instead of a memory test. */
export function assertNeverElement(element: never): never {
  throw new Error(`Unhandled selected element: ${JSON.stringify(element)}`)
}

/**
 * The score canvas's cursor, DERIVED from state — the one place the cursor decision lives, so the
 * view only binds the result. Framework-agnostic on purpose: the class names are the layer contract
 * (the app applies them to the score box and supplies the matching styles), and the rule
 * — panning hides the pointer; a tool that places WITHOUT a ghost shows the blue pointer; otherwise
 * the default arrow — is not something the template should reimplement inline. Returns a class
 * name, not a boolean, so a fourth cursor never means touching the view again.
 *
 * ⭐ THE BLUE POINTER IS THE GHOSTLESS TOOL'S GHOST. Every other armed tool draws a preview at the
 * pointer and needs no cursor to say it is armed; these three have nothing to draw — the two
 * click-to-type entry tools (expression Ctrl+E, tempo Ctrl+Alt+T) because the mark is text you have
 * not typed yet, the slur stamp because a slur is drawn between two notes and the click has not
 * picked the first. So the TOOLS here are exactly {@link toolGhost}'s `null` cases, which is why the
 * class is no longer named for text. Keep the two in step: a tool with no ghost and no pointer is
 * armed invisibly.
 *
 * ⚠️ One entry below is NOT a tool: an armed PASTE (2026-08-19). It draws nothing at the pointer
 * either — the dashed caret it used to trail was dropped on his call — so it wants the same cursor
 * for the same reason, and `toolGhost` has nothing to say about it.
 */
export function scoreCursorClass(state: EditorState): 'cursor-none' | 'cursor-place' | 'cursor-default' {
  if (state.isPanning) return 'cursor-none'
  // ⭐ An armed PASTE is a ghostless placement too (2026-08-19), and the most ghostless of all: it
  // draws NOTHING at the pointer — *"we dont need the green carret, just the arrow"* — so the blue
  // cursor is its ONLY indicator. Ahead of the tools, because a paste can be armed while one is.
  if (state.pastePlacementArmed) return 'cursor-place'
  const kind = state.selectedMarkingTool?.kind
  // ⚠️ Every GHOSTLESS stamp must be listed here, and the list is why: these tools draw nothing at
  // the pointer, so the blue cursor is their ONLY indicator that something is armed. A tool added to
  // `toolGhost`'s `return null` arm and forgotten here arms invisibly.
  // ⚠️ The whole LADDER family left this list on 2026-08-17 — trill, ottava, pedal all grew ghosts
  // (see {@link toolGhost}) — and a tool that draws at the pointer must not ALSO take the
  // place-cursor: two indicators for one armed tool, the blue caret sitting on the very glyph it
  // stood in for. What is left are the tools with genuinely nothing to draw.
  // ⚠️ The BARLINE stamp was listed here for one afternoon on 2026-08-26 and does NOT belong: it
  // draws its sign at the pointer (`engine/rendering/ghosts/BarlineGhost.ts`), and a tool that ghosts must
  // not also take the place-cursor — see the note about the ladder family just above.
  // ⭐ `barRest` for good: the blue cursor IS its indicator — his call, 2026-09-26: *"for the full bar rest the
  //   blue cursor is enough we dont need the ghost"* (docs/plans/voice-measure-rest-plan.md P3).
  if (kind === 'dynamicEntry' || kind === 'tempoEntry' || kind === 'slur' || kind === 'hairpin' || kind === 'glissandoLine' || kind === 'barRest') {
    return 'cursor-place'
  }
  return 'cursor-default'
}

/**
 * All mutable UI state for the score editor.
 *
 * Framework-agnostic: no framework imports, and none needed — the editor's reactivity is this
 * object's own emitting Proxy (see {@link createObservableEditorState} below), which every
 * subscriber in the app reads through. A host framework, if one is ever wanted again, wraps it:
 * `reactive(state)` in Vue, `useSyncExternalStore(subscribe, …)` in React.
 */
export interface EditorState {
  // --- Tool ---
  selectedTool: ToolMode

  // --- Note selection ---
  /**
   * The multi-selection set, keyed by `itemKey(item)` (ordered: insertion = click
   * order). Holds `note` items and `articulation` groups (plus the `dynamic`/`slur`
   * items a box drags along); every other element kind is single-select through
   * {@link selectedElement}.
   */
  selectedItems: Map<string, SelectionItem>
  /**
   * The selection ANCHOR: the id of the last-added note (or null when no note is
   * selected). Single-target operations — keyboard nav, the entry cursor, drag,
   * palette-sync — act on the anchor, so with exactly one selected note this is
   * identical to the pre-multi-select behavior. Kept in sync with `selectedItems`
   * by SelectionController.
   */
  selectedNoteId: string | null
  /**
   * The Shift-range PIVOT: the id of the last plainly/Ctrl-clicked note. Shift-click
   * selects the temporal range pivot→target. Stays fixed across consecutive
   * Shift-clicks so the range endpoint can be re-flowed from the same point.
   */
  selectionPivotId: string | null
  /**
   * The selection snapshot a Shift-range is unioned onto — captured at the last
   * plain/Ctrl click. Lets Shift-click keep the already-selected (e.g. Ctrl-clicked)
   * notes while re-flowing the new range, instead of piling range on range.
   */
  selectionBase: SelectionItem[]
  /**
   * The ONE on-score element that is selected, or null. See {@link SelectedElement}: the fourteen
   * kinds are mutually exclusive, and holding them in ONE field is what makes "the dynamic and the
   * tie are both selected" impossible to write, rather than something four clear-lists in four
   * files have to remember to prevent.
   *
   * Always REASSIGNED (never mutated in place) so the observable state emits a change. Read it by
   * narrowing on `.kind`, or with {@link selectedOf} when you want one kind or nothing.
   */
  selectedElement: SelectedElement | null
  /**
   * The tremolo NOTE ENTRY is armed with (null = none) — the mark every note entered from here on
   * is born wearing, and what the ghost note shows.
   *
   * A note-entry value like {@link selectedAccidental} and {@link selectedDots}, NOT a marking tool:
   * the stamp (`selectedMarkingTool.kind === 'tremolo'`) puts a mark on a note that already exists,
   * while this one enters notes that have one. Which of the two a palette press means is decided by
   * the CONTEXT — entry mode arms this, a selection is edited in place, and only with nothing to
   * apply to does the press arm the stamp (PaletteController.pressTremolo).
   *
   * ⚠️ It PERSISTS: entering a note does not clear it, and neither does a duration press (which
   * clears the accidental and the dots). Writing five tremolo notes should be five clicks, not five
   * clicks and five re-arms. Esc / leaving entry mode is the deliberate way out, like the armed
   * articulations it sits beside.
   */
  selectedTremolo: TremoloMark | null
  /**
   * ⭐ The BRACKETS note entry is armed with (null = none) — every note entered from here on is born in
   * them (docs/plans/parenthesised-note-plan.md P4b, his rule: *"if a duration is armed and we chose
   * parenthesis we arm note stamp with parenthesis and other things armed"*). The {@link selectedTremolo}
   * twin: an entry value, ⛔ not the stamp (`selectedMarkingTool.kind === 'headEnclosure'`), and it
   * PERSISTS like the tremolo — Esc / leaving entry mode is the way out.
   */
  selectedEnclosure: HeadEnclosure | null
  /**
   * ⭐ The brackets note entry puts round the new note's ACCIDENTAL (null = none) — the Accidentals page's
   * `Enter` in note entry (alteration-signs K3, his ask). The {@link selectedEnclosure} twin: it persists,
   * Escape clears it. The note shows its sign in them — the armed one, or the implied one (a natural).
   */
  selectedSignEnclosure: AccidentalEnclosure | null
  /**
   * ⭐ CUE armed for NOTE ENTRY (cue-size-plan, his rule: *"for note entry what is important is what is armed on the
   * pallette"*) — every note and rest entered is born cue-sized. The brackets' twin: a note-entry value, toggled by
   * the `cue` button in entry mode (`interactions/stamps/cueTool`), cleared with the armed marks (Escape).
   * ⚠️ REASSIGN, never mutate (the Proxy traps the set).
   */
  selectedCue: boolean
  // --- Palette ---
  /**
   * The voice notes are entered into (Sibelius-style). Voice 1 is the default and
   * always present in every bar; voices 2–4 are the optional extra streams. Resets
   * to `1` on selection-clear / fresh entry. Voices follow the cross-program
   * convention: 1 blue / 2 green / 3 orange / 4 purple, odd voices stems-up and
   * even voices stems-down.
   */
  activeVoice: 1 | 2 | 3 | 4
  /**
   * The staff (0-based index into `Score.staves`) that entry/nav target — the multi-staff
   * analogue of {@link activeVoice}, but a raw model index (staff 0 is the default, always
   * present). A click sets it to the clicked staff; selecting a note syncs it to that note's
   * staff; it resets to 0 on selection-clear. Keyboard entry stays on the cursor note's staff.
   */
  activeStaff: number
  selectedDuration: NoteDuration
  selectedAccidental: Accidental | null
  selectedDots: number
  accent: boolean
  staccato: boolean
  tenuto: boolean
  /**
   * The ONE marking tool armed for placement, or null. See {@link MarkingTool}: the eight tools are
   * mutually exclusive, and holding them in ONE field is what makes "two armed at once" impossible
   * to write, rather than something eight arm-sites have to remember to prevent.
   *
   * Always REASSIGNED (never mutated in place) so the observable state emits a change. Read it by
   * narrowing on `.kind`, or with {@link armedTool} when you want one kind or nothing. */
  selectedMarkingTool: MarkingTool | null
  /**
   * The tuplet ARMED for the next note, or null — a {@link TupletShape} minus its ACTUAL note value,
   * because that value is `selectedDuration` + `selectedDots`, already armed, and a second copy
   * could disagree with the first. It replaced a `tupletMode: boolean`, which could only ever have
   * meant a triplet; the engine below has always taken any N:M.
   *
   * The NORMAL side's value is here, because nothing else holds it: "5 sixteenths in the time of one
   * QUARTER" is armable, and absent still means "the same value as the actual side".
   *
   * ⚠️ REASSIGN, never mutate a field of it: the observable Proxy traps the SET on `armedTuplet`,
   * so `state.armedTuplet.numNotes = 5` changes the value and tells nobody.
   */
  armedTuplet: {
    numNotes: number
    /**
     * M — with {@link deriveM} set, only the FALLBACK: a preset key says "a 5", and what a 5 is in
     * the time of depends on the bar it lands in, which nobody knows when the key is pressed.
     */
    notesOccupied: number
    /**
     * Work M out from the METER where the group lands, and use `notesOccupied` only if that meter
     * has no tuplet of N (`Ctrl+2` in 4/4 — there is no duplet in simple meter).
     *
     * Set by the preset keys, never by the window: "5" is a request the position answers, while
     * "5 sixteenths in the time of 1 quarter" has already answered it.
     */
    deriveM?: boolean
    normalDuration?: NoteDuration
    normalDots?: number
    normalCount?: number
    /** How the group will be DRAWN when it lands — the Tuplet window's *Format* box, riding along
     *  because it is decided before the notes exist. Absent = engrave by the renderer's rules. */
    format?: TupletFormat
  } | null
  selectedBeam: BeamMode

  /**
   * Is the LAST system stretched to the page width? True (the default) is Finale/Sibelius; false is
   * LilyPond's `ragged-last`, where a short final system keeps its natural width.
   *
   * ⚠️ **View state, mirrored here for the toolbar — NOT a `Score` field.** How the page is cast off
   * is not part of the music, the same reason `viewMode` is not (docs/plans/linear-view-plan.md §5). The
   * renderer owns the truth; this is what the UI reads, exactly as `viewMode` does.
   */
  justifyLastLine: boolean

  /** What View ▸ Invisibles shows (`./invisibles`). View state, remembered by the browser, ⛔ never by a score. */
  invisibles: InvisiblesChoice

  /**
   * Is the music being drawn on a PAGE (A4) rather than the sketching canvas?
   *
   * ⚠️ Same standing as {@link justifyLastLine}: view state mirrored here for the toolbar, NOT a
   * `Score` field and not the truth — the truth is the `Surface` the engine holds
   * (`engine/layout/surface.ts`), of which this is the two-valued shadow the dev toolbar can
   * toggle. A canvas has no physical size, so "which of the two" is all a boolean can carry; the
   * day there are three surfaces this becomes the surface itself.
   *
   * Defaults **true**, matching the engine's own default surface — you are writing music for a
   * page. ⚠️ The two defaults must agree: this is a mirror, and a mirror that starts out lying
   * makes the first click a no-op (the toggle would ask for the state the engine is already in).
   */
  useLayout: boolean

  // --- In-canvas text editing ---
  /** Set while a seamless DOM-overlay text editor is open over a mark; null when
   *  not editing. While non-null, the canvas mouse handlers (click / move) bail so
   *  the edit is modal-ish and a commit-click can't plant a stray mark. `kind` is a
   *  discriminator for future text types (lyric/technique/…); `isNew` carries the
   *  empty-text rule's "just placed vs existing" signal to the source. */
  editingText: { targetId: string; kind: 'dynamic' | 'tempo' | 'technique' | 'lyric'; isNew: boolean } | null

  // --- Clipboard ---
  /** True while a paste is waiting for the user to click the insertion point —
   *  entered when Ctrl+V is pressed with an empty selection. A colored caret
   *  follows the pointer; the next canvas click commits the paste origin, Esc
   *  cancels. (With a non-empty selection, paste lands at the selection start and
   *  this stays false.) */
  pastePlacementArmed: boolean

  // --- UI ---
  showCursor: boolean
  /** True while a hand/grab pan is actively moving the view (set once the drag crosses
   *  the movement threshold, cleared on release). Bound in the template to hide the OS
   *  mouse pointer via `cursor: none`. Distinct from `showCursor`, which toggles the
   *  in-score keyboard caret, not the OS pointer. */
  isPanning: boolean
  playbackState: PlaybackState
  /** MIRROR of the engine's view mode (wrapped ↔ linear), for the toolbar button's lit state and
   *  the gutter's presence — the engine OWNS it (docs/plans/linear-view-plan.md §5), and a MusicEngine
   *  emits nothing, so no subscriber can follow `engine.getViewMode()` directly. Written only by
   *  `PaletteController.setViewMode`, alongside the engine itself, so the two cannot diverge:
   *  never assign this field from anywhere else, and never read it to DECIDE anything — the
   *  gestures and the renderer ask the engine (the owner). */
  viewMode: ViewMode
}

/**
 * Map the 1-based UI active voice (`1`–`4`, Sibelius display convention) to the
 * 0-based model voice (`0`–`3`). The model's primary/default stream is voice 0 —
 * every existing note is voice 0 — so UI "Voice 1" is model voice 0, "Voice 2" is
 * model voice 1, and so on.
 */
export function activeVoiceToModel(activeVoice: 1 | 2 | 3 | 4): 0 | 1 | 2 | 3 {
  return (activeVoice - 1) as 0 | 1 | 2 | 3
}

/**
 * Inverse of {@link activeVoiceToModel}: map a 0-based model voice back to the
 * 1-based UI active voice. Voices 0–3 are editable; anything outside clamps into
 * that range (voice 0 → UI "Voice 1", voice ≥3 → UI "Voice 4").
 */
export function modelVoiceToActive(voice: number | undefined): 1 | 2 | 3 | 4 {
  const clamped = Math.min(Math.max(voice ?? 0, 0), 3)
  return (clamped + 1) as 1 | 2 | 3 | 4
}

export function createEditorState(): EditorState {
  return {
    selectedTool: 'selection',
    activeVoice: 1,
    activeStaff: 0,
    selectedItems: new Map(),
    selectedNoteId: null,
    selectionPivotId: null,
    selectionBase: [],
    selectedElement: null,
    selectedTremolo: null,
    selectedEnclosure: null,
    selectedSignEnclosure: null,
    selectedCue: false,
    selectedDuration: DEFAULT_DURATION,
    selectedAccidental: null,
    selectedDots: DEFAULT_DOTS,
    accent: false,
    staccato: false,
    tenuto: false,
    selectedMarkingTool: null,
    armedTuplet: null,
    selectedBeam: DEFAULT_BEAM,
    justifyLastLine: false,
    invisibles: DEFAULT_INVISIBLES,
    useLayout: true,
    editingText: null,
    pastePlacementArmed: false,
    showCursor: true,
    isPanning: false,
    playbackState: 'stopped',
    viewMode: 'wrapped',
  }
}

/** A framework-agnostic change-notification: fired with the top-level key that was written. */
export type StateListener = (key: keyof EditorState) => void

/**
 * An {@link EditorState} that carries its OWN change-notification, independent of any
 * framework. Read and write `state` exactly as a plain object; `subscribe(fn)` registers a
 * listener called with the key on every top-level write.
 *
 * The whole mechanism is a Proxy `set` trap (see docs/history/observable-editorstate-plan.md). This
 * `subscribe` IS the editor's reactivity now — the plan called it the end state while Vue was still
 * wrapping it, and since Vue left there is nothing else. Everything that follows state follows it:
 * the Keypad, the Properties window, the dev toolbar, the score cursor, the linear-view gutter.
 *
 * Contract for subscribers (emits are synchronous, one per write — never batched):
 *   1. Idempotent — called several times per gesture; the last call settles it.
 *   2. Torn-state tolerant — early emits run against mid-transition state.
 *   3. Never a state writer — a write from inside a callback is a re-entrant emit.
 *
 * Limit: only TOP-LEVEL writes emit. Mutating a nested value in place
 * (`state.selectedItems.set(…)`) does not — the trap never sees it. Every current writer
 * ends by assigning a top-level scalar, so coverage is complete; keep it that way.
 */
interface ObservableEditorState {
  /** Read & write exactly as a plain EditorState; every top-level write notifies subscribers. */
  state: EditorState
  /** Register a change listener; returns an unsubscribe fn. */
  subscribe(fn: StateListener): () => void
}

export function createObservableEditorState(): ObservableEditorState {
  const raw = createEditorState()
  const listeners = new Set<StateListener>()
  const state = new Proxy(raw, {
    set(target, key, value) {
      const changed = target[key as keyof EditorState] !== value
      Reflect.set(target, key, value)
      // The write has already landed, so a throwing subscriber must not starve the others.
      if (changed) {
        for (const fn of listeners) {
          try {
            fn(key as keyof EditorState)
          } catch (e) {
            console.error('[EditorState] listener failed:', e)
          }
        }
      }
      return true
    },
  })
  return {
    state,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}
