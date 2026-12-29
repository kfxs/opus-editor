/**
 * A HAIRPIN — the crescendo / diminuendo wedge. Hit-tested against its drawn OUTLINE, the slur's
 * rule and for the slur's reason: the bbox of a wedge spanning four bars is a wide flat rectangle
 * sitting under all of them, and selecting a hairpin by clicking anywhere in that band would steal
 * presses from every note above it.
 *
 * ⚠️ A wedge split across a system break registers ONE ENTRY PER FRAGMENT, each carrying the same
 * hairpin id. That is what makes either half clickable, and it is why the search below is a `find`
 * over all of them rather than a lookup: the id is the answer, whichever piece was hit.
 */
import { dbg } from '@/utils/debug'
import type { ClickableElementSpec } from './chain'
import { paintAnchorGuideLine } from './anchorGuideLine'
import { distToSegment } from './slur'
import { beginHairpinBodyDrag } from '../drags/hairpinBody'
import { beginHairpinPieceDrag } from '../drags/hairpinPiece'
import { HAIRPIN_KEYS } from './hairpinKeys'
import { selectedOf } from '../state/EditorState'
import { markSelectionColor } from '@/utils/selectionColors'
import { paintStroke } from './recolour'
import { paintEndpointHandles } from './endpointHandles'
import { hairpinBreakHandles, hairpinEndpointHandles, hairpinPieceAddress, sameBreakEnd } from './hairpinHandles'
import { handleHitBox, paintHandleSquare } from './handleSquare'

export const HAIRPIN_ELEMENT: ClickableElementSpec = {
  kind: 'hairpin',
  /** Select a wedge for edit or removal (hit-tested against its outline). */
  hit({ event, registry, x, y }, deps) {
    // The same pad as the slur's: a hairline is 0.16 staff spaces, far thinner than a pointer can
    // be aimed, so both arms carry a few px of grace. It also covers the wedge's INTERIOR, which is
    // never more than half an aperture (~0.66 spaces) from an arm.
    const pad = 7
    const hairpinAt = registry.getByType('hairpin').find(el => {
      const pts = el.points
      if (!pts || pts.length < 2) return false
      for (let i = 1; i < pts.length; i++) {
        if (distToSegment(x, y, pts[i - 1], pts[i]) <= pad) return true
      }
      return false
    }) ?? null
    if (!hairpinAt?.id) return false

    // ⭐ Click = select; drag = move the WHOLE wedge's ink (his ask, 2026-08-18). ⚠️ The BODY, so
    // nothing is armed by it and nothing needs to be: **something armed → that end, nothing armed →
    // the whole thing** is already the arrows' rule (`nudgeSelectedHairpin`), and this is the same
    // sentence with the mouse. A press on one of the SQUARES never reaches here — `armHairpinEndpointAt`
    // is a pre-step in `MouseController` and consumes it.
    // ⭐⭐ **A FRAGMENT OF A SPLIT WEDGE picks THAT PIECE** — his report, 2026-12-29: *"i select just a
    // fragment and i'm moving it but it moves the whole hairpin"*. So the drag and the arrows move
    // the piece alone (`../drags/hairpinPiece`, `hairpinKeys`). A wedge on one system is unchanged.
    const count = hairpinAt.hairpinPieceCount ?? 1
    if (count > 1 && hairpinAt.hairpinPiece !== undefined) {
      const piece = hairpinPieceAddress(hairpinAt.hairpinPiece, count)
      dbg(`✓ Hairpin piece selected | id:${hairpinAt.id} piece:${hairpinAt.hairpinPiece}/${count}`)
      return deps.pick(
        { kind: 'hairpin', id: hairpinAt.id, piece, spanCount: count },
        () => deps.arm(door => beginHairpinPieceDrag(door.host, hairpinAt.id!, piece, count, x, y), event),
      )
    }
    dbg(`✓ Hairpin selected | id:${hairpinAt.id}`)
    return deps.pick(
      { kind: 'hairpin', id: hairpinAt.id },
      () => deps.arm(door => beginHairpinBodyDrag(door.host, hairpinAt.id!, x, y), event),
    )
  },

  // Recoloured, plus the attachment guide (the fourth kind, 2026-08-17). ⭐ At the wedge's BEGINNING
  // only — his call, where MuseScore draws one line per END of a spanner: the extent is already
  // visible as ink, so what the guide adds is where the gesture is anchored.
  // …plus the two endpoint SQUARES, one per end of the wedge (his ask, 2026-08-17). Drawing only
  // for now — see `./hairpinHandles`, which owns where they sit.
  // ⚠️ The RECOLOUR is `ink` below and not here: a passage box can select this kind too, and the
  // ink has to paint for every selected one — not only for the one a click picked.
  highlight: ctx => {
    paintAnchorGuideLine(ctx)
    const selected = selectedOf(ctx.state, 'hairpin')
    if (!selected) return
    paintEndpointHandles(ctx, 'hairpin', selected, hairpinEndpointHandles(ctx.registry.getByType('hairpin'), selected.id))
    // ⭐ …and the ORANGE squares at each system break (2026-12-29) — the slur's open-join look and
    //   family: blue is a TRUE end, orange an end that exists only because of the layout.
    for (const handle of hairpinBreakHandles(ctx.registry.getByType('hairpin'), selected.id)) {
      const armed = sameBreakEnd(handle.address, selected.breakEnd)
      paintHandleSquare(ctx, handle, {
        className: armed ? 'hairpin-break-end-handle hairpin-break-end-handle--selected' : 'hairpin-break-end-handle',
        cursor: 'pointer',
        armed,
        tone: 'join',
      })
      ctx.registry.add({
        type: 'hairpin-break-end',
        hairpinId: selected.id,
        breakEnd: handle.address,
        breakSpanCount: handle.spanCount,
        bbox: handleHitBox(handle),
      })
    }
  },
  // ⭐ **In the colour its SCOPE says**: the element ink for a wedge governing the whole staff, that
  // voice's colour for one narrowed to a voice (`markSelectionColor`, P2 of
  // docs/plans/dynamic-voice-scope-plan.md) — a voice colour is for ink that BELONGS to one voice's notes.
  // The wedge is STROKED, never filled (two open polylines — see `HairpinRenderer`): setting `fill`
  // as well would paint the triangle the two arms enclose, which is not ink the score has.
  ink: (ctx, id) => {
    const group = ctx.engine.getHairpinSVGGroup(id)
    if (!group) return
    // ⭐ The WHOLE wedge lights even when one fragment is picked (his call, 2026-12-29): Delete removes
    //   the whole hairpin, so the ink must not promise less.
    paintStroke(ctx, group.querySelectorAll('path'), markSelectionColor(ctx.engine.getHairpinById(id) ?? {}))
  },
  keys: HAIRPIN_KEYS,
}
