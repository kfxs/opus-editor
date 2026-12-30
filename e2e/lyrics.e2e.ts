import { test, expect } from './fixtures'
import { test as app, type Page } from '@playwright/test'

/**
 * THE SUNG WORDS — where they land, and where the box stands while they are typed (docs/plans/lyrics-plan.md L1).
 * A browser spec: a letter has no width in jsdom. y grows DOWNWARD.
 */

test('⭐ one LEVEL row, pushed by the lowest note; centred on its head, or left-aligned when held', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const put = (step: 'C' | 'G', octave: number, beat: number) =>
      h.engine.addNoteAtBeat({ step, octave, duration: 'q', measure: 1, beat: h.frac(beat, 1) })!.id
    const ids = [put('G', 4, 0), put('G', 4, 1), put('G', 4, 2), put('G', 4, 3)]
    h.engine.lyric.write(ids[0], 1, '“love,”', false)
    h.engine.lyric.write(ids[1], 1, 'ah', false)
    h.engine.lyric.hold(ids[2], 1)
    const read = () => {
      const svg = document.querySelector('svg')!.getBoundingClientRect()
      const box = (e: Element) => { const r = e.getBoundingClientRect(); return { left: r.left - svg.left, right: r.right - svg.left, bottom: r.bottom - svg.top, top: r.top - svg.top } }
      return {
        words: [...document.querySelectorAll('g.lyric text')].map(box),
        heads: h.noteheads().map(n => n.x),
        headWidth: [...document.querySelectorAll('g.notehead text')].map(box).map(b => b.right - b.left)[0],
        baselines: [...document.querySelectorAll<SVGTextElement>('g.lyric text')].map(t => {
          const m = t.getCTM()!
          return m.f + t.y.baseVal.getItem(0).value * m.d
        }),
        staffBottom: h.staves()[0].bottom,
      }
    }
    await h.render()
    const plain = read()
    put('C', 3, 3) // far below the staff, under neither word
    await h.render()
    return { plain, low: read() }
  })
  const { plain, low } = out
  expect(plain.words).toHaveLength(2)
  expect(plain.baselines[0]).toBeCloseTo(plain.baselines[1], 3)
  expect(plain.baselines[0] - plain.staffBottom, 'the default row: 3.6 spaces').toBeCloseTo(36, 0)
  // Quotes and comma are not of one width: the LETTERS are centred, so the whole is only near it.
  const mid = (w: { left: number; right: number }) => (w.left + w.right) / 2
  expect(Math.abs(mid(plain.words[0]) - (plain.heads[0] + plain.headWidth / 2))).toBeLessThan(4)
  expect(plain.words[1].left, '`ah` is held on: its left edge at the head\'s').toBeCloseTo(plain.heads[1], 0)
  expect(low.baselines[0], 'the low note pushes the WHOLE row').toBeGreaterThan(plain.baselines[0] + 10)
  expect(low.baselines[0]).toBeCloseTo(low.baselines[1], 3)
})

test('⭐ outside everything else below the staff: a dynamic and a pedal', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    const a = h.engine.addNoteAtBeat({ step: 'G', octave: 4, duration: 'h', measure: 1, beat: h.frac(0, 1) })!
    const b = h.engine.addNoteAtBeat({ step: 'G', octave: 4, duration: 'h', measure: 1, beat: h.frac(2, 1) })!
    h.engine.lyric.write(a.id, 1, 'la', false)
    await h.render()
    const alone = document.querySelector('g.lyric text')!.getBoundingClientRect()
    h.engine.pedal.createPedal([a.id, b.id])
    await h.render()
    const under = document.querySelector('g.lyric text')!.getBoundingClientRect()
    return { alone: alone.top, under: under.top, pedal: h.engine.getElementRegistry().getByType('pedal')[0]?.bbox, svg: document.querySelector('svg')!.getBoundingClientRect().top }
  })
  expect(out.pedal, 'the pedal drew').toBeTruthy()
  expect(out.under).toBeGreaterThan(out.alone + 5)
})

// ── Typing, in the REAL app ─────────────────────────────────────────────────────────────────────

/** Click the first note of the score. */
async function selectFirst(page: Page): Promise<void> {
  // The first BY PLACE: a redrawn bar's group goes to the end, so the page's order is not the music's.
  const at = await page.evaluate(() => {
    // …and by the glyph's own ORIGIN: its text box is the whole font em, whose middle is not the head.
    const at = [...document.querySelectorAll<SVGTextElement>('.score-zoom-layer svg g.notehead text')].map(t => {
      const o = new DOMPoint(t.x.baseVal.getItem(0).value, t.y.baseVal.getItem(0).value).matrixTransform(t.getScreenCTM()!)
      return { x: o.x + t.getBoundingClientRect().width / 2, y: o.y }
    })
    const top = Math.min(...at.map(p => p.y))
    return at.filter(p => p.y < top + 45).sort((a, b) => a.x - b.x)[0]
  })
  await page.mouse.click(at.x, at.y)
}

