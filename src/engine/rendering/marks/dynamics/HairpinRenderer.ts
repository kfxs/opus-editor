/**
 * ⭐⭐ **HAIRPINS — the crescendo / diminuendo wedges, drawn.** P3 of
 * docs/plans/dynamics-line-and-hairpins-plan.md.
 *
 * A score-level pass after the measures, exactly like `renderSlurs` and for the same reason: a
 * wedge spans bars, so it cannot be drawn inside any one bar's group. It runs AFTER
 * `placeDynamicsOnLine`, because it asks the same module for the same line — a hairpin is a member
 * of the dynamics family, not a line of its own — and because it reads where the letters landed in
 * order to stop short of them.
 *
 * ## What it does NOT decide
 *
 * ⛔ **Not the line.** `engine/layout/dynamicsLine.ts` owns that, and this hands it the columns the
 * wedge SPANS rather than the one column a lone mark stands over — the wider slice that module's
 * own note promised. Two answers to "how far below the staff" is the thing the whole plan exists to
 * prevent.
 *
 * ⛔ **Not the mouth, the slant, or the stroke.** The mouth and slant come from
 * `./hairpinShape`'s resolver, so the day either becomes a user control it is a compartment client
 * and nothing here is rewritten (plan §6). The stroke is `./thinLineWeight`'s shared 0.16 — the
 * same weight as the thin barline, the ledger line and the tuplet bracket, because they are one
 * family and a page reads as one hand. ⚠️ A lighter hairpin was tried and rejected by eye on
 * 2026-08-15 against all four reference engines; that module records it, so it is not retried.
 *
 * ⛔ **Not VexFlow's `StaveHairpin`.** Rejected in §2.1: a fixed 20 px below the staff (so a small
 * staff breaks it), a fixed 10 px mouth, x from `getModifierStartXY` (which throws pre-draw), both
 * ends on ONE stave (so no system break) and no idea what else is on the line. What we would
 * inherit is three `lineTo`s.
 *
 * ## The two coordinate spaces, because mixing them is the recurring bug here
 *
 * Everything drawn runs inside `inStaffSpace`, i.e. the staff's own `scale(k)` group: note
 * coordinates, stave coordinates and the dynamics' drawn boxes are all in it already. A SYSTEM
 * EDGE is not — `measureBounds` says where a bar landed in the SVG — so it is divided by the scale
 * on the way in, which is the same conversion `planSpanSegments` makes and for the same reason
 * (a cross-system slur on a small staff used to stop 30% short of the margin).
 */
import type { EngravedStave } from '../../engraved/EngravedStave'
import type { Score, Measure, Hairpin, Dynamic, Fraction, HairpinEndpointOffsetOverride } from '@/types/music'
import type { Column } from '@/engine/layout/spacing'
import { hairpinSpan, type HairpinSpan } from '@/engine/models/hairpinOps'
import { hairpinEndpointOffsetOverrideOf, hairpinBreakEndOffsetOverrideOf, hairpinApertureOverrideOf } from '@/engine/models/engravingOverrides'
import { measureCapacityFrac } from '@/utils/measureCapacity'
import { fracCompare, fracEq, fracGte } from '@/utils/fraction'
import { hairpinLineKey, type DynamicsLinePlan } from './dynamicsLinePlan'
import { voiceOf } from '@/utils/lanes'
import { markInk } from './dynamicsLinePass'
import { dynamicMarkTranslate } from './dynamicMarkTransform'
import { HAIRPIN, fragmentOpening, resolveHairpinShape, type WedgeRole } from './hairpinShape'
import { breakWedgeAtGaps, inksClash, rampAt, spanFraction, type InkBand, type WedgeGap } from './hairpinBreaks'
import { breakEndsOfPieces } from './hairpinBreakEnds'
import { dynamicInkReachSpaces } from './dynamicMarkInk'
import { dynamicLabel } from '@/utils/dynamics'
import { hairpinLineSpaces } from '@/engine/layout/thinLineWeight'
import { cutSpanAtSystems } from '../spanSegments'
import { staffIndexOfId } from '@/engine/models/staffContent'
import { inStaffSpace } from '../../staff/staffScaleGroup'
import { staffSpacesToPixels } from '../../staff/staffSpace'
import type { RenderPass } from '../../RenderPass'
import { drawGroupOf, svgNode } from '../../painter/svgDrawGroup'
import { staveFrame } from '../../staff/staveFrame'
import { staffBottomLineY, staffLineY, type StaffFrame } from '@/engine/engrave/staff/staffFrame'
import { noteRuler } from '../../engraved/noteRuler'

/**
 * What the pass needs of a `MeasurePlacement`, declared structurally so the renderer that calls
 * this is not imported back by it (the shape `dynamicsLinePass` already uses, plus the number).
 */
interface HairpinPlacement {
  /** This staff's own lane — so `view.hairpins` is already the staff's. */
  view: Measure
  measureNumber: number
  staffIndex: number
  line: number
  /** The measure's merged columns, shared by every staff of it. */
  system: { columns: Column[] }
  stave: EngravedStave
  scale: number
}

/**
 * ⭐ The wedge's vertical CENTRE, given the shared text baseline.
 *
 * The line is a text baseline (§3), and a wedge has no baseline — it has an axis. Gould puts the
 * mouth on the letters' OPTICAL CENTRE, so a `p` and the wedge beside it look level rather than
 * merely sharing a number. That centre is the midpoint of a glyph's own ink, which we already state
 * either side of the baseline: `above` up, `below` down.
 *
 * ⛔ Not a new constant, and deliberately: any number invented here would be a second opinion about
 * how big a dynamic is, which is exactly how the hit-box and the line would drift apart.
 */
