import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest'
import { DynamicTextSource } from './DynamicTextSource'
import { composeDynamicGlyphs, levelToGlyphString } from '../../utils/dynamics'
import { dynamicGlyphSizePt, dynamicTextSizePt } from '../../engine/rendering/marks/dynamics/dynamicStyle'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { Dynamic } from '../../types/music'

/** Minimal MusicEngine stand-in covering only what DynamicTextSource touches. */
function makeEngine(dyn: Dynamic | null) {
  const group = { style: { opacity: '1' } } as unknown as SVGGElement
  return {
    getDynamicById: vi.fn((_id: string) => dyn),
    dynamic: {
      updateDynamic: vi.fn(),
      removeDynamic: vi.fn(),
      commitTypedDynamic: vi.fn(),
      discardTypedDynamic: vi.fn(),
    },
    getDynamicSVGGroup: vi.fn((_id: string) => group),
    setSuppressedDynamicId: vi.fn(),
    getElementRegistry: vi.fn(() => ({ getByType: () => [] as Array<{ id: string; bbox: unknown }> })),
    _group: group,
  }
}

function textDynamic(text: string): Dynamic {
  return { id: 'd1', beat: { num: 1, den: 1 }, text, placement: 'below' }
}

/** `level` is any run of dynamics-font LETTERS — a full level ('mp') or a single glyph char
 *  ('m', which only names a level once combined with a p/f). */
function levelDynamic(level: string): Dynamic {
  // A level IS its SMuFL glyph (the dynamic font), not the ASCII letters.
  return { id: 'd1', beat: { num: 1, den: 1 }, text: levelToGlyphString(level), placement: 'below' }
}

