import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * THE HYPHENS AND THE HELD LINES (docs/plans/lyrics-plan.md §3, L3). A browser spec: a letter has no width in jsdom.
 * y grows DOWNWARD; 10px = one staff space.
 */

type Entry = string | null
/** One bar of quarter notes per four entries: `glo-` goes on, `_` is held, null is a note with nothing under it. */
const sing = (page: Page, entries: Entry[], staves = 1) => page.evaluate(async ({ entries, staves }) => {
  const h = window.__h
  if (staves > 1) h.engine.addStaffBelow(0)
  entries.forEach((entry, i) => {
    const bar = Math.floor(i / 4) + 1
    if (bar > h.engine.getScore().measures.length) h.engine.addMeasure()
    const n = h.engine.addNoteAtBeat({ step: 'B', octave: 4, duration: 'q', measure: bar, beat: h.frac(i % 4, 1) })!
    if (entry === '_') h.engine.lyric.hold(n.id, 1)
    else if (entry) h.engine.lyric.write(n.id, 1, entry.replace(/-$/, ''), entry.endsWith('-'))
  })
  await h.render()
}, { entries, staves })

const read = (page: Page) => page.evaluate(() => {
  const h = window.__h
  const svg = document.querySelector('svg')!.getBoundingClientRect()
  const box = (e: Element) => {
    const r = e.getBoundingClientRect()
    return { left: r.left - svg.left, right: r.right - svg.left, top: r.top - svg.top, bottom: r.bottom - svg.top }
  }
  const byPlace = (a: { left: number; top: number }, b: { left: number; top: number }) =>
    Math.abs(a.top - b.top) > 30 ? a.top - b.top : a.left - b.left
  return {
    marks: [...document.querySelectorAll('g.lyric-connector rect')].map(box).sort(byPlace),
    words: [...document.querySelectorAll<SVGTextElement>('g.lyric text')].map(t => {
      const m = t.getCTM()!
      return { ...box(t), text: t.textContent!, baseline: m.f + t.y.baseVal.getItem(0).value * m.d }
    }).sort(byPlace),
    heads: [...document.querySelectorAll('g.notehead text')].map(box).sort(byPlace),
    staves: h.staves().map(s => ({ x1: s.x1, x2: s.x2, top: s.top, measure: s.measure })),
  }
})
const middle = (b: { left: number; right: number }) => (b.left + b.right) / 2

test('⭐ a hyphen stands in the middle of its gap, half-way up a small letter; two words have none', async ({ score }) => {
  await sing(score, ['A-', 've', 'Ma-', 'ri-', 'a'])
  if (process.env.CONN1) await score.screenshot({ path: process.env.CONN1, fullPage: true })
  const { marks, words } = await read(score)
  expect(marks).toHaveLength(3)
  for (const [mark, i] of [[marks[0], 0], [marks[1], 2], [marks[2], 3]] as const) {
    expect(middle(mark)).toBeCloseTo((words[i].right + words[i + 1].left) / 2, 0)
    expect(mark.right - mark.left).toBeCloseTo(7, 1)
    expect(words[i].baseline - (mark.top + mark.bottom) / 2).toBeCloseTo(5, 0)
  }
})

test('⭐⭐ held over many notes, no hyphen stands under a notehead (Gould p. 448), and they stay about regular', async ({ score }) => {
  await sing(score, ['glo-', '_', '_', '_', '_', '_', '_', 'ria'])
  if (process.env.CONN6) await score.screenshot({ path: process.env.CONN6, fullPage: true })
  const { marks, heads } = await read(score)
  expect(marks.length).toBeGreaterThan(2)
  // A head from its left edge: the browser rounds its box up.
  for (const m of marks) for (const h of heads) expect(Math.max(h.left - m.right, m.left - (h.left + 12))).toBeGreaterThan(1.5)
  const steps = marks.slice(1).map((m, i) => middle(m) - middle(marks[i]))
  expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.3)
})

test('⭐ a held line runs on the baseline from the word to the last head; ⛔ none after a word on one note', async ({ score }) => {
  await sing(score, ['ah,', '_', '_', 'men'])
  if (process.env.CONN2) await score.screenshot({ path: process.env.CONN2, fullPage: true })
  const { marks, words, heads } = await read(score)
  expect(marks).toHaveLength(1)
  expect(marks[0].left - words[0].right).toBeCloseTo(3, 0)
  expect(marks[0].right).toBeCloseTo(heads[2].right, 0)
  expect(marks[0].bottom).toBeCloseTo(words[0].baseline, 1)
})