export function hairpinAxisOffsetSpaces(): number {
  // A mark's ink runs from `baseline − above` to `baseline + below`, so its middle is half the
  // difference — negative for a dynamic glyph, which sits mostly above its baseline.
  return (markInk().below - markInk().above) / 2
}

/**
 * The slot a (scope, beat) address resolves to, by the fall-forward rule `attachDynamicsToSlots`
 * uses — exactly at the beat, else the next slot the wedge GOVERNS. Undefined past the last one.
 *
 * ⭐⭐ EVERY voice of the staff, whatever the wedge governs: a tip is drawn at a COLUMN's left edge,
 * and a column belongs to the staff. ⚠️ `view` is already ONE staff's lane
 * (`drawMeasureContent`'s `measure`), so being here is the whole of that. ⭐ The sort is by (beat,
 * VOICE) so two voices striking one beat resolve to the same slot every render — otherwise the
 * wedge's tip would move when a second voice was added.
 */
function slotIdAt(view: Measure, beat: Fraction): string | undefined {
  const lane = [...view.slots].sort((a, b) => fracCompare(a.beat, b.beat) || voiceOf(a) - voiceOf(b))
  // A `fracGte` find is the whole rule once the lane is ordered: the first slot at-or-after the beat
  // IS the exact one when there is one.
  const hit = lane.find(s => fracGte(s.beat, beat))
  if (!hit) return undefined
  // `staveNoteMap` is keyed by the PITCH id for a chord and by the slot id for a rest — the same
  // split `SlurRenderer.measureOfNoteId` walks.
  return hit.type === 'chord' ? hit.notes[0]?.id : hit.id
}

/** A rendered note's left edge, in its staff's own space, or undefined if that bar was not drawn. */
function noteLeftX(pass: RenderPass, noteId: string | undefined): number | undefined {
  if (!noteId) return undefined
  const note = pass.staveNoteMap.get(noteId)?.staveNote
  return note ? noteRuler(note).tieLeftX : undefined
}

/**
 * ⭐ **WHERE THE WEDGE STARTS AND STOPS, in x** — Gould p.104: from the left-hand edge of its first
 * note to the right-hand edge of its last.
 *
 * The END is the trap the plan names twice. It is the end of the last covered SLOT, which means the
 * x of the column AT the end beat — not the start of the last note, and not the next note after it.
 * A wedge over a whole note therefore spans the bar rather than the notehead, which is what
 * "an amount of music" has to look like. Past the bar's music it is the bar's own `noteEndX`.
 *
 * ⛔ **Not `CoordinateMapper.beatToPixelX`.** That divides the bar's usable width by its quarters —
 * a LINEAR interpolation with nothing to do with where the spacing solve actually put the columns,
 * so a wedge drawn from it would visibly disagree with the notes it spans.
 */
function spanX(
  pass: RenderPass,
  span: HairpinSpan,
  from: HairpinPlacement,
  to: HairpinPlacement,
): { startX: number; endX: number } | null {
  const startX = noteLeftX(pass, slotIdAt(from.view, span.startBeat))
  if (startX === undefined) return null

  // The end: the column at the end beat if the music reaches that far, else the bar's end. Both are
  // brought into the staff's own space — `noteEndX` is where the bar landed in the SVG.
  const atEnd = fracCompare(span.endBeat, measureCapacityFrac(to.view)) < 0
    ? noteLeftX(pass, slotIdAt(to.view, span.endBeat))
    : undefined
  const barEnd = pass.measureBounds.get(to.measureNumber)?.noteEndX
  const endX = atEnd ?? (barEnd === undefined ? undefined : barEnd / to.scale)
  if (endX === undefined) return null
  return { startX, endX }
}

/**
 * ⭐ **THE HORIZONTAL SKYLINE — a wedge stops short of a dynamic it runs into** (Gould: about a
 * space; LilyPond's `bound-padding`).
 *
 * Read off the letters as DRAWN, not from the model, because a dynamic deliberately has zero layout
 * width (`setWidth(0)`, so text never pushes notes apart) — its extent exists only in the SVG. That
 * also makes this a browser-only refinement: in jsdom every glyph measures 0×0, so the gap simply
 * does not appear and nothing pretends otherwise.
 *
 * ⚠️ **A mark being TEXT-EDITED is not drawn** (`suppressedDynamicId`), so it contributes nothing
 * here and the wedge grows by the width of one glyph while you type. That is §11.10, still open:
 * the recommended fix is the mark's LAST registered box, which needs the previous render's snapshot
 * threaded in. Recorded rather than papered over — the alternative shapes (freeze the end while an
 * edit is open, or map the overlay's own rect back through the inverse CTM) are both bigger than
 * this pass.
 */
function markInkX(pass: RenderPass, view: Measure, beat: Fraction): { left: number; right: number } | null {
  let left = Infinity
  let right = -Infinity
  for (const dyn of view.dynamics ?? []) {
    if (!fracEq(dyn.beat, beat)) continue
    // ⭐⭐ A mark being EDITED is not drawn, so it measures nothing — and the space it holds is not
    // free: the DOM overlay is sitting in it. `remembered` answers for it. See {@link suppressedInk}.
    const held = suppressedInk(pass, dyn.id)
    if (held) {
      left = Math.min(left, held.left)
      right = Math.max(right, held.right)
      continue
    }
    const el = pass.dynamicObjectMap.get(dyn.id)?.getSVGElement?.() as SVGGraphicsElement | undefined
    const text = el?.querySelector?.('text') as SVGTextElement | null
    const box = text?.getBBox ? text.getBBox() : null
    if (!box || box.width === 0) continue
    // 🚨🚨 **THROUGH THE MARK'S OWN TRANSLATE.** `getBBox()` measures the `<text>` before the
    // `translate` on its group, and a LEVEL carries a big one: it is pulled back half its own width
    // to straddle the notehead (`dynamicMarkAnchor`). Comparing that unmoved box against a wedge
    // drawn in the same local space put the clearance a half-glyph to the right of the letter —
    // his report, 2026-08-18: *"the white is not even, there is more white on the right side"*, and
    // *"with text it is not a problem, the problem is with the dynamic glyphs"* (prose is anchored
    // where it was drawn, so its translate is zero and nothing looked wrong).
    const moved = el ? dynamicMarkTranslate(el).x : 0
    const inkLeft = box.x + moved
    const inkRight = box.x + box.width + moved
    remember(pass, dyn.id, { left: inkLeft, right: inkRight })
    left = Math.min(left, inkLeft)
    right = Math.max(right, inkRight)
  }
  return Number.isFinite(left) ? { left, right } : null
}

