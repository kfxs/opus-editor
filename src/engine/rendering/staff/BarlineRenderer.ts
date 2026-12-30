/**
 * ⭐⭐ **WE DRAW THE BARLINES** — every end line in the score, plain ones included. P2 of
 * docs/plans/barline-types-plan.md, and the answer to his question *"are we using VexFlow to draw?
 * shouldn't we draw ourself following the own engine strategy?"*
 *
 * A score-level pass beside `drawSystemConnector` / `renderHairpins` / `renderOttavas` /
 * `renderPedals`, and `own-engraving-engine.md`'s rule applies to it: **a new drawn element draws
 * through OUR context and OUR primitives, never by instantiating a VexFlow class.**
 *
 * ## ⭐ Why this one passes `vexflow-boundary.md`'s test
 *
 * Take a decision from VexFlow only when there is a **rule we want to state and cannot**. Four of
 * this plan's rules are unsayable through `Barline` (`vexflow/src/stavebarline.js`): the thick line is
 * `fillRect(x-2, …, 3, …)` — 3 px, a literal, where the convention is 0.50 spaces; the whole sign is
 * a fixed pixel layout (`END` inks x−5…x+1, `REPEAT_BEGIN` x−2…x+10) so which side it grows is not
 * addressable; the dots land ≈0.1 space low off a `dotRadius / 2` fudge; and none of it scales with
 * its staff. ⛔ And the usual argument against taking a piece — *"years of accumulated correctness
 * about glyphs, stems and fonts"* — has no purchase: a barline is rectangles and two dots.
 *
 * ⭐ It is also **finishing** a piece rather than opening a front. One plain barline used to cost
 * three passes: VexFlow's 1 px `fillRect`, `inkBarlines` rewriting that rect's width, and
 * `hintBarlines` rewriting its x. We already overruled VexFlow on both the WEIGHT and the POSITION of
 * every line on the page; this draws it right the first time. ✅ **And the sentence finished on
 * 2026-09-13**: P5b took the one line this pass left out (see below), `inkBarlines` had no target
 * left and was deleted — so no barline anywhere on the page is a repaired rect any more.
 *
 * ## ⭐⭐ What being a PASS dissolves
 *
 * *ONE OWNER PER LINE* (§3.2) settles the model but not the picture: bar *N* draws a line at exactly
 * the x where bar *N+1* would open a repeat. Left to VexFlow that is a genuine cross-measure
 * dependency — bar *N*'s picture decided by bar *N+1*'s field — and `MEASURE_RENDER_ROLE` **cannot
 * express it** (it is `Record<keyof Measure, …>`, own-fields-only), so the three fields would compile,
 * pass the perturbation test, and still leave bar *N* reusing a stale `<g>`.
 *
 * Rebuilt from scratch each render, outside every measure group, this ends it the way the ottava's
 * pass does: **no measure's cached `<g>` can hold a stale barline, because none of them holds one at
 * all.** The suppression rule is then a local read in one place that can see both bars *and* the
 * casting-off:
 *
 * > **A boundary carries ONE sign.** The bar that ends there draws it — unless the bar that begins
 * > there opens a repeat, in which case the sign is that repeat (or, if both statements are made, the
 * > back-to-back form).
 *
 * ⚠️ **"On the same system" is not decoration.** A repeat that opens the next line does not suppress
 * anything on this one: the previous system still ends with its own barline, and the new one begins
 * with `|:`. That is what all three engines do (LilyPond prints the start repeat at the beginning of
 * the new line and nothing at the end of the previous one), and a per-measure render key could not
 * ask the question at all.
 *
 * ## ⚠️ What this pass does NOT take
 *
 * **The line at a system's LEFT EDGE.** ⚠️ It is the stave's own opening barline (`EngravedStave.setOpeningBarline`), and it is
 * a different mark: it opens a stave rather than dividing two bars, it has no neighbour to agree
 * with, and the grand staff's own connector is already drawn by hand beside it. ⭐ **Its INK is ours
 * as of 2026-09-13** — `EngravedBarline` + `engrave/staff/openingBarline` (P5b), ⛔ which does not
 * move it here: this pass owns the SIGNS at boundaries, and that line is part of the STAVE. ⭐ The two
 * do share one rule, and it is the one they must: how far a barline reaches
 * (`engrave/staff/barlineExtent`).
 *
 * The exception is a first-in-line bar that OPENS A REPEAT — there the boundary's sign is `|:`, so
 * the stave's begin bar is turned off and this pass draws it.
 */
import { renderLineBreakMarks } from './lineBreakMark'
import type { EngravedStave } from '../engraved/EngravedStave'
import { SIGN_UNIT_ATTR, staffBarlineExtent, tagBarlineHinting } from './barlineInk'
import { drawGlyph } from '../painter/glyphPainter'
import type { DrawGroup } from '@/engine/paint/DrawGroup'
import { drawGroupOf, svgNode } from '../painter/svgDrawGroup'
import type { Measure, Score } from '@/types/music'
import { HEADER_TO_REPEAT, barlineSignParts, dotLines, repeatDotsFollowStaff, signHasHalf, signWings, type BarlineSignKind, type SignHalf } from '@/engine/layout/barlineSign'
import { signAtBoundary } from '@/engine/models/boundarySign'
import { inStaffSpace } from './staffScaleGroup'
import { drawBarlineGap } from './barlineGap'
import { applyHiddenTreatment, type RenderAudience } from '../hiddenElements'
import type { RenderPass } from '../RenderPass'
import { placedBarFrame, placedStaffFrame } from './staveFrame'
import { staffLineY } from '@/engine/engrave/staff/staffFrame'
import { placedSignRun } from './signRun'

