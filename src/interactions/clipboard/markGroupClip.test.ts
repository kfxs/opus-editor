/** Subject: `./markGroupClip` — marks with no note, copied as one group, pasted keeping their spacing. */
import { describe, it, expect, vi } from 'vitest'
import { MusicEngine } from '../../engine/MusicEngine'
import { copyMarkGroup, pasteMarkGroup } from './markGroupClip'
import { fracCreate as frac, fracToNumber } from '../../utils/fraction'

vi.mock('../../engine/rendering/ScoreRenderer', async () => (await import('@/testing/engineStubs')).scoreRendererStub())
vi.mock('../../engine/audio/PlaybackEngine', async () => (await import('@/testing/engineStubs')).playbackEngineStub())

describe('markGroupClip', () => {
  const setup = () => {
    const engine = new MusicEngine({ container: {} as unknown as HTMLElement, width: 800, height: 400 })
    engine.addMeasure()
    for (const [m, b] of [[1, 0], [1, 1], [2, 0], [2, 1]] as const) {
      engine.addNoteAtBeat({ step: 'E', octave: 4, duration: 'q', measure: m, beat: frac(b, 1) })
    }
    return engine
  }

  it('keeps the members\' DISTANCE: the earliest lands on the anchor, the next one beat later', () => {
    const engine = setup()
    const p = engine.dynamic.addDynamic(1, { beat: frac(0, 1), text: 'dolce' })!
    const f = engine.dynamic.addDynamic(1, { beat: frac(1, 1), text: 'espress.' })!
    const group = copyMarkGroup(engine, [{ kind: 'dynamic', id: f.id }, { kind: 'dynamic', id: p.id }])!
    expect(group.members.map(m => fracToNumber(m.offset)).sort()).toEqual([0, 1])
    const made = pasteMarkGroup(engine, group, { measure: 2, beat: frac(0, 1), staff: 0 })
    expect(made).toHaveLength(2)
    expect(engine.getScore().measures[1].dynamics!.map(d => [fracToNumber(d.beat), d.text]).sort())
      .toEqual([[0, 'dolce'], [1, 'espress.']])
  })

  it('one mark is not a group — the element clipboard holds it', () => {
    const engine = setup()
    const p = engine.dynamic.addDynamic(1, { beat: frac(0, 1), text: 'dolce' })!
    expect(copyMarkGroup(engine, [{ kind: 'dynamic', id: p.id }])).toBeNull()
  })
})