/**
 * ⭐⭐ **WHERE A MARK HIDDEN BEHIND ITS EDITOR STILL REACHES** — his report, 2026-08-18: opening the
 * text editor on a dynamic made the wedge *"draw completely"* through it.
 *
 * A suppressed mark is skipped by every drawing pass (`dynamicsLinePass`, `DynamicsLayout`), so the
 * DOM input does not sit on a doubled glyph — but it also measures nothing, and a reader that finds
 * no ink concludes the space is free. ⛔ It is not free: the editor is in it.
 *
 * ⭐ **Two facts, and the second is why this is not just a cache.** Where the mark WAS is remembered
 * from the last render that drew it. How far it reaches NOW is the overlay's own live width, which
 * the editor reports as the user types (`RenderPass.suppressedDynamicInkWidth`) — because the text
 * changes size under their hands, and a hole frozen at the old size is wrong the moment the word
 * gets longer.
 *
 * ⚠️ **It grows RIGHTWARD from the remembered left edge**, which is not an assumption but the
 * overlay's own geometry: `DomTextEdit` mounts it `position: fixed` at the mark's left and lets the
 * text run on. So only the reach changes, and no DOM→staff-space conversion is needed — the editor
 * divides by the zoom and hands over a scalar.
 *
 * Returns null when this mark is not the suppressed one, or when it was never measured (its editor
 * was opened on a mark that had not been drawn — a freshly inserted one, which has nothing to hold).
 */
function suppressedInk(pass: RenderPass, id: string): { left: number; right: number } | null {
  if (pass.suppressedDynamicId !== id) return null
  const was = pass.markInkMemory.get(id)
  if (!was) return null
  const live = pass.suppressedDynamicInkWidth
  return { left: was.left, right: live === null ? was.right : was.left + live }
}

/** Keep what a mark measured, so it can answer for itself while it is hidden behind its editor. */
function remember(pass: RenderPass, id: string, ink: Partial<{ left: number; right: number; top: number; bottom: number }>): void {
  const was = pass.markInkMemory.get(id) ?? { left: 0, right: 0, top: 0, bottom: 0 }
  pass.markInkMemory.set(id, { ...was, ...ink })
}

/**
 * ⭐⭐ **HOW FAR A MARK'S INK REACHES VERTICALLY, in the staff's own pixels** — what decides whether
 * the wedge passes through it at all (his rule, 2026-08-18: lift either one clear and the wedge is
 * drawn whole).
 *
 * ⛔ **NOT the box's height.** `getBBox()` on a `<text>` holding a SMuFL glyph reports the FONT's
 * line metrics — measured at **160 px for a 10 px staff space**, sixteen times the ink — where the
 * same mark as prose measures a believable 24. The truth is in the font table
 * (`dynamicMarkInk.dynamicInkReachSpaces`, built for exactly this question one family over), which
 * answers per letter and in staff spaces.
 *
 * ⭐ Prose falls back to the box, and that is right rather than a compromise: a serif face's line box
 * IS roughly its ink, which is why nothing ever looked wrong for `dolce`.
 *
 * ⚠️ The baseline is the drawn `y` PLUS the mark's own translate — the same trap as `markInkX`, one
 * axis over (`dynamicMarkTransform.dynamicMarkTranslate`).
 */
function markInkY(pass: RenderPass, dyn: Dynamic, frame: StaffFrame): InkBand | null {
  // Hidden behind its editor: the band it had when the editor opened. ⚠️ Unlike the horizontal
  // reach this does NOT track the typing — the overlay's font size is fixed, so its height is.
  if (pass.suppressedDynamicId === dyn.id) {
    const was = pass.markInkMemory.get(dyn.id)
    return was && was.bottom > was.top ? { top: was.top, bottom: was.bottom } : null
  }
  const el = pass.dynamicObjectMap.get(dyn.id)?.getSVGElement?.() as SVGGraphicsElement | undefined
  const text = el?.querySelector?.('text') as SVGTextElement | null
  if (!text) return null
  const moved = el ? dynamicMarkTranslate(el).y : 0

  const reach = dynamicInkReachSpaces(dynamicLabel(dyn))
  if (reach) {
    const baseline = Number(text.getAttribute('y') ?? 0) + moved
    const band = {
      top: baseline - staffSpacesToPixels(reach.above, frame),
      bottom: baseline + staffSpacesToPixels(reach.below, frame),
    }
    remember(pass, dyn.id, band)
    return band
  }
  // Prose: the box is honest, and it is all we have — the table knows no serif face.
  const box = text.getBBox ? text.getBBox() : null
  if (!box || box.height === 0) return null
  const band = { top: box.y + moved, bottom: box.y + box.height + moved }
  remember(pass, dyn.id, band)
  return band
}

