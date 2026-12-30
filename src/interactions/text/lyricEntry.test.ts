import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeEngine } from '@/testing/makeEngine'
import { createEditorState } from '../state/EditorState'
import { TextEditController, type TextEditDom, type TextEditMountOptions } from './TextEditController'
import { editSelectedLyric, insertLyricOnSelection, lyricActions, type LyricEntryDeps } from './lyricEntry'
import { SHORTCUTS } from '../../shortcuts/ShortcutConfig'
import { fracCreate as frac } from '@/utils/fraction'
import type { Lyric } from '@/types/music'

vi.mock('../../engine/rendering/ScoreRenderer', async () => (await import('@/testing/engineStubs')).scoreRendererStub())
vi.mock('../../engine/audio/PlaybackEngine', async () => (await import('@/testing/engineStubs')).playbackEngineStub())

/** Subject: `./lyricEntry` (with `./LyricTextSource`) — the typing, over the REAL engine and text controller; only
 *  the box's DOM is a fake. Where the box stands is `e2e/lyrics.e2e.ts`. */
class FakeBox implements TextEditDom {
  text = ''
  opts: TextEditMountOptions | null = null
  mount(opts: TextEditMountOptions): void { this.opts = opts; this.text = opts.text }
  getText(): string { return this.text.trim() }
  unmount(): void { this.opts = null }
}

let engine: ReturnType<typeof makeEngine>
let box: FakeBox
let deps: LyricEntryDeps
let notes: string[]

beforeEach(() => {
  engine = makeEngine()
  engine.addMeasure()
  // C D (rest) F ‖ G
  const put = (step: 'C' | 'D' | 'F' | 'G', measure: number, beat: number) =>
    engine.addNoteAtBeat({ step, octave: 4, duration: 'q', measure, beat: frac(beat, 1) })!.id
  notes = [put('C', 1, 0), put('D', 1, 1), put('F', 1, 3), put('G', 2, 0)]
  const state = createEditorState()
  box = new FakeBox()
  const textEdit = new TextEditController(state, box)
  state.selectedNoteId = notes[0]
  deps = {
    state,
    ensureVisible: vi.fn(),
    editors: {
      getEngine: () => engine, getTextEdit: () => textEdit, getCanvas: () => null,
      render: vi.fn(), getZoom: () => 1, select: vi.fn(),
    },
  }
})

/** Type into the open box: `-` and space act, anything else is a letter. */
const type = (text: string) => {
  for (const ch of text) {
    if (box.opts?.actionKeys?.includes(ch)) box.opts.onAction!(ch)
    else box.text += ch
  }
}
const words = () => notes.map(id => engine.lyric.on(id, 1)).map((l: Lyric | undefined) =>
  !l ? '.' : 'held' in l ? '_' : l.text + (l.continues ? '-' : '')).join(' ')

describe('typing under a melody', () => {
  it('⭐ hyphen and space go from note to note, over the rest and the barline', () => {
    insertLyricOnSelection(deps)
    type('Glo-ri-a in')
    box.opts!.onCommit()
    expect(words()).toBe('Glo- ri- a in')
    expect(deps.state.editingText).toBeNull()
  })

  it('⭐ an extra space or hyphen HOLDS the syllable on that note', () => {
    insertLyricOnSelection(deps)
    type('ah  men ')
    expect(words()).toBe('ah _ men .')
  })

  it('⛔ a stray space before any word writes nothing, and still moves on', () => {
    insertLyricOnSelection(deps)
    type(' ah')
    box.opts!.onEscape()
    expect(words()).toBe('. ah . .')
  })

  it('after the last note, typing finishes', () => {
    deps.state.selectedNoteId = notes[3]
    insertLyricOnSelection(deps)
    type('end ')
    expect(words()).toBe('. . . end')
    expect(box.opts).toBeNull()
    expect(deps.state.editingText).toBeNull()
  })

  it('one undo entry per syllable, and none for walking over words already there', () => {
    insertLyricOnSelection(deps)
    type('one two ')
    box.opts!.onEscape()
    insertLyricOnSelection(deps)
    type('  ') // each box holds its syllable; the space leaves it as it is
    box.opts!.onEscape()
    expect(words()).toBe('one two . .')
    engine.undo()
    expect(words()).toBe('one . . .')
  })
})

describe('a syllable already there', () => {
  beforeEach(() => { engine.lyric.write(notes[0], 1, 'love', true) })

  it('opens with its text; Escape and Enter leave its hyphen alone', () => {
    insertLyricOnSelection(deps)
    expect(box.text).toBe('love')
    box.text = 'lov'
    box.opts!.onCommit()
    expect(words()).toBe('lov- . . .')
  })

  it('⭐ emptied, it is deleted', () => {
    insertLyricOnSelection(deps)
    box.text = ''
    box.opts!.onEscape()
    expect(words()).toBe('. . . .')
  })

  it('space ends the word it had going on', () => {
    insertLyricOnSelection(deps)
    type(' ')
    expect(words()).toBe('love . . .')
  })
})

describe('Alt+L', () => {
  it('is bound to the action registered here', () => {
    expect(SHORTCUTS['Alt+l'].action).toBe('insertLyricOnSelection')
    expect(Object.keys(lyricActions(deps, vi.fn()))).toEqual(['insertLyricOnSelection', 'insertSecondLyricOnSelection', 'moveLyricOrPressSpace', 'moveLyricBack', 'selectLyricRow'])
  })

  it('does nothing on a rest, or with nothing selected', () => {
    const rest = engine.getScore().measures[0].slots.find(s => s.type === 'rest')!
    for (const id of [null, rest.id]) {
      deps.state.selectedNoteId = id
      expect(insertLyricOnSelection(deps)).toBe(false)
    }
  })
})

