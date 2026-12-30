import { describe, it, expect } from 'vitest'
import { lyricCommands } from './lyricCommands'
import { fakeCommandContext } from './fakeCommandContext'
import { fracCreate as frac } from '@/utils/fraction'

/** Subject: `./lyricCommands` — ONE undo entry per syllable, none when nothing changed. */
describe('lyricCommands', () => {
  it('records each change once, and ⛔ nothing for a repeat or a refusal', () => {
    const ctx = fakeCommandContext()
    const id = ctx.score.addNote({ step: 'C', octave: 4, duration: 'q', measure: 1, beat: frac(0, 1) })!.id
    const lyric = lyricCommands(ctx)
    expect(lyric.hold(id, 1), 'no word to hold').toBe(false)
    expect(lyric.write(id, 1, 'love', false)).toBe(true)
    expect(lyric.write(id, 1, 'love', false)).toBe(false)
    expect(lyric.on(id, 1)).toMatchObject({ text: 'love' })
    expect(lyric.remove(id, 1)).toBe(true)
    expect(lyric.remove(id, 1)).toBe(false)
    expect(ctx.log).toEqual(['mutate:Write lyric', 'mutate:Delete lyric'])
    expect(lyric.next(id)).toBeNull()
  })

  it('⭐ one syllable by its id: nudge, drag, reset, move, delete — one entry each, none for a refusal', () => {
    const ctx = fakeCommandContext()
    const [a, b] = [0, 1].map(n => ctx.score.addNote({ step: 'C', octave: 4, duration: 'q', measure: 1, beat: frac(n, 1) })!.id)
    const lyric = lyricCommands(ctx)
    lyric.write(a, 1, 'love', false)
    const { id } = lyric.on(a, 1) as { id: string }
    ctx.log.length = 0
    expect(lyric.reset(id), 'never moved').toBe(false)
    lyric.nudge(id, 0.5, -1)
    lyric.previewNudge(id, 0.5, 0)
    lyric.commitDrag()
    expect(lyric.offsetOf(id)).toEqual({ x: 1, y: -1 })
    ctx.allow.page = false
    expect(lyric.nudge(id, 1, 0)).toBe(false)
    expect(lyric.reset(id)).toBe(true)
    expect(lyric.move(id, 1)).toBe(true)
    expect(lyric.whereIs(id)).toEqual({ noteId: b, line: 1 })
    expect(lyric.move(id, 1)).toBe(false)
    expect(lyric.removeSyllable(id)).toBe(true)
    expect(lyric.removeSyllable(id)).toBe(false)
    expect(ctx.log).toEqual([
      'mutate:Move lyric', 'dirty', 'previewed:Move lyric', 'mutate:Reset lyric position', 'mutate:Move lyric', 'mutate:Delete lyric',
    ])
  })
})