/**
 * ⭐⭐ **THE SLICES A WEDGE IS BROKEN AT — every dynamic whose INK LANDS ON IT** (Gould printed
 * p. 107, *"A hairpin may be broken for an interim dynamic"*; `./hairpinBreaks` carries the
 * quotation and the measurement).
 *
 * ⭐⭐ **THE ANCHOR DOES NOT COME INTO IT — his rule, 2026-08-31.** It used to: a mark STRICTLY
 * inside the span got a window cut for it, while a mark on either END was the endpoint skyline's
 * business and SHOVED the whole wedge aside instead. His two bars, side by side, are what that
 * split looks like — four notes with an `f` on the third drew a correct `< f <`, and a whole note
 * with the `f` on its own note drew a stub, because there the shove was eating the wedge:
 *
 * > *"the drawing for the whole note should be similar to the drawing in the case of 8th notes…
 * > what the system should detect is when the dynamic is overlaying the hairpin and apply this no
 * > matter if it is a note or three or four or what is the anchor point"* — and then, seeing it:
 * > **"because the dynamic is pushing the hairpin… but it should not do it"**.
 *
 * ⭐ **So there is ONE question now and it is measured: does the letter's ink land on the wedge's?**
 * A letter at the START gets its window at the start, which draws as a wedge beginning after it —
 * the same picture the shove produced, without a shove. One in the middle gets `< f <`. One at the
 * END ends the wedge before it. ⛔ And a DRAG can no longer move the wedge: what the letter's own
 * offset changes is where the window is cut, never where the wedge is.
 *
 * ⭐ **EVERY mark on this staff's line, whatever either of them speaks for.** There is ONE dynamics
 * line per staff (`dynamicsLinePlan`), so a letter drawn on it is in the wedge's way whether or not
 * the two govern the same voices — and `inksClash` below decides whether it really is, by measuring.
 * ⚠️ This used to compare the two voices, which was a lane test standing in for an ink one: a
 * voice-2 `f` under a voice-1 wedge sits on the same line and was drawn straight through.
 * The staff is already settled, since `covered` is filtered to the hairpin's own staff index.
 *
 * ⚠️ Each gap carries the SYSTEM it is on: a wedge cut across a break has fragments in different
 * systems' coordinates, and x's from two systems are not one ruler.
 *
 * ⚠️ Read off the letters as DRAWN, via {@link markInkX} — so this is browser-only, and in jsdom it
 * returns nothing and the wedge draws whole.
 */
function markGaps(
  pass: RenderPass,
  covered: readonly HairpinPlacement[],
  pad: number,
  wedgeBandAt: (line: number, x: number) => InkBand | null,
): WedgeGap[] {
  const gaps: WedgeGap[] = []
  for (const placement of covered) {
    const seen: Fraction[] = []
    for (const dyn of placement.view.dynamics ?? []) {
      // ⭐ EVERY mark on this staff's dynamics line, whatever voice either of them speaks for. There
      // is ONE line per staff (`dynamicsLinePlan`), so a letter drawn on it is in the wedge's way
      // regardless of scope — and whether it really is in the way is `inksClash`'s answer below,
      // measured, not a lane comparison standing in for one.
      // ⛔ NO beat test any more: the anchor does not decide this (see the header).
      // Co-located marks (`p dolce`) share a beat and merge into one box, so ask once per beat.
      if (seen.some(b => fracEq(b, dyn.beat))) continue
      seen.push(dyn.beat)
      const ink = markInkX(pass, placement.view, dyn.beat)
      if (!ink) continue
      // ⭐⭐ …and only where the two inks actually CLASH. A mark lifted clear of the wedge — or a
      // wedge nudged clear of the mark — is not in its way, and a hole cut for nothing is worse
      // than nothing: the break exists to let a letter THROUGH (`hairpinBreaks.inksClash`).
      const wedge = wedgeBandAt(placement.line, (ink.left + ink.right) / 2)
      const mark = markInkY(pass, dyn, staveFrame(placement.stave))
      if (wedge && mark && !inksClash(wedge, mark)) continue
      gaps.push({ line: placement.line, left: ink.left - pad, right: ink.right + pad })
    }
  }
  return gaps
}

/**
 * One drawn piece of a wedge: an x range, WHICH SYSTEM it is on, and which fragment of the whole it
 * is (the role that decides how far its mouth is open — {@link fragmentOpening}).
 *
 * ⚠️ `line` is here because everything vertical is a fact about the system, not about the wedge: its
 * stave, its own dynamics line, and the pixel size of a staff space. Drawing every fragment against
 * the START bar's stave puts the continuation on top of the first system, which is exactly what the
 * browser suite caught.
 *
 * ⚠️ And no APERTURE here, deliberately: the mouth is sized from the wedge's total DRAWN length,
 * which is only known once every piece exists. See {@link drawWedge}.
 */
interface WedgePiece {
  x0: number
  x1: number
  line: number
  role: WedgeRole
}

/**
 * Cut the wedge into the pieces the systems make, each fragment opening by the fractions
 * {@link fragmentOpening} states — LilyPond's and Verovio's identical thirds.
 *
 * ⭐ `planSpanSegments` is reused verbatim, and its name is the only thing about it that says
 * "slur": it is *given two system numbers and two x's, what pieces does this span break into*,
 * which is a fact about systems. Its `type` maps one-to-one onto a fragment's role, which is why
 * there is no second planner here to drift out of step with it.
 */
function cutIntoPieces(
  pass: RenderPass,
  fromLine: number,
  toLine: number,
  startX: number,
  endX: number,
  scale: number,
): WedgePiece[] {
  // A segment's `type` maps one-to-one onto a fragment's role.
  return cutSpanAtSystems(pass, fromLine, toLine, startX, endX, scale).map(({ type, ...range }) => ({ ...range, role: type }))
}

