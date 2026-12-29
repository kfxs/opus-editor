/**
 * ⭐⭐ **A SPLIT HAIRPIN'S BREAK ENDS** — the score edits behind the squares at a system break (his
 * ask, 2026-12-29; storage *"like the slur"*). What is stored and why is
 * {@link HairpinBreakEndOffsetOverride}; this is how a nudge and a reset rewrite it.
 *
 * ⭐ **The slur's open-join ops, one family over** (`slurOps.setSlurSegmentEndpointOffset` /
 * `resetSlurSegmentEndpointOffset`), rule for rule: a nudge ACCUMULATES; `spanCount` is the LIVE
 * system count at the edit; a write against a different count sheds the stale `middles` and keeps
 * `begin`/`end`; a reset prunes the whole entry once nothing is left, so "absent = none" holds.
 *
 * ⛔ Its own module, not more of `hairpinOps` — CLAUDE.md's "a new feature adds a MODULE".
 */
import type { Score, HairpinBreakEndOffsetOverride, HairpinBreakEndAddress, HairpinPieceAddress } from '@/types/music'
import { clearEngravingOverride, setEngravingOverride } from './overrideOps'
import { hairpinBreakEndOffsetOverrideOf } from './engravingOverrides'
import { getHairpinById } from './hairpinOps'

type Offset = { x: number; y: number }

/** The stored override rebuilt (never mutated) against `spanCount` — stale middles shed. */
function rebuilt(prev: HairpinBreakEndOffsetOverride | undefined, spanCount: number): HairpinBreakEndOffsetOverride {
  const fresh = prev !== undefined && prev.spanCount === spanCount
  const move = prev?.move
  return {
    kind: 'hairpinBreakEndOffset',
    spanCount,
    ...(prev?.begin ? { begin: prev.begin } : {}),
    ...(prev?.end ? { end: prev.end } : {}),
    middles: fresh ? { ...(prev!.middles ?? {}) } : {},
    // ⭐ The pieces' whole moves ride the same rule: begin/end durable, middles shed on a new count.
    move: {
      ...(move?.begin ? { begin: move.begin } : {}),
      ...(move?.end ? { end: move.end } : {}),
      middles: fresh ? { ...(move?.middles ?? {}) } : {},
    },
  }
}

/** Anything left worth storing — else the entry is pruned, so "absent = none" holds. */
function remains(o: HairpinBreakEndOffsetOverride): boolean {
  return Boolean(o.begin || o.end || Object.keys(o.middles ?? {}).length
    || o.move?.begin || o.move?.end || Object.keys(o.move?.middles ?? {}).length)
}

/** Write `next`, or drop the entry when nothing is left in it. */
function store(score: Score, id: string, next: HairpinBreakEndOffsetOverride): void {
  const move = next.move
  if (move && !move.begin && !move.end && !Object.keys(move.middles ?? {}).length) delete next.move
  if (remains(next)) setEngravingOverride(score, id, next)
  else clearEngravingOverride(score, id, 'hairpinBreakEndOffset')
}

/**
 * Nudge one break end by a staff-space delta, accumulating onto what it already carries.
 * @returns true if the hairpin exists.
 */
export function setHairpinBreakEndOffset(
  score: Score,
  id: string,
  address: HairpinBreakEndAddress,
  dx: number, dy: number,
  spanCount: number,
): boolean {
  if (!getHairpinById(score, id)) return false
  const next = rebuilt(hairpinBreakEndOffsetOverrideOf(score, id), spanCount)
  const add = (base: Offset | undefined): Offset => ({ x: (base?.x ?? 0) + dx, y: (base?.y ?? 0) + dy })
  if (address.role === 'begin') next.begin = add(next.begin)
  else if (address.role === 'end') next.end = add(next.end)
  else {
    const slot = { ...(next.middles![address.ordinal] ?? {}) }
    slot[address.side] = add(slot[address.side])
    next.middles![address.ordinal] = slot
  }
  store(score, id, next)
  return true
}

/**
 * Drop ONE break end's nudge, keeping the others'.
 * @returns false when that end carries none (a stale-count middle included), so the key falls through.
 */
export function resetHairpinBreakEndOffset(
  score: Score,
  id: string,
  address: HairpinBreakEndAddress,
  spanCount: number,
): boolean {
  const prev = hairpinBreakEndOffsetOverrideOf(score, id)
  if (!prev || !getHairpinById(score, id)) return false
  const fresh = prev.spanCount === spanCount
  const authored = address.role === 'middle'
    ? (fresh ? prev.middles?.[address.ordinal]?.[address.side] : undefined)
    : address.role === 'begin' ? prev.begin : prev.end
  if (!authored) return false

  const next = rebuilt(prev, spanCount)
  if (address.role === 'begin') delete next.begin
  else if (address.role === 'end') delete next.end
  else {
    const slot = { ...(next.middles![address.ordinal] ?? {}) }
    delete slot[address.side]
    if (slot.left || slot.right) next.middles![address.ordinal] = slot
    else delete next.middles![address.ordinal]
  }
  store(score, id, next)
  return true
}

/**
 * ⭐ **Move ONE PIECE whole** by a staff-space delta, accumulating — both of its ends by the same
 * amount, every other piece untouched (his report, 2026-12-29). See the override's `move`.
 * @returns true if the hairpin exists.
 */
export function setHairpinPieceMove(
  score: Score,
  id: string,
  piece: HairpinPieceAddress,
  dx: number, dy: number,
  spanCount: number,
): boolean {
  if (!getHairpinById(score, id)) return false
  const next = rebuilt(hairpinBreakEndOffsetOverrideOf(score, id), spanCount)
  const move = next.move!
  const add = (base: Offset | undefined): Offset => ({ x: (base?.x ?? 0) + dx, y: (base?.y ?? 0) + dy })
  if (piece.role === 'begin') move.begin = add(move.begin)
  else if (piece.role === 'end') move.end = add(move.end)
  else move.middles![piece.ordinal] = add(move.middles![piece.ordinal])
  store(score, id, next)
  return true
}

/** Drop ONE piece's whole move. @returns false when it carries none, so the key falls through. */
export function resetHairpinPieceMove(
  score: Score,
  id: string,
  piece: HairpinPieceAddress,
  spanCount: number,
): boolean {
  const prev = hairpinBreakEndOffsetOverrideOf(score, id)
  if (!prev || !getHairpinById(score, id)) return false
  const fresh = prev.spanCount === spanCount
  const authored = piece.role === 'middle'
    ? (fresh ? prev.move?.middles?.[piece.ordinal] : undefined)
    : piece.role === 'begin' ? prev.move?.begin : prev.move?.end
  if (!authored) return false
  const next = rebuilt(prev, spanCount)
  if (piece.role === 'begin') delete next.move!.begin
  else if (piece.role === 'end') delete next.move!.end
  else delete next.move!.middles![piece.ordinal]
  store(score, id, next)
  return true
}
