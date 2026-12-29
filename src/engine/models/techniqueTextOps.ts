/**
 * TECHNIQUE TEXT — `pizz.`, `arco`, `con sord.` — as SCORE operations: add, remove, look up.
 * Free functions on a `Score`, in the `glyphMarkOps` idiom (docs/plans/technique-text-plan.md T1;
 * DESIGN-PRINCIPLES principle 5 — none of this lives on `MusicEngine`, and ⛔ no forwarder on
 * `ScoreModel`: a caller imports this module).
 *
 * A technique is words anchored at a `(measure, beat, staff, voice)` address ({@link TechniqueText}).
 * Its one rule of its own is the symbol's: **any number may share an address**, so an add never
 * replaces, and their stored order at one beat — the order they were added — is the stack the renderer
 * draws outward from the staff.
 *
 * ⚠️ Re-anchoring across a re-bar is NOT here — that is `rebarOps` (`captureBeatAnchors`), as for every
 * beat-anchored mark.
 */
import type { Score, Measure, TechniqueText, TechniqueOffsetOverride } from '@/types/music'
import { v4 as uuidv4 } from 'uuid'
import { fracCompare } from '@/utils/fraction'
import { clearEngravingOverride, setEngravingOverride } from './overrideOps'
import { engravingOverrideOf } from './engravingOverrides'

/**
 * Add a technique at (`measureNumber`, `mark.beat`). `beat` must already be on a slot boundary. A fresh
 * id is generated. ⭐ Never an upsert: a mark already at this address stays, and the new one goes after
 * it (the stable beat sort keeps the added order).
 *
 * Rejected (null) when the measure does not exist, or when the text is blank — a mark with no words
 * draws nothing and could never be seen to be selected or deleted.
 */
export function addTechniqueText(
  score: Score, measureNumber: number, mark: Omit<TechniqueText, 'id'>,
): TechniqueText | null {
  const measure = score.measures.find(m => m.number === measureNumber)
  if (!measure) return null
  if (mark.text.trim() === '') return null

  const created: TechniqueText = { ...mark, id: uuidv4() }
  if (!measure.techniques) measure.techniques = []
  measure.techniques.push(created)
  measure.techniques.sort((a, b) => fracCompare(a.beat, b.beat))
  return created
}

/**
 * ⭐ **Add a technique to the EVENT a selected note or rest belongs to** — what Alt+T will do (T2).
 * `noteId` is a chord's pitch id (any head of it) or a rest's slot id; the mark takes that slot's
 * measure, beat, staff and voice.
 *
 * Null when the id names no chord pitch or rest of a measure — ⛔ a grace note or a fanned member is
 * not an event on the staff's beat grid (the symbol's rule, `addGlyphMarkToEvent`).
 */
export function addTechniqueTextToEvent(score: Score, noteId: string, text: string): TechniqueText | null {
  for (const measure of score.measures) {
    const slot = measure.slots.find(s =>
      s.type === 'rest' ? s.id === noteId : s.notes.some(n => n.id === noteId))
    if (!slot) continue
    return addTechniqueText(score, measure.number, {
      text,
      beat: slot.beat,
      // Absent = voice 0 / the first staff — the write convention every slot already follows.
      ...(slot.voice ? { voice: slot.voice } : {}),
      ...(slot.staffId !== undefined ? { staffId: slot.staffId } : {}),
    })
  }
  return null
}

/**
 * Remove a technique by id, deleting the array when it empties (one spelling of "none"), and any
 * engraving override keyed by it — an override must not outlive its anchor.
 * @returns true if a mark was removed.
 */
export function removeTechniqueText(score: Score, id: string): boolean {
  for (const measure of score.measures) {
    if (!measure.techniques) continue
    const idx = measure.techniques.findIndex(t => t.id === id)
    if (idx === -1) continue
    measure.techniques.splice(idx, 1)
    if (measure.techniques.length === 0) delete measure.techniques
    clearEngravingOverride(score, id)
    return true
  }
  return false
}

/**
 * Replace a technique's words. Refused (false) for blank words — removing is {@link removeTechniqueText}'s,
 * so a mark can never be left drawing nothing — or when there is no such mark.
 */
export function setTechniqueText(score: Score, id: string, text: string): boolean {
  if (text.trim() === '') return false
  const mark = getTechniqueTextById(score, id)
  if (!mark) return false
  mark.text = text
  return true
}

/** Find a technique anywhere in the score by id (live reference), or null. */
export function getTechniqueTextById(score: Score, id: string): TechniqueText | null {
  for (const measure of score.measures) {
    const found = measure.techniques?.find(t => t.id === id)
    if (found) return found
  }
  return null
}

/** The measure a technique is stored in (live reference), or null if no such mark exists. */
export function techniqueTextMeasure(score: Score, id: string): Measure | null {
  for (const measure of score.measures) {
    if (measure.techniques?.some(t => t.id === id)) return measure
  }
  return null
}

/**
 * Flip a technique to the other side of the staff — above ↔ below (the `x` key, T4b). Absent means ABOVE, so
 * flipping back DELETES the field rather than writing `'above'`: one spelling per side. @returns false when there
 * is no such mark.
 */
export function flipTechniquePlacement(score: Score, id: string): boolean {
  const mark = getTechniqueTextById(score, id)
  if (!mark) return false
  if (mark.placement === 'below') delete mark.placement
  else mark.placement = 'below'
  return true
}

/** A technique's hand offset in staff spaces (`x` +right, `y` +down), or undefined when it has none. */
export function techniqueOffsetOf(score: Score, id: string): TechniqueOffsetOverride | undefined {
  return engravingOverrideOf(score, id, 'techniqueOffset') as TechniqueOffsetOverride | undefined
}

/**
 * Set a technique's hand offset to exactly (`x`, `y`) staff spaces; (0, 0) CLEARS it — absent is the only spelling
 * of "where the ladder put it". @returns false when there is no such technique.
 */
export function setTechniqueOffset(score: Score, id: string, x: number, y: number): boolean {
  if (!getTechniqueTextById(score, id)) return false
  if (x === 0 && y === 0) clearEngravingOverride(score, id, 'techniqueOffset')
  else {
    const next: TechniqueOffsetOverride = { kind: 'techniqueOffset', x, y }
    setEngravingOverride(score, id, next)
  }
  return true
}

/** Add (`dx`, `dy`) staff spaces to a technique's hand offset — the arrows' and a drag's write. */
export function nudgeTechniqueOffset(score: Score, id: string, dx: number, dy: number): boolean {
  const now = techniqueOffsetOf(score, id)
  return setTechniqueOffset(score, id, (now?.x ?? 0) + dx, (now?.y ?? 0) + dy)
}
