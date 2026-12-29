import { describe, it, expect, beforeEach } from 'vitest'
import type { Score } from '@/types/music'
import { ScoreModel } from './ScoreModel'
import { fracCreate as frac } from '@/utils/fraction'
import { addHairpin } from './hairpinOps'
import { hairpinBreakEndOffsetOverrideOf } from './engravingOverrides'
import { setHairpinBreakEndOffset, resetHairpinBreakEndOffset, setHairpinPieceMove, resetHairpinPieceMove } from './hairpinBreakOps'

/** Subject: {@link hairpinBreakOps} — the split wedge's break ends, written like the slur's open joins. */
describe('hairpinBreakOps', () => {
  let score: Score
  let id: string

  beforeEach(() => {
    score = new ScoreModel().getScore()
    id = addHairpin(score, 1, { type: 'dim', beat: frac(0, 1), length: frac(2, 1) })!.id
  })

  it('a nudge ACCUMULATES onto the end it addresses', () => {
    setHairpinBreakEndOffset(score, id, { role: 'begin' }, 0, -1, 2)
    setHairpinBreakEndOffset(score, id, { role: 'begin' }, 0.5, -1, 2)
    expect(hairpinBreakEndOffsetOverrideOf(score, id)?.begin).toEqual({ x: 0.5, y: -2 })
    expect(hairpinBreakEndOffsetOverrideOf(score, id)?.end).toBeUndefined()
  })

  it('answers false for a hairpin that does not exist', () => {
    expect(setHairpinBreakEndOffset(score, 'nope', { role: 'end' }, 1, 0, 2)).toBe(false)
  })

  it('⭐ a write against ANOTHER system count sheds the middles and keeps begin/end — the slur rule', () => {
    setHairpinBreakEndOffset(score, id, { role: 'begin' }, 0, 1, 3)
    setHairpinBreakEndOffset(score, id, { role: 'middle', ordinal: 0, side: 'left' }, 0, 1, 3)
    setHairpinBreakEndOffset(score, id, { role: 'end' }, 0, 1, 2)
    const o = hairpinBreakEndOffsetOverrideOf(score, id)!
    expect(o.spanCount).toBe(2)
    expect(o.begin).toEqual({ x: 0, y: 1 })
    expect(o.middles).toEqual({})
  })

  it('a reset drops ONE end and keeps the rest', () => {
    setHairpinBreakEndOffset(score, id, { role: 'begin' }, 0, 1, 2)
    setHairpinBreakEndOffset(score, id, { role: 'end' }, 0, 1, 2)
    expect(resetHairpinBreakEndOffset(score, id, { role: 'begin' }, 2)).toBe(true)
    expect(hairpinBreakEndOffsetOverrideOf(score, id)?.begin).toBeUndefined()
    expect(hairpinBreakEndOffsetOverrideOf(score, id)?.end).toEqual({ x: 0, y: 1 })
  })

  it('…and prunes the whole entry with the last one, so "absent = none" holds', () => {
    setHairpinBreakEndOffset(score, id, { role: 'middle', ordinal: 0, side: 'right' }, 1, 0, 3)
    expect(resetHairpinBreakEndOffset(score, id, { role: 'middle', ordinal: 0, side: 'right' }, 3)).toBe(true)
    expect(hairpinBreakEndOffsetOverrideOf(score, id)).toBeUndefined()
  })

  it('a reset of an end that carries nothing answers false — the key falls through', () => {
    expect(resetHairpinBreakEndOffset(score, id, { role: 'end' }, 2)).toBe(false)
    setHairpinBreakEndOffset(score, id, { role: 'middle', ordinal: 0, side: 'left' }, 1, 0, 3)
    expect(resetHairpinBreakEndOffset(score, id, { role: 'middle', ordinal: 0, side: 'left' }, 4), 'stale count').toBe(false)
  })

  describe('a piece moved WHOLE (2026-12-29)', () => {
    it('accumulates on its own piece, leaving the break ends alone', () => {
      setHairpinBreakEndOffset(score, id, { role: 'begin' }, 0, 1, 2)
      setHairpinPieceMove(score, id, { role: 'end' }, 1, -1, 2)
      setHairpinPieceMove(score, id, { role: 'end' }, 1, -1, 2)
      const o = hairpinBreakEndOffsetOverrideOf(score, id)!
      expect(o.move?.end).toEqual({ x: 2, y: -2 })
      expect(o.move?.begin).toBeUndefined()
      expect(o.begin).toEqual({ x: 0, y: 1 })
    })

    it('a plain break nudge stores no empty `move`', () => {
      setHairpinBreakEndOffset(score, id, { role: 'begin' }, 0, 1, 2)
      expect('move' in hairpinBreakEndOffsetOverrideOf(score, id)!).toBe(false)
    })

    it('reset drops that piece\'s move, and the last thing gone prunes the entry', () => {
      setHairpinPieceMove(score, id, { role: 'middle', ordinal: 0 }, 0, 1, 3)
      expect(resetHairpinPieceMove(score, id, { role: 'middle', ordinal: 0 }, 3)).toBe(true)
      expect(hairpinBreakEndOffsetOverrideOf(score, id)).toBeUndefined()
      expect(resetHairpinPieceMove(score, id, { role: 'begin' }, 3)).toBe(false)
    })
  })
})
