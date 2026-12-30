import { describe, it, expect } from 'vitest'
import { ScoreModel } from '../../engine/models/ScoreModel'
import { lyricHost, lyricOn, setSyllable } from '../../engine/models/lyricOps'
import type { MusicEngine } from '../../engine/MusicEngine'
import type { EditorState } from '../state/EditorState'
import { fracCreate as frac } from '@/utils/fraction'
import { lyricRowMenu, selectLyricRow } from './lyricRowSelect'

/** Subject: `./lyricRowSelect` — Ctrl+Shift+A on a syllable. Bars 1 and 2 are the first system, bar 3 the second. */
function setup() {
  const model = new ScoreModel('rows')
  while (model.getScore().measures.length < 3) model.addMeasure()
  const score = model.getScore()
  const id: Record<string, string> = {}
  for (const measure of [1, 2, 3]) {
    const note = model.addNote({ step: 'C', octave: 4, duration: 'q', measure, beat: frac(0, 1) })!.id
    for (const line of [1, 2]) {
      setSyllable(score, note, line, 'la', false)
      id[`${measure}.${line}`] = (lyricOn(lyricHost(score, note)!, line) as { id: string }).id
    }
  }
  const engine = { getScore: () => score, systemOpenerOf: (bar: number) => bar < 3 ? 1 : 3 } as unknown as MusicEngine
  const state = { selectedItems: new Map(), selectedElement: null, selectionBase: [], editingText: null } as unknown as EditorState
  let renders = 0
  const deps = { state, getEngine: () => engine, render: () => { renders++ } }
  const pick = (at: string) => { state.selectedItems = new Map(); state.selectedElement = { kind: 'lyricSyllable', id: id[at] } }
  const selected = () => [...state.selectedItems.values()].map(i => Object.keys(id).find(k => id[k] === (i as { id: string }).id)).sort()
  return { state, deps, pick, selected, renders: () => renders }
}

describe('selectLyricRow', () => {
  it('⭐ takes its line in its system; pressed again, in the whole piece; a third press changes nothing', () => {
    const { deps, pick, selected, state } = setup()
    pick('1.1')
    expect(selectLyricRow(deps)).toBe(true)
    expect(selected()).toEqual(['1.1', '2.1'])
    expect(state.selectedElement).toBeNull()
    for (let i = 0; i < 2; i++) {
      expect(selectLyricRow(deps)).toBe(true)
      expect(selected()).toEqual(['1.1', '2.1', '3.1'])
    }
  })

  it('a word alone on its row: the first press stays there, the second widens', () => {
    const { deps, pick, selected } = setup()
    pick('3.2')
    selectLyricRow(deps)
    expect(selected()).toEqual(['3.2'])
    selectLyricRow(deps)
    expect(selected()).toEqual(['1.2', '2.2', '3.2'])
  })

  it('⛔ declines with nothing, or with a note among the words', () => {
    const { deps, state, renders } = setup()
    expect(selectLyricRow(deps)).toBe(false)
    state.selectedItems = new Map([['note:n', { kind: 'note', id: 'n' }]]) as EditorState['selectedItems']
    expect(selectLyricRow(deps)).toBe(false)
    expect(renders()).toBe(0)
    expect(lyricRowMenu(deps)).toEqual([])
  })

  it('the menu says which reach outright', () => {
    const { deps, pick, selected } = setup()
    pick('1.1')
    lyricRowMenu(deps)[1].select()
    expect(selected()).toEqual(['1.1', '2.1', '3.1'])
    lyricRowMenu(deps)[0].select()
    expect(selected(), 'each selected word\'s own row').toEqual(['1.1', '2.1', '3.1'])
  })
})