/** `count` notes typed one after another (a bar each: the entry opens on a whole rest), the FIRST one selected. */
async function melody(page: Page, count: number): Promise<void> {
  await page.goto('/opus-editor/index.html')
  await page.waitForSelector('.score-zoom-layer svg g.measure')
  await page.evaluate(() => document.fonts.ready)
  const opening = await page.evaluate(() => document.querySelector('.score-container')!.scrollTop)
  await selectFirst(page)
  for (let i = 0; i < count; i++) await page.keyboard.press('cd'[i % 2])
  await page.keyboard.press('Escape')
  await page.evaluate(top => { document.querySelector('.score-container')!.scrollTop = top }, opening)
  await page.waitForTimeout(200) // the scroll is reported, and answered, on later frames
  await selectFirst(page)
}

/** The open box against the n-th notehead from the left (one system). */
const boxOverHead = (page: Page, n: number) => page.evaluate((n) => {
  const el = document.querySelector('.text-edit-overlay') as HTMLElement
  const heads = [...document.querySelectorAll('.score-zoom-layer svg g.notehead text')]
    .filter(t => { const c = t.textContent!.codePointAt(0)!; return c >= 0xe0a0 && c <= 0xe0ff })
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
  const [b, h] = [el.getBoundingClientRect(), heads[n].getBoundingClientRect()]
  return {
    off: (b.left + b.right) / 2 - (h.left + h.right) / 2,
    under: b.top + b.height / 2 - (h.top + h.height / 2),
    focused: document.activeElement === el, text: el.textContent,
  }
}, n)

const sung = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll('.score-zoom-layer svg g.lyric text')]
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map(t => t.textContent))

