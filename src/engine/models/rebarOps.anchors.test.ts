/**
 * {@link rebarOps} — **beat-anchored annotations survive a re-bar** (clefs, dynamics, tempo marks).
 *
 * `clearMeasureForRebar` throws a measure's slots away and relays them under the new meter, so
 * anything hanging off a BEAT rather than off a slot id would silently vanish with it. The seam that
 * saves them is `captureBeatAnchors` / `restoreBeatAnchors`, and this chapter is its contract: an
 * annotation whose beat still fits stays put, one whose beat overflows moves to the next bar, and a
 * collision resolves last-wins.
 *
 * A `ScoreModel` is the FIXTURE — `setTimeSignature` / `pasteEvents` are how the rebar is reached;
 * what is under test is the free functions in `./rebarOps` (test-layout plan decision 4). Extracted
 * from `ScoreModel.test.ts` on 2026-07-28 by the modularity plan's Phase 0 — *a spec moves with its
 * module*.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { levelToGlyphString, dynamicLevelOf } from '@/utils/dynamics'
import { tempoOffsetOverrideOf } from './engravingOverrides'
import { ScoreModel } from './ScoreModel'
import type { TempoMark, Fraction, EngravingOverride } from '@/types/music'
import { addGlyphMark } from './glyphMarkOps'
import { addTechniqueText } from './techniqueTextOps'
import { setEngravingOverride } from './overrideOps'
import { fracCreate as frac, fracToNumber } from '@/utils/fraction'
import { buildTempoMap } from '@/utils/tempoMap'

describe('rebar preserves beat-anchored annotations (clefs + dynamics)', () => {
  let model: ScoreModel
  beforeEach(() => {
    model = new ScoreModel() // measure 1, 4/4 by default
    model.addMeasure()
    model.addMeasure()
  })

  it('keeps a dynamic in place when its beat still fits the new bar', () => {
    // The reported scenario: f at measure 2 beat 2, then change measure 2 → 3/4.
    model.addDynamic(2, { beat: frac(2, 1), text: levelToGlyphString('f') })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    const dyns = model.getDynamics(2)
    expect(dyns).toHaveLength(1)
    expect(dynamicLevelOf(dyns[0])).toBe('f')
    expect(fracToNumber(dyns[0].beat)).toBe(2) // 3/4 bar still holds beat 2
  })

  it('moves a dynamic to the next bar when its beat overflows the new bar', () => {
    // beat 3 of a 4/4 measure → absolute offset 3 → second 3/4 bar, beat 0.
    model.addDynamic(1, { beat: frac(3, 1), text: levelToGlyphString('p') })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(model.getDynamics(1)).toHaveLength(0)
    const moved = model.getDynamics(2)
    expect(moved).toHaveLength(1)
    expect(dynamicLevelOf(moved[0])).toBe('p')
    expect(fracToNumber(moved[0].beat)).toBe(0)
  })

  it('re-anchors a mid-measure clef change across a rebar', () => {
    model.setClefAt(2, frac(2, 1), 'bass')
    expect(model.getMeasure(2)!.clefs).toHaveLength(1)
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    const clefs = model.getMeasure(2)!.clefs!
    expect(clefs).toHaveLength(1)
    expect(clefs[0].clef).toBe('bass')
    expect(fracToNumber(clefs[0].beat)).toBe(2)
  })

  it('moves a clef change to the next bar when its beat overflows', () => {
    model.setClefAt(1, frac(3, 1), 'bass')
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(model.getMeasure(1)!.clefs).toBeUndefined()
    const clefs = model.getMeasure(2)!.clefs!
    expect(clefs).toHaveLength(1)
    expect(clefs[0].clef).toBe('bass')
    expect(fracToNumber(clefs[0].beat)).toBe(0)
  })
})

/**
 * A tempo mark is beat-anchored, so a meter change would SILENTLY DELETE it
 * (clearMeasureForRebar drops `measure.tempos`) unless it rides the same
 * captureBeatAnchors/restoreBeatAnchors seam that carries clefs + dynamics.
 * Marks are written straight onto the measure here — the ScoreModel ops land in P3.
 * See docs/plans/tempo-marks-plan.md §4.
 */
