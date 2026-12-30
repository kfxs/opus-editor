import { afterEach, describe, expect, it } from 'vitest'
import {
  LYRIC_GAP_RULES, armedLyricGap, lyricGapGeneration, resetLyricGapRule, setLyricEvenness, setLyricGapRule,
} from './lyricGap'
import { widthRowGenerations } from './widthRowGenerations'

afterEach(() => resetLyricGapRule())

describe('the rows between two syllables', () => {
  it('⭐ ships Gould with the evenness (his call), and every row says where it comes from', () => {
    expect(armedLyricGap()).toBe(LYRIC_GAP_RULES.gould)
    expect(armedLyricGap().even).toBe(1.2)
    for (const row of Object.values(LYRIC_GAP_RULES)) expect(row.source.length).toBeGreaterThan(10)
  })

  it('⭐ arming a row is a new WIDTH', () => {
    const [before, keys] = [lyricGapGeneration(), widthRowGenerations().join()]
    expect(setLyricGapRule('lilypond')).toBe(true)
    expect(armedLyricGap().hyphen).toBe(0.1)
    expect(lyricGapGeneration()).toBe(before + 1)
    expect(widthRowGenerations().join()).not.toBe(keys)
  })

  it('⛔ an unknown name is refused', () => {
    expect(setLyricGapRule('nobody' as never)).toBe(false)
    expect(armedLyricGap()).toBe(LYRIC_GAP_RULES.gould)
  })

  it('⭐ the evenness alone, over the row; arming a row takes the row\'s own back', () => {
    const before = lyricGapGeneration()
    expect(setLyricEvenness(null)).toBe(true)
    expect(armedLyricGap()).toEqual({ ...LYRIC_GAP_RULES.gould, even: null })
    expect(lyricGapGeneration()).toBe(before + 1)
    for (const bad of [0.9, 0, NaN, Infinity]) expect(setLyricEvenness(bad)).toBe(false)
    setLyricGapRule('gould')
    expect(armedLyricGap().even).toBe(1.2)
  })
})
