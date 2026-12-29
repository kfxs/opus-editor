/** Subject: `./techniqueClip` — a technique travels because its EVENT was copied (docs/plans/technique-text-plan.md T4c). */
import { describe, it, expect } from 'vitest'
import { techniquesOnCopiedEvents, techniquesOnEvents } from './techniqueClip'
import { ScoreModel } from '@/engine/models/ScoreModel'
import { addTechniqueTextToEvent, nudgeTechniqueOffset } from '@/engine/models/techniqueTextOps'
import { fracCreate as frac } from '@/utils/fraction'

describe('techniquesOnCopiedEvents', () => {
  it('takes the techniques of the copied events only, re-based to the copy, with their offset', () => {
    const model = new ScoreModel()
    model.addMeasure()
    const score = model.getScore()
    const a = model.addNote({ step: 'C', octave: 4, duration: 'q', measure: 2, beat: frac(0, 1) })
    const b = model.addNote({ step: 'D', octave: 4, duration: 'q', measure: 2, beat: frac(1, 1) })
    const onA = addTechniqueTextToEvent(score, a.id, 'pizz.')!
    addTechniqueTextToEvent(score, b.id, 'arco') // b is not copied
    nudgeTechniqueOffset(score, onA.id, 0, -1)

    expect(techniquesOnEvents(score, new Set([a.id])).map(x => x.mark.text)).toEqual(['pizz.'])
    const clip = techniquesOnCopiedEvents(score, new Set([a.id]), 0, frac(4, 1)) // bar 2 starts at 4
    expect(clip.map(t => [t.text, t.offset, t.staff, t.voice])).toEqual([['pizz.', frac(0, 1), 0, 0]])
    expect(clip[0].engraving).toEqual([{ kind: 'techniqueOffset', x: 0, y: -1 }])
  })
})