describe('rebar preserves beat-anchored annotations (tempo marks)', () => {
  let model: ScoreModel
  beforeEach(() => {
    model = new ScoreModel() // measure 1, 4/4 by default
    model.addMeasure()
    model.addMeasure()
  })

  /** Place a mark directly (P3 adds addTempoMark). */
  const place = (measure: number, beat: Fraction, mark: Partial<TempoMark> = {}): void => {
    const m = model.getMeasure(measure)!
    m.tempos = [...(m.tempos ?? []), { id: `tm-${measure}-${fracToNumber(beat)}`, beat, bpm: 90, ...mark }]
  }

  it('keeps a tempo mark in place when its beat still fits the new bar', () => {
    place(2, frac(2, 1), { text: 'Allegro', bpm: 144 })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    const tempos = model.getMeasure(2)!.tempos!
    expect(tempos).toHaveLength(1)
    expect(tempos[0].text).toBe('Allegro')
    expect(tempos[0].bpm).toBe(144)
    expect(fracToNumber(tempos[0].beat)).toBe(2) // a 3/4 bar still holds beat 2
  })

  it('moves a tempo mark to the next bar when its beat overflows the new bar', () => {
    place(1, frac(3, 1), { bpm: 60 })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(model.getMeasure(1)!.tempos).toBeUndefined()
    const moved = model.getMeasure(2)!.tempos!
    expect(moved).toHaveLength(1)
    expect(moved[0].bpm).toBe(60)
    expect(fracToNumber(moved[0].beat)).toBe(0) // absolute offset 3 → 2nd 3/4 bar, beat 0
  })

  it('⭐⭐ carries its hand-nudged OFFSET through a rebar — and leaves no dead key behind', () => {
    // Client #13's seam. `restoreBeatAnchors` mints a FRESH id for every tempo mark it re-anchors,
    // so an id-keyed override orphans on any rebar unless capture clears the old key and restore
    // re-stamps it under the new one — the dynamic's lesson (2026-07-19) taken forward.
    place(2, frac(1, 1), { text: 'Allegro' })
    const before = model.getMeasure(2)!.tempos![0].id
    model.nudgeTempoOffset(before, 1.5, -2)
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })

    const after = model.getMeasure(2)!.tempos![0]
    expect(after.id, 'the id IS regenerated — that is what makes this necessary').not.toBe(before)
    expect(tempoOffsetOverrideOf(model.getScore(), after.id)).toMatchObject({ x: 1.5, y: -2 })
    expect(tempoOffsetOverrideOf(model.getScore(), before), 'the old key is gone').toBeUndefined()
  })

  it('carries the whole mark through a rebar (text, unit, dots, scopeId)', () => {
    place(2, frac(1, 1), {
      text: 'Adagio (𝅗𝅥. = 40)', unit: 'h', dots: 1, bpm: 40, scopeId: 'orch-1',
    })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    const t = model.getMeasure(2)!.tempos![0]
    expect(t).toMatchObject({
      text: 'Adagio (𝅗𝅥. = 40)', unit: 'h', dots: 1, bpm: 40, scopeId: 'orch-1',
    })
  })

  it('keeps the tempo SOUNDING at the same absolute position after a meter change', () => {
    // The point of the seam: the map must be unchanged where it matters. ♩=60 at m2 b2
    // of 4/4 is absolute beat 6; after m2 → 3/4 it is m2 b2 again = absolute beat 6.
    place(2, frac(2, 1), { bpm: 60 })
    const before = buildTempoMap(model.getScore())
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    const after = buildTempoMap(model.getScore())
    expect(after).toEqual(before)
    expect(after[1]).toMatchObject({ startBeats: 6, qpm: 60 })
  })

  it('dedupes two marks landing on one beat — last wins (the clef rule)', () => {
    // Beats 3 and 4 of 4/4 bar 1 (absolute 3 and 4) both collapse onto... different bars
    // in 3/4; instead force the collision directly: two marks on the same beat.
    place(1, frac(1, 1), { bpm: 60 })
    place(1, frac(1, 1), { bpm: 90 })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const tempos = model.getMeasure(1)!.tempos!
    expect(tempos).toHaveLength(1) // NOT stacked (that is the dynamics rule)
    expect(tempos[0].bpm).toBe(90)
  })

  it('a tempo mark survives a rebar triggered elsewhere in the region', () => {
    place(3, frac(0, 1), { text: 'Presto', bpm: 185 })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 }) // rebars forward
    const found = model.getScore().measures.flatMap(m => m.tempos ?? [])
    expect(found).toHaveLength(1)
    expect(found[0].text).toBe('Presto')
  })

  // A DECISION, not an accident (docs/plans/tempo-marks-plan.md §4): the clipboard carries
  // staff-relative musical material, and a tempo mark is a system object governing the
  // clock. So pasting notes over a bar must leave that bar's tempo mark standing — unlike
  // a dynamic in the paste window, which the clip overwrites.
  it('does NOT let a paste overwrite the destination’s tempo mark (system object)', () => {
    place(1, frac(0, 1), { text: 'Largo', bpm: 50 })
    model.addDynamic(1, { beat: frac(0, 1), text: levelToGlyphString('f') })

    model.pasteEvents(
      { lanes: [{ staff: 0, voice: 0, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }], spanBeats: frac(4, 1) },
      { measure: 1, beat: frac(0, 1), voice: 0 },
    )

    const tempos = model.getMeasure(1)!.tempos!
    expect(tempos).toHaveLength(1)
    expect(tempos[0].text).toBe('Largo')
    expect(fracToNumber(tempos[0].beat)).toBe(0)
    // The dynamic in the paste window IS overwritten (the clip carried none) — the
    // contrast is the point: dynamics are staff content, tempo is not.
    expect(model.getDynamics(1)).toHaveLength(0)
  })
})

