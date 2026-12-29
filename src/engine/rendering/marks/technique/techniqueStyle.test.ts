import { describe, it, expect } from 'vitest'
import { smuflGlyph } from '@/engine/fonts/smuflGlyphs'
import { techniqueInk, techniqueMarkInk, techniqueSymbolRaisePx, techniqueSymbolSizePt } from './techniqueStyle'

/** Subject: `./techniqueStyle` — the symbol size, the raise onto the words' baseline, and the mark's ink. */
describe('techniqueStyle', () => {
  it('a symbol is set at the words\' size (the SMuFL text-face convention)', () => {
    expect(techniqueSymbolSizePt()).toBe(16)
  })

  it('⭐ a symbol is raised by its OWN reach below its origin — ⛔ never down', () => {
    const note = smuflGlyph('metNoteQuarterUp')!
    const arrow = smuflGlyph('arrowBlackRight')! // its ink starts ABOVE its origin
    expect(techniqueSymbolRaisePx(note)).toBeGreaterThan(0)
    expect(techniqueSymbolRaisePx(arrow)).toBe(0)
  })

  it('a mark\'s ink is its words\' — or more, where a symbol inside rises higher', () => {
    expect(techniqueMarkInk('pizz.')).toEqual(techniqueInk())
    expect(techniqueMarkInk('pizz. \uECA5').above).toBeGreaterThan(techniqueInk().above) // metNoteQuarterUp
  })
})
