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
})
