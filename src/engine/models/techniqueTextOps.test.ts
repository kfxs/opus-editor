/**
 * {@link techniqueTextOps} — technique text (`pizz.`, `arco`) as score operations
 * (docs/plans/technique-text-plan.md T1). A `ScoreModel` is the fixture; the free functions are the subject.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { ScoreModel } from './ScoreModel'
import {
  addTechniqueText, addTechniqueTextToEvent, flipTechniquePlacement, getTechniqueTextById, nudgeTechniqueOffset,
  removeTechniqueText, setTechniqueOffset, setTechniqueText, techniqueOffsetOf, techniqueTextMeasure,
} from './techniqueTextOps'
import { setEngravingOverride } from './overrideOps'
import { fracCreate as frac } from '@/utils/fraction'
import type { EngravingOverride, Score } from '@/types/music'

describe('techniqueTextOps', () => {
  let model: ScoreModel
  let score: Score
  beforeEach(() => {
    model = new ScoreModel()
    model.addMeasure()
    score = model.getScore()
  })

  it('adds a mark at a beat, with a fresh id', () => {
    const t = addTechniqueText(score, 1, { text: 'pizz.', beat: frac(1, 1) })!
    expect(t.id).toBeTruthy()
    expect(getTechniqueTextById(score, t.id)).toBe(t)
    expect(techniqueTextMeasure(score, t.id)!.number).toBe(1)
    expect(score.measures[0].techniques).toEqual([t])
  })

  it('never replaces: marks share an address in the order added, and the list stays sorted by beat', () => {
    const late1 = addTechniqueText(score, 1, { text: 'pizz.', beat: frac(3, 1) })!
    const early = addTechniqueText(score, 1, { text: 'arco', beat: frac(0, 1) })!
    const late2 = addTechniqueText(score, 1, { text: 'con sord.', beat: frac(3, 1) })!
    expect(score.measures[0].techniques!.map(t => t.id)).toEqual([early.id, late1.id, late2.id])
  })

  it('refuses blank words, or a measure that does not exist', () => {
    expect(addTechniqueText(score, 1, { text: '  ', beat: frac(0, 1) })).toBeNull()
    expect(addTechniqueText(score, 9, { text: 'pizz.', beat: frac(0, 1) })).toBeNull()
    expect(score.measures[0].techniques).toBeUndefined()
  })

  it('removes by id, deleting the emptied list and the override keyed by the mark', () => {
    const t = addTechniqueText(score, 1, { text: 'pizz.', beat: frac(0, 1) })!
    setEngravingOverride(score, t.id, { kind: 'test' } as EngravingOverride)
    expect(removeTechniqueText(score, t.id)).toBe(true)
    expect(score.measures[0].techniques).toBeUndefined()
    expect(score.engravingOverrides?.[t.id]).toBeUndefined()
    expect(removeTechniqueText(score, t.id)).toBe(false)
  })

  it('replaces the words — ⛔ never with blank words, and never on a mark that does not exist', () => {
    const t = addTechniqueText(score, 1, { text: 'pizz.', beat: frac(0, 1) })!
    expect(setTechniqueText(score, t.id, 'arco')).toBe(true)
    expect(t.text).toBe('arco')
    expect(setTechniqueText(score, t.id, ' ')).toBe(false)
    expect(t.text).toBe('arco')
    expect(setTechniqueText(score, 'nope', 'arco')).toBe(false)
  })

  it('round-trips through JSON, and an absent list stays absent', () => {
    const a = addTechniqueText(score, 1, { text: 'pizz.', beat: frac(1, 1), placement: 'below', voice: 1 })!
    const loaded = ScoreModel.fromJSON(model.toJSON()).getScore()
    expect(loaded.measures[0].techniques).toEqual([a])
    expect(loaded.measures[1].techniques).toBeUndefined()
  })

  describe('addTechniqueTextToEvent', () => {
    it("files the mark at the event's own address — any head of a chord names the chord", () => {
      const c = model.addNote({ step: 'C', octave: 4, duration: 'q', measure: 2, beat: frac(1, 1) })
      const e = model.addNote({ step: 'E', octave: 4, duration: 'q', measure: 2, beat: frac(1, 1) })
      const a = addTechniqueTextToEvent(score, c.id, 'pizz.')!
      const b = addTechniqueTextToEvent(score, e.id, 'con sord.')!
      expect(techniqueTextMeasure(score, a.id)!.number).toBe(2)
      expect([a.beat, b.beat]).toEqual([frac(1, 1), frac(1, 1)])
      expect(a.voice).toBeUndefined()
      expect(a.staffId).toBeUndefined()
    })

    it('takes a rest by its slot id, and keeps a second voice', () => {
      const n = model.addNote({ step: 'G', octave: 4, duration: 'q', measure: 1, beat: frac(0, 1), voice: 1 })
      const rest = score.measures[0].slots.find(s => s.type === 'rest' && (s.voice ?? 0) === 0)!
      expect(addTechniqueTextToEvent(score, rest.id, 'arco')!.beat).toEqual(rest.beat)
      expect(addTechniqueTextToEvent(score, n.id, 'pizz.')!.voice).toBe(1)
    })

    it('refuses an id that names no event', () => {
      expect(addTechniqueTextToEvent(score, 'nope', 'pizz.')).toBeNull()
    })
  })

  it('flips a mark to the other side and back — back to ABOVE deletes the field, one spelling per side', () => {
    const t = addTechniqueText(score, 1, { text: 'pizz.', beat: frac(0, 1) })!
    expect(flipTechniquePlacement(score, t.id)).toBe(true)
    expect(t.placement).toBe('below')
    expect(flipTechniquePlacement(score, t.id)).toBe(true)
    expect('placement' in t).toBe(false)
    expect(flipTechniquePlacement(score, 'nope')).toBe(false)
  })

  it('the hand offset: nudges accumulate, (0, 0) clears it, and a missing mark is refused', () => {
    const t = addTechniqueText(score, 1, { text: 'pizz.', beat: frac(0, 1) })!
    expect(nudgeTechniqueOffset(score, t.id, 0.5, -0.25)).toBe(true)
    expect(nudgeTechniqueOffset(score, t.id, 0.5, 0)).toBe(true)
    expect(techniqueOffsetOf(score, t.id)).toEqual({ kind: 'techniqueOffset', x: 1, y: -0.25 })
    expect(setTechniqueOffset(score, t.id, 0, 0)).toBe(true)
    expect(techniqueOffsetOf(score, t.id)).toBeUndefined()
    expect(score.engravingOverrides?.[t.id]).toBeUndefined()
    expect(setTechniqueOffset(score, 'nope', 1, 1)).toBe(false)
  })
})

