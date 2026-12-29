import { describe, it, expect } from 'vitest'
import type { HairpinBreakEndOffsetOverride } from '@/types/music'
import { breakEndsOfPieces } from './hairpinBreakEnds'
import type { WedgePiece } from './hairpinBreaks'

/** Subject: {@link breakEndsOfPieces} — which drawn piece end each stored break nudge belongs to. */
const piece = (role: WedgePiece['role'], line: number): WedgePiece => ({ x0: 0, x1: 100, line, role })

const OVERRIDE: HairpinBreakEndOffsetOverride = {
  kind: 'hairpinBreakEndOffset',
  spanCount: 3,
  begin: { x: -1, y: -2 },
  end: { x: 1, y: 2 },
  middles: { 0: { left: { x: 0, y: 1 }, right: { x: 0, y: -1 } } },
}

describe('breakEndsOfPieces', () => {
  it('⭐ the begin nudge is the FIRST piece\'s right end, the end nudge the LAST piece\'s left', () => {
    expect(breakEndsOfPieces({ ...OVERRIDE, spanCount: 2 }, [piece('begin', 0), piece('end', 1)])).toEqual([
      { right: { x: -1, y: -2 } },
      { left: { x: 1, y: 2 } },
    ])
  })

  it('a middle piece takes its ordinal\'s two ends', () => {
    const rows = breakEndsOfPieces(OVERRIDE, [piece('begin', 0), piece('middle', 1), piece('end', 2)])
    expect(rows[1]).toEqual({ left: { x: 0, y: 1 }, right: { x: 0, y: -1 } })
  })

  it('⭐⭐ a wedge back on ONE system has no break ends — the override is ignored, the true ends rule', () => {
    expect(breakEndsOfPieces(OVERRIDE, [piece('single', 0)])).toEqual([{}])
  })

  it('stale middles (another system count) are dropped; begin and end survive', () => {
    const rows = breakEndsOfPieces(OVERRIDE, [piece('begin', 0), piece('middle', 1), piece('middle', 2), piece('end', 3)])
    expect(rows).toEqual([{ right: OVERRIDE.begin }, {}, {}, { left: OVERRIDE.end }])
  })

  it('no override → nothing to add on any piece', () => {
    expect(breakEndsOfPieces(undefined, [piece('begin', 0), piece('end', 1)])).toEqual([{}, {}])
  })

  it('⭐ a whole-piece MOVE rides with that piece only — and not on a one-system wedge', () => {
    const o: HairpinBreakEndOffsetOverride = { kind: 'hairpinBreakEndOffset', spanCount: 2, move: { end: { x: 1, y: -2 } } }
    expect(breakEndsOfPieces(o, [piece('begin', 0), piece('end', 1)])).toEqual([{}, { move: { x: 1, y: -2 } }])
    expect(breakEndsOfPieces(o, [piece('single', 0)])).toEqual([{}])
  })
})
