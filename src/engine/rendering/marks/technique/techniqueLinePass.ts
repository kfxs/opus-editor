/**
 * ⭐ **TECHNIQUE TEXT JOINS THE LADDER** — the post-measure pass that moves every technique from the
 * origin `./techniqueLayout` drew it at onto its row, stacking several at one beat outward in the order
 * added (docs/plans/technique-text-plan.md T1). `glyphMarks/glyphMarkLinePass`'s twin, and a TRANSLATE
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
 * ⚠️ **A first cut, written down** (the symbols' and the tempo's): a technique clears the ink of ITS
 * column only. Words run right over the next beat, so a high note just after `sul tasto` can reach up
 * under the end of it unseen — the honest answer is the measured WIDTH, a font measurement (0 in jsdom)
 * turned into a beat range. The first thing to fix if his eye finds a case.
 *
 * Pure no-op without a DOM, like every pass that repositions rendered SVG.
 */
import type { EngravedStave } from '../../engraved/EngravedStave'
import type { Fraction, Measure, TechniqueText } from '@/types/music'
import type { Column } from '@/engine/layout/spacing'
import { columnsUnder, mergeInkBands, staffInkBand, type StaffSide } from '@/engine/layout/inkBand'
import { bandOver, markBand, measureStartOffsets } from '@/engine/layout/outsideStaffBand'
import { glyphMarkStackBaselines } from '@/engine/layout/glyphMarkStack'
import { staffTechniques } from '@/engine/models/staffContent'
import { fracAdd, fracCompare } from '@/utils/fraction'
import type { RenderPass } from '../../RenderPass'
import { staveFrame } from '../../staff/staveFrame'
import { staffSpacesToPixels } from '../../staff/staffSpace'
import { TECHNIQUE_LINE, TECHNIQUE_STACK_GAP, techniqueMarkInk } from './techniqueStyle'
import { techniqueOriginLine } from './techniqueLayout'

/** What the pass needs of a `MeasurePlacement` — declared structurally, as the symbols' pass does. */
interface TechniqueLinePlacement {
  measureNumber: number
  staffIndex: number
  /** Which system it is on: the scope of one row. */
  line: number
  system: { columns: Column[] }
  stave: EngravedStave
}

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

    // The mark being typed in is not drawn, so it stands on nothing and takes nothing (the tempo pass's rule).
    const lane = staffTechniques(measure, staffId, pass.score).filter(t => t.id !== pass.suppressedTextId)
    for (const stack of techniqueStacks(lane)) {
      const at = fracAdd(measureStart, stack.beat)
      const music = staffInkBand(columnsUnder(placement.system.columns, stack.beat), staffId, firstId)
      const taken = bandOver(pass.occupiedBands, placement.line, staffId, stack.side, at, at, firstId)
      // Each mark's OWN ink — a symbol inside it may rise above any letter (`techniqueMarkInk`).
      const inks = stack.marks.map(m => techniqueMarkInk(m.text))
      const baselines = glyphMarkStackBaselines(
        mergeInkBands(music, taken), stack.side, inks, TECHNIQUE_LINE, TECHNIQUE_STACK_GAP)

      stack.marks.forEach((mark, i) => {
        // Scoped to THIS render's root — ids repeat across a torn-down SVG.
        const el = svg.querySelector(`[id="${mark.id}"]`)
        if (el) {
          const dy = staffSpacesToPixels(baselines[i] - techniqueOriginLine(mark), frame)
          el.setAttribute('transform', `translate(0, ${dy})`)
        }
        pass.occupiedBands.push({
          line: placement.line, staffId, side: stack.side, from: at, to: at, band: markBand(baselines[i], inks[i]),
        })
      })
    }
  }
}
