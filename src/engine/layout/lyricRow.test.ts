import { describe, it, expect } from 'vitest'
import { LYRIC_ROW, lyricLineDrop, lyricRowBaseline } from './lyricRow'

/** Subject: `./lyricRow` — spaces below the staff's TOP line, so the bottom line is 4. */
const ink = { above: 1.5, below: 0.5 }

describe('lyricRowBaseline', () => {
  it('⭐ over ordinary music the row stands at its least distance under the bottom line', () => {
    expect(lyricRowBaseline(null, ink)).toBeCloseTo(4 + LYRIC_ROW.minBaselineSpaces)
    expect(lyricRowBaseline({ top: 0, bottom: 4.5 }, ink)).toBeCloseTo(4 + LYRIC_ROW.minBaselineSpaces)
  })

  it('⭐ something low pushes it: the letters\' TOPS keep the clear air', () => {
    expect(lyricRowBaseline({ top: 0, bottom: 9 }, ink)).toBeCloseTo(9 + LYRIC_ROW.paddingSpaces + ink.above)
  })
})

it('the lines stand one below another, the first on the row itself', () => {
  expect([1, 2, 3].map(lyricLineDrop)).toEqual([0, LYRIC_ROW.lineSpaces, 2 * LYRIC_ROW.lineSpaces])
})
