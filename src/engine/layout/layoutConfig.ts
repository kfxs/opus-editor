import type { Clef, KeySignature, TimeSignature } from '@/types/music'
import type { SpanRoom } from './measureColumns'
import { STAFF_SPACE_PX } from '@/engine/models/staffSize'
import { engravingDefault } from '@/engine/fonts/fontMetrics'
import { staveLineWidthPx } from '@/engine/engrave/staff/staffLines'

/**
 * Layout configuration for proportional measure spacing.
 *
 * Lives in its own module (rather than on ScoreRenderer) so the width-math
 * collaborators (MeasureLayout) can share these constants and the
 * `MeasureWidthInfo` shape without importing the renderer — which would create a
 * circular dependency, since the renderer imports MeasureLayout. ScoreRenderer
 * re-exports these names for backward compatibility with existing importers.
 *
 * ⭐ **These are ENGRAVING constants — how music is set *on a line* — and nothing here is a
 * SURFACE.** `CONTAINER_WIDTH` and `MARGIN` used to sit in this object and were exactly that: a
 * page width and a page margin that nothing owned and nothing forbade, read from ten sites that
 * each thought they were reading an engraving constant. They now live in
 * `engine/layout/surface.ts` and reach a render as a `SurfaceMetrics` (docs/plans/layout-plan.md §1).
 * ⛔ Do not put a page dimension back in here; a constant in this object must hold whether or not
 * there is a page at all.
 *
 * ## ⭐ INK vs FINGER — the rule that sorts a pixel constant (docs/plans/staff-size-plan.md §1)
 *
 * Every number in `LAYOUT_CONFIG` is **ink**: it is a distance in the engraving, and it is secretly
 * a staff-space at the score's staff size — so each is written as one, `spaces × STAFF_SPACE_PX`,
 * rather than as the pixel total it used to be. Nothing changed numerically; what changed is that
 * the unit is now stated.
 *
 * Its opposite lives further down this same file and is *correctly* pixels: `VIEWPORT_LINES`,
 * `VIEWPORT_PADDING`, `VIEWPORT_HEIGHT` — a **window**, plus (elsewhere) `STEM_CLICK_PAD`,
 * `ENSURE_VISIBLE_PADDING`, `PAGE_GAP_PX` and the gutter chrome. A fingertip and a window do not
 * shrink with the staff. That both kinds lived in one object under one naming is exactly why nobody
 * noticed the difference for so long.
 *
 * ## ⚠️ …and where a STAFF's own size does and does not multiply them
 *
 * A staff drawn small is drawn inside a `<g transform="scale(k)">`, so **ink used at DRAW time
 * already scales — do not multiply it by the staff's size, that is the double-scaling bug.** The
 * ones that do need `× sizeₛ` are the ones read during the **casting-off**, before any group
 * exists: the four width constants below, which is why every one of them is still full-size on a
 * small staff today (docs/plans/staff-size-plan.md §6 — P3, open).
 */
