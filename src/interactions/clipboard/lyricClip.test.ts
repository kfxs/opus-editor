import { describe, it, expect, vi } from 'vitest'
import { MusicEngine } from '../../engine/MusicEngine'
import { createEditorState } from '../state/EditorState'
import type { RenderController } from '../controllers/RenderController'
import type { SelectionController } from '../controllers/SelectionController'
import { fracCreate as frac } from '../../utils/fraction'
import { ClipboardController } from './ClipboardController'
import { selectedSyllables } from './lyricClip'

/** Subject: `./lyricClip`, driven through the clipboard that holds it. */
vi.mock('../../engine/rendering/ScoreRenderer', async () => (await import('@/testing/engineStubs')).scoreRendererStub())
vi.mock('../../engine/audio/PlaybackEngine', async () => (await import('@/testing/engineStubs')).playbackEngineStub())

function setup() {
  const engine = new MusicEngine({ container: {} as unknown as HTMLElement, width: 800, height: 400 })
  engine.addMeasure()
  const add = (measure: number, beat: number) =>
    engine.addNoteAtBeat({ step: 'C', octave: 4, duration: 'q', measure, beat: frac(beat, 1) })!.id
  const from = [add(1, 0), add(1, 1)]
  const to = [add(2, 0), add(2, 1)]
  engine.lyric.write(from[0], 1, 'la', false)
  engine.lyric.write(from[1], 1, 'vi', true)
  const state = createEditorState()
  const clipboard = new ClipboardController(() => engine, state,
    { selectNote: vi.fn(), selectNotes: vi.fn() } as unknown as SelectionController,
    { renderScore: vi.fn() } as unknown as RenderController)
  const text = (note: string, line = 1) => (engine.lyric.on(note, line) as { text?: string } | undefined)?.text
  const word = (note: string, line = 1) => (engine.lyric.on(note, line) as { id: string }).id
  const take = (...ids: string[]) => {
    state.selectedItems = new Map(ids.map(id => [`lyricSyllable:${id}`, { kind: 'lyricSyllable', id }]))
    clipboard.copy()
    state.selectedItems = new Map()
  }
  return { engine, state, clipboard, from, to, text, word, take }
}

describe('words on the clipboard', () => {
  it('⭐ several, pasted onto a note: the words alone, selected, and one undo', () => {
    const { engine, state, clipboard, from, to, text, word, take } = setup()
    take(word(from[0]), word(from[1]))
    state.selectedItems = new Map([['note:' + to[0], { kind: 'note', id: to[0] }]])
    clipboard.paste()
    expect(to.map(n => text(n))).toEqual(['la', 'vi'])
    expect(selectedSyllables(state)).toEqual(to.map(n => word(n)))
    engine.undo()
    expect(to.map(n => text(n))).toEqual([undefined, undefined])
  })

  it('onto a selected syllable of line 2: they take its line', () => {
    const { engine, state, clipboard, from, text, word, take } = setup()
    engine.lyric.write(from[0], 2, 'x', false)
    take(word(from[0]), word(from[1]))
    state.selectedElement = { kind: 'lyricSyllable', id: word(from[0], 2) }
    clipboard.paste()
    expect(from.map(n => text(n, 2))).toEqual(['la', 'vi'])
    expect(from.map(n => text(n))).toEqual(['la', 'vi'])
  })

  it('nothing selected: the next click says where', () => {
    const { state, clipboard, from, to, text, word, take } = setup()
    take(word(from[0]))
    clipboard.paste()
    expect(state.pastePlacementArmed).toBe(true)
    clipboard.pasteAt(2, frac(1, 1), 0)
    expect(text(to[1])).toBe('la')
  })
})