/**
 * HAIRPINS on the same seam — and the reason this chapter exists at all is that the failure it
 * guards is not a deletion. `clearMeasureForRebar` wipes a measure by NAMING its arrays, so an
 * array it does not name survives the wipe holding its old beat while the bar's music is re-tiled
 * around it: a wedge left pointing at music that moved, with nothing thrown and "it's still there"
 * passing any test that only counts them. Hence the assertions below check WHERE each hairpin
 * landed, never just how many there are.
 */
describe('rebar preserves beat-anchored annotations (hairpins)', () => {
  let model: ScoreModel
  beforeEach(() => {
    model = new ScoreModel() // measure 1, 4/4 by default
    model.addMeasure()
    model.addMeasure()
  })

  const only = (measureNumber: number) => model.getMeasure(measureNumber)!.hairpins ?? []

  it('keeps a hairpin in place when its start still fits the new bar', () => {
    model.addHairpin(2, { type: 'cresc', beat: frac(2, 1), length: frac(1, 1) })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    expect(only(2)).toHaveLength(1)
    expect(only(2)[0].type).toBe('cresc')
    expect(fracToNumber(only(2)[0].beat)).toBe(2) // a 3/4 bar still holds beat 2
  })

  it('moves a hairpin to the next bar when its start overflows the new bar', () => {
    model.addHairpin(1, { type: 'dim', beat: frac(3, 1), length: frac(2, 1) })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(only(1)).toHaveLength(0)
    expect(only(2)).toHaveLength(1)
    expect(only(2)[0].type).toBe('dim')
    expect(fracToNumber(only(2)[0].beat)).toBe(0)
  })

  it('carries LENGTH through untouched — the region holds the same music', () => {
    // An amount of music is invariant under a re-bar; only the START needs re-anchoring.
    model.addHairpin(1, { type: 'cresc', beat: frac(0, 1), length: frac(7, 2) })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const all = model.getScore().measures.flatMap(m => m.hairpins ?? [])
    expect(all).toHaveLength(1)
    expect(fracToNumber(all[0].length)).toBe(3.5)
  })

  it('re-mints the id, exactly as a dynamic’s (nothing may rely on it surviving)', () => {
    const before = model.addHairpin(1, { type: 'cresc', beat: frac(0, 1), length: frac(1, 1) })!
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const after = model.getScore().measures.flatMap(m => m.hairpins ?? [])
    expect(after).toHaveLength(1)
    expect(after[0].id).not.toBe(before.id)
  })

  it('lets two hairpins stack on one beat (the dynamics rule, not the clef rule)', () => {
    model.addHairpin(1, { type: 'cresc', beat: frac(1, 1), length: frac(1, 1), voice: 0 })
    model.addHairpin(1, { type: 'dim', beat: frac(1, 1), length: frac(2, 1), voice: 1 })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(only(1)).toHaveLength(2)
  })

  it('a paste OVERWRITES a hairpin starting inside its window, and spares one outside it', () => {
    model.addHairpin(1, { type: 'cresc', beat: frac(0, 1), length: frac(1, 1) }) // inside
    model.addHairpin(2, { type: 'dim', beat: frac(0, 1), length: frac(1, 1) })   // outside

    model.pasteEvents(
      { lanes: [{ staff: 0, voice: 0, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }], spanBeats: frac(4, 1) },
      { measure: 1, beat: frac(0, 1), voice: 0 },
    )

    expect(only(1)).toHaveLength(0) // replaced by the clip's (which carried none)
    expect(only(2)).toHaveLength(1) // untouched — same rule the dynamics follow
    expect(only(2)[0].type).toBe('dim')
  })

  it('a clip carries its hairpins, re-based to the paste position', () => {
    model.pasteEvents(
      {
        lanes: [{ staff: 0, voice: 0, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }],
        spanBeats: frac(4, 1),
        hairpins: [{ staff: 0, voice: 0, offset: frac(1, 1), length: frac(2, 1), type: 'cresc' }],
      },
      { measure: 2, beat: frac(0, 1), voice: 0 },
    )

    expect(only(2)).toHaveLength(1)
    expect(only(2)[0].type).toBe('cresc')
    expect(fracToNumber(only(2)[0].beat)).toBe(1)    // clip offset 1 + paste start 0
    expect(fracToNumber(only(2)[0].length)).toBe(2)  // an amount of music — copied through
  })
})

