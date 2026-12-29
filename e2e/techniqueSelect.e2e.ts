import { test, expect } from '@playwright/test'

/**
 * ⭐ **TECHNIQUE TEXT AS AN ELEMENT — the real app** (docs/plans/technique-text-plan.md T4a): typed with Alt+T it is
 * left SELECTED; a click selects it; Enter and a double-click re-open its words; Delete removes it. And Enter still
 * re-opens an EXPRESSION (the key became `editSelectedText`, asking each text kind in turn).
 */
const open = async (page: import('@playwright/test').Page) => {
  await page.goto('/opus-editor/index.html')
  await page.waitForSelector('.score-zoom-layer svg g.measure')
  await page.evaluate(() => document.fonts.ready)
  const rest = page.locator('.score-zoom-layer svg g.notehead text').nth(1)
  return (await rest.boundingBox())!
}
const fill = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const t = document.querySelector('g.technique text') as SVGTextElement | null
  return t ? (t.style.fill || t.getAttribute('fill')) : 'NONE'
})
const boxText = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (document.querySelector('.text-edit-overlay') as HTMLElement | null)?.textContent ?? null)

test('⭐ select, Enter, double-click and Delete on a technique', async ({ page }) => {
  const at = await open(page)
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
  await page.keyboard.press('Alt+t')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('pizz.')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
  const selectedFill = await fill(page)
  expect(selectedFill, 'typed → left SELECTED').toMatch(/^rgb/)

  await page.mouse.click(at.x + 300, at.y - 60) // empty paper: deselects
  await page.waitForTimeout(150)
  expect(await fill(page)).not.toBe(selectedFill)

  const word = async () => {
    const b = (await page.locator('g.technique text').first().boundingBox())!
    return { x: b.x + 5, y: b.y + b.height * 0.6 }
  }
  let p = await word()
  await page.mouse.click(p.x, p.y)
  await page.waitForTimeout(150)
  expect(await fill(page), 'a click selects it').toBe(selectedFill)

  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  expect(await boxText(page), 'Enter re-opens its words').toBe('pizz.')
  await page.keyboard.press('End')
  await page.keyboard.type(' arco')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  // ⚠️ A drawn words run carries NO-BREAK spaces (`painter/keepSpaces`) — compare as typed.
  expect((await page.locator('g.technique text').allTextContents()).map(t => t.replace(/\u00A0/g, ' '))).toEqual(['pizz. arco'])

  p = await word()
  await page.mouse.click(p.x, p.y)
  await page.waitForTimeout(80)
  await page.mouse.click(p.x, p.y)
  await page.waitForTimeout(150)
  expect(await boxText(page), 'a double-click re-opens it').toBe('pizz. arco')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)

  p = await word()
  await page.mouse.click(p.x, p.y)
  await page.waitForTimeout(150)
  await page.keyboard.press('Delete')
  await page.waitForTimeout(150)
  expect(await page.locator('g.technique text').count(), 'Delete removes it').toBe(0)
})

test('Enter still re-opens a selected EXPRESSION', async ({ page }) => {
  const at = await open(page)
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
  await page.keyboard.press('Control+e')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('dolce')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
  expect(await boxText(page)).toBe('dolce')
})
