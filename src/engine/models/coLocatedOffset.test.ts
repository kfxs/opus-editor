/** Subject: `./coLocatedOffset` — manual mode: the first free row, as an offset. */
import { describe, it, expect } from 'vitest'
import { freeRowOffset } from './coLocatedOffset'

describe('freeRowOffset', () => {
  it('nothing there ⇒ 0, the mark\'s own place', () => {
    expect(freeRowOffset([], 'below', 2.5)).toBe(0)
  })
  it('one mark at its place ⇒ one row OUTWARD: down below the staff, up above it', () => {
    expect(freeRowOffset([0], 'below', 2.5)).toBe(2.5)
    expect(freeRowOffset([0], 'above', 2.5)).toBe(-2.5)
  })
  it('steps past every taken row, and takes a row the hand has emptied', () => {
    expect(freeRowOffset([0, 2.5], 'below', 2.5)).toBe(5)
    expect(freeRowOffset([2.5], 'below', 2.5)).toBe(0) // the first was dragged away: its row is free again
  })
  it('a mark a hand moved HALF a row still collides', () => {
    expect(freeRowOffset([1], 'below', 2.5)).toBe(3.5) // one row past where it IS
    expect(freeRowOffset([3.6], 'below', 2.5)).toBe(0)
  })
})
