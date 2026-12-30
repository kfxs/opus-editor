/**
 * THE TWENTY-ONE SELECTABLE ELEMENTS, filed by KIND — two tables and the shared tail.
 *
 * `SelectedElement` made an element's **type** one thing (2026-07-27 Phase 1: 23 scalar fields → one
 * discriminated union). Its **behaviour** stayed spread over four files: `handle*MouseDown` ×12 in
 * `MouseController`, `apply*Highlight` ×13 reached from `RenderController`'s switch, the Delete
 * switch in `shortcutWiring`, the report switch in `selectionSnapshot`. The code was filed by
 * MECHANISM — all mousedowns together, all highlights together — and it CHANGES by kind, so every
 * kind was a thin slice across five files (docs/history/modularity-plan-2026-07-28.md §4, Phase 1).
 *
 * Now each kind is one module in this directory, holding what a press does with it and what it
 * looks like selected. Adding a twenty-second is one new file plus one row here.
 *
 * ⚠️ **It is TWO structures, because the two axes genuinely have two shapes.** The chain is
 * *ordered and partial*; the paint is *unordered and total*:
 *
 *  - {@link ELEMENT_HIT_ORDER} — 21 entries. ORDER IS THE CONTENT: an array position is the answer
 *    to "who gets a press two glyphs both cover?", and the comments in it are the most valuable
 *    thing that used to be in `handleMouseDown`. `tuplet` and `measureRange` are NOT here: they are
 *    set by the pre-steps that run before the selection is cleared (a tuplet bracket press, a
 *    Ctrl+Shift box), which are gestures rather than kinds. `slur` appears here once, as an arc
 *    press; its endpoint HANDLES are a pre-step drag, also outside.
 *  - {@link ELEMENT_SPECS} — 24 entries, total over the union, so a twenty-fifth kind fails to BUILD
 *    until it says how it paints. That is the guarantee `assertNeverElement` gives, from a table.
 *
 * ⚠️ Delete (`shortcutWiring`) and the Properties report (`selectionSnapshot`) deliberately stay as
 * their own exhaustive switches. The plan sketched a `delete?` row here, but read against the code
 * those bodies are not slices: each is 5–20 lines of real per-kind reasoning that needs the engine,
 * the state, the selection AND the multi-select set (Delete on a measure box runs a batch over the
 * dynamics and slurs the box pulled in). They answer different questions from different data, and
 * each is already exhaustive at one site — moving them would buy nothing and risk a lot.
 *
 * ⚠️ SCREAMING_SNAKE on both tables, deliberately: `scripts/check-singletons.mjs` reads a
 * module-level `export const <camelCase> = {` as new mutable state and would fail `build:check`.
 * These are frozen lookup tables — data, not state — and the name is how the check can tell
 * (docs/DESIGN-PRINCIPLES.md §1). If a spec ever wants to REMEMBER something between clicks, that
 * is instance state and it belongs on the controller.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import type { ElementInfo, ElementRegistry } from '../../engine/ElementRegistry'
import type { EditorState, SelectedElement } from '../state/EditorState'
import type { DragHost, Gesture } from '../drags/gesture'
import type { ElementKeys } from './keys'
import type { Fraction } from '../../types/music'
import type { ScoreTextField } from '@/engine/models/scoreTextOps'
import type { HighlightContext } from './highlightContext'

import { CLEF_ELEMENT } from './clef'
import { STAFF_GROUP_ELEMENT } from './staffGroup'
import { LINE_BREAK_ELEMENT } from './lineBreak'
import { TIME_SIGNATURE_ELEMENT } from './timeSignature'
import { KEY_SIGNATURE_ELEMENT } from './keySignature'
import { TEMPO_ELEMENT } from './tempo'
import { GLYPH_MARK_ELEMENT } from './glyphMark'
import { TECHNIQUE_TEXT_ELEMENT } from './techniqueText'
import { LYRIC_CONNECTOR_ELEMENT } from './lyricConnector'
import { LYRIC_SYLLABLE_ELEMENT } from './lyricSyllable'
import { DYNAMIC_ELEMENT } from './dynamic'
import { TIE_ELEMENT } from './tie'
import { GLISSANDO_ELEMENT } from './glissando'
import { SLUR_ELEMENT } from './slur'
import { HAIRPIN_ELEMENT } from './hairpin'
import { TRILL_ELEMENT } from './trill'
import { OTTAVA_ELEMENT } from './ottava'
import { PEDAL_ELEMENT } from './pedal'
import { ACCIDENTAL_ELEMENT } from './accidental'
import { ARTICULATION_ELEMENT } from './articulation'
import { DOT_ELEMENT } from './dot'
import { HEAD_ENCLOSURE_ELEMENT } from './enclosure'
import { ACCIDENTAL_ENCLOSURE_ELEMENT } from './accidentalEnclosure'
import { TREMOLO_ELEMENT } from './tremolo'
import { STEM_ELEMENT } from './stem'
import { NOTE_FLAG_ELEMENT } from './noteFlag'
import { BEAM_GROUP_ELEMENT } from './beamGroup'
import { BARLINE_ELEMENT } from './barline'
import { REPEAT_START_ELEMENT } from './repeatStart'
import { TUPLET_ELEMENT } from './tuplet'
import { MEASURE_RANGE_ELEMENT } from './measureRange'
import { SCORE_TEXT_ELEMENT } from './scoreText'

/**
 * Resolved targets for one selection-tool mousedown, computed once and shared by the hit-tests and
 * by the pre-step gestures, so they don't each re-hit-test.
 */
