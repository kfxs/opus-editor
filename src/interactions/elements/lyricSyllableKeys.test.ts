/** Subject: `./lyricSyllableKeys` — arrows nudge, `Ctrl+Shift+←/→` changes note; a refusal draws nothing. */
import { it, expect, vi } from 'vitest'
import { LYRIC_SYLLABLE_KEYS } from './lyricSyllableKeys'

it.each([true, false])('draws only what the engine did (%s)', did => {
  const lyric = { nudge: vi.fn(() => did), move: vi.fn(() => did), reset: vi.fn(() => did) }
  const render = vi.fn()
  const ctx = { engine: { lyric }, render } as never
  const mark = { kind: 'lyricSyllable', id: 's' } as const
  expect(LYRIC_SYLLABLE_KEYS.nudge!(ctx, mark, 0.25, 0)).toBe(did)
  expect(LYRIC_SYLLABLE_KEYS.reanchor!(ctx, mark, -1)).toBe(did)
  expect(LYRIC_SYLLABLE_KEYS.reset!(ctx, mark)).toBe(did)
  expect(lyric.nudge).toHaveBeenCalledWith('s', 0.25, 0)
  expect(lyric.move).toHaveBeenCalledWith('s', -1)
  expect(render).toHaveBeenCalledTimes(did ? 3 : 0)
})
