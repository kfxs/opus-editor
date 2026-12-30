/**
 * ⭐ **WHICH BARLINE THE SELECTION MEANS**, as the bar that line ENDS — the one address the bar-width and
 * barline-gap nudges (`controllers/shortcutWiring`) and the line break (`../stamps/lineBreakKey`) share.
 */
import { selectedOf, type EditorState } from './EditorState'

/**
 * A `barline` selection already IS that measure. ⭐ A `repeatStart` selection names the same line from the
 * other side: the `|:` opening bar *M* stands on the line that ends bar *M−1*. Every gesture here acts on
 * the LINE, not on the sign drawn on it, so both selections must reach it — otherwise clicking the special
 * barline (which since 2026-08-26 selects the SIGN, `ELEMENT_HIT_ORDER`) would silently cost the nudge.
 *
 * ⛔ Undefined for the `|:` that opens bar 1: there is no bar 0, so that sign stands on no line.
 */
export function selectedLineMeasure(state: EditorState): number | undefined {
  const line = selectedOf(state, 'barline')
  if (line) return line.measure
  const openRepeat = selectedOf(state, 'repeatStart')
  return openRepeat && openRepeat.measure > 1 ? openRepeat.measure - 1 : undefined
}

/** The bar a line break would come after: the selected line's, or the LAST of the selected bars. */
export function lineBreakMeasure(state: EditorState): number | undefined {
  const bars = selectedOf(state, 'measureRange')
  return bars ? Math.max(bars.anchor, bars.focus) : selectedLineMeasure(state)
}
