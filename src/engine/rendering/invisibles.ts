/**
 * ⭐⭐ **THE INVISIBLES — what the editor shows that the paper never will**, and which of it is showing now
 * (Sibelius's *View ▸ Invisibles*; docs/how-it-works/invisibles.md).
 *
 * ⭐ One rule: **a kind switched off is drawn as if for PRINT.** So nothing here says what "off" looks like — the
 * print audience already does (`./hiddenElements`) — and nothing it covers ever takes or gives back room.
 *
 * ⚠️ VIEW state, never the score's: it changes ink and what a press can reach, ⛔ not one width.
 */
import type { RenderAudience } from './hiddenElements'

/** One row of the menu each. ⭐ A new hideable object joins `hiddenObjects`; a new layout icon, `layoutMarks`. */
export type InvisibleKind =
  /** The icons that say how the page was laid out by hand: the line break's arrow. */
  | 'layoutMarks'
  /** What the user HID and the editor keeps in gray: a rest, a barline. */
  | 'hiddenObjects'
  /** The dotted line from the selected mark to what it hangs off — drawn by the HIGHLIGHT layer
   *  (`interactions/elements/anchorGuideLine`), not by a render. */
  | 'attachmentLines'

export type Invisibles = Readonly<Record<InvisibleKind, boolean>>

/** The default: everything shows. */
export const ALL_INVISIBLES_SHOWN: Invisibles = { layoutMarks: true, hiddenObjects: true, attachmentLines: true }

export const INVISIBLE_KINDS = Object.keys(ALL_INVISIBLES_SHOWN) as InvisibleKind[]

/** Who this kind of ink is drawn for: the page's own audience, or paper once the kind is switched off. */
export function audienceFor(kind: InvisibleKind, audience: RenderAudience, shown: Invisibles): RenderAudience {
  return shown[kind] ? audience : 'print'
}
