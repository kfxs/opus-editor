import { test, expect } from '@playwright/test'

/**
 * ⭐ **AN OPEN TEXT BOX FOLLOWS THE VIEW** — the real app, not the harness: the box is `position: fixed`,
 * outside the zoomed layer, so a zoom or a scroll used to leave it where it opened while the score moved
 * away under it (his report, 2026-12-29 — expression, tempo and technique alike; `DomTextEdit.reposition`).
 *
 * The check is RELATIVE to a notehead: through a zoom the box's offset from the head and its font scale by
 * the zoom; through a scroll the offset does not change at all.
 */
const box = () => {
  const el = document.querySelector('.text-edit-overlay') as HTMLElement
  const head = document.querySelectorAll('.score-zoom-layer svg g.notehead text')[1] as SVGGraphicsElement
  const r = el.getBoundingClientRect()
  const h = head.getBoundingClientRect()
  return { x: r.left, y: r.top + r.height / 2, dx: r.left - h.left, dy: r.top - h.top, font: parseFloat(getComputedStyle(el).fontSize) }
}

for (const [name, key] of [['expression', 'Control+e'], ['tempo', 'Shift+Alt+t']] as const) {
  test(`⭐ the ${name} box stays on its mark through a zoom and a scroll`, async ({ page }) => {
    await page.goto('/opus-editor/index.html')
    await page.waitForSelector('.score-zoom-layer svg g.measure')
    await page.evaluate(() => document.fonts.ready)
    const rest = page.locator('.score-zoom-layer svg g.notehead text').nth(1)
    const at = (await rest.boundingBox())!
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
    await page.keyboard.press(key)
    await page.waitForSelector('.text-edit-overlay')
    await page.keyboard.type('abc')
    const before = await page.evaluate(box)

    // Ctrl+wheel — the gesture he zoomed with (Ctrl+= is a score shortcut, and stands down while the box has focus).
    await page.mouse.move(at.x + 200, at.y + 50)
    await page.keyboard.down('Control')
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60) }
    await page.keyboard.up('Control')
    await page.waitForTimeout(300)
    const zoomed = await page.evaluate(box)
    const k = zoomed.font / before.font
    expect(k, 'the zoom happened').toBeGreaterThan(1.2)
    expect(zoomed.dx).toBeCloseTo(before.dx * k, 0)
    expect(zoomed.dy).toBeCloseTo(before.dy * k, -0.5)
    // ⭐ …and the zoom held the BOX still, ⛔ not the pointer 200 px away (his ask, 2026-12-29).
    expect(Math.abs(zoomed.x - before.x), 'the box kept its place on screen (x)').toBeLessThan(3)
    expect(Math.abs(zoomed.y - before.y), 'the box kept its place on screen (y)').toBeLessThan(3)

    await page.evaluate(() => {
      const c = document.querySelector('.score-container') as HTMLElement
      c.scrollTop += 60
      c.scrollLeft += 40
    })
    await page.waitForTimeout(300)
    const scrolled = await page.evaluate(box)
    expect(scrolled.dx).toBeCloseTo(zoomed.dx, 0)
    expect(scrolled.dy).toBeCloseTo(zoomed.dy, 0)

    // ⭐ …and the PAGE scrolling (his second report): the score moves on screen with no viewport change at all.
    const pageScrolled = await page.evaluate(() => {
      document.body.style.minHeight = '3000px' // room to scroll, whatever the window's size
      window.scrollBy(0, 120)
      return window.scrollY
    })
    expect(pageScrolled, 'the page did scroll').toBeGreaterThan(0)
    await page.waitForTimeout(300)
    const paged = await page.evaluate(box)
    expect(paged.dx).toBeCloseTo(zoomed.dx, 0)
    expect(paged.dy).toBeCloseTo(zoomed.dy, 0)
  })
}

test('⭐ a box whose mark scrolled OUT of the score is cut off — nothing over the rest of the page', async ({ page }) => {
  await page.goto('/opus-editor/index.html')
  await page.waitForSelector('.score-zoom-layer svg g.measure')
  await page.evaluate(() => document.fonts.ready)
  const rest = page.locator('.score-zoom-layer svg g.notehead text').nth(1)
  const at = (await rest.boundingBox())!
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
  await page.keyboard.press('Control+e')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('abc')
  await page.waitForTimeout(100)
  const visible = () => page.evaluate(() => {
    const el = document.querySelector('.text-edit-overlay') as HTMLElement
    const vp = document.querySelector('.score-container') as HTMLElement
    const r = el.getBoundingClientRect()
    const v = vp.getBoundingClientRect()
    const caret = document.querySelector('.text-edit-caret') as HTMLElement | null
    // The part of the box INSIDE the viewport is all that should paint: compare the clip with that overlap.
    // ⚠️ CSS serialises `inset()` in its SHORTEST form (1–4 values), so expand it the way CSS does.
    const v4 = (/inset\(([^)]*)\)/.exec(el.style.clipPath)?.[1] ?? '0px').trim().split(/\s+/).map(parseFloat)
    const [t, rt = t, b = t, l = rt] = v4
    return {
      paintedHeight: Math.max(0, r.height - t - b),
      paintedWidth: Math.max(0, r.width - l - rt),
      overlapsViewport: r.bottom > v.top && r.top < v.bottom,
      caret: caret ? getComputedStyle(caret).display : 'none',
    }
  })
  const before = await visible()
  expect(before.paintedHeight, 'inside the score it is whole').toBeGreaterThan(0)
  // Scroll the score far enough that the mark leaves its window, upwards.
  await page.evaluate(() => { (document.querySelector('.score-container') as HTMLElement).scrollTop += 2000 })
  await page.waitForTimeout(300)
  const after = await visible()
  expect(after.overlapsViewport, 'the mark really left the window').toBe(false)
  expect(after.paintedHeight * after.paintedWidth, 'nothing of the box paints').toBe(0)
  expect(after.caret).toBe('none')
})
