import { describe, it, expect, vi } from 'vitest'
import { editSelectedTechnique, insertTechniqueOnSelection, techniqueActions, type TechniqueEntryDeps } from './techniqueEntry'
import { TechniqueTextSource } from './TechniqueTextSource'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { EditorState } from '../state/EditorState'
import type { TextEditController } from './TextEditController'

/** Subject: `./techniqueEntry` — Alt+T places a PREVIEW and opens a BLANK box; Enter re-opens a selected technique. */
describe('techniqueEntry', () => {
  const setup = (over: { selected?: string | null; editing?: boolean; placed?: boolean; element?: unknown } = {}) => {
    const placeForTyping = vi.fn(() => (over.placed === false ? null : { id: 'new', text: 'technique', beat: { num: 0, den: 1 } }))
    const score = { measures: [{ number: 1, slots: [], techniques: [{ id: 't1', text: 'pizz.', beat: { num: 0, den: 1 } }] }] }
    const engine = { technique: { placeForTyping }, getScore: () => score } as unknown as MusicEngine
    const open = vi.fn()
    const render = vi.fn()
    const deps: TechniqueEntryDeps = {
      state: {
        selectedNoteId: over.selected === undefined ? 'n1' : over.selected,
        selectedElement: over.element ?? null,
        editingText: over.editing ? {} : null,
      } as unknown as EditorState,
      editors: {
        getEngine: () => engine,
        getTextEdit: () => ({ open }) as unknown as TextEditController,
        getCanvas: () => null,
        render,
        getZoom: () => 1,
        select: vi.fn(),
      },
    }
    return { deps, placeForTyping, open, render }
  }

  it('⭐ Alt+T places a preview on the selected note, renders it, then opens a BLANK box marked new', () => {
    const { deps, placeForTyping, open, render } = setup()
    expect(insertTechniqueOnSelection(deps)).toBe(true)
    expect(placeForTyping).toHaveBeenCalledWith('n1', expect.any(String))
    expect(render).toHaveBeenCalled()
    const source = open.mock.calls[0][0] as TechniqueTextSource
    expect(source).toBeInstanceOf(TechniqueTextSource)
    expect([source.targetId, source.isNew, source.getText()]).toEqual(['new', true, ''])
  })

  it('Alt+T does nothing with no selection, mid-edit, or when the id names no event', () => {
    for (const over of [{ selected: null }, { editing: true }, { placed: false }]) {
      const { deps, open } = setup(over)
      expect(insertTechniqueOnSelection(deps)).toBe(false)
      expect(open).not.toHaveBeenCalled()
    }
  })

  it('⭐ Enter re-opens a SELECTED technique with its own words; ⛔ declines for anything else', () => {
    const selected = setup({ element: { kind: 'techniqueText', id: 't1' } })
    expect(editSelectedTechnique(selected.deps)).toBe(true)
    const source = selected.open.mock.calls[0][0] as TechniqueTextSource
    expect([source.targetId, source.isNew, source.getText()]).toEqual(['t1', false, 'pizz.'])
    for (const element of [null, { kind: 'dynamic', id: 'd1' }, { kind: 'techniqueText', id: 'gone' }]) {
      const other = setup({ element })
      expect(editSelectedTechnique(other.deps)).toBe(false)
      expect(other.open).not.toHaveBeenCalled()
    }
  })

  it('registers under the action name ShortcutConfig binds Alt+T to', () => {
    expect(Object.keys(techniqueActions(setup().deps))).toEqual(['insertTechniqueOnSelection'])
  })
})