app('⭐ Alt+L, then type: each box is centred under its own note, and nothing typed reaches the score', async ({ page }) => {
  await melody(page, 4)
  const notesBefore = await page.locator('.score-zoom-layer svg g.notehead text').count()
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await expect.poll(async () => (await boxOverHead(page, 0)).focused).toBe(true)
  // Letters that are note names and shortcuts, with NO pause: the box must have the focus from the first.
  await page.keyboard.type('dea')
  const first = await boxOverHead(page, 0)
  await page.keyboard.type('-gab ')
  const third = await boxOverHead(page, 2)
  await page.keyboard.type('ce')
  const typed = await boxOverHead(page, 2)
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-a.png` })
  await page.keyboard.press('Escape')

  expect([first.text, third.text, typed.text]).toEqual(['dea', '', 'ce'])
  for (const b of [first, third, typed]) {
    expect(b.focused).toBe(true)
    expect(Math.abs(b.off), 'centred on its head').toBeLessThan(2.5)
    expect(b.under, 'below it').toBeGreaterThan(8)
  }
  expect(await page.locator('.text-edit-overlay').count()).toBe(0)
  expect(await sung(page)).toEqual(['dea', 'gab', 'ce'])
  expect(await page.locator('.score-zoom-layer svg g.notehead text').count()).toBe(notesBefore)
})

app('⭐ the box stands exactly where the word is drawn', async ({ page }) => {
  await melody(page, 2)
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await expect.poll(async () => (await boxOverHead(page, 0)).focused).toBe(true)
  await page.keyboard.type('love')
  const rect = (selector: string) => page.evaluate((s) => {
    const r = document.querySelector(s)!.getBoundingClientRect()
    return { left: r.left, right: r.right, bottom: r.bottom }
  }, selector)
  const box = await rect('.text-edit-overlay')
  await page.keyboard.press('Enter')
  const word = await rect('.score-zoom-layer svg g.lyric text')
  expect(word.left).toBeCloseTo(box.left, -0.3)
  expect(word.right).toBeCloseTo(box.right, -0.3)
  expect(Math.abs(word.bottom - box.bottom)).toBeLessThan(3)
})

app('⭐ an accent typed with a dead key does not jump to the next note', async ({ page }) => {
  await melody(page, 2)
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await expect.poll(async () => (await boxOverHead(page, 0)).focused).toBe(true)
  // A real composition, through the browser's own input pipeline.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.imeSetComposition', { text: '´', selectionStart: 1, selectionEnd: 1 })
  await cdp.send('Input.insertText', { text: 'é' })
  await page.keyboard.type('l ')
  await page.keyboard.press('Escape')
  expect(await sung(page)).toEqual(['él'])
})

app('⭐ typing runs on past the bottom of the window: the score follows, and the box is on its note', async ({ page }) => {
  await melody(page, 45)
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await expect.poll(async () => (await boxOverHead(page, 0)).focused).toBe(true)
  const scrolledFrom = await page.evaluate(() => document.querySelector('.score-container')!.scrollTop)
  await page.keyboard.type('la '.repeat(44))
  if (process.env.SHOT2) await page.screenshot({ path: `${process.env.SHOT2}-b2.png`, fullPage: true })
  const last = await page.evaluate(() => {
    const el = document.querySelector('.text-edit-overlay') as HTMLElement
    const b = el.getBoundingClientRect()
    const v = document.querySelector('.score-container')!.getBoundingClientRect()
    const near = [...document.querySelectorAll('.score-zoom-layer svg g.notehead text')]
      .filter(t => { const c = t.textContent!.codePointAt(0)!; return c >= 0xe0a0 && c <= 0xe0ff })
      .map(t => t.getBoundingClientRect())
      .map(h => ({ off: Math.abs((h.left + h.right - b.left - b.right) / 2), under: b.top + b.height / 2 - h.top - h.height / 2 }))
      .filter(h => h.under > 0 && h.under < 90)
    return {
      onScreen: b.top >= v.top && b.bottom <= v.bottom, scrolled: document.querySelector('.score-container')!.scrollTop,
      off: Math.min(...near.map(h => h.off)), focused: document.activeElement === el,
    }
  })
  expect(last.focused).toBe(true)
  expect(last.scrolled, 'the score scrolled').toBeGreaterThan(scrolledFrom)
  expect(last.onScreen).toBe(true)
  expect(last.off, 'over a head').toBeLessThan(2.5)
})

app('⭐ a deleted note leaves its word on the rest; Alt+L there opens it, and emptying it takes it off', async ({ page }) => {
  await melody(page, 2)
  const word = () => page.evaluate(() => {
    const r = document.querySelector('.score-zoom-layer svg g.lyric text')?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top } : null
  })
  await page.keyboard.press('Alt+l')
  await page.keyboard.type('love')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Delete')
  expect(await sung(page)).toEqual(['love'])
  const waitingAt = (await word())!
  if (process.env.SHOT3) await page.screenshot({ path: `${process.env.SHOT3}-c.png` })

  // Nothing is selected after a delete: click the rest, right above its word (the staff's 4th line).
  const rest = await page.evaluate(() => {
    const word = document.querySelector('.score-zoom-layer svg g.lyric text')!.getBoundingClientRect()
    const rests = [...document.querySelectorAll<SVGTextElement>('.score-zoom-layer svg text')]
      .filter(t => t.textContent!.codePointAt(0) === 0xe4e3)
      .map(t => new DOMPoint(t.x.baseVal.getItem(0).value, t.y.baseVal.getItem(0).value).matrixTransform(t.getScreenCTM()!))
      .filter(p => p.y < word.top).sort((a, b) => a.x - b.x)
    return { x: word.left + word.width / 2, y: rests[0].y + 2 }
  })
  await page.mouse.click(rest.x, rest.y)
  await page.keyboard.press('Alt+l')
  const box = page.locator('.text-edit-overlay')
  await expect(box).toHaveText('love')
  const b = (await box.boundingBox())!
  expect(Math.abs(b.x + b.width / 2 - waitingAt.x), 'the box stands on the word').toBeLessThan(2.5)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Escape')
  expect(await sung(page)).toEqual([])
})

app('⭐⭐ a word held on: `space` draws a LINE, `-` draws hyphens — and `Alt+L`, `space` on the word mends it', async ({ page }) => {
  await melody(page, 4)
  const marks = () => page.evaluate(() =>
    [...document.querySelectorAll('.score-zoom-layer svg g.lyric-connector rect')].map(r => Math.round(Number(r.getAttribute('width')))))
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('que---')
  await page.keyboard.press('Escape')
  const unfinished = await marks()
  expect(unfinished, 'nothing to go on to: a line, whatever the key').toHaveLength(1)
  expect(unfinished[0]).toBeGreaterThan(20)
  // …which the other half of the word turns into hyphens.
  await selectFirst(page)
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('---la')
  await page.keyboard.press('Escape')
  const hyphens = await marks()
  expect(hyphens.length).toBeGreaterThan(0)
  expect(Math.max(...hyphens)).toBeLessThan(10)

  // Back on the word, its box says it is finished.
  await selectFirst(page)
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type(' ')
  await page.keyboard.press('Escape')
  const mended = await marks()
  expect(mended).toHaveLength(1)
  expect(mended[0]).toBeGreaterThan(20)
  expect(await sung(page)).toEqual(['que', 'la'])

  // …and typed with the wrong key first, the next key puts it right.
  await selectFirst(page)
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('- ')
  await page.keyboard.press('Escape')
  expect(await marks()).toEqual(mended)
})

app('⭐⭐ a sinalefa and a second line, typed: one word with a tie under it; line 2 three spaces under line 1', async ({ page }) => {
  await melody(page, 3)
  await page.keyboard.press('Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  await page.keyboard.type('mio_a')
  await page.keyboard.press('Control+Space')
  await page.keyboard.type('x-la')
  await page.keyboard.press('Control+-')
  await page.keyboard.type('la')
  await page.keyboard.press('Escape')
  await selectFirst(page)
  await page.keyboard.press('Shift+Alt+l')
  await page.waitForSelector('.text-edit-overlay')
  const box = (await page.locator('.text-edit-overlay').boundingBox())!
  await page.keyboard.type('glo-ria')
  await page.keyboard.press('Escape')
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-a2.png`, clip: { x: 330, y: 330, width: 400, height: 150 } })
  const drawn = await page.evaluate(() => {
    const runs = [...document.querySelectorAll<SVGTextElement>('.score-zoom-layer svg g.lyric text')].map(t => {
      const o = new DOMPoint(t.x.baseVal.getItem(0).value, t.y.baseVal.getItem(0).value).matrixTransform(t.getScreenCTM()!)
      return { text: t.textContent!.replace(/\u00A0/g, ' '), x: o.x, y: o.y, right: t.getBoundingClientRect().right }
    })
    const find = (text: string) => runs.find(r => r.text === text)!
    const line = document.querySelector('.score-zoom-layer svg g.lyric text')!.getScreenCTM()!.a * 10
    return { mio: find('mio'), a: find('a x'), tie: find('\uE550'), la: find('la-la'), glo: find('glo'), ria: find('ria'), space: line }
  })
  const { mio, a, tie, la, glo, ria, space } = drawn
  expect(a.x - mio.right).toBeCloseTo(1.25 * space, -0.3)
  expect(tie.y, 'under the text').toBeGreaterThan(mio.y + 0.2 * space)
  expect(tie.x).toBeGreaterThan(mio.x)
  expect(tie.x).toBeLessThan(a.x)
  expect(la, 'a typed hyphen stays in the word').toBeTruthy()
  expect(glo.y - mio.y).toBeCloseTo(3 * space, 0)
  expect(ria.y).toBeCloseTo(glo.y, 1)
  expect(Math.abs(box.y + box.height - glo.y), 'the box opened on line 2').toBeLessThan(10)
})