/**
 * OCTAVE LINES on the same seam, and the chapter exists for the hairpin chapter's reason plus one
 * of its own. `clearMeasureForRebar` wipes a measure by NAMING its arrays, so an unnamed one
 * survives the wipe holding its old beat while the music is re-tiled around it. For a wedge that is
 * a shape pointing at the wrong notes; for an ottava it is **the wrong PITCHES** — the passage it
 * used to govern sounds an octave away and nothing throws.
 *
 * ⭐ And one rule differs from the hairpin's, deliberately: an ottava DEDUPES per (beat, staff) on
 * the way back in — the clef's rule (docs/plans/ottava-plan.md §7.8).
 */
describe('rebar preserves beat-anchored annotations (ottavas)', () => {
  let model: ScoreModel
  beforeEach(() => {
    model = new ScoreModel() // measure 1, 4/4 by default
    model.addMeasure()
    model.addMeasure()
  })

  const only = (measureNumber: number) => model.getMeasure(measureNumber)!.ottavas ?? []

  it('keeps an octave line in place when its start still fits the new bar', () => {
    model.addOttava(2, { beat: frac(2, 1), length: frac(1, 1), shift: 1 })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    expect(only(2)).toHaveLength(1)
    expect(only(2)[0].shift).toBe(1)
    expect(fracToNumber(only(2)[0].beat)).toBe(2) // a 3/4 bar still holds beat 2
  })

  it('moves an octave line to the next bar when its start overflows the new bar', () => {
    model.addOttava(1, { beat: frac(3, 1), length: frac(2, 1), shift: -1 })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(only(1)).toHaveLength(0)
    expect(only(2)).toHaveLength(1)
    expect(only(2)[0].shift).toBe(-1)
    expect(fracToNumber(only(2)[0].beat)).toBe(0)
  })

  it('carries LENGTH and SHIFT through untouched — the region holds the same music', () => {
    model.addOttava(1, { beat: frac(0, 1), length: frac(7, 2), shift: 2 })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const all = model.getScore().measures.flatMap(m => m.ottavas ?? [])
    expect(all).toHaveLength(1)
    expect(fracToNumber(all[0].length)).toBe(3.5)
    expect(all[0].shift).toBe(2)
  })

  it('re-mints the id, exactly as a hairpin’s (nothing may rely on it surviving)', () => {
    const before = model.addOttava(1, { beat: frac(0, 1), length: frac(1, 1), shift: 1 })!
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const after = model.getScore().measures.flatMap(m => m.ottavas ?? [])
    expect(after).toHaveLength(1)
    expect(after[0].id).not.toBe(before.id)
  })

  it('DEDUPES two lines that land on one (beat, staff) — the clef rule, not the hairpin one', () => {
    // ⚠️ The fixture is hand-built on purpose: `addOttava` upserts, so the model itself cannot
    // produce this state. Hand-written JSON can, and the restore branch is the only thing standing
    // between it and a bar whose two octave signs contradict each other.
    model.getMeasure(1)!.ottavas = [
      { id: 'o-first', beat: frac(1, 1), length: frac(1, 1), shift: 1 },
      { id: 'o-last', beat: frac(1, 1), length: frac(2, 1), shift: -1 },
    ]
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const all = model.getScore().measures.flatMap(m => m.ottavas ?? [])
    expect(all).toHaveLength(1)
    expect(all[0].shift).toBe(-1) // last wins
    expect(fracToNumber(all[0].length)).toBe(2)
  })

  it('keeps two lines that land on one beat of DIFFERENT staves', () => {
    const lower = model.addStaffBelow(0)
    model.addOttava(1, { beat: frac(1, 1), length: frac(1, 1), shift: 1 })
    model.addOttava(1, { beat: frac(1, 1), length: frac(1, 1), shift: -1, staffId: lower })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(only(1)).toHaveLength(2)
  })

  it('a paste OVERWRITES a line starting inside its window, and spares one outside it', () => {
    model.addOttava(1, { beat: frac(0, 1), length: frac(1, 1), shift: 1 })  // inside
    model.addOttava(2, { beat: frac(0, 1), length: frac(1, 1), shift: -1 }) // outside

    model.pasteEvents(
      { lanes: [{ staff: 0, voice: 0, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }], spanBeats: frac(4, 1) },
      { measure: 1, beat: frac(0, 1), voice: 0 },
    )

    expect(only(1)).toHaveLength(0) // replaced by the clip's (which carried none)
    expect(only(2)).toHaveLength(1) // untouched
    expect(only(2)[0].shift).toBe(-1)
  })

  it('⭐ that overwrite ignores VOICE — a paste into voice 1 still clears the staff’s line', () => {
    // An ottava governs the STAFF, so the hairpin's "…and on a destination (staff, VOICE) lane"
    // test cannot be reused: a voiceless anchor reads as voice 0, and a paste into voice 1 would
    // leave a stale 8va governing the notes it had just overwritten.
    model.addOttava(1, { beat: frac(0, 1), length: frac(1, 1), shift: 1 })

    model.pasteEvents(
      { lanes: [{ staff: 0, voice: 1, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }], spanBeats: frac(4, 1) },
      { measure: 1, beat: frac(0, 1), voice: 1 },
    )

    expect(only(1)).toHaveLength(0)
  })

  it('a clip carries its octave lines, re-based to the paste position', () => {
    model.pasteEvents(
      {
        lanes: [{ staff: 0, voice: 0, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }],
        spanBeats: frac(4, 1),
        ottavas: [{ staff: 0, offset: frac(1, 1), length: frac(2, 1), shift: 1 }],
      },
      { measure: 2, beat: frac(0, 1), voice: 0 },
    )

    expect(only(2)).toHaveLength(1)
    expect(only(2)[0].shift).toBe(1)
    expect(fracToNumber(only(2)[0].beat)).toBe(1)   // clip offset 1 + paste start 0
    expect(fracToNumber(only(2)[0].length)).toBe(2) // an amount of music — copied through
  })
})

