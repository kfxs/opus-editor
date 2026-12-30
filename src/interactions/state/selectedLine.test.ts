import { describe, it, expect } from 'vitest'
import { lineBreakMeasure, selectedLineMeasure } from './selectedLine'
import type { EditorState, SelectedElement } from './EditorState'

const having = (selectedElement: SelectedElement | null) => ({ selectedElement }) as EditorState
const bars = (anchor: number, focus: number): SelectedElement =>
  ({ kind: 'measureRange', anchor, focus, staff: 0, focusStaff: 0, boxStyle: 'single' })

describe('selectedLineMeasure', () => {
  it('a barline is the bar it ends; an open repeat is the bar before the one it opens', () => {
    expect(selectedLineMeasure(having({ kind: 'barline', measure: 4 } as SelectedElement))).toBe(4)
    expect(selectedLineMeasure(having({ kind: 'repeatStart', measure: 5 } as SelectedElement))).toBe(4)
  })
  it('the repeat that opens bar 1 stands on no line, and a bar is not a line', () => {
    expect(selectedLineMeasure(having({ kind: 'repeatStart', measure: 1 } as SelectedElement))).toBeUndefined()
    expect(selectedLineMeasure(having(bars(2, 2)))).toBeUndefined()
  })
})

describe('lineBreakMeasure', () => {
  it('is the selected line, the selected bar, or the last of several — whichever way they were selected', () => {
    expect(lineBreakMeasure(having({ kind: 'barline', measure: 4 } as SelectedElement))).toBe(4)
    expect(lineBreakMeasure(having(bars(4, 4)))).toBe(4)
    expect(lineBreakMeasure(having(bars(2, 6)))).toBe(6)
    expect(lineBreakMeasure(having(bars(6, 2)))).toBe(6)
  })
  it('is nothing when nothing is selected', () => {
    expect(lineBreakMeasure(having(null))).toBeUndefined()
  })
})
