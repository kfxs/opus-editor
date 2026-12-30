import { test, expect } from './fixtures'

/** The rulers' numbers (docs/plans/rulers-plan.md): font measurements, so a browser spec. */
for (const paper of [false, true]) {
  test(`every number stands between the sheet's edge and the music, ${paper ? 'on a page' : 'on the canvas'}`, async ({ score }) => {
    const out = await score.evaluate(async (paper) => {
      const h = window.__h
      h.useLayout(paper)
      h.engine.addStaffBelow(0)
      h.engine.addStaffBelow(1)
      await h.render()
      h.engine.previewStaffSpacing(2, 1, 6)
      h.engine.commitStaffSpacing()
      h.engine.setInvisibles({ ...h.engine.getInvisibles(), staffRulers: true })
      await h.render()
      const staffLeft = Math.min(...h.staves().map(s => s.x1))
      return [...document.querySelectorAll<SVGTextElement>('g.ruler text')].map(t => {
        const box = t.getBBox()
        return { text: t.textContent, left: box.x, right: box.x + box.width, staffLeft }
      })
    }, paper)
    expect(out.map(n => n.text)).toContain('6.5')
    expect(out.map(n => n.text)).toContain('12.5')
    for (const n of out) {
      expect(n.left, n.text!).toBeGreaterThanOrEqual(0)
      expect(n.right, n.text!).toBeLessThan(n.staffLeft)
    }
  })
}
