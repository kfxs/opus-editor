import { describe, it, expect } from 'vitest'
import { ScoreModel } from './ScoreModel'
import { moveHoldEnd, removeConnector, stopHolding } from './heldOps'
import { isSyllable, lyricHost, lyricOn, setHeld, setSyllable } from './lyricOps'
import { fracCreate as frac } from '@/utils/fraction'

/** Subject: `./heldOps` — the line or the hyphens after a syllable, made longer, shorter, or taken off. */
function setup(pattern: string) {
  const model = new ScoreModel('words')
  const score = model.getScore()
  const parts = pattern.split(' ')
  const ids = parts.map((_, i) => model.addNote({ step: 'C', octave: 4, duration: '8', measure: 1, beat: frac(i, 2) })!.id)
  parts.forEach((p, i) => {
    if (p === '_') setHeld(score, ids[i], 1)
    else if (p !== '.') setSyllable(score, ids[i], 1, p.replace('-', ''), p.endsWith('-'))
  })
  const words = () => ids.map(id => lyricOn(lyricHost(score, id)!, 1))
    .map(l => !l ? '.' : isSyllable(l) ? l.text + (l.continues ? '-' : '') : '_').join(' ')
  const id = (i: number) => (lyricOn(lyricHost(score, ids[i])!, 1) as { id: string }).id
  return { score, ids, words, id }
}

describe('moveHoldEnd', () => {
  it('⭐ a note longer, up to the next syllable; a note shorter, down to none', () => {
    const { score, words, id } = setup('si _ . la')
    expect(moveHoldEnd(score, id(0), 1)).toBe(true)
    expect(words()).toBe('si _ _ la')
    expect(moveHoldEnd(score, id(0), 1), 'another word stands there').toBe(false)
    moveHoldEnd(score, id(0), -1)
    moveHoldEnd(score, id(0), -1)
    expect(words()).toBe('si . . la')
    expect(moveHoldEnd(score, id(0), -1)).toBe(false)
  })

  it('a run marked only at its LAST note loses one note, not all of it', () => {
    const { score, ids, words, id } = setup('si _ _ _')
    for (const i of [1, 2]) delete lyricHost(score, ids[i])!.lyrics
    expect(words()).toBe('si . . _')
    moveHoldEnd(score, id(0), -1)
    expect(words()).toBe('si . _ .')
  })

  it('hyphens stay hyphens', () => {
    const { score, words, id } = setup('glo- _ _ ria')
    moveHoldEnd(score, id(0), -1)
    expect(words()).toBe('glo- _ . ria')
  })
})

it('stopHolding takes this mark and the ones after it, ⛔ never a syllable', () => {
  const { score, ids, words } = setup('si _ _ _ la _')
  expect(stopHolding(score, ids[2], 1)).toBe(true)
  expect(words()).toBe('si _ . . la _')
  expect(stopHolding(score, ids[2], 1)).toBe(false)
  expect(stopHolding(score, ids[4], 1)).toBe(false)
})

it.each([
  ['si _ _ la', 'si . . la'],
  ['que- _ _ la', 'que . . la'],
  ['com- ba .', 'com ba .'],
])('⭐ removeConnector: %s → %s', (from, to) => {
  const { score, words, id } = setup(from)
  expect(removeConnector(score, id(0))).toBe(true)
  expect(words()).toBe(to)
  expect(removeConnector(score, id(0))).toBe(false)
})