export interface MouseDownCtx {
  event: MouseEvent
  engine: MusicEngine
  registry: ElementRegistry
  x: number
  y: number
  closestElement: ElementInfo | null
  tupletAtClick: ElementInfo | null
}

/** What a kind's gesture builder is handed — everything a `begin<Kind>Drag` may need of the
 *  controller that will hold the gesture. */
export interface GestureDoor {
  /** What a gesture may ask of the controller — every `begin<Kind>Drag` takes it first. */
  host: DragHost
  /** The editor's state, for the gestures that move the SELECTION along with what they drag. */
  state: EditorState
  /** The slot boundary under an x in a measure — the resolver the marking tools share. */
  slotBeatAt(engine: MusicEngine, x: number, measure: number): Fraction
  /** Where a mark's glyph really is on the page, off the DOM — the tempo drag's trace reads it. */
  drawnMarkX(id: string): number | null
}

/**
 * What a hit-test may do BESIDES answering "mine" — all of it owned by `MouseController`, which is
 * where the gesture state and the controllers live. Handed down rather than reached for, so a kind
 * module imports no controller and can be read on its own.
 */
export interface ElementChainDeps {
  /**
   * ⭐ **THE SHARED TAIL, written once.** Eleven of the twelve handlers ended in the same three
   * statements — clear the whole NOTE selection (the multi-select Map, not just the anchor, since it
   * is what drives the note highlight), make this the ONE selected element, repaint. Always returns
   * true, so a hit-test reads `return deps.pick(…)`.
   *
   * `arm` runs BETWEEN the assignment and the repaint, which is where the two handlers that also
   * start a drag (clef, barline) did their arming. Order preserved deliberately: the assignment
   * fires `EditorState`'s Proxy, so its subscribers run at that point — and the clef arming freezes
   * the layout, which a subscriber's own repaint would otherwise see the wrong side of.
   */
  pick(element: SelectedElement, arm?: () => void): true
  /**
   * The articulation's own tail — the twelfth handler, and the one exception. It selects the whole
   * GROUP on the note (Sibelius-style) instead of clearing the note selection, so it cannot ride
   * `pick`. Always returns true, for the same reason.
   */
  pickArticulationGroup(noteId: string): true
  /**
   * ⭐ **ARM THE GESTURE THIS PRESS STARTS** — the one door a draggable kind needs. The kind's module
   * says how its own gesture is built (`interactions/drags/<kind>`), and whoever holds the door
   * decides whether it is built at all. ⛔ There is no per-kind `arm…Drag` here, so a new draggable
   * kind adds nothing to this interface — and a caller that arms nothing (`markGroupSelect`'s
   * Ctrl-press, which picks membership and never a gesture) shuts every kind's drag with one no-op.
   *
   * ⛔ A builder answering `null` has DECLINED (the mark is not measurably drawn, the clef is the
   * immovable one…) and the press goes on being a plain selection. The `event`, when given, is
   * `preventDefault`ed — and only when the gesture really armed.
   */
  arm(build: (door: GestureDoor) => Gesture | null, event?: MouseEvent): void
  /**
   * ⭐ Which sign a grouping-sign hit-box belongs to — the SCORE's answer, ⛔ not the registry's.
   *
   * The registered box carries the group's ID and nothing else, because a `symbol` can change while
   * the box stays put; asking the score at press time means the selection can never name a sign the
   * model no longer has. Undefined when the group is gone (a stale box after a staff removal).
   */
  groupSymbolOf(groupId: string): 'brace' | 'bracket' | 'subBracket' | undefined
  /**
   * Record this press and answer whether it was the SECOND on the same mark inside the double-click
   * window — consuming it when it was, so a third click is not another double.
   *
   * ⚠️ Manual, not the native `dblclick`: selecting re-renders on every mousedown, which swaps the
   * SVG nodes, so the two clicks land on different element instances and the browser never fires it.
   */
  isDoubleClick(mark: DoubleClickMark, id: string): boolean
  /** Open the in-canvas text overlay over an existing tempo mark / dynamic / technique. */
  openEditor(mark: 'tempo' | 'dynamic' | 'technique' | 'lyric', id: string): void
  /** 🚧 Open the Title / Composer dialog on one of the sketched header lines — what a DOUBLE-click
   *  on it does (his ask, 2026-08-27). ⛔ Scaffolding: `engine/rendering/ScoreHeaderPass`. */
  openScoreTextDialog(field: ScoreTextField): void
}

