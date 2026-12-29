import { test, expect } from './fixtures'

/**
 * TECHNIQUE TEXT — where `pizz.` lands (docs/plans/technique-text-plan.md T1).
 *
 * ⚠️ A browser spec, for the ladder spec's reason: the rung emerges from passes each measuring real ink
 * and clearing what the last one claimed; in jsdom every glyph is 0×0 and the order would agree with itself.
 *
 * y grows DOWNWARD: "further above the staff" is a SMALLER y.
 */

test('⭐ it stands ABOVE the staff, its left edge on the notehead\'s LEFT edge (LilyPond\'s rule)', async ({ score }) => {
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
      headLeft: hb.x,
      top: h.staves()[0].top,
    }
  })
  expect(out.words).toEqual(['pizz.'])
  expect(out.text.y, 'its baseline is above the top line').toBeLessThan(out.top)
  expect(out.box.y + out.box.height, 'its whole box clears the top line').toBeLessThanOrEqual(out.top)
  expect(Math.abs(out.text.x - out.headLeft), 'the text starts at the head\'s left edge').toBeLessThan(1)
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
      // ⚠️ A words run's spaces are drawn as NO-BREAK spaces (`painter/keepSpaces`) — compare as typed.
      const t = [...document.querySelectorAll<SVGTextElement>('g.technique text')].find(e => e.textContent?.replace(/\u00A0/g, ' ') === words)!
      return t.getBoundingClientRect().bottom
    }
    return { words: h.texts('g.technique text').map(w => w.replace(/\u00A0/g, ' ')), first: baseline('pizz.'), second: baseline('con sord.') }
  })
  expect(out.words).toEqual(['pizz.', 'con sord.'])
  expect(out.second, 'the second is further from the staff').toBeLessThan(out.first)
})

test('⭐ T3: a symbol inside the words is drawn in the MUSIC face, in line, standing on the words\' baseline', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const n = h.engine.addNoteAtBeat({ step: 'C', octave: 5, duration: 'q', measure: 1, beat: h.frac(0, 1) })!
    // `sul G` + a chord-symbol ♯ (sits on its line as cut) + ` = ` + a metronome ♩ (its head hangs: raised).
    h.engine.technique.add(n.id, 'sul G = ')
    await h.render()
    return [...document.querySelectorAll<SVGTextElement>('g.technique text')].map(t => ({
      text: t.textContent, family: getComputedStyle(t).fontFamily, x: t.x.baseVal.getItem(0).value, y: t.y.baseVal.getItem(0).value,
    }))
  })
  expect(out.map(r => r.text)).toEqual(['sul G', '', ' = ', ''])
  const [words, sharp, equals, note] = out
  expect(words.family).toMatch(/^Academico/)
  expect(sharp.family).toMatch(/^Bravura/)
  expect(note.family).toMatch(/^Bravura/)
  // Left to right, each run after the one before.
  expect(sharp.x).toBeGreaterThan(words.x)
  expect(equals.x).toBeGreaterThan(sharp.x)
  expect(note.x).toBeGreaterThan(equals.x)
  // The ♯ is cut ON the line (raised by its 0.05-space reach — a fraction of a px); the ♩ is raised by its head's hang.
  expect(Math.abs(sharp.y - words.y)).toBeLessThan(0.5)
  expect(words.y - note.y).toBeGreaterThan(2)
})

test('⭐ long words clear the notes they RUN OVER — not only their own (a high note one beat on)', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const a = h.engine.addNoteAtBeat({ step: 'C', octave: 5, duration: 'q', measure: 1, beat: h.frac(0, 1) })!
    h.engine.addNoteAtBeat({ step: 'C', octave: 6, duration: 'q', measure: 1, beat: h.frac(1, 1) }) // HIGH, under the words
    h.engine.technique.add(a.id, 'senza sord. and a long instruction')
    await h.render()
    const words = h.placed('g.technique text')[0]
    const box = document.querySelector<SVGTextElement>('g.technique text')!.getBoundingClientRect()
    const st = h.staves()[0]
    return { baseline: words.y, left: box.left, right: box.right, heads: h.noteheads(), space: (st.bottom - st.top) / 4 }
  })
  // ⚠️ INK-true readers only: a music glyph's `getBoundingClientRect` is its whole em box (4+ spaces tall).
  // A head's anchor y IS its pitch line, its ink half a space either side; the words' ink ends a descender
  // (0.22 em of 21.33 px) under their baseline.
  const high = out.heads.reduce((p, q) => (q.y < p.y ? q : p))
  expect(high.x, 'the high note IS under the words').toBeGreaterThan(out.left)
  expect(high.x).toBeLessThan(out.right)
  const wordsInkBottom = out.baseline + 0.22 * 21.33
  const headInkTop = high.y - out.space / 2
  expect(wordsInkBottom, 'the words end above the high head').toBeLessThan(headInkTop)
})

test('⭐ while one technique of a stack is being typed in, the others KEEP their rows', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const n = h.engine.addNoteAtBeat({ step: 'C', octave: 5, duration: 'q', measure: 1, beat: h.frac(0, 1) })!
    const lower = h.engine.technique.add(n.id, 'pizz.')!
    h.engine.technique.add(n.id, 'con sord.')
    await h.render()
    const upperY = () => [...document.querySelectorAll<SVGTextElement>('g.technique text')]
      .find(t => t.textContent?.startsWith('con'))!.getBoundingClientRect().bottom
    const before = upperY()
    h.engine.setSuppressedTextId(lower.id) // the lower one is in the edit box
    await h.render()
    const during = upperY()
    h.engine.setSuppressedTextId(null)
    return { before, during, drawn: document.querySelectorAll('g.technique text').length }
  })
  expect(Math.abs(out.during - out.before), 'the upper technique did not slide down into the box').toBeLessThan(0.5)
})

test('⭐ T4b: a hand nudge moves the words by its staff spaces; X puts them BELOW the staff', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const n = h.engine.addNoteAtBeat({ step: 'G', octave: 4, duration: 'q', measure: 1, beat: h.frac(0, 1) })!
    const t = h.engine.technique.add(n.id, 'pizz.')!
    await h.render()
    const at = () => h.placed('g.technique text')[0]
    const before = at()
    h.engine.technique.nudge(t.id, 1, -0.5) // 1 space right, half a space UP
    await h.render()
    const nudged = at()
    h.engine.technique.reset(t.id)
    h.engine.technique.flip(t.id)
    await h.render()
    const st = h.staves()[0]
    return { before, nudged, flipped: at(), bottom: st.bottom, space: (st.bottom - st.top) / 4 }
  })
  expect(out.nudged.x - out.before.x).toBeCloseTo(out.space, 1)
  expect(out.nudged.y - out.before.y).toBeCloseTo(-out.space / 2, 1)
  expect(out.flipped.y, 'flipped: its baseline is below the bottom line').toBeGreaterThan(out.bottom)
})