/**
 * ⭐⭐ SUSTAIN PEDALS — the ottava's chapter, and the cost of missing this seam is heard as well as
 * seen. `clearMeasureForRebar` deletes `measure.pedals`, so a pedal not captured here is GONE; and
 * a pedal that survived the wipe uncaptured would be worse — a press holding its old beat while the
 * music is re-tiled around it, sustaining notes that are no longer there (docs/plans/pedal-plan.md §8).
 *
 * The restore takes the CLEF's rule, as the ottava's does: at most one per (beat, staff), last wins.
 * ⛔ Not the hairpin's stack-freely rule — one damper, one foot.
 */
describe('rebar preserves beat-anchored annotations (pedals)', () => {
  let model: ScoreModel
  beforeEach(() => {
    model = new ScoreModel() // measure 1, 4/4 by default
    model.addMeasure()
    model.addMeasure()
  })

  const only = (measureNumber: number) => model.getMeasure(measureNumber)!.pedals ?? []

  it('keeps a pedal in place when its start still fits the new bar', () => {
    model.addPedal(2, { beat: frac(2, 1), length: frac(1, 1) })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    expect(only(2)).toHaveLength(1)
    expect(fracToNumber(only(2)[0].beat)).toBe(2) // a 3/4 bar still holds beat 2
  })

  it('moves a pedal to the next bar when its start overflows the new bar', () => {
    model.addPedal(1, { beat: frac(3, 1), length: frac(2, 1) })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(only(1)).toHaveLength(0)
    expect(only(2)).toHaveLength(1)
  })

  it('carries `length` through untouched — the region holds the same music either side of a rebar', () => {
    model.addPedal(1, { beat: frac(0, 1), length: frac(7, 2) })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const all = model.getScore().measures.flatMap(m => m.pedals ?? [])
    expect(all).toHaveLength(1)
    expect(fracToNumber(all[0].length)).toBe(3.5)
  })

  it('⚠️ regenerates the id, exactly as a hairpin\'s and an ottava\'s are', () => {
    const before = model.addPedal(1, { beat: frac(0, 1), length: frac(1, 1) })!
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const after = model.getScore().measures.flatMap(m => m.pedals ?? [])
    expect(after).toHaveLength(1)
    expect(after[0].id).not.toBe(before.id)
  })

  it('⭐ DEDUPES two pedals landing on one beat of one staff — the clef rule, not the hairpin\'s', () => {
    // ⚠️ Hand-built on purpose: `addPedal` upserts, so the model itself cannot produce this state.
    // Hand-written JSON can, and the restore branch is the only thing standing between it and a bar
    // asking for two feet.
    model.getMeasure(1)!.pedals = [
      { id: 'pd-first', beat: frac(1, 1), length: frac(1, 1) },
      { id: 'pd-last', beat: frac(1, 1), length: frac(2, 1) },
    ]
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    const all = model.getScore().measures.flatMap(m => m.pedals ?? [])
    expect(all).toHaveLength(1)
    expect(fracToNumber(all[0].length)).toBe(2) // last wins
  })

  it('keeps two pedals that land on one beat of DIFFERENT staves', () => {
    const lower = model.addStaffBelow(0)
    model.addPedal(1, { beat: frac(1, 1), length: frac(1, 1) })
    model.addPedal(1, { beat: frac(1, 1), length: frac(1, 1), staffId: lower })
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(only(1)).toHaveLength(2)
  })

  it('a paste OVERWRITES a pedal starting inside its window, and spares one outside it', () => {
    model.addPedal(1, { beat: frac(0, 1), length: frac(1, 1) })  // inside
    model.addPedal(2, { beat: frac(0, 1), length: frac(1, 1) })  // outside

    model.pasteEvents(
      { lanes: [{ staff: 0, voice: 0, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }], spanBeats: frac(4, 1) },
      { measure: 1, beat: frac(0, 1), voice: 0 },
    )

    expect(only(1)).toHaveLength(0) // replaced by the clip's (which carried none)
    expect(only(2)).toHaveLength(1) // untouched
  })

  it('⭐ that overwrite ignores VOICE — a paste into voice 1 still clears the staff\'s pedal', () => {
    // A pedal governs the STAFF (there is one foot), so a voiceless anchor reading as voice 0 would
    // leave a stale press SUSTAINING the notes the paste had just overwritten.
    model.addPedal(1, { beat: frac(0, 1), length: frac(1, 1) })

    model.pasteEvents(
      { lanes: [{ staff: 0, voice: 1, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }], spanBeats: frac(4, 1) },
      { measure: 1, beat: frac(0, 1), voice: 1 },
    )

    expect(only(1)).toHaveLength(0)
  })

  it('a clip carries its pedals, re-based to the paste position', () => {
    model.pasteEvents(
      {
        lanes: [{ staff: 0, voice: 0, events: [{ offset: frac(0, 1), duration: frac(4, 1), pitches: [{ step: 'G', octave: 4 }] }] }],
        spanBeats: frac(4, 1),
        pedals: [{ staff: 0, offset: frac(1, 1), length: frac(2, 1) }],
      },
      { measure: 2, beat: frac(0, 1), voice: 0 },
    )

    expect(only(2)).toHaveLength(1)
    expect(fracToNumber(only(2)[0].beat)).toBe(1)   // clip offset 1 + paste start 0
    expect(fracToNumber(only(2)[0].length)).toBe(2) // an amount of music — copied through
  })
})