/**
 * What the pass needs of a `MeasurePlacement`, declared structurally so the renderer that calls this
 * is not imported back by it — the shape `PedalRenderer` and `OttavaRenderer` already use.
 */
export interface BarlinePlacement {
  measureNumber: number
  staffIndex: number
  stave: EngravedStave
  /**
   * 🚨🚨 **WHERE THE BAR IS THIS RENDER, which is not always where its STAVE says it is.**
   *
   * A bar whose shape has not changed is REUSED rather than re-engraved: the renderer keeps the old
   * `Stave` object and moves the drawn group with a `transform: translate(dx, dy)`
   * (`replaySnapshot`). The stave's own numbers are therefore **where the bar was last PAINTED**, and
   * everything drawn inside that group rides the transform back into place — but this pass draws
   * OUTSIDE it, so nothing carries its signs along.
   *
   * Reported from use on a grand staff: *"the final bar and one of the simple bar that are in the
   * second stave [have] been stolen from the first stave"* — a staff-spacing nudge translates every
   * bar without re-engraving one, and every barline stayed at the previous render's y.
   *
   * ⭐ This is the SAME trap the barline selection highlight fell into once already
   * (docs/how-it-works/barline-selection.md: *"the coordinates LIE"*), which is why the fix is the same shape:
   * take the position from the PLACEMENT — the plan for THIS render — and never from the stave.
   * ⭐ Since S4e that is the PLACED frame and sign run (`./staveFrame`, `./signRun`), which is every
   * frame this pass asks.
   */
  x: number
  y: number
  width: number
  /** The staff's drawn scale. `x`/`y`/`width` are SVG-space; the stave lives in its own scaled
   *  space, so the two are compared after dividing by this. */
  scale: number
}

/** Which end of a bar a sign was drawn at — only ever used to make the SVG group's id unique. */
type Side = 'end' | 'start'

/**
 * ⭐⭐ **One repeat dot, as the FONT draws it** — `repeatDot`, U+E044.
 *
 * ⛔ Not a circle of ours, and this was the correction: both engines that draw this sign draw this
 * code point (MuseScore `item->drawSymbol(SymId::repeatDot, …)`, Verovio
 * `DrawSmuflCode(…, SMUFL_E044_repeatDot, …)`). In Bravura it happens to be a perfect 0.4-space
 * circle, so an `arc` would have looked identical *in this font* — and been wrong in the first one
 * whose repeat dot is a hand-drawn blob (Petaluma's is). ⭐ The STROKES stay ours: both engines draw
 * those as plain lines too (`painter->drawLine` off `Sid::barWidth`, `DrawVerticalSegmentedLine` off
 * `m_barLineWidth`), because a precomposed `barlineFinal` glyph is exactly 4 staff spaces tall — a
 * five-line staff and nothing else — while a barline has to span whatever it is drawn on.
 *
 * `x` is the glyph's LEFT edge and `y` its baseline, which for this glyph is the dot's own centre
 * (its box is 0…0.4 across and −0.2…+0.2 up). The size follows the stave: a SMuFL em is 4 staff
 * spaces, and VexFlow reads a bare font size as POINTS at 4/3 px each (`./drawnFontSize`), so
 * `3 × space` is the size that draws this staff's own dot.
 */
function drawRepeatDot(ctx: RenderPass['context'], x: number, y: number, space: number): void {
  drawGlyph(ctx, 'BarlineRenderer.repeatDot', REPEAT_DOT_GLYPH, x, y, 3 * space)
}

/**
 * ⭐⭐ **THE WINGS' GLYPHS** — the staff bracket's own flared tips, which is what every engine that
 * draws a winged repeat re-uses. ⛔ SMuFL declares no wing glyph of its own.
 *
 * ⚠️ Written as escapes, like {@link REPEAT_DOT_GLYPH} and `pedalStyle`'s: a private-use character is
 * invisible in every editor and diff. `bracket*` flares RIGHT (a `[`), `reversedBracket*` flares LEFT
 * (a `]`) — the pair MuseScore's `drawTips` stamps, and the pair Sibelius names *"End Bracket Top /
 * Bottom"*.
 */
const WING_GLYPHS = {
  right: { top: '\uE003', bottom: '\uE004' },  // bracketTop / bracketBottom
  left: { top: '\uE005', bottom: '\uE006' },   // reversedBracketTop / reversedBracketBottom
} as const

/** The staff a sign is drawn ON, as the numbers painting it needs — taken from the bar's PLACED frame
 *  (`./staveFrame`). Its own type so {@link paintBarlineSign} reads as ink on a staff rather than
 *  as five loose parameters. */
