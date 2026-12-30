import { afterEach, expect, it } from 'vitest'
import { LYRIC_HYPHEN_RULES } from '@/engine/engrave/marks/lyricHyphenPlaces'
import { armedLyricHyphens, resetLyricHyphenRule, setLyricHyphenRule } from './lyricHyphenRule'

afterEach(resetLyricHyphenRule)

it('⭐ ships Gould (his call); a row can be armed; ⛔ an unknown name is refused', () => {
  expect(armedLyricHyphens()).toBe(LYRIC_HYPHEN_RULES.gould)
  expect(setLyricHyphenRule('musescore')).toBe(true)
  expect(setLyricHyphenRule('toString' as never)).toBe(false)
  expect(armedLyricHyphens()).toBe(LYRIC_HYPHEN_RULES.musescore)
})
