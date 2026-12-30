import { describe, it, expect } from 'vitest'
import { HeldRuns } from './heldRuns'
import { ScoreModel } from './ScoreModel'
import { lyricHost, removeLyric, setHeld, setSyllable } from './lyricOps'
import { fracCreate as frac } from '@/utils/fraction'

/** Subject: `./heldRuns`. The edits that reach it are `engine/__tests__/lyricsTravel`. */
function sung() {
  const model = new ScoreModel('held')
  const score = model.getScore()
  const ids = (['C', 'D', 'E', 'F'] as const).map((step, i) =>
    model.addNote({ step, octave: 4, duration: 'q', measure: 1, beat: frac(i, 1) })!.id)
  setSyllable(score, ids[0], 1, 'A', false)
  setHeld(score, ids[1], 1)
  setSyllable(score, ids[2], 1, 'B', false)
  setHeld(score, ids[3], 1)
  return { score, ids, held: (i: number) => lyricHost(score, ids[i])!.lyrics }
}

describe('HeldRuns.settle', () => {
  it('🚨 B lost: its mark goes, ⛔ it does not lengthen A', () => {
    const s = sung()
    const runs = new HeldRuns()
    runs.settle(s.score)
    removeLyric(s.score, s.ids[2], 1)
    runs.settle(s.score)
    expect(s.held(1)).toEqual([{ line: 1, held: true }])
    expect(s.held(3)).toBeUndefined()
  })

  it('a score never seen before (a load, an undo) is taken as it is', () => {
    const s = sung()
    const runs = new HeldRuns()
    removeLyric(s.score, s.ids[0], 1)
    runs.settle(s.score)
    expect(s.held(1), 'untouched: there is nothing to compare with').toEqual([{ line: 1, held: true }])
  })
})
