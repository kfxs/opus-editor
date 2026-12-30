/**
 * `__lyrics.gap(…)` — the least room between two sung syllables, armed from the console
 * (`engine/layout/lyricGap`). Default = Gould; an unknown name is refused and says what exists.
 */
import { dbg } from '@/utils/debug'
import {
  LYRIC_GAP_RULES, armedLyricGap, lyricGapSettings, resetLyricGapRule, setLyricEvenness, setLyricGapRule, type LyricGapRuleName,
} from '@/engine/layout/lyricGap'

export interface LyricConsole {
  /** Arm a row and re-render; answers what is armed afterwards. */
  gap: (rule: LyricGapRuleName) => LyricGapRuleName
  /** How much wider a pushed gap may be than its equal neighbours: 1 = equal, `'off'` = leave them. */
  even: (ratio: number | 'off') => void
  /** The table, the armed row marked. */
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
    dump: () => {
      const armed = lyricGapSettings().rule
      console.table(Object.fromEntries(NAMES.map(n => [`${n}${n === armed ? ' ◀' : ''}`, LYRIC_GAP_RULES[n]])))
    },
    reset: () => {
      resetLyricGapRule()
      return show()
    },
  }
}
