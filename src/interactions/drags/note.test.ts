/**
 * **The note drag's PITCH half** — the pointer's height is read on the grabbed note's OWN staff and
 * bar, so a drag past the bottom stops at the registry's clamp instead of being read in the frame of
 * the staff below or the next system (his report, 2026-12-29: C4 dragged down ran to A0, then jumped
 * to G6 and started down again).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { EditorState } from '../state/EditorState'
import type { PitchSpelling } from '../../types/music'
import { fracCreate as frac } from '../../utils/fraction'
import type { DragHost } from './gesture'
import { beginNoteDrag } from './note'

vi.mock('../../engine/models/entryAlteration', () => ({ entryAlteration: () => undefined }))
vi.mock('../../engine/models/graceOps', () => ({ isGraceNote: () => false }))
vi.mock('../../engine/models/bracketedGraceOps', () => ({ isBracketedGrace: () => false }))

describe('beginNoteDrag — the pitch half', () => {
  let pitch: PitchSpelling
  const note = () => ({ id: 'n', measure: 1, beat: frac(0, 1), staff: 1, duration: 'h', ...pitch })
  const pixelYToPitch = vi.fn((): PitchSpelling | null => ({ step: 'A', octave: 0 }))
  const pixelToPosition = vi.fn()
  const updateNote = vi.fn((_id: string, to: PitchSpelling) => { pitch = { step: to.step, octave: to.octave } })
  const engine = {
    getNote: () => note(),
    getScore: () => ({ measures: [] }),
    spacingColumnOf: () => null,
    getNoteOffset: () => 0,
    getElementRegistry: () => ({ pixelYToPitch, getStaffGeometry: () => ({ lineSpacing: 10 }) }),
    pixelToPosition,
    updateNote,
  } as unknown as MusicEngine
  const state = { selectedNoteId: 'n' } as unknown as EditorState
  let host: DragHost

  beforeEach(() => {
    vi.clearAllMocks()
    pitch = { step: 'C', octave: 4 }
    host = { getEngine: () => engine, render: { previewMarks: vi.fn(), renderScore: vi.fn() }, release: vi.fn(), setCursor: vi.fn() }
  })

  it("⭐ reads the pointer on the note's OWN bar and staff — ⛔ never the entry lookup", () => {
    const drag = beginNoteDrag(host, state, engine, 'n', 100, 50)
    drag.move(engine, 100, 400) // far below: nearer the next system than the note's staff
    expect(pixelYToPitch).toHaveBeenCalledWith(400, 1, 100, 1)
    expect(pixelToPosition).not.toHaveBeenCalled()
    expect(updateNote).toHaveBeenCalledWith('n', { step: 'A', alteration: undefined, octave: 0 })
  })

  it('⭐ past the bottom it STOPS at the clamp: no further write, ⛔ no jump back up', () => {
    const drag = beginNoteDrag(host, state, engine, 'n', 100, 50)
    drag.move(engine, 100, 400)
    drag.move(engine, 100, 600)
    drag.move(engine, 100, 900)
    expect(updateNote).toHaveBeenCalledTimes(1) // the clamp answers A0 again: the same pitch, nothing written
  })

  it('a registry with no geometry leaves the note where it is', () => {
    pixelYToPitch.mockReturnValueOnce(null)
    const drag = beginNoteDrag(host, state, engine, 'n', 100, 50)
    drag.move(engine, 100, 400)
    expect(updateNote).not.toHaveBeenCalled()
  })
})
