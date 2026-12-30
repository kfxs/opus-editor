// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { bus } from '@/bus'
import type { InspectedOf } from '@/interactions/state/inspectedElement'
import { lyricSyllableRows } from './lyricSyllable'

/** Subject: `./lyricSyllable` — the two offset boxes of a selected syllable. */
const syllable = (over: object = {}) => ({
  kind: 'lyricSyllable', data: { id: 's1', line: 1, text: 'glo' }, overrides: [], ...over,
}) as unknown as InspectedOf<'lyricSyllable'>

describe('lyricSyllableRows', () => {
  it('⭐ shows where the arrows left it, across and down, and publishes both when one is typed', () => {
    const [row] = lyricSyllableRows(syllable({ overrides: [{ kind: 'lyricOffset', x: 0.5, y: -1 }] }))
    const [x, y] = [...row.querySelectorAll('input')]
    expect([x.value, y.value].map(Number)).toEqual([0.5, -1])
    const sent: object[] = []
    const stop = bus.lyricOffset.onSet(r => sent.push(r))
    y.value = '2'
    y.dispatchEvent(new Event('change', { bubbles: true }))
    stop()
    expect(sent).toEqual([{ id: 's1', x: 0.5, y: 2 }])
  })

  it('nothing for a syllable that is gone', () => {
    expect(lyricSyllableRows(syllable({ data: { id: 's1', missing: true } }))).toEqual([])
  })
})