export const LAYOUT_CONFIG = {
  /**
   * The narrowest a bar may be DRAWN — barline to barline, header included. ⚠️ WIDTH path.
   *
   * ⭐⭐ **10 staff spaces, and it is a DEFAULT chosen by eye — three candidates were drawn and
   * compared (2026-07-30).** Worth knowing all three, because the next person to think this number is
   * arbitrary will find that two better-motivated ones lost to it:
   *
   * | value | where it comes from | verdict |
   * |---|---|---|
   * | **10** | what this has always been | ✅ *"I think 10 was nicer… as an initial setup it looks clear and nicely spaced"* |
   * | 7.65 | ⭐ **the rule's own ask** for a 4/4 bar of silence: the whole-bar rest's 6.0 plus the 1.65 the bar owes between its barline and that rest. At this value the floor decides nothing a 4/4 empty bar does | tried on screen: *"it does not look bad, but…"* |
   * | 4 | MuseScore's equivalent default (*Minimum measure width*), documented for exactly this case | judged too tight to START from |
   *
   * ⭐ **A DEFAULT and a SHRINK FLOOR are different questions**, and that is the distinction he drew:
   * *"of course empty bars can shrink more (depending on the context, probably to 4?) but as an initial
   * setup…"*. How far a bar of silence may be *forced* is `EMPTY_BAR_FLOOR_PX` plus the transfer
   * (docs/plans/bar-width-plan.md §1.5) — already well below 4 spaces — and it is not this.
   *
   * ⚠️ So this is the one number here that is a matter of taste rather than of ink, and it is **cheap to
   * change and expensive to change silently**: it re-casts every system, and two specs used to state
   * how many empty bars a system holds instead of counting them (both now count).
   *
   * ⭐⭐ **A floor on the TOTAL, and it survived being moved.** It reads as a mistake — a minimum that
   * counts the clef is paid for out of the bar's music, so a system-opening empty bar in 4/4 got
   * **3.78** staff spaces of music where its mid-line neighbours got 8.85 — and that is exactly what
   * he reported: *"the empty measure at the beginning of a line is too small… for the size we have to
   * take into account where the measure actively begins and not where it geometrically begins."*
   *
   * So it was moved past the header, giving every bar the same music room wherever it sat. Reported
   * back, by eye, the same day: *"now I have the sensation that it is too big… the first measure that
   * has no time signature looks also larger; it's a visual effect, so it needs to be compensated."*
   *
   * ⭐ **He is right both times, and the two reports are not in conflict — they say the minimum is
   * about the bar as SEEN.** A reader judges a bar by its whole extent, and a clef standing in it is
   * part of that extent: a line-opening bar given the same *music* as its neighbours reads as wider
   * than them, because it is. What was wrong was never this floor's scope; it was that an empty bar
   * asked for a flat 4 spaces of music **whatever meter it was in**, so the floor was the only thing
   * deciding its width and the header came straight off the top of it. The rule sizes the silence now
   * (`layout/spacing.ts` — a 4/4 bar of rest earns 6.0 spaces, a 2/4 bar 4.8, a 12/8 bar 6.7), and
   * this stays what it always was: *no bar reads as a sliver*.
   *
   * Drawn widths, staff spaces (empty bars, one justified system):
   *
   * | empty bar | flat default + this | **the rule + this** |
   * |---|---|---|
   * | line start, treble + 4/4 | 12.03 — **3.78 of music** | **13.97** |
   * | line start, clef only | 10.00 (this floor) | 10.40 |
   * | mid-line | 10.00 (this floor) | 10.25 |
   *
   * ⚠️ The last row is the one to watch: he has reported three times that empty bars do not shrink far
   * enough (docs/plans/bar-width-plan.md "Known issues" #1), so a fix at the line start must never widen the
   * ones mid-line. This one does not.
   */
  MIN_MEASURE_WIDTH: 10 * STAFF_SPACE_PX,
  /** Maximum measure width, so one measure can't dominate — 40 staff-spaces. ⚠️ WIDTH path. */
  MAX_MEASURE_WIDTH: 40 * STAFF_SPACE_PX,
  /**
   * ⚠️ **A HIT-BOX, not a width.** The clef's clickable rectangle at draw time — a FINGER, in this
   * file's own INK-vs-FINGER terms, so it is deliberately generous and deliberately not the glyph.
   *
   * ⭐ It used to be the room the LAYOUT reserved for a clef as well, which is why it was renamed:
   * that job belongs to `engine/layout/headerInk.ts`, where the clef's real width is measured per
   * clef (treble 3.2 staff spaces, bass 3.5, alto and tenor 3.6) and the drawing reads the same
   * number. ⛔ Do not reach for this one to reserve room with; it is 4.5 because a finger is.
   */
  CLEF_HIT_WIDTH: 4.5 * STAFF_SPACE_PX,
  /** The same, for the smaller clef a mid-line change draws. ⚠️ A hit-box — see above. */
  CLEF_CHANGE_HIT_WIDTH: 3 * STAFF_SPACE_PX,
  /**
   * The time signature's hit-box. ⚠️ A finger again, and the renderer already clamps it against the
   * real `getNoteStartX` because it over-estimates the glyph — which was the first clue that one
   * number could not be both things. Its width lives in `headerInk.ts` now: **1.2 staff spaces per
   * DIGIT plus 1.2**, so `3/4` is 2.4 and `12/8` is 3.6, and a flat 3 was over on one and under on
   * the other.
   */
  TIME_SIG_HIT_WIDTH: 3 * STAFF_SPACE_PX,
  /** Padding before/after barlines — 1 staff-space. */
  BARLINE_PADDING: 1 * STAFF_SPACE_PX,
  /** The vertical room one staff takes, five lines plus what hangs off them — 12 staff-spaces.
   *  Read through `layout/staffStride`, which is where a staff's own size multiplies it. */
  STAVE_HEIGHT: 12 * STAFF_SPACE_PX,
  /** The clearance below a staff, to the next one — 3 staff-spaces. ⛔ Deliberately NOT scaled by a
   *  staff's size: a gap is not made of ink (docs/plans/staff-size-plan.md §5). */
  VERTICAL_SPACING: 3 * STAFF_SPACE_PX,
}

