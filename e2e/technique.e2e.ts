import { test, expect } from './fixtures'

/**
 * TECHNIQUE TEXT — where `pizz.` lands (docs/plans/technique-text-plan.md T1).
 *
 * ⚠️ A browser spec, for the ladder spec's reason: the rung emerges from passes each measuring real ink
 * and clearing what the last one claimed; in jsdom every glyph is 0×0 and the order would agree with itself.
 *
 * y grows DOWNWARD: "further above the staff" is a SMALLER y.
 */

test('⭐ it stands ABOVE the staff, its left edge on the notehead\'s CENTRE (the expression words\' rule)', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const n = h.engine.addNoteAtBeat({ step: 'G', octave: 4, duration: 'q', measure: 1, beat: h.frac(1, 1) })!
    h.engine.technique.add(n.id, 'pizz.')
    await h.render()
    // The G's own head: the only notehead GLYPH (rests share the group class, not the codepoint range).
    const headEl = [...document.querySelectorAll<SVGTextElement>('g.notehead text')]
      .find(t => { const c = t.textContent!.codePointAt(0)!; return c >= 0xe0a0 && c <= 0xe0ff })!
    const hb = headEl.getBBox()
    return {
      words: h.texts('g.technique text'),
      text: h.placed('g.technique text')[0],
      box: h.inkSizes('g.technique text')[0],
      headCentre: hb.x + hb.width / 2,
      top: h.staves()[0].top,
    }
  })
  expect(out.words).toEqual(['pizz.'])
  expect(out.text.y, 'its baseline is above the top line').toBeLessThan(out.top)
  expect(out.box.y + out.box.height, 'its whole box clears the top line').toBeLessThanOrEqual(out.top)
  expect(Math.abs(out.text.x - out.headCentre), 'the text starts on the head\'s centre').toBeLessThan(1)
})

test('⭐⭐ symbol → technique → tempo: technique text is outside the symbol and inside the tempo', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    // ⚠️ A HIGH note, for the ladder spec's reason: over staff-resident music each family lands on its own
    // floor and comes out in order whether or not anything reads anything.
    const n = h.engine.addNoteAtBeat({ step: 'B', octave: 6, duration: 'w', measure: 1, beat: h.frac(0, 1) })!
    h.engine.glyphMark.add(n.id, 'fermataAbove')
    h.engine.technique.add(n.id, 'pizz.')
    h.engine.tempo.addTempoMark(1, { beat: h.frac(0, 1), text: 'Allegro' })
    await h.render()
    return {
      // ⚠️ The symbol's INK from its registry box (the glyph's ink table, moved by its line pass), ⛔ not
      //    `inkSizes` — a music glyph's text box is the whole font em, far taller than the fermata.
      symbol: h.engine.getElementRegistry().getByType('glyphMark')[0]?.bbox,
      technique: h.inkSizes('g.technique text')[0],
      tempo: h.inkSizes('g.tempo text')[0],
    }
  })
  expect(out.symbol && out.technique && out.tempo, 'all three drew').toBeTruthy()
  // Boxes, not baselines: in order AND not overlapping. A box's `y` is its TOP edge.
  expect(out.technique.y + out.technique.height, 'the technique ends above where the symbol begins')
    .toBeLessThanOrEqual(out.symbol.y + 0.5)
  expect(out.tempo.y + out.tempo.height, 'the tempo ends above where the technique begins')
    .toBeLessThanOrEqual(out.technique.y + 0.5)
})

test('two techniques at one note stack outward in the order added', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const n = h.engine.addNoteAtBeat({ step: 'C', octave: 5, duration: 'q', measure: 1, beat: h.frac(0, 1) })!
    h.engine.technique.add(n.id, 'pizz.')
    h.engine.technique.add(n.id, 'con sord.')
    await h.render()
    // By its WORDS, ⛔ not `placed()`'s x order: both start at the same x.
    const baseline = (words: string) => {
      const t = [...document.querySelectorAll<SVGTextElement>('g.technique text')].find(e => e.textContent === words)!
      return t.getBoundingClientRect().bottom
    }
    return { words: h.texts('g.technique text'), first: baseline('pizz.'), second: baseline('con sord.') }
  })
  expect(out.words).toEqual(['pizz.', 'con sord.'])
  expect(out.second, 'the second is further from the staff').toBeLessThan(out.first)
})
