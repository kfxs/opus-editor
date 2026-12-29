/**
 * ⭐ **TECHNIQUE TEXT JOINS THE LADDER** — the post-measure pass that moves every technique from the
 * origin `./techniqueLayout` drew it at onto its row — each one ALONE: two at one beat are kept apart by the second's OFFSET, written when it was
 * made (manual mode, `models/coLocatedOffset`), ⛔ not by a stack laid out here (docs/plans/technique-text-plan.md T1). `glyphMarks/glyphMarkLinePass`'s twin, and a TRANSLATE
 * for that pass's reason: a row is a fact about the SYSTEM, so it runs over every measure, drawn or
 * reused, and the write is idempotent (the transform is SET, never added).
 *
 * ## Its rung — the order of the calls in `ScoreRenderer` IS the ladder
 *
 * Wired in right AFTER the symbols and BEFORE the tempo: LilyPond's `TextScript` (450) stands outside the
 * trill, the dynamics and the ottava, inside the tempo — and Gould p. 427: *"Technical instructions go
 * furthest from a note"*, outside every sign on it, so after the symbols too. It READS what those filed
 * in `pass.occupiedBands` and FILES its own claim, which the tempo pass then clears. ⛔ No priority table.
 *
 * ⭐ **It clears every column its WORDS cover** (fixed 2026-12-29 — a long technique ran under the ledger
 * lines of a high note one beat on): the words are drawn by now, so their WIDTH is measured off the
 * `<text>` and every note or rest of this staff starting before they end — read from the element registry,
 * where each drawn event's box and beat are — joins the stretch. The band it files spans the same beats,
 * so the tempo above clears the whole of it. ⚠️ It stops at the BARLINE (the tempo pass's limit), and a
 * staff drawn at another size compares in its own scale — the first things to fix if his eye finds a case.
 *
 * Pure no-op without a DOM, like every pass that repositions rendered SVG.
 */
import type { EngravedStave } from '../../engraved/EngravedStave'
import type { Fraction, Measure, TechniqueText } from '@/types/music'
import type { Column } from '@/engine/layout/spacing'
import { columnsUnder, mergeInkBands, staffInkBand, type StaffSide } from '@/engine/layout/inkBand'
import { fracToNumber } from '@/utils/fraction'
import { bandOver, markBand, measureStartOffsets } from '@/engine/layout/outsideStaffBand'
import { glyphMarkStackBaselines } from '@/engine/layout/glyphMarkStack'
import { staffTechniques } from '@/engine/models/staffContent'
import { techniqueOffsetOf } from '@/engine/models/techniqueTextOps'
import { fracAdd, fracCompare } from '@/utils/fraction'
import type { RenderPass } from '../../RenderPass'
import { staveFrame } from '../../staff/staveFrame'
import { staffSpacesToPixels } from '../../staff/staffSpace'
import { TECHNIQUE_LINE, TECHNIQUE_STACK_GAP, techniqueMarkInk } from './techniqueStyle'
import { techniqueOriginLine } from './techniqueLayout'

/** What the pass needs of a `MeasurePlacement` — declared structurally, as the symbols' pass does. */
interface TechniqueLinePlacement {
  measureNumber: number
  /** This staff's drawn scale — the registry's boxes are in the page's space, the words' in the staff's. */
  scale: number
  staffIndex: number
  /** Which system it is on: the scope of one row. */
  line: number
  system: { columns: Column[] }
  stave: EngravedStave
}

/**
 * The move the pass last wrote on a technique — `"dx,dy"` in local px, its row's lift plus its hand offset — kept ON
 * the element so a reused bar (whose
 * group and registry box both still carry the old move) is moved by the CHANGE, never twice (the symbol pass's
 * `data-glyph-mark-move`, and for its reason).
 */
const MOVE_ATTR = 'data-technique-move'

/** One beat's techniques on one side — nearest the staff first, which is the order they were added. */
interface Stack {
  beat: Fraction
  side: StaffSide
  marks: TechniqueText[]
}

/** Group a lane's techniques into stacks, keeping the stored order inside each. Blank words draw
 *  nothing, so they stand on nothing. */
export function techniqueStacks(marks: readonly TechniqueText[]): Stack[] {
  const stacks: Stack[] = []
  for (const mark of marks) {
    if (mark.text.trim() === '') continue
    const side: StaffSide = mark.placement === 'below' ? 'below' : 'above'
    let stack = stacks.find(s => s.side === side && fracCompare(s.beat, mark.beat) === 0)
    if (!stack) stacks.push(stack = { beat: mark.beat, side, marks: [] })
    stack.marks.push(mark)
  }
  return stacks
}

