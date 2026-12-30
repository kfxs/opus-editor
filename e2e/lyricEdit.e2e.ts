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

test('⭐ a click lights that word alone; `←/→` go along the words; `Ctrl` and a drag move it alone; reset and undo put it back', async ({ page }) => {
  await gloria(page)
  await click(page, 1)
  expect(await lit(page)).toEqual(['ri'])
  const before = await words(page)
  // Plain `←/→` read along the words, and stop at the last.
  await page.keyboard.press('ArrowLeft')
  expect(await lit(page)).toEqual(['Glo'])
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  expect(await lit(page)).toEqual(['a'])
  await page.keyboard.press('ArrowLeft')
  expect((await words(page)).map(w => w.x)).toEqual(before.map(w => w.x))
  await page.keyboard.press('Control+ArrowRight')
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
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-drag.png` })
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

test('⭐ Insert ▸ Text ▸ Lyrics ▸ Line 3 types on the third line of the selected note', async ({ page }) => {
  await gloria(page)
  const h = (await heads(page))[0]
  await page.mouse.click(h.x, h.y)
  await page.mouse.click(h.x, h.y, { button: 'right' })
  await page.getByText('Text', { exact: true }).last().hover()
  await page.getByText('Lyrics', { exact: true }).last().hover()
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-menu.png` })
  await page.getByText('Line 3', { exact: true }).click()
  await expect(page.locator('.text-edit-overlay')).toBeFocused()
  await page.keyboard.type('mio_a')
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-box.png` })
  await page.keyboard.press('Escape')
  const all = await page.evaluate(() => [...document.querySelectorAll('.score-zoom-layer svg g.lyric')].map(g => g.textContent))
  expect(all).toContain('mio\uE550a')
})

test('⭐ the held LINE: a click lights it, `Shift+Space` shortens it, `Delete` takes it off; hyphens too', async ({ page }) => {
  await gloria(page)
  const strokes = () => page.evaluate(() => [...document.querySelectorAll('.score-zoom-layer svg g.lyric-connector')].map(g => {
    const r = g.querySelector('rect')!.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, width: r.width, lit: !!g.querySelector('.selected-lyric') }
  }).sort((a, b) => a.x - b.x))
  // `ri` held on, through the box: its own word, then two notes.
  await click(page, 2)
  await page.keyboard.press('Delete')
  await page.waitForTimeout(450)
  await click(page, 1)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('   ')
  await page.keyboard.press('Escape')
  const long = (await strokes())[1]
  expect(long.width).toBeGreaterThan(80)
  await page.mouse.click(long.x, long.y + 2)
  expect((await strokes()).map(s => s.lit)).toEqual([false, true])
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-line.png` })
  await page.keyboard.press('Shift+Space')
  const short = (await strokes())[1]
  expect(short.width).toBeLessThan(long.width - 40)
  expect(short.lit, 'still selected').toBe(true)
  await page.keyboard.press('Space')
  expect((await strokes())[1].width).toBeCloseTo(long.width, 0)
  await page.keyboard.press('Delete')
  expect(await strokes()).toHaveLength(1)
  expect(await texts(page)).toEqual(['Glo', 'ri'])
  // The hyphen that is left.
  const hyphen = (await strokes())[0]
  await page.mouse.click(hyphen.x, hyphen.y)
  await page.keyboard.press('Delete')
  expect(await strokes()).toHaveLength(0)
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  expect(await strokes()).toHaveLength(2)
})