/**
 * What a manual double-click can be counted on — the FAMILY, which with the id makes the key
 * {@link ElementChainDeps.isDoubleClick} remembers.
 *
 * ⚠️ `'scoreText'`'s "id" is its {@link ScoreTextField}: there are exactly two header lines and each
 * is named by which field it draws, so the field IS the identity (`EditorState`'s `scoreText` kind
 * says the same thing). ⛔ Nothing here may be an element id AND a field name at once — they are
 * separated by the mark, which is why the key is `mark:id` rather than the id alone.
 */
export type DoubleClickMark = 'tempo' | 'dynamic' | 'technique' | 'lyric' | 'scoreText'

/** One entry in the priority chain: consumed the press, or declined it and left the state alone. */
type ElementHit = (ctx: MouseDownCtx, deps: ElementChainDeps) => boolean

/** Everything one selectable kind knows about itself. */
export interface ElementKindSpec {
  /** Which kind this is. Duplicated with its key in {@link ELEMENT_SPECS} deliberately: it is what
   *  makes {@link ELEMENT_HIT_ORDER} — an ARRAY, where the order is the content — readable and
   *  testable as an order of KINDS rather than of anonymous functions. `chain.test.ts` pins the two
   *  against each other, so the copy cannot drift. */
  kind: SelectedElement['kind']
  /**
   * Where a press resolves to this kind. ABSENT means a pre-step resolves it instead — which is why
   * this is optional rather than a required field with two entries that have nothing to put in it.
   */
  hit?: ElementHit
  /** What extra painting this kind gets when it is the ONE selected element. */
  highlight: (ctx: HighlightContext) => void
  /**
   * Paint ONE selected mark of this kind in its selection colour — asked once per selected id,
   * **however it came to be selected**: the one a click picked AND every one a passage box swept
   * into `selectedItems` (`./selectedInk`). So a mark's ink is painted in exactly one place, and
   * `highlight` above is only the EXTRA a single click earns — the anchor guide, the handles.
   * ABSENT = the kind is not one a box can hold by id, and its `highlight` paints its ink.
   */
  ink?: (ctx: HighlightContext, id: string) => void
  /** What the arrows and their backspace do to this kind when it is selected (`./keys`). ABSENT
   *  = the kind does not answer them, and the key falls through. ⚠️ Typed for the union here; a
   *  kind's own module types its row with `KeysOf<'kind'>`, and the dispatcher hands each row the
   *  element whose `kind` selected it. */
  keys?: ElementKeys
}