/** How many staff lines of music the viewport shows at once. THE knob for the viewport's height —
 *  raised from 2.5 once the floating panels (Keypad, Properties) started needing room to sit over
 *  the music without covering the system being edited. */
const VIEWPORT_LINES = 3.5

/**
 * The scroll box's own breathing room above and below the music, in px.
 *
 * ⚠️ Its own constant, and deliberately so: this used to read `LAYOUT_CONFIG.MARGIN`, i.e. the
 * viewport's height tracked **the page's margin**. That is the conflation docs/plans/layout-plan.md §1
 * is about, one import deep — how much padding a *sheet of paper* has is no business of how tall
 * the window you look through it is. ⛔ Do not "de-duplicate" this back onto a surface: they are
 * equal by history, not by meaning.
 */
const VIEWPORT_PADDING = 20

/**
 * Fixed height of the score *viewport* (the window you scroll inside), sized to VIEWPORT_LINES
 * staff lines so the JSON panel below stays visible. Derived from LAYOUT_CONFIG so it tracks the
 * per-line content height (STAVE_HEIGHT + VERTICAL_SPACING), rather than being a magic number.
 * See docs/plans/navigation-viewport-plan.md §2.
 */
export const VIEWPORT_HEIGHT =
  VIEWPORT_LINES * (LAYOUT_CONFIG.STAVE_HEIGHT + LAYOUT_CONFIG.VERTICAL_SPACING) +
  VIEWPORT_PADDING * 2

/**
 * How the music is laid out on the surface: `wrapped` = today's view, measures broken into
 * stacked systems and justified to the line; `linear` = one endless system, measures at their
 * intrinsic width (Sibelius Panorama / Dorico galley / MuseScore continuous-horizontal).
 *
 * Two things it deliberately is NOT. It is not a *score* field — it is view state, owned by
 * MusicEngine and never written to JSON (docs/plans/linear-view-plan.md §5, P0). And pagination is
 * not a third member: pages, if they ever come, are a property of `wrapped` (a casting-off),
 * not a sibling of it (§1).
 *
 * Lives here, beside the layout config, because that is exactly what it decides — the break
 * and justify policy in MeasureLayout — and because both the renderer and MeasureLayout need
 * it without importing each other.
 */
export type ViewMode = 'wrapped' | 'linear'

/**
 * Width of the frozen left gutter in linear view (layout px): a clef, with a little breathing
 * room. No meter — the music draws its own wherever it changes, and repeating it here is noise.
 */
export const GUTTER_WIDTH = LAYOUT_CONFIG.CLEF_HIT_WIDTH + 35