/**
 * The user's SYMBOLS (glyph marks) ride the same seam — `clearMeasureForRebar` deletes their array, so
 * a mark missing from the capture is gone rather than stale (docs/plans/symbol-plan.md P0).
 */
describe('rebar preserves beat-anchored annotations (glyph marks)', () => {
  let model: ScoreModel
  beforeEach(() => {
    model = new ScoreModel() // measure 1, 4/4 by default
    model.addMeasure()
    model.addMeasure()
  })

  it('keeps a stack in place, in the order added, when its beat still fits the new bar', () => {
    const score = model.getScore()
    addGlyphMark(score, 2, { glyph: 'pictGlsp', beat: frac(2, 1) })
    addGlyphMark(score, 2, { glyph: 'pictXyl', beat: frac(2, 1), placement: 'below' })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    const marks = model.getMeasure(2)!.glyphMarks!
    expect(marks.map(g => g.glyph)).toEqual(['pictGlsp', 'pictXyl'])
    expect(marks.map(g => fracToNumber(g.beat))).toEqual([2, 2])
    expect(marks[1].placement).toBe('below')
  })

  it('moves a mark to the next bar when its beat overflows, carrying its override to the new id', () => {
    const score = model.getScore()
    const g = addGlyphMark(score, 1, { glyph: 'pictGlsp', beat: frac(3, 1) })!
    setEngravingOverride(score, g.id, { kind: 'test' } as EngravingOverride)
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(model.getMeasure(1)!.glyphMarks).toBeUndefined()
    const [moved] = model.getMeasure(2)!.glyphMarks!
    expect(fracToNumber(moved.beat)).toBe(0)
    expect(score.engravingOverrides?.[moved.id]).toEqual([{ kind: 'test' }])
    expect(score.engravingOverrides?.[g.id]).toBeUndefined()
  })
})