/** Put every technique of every system onto its row, and file what each one takes. */
export function placeTechniquesOnLine(
  pass: RenderPass,
  placements: readonly TechniqueLinePlacement[],
  staffIds: readonly (string | undefined)[],
): void {
  const svg = pass.painter?.svg as SVGSVGElement | undefined
  if (!svg) return

  const starts = measureStartOffsets(pass.score)
  // ⭐ From the SCORE, ⛔ not a placement's view — a preview's placements are older than the score
  //   (the tempo pass's 🚨 note).
  const byNumber = new Map<number, Measure>(pass.score.measures.map(m => [m.number, m]))
  const firstId = staffIds[0]

  for (const placement of placements) {
    const measure = byNumber.get(placement.measureNumber)
    if (!measure?.techniques?.length) continue
    const staffId = staffIds[placement.staffIndex]
    const measureStart = starts.get(placement.measureNumber)
    if (measureStart === undefined) continue
    const frame = staveFrame(placement.stave)

    // ⭐ The mark being typed in is not drawn, but it KEEPS ITS ROW: the edit box stands there, and its neighbours in
    //   the stack must not slide into it (his report, 2026-12-29: editing the LOWER of two techniques dropped the
    //   upper one onto the box). It has no element to move — only its place is laid out and filed.
    const lane = staffTechniques(measure, staffId, pass.score)
    for (const stack of techniqueStacks(lane)) {
      const at = fracAdd(measureStart, stack.beat)
      // Scoped to THIS render's root — ids repeat across a torn-down SVG.
      const els = stack.marks.map(m => svg.querySelector(`[id="${m.id}"]`) as SVGGraphicsElement | null)
      const covered = coveredColumns(pass, placement, stack.beat, els)
      const last = covered.reduce((max, c) => (fracCompare(c.beat, max) > 0 ? c.beat : max), stack.beat)
      const to = fracAdd(measureStart, last)
      const music = staffInkBand(covered, staffId, firstId)
      const taken = bandOver(pass.occupiedBands, placement.line, staffId, stack.side, at, to, firstId)
      // Each mark's OWN ink — a symbol inside it may rise above any letter (`techniqueMarkInk`).
      const inks = stack.marks.map(m => techniqueMarkInk(m.text))
      // ⭐⭐ MANUAL MODE (his call, 2026-12-29 — `models/coLocatedOffset`): every mark stands where it would ALONE,
      //   ⛔ the stack is not laid out here. A collision was answered once, when the mark was made, by giving it the
      //   first free row as its OFFSET (`commands/techniqueCommands`) — so the offset Properties shows is the truth,
      //   and deleting or moving one technique never moves another.
      const band = mergeInkBands(music, taken)
      const baselines = inks.map(ink => glyphMarkStackBaselines(band, stack.side, [ink], TECHNIQUE_LINE, TECHNIQUE_STACK_GAP)[0])

      stack.marks.forEach((mark, i) => {
        // ⭐ The hand offset (T4b) rides ON the row, in staff spaces — the symbol's arrangement: the stack is laid
        //   out from the rows alone, so nudging one technique never moves its neighbours.
        const offset = techniqueOffsetOf(pass.score, mark.id)
        const ox = offset?.x ?? 0
        const oy = offset?.y ?? 0
        const el = els[i]
        if (el) {
          const dx = staffSpacesToPixels(ox, frame)
          const dy = staffSpacesToPixels(baselines[i] + oy - techniqueOriginLine(mark), frame)
          const [wasX, wasY] = (el.getAttribute(MOVE_ATTR) ?? '0,0').split(',').map(n => Number(n) || 0)
          el.setAttribute(MOVE_ATTR, `${dx},${dy}`)
          el.setAttribute('transform', `translate(${dx}, ${dy})`)
          pass.elementRegistry.withScale(placement.scale, () => pass.elementRegistry.shiftById(mark.id, dx - wasX, dy - wasY))
        }
        // What it TAKES is where it ends up — its row plus its vertical nudge.
        pass.occupiedBands.push({
          line: placement.line, staffId, side: stack.side, from: at, to, band: markBand(baselines[i] + oy, inks[i]),
        })
      })
    }
  }
}

/**
 * The columns a stack's WORDS stand over: its own (`columnsUnder` — the column at or after its beat), and every
 * later column of the bar whose drawn note or rest on THIS staff starts left of where the widest mark's words
 * end. Without a measurable width (jsdom: every glyph is 0 wide) it is the own column alone — the old answer.
 */
function coveredColumns(
  pass: RenderPass,
  placement: TechniqueLinePlacement,
  beat: Fraction,
  els: readonly (SVGGraphicsElement | null)[],
): Column[] {
  const own = columnsUnder(placement.system.columns, beat)
  let right = -Infinity
  for (const el of els) {
    if (!el || typeof el.getBBox !== 'function') continue
    const box = el.getBBox()
    if (box.width > 0) right = Math.max(right, (box.x + box.width) * placement.scale)
  }
  if (right === -Infinity) return own
  const from = fracToNumber(beat)
  const reached = new Set<number>()
  for (const ev of pass.elementRegistry.getByMeasure(placement.measureNumber)) {
    if ((ev.type !== 'note' && ev.type !== 'rest') || ev.beat === undefined) continue
    if ((ev.staff ?? 0) !== placement.staffIndex || ev.beat < from) continue
    if (ev.bbox.x < right) reached.add(ev.beat)
  }
  const more = placement.system.columns.filter(c => reached.has(fracToNumber(c.beat)))
  return [...new Set([...own, ...more])]
}