/**
 * Air (layout px) between the gutter's right edge and the score's opening TIME SIGNATURE, at the
 * far-left end of the pan.
 *
 * ⭐ This is what decides how far left linear view may be panned, and it is stated against the
 * MUSIC rather than as a distance from the paper's edge: the gutter repeats the clef, so covering
 * the engraved one costs nothing — but the meter it deliberately does *not* show must never be the
 * thing that disappears behind it. Read the opening meter's x off the last render, back off by
 * this much, and the limit follows for any header (a wider clef, a key signature one day).
 *
 * One staff space. `ViewportModel.setPinnedGutter` takes the result; `GutterController` does the
 * arithmetic.
 */
export const GUTTER_METER_AIR = STAFF_SPACE_PX

/** One staff's worth of what the frozen gutter shows: where it sits, and the clef in force. */
export interface GutterStaffState {
  /** Y of the staff's TOP line, in layout (unzoomed) coords — straight off the last render. */
  topLineY: number
  lineSpacing: number
  /**
   * The size this staff is DRAWN at (1 = full) — a small staff must be repeated small, or the
   * gutter's clef is a different instrument's from the one under it.
   *
   * ⭐ Derived from the last render's own `lineSpacing`, not resolved from the score: the gutter
   * mirrors the picture, and between a size change and the re-engraving that follows it those two
   * disagree. Same reason `topLineY` beside it is measured rather than computed.
   */
  size: number
  /** The clef in force at the gutter's x — mid-measure changes included. */
  clef: Clef
}

/** Everything the frozen left gutter draws at a given scroll-x. See MusicEngine.getGutterState. */
export interface GutterState {
  /** The measure you are currently looking at — the gutter's "where am I". */
  measureNumber: number
  staves: GutterStaffState[]
  /**
   * Layout x of the score's OPENING time signature — the first thing the header draws that the
   * gutter does not repeat. Null when the opening bar draws no meter (nothing to protect, so the
   * gutter may sit flush against the paper). The far-left pan limit is derived from it; see
   * {@link GUTTER_METER_AIR}.
   */
  openingMeterX: number | null
}

/**
 * How a ledger line is inked. VexFlow's own default is `{ strokeStyle: '#444', lineWidth: 2 }` —
 * grey, and twice the weight of a staff line (which inherits the context's `stroke-width: 1`).
 * Neither matches engraving practice, and at high zoom both are plainly visible.
 *
 * A ledger line is part of the staff: same ink as everything else on the page, so **black**. It IS
 * drawn slightly heavier than a staff line, deliberately — Bravura's SMuFL `engravingDefaults` put
 * `staffLineThickness` at 0.13 staff spaces and `legerLineThickness` at 0.16, a ratio of ~1.23, and
 * Gould (*Behind Bars*) says the same in words. So ~1.23 against the staff's 1, not 2.
 *
 * ## ⭐⭐ A RATIO from the font, not a weight from the font — and the difference matters
 *
 * F3 (docs/plans/font-metrics-plan.md) took the other weights straight out of `engravingDefaults`. ⛔ Not
 * this one, and taking it would make the line too heavy: the font's 0.16 spaces is **1.6 px** here,
 * but the thing it has to look right against is **the staff line we actually draw**, which is
 * **0.11 sp** (Gould, measured — `docs/research/staff-line-research.md` §8 A) and not the font's 0.13.
 * Absolute weights from the font only agree with each other while everything on the page comes from
 * the font, and the staff line does not.
 *
 * ⭐ So what is adopted is the font's **RATIO** — `legerLineThickness / staffLineThickness` — applied
 * to the staff line we draw. That is exactly what the paragraph above said in words, now said in
 * arithmetic, and it stays right if either number in the font moves.
 *
 * ⭐ **`VEXFLOW_STAFF_LINE_PX` is GONE (2026-09-01, his catch: *"do we need a const with vexflow name
 * where we will get rid of vexflow soon?"*).** It was a private second copy of the staff line's
 * thickness, named for a fact that stopped being true at P5a — the engine draws its own staff lines
 * now and sets the width itself. ⇒ the ratio multiplies {@link STAVE_LINE_WIDTH_PX} directly.
 *
 * ⏳ **Still open — decision C** of the research: Gould's own plates draw a ledger at **2.2–2.5×** her
 * staff line, and LilyPond's construction lands on exactly 2.0×, against this font ratio of 1.23×.
 * ⛔ Not changed here; it is HIS, and it is a different question from the staff line's own weight.
 *
 * Applied per Stave, since that is the only seam VexFlow offers
 * ({@link Stave.setDefaultLedgerLineStyle}) — every stave that can carry a note off the staff needs
 * it, including the ghost's.
 */