test('⭐ L5b: the staves and the systems move apart, and nothing touches what is below the words', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    h.engine.addStaffBelow(0)
    for (let i = 0; i < 24; i++) h.engine.addMeasure()
    const put = (octave: number, measure: number, s?: number) =>
      h.engine.addNoteAtBeat({ step: 'C', octave, duration: 'w', measure, beat: h.frac(0, 1), staff: s })!.id
    const low = put(3, 1)
    const under = put(6, 1, 1)
    const read = () => {
      const tops = [...new Set(h.staves().map(s => Math.round(s.top)))].sort((a, b) => a - b)
      const svg = document.querySelector('svg')!.getBoundingClientRect().top
      const baselines = [...document.querySelectorAll<SVGTextElement>('g.lyric text')].map(t => {
        const m = t.getCTM()!
        return m.f + t.y.baseVal.getItem(0).value * m.d
      })
      return { tops, svg, baselines, rect: h.engine.getMeasureRect(1)!, pitches: h.noteheads().map(n => n.y) }
    }
    await h.render()
    const plain = read()
    h.engine.lyric.write(low, 1, 'glo', false)
    h.engine.lyric.write(low, 2, 'plo', false)
    await h.render()
    const staves = read()
    for (const line of [1, 2, 3] as const) h.engine.lyric.write(under, line, 'glo', false)
    await h.render()
    return { plain, staves, systems: read() }
  })
  const { plain, staves, systems } = out
  const opened = (staves.tops[1] - staves.tops[0]) - (plain.tops[1] - plain.tops[0])
  expect(opened).toBeGreaterThan(30)
  expect(staves.rect.height - plain.rect.height, 'the bar\'s box grows with it').toBeCloseTo(opened, 0)
  // The lower staff's C6 (two ledger lines up) keeps clear of the second line's letters.
  const c6 = Math.min(...staves.pitches.filter(y => y > staves.tops[1] - 40 && y < staves.tops[1]))
  expect(c6 - Math.max(...staves.baselines)).toBeGreaterThan(15)
  // Three lines under the last staff: the next system goes down.
  expect(systems.tops[2] - systems.tops[1]).toBeGreaterThan(staves.tops[2] - staves.tops[1] + 10)
  expect(systems.tops[2] - Math.max(...systems.baselines)).toBeGreaterThan(30)
  if (process.env.SHOT) await score.screenshot({ path: `${process.env.SHOT}-room.png`, fullPage: true })
})
