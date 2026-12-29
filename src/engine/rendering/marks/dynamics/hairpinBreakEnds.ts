/**
 * ⭐⭐ **WHERE A SPLIT WEDGE'S BREAK ENDS GO** — the hand nudges of
 * {@link HairpinBreakEndOffsetOverride}, handed to each drawn piece (his ask, 2026-12-29).
 *
 * A wedge split across systems has, besides its two TRUE ends, a pair of ends at every break: the
 * piece that runs off a system's right edge and the piece that resumes at the next one's left. This
 * answers, per piece, how far each of ITS two ends was moved by hand — `x` lengthens or shortens the
 * piece at the break, `y` lifts or drops that end and so ANGLES the piece.
 *
 * ⭐ **A true end never gets one** — a `single` piece has no break, so a wedge back on one system
 * draws from its real start and end exactly as if the override were absent (*"if there is no break
 * again we just take the real in and out"*). The first piece's LEFT and the last piece's RIGHT are the
 * true ends too, owned by `hairpinEndpointOffset`.
 *
 * ⭐ It is ADDED to the shape the wedge would have anyway — the whole-wedge ramp of `spanFraction` —
 * so an unnudged break end is exactly the cut of the unsplit wedge, and a nudged one departs from it.
 *
 * Pure, in staff-spaces; the renderer converts each piece's against ITS OWN stave.
 */
import type { HairpinBreakEndOffsetOverride } from '@/types/music'
import { reconcileSegmentEndpointOffset } from '@/engine/models/engravingOverrides'
import type { WedgePiece } from './hairpinBreaks'

type Offset = { x: number; y: number }

/** One piece's two hand-moved ends — absent means "where the wedge would be drawn anyway". */
export interface PieceBreakEnds {
  left?: Offset
  right?: Offset
  /** ⭐ The whole piece moved by hand — both its ends, the other pieces untouched (2026-12-29). */
  move?: Offset
}

/**
 * The break-end nudges for each of `pieces`, in drawing order (one row per piece).
 * `pieces` must be the wedge's pieces as cut at the system breaks — their roles say which ends are
 * breaks. Stale MIDDLE nudges (authored against another system count) are dropped by the slur's rule.
 */
export function breakEndsOfPieces(
  override: HairpinBreakEndOffsetOverride | undefined,
  pieces: readonly WedgePiece[],
): PieceBreakEnds[] {
  if (!override || pieces.length < 2) return pieces.map(() => ({}))
  const resolved = reconcileSegmentEndpointOffset(override, pieces.length)
  // ⭐ The pieces' whole moves, under the same staleness rule as the ends.
  const sameCount = override.spanCount === pieces.length
  const moves = {
    begin: override.move?.begin,
    end: override.move?.end,
    middles: (sameCount ? override.move?.middles : undefined) ?? {},
  }
  const withMove = (row: PieceBreakEnds, move: Offset | undefined): PieceBreakEnds => (move ? { ...row, move } : row)
  return pieces.map((piece, index) => {
    switch (piece.role) {
      case 'begin': return withMove(resolved.begin ? { right: resolved.begin } : {}, moves.begin)
      case 'end': return withMove(resolved.end ? { left: resolved.end } : {}, moves.end)
      // ⭐ By ORDINAL among the middles — the first middle is piece 1.
      case 'middle': return withMove({ ...resolved.middles[index - 1] }, moves.middles[index - 1])
      default: return {}
    }
  })
}
