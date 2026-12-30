import { describe, expect, it } from 'vitest'
import { ALL_INVISIBLES_SHOWN, audienceFor } from './invisibles'

describe('audienceFor', () => {
  it('draws a kind switched off as if for print, and only that kind', () => {
    const shown = { ...ALL_INVISIBLES_SHOWN, layoutMarks: false }
    expect(audienceFor('layoutMarks', 'editor', shown)).toBe('print')
    expect(audienceFor('hiddenObjects', 'editor', shown)).toBe('editor')
  })
  it('never brings anything back onto paper', () => {
    expect(audienceFor('layoutMarks', 'print', ALL_INVISIBLES_SHOWN)).toBe('print')
  })
})