/** A kind a PRESS can resolve to — i.e. one with an entry in {@link ELEMENT_HIT_ORDER}. */
export interface ClickableElementSpec extends ElementKindSpec {
  hit: ElementHit
}

/**
 * ⭐ **THE PRIORITY CHAIN — the array position IS the answer.** Read top to bottom: the first entry
 * that consumes the press wins, and the note itself is the fall-through after all of them. This used
 * to be twelve `if (…) return`s in `handleMouseDown` followed, hundreds of lines later, by their
 * twelve bodies; the ordering comments were the most load-bearing thing in that method, so they
 * travel here verbatim.
 */
export const ELEMENT_HIT_ORDER: ReadonlyArray<ClickableElementSpec> = [
  // 🚧 The sketched HEADER first — title and composer, ONE spec for both — and the position is free
  // rather than load-bearing: the block is drawn in the first page's top margin, where no staff, bar
  // or mark has any ink. It leads because it is the cheapest test here (two boxes, and only on
  // page 1) and because "is this in the music at all?" is worth settling before any of the musical
  // questions. (`./scoreText`, and ⛔ read `engine/rendering/ScoreHeaderPass`'s note first.)
  SCORE_TEXT_ELEMENT,
  // ⭐ The GROUPING SIGN — free rather than load-bearing, like the header above it: the sign is drawn
  // OUTSIDE the staves in the indent it reserved for itself (`layout/systemStartColumn`), where no
  // staff, bar, note or mark has ink. Nothing competes for those pixels.
  STAFF_GROUP_ELEMENT,
  // ⭐ The LINE BREAK's icon before every mark: it pushes none away, so a tempo or a slur may cover it, and it is the
  // smallest target of them — asked later it could become unreachable, and it is the only way to see a break.
  LINE_BREAK_ELEMENT,
  // ⭐⭐ **THE KEY SIGNATURE FIRST OF THE THREE HEADER GLYPHS — its box is INK, theirs are REGIONS.**
  //
  // 🚨 **HIS REPORT, 2026-08-28:** with two sharps at bar 1, *"here the key signature is not been
  // selected or at least not highlited"* — and the log said why: every press landed on
  // `timeSignature`. Measured at bar 1, the three registered boxes are clef **20→65**, meter
  // **65→95**, signature **60→82**: the meter's box begins where the CLEF's ends rather than at its
  // own digits, so it covers 17 of the signature's 22 px, and the clef's covers the other 5. Behind
  // those two the signature was unreachable.
  //
  // ⭐ The order is the fix, and it is the `|:`-before-barline lesson again — **a press resolves to
  // the sign it landed on**: `KeySignaturePass` registers the signs' OWN ink (first sign's edge to
  // last's), while the clef's and the meter's are tier-1 layout regions padded to be clickable. The
  // tight, real-ink box is asked first; the two loose ones keep every pixel it does not claim, which
  // is all of their own ink (the clef's stops at ~47, the meter's digits start at ~93).
  //
  // ⏭️ The honest other half, not done here: the METER's box could be narrowed to its digits, which
  // would make this ordering free rather than load-bearing. That is the meter's own change.
  KEY_SIGNATURE_ELEMENT,
  CLEF_ELEMENT,
  TIME_SIGNATURE_ELEMENT,
  TEMPO_ELEMENT,
  // ⭐ A user SYMBOL right after the tempo mark: both stand outside the staff and are hit on their own
  //   boxes, which the ladder keeps apart (the tempo clears the symbols). Before the dynamic, which it
  //   can only meet below the staff, where the symbol is the rarer and the tighter box.
  GLYPH_MARK_ELEMENT,
  // ⭐ TECHNIQUE TEXT beside the symbol, for the same reasons: hit on its own box outside the staff, which the
  //   ladder keeps clear of the symbols (it stands outside them) and of the tempo (inside it).
  TECHNIQUE_TEXT_ELEMENT,
  // A SYLLABLE beside them: the outermost ink below the staff, on its own box.
  LYRIC_SYLLABLE_ELEMENT,
  // …and after the words, whose boxes its padding may reach into.
  LYRIC_CONNECTOR_ELEMENT,
  DYNAMIC_ELEMENT,
  TIE_ELEMENT,
  // ⭐ The GLISSANDO line with the other lines drawn from one head to another: a thin straight stroke
  //   hit-tested on its own ink, so where it crosses a slur's arc the nearer ink decides — it is here,
  //   before the slur, because it is the thinner target (docs/plans/glissando-plan.md P4).
  GLISSANDO_ELEMENT,
  SLUR_ELEMENT,
  // The hairpin immediately after the slur: both are spanners hit-tested by proximity to their own
  // ink, and where they overlap (a slur below the staff over a wedge) the ARC wins — it is the
  // thinner target and the one drawn closer to the notes, so a press that could be either was
  // almost certainly aimed at it.
  HAIRPIN_ELEMENT,
  // ⭐ The trill AFTER the hairpin, and the order is a real decision: both are spanners hit-tested
  // against a registered band, but a trill's band is ABOVE the staff where a wedge's is below, so
  // in practice they cannot both cover a press. Where a trill and a slur-above do overlap, the ARC
  // wins for the slur's usual reason — it is the thinner target, drawn nearer the notes.
  TRILL_ELEMENT,
  // ⭐ The ottava AFTER the trill, and for a sharper version of the trill's own reason: the two
  // really can both cover a press — an 8va is drawn directly above the `tr` it clears, so their
  // bands are stacked rather than merely adjacent. The INNER one wins, which is the rule the slur
  // already sets against both: a press that could be either was aimed at the mark nearer the notes.
  // ⚠️ It is also the only pair here whose overlap is guaranteed rather than incidental, so this
  // row's position is load-bearing in a way `TRILL_ELEMENT`'s is not.
  OTTAVA_ELEMENT,
  // ⭐ The pedal AFTER the ottava, and unlike that row this one's position is nearly free: a pedal is
  // drawn BELOW the staff and an 8va above it, so the two can only both cover a press on an 8vb —
  // where the inner mark wins for the reason the whole run of spanners shares (a press that could be
  // either was aimed at the mark nearer the notes, and the pedal is the outermost of all).
  // ⚠️ What DOES matter is that it is hit-tested on its two glyph boxes and nothing between them, so
  // it claims far less area than its neighbours here (`./pedal`).
  PEDAL_ELEMENT,
  // ⭐ A bracketed accidental's BRACKETS before the accidental (alteration-signs K3): the accidental's box is the
  //   whole run, brackets included, so asked second it would swallow them. Each bracket's box is its own ink.
  ACCIDENTAL_ENCLOSURE_ELEMENT,
  ACCIDENTAL_ELEMENT,
  // ⭐ A head's BRACKETS after its accidental — `(` stands outside the sign, never on it — and before
  //   the dot, which a `)` can stand next to. Its handler stands down for a press nearer the head.
  HEAD_ENCLOSURE_ELEMENT,
  ARTICULATION_ELEMENT,
  // Dots last of the sub-elements: they sit right beside the notehead, so a dot must never win a
  // press that a neighbouring glyph could claim. It still precedes the note itself — a dot's box
  // is outside the head, so it can only take clicks that would otherwise select the note.
  DOT_ELEMENT,
  // The stem after every glyph that can sit ON it (articulations and dots at the tip, an arc
  // crossing it) and before the barline, whose pad reaches into the bar's last column. Its own
  // handler stands down for a press the notehead owns.
  //
  // The tremolo goes immediately before it: the mark is drawn on the stem, so it wins inside its
  // own ink and the stem keeps the rest of its length.
  TREMOLO_ELEMENT,
  // ⭐ The FLAG likewise (his ask, 2026-09-28): it hangs ALONGSIDE the stem from its tip, so the two rects
  // overlap — the flag wins on its hook, and stands down on the stem's own line, so the stem stays
  // pickable along its whole (short, on a flagged note) length (`./noteFlag`).
  NOTE_FLAG_ELEMENT,
  // ⭐ The BEAM before the stem (his ask, 2026-09-28): the stems END in it, so where the two meet the press is
  // on the beam's ink; its hit is the slanted band of each line, so the stem keeps its whole length below.
  BEAM_GROUP_ELEMENT,
  STEM_ELEMENT,
  // ⭐⭐ **THE OPEN REPEAT BEFORE THE BARLINE — A PRESS RESOLVES TO THE SIGN IT LANDED ON.**
  //
  // 🚨 **HIS REPORT, 2026-08-26**, and it overturned this pair's first ordering: *"I click on a repeat
  // bar and sometimes it shows me repeat start and sometimes it shows me barline, like we have two
  // barlines… the user is clicking the special barline, and that is what the properties should refer
  // to."* Dead right. A `|:` standing alone REPLACES the previous bar's plain line (`signAtBoundary`)
  // — there is one sign there, not a sign plus a line under it — so a press must not resolve to two
  // different things depending on which stroke of it was hit.
  //
  // ⭐ The box geometry already says which sign a press is on, so the order is all that was wrong:
  // this box is the sign's own ink from the boundary rightward, which for a lone `|:` IS the whole
  // sign (all of it grows into the bar it opens, §6.1) and for a `:||:` is exactly its right half.
  // So: the `|:` claims its ink first, the barline keeps everything left of the boundary — which at a
  // `:||:` is the end repeat's own half, and elsewhere is the line itself.
  //
  // ⚠️ The bar-width drag is NOT lost where the `|:` takes the ink: the boundary is still grabbable
  // in the pad just left of it, and `shortcutWiring` resolves the keyboard width/gap gestures from
  // EITHER selection (a `|:` opening bar M names the line ending bar M−1).
  REPEAT_START_ELEMENT,
  // The barline last of all: its box has to be padded to be clickable at 4px, and that pad
  // reaches into the last column of the bar — so every glyph that could own the click gets
  // asked first, and the note itself is guarded for inside the handler.
  BARLINE_ELEMENT,
]