/** Twenty bars, with the word standing on the last note of the first system. */
async function acrossTheBreak(page: Page, build: (at: number) => Entry[]) {
  await sing(page, Array(80).fill(null))
  const at = await page.evaluate(() => {
    const s = window.__h.staves()
    return Math.max(...s.filter(x => Math.abs(x.top - s[0].top) < 5).map(x => x.measure)) * 4
  })
  await page.evaluate(async ({ entries, from }) => {
    const h = window.__h
    const ids = h.engine.getScore().measures.flatMap(m => m.slots.map(s => (s.type === 'chord' ? s.notes[0].id : s.id)))
    entries.forEach((entry, i) => {
      if (entry === '_') h.engine.lyric.hold(ids[from + i], 1)
      else if (entry) h.engine.lyric.write(ids[from + i], 1, entry.replace(/-$/, ''), entry.endsWith('-'))
    })
    await h.render()
  }, { entries: build(at), from: at - 1 })
  const all = await read(page)
  const [upper, lower] = [all.staves[0].top, Math.min(...all.staves.map(s => s.top).filter(t => t > all.staves[0].top + 30))]
  const on = (top: number) => <T extends { top: number }>(b: T) => b.top > top && b.top < top + 120
  return { ...all, lower, first: all.marks.filter(on(upper)), second: all.marks.filter(on(lower)), margin: Math.max(...all.staves.map(s => s.x2)), edge: Math.min(...all.staves.map(s => s.x1)) }
}

test('⭐⭐ at a system break the hyphen closes one system and is REPEATED on the next, before its syllable', async ({ score }) => {
  const r = await acrossTheBreak(score, () => ['glo-', 'ria'])
  if (process.env.CONN3) await score.screenshot({ path: process.env.CONN3, fullPage: true })
  expect([r.first.length, r.second.length]).toEqual([1, 1])
  expect(r.first[0].left).toBeGreaterThan(r.words[0].right)
  expect(r.first[0].right).toBeLessThan(r.margin)
  expect(r.second[0].right).toBeLessThan(r.words[1].left)
  expect(r.second[0].left).toBeGreaterThan(r.edge)
})

test('⭐⭐ a held line goes to the end of the system and resumes just before the first note', async ({ score }) => {
  const r = await acrossTheBreak(score, () => ['ah', '_', '_'])
  if (process.env.CONN4) await score.screenshot({ path: process.env.CONN4, fullPage: true })
  expect([r.first.length, r.second.length]).toEqual([1, 1])
  expect(r.margin - r.first[0].right).toBeLessThan(12)
  const lower = r.heads.filter(h => Math.abs((h.top + h.bottom) / 2 - r.lower) < 60).sort((a, b) => a.left - b.left)
  expect(r.second[0].left).toBeLessThan(lower[0].left)
  expect(r.second[0].left).toBeGreaterThan(r.edge)
  expect(r.second[0].right).toBeCloseTo(lower[1].right, 0)
})

test('🚨 in a bar that is MOVED and not redrawn, the marks go with it', async ({ score }) => {
  await sing(score, [null, null, null, null, 'glo-', '_', 'ria', null, null, null, null, null])
  const before = await read(score)
  await score.evaluate(async () => {
    const h = window.__h
    // Wider first bar: the second is carried along, its own shape unchanged.
    const id = h.engine.getScore().measures[0].slots.map(s => (s.type === 'chord' ? s.notes[0].id : s.id))[0]
    h.engine.lyric.write(id, 1, 'screeched-through-and-through', false)
    await h.render()
  })
  const after = await read(score)
  const wordsOf = (r: typeof before) => r.words.filter(w => w.text === 'glo' || w.text === 'ria')
  const moved = wordsOf(after)[0].left - wordsOf(before)[0].left
  expect(Math.abs(moved), 'the bar did move').toBeGreaterThan(5)
  // Not the middle of the gap: a head is there. As far from its word as before.
  const from = (r: typeof before) => middle(r.marks[0]) - wordsOf(r)[0].right
  expect(from(after)).toBeCloseTo(from(before), 0)
})

test('⭐ on a staff drawn SMALL, under a second one: everything is smaller and still in its place', async ({ score }) => {
  await sing(score, ['A-', 've', 'ah', '_', null, null, null, null], 2)
  await score.evaluate(async () => {
    window.__h.engine.setStaffSize(0, 0.7)
    await window.__h.render()
  })
  if (process.env.CONN5) await score.screenshot({ path: process.env.CONN5, fullPage: true })
  const { marks, words, heads } = await read(score)
  expect(marks).toHaveLength(2)
  expect(middle(marks[0])).toBeCloseTo((words[0].right + words[1].left) / 2, 0)
  expect(words[0].baseline - (marks[0].top + marks[0].bottom) / 2).toBeCloseTo(3.5, 0)
  expect(marks[1].bottom).toBeCloseTo(words[2].baseline, 1)
  // From its left edge: the browser rounds a small glyph's box up to whole pixels. A head is 12px at full size.
  const nearest = Math.min(...heads.map(h => Math.abs(h.left + 12 * 0.7 - marks[1].right)))
  expect(nearest, 'it ends at a head').toBeLessThan(0.3)
})