export interface SignStaff {
  /** Space between two of THIS staff's lines, in the drawing's own units — what the repeat dots'
   *  glyph is sized by when they follow their staff ({@link repeatDotsFollowStaff}). */
  space: number
  /**
   * ⭐⭐ **THE SIGN'S OWN UNIT — the SYSTEM's staff space, ⛔ not this staff's.** Every HORIZONTAL
   * measure of the sign — stroke widths, the thin-to-thick separation, where the dots and wings
   * stand — is stated in it, so a sign crossing a small staff and a full one is ONE x-layout: the
   * strokes are collinear, of one weight, and continuous with the gap segment (`./barlineGap`,
   * which has always drawn at the score's own space). Equal to {@link space} on a full-size staff.
   *
   * His report, 2026-09-21 (screenshot: a `:|` joined across a 0.7 staff and a full one — the thick
   * line changed width at the small staff, its thin line and dots stood closer in). The evidence:
   * Gould's own plates hold the barline at ONE absolute weight across a ¾ cue stave and the main
   * one, the thin-double separation too (pp. 576, 497 — measured; her staff LINES do scale); Ross
   * p. 151 (*"most plate engravers use the same cutting tool for two or three different sized
   * staves"*); Verovio draws every measure barline at size 100 (`view_page.cpp:826-833`);
   * MuseScore's `Sid::scaleBarlines` is false. ⚠️ Only LilyPond's `\magnifyStaff` scales them.
   * ⛔ No book STATES it — a default, from drawings and engines.
   */
  signSpace: number
  /** Top and bottom of the drawn lines: how far the strokes reach. */
  topY: number
  botY: number
  /** How many lines, which is what decides WHICH two spaces the repeat dots sit in. */
  numLines: number
  /** The y of one staff line, 0 = top. Its own function because a `Stave`'s answer is not
   *  `topY + line × space` — the line has a thickness, and the pass's y's are the placed frame's. */
  yForLine(line: number): number
}

/**
 * Did either bar at this boundary ask for WINGS? — the statement only; whether the sign drawn there
 * can carry them is `signWings`' answer. Its own function since the bent staff asks it too
 * (`eye/spineScore`).
 */
export function boundaryWinged(ends: Measure | undefined, begins: Measure | undefined): boolean {
  return ends?.barline?.winged === true
    || ends?.repeatEnd?.winged === true
    || begins?.repeatStart?.winged === true
}

/**
 * ⭐ **PAINT ONE SIGN** — its strokes as strokes, its dots as the glyph — centred on `x`, on the staff
 * described by `staff`. What stays in the caller is everything ABOUT a staff: the group, the scale,
 * the hinting opt-out, and where the boundary is.
 *
 * ⛔ **The STAMP'S GHOST does not come through here**, and that is deliberate: it draws the
 * precomposed `barlineFinal` / `repeatLeft` / `repeatRight` glyph instead (`./BarlineGhost`). A ghost
 * sits on a nominal five-line staff, which is the one case the font's fixed 4-space box is right;
 * this function exists because an ENGRAVED sign has to span whatever staff it is drawn on.
 */
export function paintBarlineSign(
  ctx: RenderPass['context'], kind: BarlineSignKind, x: number, staff: SignStaff,
  group: DrawGroup | null | undefined, wings: boolean,
): void {
  const { space, signSpace, topY, botY, numLines } = staff
  const parts = barlineSignParts(kind)
  // ⭐ The dots' GLYPH is the one part with a choice (`layout/barlineSign.repeatDotsFollowStaff`);
  //    their x is the sign's either way, and their y is always the staff's own spaces.
  const dotSpace = repeatDotsFollowStaff() ? space : signSpace

  // ⭐⭐ **EACH PIECE OF INK SAYS WHOSE IT IS** — `data-half`, read back by the two selection
  // highlights so a `:||:` lights the half that was clicked and not the whole junction (his report,
  // 2026-08-26; the rule is {@link SignHalf}).
  //
  // ⚠️ Tagging the LAST primitive drawn, because a context's drawing calls return the context and
  // not the node — the workaround {@link DrawGroup.tagLast} now owns for the whole engine, and the
  // one a SCENE makes unnecessary outright (a primitive there is a value with fields). ⛔ Not a
  // nested `<g>` per half — that would be a wrapper on every plain barline in the score to serve the
  // one sign in a hundred that has two halves, and `hintBarlines` collects barline groups by class.
  const tag = (half: SignHalf): void => {
    group?.tagLast('data-half', half)
  }

  for (const stroke of parts.strokes) {
    ctx.fillRect(x + stroke.x * signSpace, topY, stroke.width * signSpace, botY - topY)
    tag(stroke.half)
  }
  for (const dot of parts.dots) {
    // ⭐ A dot smaller than the sign's unit keeps its NEAR edge — the one facing the thin line — where
    //    the sign put it, so the stroke-to-dot gap is the same on every staff (Verovio's
    //    `x - barLineWidth/2 - (dotSeparation + dotWidth)`, the width being the scaled glyph's).
    //    An END repeat's dots grow leftward, so theirs is the RIGHT edge; 0 when the units agree.
    const nearEdgeShift = dot.half === 'end' ? dot.width * (signSpace - dotSpace) : 0
    for (const line of dotLines(numLines)) {
      drawRepeatDot(ctx, x + dot.x * signSpace + nearEdgeShift, staff.yForLine(line), dotSpace)
      tag(dot.half)
    }
  }

  // ⭐⭐ **THE WINGS**, when this sign is winged.
  //
  // 🚨 Tagged with the pair's OWN half, ⛔ never `shared` — his report (screenshot) on a winged
  // `:||:`: selecting the open repeat lit its dots correctly *"but the wing highlight is also
  // highlighting the close wing."* The divider they spring from is shared; the tips are not, and are
  // the one part of a sign that says which half it belongs to by its SHAPE (`SignWings.half`).
  if (!wings) return
  for (const wing of signWings(kind)) {
    const glyphs = WING_GLYPHS[wing.flare]
    // The tips spring from the THICK stroke, so they are the sign's size, like it.
    drawWing(ctx, glyphs.top, x + wing.x * signSpace, topY, signSpace)
    tag(wing.half)
    drawWing(ctx, glyphs.bottom, x + wing.x * signSpace, botY, signSpace)
    tag(wing.half)
  }
}

