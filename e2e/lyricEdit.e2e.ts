import { test, expect, type Page } from '@playwright/test'

/**
 * CORRECTING THE SUNG WORDS, in the REAL app (docs/plans/lyrics-plan.md L4): a press finds a word where it is DRAWN, which
 * jsdom cannot say. y grows DOWNWARD.
 */

interface Word { text: string; x: number; y: number; id: string }
const words = (page: Page): Promise<Word[]> => page.evaluate(() =>
  [...document.querySelectorAll('.score-zoom-layer svg g.lyric')].map(g => {
    const r = g.querySelector('text')!.getBoundingClientRect()
    return { text: g.textContent!, x: r.left + r.width / 2, y: r.top + r.height / 2, id: g.id }
  }).sort((a, b) => a.x - b.x))
const texts = async (page: Page) => (await words(page)).map(w => w.text)
/** The first system's heads, left to right. */
const heads = (page: Page) => page.evaluate(() => {
  const at = [...document.querySelectorAll<SVGTextElement>('.score-zoom-layer svg g.notehead text')].map(t => {
    const o = new DOMPoint(t.x.baseVal.getItem(0).value, t.y.baseVal.getItem(0).value).matrixTransform(t.getScreenCTM()!)
    return { x: o.x + t.getBoundingClientRect().width / 2, y: o.y }
  })
  const top = Math.min(...at.map(p => p.y))
  return at.filter(p => p.y < top + 45).sort((a, b) => a.x - b.x)
})
const lit = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll('.score-zoom-layer svg .selected-lyric')].map(e => e.closest('g.lyric')?.textContent))

/** Four bars of one note, `Glo-ri-a` on the first three. */
async function gloria(page: Page): Promise<void> {
  await page.goto('/opus-editor/index.html')
  await page.waitForSelector('.score-zoom-layer svg g.measure')
  await page.evaluate(() => document.fonts.ready)
  const opening = await page.evaluate(() => document.querySelector('.score-container')!.scrollTop)
  const first = async () => { const h = (await heads(page))[0]; await page.mouse.click(h.x, h.y) }
  await first()
  for (const key of 'cdcd') await page.keyboard.press(key)
  await page.keyboard.press('Escape')
  await page.evaluate(top => { document.querySelector('.score-container')!.scrollTop = top }, opening)
  await page.waitForTimeout(200)
  await first()
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('Glo-ri-a')
  await page.keyboard.press('Escape')
  expect(await texts(page)).toEqual(['Glo', 'ri', 'a'])
}
const click = async (page: Page, i: number) => { const w = (await words(page))[i]; await page.mouse.click(w.x, w.y) }

test('⭐ a click lights that word alone; the arrows and a drag move it alone; reset and undo put it back', async ({ page }) => {
  await gloria(page)
  await click(page, 1)
  expect(await lit(page)).toEqual(['ri'])
  const before = await words(page)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  const nudged = await words(page)
  expect(nudged[1].x).toBeGreaterThan(before[1].x + 0.5)
  expect(nudged[1].y).toBeGreaterThan(before[1].y + 0.5)
  for (const i of [0, 2]) {
    expect(nudged[i].x).toBeCloseTo(before[i].x, 1)
    expect(nudged[i].y, 'the row stays').toBeCloseTo(before[i].y, 1)
  }
  await page.keyboard.press('Control+Backspace')
  expect((await words(page))[1].x).toBeCloseTo(before[1].x, 1)

  await page.waitForTimeout(450) // …or this press and the first are a double-click
  await page.mouse.move(before[1].x, before[1].y)
  await page.mouse.down()
  await page.mouse.move(before[1].x + 12, before[1].y + 10, { steps: 4 })
  await page.mouse.move(before[1].x + 24, before[1].y + 20, { steps: 4 })
  await page.mouse.up()
  const dragged = await words(page)
  expect(dragged[1].x - before[1].x).toBeCloseTo(24, 0)
  expect(dragged[1].y - before[1].y).toBeCloseTo(20, 0)
  expect(dragged[2].x).toBeCloseTo(before[2].x, 1)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  // …and it is found where it now is.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(450)
  await click(page, 1)
  expect(await lit(page)).toEqual(['ri'])
  await page.keyboard.press('Control+z')
  expect((await words(page))[1].x).toBeCloseTo(before[1].x, 1)
})

test('⭐ `Space` moves the word to the next note and `Shift+Space` back; `Delete` takes it off', async ({ page }) => {
  await gloria(page)
  await click(page, 2)
  await page.keyboard.press('Space')
  const h = await heads(page)
  const moved = await words(page)
  expect(Math.abs(moved[2].x - h[3].x)).toBeLessThan(4)
  expect(await lit(page), 'still selected').toEqual(['a'])
  await page.keyboard.press('Shift+Space')
  await page.keyboard.press('Shift+Space') // `ri` is there: refused
  expect(Math.abs((await words(page))[2].x - (await heads(page))[2].x)).toBeLessThan(4)
  expect(await heads(page), 'no note typed').toHaveLength(h.length)
  await page.keyboard.press('Delete')
  expect(await texts(page)).toEqual(['Glo', 'ri'])
  await page.keyboard.press('Control+z')
  expect(await texts(page)).toEqual(['Glo', 'ri', 'a'])
})

test('⭐ a double-click opens it; the arrows walk the words from inside; a click away closes it', async ({ page }) => {
  await gloria(page)
  const ri = (await words(page))[1]
  const box = page.locator('.text-edit-overlay')
  await page.mouse.dblclick(ri.x, ri.y)
  await expect(box).toHaveText('ri')
  await expect(box).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(box, 'still inside its own letters').toHaveText('ri')
  await page.keyboard.press('ArrowLeft')
  await expect(box).toHaveText('Glo')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('w')
  await page.keyboard.press('ArrowRight')
  await expect(box).toHaveText('ri')
  await page.keyboard.type('t')
  await page.keyboard.press('Enter')
  expect(await texts(page)).toEqual(['Glw', 'tri', 'a'])
  expect(await lit(page)).toEqual(['tri'])

  await page.keyboard.press('Enter')
  await expect(box).toHaveText('tri')
  const other = (await words(page)).find(w => w.text === 'a')!
  await page.mouse.click(other.x, other.y)
  await expect(box).toHaveCount(0)
  expect(await lit(page), 'the first click only closes, as in every text box').toEqual(['tri'])
  await page.mouse.click(other.x, other.y)
  expect(await lit(page)).toEqual(['a'])
})