test('⭐ several words: `Ctrl`+click lights them together; the arrows, a drag and `Delete` take them all, in one undo each', async ({ page }) => {
  await gloria(page)
  const lit = () => page.evaluate(() => document.querySelectorAll('.score-zoom-layer svg g.lyric .selected-lyric').length)
  const wordBoxes = () => page.evaluate(() => [...document.querySelectorAll('.score-zoom-layer svg g.lyric text')].map(t => {
    const r = t.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }).sort((a, b) => a.x - b.x))
  await click(page, 0)
  await page.waitForTimeout(450)
  const at = await wordBoxes()
  await page.keyboard.down('Control')
  await page.mouse.click(at[1].x, at[1].y)
  await page.keyboard.up('Control')
  expect(await lit()).toBe(2)
  await page.keyboard.press('Control+ArrowRight')
  await page.keyboard.press('Control+ArrowDown')
  const nudged = await wordBoxes()
  for (const i of [0, 1]) {
    expect(nudged[i].x - at[i].x, `word ${i} right`).toBeGreaterThan(1)
    expect(nudged[i].y - at[i].y, `word ${i} down`).toBeGreaterThan(1)
  }
  expect(nudged[2]).toEqual(at[2])
  await page.waitForTimeout(450)
  await page.mouse.move(nudged[1].x, nudged[1].y)
  await page.mouse.down()
  await page.waitForTimeout(250)
  await page.mouse.move(nudged[1].x, nudged[1].y + 10)
  await page.mouse.move(nudged[1].x, nudged[1].y + 20)
  await page.mouse.up()
  const dragged = await wordBoxes()
  expect(dragged[0].y - nudged[0].y).toBeCloseTo(dragged[1].y - nudged[1].y, 1)
  expect(dragged[0].y - nudged[0].y).toBeGreaterThan(10)
  expect(await lit()).toBe(2)
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-many.png` })
  await page.keyboard.press('Delete')
  expect(await wordBoxes()).toHaveLength(at.length - 2)
  await page.keyboard.press('Control+z')
  expect(await wordBoxes()).toHaveLength(at.length)
  await page.keyboard.press('Control+z')
  expect((await wordBoxes())[0].y).toBeCloseTo(nudged[0].y, 1)
})

test('⭐ the hyphens and the held line go down with the words moved by hand, level with them', async ({ page }) => {
  await gloria(page)
  const ys = () => page.evaluate(() => [...document.querySelectorAll('.score-zoom-layer svg g.lyric-connector rect')]
    .map(r => r.getBoundingClientRect()).sort((a, b) => a.x - b.x).map(r => r.y))
  // `a` held on over the fourth note: hyphens and a line.
  await click(page, 2)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('  ')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(450)
  const before = await ys()
  const at = await words(page)
  expect(before).toHaveLength(4)
  await click(page, 0)
  await page.keyboard.down('Control')
  for (const i of [1, 2]) await page.mouse.click(at[i].x, at[i].y)
  await page.keyboard.up('Control')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
  const word = (await words(page))[0].y - at[0].y
  expect(word).toBeGreaterThan(5)
  const after = await ys()
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-lift.png` })
  after.forEach((y, i) => expect(y - before[i], `stroke ${i}`).toBeCloseTo(word, 1))
  await page.keyboard.press('Control+Backspace')
  ;(await ys()).forEach((y, i) => expect(y).toBeCloseTo(before[i], 1))
})

test('⭐ `Ctrl+Shift+A` selects the line of words, and the arrows move it level; the right-click menu does too', async ({ page }) => {
  await gloria(page)
  await click(page, 1)
  const at = await words(page)
  await page.keyboard.press('Control+Shift+A')
  expect(await lit(page)).toHaveLength(3)
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown')
  const down = await words(page)
  for (const i of [0, 1, 2]) expect(down[i].y - at[i].y, `word ${i}`).toBeCloseTo(down[0].y - at[0].y, 1)
  expect(down[0].y).toBeGreaterThan(at[0].y + 5)
  await page.keyboard.press('Control+Backspace')
  expect((await words(page))[2].y).toBeCloseTo(at[2].y, 1)
  await page.waitForTimeout(450)
  await page.keyboard.press('Escape')
  await click(page, 0)
  expect(await lit(page)).toEqual(['Glo'])
  await page.mouse.click(at[0].x, at[0].y, { button: 'right' })
  await page.getByText('Select', { exact: true }).last().click()
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-row.png` })
  await page.getByText('Line of Lyrics in This System').click()
  expect(await lit(page)).toHaveLength(3)
})

test('⭐ `Ctrl+C` on words takes them without their notes; `Ctrl+V` on a note puts them down note by note', async ({ page }) => {
  await gloria(page)
  await click(page, 0)
  await page.waitForTimeout(450)
  const ri = (await words(page))[1]
  await page.keyboard.down('Control')
  await page.mouse.click(ri.x, ri.y)
  await page.keyboard.up('Control')
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Escape')
  const count = (await heads(page)).length
  const third = (await heads(page))[2]
  await page.mouse.click(third.x, third.y)
  await page.keyboard.press('Control+v')
  expect(await texts(page)).toEqual(['Glo', 'ri', 'Glo', 'ri'])
  expect(await lit(page)).toEqual(['Glo', 'ri'])
  expect(await heads(page)).toHaveLength(count)
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-paste.png` })
  await page.keyboard.press('Control+z')
  expect(await texts(page)).toEqual(['Glo', 'ri', 'a'])
})

test('⭐ right-click while typing: a letter, a quote and the elision go in at the caret, and are drawn', async ({ page }) => {
  await gloria(page)
  await click(page, 2)
  await page.keyboard.press('Enter')
  await page.waitForSelector('.text-edit-overlay')
  const pick = async (...rows: string[]) => {
    const box = (await page.locator('.text-edit-overlay').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' })
    for (const [i, row] of rows.entries()) {
      const item = page.getByText(row, { exact: true }).last()
      if (i < rows.length - 1) await item.hover()
      if (process.env.SHOT && i) await page.screenshot({ path: `${process.env.SHOT}-menu-${row.codePointAt(0)}.png` })
      if (i === rows.length - 1) await item.click()
      else await page.waitForTimeout(400)
    }
  }
  await page.keyboard.press('Control+a')
  await pick('Quotation Marks', '„')
  await page.keyboard.type('m')
  await pick('Accented Letters', 'é')
  await pick('Elision  a‿e')
  await page.keyboard.type('a')
  await page.keyboard.press('Escape')
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-accents.png` })
  // The tie is a glyph of the music font, drawn after the letters.
  expect((await texts(page))[2].replace(/[\uE000-\uF8FF]/g, '')).toBe('„méa')
})
