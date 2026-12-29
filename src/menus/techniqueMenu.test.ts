import { describe, it, expect, vi } from 'vitest'
import { buildTechniqueMenu, techniqueSymbolKeys, ACCIDENTALS, NOTES } from './techniqueMenu'
import type { MenuItem } from './MenuItem'

const leaves = (items: MenuItem[]) =>
  items.filter((i): i is Extract<MenuItem, { onSelect: () => void }> => 'onSelect' in i)

/** Subject: `./techniqueMenu` — his screenshot's words, then the symbols, every row placing exactly its label. */
describe('buildTechniqueMenu', () => {
  it('⭐ column 1 is his screenshot\'s words, in order, set ROMAN', () => {
    const items = buildTechniqueMenu({ text: () => {}, symbol: () => {} })
    const firstBreak = items.findIndex(i => 'columnBreak' in i)
    const words = leaves(items.slice(0, firstBreak))
    expect(words.map(w => w.label)).toEqual([
      'arco', 'con sord.', 'div.', 'divisi', 'l.v.', 'mute', 'nat.', 'open', 'pizz.',
      'senza sord.', 'solo', 'sul pont.', 'sul tasto', 'tre corde', 'tremolo', 'tutti', 'una corda',
    ])
    expect(words.every(w => w.labelFont === 'roman')).toBe(true)
    expect(items.filter(i => 'columnBreak' in i)).toHaveLength(2) // three columns
  })

  it('every row puts its OWN label at the caret — a word as TEXT, a symbol through the CHIP door', () => {
    const text = vi.fn()
    const symbol = vi.fn()
    for (const row of leaves(buildTechniqueMenu({ text, symbol }))) {
      text.mockClear()
      symbol.mockClear()
      row.onSelect()
      if (row.labelFont === 'roman') expect(text).toHaveBeenCalledWith(row.label)
      else expect(symbol).toHaveBeenCalledWith(row.label)
    }
  })

  it('the screenshot\'s keys: ♮ ♯ ♭ on Ctrl+Num 7/8/9, the note values on Ctrl+Num 1–6', () => {
    expect(ACCIDENTALS.slice(0, 3).map(a => a.code)).toEqual(['Numpad7', 'Numpad8', 'Numpad9'])
    expect(NOTES.slice(0, 6).map(n => n.code)).toEqual(['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6'])
  })

  it('⛔ no two bound symbols share a key — and the label shows the key that is bound', () => {
    const keys = techniqueSymbolKeys()
    const ids = keys.map(k => `${k.alt ? 'alt+' : ''}${k.code ?? k.key}`)
    expect(new Set(ids).size).toBe(ids.length)
    expect(keys.every(k => !!k.shortcut)).toBe(true)
  })
})
