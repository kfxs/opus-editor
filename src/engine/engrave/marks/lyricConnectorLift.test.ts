import { describe, it, expect } from 'vitest'
import { connectorLift } from './lyricConnectorLift'

/** Subject: `./lyricConnectorLift` — what a hand nudge of the words does to what joins them. */
describe('connectorLift', () => {
  const whole = { first: true, last: true }

  it('⭐ hyphens: with both words moved alike they move as much; with one, halfway', () => {
    expect(connectorLift({ ...whole, hyphens: true, before: 2.5, after: 2.5 })).toBe(2.5)
    expect(connectorLift({ ...whole, hyphens: true, before: 0, after: 2 })).toBe(1)
    expect(connectorLift({ ...whole, hyphens: true, before: 2 }), 'no word after').toBe(2)
  })

  it('a held line is its own word\'s, whatever the next one does', () => {
    expect(connectorLift({ ...whole, hyphens: false, before: 1, after: 3 })).toBe(1)
  })

  it('past a break it goes with the word on its own system', () => {
    for (const hyphens of [true, false]) {
      expect(connectorLift({ hyphens, first: true, last: false, before: 1, after: 3 })).toBe(1)
      expect(connectorLift({ hyphens, first: false, last: true, before: 1, after: 3 })).toBe(3)
    }
  })
})
