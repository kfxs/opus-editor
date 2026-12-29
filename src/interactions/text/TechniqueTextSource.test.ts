// @vitest-environment jsdom
import { describe, it, expect, vi, type Mock } from 'vitest'
import { TechniqueTextSource, techniqueSymbolChipHtml } from './TechniqueTextSource'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { Score, TechniqueText } from '../../types/music'

/** A MusicEngine stand-in covering only what the source touches — the score it reads the words from, the
 *  four commands it may call, and the suppression hook. */
function makeEngine(mark: TechniqueText | null) {
  const score = { measures: [{ number: 1, slots: [], techniques: mark ? [mark] : undefined }] } as unknown as Score
  return {
    getScore: () => score,
    technique: { commitTyped: vi.fn(), discardTyped: vi.fn(), setText: vi.fn(), remove: vi.fn() },
    setSuppressedTextId: vi.fn(),
  }
}

const pizz: TechniqueText = { id: 't1', text: 'pizz.', beat: { num: 0, den: 1 } }

const sourceFor = (m: TechniqueText | null, isNew = false, seed?: string) => {
  const engine = makeEngine(m)
  const render: Mock<() => void> = vi.fn()
  // `() => null` for the canvas: the no-DOM path, which falls back to an empty rect and the fallback font.
  const source = new TechniqueTextSource('t1', isNew, engine as unknown as MusicEngine, () => null, render, () => 1, seed)
  return { engine, render, source }
}

/** Subject: `./TechniqueTextSource` — what the inline box seeds, what it writes, and what it removes. */
describe('TechniqueTextSource', () => {
  it('seeds the box with the words as printed — or BLANK for a new one (Alt+T)', () => {
    expect(sourceFor(pizz).source.getText()).toBe('pizz.')
    expect(sourceFor(pizz, true, '').source.getText()).toBe('')
    expect(sourceFor(pizz).source.kind).toBe('technique')
  })

  it("⭐ a NEW mark's first words commit as ONE entry with its placement", () => {
    const { engine, render, source } = sourceFor(pizz, true, '')
    source.commit('con sord.')
    expect(engine.technique.commitTyped).toHaveBeenCalledWith('t1', 'con sord.')
    expect(engine.technique.setText).not.toHaveBeenCalled()
    expect(render).toHaveBeenCalled()
  })

  it('an EXISTING mark is edited', () => {
    const { engine, source } = sourceFor(pizz)
    source.commit('arco')
    expect(engine.technique.setText).toHaveBeenCalledWith('t1', 'arco')
  })

  it('BLANK words remove the mark — a new one leaving no undo entry, an existing one undoably', () => {
    const fresh = sourceFor(pizz, true, '')
    fresh.source.commit('  ')
    expect(fresh.engine.technique.discardTyped).toHaveBeenCalledWith('t1')
    const old = sourceFor(pizz)
    old.source.commit('')
    expect(old.engine.technique.remove).toHaveBeenCalledWith('t1')
  })

  it('Escape takes a NEW mark away and leaves an existing one alone', () => {
    const fresh = sourceFor(pizz, true, '')
    fresh.source.cancel()
    expect(fresh.engine.technique.discardTyped).toHaveBeenCalledWith('t1')
    const old = sourceFor(pizz)
    old.source.cancel()
    expect(old.engine.technique.discardTyped).not.toHaveBeenCalled()
    expect(old.render).not.toHaveBeenCalled()
  })

  it('hides the engraved words through the ONE text seam while the box is open, and gives them back', () => {
    const { engine, render, source } = sourceFor(pizz)
    source.hideOriginal(true)
    source.hideOriginal(false)
    expect(engine.setSuppressedTextId.mock.calls).toEqual([['t1'], [null]])
    expect(render).toHaveBeenCalledTimes(2)
  })

  it('a mark deleted under the box: the commit writes nothing', () => {
    const { engine, render, source } = sourceFor(null)
    source.commit('arco')
    expect(engine.technique.setText).not.toHaveBeenCalled()
    expect(render).not.toHaveBeenCalled()
  })

  it('⭐ T3: a menu word goes in as TEXT; a symbol — from the menu or its key — as the SAME atomic chip', () => {
    const { source } = sourceFor(pizz)
    const text = vi.fn()
    const html = vi.fn()
    const rows = source.getContextMenu({ text, html })
    const pick = (label: string) => { const r = rows.find(x => 'label' in x && x.label === label); if (r && 'onSelect' in r) r.onSelect() }
    pick('arco')
    pick('\uED62')
    expect(text).toHaveBeenCalledWith('arco')
    expect(html).toHaveBeenCalledWith(techniqueSymbolChipHtml('\uED62'))
    const keys = source.getInsertions()
    expect(keys.find(k => k.code === 'Numpad8' && !k.alt)).toMatchObject({ ctrl: true, html: techniqueSymbolChipHtml('\uED62') })
    expect(keys.find(k => k.code === 'Numpad7' && k.alt)).toMatchObject({ ctrl: true, html: techniqueSymbolChipHtml('\uE633') })
  })

  it('a chip is atomic, reads back as its characters, and stands a hanging ♩ on the line (raised), not a ♯', () => {
    const chip = techniqueSymbolChipHtml('\uECA5') // metNoteQuarterUp
    expect(chip).toContain('contenteditable="false"')
    const el = document.createElement('div')
    el.innerHTML = chip
    expect(el.textContent).toBe('\uECA5')
    expect(chip).toMatch(/top:-0\.[1-9]/)
    expect(techniqueSymbolChipHtml('\uED62')).toMatch(/top:-0(\.0\d*)?em/) // the ♯ is cut on the line
  })

  it('re-opening a mark with symbols seeds CHIPS — a symbol run as one; plain words seed as text', () => {
    const triplet = '\uE1FE\uE1FF\uE200'
    const withSymbols = sourceFor({ ...pizz, text: `pizz. ${triplet}` }).source
    const el = document.createElement('div')
    el.innerHTML = withSymbols.getSeedHtml()!
    expect(el.querySelectorAll('span[contenteditable="false"]')).toHaveLength(1)
    expect(el.textContent?.replace(/\u00A0/g, ' ')).toBe(`pizz. ${triplet}`)
    expect(sourceFor(pizz).source.getSeedHtml()).toBeNull()
    expect(sourceFor(pizz, true, '').source.getSeedHtml()).toBeNull()
  })
})

