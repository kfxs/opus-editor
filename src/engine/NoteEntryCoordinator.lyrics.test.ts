// @vitest-environment jsdom
/**
 * Subject: `./NoteEntryCoordinator` — a note CLICKED over one that has words (docs/plans/lyrics-plan.md §2): the
 * mouse path overwrites by its own rule (`entryOverwriteOps`), so it carries them itself. The keyboard's cases are
 * `__tests__/lyricsTravel`.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { MusicEngine } from './MusicEngine'
import { fracCreate } from '@/utils/fraction'
import { staffPosition } from '@/utils/pitchOrder'
import type { NoteDuration } from '@/types/music'

describe('NoteEntryCoordinator — a clicked note and the words under it', () => {
  let engine: MusicEngine
  beforeEach(() => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    engine = new MusicEngine({ container, width: 900, height: 500 })
    const id = engine.addNoteAtBeat({ step: 'C', octave: 4, duration: 'q', measure: 1, beat: fracCreate(0, 1) })!.id
    engine.lyric.write(id, 1, 'love', false)
  })

  const click = (step: 'C' | 'E', duration: NoteDuration) => {
    engine.renderScore()
    const registry = engine.getElementRegistry()
    const head = registry.getByMeasure(1).find(e => e.type === 'note' && e.beat === 0)!
    return engine.addNoteAtPosition({ x: head.headX!, y: registry.staffPositionToPixelY(staffPosition({ step, octave: 4 }), 1)! }, duration)
  }
  const words = () => engine.getScore().measures[0].slots
    .flatMap(s => (s.type === 'chord' ? s.lyrics ?? [] : [])).map(l => ('text' in l ? l.text : '_'))

  it('⭐ the SAME pitch, longer — the old note is deleted and rebuilt, and keeps its word', () => {
    expect(click('C', 'h')).not.toBeNull()
    expect(words()).toEqual(['love'])
  })

  it('another pitch joins the chord: the chord\'s word, once', () => {
    expect(click('E', 'q')).not.toBeNull()
    expect(words()).toEqual(['love'])
  })
})