describe('DynamicTextSource', () => {
  let render: Mock<() => void>

  beforeEach(() => {
    render = vi.fn()
  })

  it('getText seeds from the mark as painted — custom text, or the level GLYPH', () => {
    const withText = new DynamicTextSource('d1', false, makeEngine(textDynamic('espr.')) as unknown as MusicEngine, () => null, render)
    expect(withText.getText()).toBe('espr.')

    // A level mark opens the editor showing its actual SMuFL glyph (so the box reads
    // as the bold dynamic, not a plain 'mf'); commit maps it back to ASCII.
    const withLevel = new DynamicTextSource('d1', false, makeEngine(levelDynamic('mf')) as unknown as MusicEngine, () => null, render)
    expect(withLevel.getText()).toBe(levelToGlyphString('mf'))
    expect(withLevel.getText()).not.toBe('mf')

    const missing = new DynamicTextSource('d1', false, makeEngine(null) as unknown as MusicEngine, () => null, render)
    expect(missing.getText()).toBe('')
  })

  it('commit stores the box text VERBATIM — a glyph stays a glyph (still a level)', () => {
    const engine = makeEngine(levelDynamic('p'))
    const source = new DynamicTextSource('d1', false, engine as unknown as MusicEngine, () => null, render)
    source.commit(`  ${levelToGlyphString('f')}  `)

    expect(engine.dynamic.updateDynamic).toHaveBeenCalledWith('d1', { text: levelToGlyphString('f') })
    expect(engine.dynamic.removeDynamic).not.toHaveBeenCalled()
    expect(render).toHaveBeenCalledTimes(1)
  })

  it('a plain typed letter is NOT promoted to a dynamic — only the glyph is a level', () => {
    const engine = makeEngine(levelDynamic('f'))
    const source = new DynamicTextSource('d1', false, engine as unknown as MusicEngine, () => null, render)
    source.commit('  p  ') // plain ASCII 'p', not the glyph

    expect(engine.dynamic.updateDynamic).toHaveBeenCalledWith('d1', { text: 'p' })
    expect(engine.dynamic.removeDynamic).not.toHaveBeenCalled()
  })

  it('commit of a plain word stores it as expression text', () => {
    const engine = makeEngine(levelDynamic('f'))
    const source = new DynamicTextSource('d1', false, engine as unknown as MusicEngine, () => null, render)
    source.commit('  dolce  ')

    expect(engine.dynamic.updateDynamic).toHaveBeenCalledWith('d1', { text: 'dolce' })
    expect(engine.dynamic.removeDynamic).not.toHaveBeenCalled()
    expect(render).toHaveBeenCalledTimes(1)
  })

  it('empty commit deletes the mark (clearing the box removes it)', () => {
    const engine = makeEngine(textDynamic('espr.'))
    const source = new DynamicTextSource('d1', false, engine as unknown as MusicEngine, () => null, render)
    source.commit('   ')

    expect(engine.dynamic.removeDynamic).toHaveBeenCalledWith('d1')
    expect(engine.dynamic.updateDynamic).not.toHaveBeenCalled()
    expect(render).toHaveBeenCalledTimes(1)
  })

  it('⭐ a NEW mark commits placement + text as ONE entry, an existing mark as an EDIT (his report, 2026-09-22)', () => {
    const fresh = makeEngine(textDynamic('Text'))
    new DynamicTextSource('d1', true, fresh as unknown as MusicEngine, () => null, render).commit(' dolce ')
    expect(fresh.dynamic.commitTypedDynamic).toHaveBeenCalledWith('d1', 'dolce')
    expect(fresh.dynamic.updateDynamic).not.toHaveBeenCalled()

    const existing = makeEngine(textDynamic('espr.'))
    new DynamicTextSource('d1', false, existing as unknown as MusicEngine, () => null, render).commit(' dolce ')
    expect(existing.dynamic.updateDynamic).toHaveBeenCalledWith('d1', { text: 'dolce' })
    expect(existing.dynamic.commitTypedDynamic).not.toHaveBeenCalled()
  })

  it('an empty commit DISCARDS a new mark (no undo entry) and REMOVES an existing one', () => {
    const fresh = makeEngine(textDynamic('Text'))
    new DynamicTextSource('d1', true, fresh as unknown as MusicEngine, () => null, render).commit('  ')
    expect(fresh.dynamic.discardTypedDynamic).toHaveBeenCalledWith('d1')
    expect(fresh.dynamic.removeDynamic).not.toHaveBeenCalled()
  })

  it('⭐ a commit that keeps the mark is SELECTED (`select`, which repaints); an empty one does not (his report, 2026-09-29)', () => {
    const kept = vi.fn()
    new DynamicTextSource('d1', true, makeEngine(textDynamic('Text')) as unknown as MusicEngine, () => null, render, undefined, '', kept).commit(' dolce ')
    expect(kept).toHaveBeenCalledWith({ kind: 'dynamic', id: 'd1' })

    const dropped = vi.fn()
    new DynamicTextSource('d1', true, makeEngine(textDynamic('Text')) as unknown as MusicEngine, () => null, render, undefined, '', dropped).commit('  ')
    expect(dropped).not.toHaveBeenCalled()
  })

  it('cancel discards a NEW mark but leaves an existing one untouched', () => {
    const newEngine = makeEngine(textDynamic(''))
    new DynamicTextSource('d1', true, newEngine as unknown as MusicEngine, () => null, render).cancel()
    expect(newEngine.dynamic.discardTypedDynamic).toHaveBeenCalledWith('d1')
    expect(newEngine.dynamic.removeDynamic).not.toHaveBeenCalled()
    expect(render).toHaveBeenCalledTimes(1)

    const existingEngine = makeEngine(textDynamic('espr.'))
    const r2: Mock<() => void> = vi.fn()
    new DynamicTextSource('d1', false, existingEngine as unknown as MusicEngine, () => null, r2).cancel()
    expect(existingEngine.dynamic.removeDynamic).not.toHaveBeenCalled()
    expect(r2).not.toHaveBeenCalled()
  })

  it('getSeedHtml sizes glyph runs big (bare level AND mixed); null only for pure text', () => {
    // A real mixed mark: the `mp` is the SMuFL glyph (the dynamic font), then the word ` dolce`.
    const mixed = new DynamicTextSource('d1', false, makeEngine(textDynamic(`${levelToGlyphString('mp')} dolce`)) as unknown as MusicEngine, () => null, render)
    const html = mixed.getSeedHtml()!
    // Drawn big — but RELATIVE to the box, never an absolute size. The box's own font is the one
    // thing that knows about zoom (getFontCSS), so an absolute chip drifts against it: it shipped as
    // `30pt` flat and at the default 0.7 zoom came out 3:1 against 9.8pt text instead of 2.1:1 — a
    // huge `f` — inverting past zoom 1.0. Asserting the UNIT is the point of this line.
    expect(html).toContain(`font-size:${dynamicGlyphSizePt() / dynamicTextSizePt()}em`)
    expect(html).not.toContain('pt')                           // …no absolute size anywhere
    expect(html).toContain('contenteditable="false"')          // …as an ATOMIC chip
    expect(html).toContain(levelToGlyphString('mp'))            // the mp glyph
    expect(html).toContain('dolce')                            // the word, unstyled (text size)

    // A BARE level is styled too — its glyph is a big span, so anything typed around it
    // (the box base is the small text size) comes out expression-sized right away.
    const bare = new DynamicTextSource('d1', false, makeEngine(levelDynamic('f')) as unknown as MusicEngine, () => null, render).getSeedHtml()!
    expect(bare).toContain(`font-size:${dynamicGlyphSizePt() / dynamicTextSizePt()}em`)
    expect(bare).toContain(levelToGlyphString('f'))

    // Pure text has no glyph run → seeded as plain text (no HTML).
    expect(new DynamicTextSource('d1', false, makeEngine(textDynamic('dolce')) as unknown as MusicEngine, () => null, render).getSeedHtml()).toBeNull()
  })

  // The seven dynamics letters (utils/dynamics owns the letter->codepoint table: U+E520-E525 plus
  // `n` for niente, which VexFlow's own table omits). `z` carries Shift (Ctrl+Z is Undo while typing — Sibelius dodges it the same way).
  it.each(['f', 'p', 'm', 'n', 'r', 's', 'z'])('Ctrl+%s inserts that GLYPH chip — the dynamic font, not the ASCII letter', letter => {
    const source = new DynamicTextSource('d1', false, makeEngine(textDynamic('dolce')) as unknown as MusicEngine, () => null, render)
    const insertion = source.getInsertions().find(i => i.key === letter)!

    expect(insertion.ctrl).toBe(true)
    expect(insertion.shift ?? false).toBe(letter === 'z')
    expect(insertion.html).toContain(levelToGlyphString(letter))        // the SMuFL glyph…
    expect(insertion.html).not.toMatch(new RegExp(`>${letter}<`))       // …never the ASCII letter (that would be silent)
    // Identical markup to a seeded chip, so an inserted glyph is atomic and reads back the same.
    expect(insertion.html).toBe(
      new DynamicTextSource('d1', false, makeEngine(levelDynamic(letter)) as unknown as MusicEngine, () => null, render).getSeedHtml(),
    )
  })

  it('the word shortcuts insert PROSE, not a glyph — cresc. must never become a level', () => {
    const source = new DynamicTextSource('d1', false, makeEngine(textDynamic('x')) as unknown as MusicEngine, () => null, render)
    const cresc = source.getInsertions().find(i => i.key === 'c')!
    expect(cresc.ctrl).toBe(true)
    expect(cresc.shift).toBe(true)
    expect(cresc.html).toBe('cresc.')
    expect(cresc.html).not.toContain('contenteditable') // no chip: it is a word
  })

  it('the palette offers both columns, and a dynamic row inserts the same chip a key would', () => {
    const source = new DynamicTextSource('d1', false, makeEngine(textDynamic('x')) as unknown as MusicEngine, () => null, render)
    const text = vi.fn()
    const html = vi.fn()
    const items = source.getContextMenu({ text, html })

    const labels = items.flatMap(i => ('label' in i ? [i.label] : []))
    // The dynamics column is labelled with the GLYPH, precomposed — the row shows the mark you get,
    // not the word for it. `sfz` as text would mean the palette advertised something else.
    expect(labels).toContain(composeDynamicGlyphs(levelToGlyphString('sfz')))
    expect(labels).not.toContain('sfz')
    expect(labels).toContain('dolce') // words column stays prose
    expect(items.some(i => 'columnBreak' in i)).toBe(true)

    // A word goes in as prose…
    const dolce = items.find(i => 'label' in i && i.label === 'dolce') as { onSelect: () => void; labelFont?: string }
    expect(dolce.labelFont).toBe('italic') // engraved leaning, so offered leaning — never the music font
    dolce.onSelect()
    expect(text).toHaveBeenCalledWith('dolce')

    // …and a dynamic as exactly the chip its keyboard twin would produce.
    const sfzLabel = composeDynamicGlyphs(levelToGlyphString('sfz'))
    const sfz = items.find(i => 'label' in i && i.label === sfzLabel) as { onSelect: () => void; labelFont?: string }
    expect(sfz.labelFont).toBe('music')
    sfz.onSelect()
    expect(html).toHaveBeenCalledWith(expect.stringContaining(levelToGlyphString('sfz')))
    expect(html.mock.calls[0][0]).toContain('contenteditable="false"')
  })

  it('getFontCSS matches the engraving (italic, point size)', () => {
    const source = new DynamicTextSource('d1', false, makeEngine(null) as unknown as MusicEngine, () => null, render)
    const css = source.getFontCSS()
    expect(css.fontStyle).toBe('italic')
    expect(css.fontSize).toMatch(/pt$/)
    // ⭐ Academico's OWN italic since 2026-12-29 (`fonts/textFont`), ⛔ no longer the system serif stack.
    expect(css.fontFamily).toMatch(/^Academico/)
  })

  it('hideOriginal suppresses the glyph from the render and restores it', () => {
    const engine = makeEngine(textDynamic('espr.'))
    const source = new DynamicTextSource('d1', false, engine as unknown as MusicEngine, () => null, render)

    source.hideOriginal(true)
    // ⚠️ The second argument is the OPEN EDITOR's width and there is none yet — nothing has been
    // typed, so the mark simply keeps the ink it was last drawn at.
    expect(engine.setSuppressedDynamicId).toHaveBeenLastCalledWith('d1', undefined)
    source.hideOriginal(false)
    expect(engine.setSuppressedDynamicId).toHaveBeenLastCalledWith(null, undefined)
    expect(render).toHaveBeenCalledTimes(2) // one re-render per toggle
  })

  /**
   * ⭐⭐ THE OPEN EDITOR'S OWN WIDTH — his report, 2026-08-18: the hairpin drew straight through the
   * text editor, *"and the size of what is written changes during editing"*.
   *
   * A suppressed mark is not drawn and therefore measures nothing, so a wedge broken for it closed
   * its hole. The source keeps the engine told, in the SCORE's pixels — one division by the zoom,
   * which is the whole reason a width travels rather than a box.
   */
  describe('onTextResized', () => {
    it('⭐ reports the width in the SCORE\'s pixels, dividing out the view zoom', () => {
      const engine = makeEngine(textDynamic('f'))
      const source = new DynamicTextSource(
        'd1', false, engine as unknown as MusicEngine, () => null, render, () => 2)
      source.onTextResized(40)
      expect(engine.setSuppressedDynamicId).toHaveBeenLastCalledWith('d1', 20)
      expect(render).toHaveBeenCalledTimes(1)
    })

    it('⚠️ says nothing when the width has not moved a whole pixel — a render is a re-engrave', () => {
      const engine = makeEngine(textDynamic('f'))
      const source = new DynamicTextSource('d1', false, engine as unknown as MusicEngine, () => null, render)
      source.onTextResized(40)
      source.onTextResized(40.4)
      expect(render).toHaveBeenCalledTimes(1)
      source.onTextResized(60)
      expect(render).toHaveBeenCalledTimes(2)
    })

    it('⭐ forgets its width when the editor closes, so the next edit starts clean', () => {
      const engine = makeEngine(textDynamic('f'))
      const source = new DynamicTextSource('d1', false, engine as unknown as MusicEngine, () => null, render)
      source.onTextResized(40)
      source.hideOriginal(false)
      expect(engine.setSuppressedDynamicId).toHaveBeenLastCalledWith(null, undefined)
      source.hideOriginal(true)
      expect(engine.setSuppressedDynamicId).toHaveBeenLastCalledWith('d1', undefined)
    })
  })

  it('getScreenRect returns zeros when there is no canvas/svg', () => {
    const source = new DynamicTextSource('d1', false, makeEngine(textDynamic('x')) as unknown as MusicEngine, () => null, render)
    expect(source.getScreenRect()).toEqual({ x: 0, y: 0, width: 0, height: 0 })
  })
})
