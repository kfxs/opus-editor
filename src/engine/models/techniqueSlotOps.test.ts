/** Subject: `./techniqueSlotOps` — technique text moving through the music (T4b, his call: like the expression). */
import { describe, it, expect, beforeEach } from 'vitest'
import { ScoreModel } from './ScoreModel'
import { addTechniqueTextToEvent, nudgeTechniqueOffset, techniqueOffsetOf, techniqueTextMeasure } from './techniqueTextOps'
import {
  moveTechniqueBySlot, nextTechniqueSlot, rebaseTechniqueOffset, setTechniqueAtSlotKeepingOffset, techniqueAddress,
} from './techniqueSlotOps'
import { fracCreate as frac } from '@/utils/fraction'
import type { Score } from '@/types/music'

describe('techniqueSlotOps', () => {
  let model: ScoreModel
  let score: Score
  beforeEach(() => {
    model = new ScoreModel()
    model.addMeasure()
    score = model.getScore()
  })
  const q = (measure: number, beat: number, voice?: 0 | 1) =>
    model.addNote({ step: 'C', octave: 5, duration: 'q', measure, beat: frac(beat, 1), ...(voice ? { voice } : {}) })

  it('steps along its OWN voice\'s events — a second voice\'s onsets are not stops', () => {
    // Voice 1: a half note at 0, a quarter at 2. Voice 2: an eighth at ½ — an onset voice 1 does not have.
    const a = model.addNote({ step: 'C', octave: 5, duration: 'h', measure: 1, beat: frac(0, 1) })
    model.addNote({ step: 'E', octave: 4, duration: '8', measure: 1, beat: frac(1, 2), voice: 1 })
    q(1, 2)
    const t = addTechniqueTextToEvent(score, a.id, 'pizz.')!
    const next = nextTechniqueSlot(score, t.id, 1)!
    expect([next.measure, next.beat]).toEqual([1, frac(2, 1)]) // ⛔ not ½ — that onset is voice 2's
    expect(nextTechniqueSlot(score, t.id, -1)).toBeNull() // nothing before the first event
  })

  it('⭐ a whole-stop move CLEARS the sideways nudge and keeps the lift; it re-files across a barline', () => {
    const a = q(1, 3)
    q(2, 0)
    const t = addTechniqueTextToEvent(score, a.id, 'pizz.')!
    nudgeTechniqueOffset(score, t.id, 1.5, -0.5)
    expect(moveTechniqueBySlot(score, t.id, 1)).toBe(true)
    expect(techniqueTextMeasure(score, t.id)!.number).toBe(2)
    expect(techniqueAddress(score, t.id)!.beat).toEqual(frac(0, 1))
    expect(techniqueOffsetOf(score, t.id)).toEqual({ kind: 'techniqueOffset', x: 0, y: -0.5 })
    expect(score.measures[0].techniques).toBeUndefined() // an emptied list is deleted
  })

  it('the walk\'s crossing KEEPS the offset (it re-bases it itself), and the re-base is plain bookkeeping', () => {
    const a = q(1, 0)
    q(1, 1)
    const t = addTechniqueTextToEvent(score, a.id, 'pizz.')!
    nudgeTechniqueOffset(score, t.id, 3, 0)
    expect(setTechniqueAtSlotKeepingOffset(score, t.id, { measure: 1, beat: frac(1, 1) })).toBe(true)
    expect(techniqueOffsetOf(score, t.id)?.x).toBe(3)
    expect(rebaseTechniqueOffset(score, t.id, -3)).toBe(true)
    expect(techniqueOffsetOf(score, t.id)).toBeUndefined() // (0, 0) — absent, the one spelling
  })

  it('⛔ refuses its own address and an address that is not an event of its lane', () => {
    const a = q(1, 0)
    const t = addTechniqueTextToEvent(score, a.id, 'pizz.')!
    expect(setTechniqueAtSlotKeepingOffset(score, t.id, { measure: 1, beat: frac(0, 1) })).toBe(false)
    expect(setTechniqueAtSlotKeepingOffset(score, t.id, { measure: 1, beat: frac(1, 2) })).toBe(false)
  })
})
