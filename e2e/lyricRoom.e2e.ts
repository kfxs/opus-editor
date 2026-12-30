import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * THE WORDS MAKE ROOM (docs/plans/lyrics-plan.md §4, L2). A browser spec: a letter has no width in jsdom.
 */

/** Every word drawn, by row (one baseline), left to right, with the gap to the one after; and the staff's edges. */
const readRows = (page: Page) => page.evaluate(() => {
  const h = window.__h
  const svg = document.querySelector('svg')!.getBoundingClientRect()
  const rows = new Map<number, { text: string; left: number; right: number }[]>()
  for (const t of document.querySelectorAll<SVGTextElement>('g.lyric text')) {
    const r = t.getBoundingClientRect()
    const key = Math.round(r.top)
    rows.set(key, [...(rows.get(key) ?? []), { text: t.textContent!, left: r.left - svg.left, right: r.right - svg.left }])
  }
  const staves = h.staves()
  return {
    rows: [...rows.values()].map(row => row.sort((a, b) => a.left - b.left)),
    left: Math.min(...staves.map(s => s.x1)), right: Math.max(...staves.map(s => s.x2)),
  }
})
const gapsOf = (row: { left: number; right: number }[]) => row.slice(1).map((w, i) => w.left - row[i].right)

const WORDS = ['strength', 'I', 'through', 'a', 'breathed', 'thought', 'oh', 'screeched', 'stretched', 'be', 'scratched', 'at']

test('⭐ long words never meet: in the bar, across barlines, at the margins', async ({ score }) => {
  await score.evaluate(async words => {
    const h = window.__h
    for (let i = 0; i < 48; i++) {
      const bar = Math.floor(i / 4) + 1
      if (bar > h.engine.getScore().measures.length) h.engine.addMeasure()
      const n = h.engine.addNoteAtBeat({ step: 'B', octave: 4, duration: 'q', measure: bar, beat: h.frac(i % 4, 1) })!
      h.engine.lyric.write(n.id, 1, words[i % words.length], false)
    }
    await h.render()
  }, WORDS)
  if (process.env.ROOM1) await score.screenshot({ path: process.env.ROOM1, fullPage: true })
  const { rows, left, right } = await readRows(score)
  expect(rows.length).toBeGreaterThan(2)
  expect(rows.flat()).toHaveLength(48)
  for (const row of rows) {
    // Gould's tightest, half a staff space: 5px.
    expect(Math.min(...gapsOf(row))).toBeGreaterThan(4)
    expect(row[0].left).toBeGreaterThan(left - 0.5)
    expect(row[row.length - 1].right).toBeLessThan(right + 0.5)
  }
})

test('⭐ over quavers on another staff the room is shared by the notes between, and the staves stay aligned', async ({ score }) => {
  await score.evaluate(async () => {
    const h = window.__h
    h.engine.addStaffBelow(0)
    for (let b = 0; b < 4; b++) {
      const n = h.engine.addNoteAtBeat({ step: 'B', octave: 4, duration: 'q', measure: 1, beat: h.frac(b, 1) })!
      h.engine.lyric.write(n.id, 1, 'stretched', false)
      for (let k = 0; k < 2; k++) h.engine.addNoteAtBeat({ step: 'B', octave: 4, duration: '8', measure: 1, beat: h.frac(b * 2 + k, 2), staff: 1 })
    }
    await h.render()
  })
  if (process.env.ROOM2) await score.screenshot({ path: process.env.ROOM2, fullPage: true })
  const { rows } = await readRows(score)
  expect(Math.min(...gapsOf(rows[0]))).toBeGreaterThan(4)
  const heads = await score.evaluate(() => {
    const r = [...document.querySelectorAll('g.notehead text')].map(t => t.getBoundingClientRect())
    const top = Math.min(...r.map(b => b.top))
    const xs = (upper: boolean) => r.filter(b => (b.top < top + 40) === upper).map(b => b.left).sort((a, b) => a - b)
    return { upper: xs(true), lower: xs(false) }
  })
  expect(heads.upper).toHaveLength(4)
  expect(heads.lower).toHaveLength(8)
  heads.upper.forEach((x, i) => expect(heads.lower[i * 2]).toBeCloseTo(x, 1))
  const steps = heads.lower.slice(1, 7).map((x, i) => x - heads.lower[i])
  expect(Math.max(...steps) - Math.min(...steps), 'evenly shared').toBeLessThan(1)
})

