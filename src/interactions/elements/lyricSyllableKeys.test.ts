/** Subject: `./lyricSyllableKeys` — `←/→` go to the neighbour, `Ctrl` nudges, `Ctrl+Shift` changes note; a refusal draws nothing. */
import { it, expect, vi } from 'vitest'
import { LYRIC_SYLLABLE_KEYS } from './lyricSyllableKeys'

it.each([true, false])('draws only what the engine did (%s)', did => {
  const lyric = { nudge: vi.fn(() => did), move: vi.fn(() => did), reset: vi.fn(() => did) }
  const render = vi.fn()
  const ctx = { engine: { lyric }, render } as never
  const mark = { kind: 'lyricSyllable', id: 's' } as const
  expect(LYRIC_SYLLABLE_KEYS.nudge!(ctx, mark, 1, 0)).toBe(did)
  expect(LYRIC_SYLLABLE_KEYS.reanchor!(ctx, mark, -1)).toBe(did)
  expect(LYRIC_SYLLABLE_KEYS.reset!(ctx, mark)).toBe(did)
  expect(lyric.nudge).toHaveBeenCalledWith('s', 0.25, 0)
  expect(lyric.move).toHaveBeenCalledWith('s', -1)
  expect(render).toHaveBeenCalledTimes(did ? 3 : 0)
})

it('⭐ `←/→` select the neighbour and scroll to it; past the last word the key is taken and nothing happens', () => {
  const neighbour = vi.fn((): object | null => ({ id: 'ri', noteId: 'n2' }))
  const state = { selectedElement: null as unknown }
  const reveal = vi.fn()
  const ctx = { engine: { lyric: { neighbour } }, state, reveal, render: vi.fn() } as never
  expect(LYRIC_SYLLABLE_KEYS.step!(ctx, { kind: 'lyricSyllable', id: 'glo' }, 1)).toBe(true)
  expect(neighbour).toHaveBeenCalledWith('glo', 1)
  expect(state.selectedElement).toEqual({ kind: 'lyricSyllable', id: 'ri' })
  expect(reveal).toHaveBeenCalledWith('n2')
  neighbour.mockReturnValueOnce(null)
  expect(LYRIC_SYLLABLE_KEYS.step!(ctx, { kind: 'lyricSyllable', id: 'ri' }, 1)).toBe(true)
  expect(state.selectedElement).toEqual({ kind: 'lyricSyllable', id: 'ri' })
})
