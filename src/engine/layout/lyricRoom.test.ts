import { describe, it, expect } from 'vitest'
import { ScoreModel } from '@/engine/models/ScoreModel'
import { setHeld, setSyllable } from '@/engine/models/lyricOps'
import { noteheadInk } from '@/engine/fonts/fontMetrics'
import { fracCreate as frac } from '@/utils/fraction'
import { resolveStaffClefs } from '@/utils/clefUtils'
import type { NoteDuration, Score } from '@/types/music'
import { lyricRoom, type WordRuler } from './lyricRoom'
import { LYRIC_GAP_RULES } from './lyricGap'
import { calculateMeasureWidths } from './MeasureLayout'
import { measureColumns, type SpanRoom } from './measureColumns'
import { minimumWidth } from './spacing'

/** A fake ruler: one staff space a letter. jsdom measures every text 0 wide. */
const ruler: WordRuler = text => ({ before: 0, core: text.length, width: text.length })
const GAPS = LYRIC_GAP_RULES.gould
const HALF = noteheadInk('q') / 2

/** The words' own requests; what their equal neighbours ask is `lyricEvenness.test`'s. */
const hard = (ask: ReturnType<typeof lyricRoom>): typeof ask => (...args) => ask(...args).filter(r => !r.yields)

function bars(...lengths: number[]) {
  const model = new ScoreModel()
  const ids: string[][] = []
  lengths.forEach((n, i) => {
    model.addMeasure()
    ids.push(Array.from({ length: n }, (_, b) =>
      model.addNote({ step: 'G', octave: 4, duration: 'q', measure: i + 1, beat: frac(b, 1) })!.id))
  })
  const score = model.getScore()
  return { model, score, ids, ask: hard(lyricRoom(score, ruler, () => 1)) }
}
const says = (score: Score, id: string, text: string, continues = false, line = 1) => setSyllable(score, id, line, text, continues)
const lengths = (rooms: SpanRoom[]) => rooms.map(r => [r.from.num, r.to?.num ?? null, r.length])

describe('what the words of a bar ask', () => {
  it('⭐ from one word to the NEXT, over the notes between; ⛔ nothing of the notes themselves', () => {
    const { score, ids, ask } = bars(4)
    says(score, ids[0][0], 'four')
    says(score, ids[0][2], 'sixsix')
    expect(lengths(ask(score.measures[0]))).toEqual([
      [0, 2, 2 + GAPS.word + 3],
      [2, null, 3 + HALF], // alone at the margin: its right half
    ].map(([a, b, l]) => [a, b, b === null ? l : expect.closeTo(l as number, 6)]))
  })

  it('⭐ two syllables of one word leave room for the hyphen', () => {
    const { score, ids, ask } = bars(4)
    says(score, ids[0][0], 'aa', true)
    says(score, ids[0][1], 'aa')
    expect(ask(score.measures[0])[0].length).toBeCloseTo(2 + GAPS.hyphen, 6)
  })

  it('a HELD word reaches all the way right, from its head', () => {
    const { score, ids, ask } = bars(4)
    says(score, ids[0][0], 'long')
    setHeld(score, ids[0][1], 1)
    says(score, ids[0][2], 'aa')
    expect(ask(score.measures[0])[0].length).toBeCloseTo(4 + GAPS.word + 1 - HALF, 6)
  })

  it('two lines are two rows: neither pushes the other', () => {
    const { score, ids, ask } = bars(4)
    says(score, ids[0][0], 'one')
    says(score, ids[0][1], 'two', false, 2)
    expect(ask(score.measures[0]).every(r => r.to === null)).toBe(true)
  })

  it('⭐ across the barline: what the next bar\'s lead does not already give', () => {
    const { score, ids, ask } = bars(4, 4)
    says(score, ids[0][3], 'sixsix')
    says(score, ids[1][0], 'sixsix')
    const next = { measure: score.measures[1], lead: 1.5, columns: () => measureColumns(score.measures[1]) }
    expect(ask(score.measures[0], next)[0].length).toBeCloseTo(6 + GAPS.word - 1.5, 6)
  })

  it('…and nothing for a next bar whose word comes late, or never', () => {
    const { score, ids, ask } = bars(4, 4)
    says(score, ids[0][3], 'sixsix')
    const next = { measure: score.measures[1], lead: 1.5, columns: () => measureColumns(score.measures[1]) }
    expect(ask(score.measures[0], next)).toEqual([])
    says(score, ids[1][3], 'a')
    const later = lyricRoom(score, ruler, () => 1)(score.measures[0], next)
    const least = minimumWidth(measureColumns(score.measures[1]).slice(0, 4))
    expect(later[0]?.length ?? 0).toBeCloseTo(Math.max(0, 3 + HALF + 0.5 + 0.5 - HALF - 1.5 - least), 6)
  })
})

describe('the casting-off with words', () => {
  const layout = (score: Score, withRuler = true) =>
    calculateMeasureWidths(score, new Map([[undefined, resolveStaffClefs(score, undefined)]]), {
      justifyLastLine: true, ...(withRuler && { ruler }),
    })

  it('⭐ a bar of long words is wider, and the line holds fewer bars', () => {
    const { score, ids } = bars(4, 4, 4, 4, 4, 4)
    const before = layout(score)
    for (const bar of ids) for (const id of bar) says(score, id, 'syllable')
    const after = layout(score)
    expect(after.get(1)!.minWidth).toBeGreaterThan(before.get(1)!.minWidth + 100)
    expect(after.get(6)!.lineNumber).toBeGreaterThan(before.get(6)!.lineNumber)
  })

  it('⛔ a bar without words is measured as ever', () => {
    const { score } = bars(4, 4, 4)
    expect([...layout(score).values()]).toEqual([...layout(score, false).values()])
  })

  it('⭐ every line still ends at the margin, and no bar is under its own floor', () => {
    const { score, ids } = bars(4, 4, 4, 4, 4, 4, 4)
    ids.flat().forEach((id, i) => says(score, id, 'syllable'.slice(0, 1 + (i * 5) % 8), i % 3 === 0))
    const infos = [...layout(score).values()]
    const lines = new Map<number, number>()
    for (const i of infos) {
      lines.set(i.lineNumber, (lines.get(i.lineNumber) ?? 0) + i.finalWidth)
      expect(i.finalWidth).toBeGreaterThanOrEqual(i.floorWidth! - 1e-6)
    }
    const totals = [...lines.values()]
    for (const t of totals) expect(t).toBeCloseTo(totals[0], 3)
  })

  it('a rest holding a word is not an empty bar', () => {
    const { model, score } = bars(1)
    const id = score.measures[0].slots[0].type === 'chord' ? score.measures[0].slots[0].notes[0].id : ''
    model.updateNote(id, { duration: 'w' as NoteDuration })
    says(score, id, 'waiting-for-a-note')
    model.convertToRest(id)
    expect(layout(score).get(1)!.floorWidth!, 'half of eighteen letters right of the rest, ten px each').toBeGreaterThan(95)
    expect(layout(score).get(1)!.stretchScalesShare).toBe(false)
  })
})
