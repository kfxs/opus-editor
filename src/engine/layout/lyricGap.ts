/**
 * ⭐ **THE LEAST ROOM BETWEEN TWO SUNG SYLLABLES — a TABLE OF ROWS, one armed** (his ask, 2026-12-30: *"presets
 * for the hyphens measure so we can try"*). Default `gould`, HIS call the same day after seeing the
 * others: her gaps alone left the quaver groups uneven, LilyPond's set the syllables too close. Read by
 * `./lyricRoom`; tried with `__lyrics.gap(…)`.
 *
 * ⚠️ `word` and `hyphen` are EDGE TO EDGE between LETTERS, in staff spaces. `hyphen` includes the hyphen itself. A bigger
 * one makes equal notes stand unequally: a syllable that `continues` pushes its next note further than a word
 * that ends (*com-ba* against *te co*) — what `even` answers. No book gives a number or asks for equality; Gould p. 440 asks for as
 * little distortion as possible, and her recommended plate still has equal notes 5.5–6.5 sp apart.
 *
 * 🚨 A WIDTH: {@link lyricGapGeneration} is in `widthRowGenerations`.
 */
export interface LyricGapRule {
  /** Between two words. */
  word: number
  /** Between two syllables of one word, hyphen included. */
  hyphen: number
  /**
   * How much wider a gap pushed by a word may be than its EQUAL neighbours (`./lyricEvenness`); 1 = the same, null =
   * they are left where they are. Tried on its own with `__lyrics.even(…)`.
   */
  even: number | null
  source: string
}

export const LYRIC_GAP_RULES = {
  /** `hyphen`: 33 of her hyphens MEASURED — 1.1 at the tightest, mostly 1.2–1.8. 1.4 = the hyphen with half its length
   *  clear either side, about where HE set *com-ba* by hand (2026-12-30: "so there is air"). */
  gould: { word: 0.5, hyphen: 1.4, even: 1.2, source: 'Gould pp. 435–451, her plates MEASURED: inside a word 1.1 at the tightest, mostly 1.2–1.8; tightest words ≈ 0.5; six equal notes 1.19 apart at most (p. 440)' },
  /** ⚠️ 0.1 cannot hold a hyphen: LilyPond drops the hyphen where the notes leave no more than that. */
  lilypond: { word: 0.45, hyphen: 0.1, even: null, source: 'LilyPond define-grobs.scm — LyricSpace / LyricHyphen minimum-distance' },
  musescore: { word: 0.25, hyphen: 0.5, even: null, source: 'MuseScore lyricsMinDistance; lyricsDashMinLength 0.4 + 2 × lyricsDashPad 0.05' },
  /** ⚠️ The hyphen is twice its glyph's width, so it depends on the face: 1.5 is a Times-like one (a third of an em). */
  verovio: { word: 0.6, hyphen: 1.5, even: null, source: 'Verovio syl.cpp CalcConnectorSpacing — lyricWordSpace; 2 × hyphen width (≈)' },
} as const satisfies Record<string, LyricGapRule>

export type LyricGapRuleName = keyof typeof LYRIC_GAP_RULES

export const ACTIVE_LYRIC_GAP_RULE: LyricGapRuleName = 'gould'

/** `even` set by hand over the row's own; undefined = the row's. */
const state: { rule: LyricGapRuleName; even?: number | null; generation: number } = { rule: ACTIVE_LYRIC_GAP_RULE, generation: 0 }

export function armedLyricGap(): LyricGapRule {
  const row = LYRIC_GAP_RULES[state.rule]
  return state.even === undefined ? row : { ...row, even: state.even }
}

export function lyricGapSettings(): { rule: LyricGapRuleName; even?: number | null; generation: number } {
  return { ...state }
}

export function lyricGapGeneration(): number {
  return state.generation
}

/** Arm a row; an unknown name is refused. */
export function setLyricGapRule(rule: LyricGapRuleName): boolean {
  if (!(rule in LYRIC_GAP_RULES)) return false
  state.rule = rule
  state.even = undefined
  state.generation++
  return true
}

/** Set the evenness alone, over the armed row's; null = off. Less than 1 means nothing and is refused. */
export function setLyricEvenness(even: number | null): boolean {
  if (even !== null && !(Number.isFinite(even) && even >= 1)) return false
  state.even = even
  state.generation++
  return true
}

export function resetLyricGapRule(): void {
  state.rule = ACTIVE_LYRIC_GAP_RULE
  state.even = undefined
  state.generation++
}