/**
 * One wing, as the FONT draws it — the size is {@link drawRepeatDot}'s, and for the same reason: a
 * SMuFL em is 4 staff spaces and VexFlow reads a bare font size as POINTS at 4/3 px each, so
 * `3 × space` draws this staff's own tip.
 *
 * `x` is the glyph's ORIGIN (already offset for the mirrored family by `signWings`) and `y` the staff
 * line it springs from — the tip's own box then puts it above or below that line.
 */
function drawWing(ctx: RenderPass['context'], glyph: string, x: number, y: number, space: number): void {
  drawGlyph(ctx, 'BarlineRenderer.wing', glyph, x, y, 3 * space)
}

/** `repeatDot` — the dot of a repeat sign, and NOT `augmentationDot` (U+E1E7), which is a different
 *  glyph that happens to have the same box in Bravura. ⭐ 3 of 3 engines draw THIS code point, and
 *  written as an escape for the same reason `pedalStyle` writes its own: a private-use character is
 *  invisible in every editor and diff, so the source has to say which one it is. */
const REPEAT_DOT_GLYPH = '\uE044'

/**
 * ⭐⭐ **THE `|:` GETS ITS OWN HIT-BOX** — registered from the pen, because it is the one sign whose
 * position the hit-testing tier cannot work out.
 *
 * 🚨 **HIS REPORT, 2026-08-26** — *"I can not highlight open repeat on the beginning of the score"*,
 * and the ⏭️ note this closes was already standing in `ScoreRenderer`'s tier-1 registration: *"the
 * one sign this does NOT cover is the neighbour's `|:`, whose ink is to the RIGHT of this boundary
 * … this function is handed a LANE and no score"*. Two things put it out of reach there:
 *
 *  - **it may stand at no boundary at all.** A bar with a header displaces its repeat past the
 *    clef/key/meter ({@link displacedRepeatX}, Gould p. 234) — and bar 1 ALWAYS has a header, which
 *    is exactly the sign he could not click;
 *  - **it is owned by the bar it OPENS**, so at a `:||:` junction the ink either side of one thick
 *    line belongs to two different measures.
 *
 * ⭐ So it is registered where it is DRAWN, which is the only place both facts are known. The box is
 * the sign's ink from the boundary RIGHTWARD (§6.1: a start repeat grows into the bar it opens), so
 * it cannot swallow the end repeat's dots on the other side — and `interactions/elements/repeatStart`
 * sits AFTER the barline in the priority chain, leaving the shared divider to the line it divides.
 *
 * ⚠️ Only ever for a sign that was PAINTED, which is the whole of its "is this bar on screen" test —
 * unlike the tier-1 barline box, which is registered for every bar in the score and has to be
 * filtered by `registry.isPainted` at press time (docs/how-it-works/barline-selection.md §1a).
 */
function registerRepeatStart(
  pass: RenderPass, placement: BarlinePlacement, boundaryX: number,
  kind: BarlineSignKind, side: Side, staff: SignStaff,
): void {
  if (!signHasHalf(kind, 'start')) return
  // ⭐ WHOSE repeat it is, derivable and not passed in: a sign drawn at a bar's START is that bar's,
  // and a start half drawn at a bar's END belongs to the bar on the other side of that boundary.
  const measure = side === 'start' ? placement.measureNumber : placement.measureNumber + 1
  pass.elementRegistry.add({
    type: 'repeatStart',
    measure,
    staff: placement.staffIndex,
    bbox: {
      x: boundaryX,
      y: staff.topY,
      width: barlineSignParts(kind).extent.right * staff.signSpace,
      height: staff.botY - staff.topY,
    },
  })
}

