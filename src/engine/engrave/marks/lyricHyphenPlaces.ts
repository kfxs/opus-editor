/**
 * ⭐ **HOW MANY HYPHENS A GAP TAKES, AND WHERE EACH STANDS** — a TABLE OF ROWS, one armed (his ask, 2026-12-30:
 * *"presets for this too and make gould default"*). Pure, in staff spaces. Which row is armed:
 * `rendering/marks/lyrics/lyricHyphenRule`; what ONE hyphen looks like: `./lyricConnectors`.
 *
 * ⭐ The count comes from the DISTANCE, ⛔ never from the number of notes: no book and no engine counts notes
 * (Gould p. 449: 4 notes and 4 hyphens, 7 notes and 6, 4 notes and 2).
 */
export interface LyricHyphenRule {
  /** One hyphen for about this much gap. */
  every: number
  /** How a part of a share counts. There is always one hyphen where one fits. */
  count: 'nearest' | 'up' | 'down'
  /** `even`: the gap is shared out equally. `fixed`: always `every` apart, the row centred. */
  spread: 'even' | 'fixed'
  /** ⭐ Kept from standing under a notehead, by this much at least: it would look like a tenuto line. null = not. */
  clear: number | null
  source: string
}

export const LYRIC_HYPHEN_RULES = {
  gould: { every: 6, count: 'nearest', spread: 'even', clear: 0.3, source: 'Gould pp. 439, 448–449: "regular intervals", "avoid positioning a hyphen directly below a note" (Stone p. 301 too). MEASURED: 5.3–6.3 apart; beside a head by 0.1 at the least, then 0.6' },
  lilypond: { every: 10, count: 'nearest', spread: 'fixed', clear: null, source: 'LilyPond define-grobs.scm LyricHyphen dash-period; lyric-hyphen.cc' },
  musescore: { every: 16, count: 'up', spread: 'even', clear: null, source: 'MuseScore lyricsDashMaxDistance, lyricsDashFirstAndLastGapAreHalf; lyricslayout.cpp' },
  verovio: { every: 6.7, count: 'down', spread: 'fixed', clear: null, source: 'Verovio view_control.cpp dashSpace' },
} as const satisfies Record<string, LyricHyphenRule>

export type LyricHyphenRuleName = keyof typeof LYRIC_HYPHEN_RULES

/** A notehead's ink, left to right. */
export interface HeadSpan { left: number; right: number }

/** The places tried for each hyphen are this far apart. */
const STEP = 0.1
/** How far a hyphen may leave its regular place, as a part of the interval: two never meet. */
const REACH = 0.45
/**
 * One hyphen FEWER is taken when the row is evener by this much (`Row.uneven`: the typical error, as a part of the
 * interval)… ⛔ Never one more: "sparingly" (Stone p. 301).
 */
const EVENER = 0.1
/** …and no hyphen then stands for more than this many times `every`: Gould's one hyphen in 8.5. */
const SPARSEST = 1.42

interface Row { places: number[]; uneven: number }

/**
 * The middles of the hyphens between `left` and `right`, each `length` long and `air` clear of both ends.
 *
 * ⭐ With heads to keep clear of: of all the places that are clear, those that leave the distances — between hyphens,
 * and the half ones at the ends — the most EQUAL. Equal notes may allow only every one or every second gap between
 * them; one hyphen fewer is then what is regular. ⛔ A hyphen with nowhere to go stays where it was.
 */
export function hyphenPlaces(
  rule: LyricHyphenRule, left: number, right: number, length: number, air: number, heads: readonly HeadSpan[] = [],
): number[] {
  const gap = right - left
  const round = { nearest: Math.round, up: Math.ceil, down: Math.floor }[rule.count]
  const count = Math.max(1, round(gap / rule.every))
  const regular = (n: number, interval: number): number[] =>
    Array.from({ length: n }, (_, i) => (left + right) / 2 + (i - (n - 1) / 2) * interval)
  const plain = regular(count, rule.spread === 'even' ? gap / count : rule.every)
  if (rule.clear === null) return plain

  const reach = length / 2 + rule.clear
  // ⚠️ A place worked out as exactly clear must read as clear.
  const caught = (x: number): boolean => heads.some(h => x > h.left - reach + 1e-6 && x < h.right + reach - 1e-6)
  if (!plain.some(caught)) return plain
  const edges = heads.flatMap(h => [h.left - reach, h.right + reach])
  const inside = (x: number): boolean => x >= left + air + length / 2 - 1e-6 && x <= right - air - length / 2 + 1e-6

  const rowOf = (n: number): Row | undefined => {
    const interval = gap / n
    const far = n === 1 ? gap / 2 : interval * REACH
    const choices = regular(n, interval).map(x => {
      const steps = Math.floor(far / STEP)
      const tried = [...Array.from({ length: 2 * steps + 1 }, (_, i) => x + (i - steps) * STEP), ...edges.filter(e => Math.abs(e - x) <= far)]
      return tried.filter(to => inside(to) && !caught(to))
    })
    return choices.some(c => !c.length) ? undefined : evenest(choices, left, right, interval)
  }
  const best = rowOf(count)
  const fewer = count > 1 && gap / (count - 1) <= rule.every * SPARSEST ? rowOf(count - 1) : undefined
  if (fewer && (!best || fewer.uneven < best.uneven - EVENER)) return fewer.places
  return best?.places ?? plain
}

/** One place out of each hyphen's `choices`, the distances as near `interval` as they can be — hyphen by hyphen. */
function evenest(choices: number[][], left: number, right: number, interval: number): Row {
  const off = (distance: number, wanted: number): number => ((distance - wanted) / interval) ** 2
  let ways = choices[0].map(x => ({ places: [x], sum: off(x - left, interval / 2) }))
  for (const next of choices.slice(1)) {
    ways = next.map(x => {
      const from = ways.map(w => ({ w, sum: w.sum + off(x - w.places[w.places.length - 1], interval) }))
        .reduce((a, b) => (b.sum < a.sum ? b : a))
      return { places: [...from.w.places, x], sum: from.sum }
    })
  }
  const done = ways.map(w => ({ ...w, sum: w.sum + off(right - w.places[w.places.length - 1], interval / 2) }))
    .reduce((a, b) => (b.sum < a.sum ? b : a))
  return { places: done.places, uneven: Math.sqrt(done.sum / (choices.length + 1)) }
}
