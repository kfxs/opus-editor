import { describe, expect, it } from 'vitest'
import { INVISIBLES_AT_FIRST, audienceFor } from './invisibles'

describe('audienceFor', () => {
  it('draws a kind switched off as if for print, and only that kind', () => {
    const shown = { ...INVISIBLES_AT_FIRST, layoutMarks: false }
    expect(audienceFor('layoutMarks', 'editor', shown)).toBe('print')
    expect(audienceFor('hiddenObjects', 'editor', shown)).toBe('editor')
  })
  it('never brings anything back onto paper', () => {
    expect(audienceFor('layoutMarks', 'print', INVISIBLES_AT_FIRST)).toBe('print')
  })
})
