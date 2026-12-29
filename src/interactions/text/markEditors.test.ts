import { describe, it, expect, vi } from 'vitest'
import { openMarkEditor, type MarkEditorDeps } from './markEditors'
import { DynamicTextSource } from './DynamicTextSource'
import { TempoTextSource } from './TempoTextSource'
import { TechniqueTextSource } from './TechniqueTextSource'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { TextEditController } from './TextEditController'

/** Subject: `./markEditors` — one door opens the RIGHT source for each text kind. */
describe('openMarkEditor', () => {
  const deps = (engine: unknown = {}, open = vi.fn()): MarkEditorDeps => ({
    getEngine: () => engine as MusicEngine,
    getTextEdit: () => ({ open }) as unknown as TextEditController,
    getCanvas: () => null, render: vi.fn(), getZoom: () => 1, select: vi.fn(),
  })
  const engine = {
    getDynamicById: () => null, getDynamicSVGGroup: () => null, getTempoMarkById: () => null, getTempoSVGGroup: () => null,
    getElementRegistry: () => ({ getByType: () => [] }), getScore: () => ({ measures: [] }),
  }

  it('⭐ each kind gets its own source — a technique is never opened as a dynamic', () => {
    const cases = [['dynamic', DynamicTextSource], ['tempo', TempoTextSource], ['technique', TechniqueTextSource]] as const
    for (const [mark, Source] of cases) {
      const open = vi.fn()
      openMarkEditor(deps(engine, open), mark, 'x1', false)
      expect(open.mock.calls[0][0], mark).toBeInstanceOf(Source)
      expect(open.mock.calls[0][0].targetId).toBe('x1')
    }
  })

  it('does nothing before the editor or the engine is wired', () => {
    const open = vi.fn()
    openMarkEditor({ ...deps(engine, open), getEngine: () => null }, 'technique', 'x1', false)
    expect(open).not.toHaveBeenCalled()
  })
})