/** Technique text rides the same seam, on the symbols' terms (docs/plans/technique-text-plan.md T1). */
describe('rebar preserves beat-anchored annotations (technique text)', () => {
  let model: ScoreModel
  beforeEach(() => {
    model = new ScoreModel()
    model.addMeasure()
    model.addMeasure()
  })

  it('keeps a stack in place, in the order added, when its beat still fits the new bar', () => {
    const score = model.getScore()
    addTechniqueText(score, 2, { text: 'pizz.', beat: frac(2, 1) })
    addTechniqueText(score, 2, { text: 'con sord.', beat: frac(2, 1), placement: 'below' })
    model.setTimeSignature(2, { numerator: 3, denominator: 4 })
    const marks = model.getMeasure(2)!.techniques!
    expect(marks.map(t => t.text)).toEqual(['pizz.', 'con sord.'])
    expect(marks.map(t => fracToNumber(t.beat))).toEqual([2, 2])
    expect(marks[1].placement).toBe('below')
  })

  it('moves a mark to the next bar when its beat overflows, carrying its override to the new id', () => {
    const score = model.getScore()
    const t = addTechniqueText(score, 1, { text: 'arco', beat: frac(3, 1) })!
    setEngravingOverride(score, t.id, { kind: 'test' } as EngravingOverride)
    model.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(model.getMeasure(1)!.techniques).toBeUndefined()
    const [moved] = model.getMeasure(2)!.techniques!
    expect(fracToNumber(moved.beat)).toBe(0)
    expect(score.engravingOverrides?.[moved.id]).toEqual([{ kind: 'test' }])
  })
})
