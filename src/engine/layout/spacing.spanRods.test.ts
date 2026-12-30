import { describe, it, expect } from 'vitest'
import { minimumWidth, naturalWidth, plainColumn, spaceColumns, type Column } from './spacing'
import { fracCreate as frac } from '@/utils/fraction'

/** `Column.spanRods` — a HARD minimum over several gaps (docs/plans/lyrics-plan.md §4). */
const quarters = (n: number): Column[] =>
  Array.from({ length: n + 1 }, (_, i) => plainColumn(frac(i, 1), frac(i < n ? 1 : 0, 1)))

const withRod = (columns: Column[], at: number, span: number, length: number): Column[] =>
  columns.map((c, i) => (i === at ? { ...c, spanRods: [...(c.spanRods ?? []), { span, length }] } : c))

describe('a span rod', () => {
  it('⭐ is shared by the gaps it covers, as a stretch would share it', () => {
    const cols = withRod(quarters(4), 0, 2, 12)
    const xs = spaceColumns(cols, naturalWidth(cols))
    expect(xs[1]).toBeCloseTo(6, 6)
    expect(xs[2]).toBeCloseTo(12, 6)
    expect(xs[3] - xs[2], 'the others are untouched').toBeCloseTo(3.6, 6)
  })

  it('⭐ HARD: a squeeze stops at it', () => {
    const cols = withRod(quarters(4), 0, 2, 12)
    expect(minimumWidth(cols)).toBeCloseTo(12, 6)
    const xs = spaceColumns(cols, 13)
    expect(xs[2]).toBeCloseTo(12, 6)
    expect(xs[4]).toBeCloseTo(13, 6)
  })

  it('a bar already roomy enough is spaced as if it were not there', () => {
    expect(spaceColumns(withRod(quarters(4), 0, 2, 12), 40)).toEqual(spaceColumns(quarters(4), 40))
  })

  it('a longer one counts what a shorter one inside it bought', () => {
    const cols = withRod(withRod(quarters(3), 0, 3, 14), 1, 1, 8)
    expect(minimumWidth(cols)).toBeCloseTo(14, 6)
    const xs = spaceColumns(cols, 14)
    expect(xs[2] - xs[1]).toBeCloseTo(8, 6)
    expect(xs[1]).toBeCloseTo(3, 6)
  })
})

describe('a span rod that YIELDS', () => {
  const even = (): Column[] => withRod(quarters(3), 0, 1, 6).map((c, i) =>
    (i === 1 ? { ...c, spanRods: [{ span: 1, length: 5, yields: true }] } : c))
  const gaps = (width: number): number[] => {
    const xs = spaceColumns(even(), width)
    return xs.slice(1).map((x, i) => x - xs[i])
  }

  it('⭐ counts in the natural width, ⛔ never in the minimum', () => {
    expect(naturalWidth(even())).toBeCloseTo(6 + 5 + gaps(naturalWidth(even()))[2], 6)
    expect(minimumWidth(even())).toBeCloseTo(6 + 2 * minimumWidth(quarters(1)), 6)
  })

  it('⭐ a narrower bar closes it first, smoothly, and only then squeezes the notes', () => {
    const natural = naturalWidth(even())
    const plain = gaps(natural)[2]
    expect(gaps(natural)[1]).toBeCloseTo(5, 6)
    const half = gaps(natural - 0.7)
    expect(half[0]).toBeCloseTo(6, 6)
    expect(half[1]).toBeCloseTo(4.3, 4)
    expect(half[2], 'nobody else pays yet').toBeCloseTo(plain, 4)
    const tight = gaps(6 + 2 * plain - 1)
    expect(tight[0], 'the word never pays').toBeCloseTo(6, 6)
    expect(tight[1]).toBeCloseTo(tight[2], 6)
  })
})