describe('a selected syllable', () => {
  const idOn = (i: number) => (engine.lyric.on(notes[i], 1) as { id: string }).id
  const select = (i: number) => { deps.state.selectedNoteId = null; deps.state.selectedElement = { kind: 'lyricSyllable', id: idOn(i) } }
  beforeEach(() => {
    engine.lyric.write(notes[0], 1, 'Glo', true)
    engine.lyric.write(notes[1], 1, 'ri', true)
    deps.editors.select = element => { deps.state.selectedElement = element }
  })

  it('⭐ Enter opens it, `←` and `→` go to its neighbours keeping the hyphens, and leaving selects the one left', () => {
    select(1)
    expect(editSelectedLyric(deps)).toBe(true)
    expect(deps.state.selectedElement).toBeNull()
    box.opts!.onAction!('ArrowLeft')
    expect(box.text).toBe('Glo')
    expect(box.opts!.edgeKeys, 'none before the first').toEqual([{ key: 'ArrowRight', at: 'end' }])
    box.text = 'Glor'
    box.opts!.onAction!('ArrowRight')
    expect([box.text, box.opts!.caret]).toEqual(['ri', 'start'])
    box.opts!.onAction!('Backspace')
    box.opts!.onCommit()
    expect(words()).toBe('Glor- ri- . .')
    expect(deps.state.selectedElement).toEqual({ kind: 'lyricSyllable', id: idOn(0) })
  })

  it('`Alt+L` opens it too; a double-click comes through the door it hangs on `openEditor`', () => {
    select(1)
    expect(insertLyricOnSelection(deps)).toBe(true)
    box.opts!.onEscape()
    lyricActions(deps, vi.fn())
    deps.editors.openLyric!(idOn(0))
    expect(box.text).toBe('Glo')
  })

  it('⭐ `Space` moves it, and is taken even where it cannot go; ⛔ with none selected it is the old `Space`', () => {
    const pressSpace = vi.fn()
    const actions = lyricActions(deps, pressSpace)
    select(1)
    actions.moveLyricOrPressSpace()
    expect(words()).toBe('Glo- . ri- .')
    actions.moveLyricBack()
    actions.moveLyricBack()
    expect(words()).toBe('Glo- ri- . .')
    expect(pressSpace).not.toHaveBeenCalled()
    deps.state.selectedElement = null
    actions.moveLyricOrPressSpace()
    expect(pressSpace).toHaveBeenCalledTimes(1)
    expect(editSelectedLyric(deps)).toBe(false)
  })
})

describe('a second line', () => {
  it('⭐ `Shift+Alt+L` types under the first, note by note, and each line keeps its own words', () => {
    expect(SHORTCUTS['Shift+Alt+l'].action).toBe('insertSecondLyricOnSelection')
    insertLyricOnSelection(deps)
    type('Glo-ri-a ')
    box.opts!.onEscape()
    lyricActions(deps, vi.fn()).insertSecondLyricOnSelection()
    type('lau da')
    box.opts!.onCommit()
    expect(words()).toBe('Glo- ri- a .')
    expect(notes.slice(0, 3).map(id => engine.lyric.on(id, 2))).toEqual([expect.objectContaining({ text: 'lau' }), expect.objectContaining({ text: 'da' }), undefined])
  })

  it('with a word selected, it opens line 2 on that word\'s note', () => {
    engine.lyric.write(notes[1], 1, 'ri', false)
    engine.lyric.write(notes[1], 2, 'da', false)
    deps.state.selectedNoteId = null
    deps.state.selectedElement = { kind: 'lyricSyllable', id: (engine.lyric.on(notes[1], 1) as { id: string }).id }
    insertLyricOnSelection(deps, 2)
    expect(box.text).toBe('da')
  })
})

describe('the line after a held word', () => {
  beforeEach(() => {
    insertLyricOnSelection(deps)
    type('si   ')
    box.opts!.onEscape()
    expect(words()).toBe('si _ _ .')
  })
  const openHeld = (i: number) => { deps.state.selectedNoteId = notes[i]; insertLyricOnSelection(deps); expect(box.text).toBe('') }

  it('⭐ `Backspace` in a held note\'s empty box eats it from the end, note by note, and arrives at the word', () => {
    openHeld(2)
    box.opts!.onAction!('Backspace')
    expect(words()).toBe('si _ . .')
    box.opts!.onAction!('Backspace')
    expect(words()).toBe('si . . .')
    expect(box.text).toBe('si')
  })

  it('`Delete` in the middle takes the rest of it off and stays; a letter typed there is a new word', () => {
    openHeld(1)
    box.opts!.onAction!('Delete')
    expect(words()).toBe('si . . .')
    expect(box.text).toBe('')
    type('la')
    box.opts!.onCommit()
    expect(words()).toBe('si la . .')
  })

  it('⭐ `Space` / `Shift+Space` on the selected line: a note longer / shorter, taken at the ends too', () => {
    const pressSpace = vi.fn()
    const actions = lyricActions(deps, pressSpace)
    deps.state.selectedNoteId = null
    deps.state.selectedElement = { kind: 'lyricConnector', id: (engine.lyric.on(notes[0], 1) as { id: string }).id }
    actions.moveLyricOrPressSpace()
    actions.moveLyricOrPressSpace()
    expect(words()).toBe('si _ _ _')
    for (let i = 0; i < 4; i++) actions.moveLyricBack()
    expect(words()).toBe('si . . .')
    expect(pressSpace).not.toHaveBeenCalled()
  })
})
