import { test, expect, type Page } from '@playwright/test'

/**
 * ENTER ENDS THE LINE (docs/plans/line-break-plan.md P1), in the real app: a real click, a real key, and which
 * bars then share a system read off the page. The arithmetic is `MeasureLayout.lineBreak.test.ts`'s; what only a
 * browser can say is that the key reaches it from either selection and that the page is drawn again.
 */

/** Each drawn system, as the staff boxes of its bars, left to right. */
async function systems(page: Page) {
  return page.evaluate(() => {
    const bars = [...document.querySelectorAll<SVGGElement>('.score-zoom-layer svg g.measure[id]')].map(g => {
      // The staff lines alone: a bar's own notes would change the height of its box.
      const staff = (g.querySelector('g.stave') ?? g).getBoundingClientRect()
      return { left: staff.left, right: staff.right, top: staff.top, bottom: staff.bottom }
    })
    const rows: (typeof bars)[] = []
    for (const bar of bars) {
      const row = rows.find(r => Math.abs(r[0].top - bar.top) < 20)
      if (row) row.push(bar)
      else rows.push([bar])
    }
    return rows.sort((a, b) => a[0].top - b[0].top).map(r => r.sort((a, b) => a.left - b.left))
  })
}
const counts = async (page: Page) => (await systems(page)).map(row => row.length)

test.beforeEach(async ({ page }) => {
  await page.goto('/opus-editor/index.html')
  await page.waitForSelector('.score-zoom-layer svg g.measure')
  await page.evaluate(() => document.fonts.ready)
})

for (const target of ['bar', 'barline'] as const) {
  test(`Enter with a ${target} selected starts a new line after it, and Enter again joins it`, async ({ page }) => {
    const before = await systems(page)
    const bar = before[0][1]
    expect(before[0].length, 'needs a line with bars past the second').toBeGreaterThan(2)
    const midY = (bar.top + bar.bottom) / 2
    // Off-centre in the bar, so the press lands beside the whole-bar rest rather than on it.
    await page.mouse.click(target === 'bar' ? bar.left + (bar.right - bar.left) * 0.8 : bar.right, midY)

    await page.keyboard.press('Enter')
    await expect.poll(async () => (await counts(page))[0]).toBe(2)
    const broken = await systems(page)
    expect(broken[0].at(-1)!.right, 'the short line fills the width').toBeCloseTo(before[0].at(-1)!.right, 0)

    await page.keyboard.press('Enter')
    await expect.poll(() => counts(page)).toEqual(before.map(row => row.length))

    await page.keyboard.press('Control+z')
    await expect.poll(async () => (await counts(page))[0]).toBe(2)
  })
}