test('⭐ a changed FIRST word moves the bar before it, which is otherwise unchanged', async ({ score }) => {
  const out = await score.evaluate(async () => {
    const h = window.__h
    h.engine.addMeasure()
    const put = (measure: number, beat: number) =>
      h.engine.addNoteAtBeat({ step: 'B', octave: 4, duration: 'q', measure, beat: h.frac(beat, 1) })!.id
    const a = [0, 1, 2, 3].map(b => put(1, b))
    const b = [0, 1, 2, 3].map(x => put(2, x))
    h.engine.lyric.write(a[3], 1, 'stretched', false)
    h.engine.lyric.write(b[0], 1, 'a', false)
    await h.render()
    h.engine.lyric.write(b[0], 1, 'screeched-through', false)
    await h.render()
    return h.noteheads().length
  })
  expect(out).toBe(8)
  const { rows } = await readRows(score)
  expect(Math.min(...gapsOf(rows[0]))).toBeGreaterThan(4)
})

test('⭐ a bar squeezed BY HAND stops at its words', async ({ score }) => {
  await score.evaluate(async () => {
    const h = window.__h
    for (let b = 0; b < 4; b++) {
      const n = h.engine.addNoteAtBeat({ step: 'B', octave: 4, duration: 'q', measure: 1, beat: h.frac(b, 1) })!
      h.engine.lyric.write(n.id, 1, 'stretched', false)
    }
    await h.render()
    for (let i = 0; i < 20; i++) { h.engine.nudgeBarWidth(1, -40); await h.render() }
  })
  const { rows } = await readRows(score)
  expect(Math.min(...gapsOf(rows[0]))).toBeGreaterThan(4)
})

test('⭐ his report: com-ba and te co — Gould\'s row holds the hyphen AND keeps the quavers nearly equal', async ({ score }) => {
  await score.evaluate(async () => {
    const h = window.__h
    for (let i = 1; i < 12; i++) h.engine.addMeasure()
    const notes: [number, 'q' | '8', number, number, string, boolean][] = [
      [1, 'q', 0, 1, 'Al', false], [1, '8', 1, 1, 'com', true], [1, '8', 3, 2, 'ba', true],
      [1, '8', 2, 1, 'te', false], [1, '8', 5, 2, 'co', true], [1, 'q', 3, 1, 'reed', false],
      [2, 'q', 0, 1, 'ba', true], [2, 'q', 1, 1, 'ya', true], [2, '8', 2, 1, 'me', true],
      [2, '8', 5, 2, 'ses', false], [2, 'q', 3, 1, 'que', false],
      [3, 'q', 0, 1, 'la', false], [3, 'q', 1, 1, 'pa', true], [3, 'q', 2, 1, 'tria', false],
    ]
    for (const [measure, duration, a, b, text, continues] of notes) {
      const n = h.engine.addNoteAtBeat({ step: 'B', octave: 4, duration, measure, beat: h.frac(a, b) })!
      h.engine.lyric.write(n.id, 1, text, continues)
    }
  })
  const drawn = async (rule: string) => {
    await score.evaluate(async name => {
      const gap = await import(/* @vite-ignore */ '/opus-editor/src/engine/layout/lyricGap.ts' as string)
      gap.setLyricGapRule(name)
      await window.__h.render()
    }, rule)
    if (process.env.ROOM3) await score.screenshot({ path: `${process.env.ROOM3}_${rule}.png`, clip: { x: 0, y: 20, width: 1000, height: 140 } })
    const { rows } = await readRows(score)
    // Rests are drawn as noteheads too: the first line's notes stand on one height, the middle line.
    const xs = await score.evaluate(() => {
      const heads = [...document.querySelectorAll('g.notehead text')].map(t => t.getBoundingClientRect())
      const y = heads[0].top
      return heads.filter(b => Math.abs(b.top - y) < 0.5).map(b => b.left).sort((a, b) => a - b)
    })
    if (process.env.ROOM3) console.log('ROW', rule, 'com-ba', xs[2] - xs[1], 'te-co', xs[4] - xs[3])
    expect(Math.min(...gapsOf(rows[0])), rule).toBeGreaterThan(0)
    const quavers = [1, 2, 3, 4].map(i => xs[i + 1] - xs[i])
    return { hyphen: gapsOf(rows[0])[1], step: quavers[0], ratio: Math.max(...quavers) / Math.min(...quavers) }
  }
  const gould = await drawn('gould')
  const lilypond = await drawn('lilypond')
  await drawn('musescore')
  await drawn('verovio')
  // One staff space, less the side bearings of the letters: 10px.
  expect(gould.hyphen, 'the hyphen has its room').toBeGreaterThan(9)
  expect(gould.ratio, 'the four quavers stay nearly equal').toBeLessThan(1.25)
  expect(lilypond.step, 'a re-armed row moves the notes').toBeLessThan(gould.step - 5)
})
