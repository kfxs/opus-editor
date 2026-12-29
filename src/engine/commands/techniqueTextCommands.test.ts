import { describe, it, expect } from 'vitest'
import { techniqueTextCommands } from './techniqueTextCommands'
import { fakeCommandContext } from './fakeCommandContext'
import { fracCreate } from '@/utils/fraction'

/**
 * Subject: `./techniqueTextCommands` — what the commands add over `models/techniqueTextOps`: ONE undo
 * entry per edit, and ⛔ none on a refusal.
 */
describe('techniqueTextCommands', () => {
  const setup = () => {
    const ctx = fakeCommandContext()
    const n = ctx.score.addNote({ step: 'C', octave: 4, duration: 'q', measure: 1, beat: fracCreate(0, 1) })
    return { ctx, cmds: techniqueTextCommands(ctx), n }
  }

  it('add: one undo entry per technique, and two at one note are two', () => {
    const { ctx, cmds, n } = setup()
    expect(cmds.add(n.id, 'pizz.')).not.toBeNull()
    expect(cmds.add(n.id, 'con sord.')).not.toBeNull()
    expect(ctx.log).toEqual(['mutate:Add technique', 'mutate:Add technique'])
    expect(ctx.score.getScore().measures[0].techniques).toHaveLength(2)
  })

  it('⛔ refuses blank words or an id that names no event — and leaves no undo entry', () => {
    const { ctx, cmds, n } = setup()
    expect(cmds.add(n.id, ' ')).toBeNull()
    expect(cmds.add('nope', 'pizz.')).toBeNull()
    expect(ctx.undoEntries()).toBe(0)
  })

  it('remove: one undo entry, and ⛔ none for an id that names no technique', () => {
    const { ctx, cmds, n } = setup()
    const t = cmds.add(n.id, 'arco')!
    ctx.log.length = 0
    expect(cmds.remove(t.id)).toBe(true)
    expect(cmds.remove(t.id)).toBe(false)
    expect(ctx.log).toEqual(['mutate:Delete technique'])
  })

  it('⭐ a TYPED technique: the placement is a preview, the words make ONE undo entry', () => {
    const { ctx, cmds, n } = setup()
    const t = cmds.placeForTyping(n.id, 'Technique')!
    expect(ctx.undoEntries()).toBe(0)
    expect(cmds.commitTyped(t.id, 'pizz.')).toBe(true)
    expect(ctx.log).toEqual(['dirty', 'mutate:Add technique'])
    expect(ctx.score.getScore().measures[0].techniques![0].text).toBe('pizz.')
  })

  it('an abandoned box leaves nothing behind — not even an undo entry', () => {
    const { ctx, cmds, n } = setup()
    const t = cmds.placeForTyping(n.id, 'Technique')!
    expect(cmds.commitTyped(t.id, '')).toBe(false)
    expect(cmds.discardTyped(t.id)).toBe(true)
    expect(ctx.undoEntries()).toBe(0)
    expect(ctx.score.getScore().measures[0].techniques).toBeUndefined()
  })

  it('setText: one undo entry for new words, ⛔ none for blank or unchanged ones', () => {
    const { ctx, cmds, n } = setup()
    const t = cmds.add(n.id, 'pizz.')!
    ctx.log.length = 0
    expect(cmds.setText(t.id, 'pizz.')).toBe(false)
    expect(cmds.setText(t.id, '')).toBe(false)
    expect(cmds.setText(t.id, 'arco')).toBe(true)
    expect(ctx.log).toEqual(['mutate:Edit technique'])
  })
})
