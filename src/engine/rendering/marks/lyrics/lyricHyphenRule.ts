/**
 * Which row of `engrave/marks/lyricHyphenPlaces` is ARMED — tried with `__lyrics.hyphens(…)`. Only WHERE hyphens are
 * drawn: they are redrawn every render and take no room, so ⛔ this is not a width.
 */
import { LYRIC_HYPHEN_RULES, type LyricHyphenRule, type LyricHyphenRuleName } from '@/engine/engrave/marks/lyricHyphenPlaces'

/** HIS call, 2026-12-30. */
export const ACTIVE_LYRIC_HYPHEN_RULE: LyricHyphenRuleName = 'gould'

let armed: LyricHyphenRuleName = ACTIVE_LYRIC_HYPHEN_RULE

export const lyricHyphenRuleName = (): LyricHyphenRuleName => armed
export const armedLyricHyphens = (): LyricHyphenRule => LYRIC_HYPHEN_RULES[armed]

/** Arm a row; an unknown name is refused. */
export function setLyricHyphenRule(rule: LyricHyphenRuleName): boolean {
  if (!Object.keys(LYRIC_HYPHEN_RULES).includes(rule)) return false
  armed = rule
  return true
}

export function resetLyricHyphenRule(): void {
  armed = ACTIVE_LYRIC_HYPHEN_RULE
}
