import { describe, it, expect } from 'vitest'
import { LYRIC_HYPHEN_RULES, hyphenPlaces, type HeadSpan, type LyricHyphenRule } from './lyricHyphenPlaces'

const { gould, lilypond, musescore, verovio } = LYRIC_HYPHEN_RULES
const places = (rule: LyricHyphenRule, gap: number, heads: HeadSpan[] = []) => hyphenPlaces(rule, 0, gap, 0.7, 0.2, heads)
const head = (left: number): HeadSpan => ({ left, right: left + 1.3 })
/** The air between a hyphen and the nearest head; below 0 it is under one. */
const nearest = (xs: number[], heads: HeadSpan[]) =>
  Math.min(...xs.flatMap(x => heads.map(h => Math.max(h.left - (x + 0.35), x - 0.35 - h.right))))

describe('how many', () => {
  it('⭐ each row its own count, from the distance alone — Gould\'s as many as she draws', () => {
    expect([6.8, 8.5, 12.3, 24.5, 39].map(gap => places(gould, gap).length)).toEqual([1, 1, 2, 4, 7])
    const at = (rule: LyricHyphenRule) => [3, 14, 24].map(gap => places(rule, gap).length)
    expect(at(lilypond)).toEqual([1, 1, 2])
    expect(at(musescore)).toEqual([1, 1, 2])
    expect(at(verovio)).toEqual([1, 2, 3])
    for (const row of Object.values(LYRIC_HYPHEN_RULES)) expect(row.source.length).toBeGreaterThan(10)
  })

  it('shared out evenly, or a fixed way apart in the middle', () => {
    expect(places(gould, 12)).toEqual([3, 9])
    expect(places(lilypond, 24)).toEqual([7, 17])
  })
})

describe('⭐ never under a notehead (Gould p. 448)', () => {
  it('one alone steps aside, no further than it must; clear already, it stays', () => {
    const [x] = places(gould, 7, [head(3)])
    expect(nearest([x], [head(3)])).toBeGreaterThanOrEqual(0.3 - 1e-6)
    expect(Math.abs(x - 3.5)).toBeLessThan(1.6)
    expect(places(gould, 7, [head(0.5), head(5)])).toEqual([3.5])
  })

  it('⭐ the distances stay as equal as the notes allow, the ends counted too', () => {
    const heads = [head(2.4), head(8.4), head(14.4)]
    const xs = places(gould, 18, heads)
    expect(xs).toHaveLength(3)
    expect(xs[1] - xs[0]).toBeCloseTo(xs[2] - xs[1], 0)
    expect(Math.abs(xs[0] - (18 - xs[2])), 'not pushed against one word').toBeLessThan(3.2)
  })

  it('⭐ one fewer when that is what is regular: quarter notes over a barline (as drawn, 2026-12-30)', () => {
    const heads = [0.7, 4.3, 7.9, 12.7, 16.3, 19.9].map(head)
    const xs = places(gould, 22.7, heads)
    const steps = xs.slice(1).map((x, i) => x - xs[i])
    expect(xs).toHaveLength(3)
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.1)
  })

  it('🚨 every gap and every spacing of equal notes: clear of the heads, inside the gap, in order', () => {
    for (let gap = 5; gap <= 40; gap += 0.7) {
      for (let apart = 3; apart <= 8; apart += 0.35) {
        const heads: HeadSpan[] = []
        for (let x = apart - 1; x < gap - 1; x += apart) heads.push(head(x))
        const xs = places(gould, gap, heads)
        const what = `gap ${gap.toFixed(1)}, notes ${apart.toFixed(2)} apart`
        if (heads.length) expect(nearest(xs, heads), what).toBeGreaterThanOrEqual(0.3 - 1e-6)
        expect(xs[0], what).toBeGreaterThanOrEqual(0.55 - 1e-6)
        expect(xs[xs.length - 1], what).toBeLessThanOrEqual(gap - 0.55 + 1e-6)
        for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], what).toBeGreaterThan(gould.every / 5)
      }
    }
  })

  it('⛔ with nowhere to go it stays where it was', () => {
    expect(places(gould, 7, [{ left: 0, right: 7 }])).toEqual([3.5])
  })

  it('the engines\' rows do not look at the notes', () => {
    for (const rule of [lilypond, musescore, verovio]) expect(places(rule, 7, [head(3)])).toEqual(places(rule, 7))
  })
})