/**
 * Draw every hairpin in the score, on the dynamics line, split at system breaks.
 *
 * `placements` is every drawn (measure, staff); `plan` is where every mark of the render goes,
 * levelled by chain (`./dynamicsLinePlan`). The staff-id normalisation the ink boxes need lives
 * there now, with the rest of the vertical decision.
 *
 * 🚨🚨 **THE WEDGE IS FOUND IN THE SCORE AND ITS STAFF READ OFF `hairpin.staffId`** — ⛔ never by
 * walking the placements and taking each one's LANE (`from.view.hairpins`, `from.staffIndex`), which
 * is what this did until 2026-08-22. A lane view is a *copy* filtered at render time
 * (`staffMeasureView`), so it answers "which staff is this wedge on?" **as of the last full render**.
 *
 * That was invisible while every frame was a full render, and became a bug the day a mark drag
 * started previewing off a snapshot (`./markPreviewPass`): a wedge dragged onto the other hand of a
 * grand staff kept being found under its OLD lane and was therefore redrawn on the OLD staff, at a y
 * that never moved. `hairpinWalk` decides where the wedge belongs by reading its own drawn ink, so
 * it saw a wedge that had not budged, ruled that it must cross again — and the trace shows it
 * marching m3 → m11 → m21 across staves under a hand that moved four pixels. ⭐ The ottava and the
 * pedal never had it, because both already resolve their staff from the score exactly as this now
 * does (`OttavaRenderer.ts:385`, `PedalRenderer.ts:343`).
 *
 * ⚠️ For a full render the two spellings are identical — lane membership IS `matchesStaff(h.staffId,
 * …)` — so this is a no-op there and a fix only where the placements are older than the score.
 */
export function renderHairpins(
  pass: RenderPass,
  score: Score,
  placements: readonly HairpinPlacement[],
  plan: DynamicsLinePlan,
): void {
  const byMeasureStaff = new Map<string, HairpinPlacement>()
  for (const p of placements) byMeasureStaff.set(`${p.measureNumber}:${p.staffIndex}`, p)

  // ⭐ A span belongs to where it BEGINS, so each wedge is listed once — by the bar it starts in.
  for (const measure of score.measures) {
    for (const hairpin of measure.hairpins ?? []) {
      const span = hairpinSpan(score, hairpin.id)
      if (!span) continue
      const staffIndex = staffIndexOfId(score, hairpin.staffId)
      const from = byMeasureStaff.get(`${span.startMeasure}:${staffIndex}`)
      const to = byMeasureStaff.get(`${span.endMeasure}:${staffIndex}`)
      // Both endpoint bars are span anchors (`ScoreRenderer.spanAnchors`), so a missing one means
      // the bar genuinely was not rendered — not that it was translated with stale coordinates.
      if (!from || !to) continue

      const x = spanX(pass, span, from, to)
      if (!x) continue

      // Every bar the wedge covers on this staff — the input both to the per-system line and to
      // finding a stave for each fragment's own system.
      const covered = placements.filter(p =>
        p.staffIndex === staffIndex
        && p.measureNumber >= span.startMeasure
        && p.measureNumber <= span.endMeasure)

      try {
        const group = drawGroupOf(pass.context.openGroup?.('hairpin', `hairpin-${hairpin.id}`))
        inStaffSpace(pass, staffIndex, group, () => {
          drawWedge(pass, hairpin, x, covered, plan, from, to)
        })
        pass.context.closeGroup?.()
        const node = svgNode(group)
        if (node) pass.hairpinGroupMap.set(hairpin.id, node)
      } catch (e) {
        console.error('Could not render hairpin:', e)
      }
    }
  }
}

/**
 * ⭐⭐ **THE WEDGE'S RESHAPE, resolved to pixels** — a {@link HairpinEndpointOffsetOverride} (staff-
 * spaces, per end) against each end's OWN stave, since a split wedge's two ends can be on
 * differently-sized ones. A missing offset — or a not-yet-laid-out stave — yields 0, so the caller
 * adds it unconditionally without risking a throw inside `staffSpacesToPixels`.
 *
 * Pure, and exported for its own spec: jsdom measures no glyphs, but this is arithmetic on two
 * numbers the model holds and one the stave reports. The twin of `slurEndpointOffsetPx`.
 */
export function hairpinEndpointOffsetPx(
  offset: HairpinEndpointOffsetOverride | undefined,
  fromFrame: StaffFrame | undefined,
  toFrame: StaffFrame | undefined,
): { startX: number; startY: number; endX: number; endY: number } {
  const conv = (o: { x: number; y: number } | undefined, frame: StaffFrame | undefined) =>
    o && frame
      ? { x: staffSpacesToPixels(o.x, frame), y: staffSpacesToPixels(o.y, frame) }
      : { x: 0, y: 0 }
  const s = conv(offset?.start, fromFrame)
  const e = conv(offset?.end, toFrame)
  return { startX: s.x, startY: s.y, endX: e.x, endY: e.y }
}

/** The drawing itself, once the span and the two x's are known.
 *  ⛔ No `span` any more: nothing in here asks WHERE the wedge's notes are since the endpoint
 *  skyline went (below) — the two x's say it, and the letters are found by ink. */
