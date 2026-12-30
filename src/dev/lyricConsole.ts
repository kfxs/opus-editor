/**
 * `__lyrics.gap(…)` — the least room between two sung syllables (`engine/layout/lyricGap`); `__lyrics.hyphens(…)` — how
 * many hyphens and where (`engrave/marks/lyricHyphenPlaces`). Default = Gould; an unknown name is refused.
 */
import { dbg } from '@/utils/debug'
import {
  LYRIC_GAP_RULES, armedLyricGap, lyricGapSettings, resetLyricGapRule, setLyricEvenness, setLyricGapRule, type LyricGapRuleName,
} from '@/engine/layout/lyricGap'

import { LYRIC_HYPHEN_RULES, type LyricHyphenRuleName } from '@/engine/engrave/marks/lyricHyphenPlaces'
import { armedLyricHyphens, lyricHyphenRuleName, resetLyricHyphenRule, setLyricHyphenRule } from '@/engine/rendering/marks/lyrics/lyricHyphenRule'

export interface LyricConsole {
  /** Arm a row and re-render; answers what is armed afterwards. */
  gap: (rule: LyricGapRuleName) => LyricGapRuleName
  /** How much wider a pushed gap may be than its equal neighbours: 1 = equal, `'off'` = leave them. */
  even: (ratio: number | 'off') => void
  /** Arm a row of hyphen places and re-render. */
  hyphens: (rule: LyricHyphenRuleName) => LyricHyphenRuleName
  /** Both tables, the armed rows marked. */
  dump: () => void
  /** Back to the default. */
  reset: () => LyricGapRuleName
}

export function lyricConsole(render: () => void): LyricConsole {
  const NAMES = Object.keys(LYRIC_GAP_RULES) as LyricGapRuleName[]
  const show = (): LyricGapRuleName => {
    render()
    const { word, hyphen, even, source } = armedLyricGap()
    dbg(`[lyrics] gap armed:${lyricGapSettings().rule} — words ${word} sp · inside a word ${hyphen} sp · evenness ${even ?? 'off'} · ${source}`)
    return lyricGapSettings().rule
  }
  return {
    gap: (rule) => {
      if (setLyricGapRule(rule)) return show()
      dbg(`[lyrics] ⛔ no such row: ${rule} — try ${NAMES.map(n => `'${n}'`).join(', ')}`)
      return lyricGapSettings().rule
    },
    even: (ratio) => {
      if (setLyricEvenness(ratio === 'off' ? null : ratio)) show()
      else dbg("[lyrics] ⛔ evenness is 1 or more (1 = equal), or 'off'")
    },
    hyphens: (rule) => {
      if (setLyricHyphenRule(rule)) {
        render()
        const { every, clear, source } = armedLyricHyphens()
        dbg(`[lyrics] hyphens armed:${rule} — one per ${every} sp · ${clear === null ? 'under the notes too' : `${clear} sp clear of a head`} · ${source}`)
      } else dbg(`[lyrics] ⛔ no such row: ${rule} — try ${Object.keys(LYRIC_HYPHEN_RULES).map(n => `'${n}'`).join(', ')}`)
      return lyricHyphenRuleName()
    },
    dump: () => {
      const armed = lyricGapSettings().rule
      console.table(Object.fromEntries(NAMES.map(n => [`${n}${n === armed ? ' ◀' : ''}`, LYRIC_GAP_RULES[n]])))
      console.table(Object.fromEntries(Object.entries(LYRIC_HYPHEN_RULES).map(([n, row]) => [`${n}${n === lyricHyphenRuleName() ? ' ◀' : ''}`, row])))
    },
    reset: () => {
      resetLyricGapRule()
      resetLyricHyphenRule()
      return show()
    },
  }
}