/**
 * TOTAL over `SelectedElement['kind']` — the exhaustiveness site for painting. A twenty-second kind is
 * a compile error here until someone decides how it shows.
 *
 * ⭐ A row is handed a {@link HighlightContext} — the layer's painting toolkit, bound to its undo
 * log — so the painting lives in the kind's own module (docs/plans/code-shape-plan-2026-09-19.md, 3.3;
 * every row does). The layer itself — the undo log, `clearHighlights`, the entry keyboard cursor —
 * is all `HighlightController` still is.
 */
export const ELEMENT_SPECS: Record<SelectedElement['kind'], ElementKindSpec> = {
  clef: CLEF_ELEMENT,
  timeSignature: TIME_SIGNATURE_ELEMENT,
  keySignature: KEY_SIGNATURE_ELEMENT,
  tempo: TEMPO_ELEMENT,
  glyphMark: GLYPH_MARK_ELEMENT,
  techniqueText: TECHNIQUE_TEXT_ELEMENT,
  lyricSyllable: LYRIC_SYLLABLE_ELEMENT,
  lyricConnector: LYRIC_CONNECTOR_ELEMENT,
  dynamic: DYNAMIC_ELEMENT,
  tie: TIE_ELEMENT,
  glissandoLine: GLISSANDO_ELEMENT,
  slur: SLUR_ELEMENT,
  hairpin: HAIRPIN_ELEMENT,
  trill: TRILL_ELEMENT,
  ottava: OTTAVA_ELEMENT,
  pedal: PEDAL_ELEMENT,
  accidental: ACCIDENTAL_ELEMENT,
  articulation: ARTICULATION_ELEMENT,
  dot: DOT_ELEMENT,
  headEnclosure: HEAD_ENCLOSURE_ELEMENT,
  accidentalEnclosure: ACCIDENTAL_ENCLOSURE_ELEMENT,
  tremolo: TREMOLO_ELEMENT,
  stem: STEM_ELEMENT,
  noteFlag: NOTE_FLAG_ELEMENT,
  beamGroup: BEAM_GROUP_ELEMENT,
  barline: BARLINE_ELEMENT,
  repeatStart: REPEAT_START_ELEMENT,
  tuplet: TUPLET_ELEMENT,
  measureRange: MEASURE_RANGE_ELEMENT,
  staffGroup: STAFF_GROUP_ELEMENT,
  lineBreak: LINE_BREAK_ELEMENT,
  scoreText: SCORE_TEXT_ELEMENT,
}
