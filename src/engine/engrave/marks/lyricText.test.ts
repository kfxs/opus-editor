import { describe, it, expect } from 'vitest'
import { sungCore } from './lyricText'

/** Subject: `./lyricText` — what of a syllable is centred on its note. */
describe('sungCore', () => {
  it.each([
    ['love', '', 'love'],
    ['“love,”', '“', 'love'],
    ['¿Qué', '¿', 'Qué'],
    ["don't!", '', "don't"],
    ['1.', '', '1'],
  ])('%s', (text, before, core) => {
    expect(sungCore(text)).toEqual({ before, core })
  })

  it('nothing but punctuation is centred whole', () => {
    expect(sungCore('…')).toEqual({ before: '', core: '…' })
  })
})
