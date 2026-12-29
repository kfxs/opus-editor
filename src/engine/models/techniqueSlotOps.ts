/**
 * ⭐ **TECHNIQUE TEXT MOVES THROUGH THE MUSIC** — the expression's re-anchoring, for a technique (his call, 2026-12-29:
 * *"like the expression"*; docs/plans/technique-text-plan.md T4b). `dynamicOps`' slot writes, transcribed: the stop
 * one step away, a move onto it (clearing the sideways nudge — *"not that note"* — or keeping it, for the walk's
 * invisible crossing), and the offset's re-base.
 *
 * ⭐ **A technique's LANE is its own staff AND VOICE** — it was added to an EVENT of that voice
 * (`addTechniqueTextToEvent`), so it steps along that voice's events. ⛔ Not the dynamic's every-voice lane: a
 * dynamic governs the staff's voices, a technique is an instruction at one event.
 */
import type { Fraction, Score, Measure, TechniqueText, TechniqueOffsetOverride } from '@/types/music'
import { fracCompare } from '@/utils/fraction'
import { matchesStaff } from './staffContent'
import { clearEngravingOverride, setEngravingOverride } from './overrideOps'
import { techniqueOffsetOf } from './techniqueTextOps'

/** A stop of the lane, named by its address. */
export interface TechniqueSlotTarget {
  measure: number
  beat: Fraction
}

function compare(a: TechniqueSlotTarget, b: TechniqueSlotTarget): number {
  return a.measure !== b.measure ? a.measure - b.measure : fracCompare(a.beat, b.beat)
}

function locate(score: Score, id: string): { mark: TechniqueText; measure: Measure } | null {
  for (const measure of score.measures) {
    const mark = measure.techniques?.find(t => t.id === id)
    if (mark) return { mark, measure }
  }
  return null
}

/** Every event the technique could stand on, in reading order — the slots of its staff and voice. */
function laneStops(score: Score, mark: TechniqueText): TechniqueSlotTarget[] {
  const voice = mark.voice ?? 0
  const stops: TechniqueSlotTarget[] = []
  for (const measure of score.measures) {
    for (const slot of measure.slots) {
      if ((slot.voice ?? 0) !== voice || !matchesStaff(slot.staffId, mark.staffId, score)) continue
      stops.push({ measure: measure.number, beat: slot.beat })
    }
  }
  return stops.sort(compare)
}

/**
 * The stop one step away — previous (−1) or next (+1) — or null at the end of the lane. ⭐ The ONE candidate rule:
 * `Ctrl+Shift+←/→` and the interpolating walk both read it, so they cannot land the mark on different notes.
 */
export function nextTechniqueSlot(score: Score, id: string, direction: 1 | -1): TechniqueSlotTarget | null {
  const found = locate(score, id)
  if (!found) return null
  const here = { measure: found.measure.number, beat: found.mark.beat }
  const stops = laneStops(score, found.mark)
  const dest = direction === -1
    ? [...stops].reverse().find(s => compare(s, here) < 0)
    : stops.find(s => compare(s, here) > 0)
  return dest ?? null
}

/** The address a technique stands at, or null. */
export function techniqueAddress(score: Score, id: string): TechniqueSlotTarget | null {
  const found = locate(score, id)
  return found ? { measure: found.measure.number, beat: found.mark.beat } : null
}

/**
 * Put the technique on `target`, re-filing it under that bar (the SAME object — the selection holds its id), and
 * either CLEAR its sideways nudge (a whole-stop move: *"not that note"*) or KEEP it (the walk's crossing, which
 * re-bases the offset itself so the step is invisible). The lift stays either way, the dynamic's rule.
 * Declines (false) for an unknown id, a stop not of its lane, or its own address.
 */
function place(score: Score, id: string, target: TechniqueSlotTarget, clearOffset: boolean): boolean {
  const found = locate(score, id)
  if (!found) return false
  const { mark, measure } = found
  if (compare(target, { measure: measure.number, beat: mark.beat }) === 0) return false
  if (!laneStops(score, mark).some(s => compare(s, target) === 0)) return false
  if (target.measure !== measure.number) {
    const dest = score.measures.find(m => m.number === target.measure)
    if (!dest) return false
    measure.techniques!.splice(measure.techniques!.indexOf(mark), 1)
    if (measure.techniques!.length === 0) delete measure.techniques
    if (!dest.techniques) dest.techniques = []
    dest.techniques.push(mark)
  }
  mark.beat = target.beat
  locate(score, id)?.measure.techniques?.sort((a, b) => fracCompare(a.beat, b.beat))
  if (clearOffset) clearHorizontalOffset(score, id)
  return true
}

export function setTechniqueAtSlot(score: Score, id: string, target: TechniqueSlotTarget): boolean {
  return place(score, id, target, true)
}

export function setTechniqueAtSlotKeepingOffset(score: Score, id: string, target: TechniqueSlotTarget): boolean {
  return place(score, id, target, false)
}

/** `Ctrl+Shift+←/→`: the previous / next event of its lane, the sideways nudge cleared. False at the lane's end. */
export function moveTechniqueBySlot(score: Score, id: string, direction: 1 | -1): boolean {
  const dest = nextTechniqueSlot(score, id, direction)
  return dest ? setTechniqueAtSlot(score, id, dest) : false
}

/**
 * ⭐ The crossing's second half — add (`dx`, `dy`) to the offset as BOOKKEEPING (the drawn ink does not move, so no
 * page limit judges it: `markWalk`'s re-base note). @returns false for an unknown technique.
 */
export function rebaseTechniqueOffset(score: Score, id: string, dx: number, dy = 0): boolean {
  if (!locate(score, id)) return false
  const now = techniqueOffsetOf(score, id)
  const x = (now?.x ?? 0) + dx
  const y = (now?.y ?? 0) + dy
  if (x === 0 && y === 0) clearEngravingOverride(score, id, 'techniqueOffset')
  else {
    const next: TechniqueOffsetOverride = { kind: 'techniqueOffset', x, y }
    setEngravingOverride(score, id, next)
  }
  return true
}

/** A move onto another note drops the SIDEWAYS nudge (tuned against the old note) and keeps the lift. */
function clearHorizontalOffset(score: Score, id: string): void {
  const prev = techniqueOffsetOf(score, id)
  if (!prev) return
  if (prev.y === 0) { clearEngravingOverride(score, id, 'techniqueOffset'); return }
  const next: TechniqueOffsetOverride = { kind: 'techniqueOffset', x: 0, y: prev.y }
  setEngravingOverride(score, id, next)
}
