/**
 * ⭐ **DRAG ONE FRAGMENT OF A SPLIT HAIRPIN** — his report, 2026-12-29: *"i select just a fragment and
 * i'm moving it but it moves the whole hairpin"*. A press on a fragment of a wedge cut across a system
 * break picks THAT piece (`../elements/hairpin`), and this drag moves it whole — both its ends — with
 * the other pieces left where they are (`models/hairpinBreakOps.setHairpinPieceMove`).
 *
 * ⭐ A free move on the page, the break squares' kind of edit: no walk, no staff jump, no re-anchor —
 * a piece is APPEARANCE, and its music (which notes the wedge covers) is the whole wedge's. One undo
 * for the gesture, recorded on the drop.
 */
import type { HairpinPieceAddress } from '@/types/music'
import { hairpinStaffSpacePx } from '../elements/hairpinHandles'
import { beginBodyDrag, type BodyDragSpec } from './bodyDrag'
import type { DragHost, Gesture } from './gesture'

export function beginHairpinPieceDrag(
  host: DragHost, id: string, piece: HairpinPieceAddress, spanCount: number, x: number, y: number,
): Gesture | null {
  const engine = host.getEngine()
  const spacePx = engine && hairpinStaffSpacePx(engine.getElementRegistry(), id)
  if (!engine || !spacePx) return null
  const spec: BodyDragSpec = {
    kind: 'hairpinPiece',
    family: 'hairpin',
    label: 'Hairpin piece',
    step(engine, wedge, _cursorX, dxPx, dyPx) {
      const moved = engine.hairpin.previewHairpinPiece(wedge, piece, dxPx / spacePx, dyPx / spacePx, spanCount)
      return { moved, jumped: false }
    },
    commit: engine => engine.hairpin.commitHairpinPieceDrag(),
  }
  return beginBodyDrag(host, spec, id, { x, y })
}
