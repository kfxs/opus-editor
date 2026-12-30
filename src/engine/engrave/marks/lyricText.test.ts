import { describe, it, expect } from 'vitest'
import { elidedParts, sungCore } from './lyricText'

/** Subject: `./lyricText` — what of a syllable is centred on its note. */
describe('sungCore', () => {
  it.each([
    ['love', '', 'love'],
    ['“love,”', '“', 'love'],
    ['¿Qué', '¿', 'Qué'],
    ["don't!", '', "don't"],
    ['1.', '', '1'],
    ['mio‿a,', '', 'mio‿a'], // a sinalefa is centred as ONE thing (Gould p. 446)
  ])('%s', (text, before, core) => {
    expect(sungCore(text)).toEqual({ before, core })
  })

  it('nothing but punctuation is centred whole', () => {
    expect(sungCore('…')).toEqual({ before: '', core: '…' })
  })
})

it('a syllable is cut at its ties, two or three vowels alike', () => {
  expect(elidedParts('la')).toEqual(['la'])
  expect(elidedParts('mio‿a')).toEqual(['mio', 'a'])
  expect(elidedParts('a‿e‿i')).toEqual(['a', 'e', 'i'])
})