export function ledgerLineStyle(): { strokeStyle: string; lineWidth: number } {
  // ⚠️ A function: the RATIO is the active music face's (docs/plans/music-font-switch-plan.md B3).
  return {
    strokeStyle: '#000000',
    lineWidth: staveLineWidthPx()
      * (engravingDefault('legerLineThickness') / engravingDefault('staffLineThickness')),
  }
}

/**
 * Where every SYSTEM starts vertically, once the per-system staff-spacing overrides (Client #7 —
 * docs/plans/staff-spacing-plan.md) have been resolved. Computed by `ScoreRenderer.staffSpacingLayout`,
 * which is the only thing that can: the answer depends on the view mode and linear view's own
 * spacing knob, and those are the renderer's. Declared here so anything drawing INTO that layout —
 * the note ghost, notably — can be handed the result instead of recomputing it.
 */
export interface StaffSpacingLayout {
  /** `lineTopPx[line]` — that system's top Y **in the SVG**: on a canvas, the margin plus every
   *  earlier system's grown height; on a page, its own page's top plus its place on that page.
   *  Absolute deliberately — everything downstream (staves, the ghost, the registry) reads this
   *  one number, so a page offset applied downstream would be a page offset somebody forgets. */
  lineTopPx: number[]
  /** `lineLeftPx[line]` — where that system's first bar STARTS. The surface's left margin on a
   *  canvas; on a page, its own page's left edge plus that margin — which is what puts a system on
   *  the second sheet of a side-by-side spread instead of under the first. Same reasoning as
   *  `lineTopPx`: one absolute number, so no drawing code has to know where the pages are. */
  lineLeftPx: number[]
  /** `pageOfLine[line]` — which page that system landed on (all 0 on a canvas). */
  pageOfLine: number[]
  /** How many sheets the music took. 1 on a canvas: the endless strip is one page. */
  pageCount: number
  /**
   * `staffTopPx[line][staffIndex]` — that staff's top, measured from its SYSTEM's top: the strides
   * of every staff above it (each one its own, since a staff drawn small takes a smaller slot —
   * docs/plans/staff-size-plan.md §5) plus the space-above of every staff at/above it.
   *
   * ⭐ One number, not two. It used to be `cumPx` — the space-above prefix alone — with every
   * consumer adding `staffIndex × stride` itself, which was only correct while every staff in the
   * score was the same size. A per-staff stride cannot be re-derived from an index, so the sum is
   * computed once, here, and read.
   */
  staffTopPx: number[][]
  /** `staffSize[line][staffIndex]` — how big that staff is DRAWN on that system, as a ratio
   *  (1 = full size). Published rather than re-resolved by every consumer so there is ONE answer
   *  per (system, staff): it is what decided `staffTopPx` above, and per-system size (§3 of
   *  docs/plans/staff-size-plan.md) would make it genuinely vary by line. */
  staffSize: number[][]
  /** `spaceSetByHand[line][staffIndex]` — whether the user moved that staff on that system. */
  spaceSetByHand: boolean[][]
  lineHeightPx: number[]
  /** Σ over lines of that system's height (every staff's own stride + its extra) — the score's
   *  drawn height. */
  contentHeightPx: number
}