/**
 * Draw one sign, centred on `boundaryX` **in the stave's own space**.
 *
 * ⭐⭐ **THE SIGN KEEPS THE SYSTEM'S WEIGHT ON EVERY STAFF — since 2026-09-21, his report** (a `:|`
 * joined across a 0.7 staff and a full one: the thick line changed width where it crossed, the thin
 * line and the dots stood closer in on the small staff). Until then it scaled with its staff, which
 * this comment defended as *"a cue-size staff's own divider is part of that staff's ink"* and named
 * as the line to revisit. The evidence that settled it is on {@link SignStaff.signSpace}: Gould's
 * plates, Ross, Verovio and MuseScore's default all draw ONE sign for the system. What still follows
 * the staff is what stands IN it: how far the strokes reach, which spaces the dots sit in, and (a
 * changeable row) the dots' size.
 * ⚠️ The OPENING line of a single-staff system is `EngravedBarline`'s and still scales with its
 * staff; on a system of several staves that line is the connector's, which never did.
 */
function drawSign(
  pass: RenderPass,
  placement: BarlinePlacement,
  boundaryX: number,
  kind: BarlineSignKind,
  side: Side,
  audience: RenderAudience,
  wings: boolean,
): void {
  const ctx = pass.context
  const { staffIndex, measureNumber } = placement
  // 🚨 The PLACED frame: this ink is outside the bar's group, so a reused bar's stave would put it
  //    where the bar was last painted. See {@link BarlinePlacement.x}.
  const frame = placedStaffFrame(placement)
  const space = frame.spacePx
  // ⭐ Where a barline STOPS is one rule for the whole family — `engrave/staff/barlineExtent`, via
  // `./barlineInk`. ⛔ Not the staff's outer ink edges, which is what this read before 2026-09-13.
  const extent = staffBarlineExtent(frame)
  // ⭐ This ink is drawn inside the staff's own `scale(k)` group, so the SYSTEM's space is this
  //    staff's ÷ k there — the rule `docs/plans/staff-size-plan.md` states for every gap inside one.
  const signSpace = space / placement.scale
  const signStaff: SignStaff = {
    space,
    signSpace,
    topY: extent.topY,
    botY: extent.bottomY,
    numLines: frame.lineCount,
    yForLine: line => staffLineY(frame, line),
  }

  // ⚠️ Drawn inside a `stavebarline` group though VexFlow is not drawing it — `drawSystemConnector`'s
  // own note, and for the same reason: that class is the handle the hinting pass, the dev census and
  // the e2e harness all collect barlines by. It names what the ink IS, not who put it down.
  const group = drawGroupOf(ctx.openGroup('stavebarline', `barline-${measureNumber}-${staffIndex}-${side}`))
  try {
    inStaffSpace(pass, staffIndex, group, () => {
      paintBarlineSign(ctx, kind, boundaryX, signStaff, group, wings)
      registerRepeatStart(pass, placement, boundaryX, kind, side, signStaff)
    })
  } finally {
    // ALWAYS close: an open group swallows the whole rest of the render (`renderMeasure`'s note).
    ctx.closeGroup()
  }

  // ⭐⭐ **A COMPOSITE SIGN IS HINTED AS A WHOLE OR NOT AT ALL** — the thin double `‖` as a whole
  // (`tagBarlineHinting`: two thin strokes are exactly the ink that smears), the rest not at all:
  // `hintBarlines` rounds a thin line's ink onto the device-pixel grid so that every barline on the
  // page resolves identically. Applied to one stroke of a two-stroke sign it would do the opposite:
  // the thin line would move by up to half a device pixel while the thick one stayed put, so the
  // sign's own white gap — the 0.32 spaces that IS the final barline — would come out a different
  // width in every bar that has one. ⛔ So the sign opts out, exactly as VexFlow's 3 px thick line
  // always has. It is 0.5 spaces of ink; it does not vanish for want of alignment.
  tagBarlineHinting(group, kind)
  // ⭐ …and a PLAIN line on a small staff tells the hinting pass the unit it was drawn in: its width
  //    is no longer `THIN_BARLINE_PX` in its own space, which is how that pass knows a thin line.
  if (group && placement.scale !== 1) group.tag(SIGN_UNIT_ATTR, String(1 / placement.scale))

  // ⭐⭐ **THE INVISIBLE LINE, AND WHO IS LOOKING** — his ask, 2026-08-26: *"what we do on screen we
  // use the same colour of hidden we are using for rest, and not printing it on PDF export."*
  //
  // ⭐ One call, both audiences answered (`./hiddenElements`): TINTED for the editor, so the line
  // stays visible enough to click and un-hide, and REMOVED outright for print. ⚠️ Applied AFTER the
  // draw, which is that module's own rule and matters just as much here: the sign has already
  // reserved its room, so hiding a line never re-spaces the music around it.
  // ⛔ The NODE, because hiding is DOM work on the drawn ink (a tint, or removal outright) — the
  // counted escape, not a capability the scene will need. See {@link DrawGroup.node}.
  const node = svgNode(group)
  if (node && kind === 'invisible') applyHiddenTreatment(node, audience)
}

