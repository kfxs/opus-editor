import { describe, it, expect, vi } from 'vitest'
import { insertTechniqueOnSelection, techniqueActions, type TechniqueEntryDeps } from './techniqueEntry'
import { TechniqueTextSource } from './TechniqueTextSource'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { EditorState } from '../state/EditorState'
import type { TextEditController } from './TextEditController'

/** Subject: `./techniqueEntry` — Alt+T places a PREVIEW on the selected event and opens a BLANK box on it. */
describe('insertTechniqueOnSelection', () => {
  const setup = (over: { selected?: string | null; editing?: boolean; placed?: boolean } = {}) => {
    const placeForTyping = vi.fn(() => (over.placed === false ? null : { id: 'new', text: 'technique', beat: { num: 0, den: 1 } }))
    const engine = {
      technique: { placeForTyping },
      getScore: () => ({ measures: [] }),
    } as unknown as MusicEngine
    const open = vi.fn()
    const render = vi.fn()
    const deps: TechniqueEntryDeps = {
      getEngine: () => engine,
      state: { selectedNoteId: over.selected === undefined ? 'n1' : over.selected, editingText: over.editing ? {} : null } as unknown as EditorState,
      getTextEdit: () => ({ open }) as unknown as TextEditController,
      getCanvas: () => null,
      render,
      getZoom: () => 1,
    }
    return { deps, placeForTyping, open, render }
  }

  it('⭐ places a preview on the selected note, renders it, then opens a BLANK box marked new', () => {
    const { deps, placeForTyping, open, render } = setup()
    expect(insertTechniqueOnSelection(deps)).toBe(true)
    expect(placeForTyping).toHaveBeenCalledWith('n1', expect.any(String))
    expect(render).toHaveBeenCalled()
    const source = open.mock.calls[0][0] as TechniqueTextSource
    expect(source).toBeInstanceOf(TechniqueTextSource)
    expect([source.targetId, source.isNew, source.getText()]).toEqual(['new', true, ''])
  })

  it('does nothing with no selection, mid-edit, or when the id names no event', () => {
    for (const over of [{ selected: null }, { editing: true }, { placed: false }]) {
      const { deps, open } = setup(over)
      expect(insertTechniqueOnSelection(deps)).toBe(false)
      expect(open).not.toHaveBeenCalled()
    }
  })

  it('registers under the action name ShortcutConfig binds Alt+T to', () => {
    expect(Object.keys(techniqueActions(setup().deps))).toEqual(['insertTechniqueOnSelection'])
  })
})