function drawWedge(
  pass: RenderPass,
  hairpin: Hairpin,
  x: { startX: number; endX: number },
  covered: readonly HairpinPlacement[],
  plan: DynamicsLinePlan,
  from: HairpinPlacement,
  to: HairpinPlacement,
): void {
  const px = (spaces: number, stave: EngravedStave) => staffSpacesToPixels(spaces, staveFrame(stave))

  // ⭐⭐ **THE WEDGE SPANS ITS OWN NOTES, and a dynamic does not move it** — his call, 2026-08-31:
  // *"the dynamic is pushing the hairpin… but it should not do it"*.
  //
  // ⛔ **The endpoint SKYLINE is gone.** It used to stop the wedge short of a mark on its first or
  // last note — `startX = max(rawStart, ink.right + pad)`, `endX = min(rawEnd, ink.left − pad)` —
  // and because it measured the letter's DRAWN ink, dragging that letter dragged the wedge's end
  // with it until there was none left. Measured in his log, span fixed at `m3b0/1→m3b4/1` and
  // `raw x 363…457`, one gesture: `skyline start 371…406 → 400…422 → 407…429`, wedge
  // `365…454 → 435…454 → 442…454`. Both ends could do it, which was his *"in both directions"*.
  //
  // ⭐ What replaces it is nothing, because {@link markGaps} already covers the case: a letter whose
  // ink lands on the wedge has a WINDOW cut for it, wherever it is anchored, and a window at the
  // wedge's first note draws as a wedge that begins after the letter. One rule, measured on ink.
  let startX = x.startX
  let endX = x.endX

  // ⭐⭐ …and a little air at BOTH ends, always: a wedge never quite touches what it runs up
  // against, so two wedges that abut leave twice this between them and neither has to know the
  // other exists (his call — see `HAIRPIN.END_INSET`). Each end is inset against ITS OWN stave,
  // because the two ends of a split wedge can be on differently-sized staves.
  startX += px(HAIRPIN.END_INSET, from.stave)
  endX -= px(HAIRPIN.END_INSET, to.stave)

  // ⭐⭐ THE USER'S OWN RESHAPE, on top of everything the engraver decided — his ask, 2026-08-17.
  // Applied HERE, after the automatic placement and before the pieces are cut, so a nudged end
  // carries through the cut, the aperture (which is sized from the DRAWN width) and the registered
  // outline — and therefore through the handles, which are read off that outline. An offset applied
  // per piece afterwards would move the ink and leave the squares behind.
  const nudge = hairpinEndpointOffsetPx(
    hairpinEndpointOffsetOverrideOf(pass.score, hairpin.id), staveFrame(from.stave), staveFrame(to.stave))
  startX += nudge.startX
  endX += nudge.endX
  // …but never past each other: a wedge squeezed to nothing by its neighbours keeps a sliver rather
  // than turning inside out, which is what a negative width would draw.
  //
  // ⚠️⚠️ **Only when both ends are on the SAME SYSTEM — the two x's are otherwise not comparable.**
  // Every system restarts at the left margin, so a wedge from late in one system to early in the
  // next has `endX < startX` while being perfectly well-formed. Running the rescue on it replaced
  // the END's x with a number from the START's system, and the continuation was then drawn from the
  // left margin out to that foreign x — a fragment stretching most of the second system, and (since
  // the two now sat a space apart) an aperture the angle cap crushed to nothing, so BOTH fragments
  // drew as flat lines. The browser suite missed it because its fixture starts in bar 1, where
  // `startX` happens to be the smaller number anyway.
  if (from.line === to.line && endX <= startX) {
    startX = x.startX
    endX = Math.max(x.endX, startX + px(1, from.stave))
  }

  // ⚠️ The aperture is decided ONCE, from the whole span, and then divided among the fragments —
  // never per fragment. Sizing each piece by its own width would open the short half of a split
  // wedge differently from the long half, i.e. two wedges rather than one broken one.
  //
  // ⭐ Which is why the pieces are cut FIRST: the length that feeds the angle cap is how much wedge
  // is actually DRAWN — the sum of the fragments — and `endX − startX` is only that number when the
  // span fits on one system.
  const cut = cutIntoPieces(pass, from.line, to.line, startX, endX, from.scale)
  // ⭐⭐ **THE BREAK ENDS, moved by hand** (`./hairpinBreakEnds`) — only while the wedge IS split. The
  // x's are applied HERE, before anything reads the pieces, so the aperture, the whole-wedge ramp,
  // the gaps and the registered outline (and so the squares) all see the piece as drawn. The y's are
  // added per piece below, on top of the whole-wedge line. ⚠️ Each against the piece's OWN stave.
  const breakEnds = breakEndsOfPieces(hairpinBreakEndOffsetOverrideOf(pass.score, hairpin.id), cut)
  const staveOfLine = (line: number) => covered.find(p => p.line === line)?.stave ?? from.stave
  const pieces = cut.map((piece, i) => {
    const ends = breakEnds[i]
    if (!ends.left && !ends.right && !ends.move) return piece
    const stave = staveOfLine(piece.line)
    // ⭐ A whole-piece MOVE shifts both ends; a break end moves its own.
    const shift = ends.move ? px(ends.move.x, stave) : 0
    const x0 = piece.x0 + shift + (ends.left ? px(ends.left.x, stave) : 0)
    const x1 = piece.x1 + shift + (ends.right ? px(ends.right.x, stave) : 0)
    // …never inside out: a break end pushed past the other end keeps a sliver, the rescue above.
    return { ...piece, x0, x1: Math.max(x1, x0 + px(1, stave)) }
  })
  /** The hand-set lift of piece `i` at `t` (0 = its left end, 1 = its right), in px. */
  const breakLiftAt = (i: number, t: number): number => {
    const ends = breakEnds[i]
    if (!ends?.left && !ends?.right && !ends?.move) return 0
    const stave = staveOfLine(pieces[i].line)
    return rampAt(ends.left ? px(ends.left.y, stave) : 0, ends.right ? px(ends.right.y, stave) : 0, t)
      + (ends.move ? px(ends.move.y, stave) : 0)
  }
  // ⚠️ The ramp is sized from the pieces BEFORE anything is cut out of them, and the interior gaps
  // are taken out afterwards — Gould p. 107's collinearity. See `hairpinBreaks`.
  const drawnWidth = pieces.reduce((sum, p) => sum + (p.x1 - p.x0), 0)
  // ⭐ The hand-set mouth where there is one, else the automatic length-aware aperture. The steepness
  // cap inside `resolveHairpinShape` applies to both, so an authored mouth on a short wedge is still
  // pulled back from an arrowhead.
  const lengthSpaces = drawnWidth / staveFrame(from.stave).spacePx
  const shape = resolveHairpinShape(hairpinApertureOverrideOf(pass.score, hairpin.id), lengthSpaces)
  if (!(shape.aperture > 0)) return

  // ⭐⭐ **BROKEN FOR AN INTERIM DYNAMIC** — Gould p. 107. The marks inside the span cut slices out
  // of the pieces; each remaining segment remembers WHERE it sat, so the two arms carry straight
  // across the gap instead of restarting. ⛔ Browser-only, like the endpoint skyline above and for
  // the same reason: in jsdom a glyph measures 0×0, there are no gaps, and the wedge draws whole.
  // ⭐ Where the wedge's OWN ink is, at any x on any of its systems — what the vertical test compares
  // a mark against. ⚠️ It has to be a lookup rather than a number: the wedge slants, its mouth opens,
  // and both ends may be hand-nudged, so "the wedge's band" is only ever a band AT AN X.
  const wedgeBandAt = (line: number, atX: number): InkBand | null => {
    const index = pieces.findIndex(p => p.line === line && atX >= p.x0 && atX <= p.x1)
    const piece = pieces[index]
    const stave = covered.find(p => p.line === line)?.stave
    const baseline = plan.get(hairpinLineKey(hairpin.id, line))
    if (!piece || !stave || baseline === undefined) return null
    const t = (atX - piece.x0) / (piece.x1 - piece.x0)
    const open = fragmentOpening(piece.role, hairpin.type)
    // ⭐ Along the WHOLE wedge, exactly as the drawing below — see `spanFraction`.
    const along = spanFraction(pieces, index, t)
    const centre = staffLineY(staveFrame(stave), 0) + px(baseline + hairpinAxisOffsetSpaces(), stave)
      + px(rampAt(shape.startY, shape.endY, along), stave)
      + rampAt(nudge.startY, nudge.endY, along)
      + breakLiftAt(index, t)
    const half = px(shape.aperture * rampAt(open.start, open.end, t), stave) / 2
    return { top: centre - half, bottom: centre + half }
  }

  const segments = breakWedgeAtGaps(
    pieces,
    // ⚠️ `HAIRPIN.BREAK_PADDING`, ⛔ never the `pad` the two ENDS use: a window cut in a continuous
    // wedge needs far less air than the gap between two separate objects (his call, 2026-08-18).
    markGaps(pass, covered, px(HAIRPIN.BREAK_PADDING, from.stave), wedgeBandAt),
    px(HAIRPIN.MIN_FRAGMENT, from.stave))

  const ctx = pass.context
  for (const piece of segments) {
    const role = fragmentOpening(piece.role, hairpin.type)
    // ⭐ The piece's own share of its role's range — 0→1 for anything the gaps did not touch, so an
    // unbroken wedge is drawn by exactly the arithmetic it always was.
    const open = { start: rampAt(role.start, role.end, piece.t0), end: rampAt(role.start, role.end, piece.t1) }
    // ⭐ THIS FRAGMENT'S OWN SYSTEM — its stave, its dynamics line, its staff-space size, and (since
    // 2026-08-24) THE BAR IT IS FILED UNDER. All four are facts about the system the piece landed
    // on, not about where the wedge began.
    const here = covered.filter(p => p.line === piece.line)
    const stave = here[0]?.stave ?? from.stave
    /**
     * 🚨🚨 **THE BAR THIS FRAGMENT IS DRAWN IN — ⛔ NOT the wedge's first one.** His report,
     * 2026-08-24: *"when a hairpin cross to another system so is extended the last endpoint goes up
     * but it refuse to go down"*.
     *
     * The band limit looks a staff's geometry up BY THIS NUMBER
     * ({@link MusicEngine.nudgeStaysInBand}), and `hairpinEndpointLane` already promises that *"a
     * wedge split across systems is judged in the system the moved end actually lives in"* — it takes
     * the LAST registry entry for the end. Filing every fragment under `from.measureNumber` made that
     * promise unkeepable: the last entry named the FIRST system too, so the end square drawn on
     * system 2 was measured against system 1's band, a system-height above it. His trace: `looked up
     * bar 3 | band 0…276 | ink 375…393` — a permanent overhang, so a step down grew it (refused,
     * always) and a step up shrank it (allowed, always).
     *
     * ⭐ The pedal and the ottava had exactly this fault and were fixed the same way earlier the same
     * day (`PedalRenderer.registerGlyph`); the wedge was the third and was missed.
     *
     * ⚠️ The FIRST fragment is unchanged — it really is drawn in `from.measureNumber` — so every
     * reader that takes `.find(…)` (the lane, the handles, the snapshot) still gets what it did.
     */
    const drawnIn = here[0]?.measureNumber ?? from.measureNumber
    // ⭐ Looked up per FRAGMENT, never recomputed: a wedge's baseline depends on the CHAIN it is in
    //   — the wedge it meets on a barline, the `f` it runs into — which nothing walking one bar can
    //   see. `dynamicsLinePlan` levels the whole render's marks before either pass draws.
    const baseline = plan.get(hairpinLineKey(hairpin.id, piece.line))
    if (baseline === undefined) continue
    const axis = staffLineY(staveFrame(stave), 0) + px(baseline + hairpinAxisOffsetSpaces(), stave)

    // The two arms, mirrored about the axis. The slant is TWO endpoint deltas (`hairpinShape`), so
    // each end's y is the axis plus its own — never one angle about a pivot.
    // ⭐ The slant is a ramp too, and interpolating it at the cut is what keeps the ARMS collinear —
    // giving every segment the whole span's two deltas would step the wedge at each gap.
    //
    // 🚨🚨 **And so is the hand NUDGE, for the same reason** (his report, 2026-08-18: *"if I offset
    // the hairpin the drawing is completely crazy"*). A vertical nudge belongs to the wedge's two
    // TRUE ends, so between them it is a straight line like everything else here. Applied per drawn
    // segment instead, a wedge broken for a dynamic got the start's delta on its first half's LEFT
    // and the end's on its second half's RIGHT, with nothing in between — a zigzag.
    //
    // 🚨🚨 **…and ACROSS A SYSTEM BREAK, along the WHOLE wedge** — his report, 2026-12-29: a wedge
    // nudged −2 sp at both ends, reflowed across a break by a key change, drew as a V (−2→0, then
    // 0→−2), because each PIECE ramped 0→1 on its own and every break got no nudge at all. *"The
    // drawing should be the same if it is split or not"* — so both ramps run over the wedge's whole
    // drawn length ({@link spanFraction}) and a break only CUTS the line. A one-system wedge has one
    // piece, so `along` IS `t` there and nothing it drew before changes.
    const along0 = spanFraction(pieces, piece.piece, piece.t0)
    const along1 = spanFraction(pieces, piece.piece, piece.t1)
    // ⭐ …plus this piece's own BREAK ends, if a hand moved them — a ramp across the PIECE, since a
    //   break end belongs to one piece (`./hairpinBreakEnds`).
    const y0 = axis + px(rampAt(shape.startY, shape.endY, along0), stave)
      + rampAt(nudge.startY, nudge.endY, along0) + breakLiftAt(piece.piece, piece.t0)
    const y1 = axis + px(rampAt(shape.startY, shape.endY, along1), stave)
      + rampAt(nudge.startY, nudge.endY, along1) + breakLiftAt(piece.piece, piece.t1)
    const h0 = px(shape.aperture * open.start, stave) / 2
    const h1 = px(shape.aperture * open.end, stave) / 2
    ctx.setLineWidth(px(hairpinLineSpaces(), stave))
    for (const sign of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(piece.x0, y0 + sign * h0)
      ctx.lineTo(piece.x1, y1 + sign * h1)
      ctx.stroke()
    }

    // ⭐ ONE REGISTRY ENTRY PER FRAGMENT, all carrying the hairpin's id — so either half of a split
    // wedge is clickable and a hit resolves to the whole hairpin. `points` walk the OUTLINE (top
    // arm, then the mouth, then the bottom arm back) rather than the bbox: a wedge spanning four
    // bars has a bounding rectangle sitting under every note in them, and selecting by that band
    // would steal presses from all of them.
    pass.elementRegistry.add({
      type: 'hairpin',
      id: hairpin.id,
      staff: from.staffIndex,
      // 🚨 THE FRAGMENT'S OWN BAR — see {@link drawnIn}, and the band rule that reads it.
      measure: drawnIn,
      // ⭐ What the wedge was actually DRAWN at, in staff-spaces — the resolved mouth (authored or
      // automatic, after the steepness cap) and the length that decided it. The Properties mouth
      // input reads both: it shows the effective number so stepping starts from what is on screen
      // rather than from zero, and the length gives its upper bound (`authoredApertureRange`).
      apertureSpaces: shape.aperture,
      hairpinLengthSpaces: lengthSpaces,
      // ⭐ Which system's piece this fragment is — the break squares pair fragments up by it.
      hairpinPiece: piece.piece,
      hairpinPieceCount: pieces.length,
      bbox: {
        x: piece.x0,
        y: Math.min(y0 - h0, y1 - h1),
        width: piece.x1 - piece.x0,
        height: Math.max(y0 + h0, y1 + h1) - Math.min(y0 - h0, y1 - h1),
      },
      points: [
        { x: piece.x0, y: y0 - h0 },
        { x: piece.x1, y: y1 - h1 },
        { x: piece.x1, y: y1 + h1 },
        { x: piece.x0, y: y0 + h0 },
      ],
      // ⭐⭐ THE ATTACHMENT GUIDE — the fourth kind (his call, 2026-08-17), and the first SPAN to
      // draw one.
      //
      // ⭐ **AT THE BEGINNING ONLY — his call**, where MuseScore draws one line per END of a
      // spanner (`LineSegment::gripAnchorLines` returns two). A wedge's extent is already visible as
      // ink, so what the guide adds is where the gesture is ANCHORED, and that is its start. ⛔ Do
      // not add the end line "for symmetry": it was asked for and declined.
      //
      // ⚠️ On the FIRST fragment, which is where the start beat is — a wedge cut across a system
      // break has fragments in different systems' coordinates, and the drawer reads every entry
      // under the id, so a continuation fragment simply carries none.
      //
      // The two ends: the wedge's own tip at its near-staff side (a hairpin lives BELOW the staff,
      // so that is the TOP arm), and the staff's BOTTOM line at the beat the span starts on — a
      // POSITIONAL span attaches to a place, like the tempo mark and unlike the trill (which is
      // defined by a note's pitch). See docs/plans/dynamic-offset-plan.md for that split.
      ...(piece === segments[0]
        ? { guides: [{ from: { x: piece.x0, y: y0 - h0 }, to: { x: x.startX, y: staffBottomLineY(staveFrame(stave)) } }] }
        : {}),
    })
  }
}