/**
 * ⭐⭐ **DOES THIS BAR'S OWN HEADER PUSH ITS START REPEAT OFF THE BOUNDARY?** — and if so, to where.
 *
 * ⭐ Two treatises state the rule, independently and in the same direction. **Gould p. 234**, under
 * *Placing changes of clef, key signature and time signature*:
 *
 * > "When there is a new clef, key signature or time signature at the beginning of a repeated
 * > section, place the repeat marks **afterwards**."
 *
 * **Ross p. 147** gives it as three numbered spacings — *"When a repeat bar follows a clef, the space
 * between the left side of the clef, and the left side of the repeat bar, is five and a half
 * spaces"*, and the same for a key signature and a time signature. ⇒ **header first, then `|:`**.
 *
 * So a bar that draws a header does NOT put its repeat on its own left boundary. That boundary keeps
 * whatever line belongs to it — a system's opening line, or the previous section's own end repeat —
 * and the `|:` stands between the header and the first note, which is where the music being repeated
 * actually starts.
 *
 * ⚠️ **And that is why it also stops SUPPRESSING anything** (see the caller): a start repeat only
 * replaces the line before it when it stands *on* that line. Displaced by a clef, it never touches
 * it, and a bar boundary with no line at all is the bug that would follow from forgetting this.
 *
 * ## ⭐⭐ WHERE, exactly — measured off the HEADER, ⛔ never back from the first note
 *
 * 🚨 **HIS REPORT, 2026-08-26** — *"look how close is initial repeat barline from time signature"*,
 * with a screenshot of `|:` touching a 4/4. It was worse than close: measured in the browser, the
 * sign's thick line began at **x 84** where the meter's ink ends at **86** — a 2 px OVERLAP — while
 * **2.4 spaces** of air sat between the sign and the first notehead.
 *
 * ⭐ The cause was the anchor, not the number. This measured back from `getNoteStartX()`, and that
 * is not where the note's ink lands: for the bar above it answers 109.4 while the registered note
 * start is 121.4 and the notehead is at 123.4. Anchoring to the thing the rule is actually about —
 * *"place the repeat marks afterwards"* — makes the sign's position independent of how the formatter
 * pads the note that follows it.
 *
 * ⭐ **The gap, and what the sources say.** Measured in three engines' own code plus the one treatise
 * that gives a number:
 *
 *  - **LilyPond** — `TimeSignature`'s `space-alist`: `(staff-bar . (extra-space . 1.0))`, i.e. one
 *    staff-space between a time signature and a following bar line (`Clef` 0.7, `KeySignature` 1.1);
 *  - **MuseScore** — `paddingtable.cpp`: `TIMESIG → BAR_LINE = Sid::timesigBarlineDistance`, **0.5 sp**
 *    (`clefBarlineDistance` 0.5, `keyBarlineDistance` 1.0);
 *  - **Verovio** — `leftMarginBarLine` defaults to **0.0**; it leans on general overlap avoidance;
 *  - **Ross p. 147** — the only treatise number, and measured from the glyph's LEFT: *"the space
 *    between the left side of the time signature, and the left side of the repeat bar, is three and a
 *    half spaces"* (5½ after a clef, 3½ after a key signature's last accidental). ⚠️ Those are
 *    plate-engraving distances with plate glyph widths; Bravura's `4` is 1.9 spaces wide, so Ross's
 *    3½ leaves only **0.6** of a space before the first note — under his own p. 143 minimum. ⇒ his
 *    number is recorded, and the gap is stated from the header's RIGHT edge instead.
 *  - **Gould** — the ORDER only (p. 234, above). No distance: ⛔ UNKNOWN, not "silent".
 *
 * ⭐ **1.0 space**, LilyPond's, and it is also exactly half of {@link HEADER_TO_NOTE} — which is the
 * room this bar already reserves beyond the sign's own width (`repeatStartRoom`). So the sign lands
 * with one space either side of it, by construction and not by luck: 1.0 after the header, the sign,
 * then 1.0 before the note start — Ross p. 143's *"between the barline and the left side of the first
 * note is one space"*, satisfied without a clamp that would have to guess where the note's ink is.
 *
 * @returns the x to centre the sign on, or `null` when the bar has no header and the sign belongs on
 *          its own boundary.
 */
function displacedRepeatX(placement: BarlinePlacement, signLeft: number): number | null {
  // A `NONE` begin bar is still a modifier, so the question is "anything but a barline".
  const header = placedSignRun(placement).opening.filter(sign => sign.kind !== 'barline')
  if (header.length === 0) return null
  const space = placedStaffFrame(placement).spacePx
  // ⭐ The header's own INK, from the modifiers themselves — `getX() + getWidth()` per modifier is
  // the drawn glyph box (checked against the rendered `<text>`: the meter answers 67…86, and its
  // bbox is 67…86). ⛔ Not `headerExtent`, which is the WIDTH model's estimate of the same thing:
  // where the sign goes is a question about the ink that is actually on the page beside it.
  const headerRight = Math.max(...header.map(sign => sign.x + sign.width))
  return headerRight + (HEADER_TO_REPEAT + signLeft) * space
}