/**
 * Width calculation result for a measure
 */
export interface MeasureWidthInfo {
  measureNumber: number
  /** ⭐ What this bar's sung words asked of its columns, on THIS line (`./lyricRoom`). Kept so the drawing spaces
   *  with the very request the width was computed from. */
  spanRoom?: readonly SpanRoom[]
  /** Everything the bar needs: the engraver's intrinsic width **plus** `userSpace`. This is what
   *  the break pass casts off on — a bar with 40px of authored space genuinely needs the room and
   *  may legitimately push the line to re-wrap. */
  minWidth: number
  /**
   * The slice of `minWidth` the USER authored (client #10 — docs/plans/note-spacing-plan.md), in px.
   *
   * Split out because justification treats the two halves differently: the intrinsic half
   * (`minWidth − userSpace`) is the engraver's and gets stretched or squeezed to fill the line,
   * the authored half is drawn {@link handSpread} times its natural size and set aside. Absent/0 on every bar the user never touched.
   */
  userSpace?: number
  /**
   * The slice of `minWidth` the user's **bar stretch** bought (client #11 —
   * docs/plans/bar-width-plan.md), in px: `noteSpace × (stretch − 1)`. Signed — a stretch below 1 makes
   * it negative.
   *
   * ⚠️ Its NATURAL size: on a justified line it is drawn {@link spread} times this. The one place it and
   * `userSpace` differ is in the renderer: `userSpace` is a dead gap and is subtracted before formatting, this is live and is NOT — that omission is the
   * whole feature ("hand the formatter a bigger box and stop"). Carried on the info because the
   * drag math needs `intrinsic = minWidth − userSpace − stretchSpace`. Absent/0 on every bar the
   * user never stretched.
   */
  stretchSpace?: number
  /**
   * The widest lane's **note space** in px, before any stretch — the unit `stretchSpace` is
   * measured in (`stretchSpace = noteSpace × (stretch − 1)`).
   *
   * Carried because the gesture works in pixels and the model stores a ratio: converting "move this
   * barline 10px" into a stretch needs the divisor, and re-deriving it would mean running the width
   * pass again. Excludes the bar's clef/meter overhead, deliberately — see `measureWidthParts`.
   */
  noteSpace?: number
  /**
   * True when this bar's stretch scales its **share of the line** instead of adding a reserved
   * amount on top — the EMPTY-bar case (docs/plans/bar-width-plan.md §2, corrected at P1).
   *
   * The difference is visible in `distributeLineWidths`: a share-scaling bar carries
   * `stretchSpace: 0` and folds its stretch into `minWidth`, so `intrinsicOf` — and therefore the
   * bar's whole claim on the line — moves with it. A bar with music does the opposite, because its
   * music is what sets its claim. Carried here because the gesture has to invert the right one of
   * the two.
   */
  stretchScalesShare?: boolean
  /**
   * The bar's INCOMPRESSIBLE, UNSTRETCHABLE part — clef, meter and barline padding — in px.
   *
   * ⭐ It exists so justification can share a line's surplus **by the music alone**: a clef is 4.5
   * staff spaces whether the line is justified or not, so `naturalWidth − overhead` is the only part
   * of a bar that can absorb anything. Sharing by the whole width instead over-stretched every
   * system-opening bar — see the long note in `distributeLineWidths`.
   *
   * ⚠️ Not the same as {@link floorWidth}, which is this PLUS the per-column ink floor: overhead is
   * what cannot move in EITHER direction, the floor is how far the music may be forced.
   */
  overhead?: number
  /**
   * The narrowest this bar's **intrinsic** part may be pushed when something else on the line needs
   * the room: its overhead (clef, meter, barline padding — none of it compressible) plus
   * the ink floor per column ({@link MIN_COLUMN_GAP}). Excludes `userSpace`/`stretchSpace`, which are reserved off the
   * top and never squeezed.
   *
   * The second half of a **two-number** width. `minWidth` is what the bar ASKS FOR when nothing
   * competes — it drives the casting-off and therefore the default look of the page. This is how
   * far it can be FORCED, and it applies only when a bar on the line is actually claiming room.
   * Collapsing the two (an empty bar was briefly given its floor as its intrinsic) makes every bar
   * permanently narrow and packs the systems: 14 empty bars to a line at 63px instead of 9 at 103.
   */
  floorWidth?: number
  /**
   * What this bar would ask for at stretch 1 — `minWidth` with the user's growth taken back out.
   * **This, not `minWidth`, is what decides how many bars fit on a system.**
   *
   * The third number, and the one that keeps growth from rewriting the page: casting off on
   * `minWidth` means a grown bar pushes a neighbour onto the next system before anything squeezes,
   * and casting off on `floorWidth` means a grown bar *recruits* bars onto its line (measured: 23
   * empty bars where 9 belong). Neither is what growing a bar means. Capacity is growth-blind; the
   * growth is then absorbed by compression, and only overflows the system when even the floors will
   * not hold it.
   *
   * ⚠️ Also how "is this bar being grown?" is asked — `minWidth > naturalWidth`. NOT derivable from
   * `stretchSpace`: an EMPTY bar's growth folds into `minWidth` instead (`stretchScalesShare`), so
   * it carries `stretchSpace: 0` however hard it was stretched, and reading the reserved pool alone
   * would silently exempt exactly the bars this is mostly used on.
   */
  naturalWidth?: number
  /** How many times its natural room this LINE's music is spread by justification, before anyone's growth — what a
   *  hand-made width is multiplied by on the page. Absent on a line nothing justified: 1. */
  spread?: number
  /** The same for the space the user ADDED in this line's bars (`./handSpace`): on the page it is `userSpace` times
   *  this. Absent: 1. */
  handSpread?: number
  finalWidth: number
  lineNumber: number
  /** The user ended the line after this bar (`models/lineBreakOps`), so no bar below can come up beside it. */
  endsByBreak?: true
  /**
   * Cautionary clef drawn at this measure's end when the next line opens with a different clef
   * (last measure of a line only) — **per staff**, indexed by staff index.
   *
   * Per staff because a clef IS per staff: a piano score whose left hand changes to treble across a
   * break must warn on the lower staff and say nothing on the upper. This used to be one clef for
   * the whole measure, drawn only on staff 0, which is why a change on any other staff warned
   * nowhere. The WIDTH it reserves is still charged once — the courtesies sit at the same x on
   * different staves, so one clef's width covers all of them.
   */
  cautionaryEndClefs?: (Clef | undefined)[]
  /** Cautionary (courtesy) time signature drawn at this measure's end when the next
   *  line opens with a meter change (last measure of a line only). Drawn FULL size
   *  (unlike the cautionary clef), per standard engraving — it sits after the final
   *  barline of the line. */
  cautionaryEndTimeSig?: TimeSignature
  /**
   * ⭐⭐ The cautionary KEY SIGNATURE each staff draws at this measure's end, when the next line opens
   * with a key change — per staff, like `cautionaryEndClefs` and for its reason (a key is per-staff
   * content). Each entry is the whole ROW: cancelling naturals then the new signature.
   *
   * ⚠️ Unlike the two above, the room for it is NOT in this bar's `minWidth`: it is taken off the
   * LINE, so the ink lands after the last barline where Gould p. 93 measures it
   * (`engine/layout/cautionaryKey.ts`).
   */
  cautionaryEndKeys?: (KeySignature | undefined)[]
  /** ⭐ The bare staff drawn after that courtesy, in staff spaces — the engraver's default, or the
   *  author's own (`cautionaryKeyGapKey`). ONE number for the line: the tail is the system's edge. */
  cautionaryKeyTrailing?: number
}
