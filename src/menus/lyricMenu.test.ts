import { describe, it, expect, vi } from 'vitest'
import { buildLyricMenu } from './lyricMenu'
import type { MenuItem } from './MenuItem'

type Leaf = Extract<MenuItem, { onSelect: () => void }>
const leaves = (items: MenuItem[]): Leaf[] =>
  items.flatMap(i => ('items' in i ? leaves(i.items) : 'onSelect' in i ? [i] : []))

/** Subject: `./lyricMenu` — the signs a lyric may need and a keyboard may not have. */
describe('buildLyricMenu', () => {
  it('⭐ every sign places its own label, one character', () => {
    const insert = vi.fn()
    const signs = leaves(buildLyricMenu(insert)).filter(l => l.labelFont === 'roman')
    for (const sign of signs) {
      insert.mockClear()
      sign.onSelect()
      expect(insert).toHaveBeenCalledWith(sign.label)
      expect([...(sign.label as string)]).toHaveLength(1)
    }
    const all = signs.map(s => s.label).join('')
    for (const wanted of 'éèêëàâçîïôœùûüÿñäößæøÉÈÀÇŒŸÑÄÖÜ„“‚‘«»”’–—…¡¿') expect(all, wanted).toContain(wanted)
  })

  it('the three keyed rows place what the keys do: the tie, a space that stays, a hyphen that stays', () => {
    const insert = vi.fn()
    leaves(buildLyricMenu(insert)).filter(l => l.shortcut).forEach(l => l.onSelect())
    expect(insert.mock.calls.map(c => c[0])).toEqual(['\u203F', '\u00A0', '-'])
  })

  it('no letter column is longer than eight rows', () => {
    for (const item of buildLyricMenu(() => {})) {
      if (!('items' in item)) continue
      let run = 0
      for (const row of item.items) expect(run = 'columnBreak' in row ? 0 : run + 1).toBeLessThanOrEqual(8)
    }
  })
})