/**
 * ⭐⭐ **WHERE THE LINE THAT ENDS THIS BAR STANDS — ask VexFlow's own END BARLINE, ⛔ never the
 * stave's right EDGE.**
 *
 * 🚨 **His report, 2026-09-12**: *"the barline should be before the cautionary (i think we had this
 * correct before our own engine)"* — and both halves were right.
 *
 * **Gould, *Behind Bars* p. 152**, with a drawn example: *"The new time signature is always placed
 * **after the barline**. When a change of time signature occurs between systems, add a cautionary
 * indication at the end of the first system, **after the last barline**."* ⚠️ Note this is the
 * OPPOSITE of a cautionary CLEF, which all four books put BEFORE the barline
 * (`docs/research/clef-research.md` §4.3) — ⛔ the two cautionaries are not one family.
 *
 * ⭐ **VexFlow already gets it right, and always did.** Its `SORT_ORDER_END_MODIFIERS` is
 * `TimeSignature: 0, KeySignature: 1, Barline: 2, Clef: 3`, and `Stave.format()`'s end walk places
 * index 0 at the right edge working LEFTWARDS — so a trailing meter is deliberately placed OUTSIDE
 * the barline and a trailing clef INSIDE it, which is exactly what the books say.
 *
 * 🚨 **What broke it was ours**: since this pass took the end barlines over (`setClosingBarline('none')`
 * on every stave), it drew at `stave.getX() + stave.getWidth()`. That EQUALS the barline modifier's
 * own x for an ordinary bar — and ⛔ not for one carrying END MODIFIERS, where the walk steps back
 * past each of them. ⇒ the line landed to the RIGHT of the cautionary meter it should precede.
 *
 * ⭐⭐ **So the fix is to stop deriving a number the walk already computed.** ⚠️ Since S4b1 the walk is
 * ours (`engrave/staff/signWalk`, the same end walk transcribed) and the closing barline's x is its own
 * `signX`, read through the `SignRun`. Reading that x
 * x is also what keeps a cautionary CLEF correct: `getEndX()` would be wrong there (it is walked back
 * PAST the clef, which must stay inside the bar), and a bar carrying both gets clef · line · meter
 * left to right, which is the picture both rules want.
 *
 * ⚠️ **The barline is forced to `NONE`, so it draws nothing itself** — it is kept solely as the
 * POSITION, which is why this reads `getX()` and never asks its type. ⛔ And nothing here constructs
 * a `Barline`: the class is imported for its category name alone.
 *
 * ⛔ Falls back to the stave's edge only if there is no end barline modifier at all — which
 * `Stave`'s constructor makes impossible (`modifiers[1]` is always one), so it is a guard against a
 * future VexFlow, ⛔ not a case that runs.
 *
 * `docs/plans/barline-types-plan.md` §4.4a carries the measurement and the citation.
 */
function endBoundaryX(placement: BarlinePlacement): number {
  const endBarlineX = placedSignRun(placement).endBarlineX
  const bar = placedBarFrame(placement)
  return endBarlineX !== undefined ? endBarlineX : bar.x + bar.width
}

/**
 * **Draw every barline of this render.** One sign per boundary, at the ends of the bars that were
 * actually placed.
 *
 * `placements` is what this render put on the page — so a culled bar draws nothing, as it should, and
 * a boundary whose other half is off-screen is drawn by the half that is on it.
 */
