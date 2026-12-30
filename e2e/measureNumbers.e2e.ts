import { test, expect } from './fixtures'

/** The printed BAR NUMBER's ink (docs/plans/measure-number-plan.md §4) — a font measurement, so a browser spec. */
test('its ink starts at the staff\'s left end, stands about 1.14 spaces tall, and clears the clef', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    while (h.engine.getScore().measures.length < 24) h.engine.addMeasure()
    for (const bar of [9, 19]) h.engine.breaks.toggleLineAfter(bar)
    h.engine.measureNumbers.toggle()
    await h.render()
    const canvas = document.createElement('canvas').getContext('2d')!
    const staves = h.staves()
    return [...document.querySelectorAll<SVGTextElement>('g.measurenumber text')].map(t => {
      const css = getComputedStyle(t)
      canvas.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
      const m = canvas.measureText(t.textContent!)
      const x = t.x.baseVal.getItem(0).value
      const y = t.y.baseVal.getItem(0).value
      const staff = staves.filter(s => s.top > y).sort((a, b) => a.top - b.top)[0]
      return { text: t.textContent, inkLeft: x - m.actualBoundingBoxLeft, staffLeft: staff.x1, tall: m.actualBoundingBoxAscent, above: staff.top - y, style: css.fontStyle }
    })
  })
  expect(out.map(n => n.text)).toContain('10')
  expect(out.map(n => n.text)).toContain('20')
  for (const n of out) {
    expect(n.style).toBe('italic')
    expect(Math.abs(n.inkLeft - n.staffLeft), 'flush with the staff').toBeLessThan(1)
    expect(Math.abs(n.tall - 11.4), 'the figures\' height').toBeLessThan(0.8)
    expect(n.above, 'the baseline').toBeCloseTo(18.3, 0)
  }
})
