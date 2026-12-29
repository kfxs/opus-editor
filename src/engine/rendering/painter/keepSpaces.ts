/**
 * ⭐ **SPACES SVG CANNOT SWALLOW** — for any mark drawn as several text RUNS laid end to end (a tempo mark,
 * technique text with a symbol inside it). Moved here from `marks/tempo/TempoLayout` when technique text
 * became its second user (docs/plans/technique-text-plan.md T3).
 */

/**
 * A run is a fragment of the mark — `'Moderato '`, `' = 112'` — so its spaces are at the EDGES,
 * and SVG collapses leading/trailing whitespace in a `<text>` node. The word then paints hard
 * against the ♩ and the ♩ hard against the `=`, even though the layout advanced past the space
 * (our width is measured WITH it) — the mark looked right in the editor and wrong on the page.
 *
 * `xml:space="preserve"` is the documented cure and it did NOT work here, so we sidestep the
 * renderer's whitespace rules entirely: a non-breaking space is not whitespace to collapse. It is
 * the same width as the space it replaces, and the string on the page is unaffected — this is a
 * RENDER-time substitution only, never stored (the model keeps the plain spaces you typed).
 */
export function keepSpaces(text: string): string {
  return text.replace(/ /g, '\u00A0') // U+00A0 NO-BREAK SPACE
}