export function renderBarlines(
  pass: RenderPass, score: Score, placements: BarlinePlacement[], audience: RenderAudience = 'editor',
  /** …and who its layout icons are for: the two are switched apart (`../invisibles`). */
  marksFor: RenderAudience = audience,
): void {
  const byNumber = new Map(score.measures.map(m => [m.number, m]))
  const lineOf = (n: number): number | undefined => pass.measureLayoutInfo.get(n)?.lineNumber
  const at = new Map(placements.map(p => [`${p.measureNumber}:${p.staffIndex}`, p]))

  for (const placement of placements) {
    const n = placement.measureNumber
    const measure = byNumber.get(n)
    if (!measure) continue
    /**
     * ⭐ Whether the sign at this boundary is winged — read from the two bars that meet there, since
     * the flag rides whichever statements are standing (`barlineOps.setBoundaryWinged` keeps them in
     * step, so any one saying so is enough).
     *
     * 🚨 **EVERY STAFF, and that is his call:** *"outer stave? no, it should be drawn in any case —
     * we still have separate barlines for every stave."* ⛔ Not MuseScore's rule, which guards each
     * tip with `isTop()`/`isBottom()` so a system shows one pair top and bottom, nor LilyPond's,
     * which reaches the same picture by suppressing tips wherever a span bar continues. ⭐ Both of
     * those follow from a barline that SPANS the staves, and ours does not: each staff draws its own
     * line, so each staff's line gets its own tips. ⏭️ The day span bars arrive
     * (**`docs/plans/barline-join-plan.md`**, which names this very comment in §3), this is the line to
     * revisit — and the two engines already agree on what it should become.
     */
    const wingsOn = boundaryWinged
    const line = lineOf(n)
    const neighbour = (offset: -1 | 1): BarlinePlacement | undefined =>
      lineOf(n + offset) === line ? at.get(`${n + offset}:${placement.staffIndex}`) : undefined

    /**
     * ⭐⭐ **AND THE SAME SIGN, CONTINUED INTO THE GAP BELOW THIS STAFF** — one call per sign drawn,
     * so the gap can never carry a different sign from the staves it joins (docs/plans/barline-join-plan.md
     * §3). Everything about HOW it is drawn — score space, the weight, the hinting choice, the
     * hidden treatment, the dots it must NOT draw — is `./barlineGap`'s; what stays here is what
     * this loop already knows: which sign stands at this boundary, and where.
     *
     * ⚠️ `xBelow` is computed by the caller because only this loop can: a start repeat displaced
     * past a header stands at a position derived from THAT staff's own header ink, and the two
     * staves need not agree. The gap module declines rather than guessing when they do not.
     */
    const joinBelow = (
      xAboveStave: number,
      kind: BarlineSignKind,
      side: Side,
      xBelowOf: (below: BarlinePlacement) => number,
      /** Which bar this line ENDS — `null` when the sign stands at no boundary a press may select
       *  ({@link BarlineGap.endsMeasure}). Only this loop knows, so only this loop says. */
      endsMeasure: number | null,
    ): void => {
      const below = at.get(`${n}:${placement.staffIndex + 1}`)
      if (!below) return
      drawBarlineGap(pass, score, {
        above: placement,
        below,
        xAbove: xAboveStave * placement.scale,
        xBelow: xBelowOf(below) * below.scale,
        kind,
        side,
        audience,
        endsMeasure,
      })
    }
    // ---- The boundary this bar ENDS at.
    //
    // ⭐ Its neighbour counts only if that bar is on this system AND was drawn AND puts its repeat on
    // this boundary rather than after a header of its own. Any of those three failing means the
    // neighbour's `|:` is not standing here, so nothing of this bar's is suppressed.
    const nextPlacement = neighbour(1)
    const next = nextPlacement && displacedRepeatX(nextPlacement, 0) === null
      ? byNumber.get(n + 1)
      : undefined
    const endKind = signAtBoundary(measure, next)
    // 🚨 The boundary comes from the PLACED run, never from the stave's — a reused bar's stave
    //    reports where it was last painted. See {@link BarlinePlacement.x}.
    if (endKind) {
      const endX = endBoundaryX(placement)
      drawSign(pass, placement, endX, endKind, 'end', audience, wingsOn(measure, next))
      // The plain case: a sign at a bar's end IS the boundary that ends it.
      joinBelow(endX, endKind, 'end', endBoundaryX, n)
    }

    // ---- The boundary this bar BEGINS at, and only when it opens a repeat.
    if (measure.repeatStart === undefined) continue

    // ⭐ A header displaces the sign into the bar, after the clef/key/meter — see `displacedRepeatX`.
    const signLeft = barlineSignParts('repeatStart').extent.left
    const displaced = displacedRepeatX(placement, signLeft)
    if (displaced !== null) {
      // ⛔ Always `repeatStart` alone, never the back-to-back form: the previous bar's own end sign
      // is a different mark at a different x now, and combining them would draw one sign in the
      // place of two.
      drawSign(pass, placement, displaced, 'repeatStart', 'start', audience, wingsOn(undefined, measure))
      // ⚠️ Each staff's own displacement, measured off its OWN header — two staves whose headers
      // differ put the sign at two x's, and the gap module declines rather than drawing a kink.
      // ⛔ `null`: a DISPLACED `|:` stands inside the bar, past its header, at no boundary at all —
      // so its gap ink is drawn and deliberately not clickable as a barline.
      joinBelow(displaced, 'repeatStart', 'start',
        b => displacedRepeatX(b, signLeft) ?? Number.NaN, null)
      continue
    }

    // ⭐ Otherwise this is the same boundary as the previous bar's end, so exactly one of the two
    // draws it. The previous bar does whenever it can — on this system and painted — and this bar
    // picks it up otherwise: at a system start (where the previous bar's end line is a different
    // boundary, on the line above) and where the previous bar was culled.
    if (neighbour(-1)) continue
    const prev = lineOf(n - 1) === line ? byNumber.get(n - 1) : undefined
    const startKind = signAtBoundary(prev, measure)
    if (startKind) {
      const startX = placedBarFrame(placement).x
      drawSign(pass, placement, startX, startKind, 'start', audience, wingsOn(prev, measure))
      // ⭐ This bar picked up a boundary the previous bar could not draw — so the line ends bar
      // `n − 1`, and it is one only when that bar is on THIS system: at a system start the boundary
      // that ends it is at the end of the line above, and this ink is not it (`prev` is exactly that
      // test, and it is why this is not simply `n - 1`).
      joinBelow(startX, startKind, 'start', b => placedBarFrame(b).x, prev ? n - 1 : null)
    }
  }
  // …and the icon over each line the user ended by hand, which stands on a barline.
  renderLineBreakMarks(pass, score, marksFor)
}
