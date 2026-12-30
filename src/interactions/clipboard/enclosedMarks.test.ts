import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MusicEngine } from '../../engine/MusicEngine'
import { marksInBox, markItems, marksLabel, removeMarks } from './enclosedMarks'
import { buildClipboardFromSelection } from './clipboard'
import { fracCreate as frac } from '../../utils/fraction'
import { levelToGlyphString } from '../../utils/dynamics'

/**
 * WHAT A PASSAGE BOX DRAGS ALONG.
 *
 * Subject: {@link enclosedMarks}, sitting beside this file. Real engine, stubbed renderer/playback —
 * enclosure is a MODEL question, and the last case is the point of the module: what the box
 * highlights and what its COPY carries have to be the same marks.
 */
vi.mock('../../engine/rendering/ScoreRenderer', async () => (await import('@/testing/engineStubs')).scoreRendererStub())
vi.mock('../../engine/audio/PlaybackEngine', async () => (await import('@/testing/engineStubs')).playbackEngineStub())

describe('marksInBox', () => {
  let engine: MusicEngine
  let bar1: string[]
  let bar2: string[]

  /** The kinds pulled in, sorted — identity of the ids is checked case by case. */
  const kinds = (ids: string[]) => marksInBox(engine.getScore(), ids).map(i => i.kind).sort()

  beforeEach(() => {
    engine = new MusicEngine({ container: {} as unknown as HTMLElement, width: 800, height: 400 })
    engine.addMeasure()
    const fill = (measure: number) => (['C', 'D', 'E', 'F'] as const).map((step, i) =>
      engine.addNoteAtBeat({ step, octave: 4, duration: 'q', measure, beat: frac(i, 1) })!.id)
    bar1 = fill(1)
    bar2 = fill(2)
  })

  it('takes a dynamic sitting under the notes', () => {
    const id = engine.dynamic.addDynamic(1, { beat: frac(1, 1), text: levelToGlyphString('f'), voice: 0 })!.id
    expect(marksInBox(engine.getScore(), bar1)).toEqual([{ kind: 'dynamic', id }])
  })

  it('⭐ takes a user SYMBOL when the event it stands on is in the box — the copy\'s own rule', () => {
    const inside = engine.glyphMark.add(bar1[1], 'fermataAbove')!.id
    engine.glyphMark.add(bar2[0], 'pictGlsp') // its event is not boxed
    expect(marksInBox(engine.getScore(), bar1)).toEqual([{ kind: 'glyphMark', id: inside }])
    expect(buildClipboardFromSelection(engine.getScore(), bar1)!.glyphMarks!.map(g => g.glyph)).toEqual(['fermataAbove'])
  })

  it('⭐ takes the SUNG WORDS of its notes, which the copy carries; removed first, they leave no rest behind', () => {
    engine.lyric.write(bar1[1], 1, 'glo', true)
    engine.lyric.write(bar1[2], 1, 'ria', false)
    engine.lyric.write(bar2[0], 1, 'in', false) // its note is not boxed
    const words = markItems(marksInBox(engine.getScore(), bar1))
    expect(words.map(w => w.kind)).toEqual(['lyricSyllable', 'lyricSyllable'])
    expect(marksInBox(engine.getScore(), [bar1[0]])).toEqual([])
    engine.runBatch('Delete', () => { removeMarks(engine, words); engine.deleteNotes(bar1) })
    const slots = engine.getScore().measures[0].slots
    expect(slots.map(s => s.type)).toEqual(['rest'])
    expect(slots[0].lyrics).toBeUndefined()
    engine.undo()
    expect(marksInBox(engine.getScore(), bar1)).toHaveLength(2)
  })

  it('⭐ takes a HAIRPIN that starts and ends inside the box', () => {
    const id = engine.hairpin.addHairpin(1, { type: 'cresc', beat: frac(0, 1), length: frac(4, 1), voice: 0 })!.id
    expect(marksInBox(engine.getScore(), bar1)).toEqual([{ kind: 'hairpin', id }])
  })

  it('⭐ takes a hairpin that reaches PAST the box — a span belongs to where it BEGINS', () => {
    // Five quarters from bar 1 beat 0 runs one beat into bar 2. His call, 2026-08-19: selecting the
    // bar selects it, and the copy carries it whole (the 8va and the pedal are the same rule).
    const id = engine.hairpin.addHairpin(1, { type: 'cresc', beat: frac(0, 1), length: frac(5, 1), voice: 0 })!.id
    expect(marksInBox(engine.getScore(), bar1)).toEqual([{ kind: 'hairpin', id }])
  })

  it('⛔ leaves a span that STARTS before the box — its home is that earlier bar', () => {
    engine.hairpin.addHairpin(1, { type: 'cresc', beat: frac(0, 1), length: frac(8, 1), voice: 0 })
    expect(marksInBox(engine.getScore(), bar2)).toEqual([])
  })

  it('⭐ takes a TRILL on its SIGN alone — its wavy line may run out of the box', () => {
    const id = engine.trill.addTrill({ startNoteId: bar1[3], endNoteId: bar2[1] })!.id
    expect(marksInBox(engine.getScore(), bar1)).toEqual([{ kind: 'trill', id }])
  })

  it('leaves a trill whose sign is in the NEXT bar', () => {
    engine.trill.addTrill({ startNoteId: bar2[0] })
    expect(marksInBox(engine.getScore(), bar1)).toEqual([])
  })

  it('takes the octave line and the pedal on the same rule', () => {
    engine.ottava.addOttava(1, { beat: frac(0, 1), length: frac(4, 1), shift: 1 })
    engine.pedal.addPedal(1, { beat: frac(0, 1), length: frac(2, 1) })
    expect(kinds(bar1)).toEqual(['ottava', 'pedal'])
  })

  it('⭐ takes the TEMPO mark in the window — system-level, so no staff test applies', () => {
    const id = engine.tempo.addTempoMark(1, { beat: frac(0, 1), text: 'Allegro' })!.id
    expect(marksInBox(engine.getScore(), bar1)).toEqual([{ kind: 'tempo', id }])
    // …and leaves the one in the next bar, which is what makes the window the test.
    engine.tempo.addTempoMark(2, { beat: frac(0, 1), text: 'Adagio' })
    expect(marksInBox(engine.getScore(), bar1)).toEqual([{ kind: 'tempo', id }])
  })

  it('answers nothing for an empty selection', () => {
    expect(marksInBox(engine.getScore(), [])).toEqual([])
  })

  it('⭐⭐ agrees with the COPY — the highlight is a promise about what travels', () => {
    engine.dynamic.addDynamic(1, { beat: frac(0, 1), text: levelToGlyphString('p'), voice: 0 })
    engine.hairpin.addHairpin(1, { type: 'dim', beat: frac(1, 1), length: frac(2, 1), voice: 0 })
    engine.trill.addTrill({ startNoteId: bar1[2] })
    engine.ottava.addOttava(1, { beat: frac(0, 1), length: frac(4, 1), shift: -1 })
    engine.tempo.addTempoMark(1, { beat: frac(0, 1), text: 'Allegro' })
    // ⭐ A wedge that STARTS in the box and runs past it — in BOTH, since 2026-08-19.
    engine.hairpin.addHairpin(1, { type: 'cresc', beat: frac(3, 1), length: frac(3, 1), voice: 0 })
    // …and two that must be in NEITHER, both because they start in the NEXT bar.
    engine.dynamic.addDynamic(2, { beat: frac(0, 1), text: levelToGlyphString('f'), voice: 0 })
    engine.trill.addTrill({ startNoteId: bar2[2] })

    const clip = buildClipboardFromSelection(engine.getScore(), bar1)!
    const box = marksInBox(engine.getScore(), bar1)
    const count = (kind: string) => box.filter(i => i.kind === kind).length
    expect(count('dynamic')).toBe(clip.dynamics.length)
    expect(count('hairpin')).toBe(clip.hairpins.length)
    expect(count('trill')).toBe(clip.trills.length)
    expect(count('ottava')).toBe(clip.ottavas?.length ?? 0)
    expect(count('tempo')).toBe(clip.tempos?.length ?? 0)
    // …and the fixture really does exercise both sides of the rule: 2 hairpins (one of them the
    // straddler), a dynamic, a trill, an 8va and a tempo mark in — the next bar's two out.
    expect(box.length).toBe(6)
  })
})

describe('markItems / marksLabel', () => {
  it('picks the marks out of a mixed selection and counts them by kind', () => {
    const marks = markItems([
      { kind: 'note', id: 'n1' },
      { kind: 'dynamic', id: 'd1' },
      { kind: 'hairpin', id: 'h1' },
      { kind: 'articulation', noteId: 'n1', type: 'accent' },
      { kind: 'trill', id: 't1' },
    ])
    expect(marks).toEqual([
      { kind: 'dynamic', id: 'd1' },
      { kind: 'hairpin', id: 'h1' },
      { kind: 'trill', id: 't1' },
    ])
    expect(marksLabel(marks)).toBe('1 dynamic(s) + 1 hairpin(s) + 1 trill(s)')
    expect(marksLabel([])).toBe('')
  })
})
