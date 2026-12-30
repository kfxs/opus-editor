// @vitest-environment jsdom
/** The choice behind View ▸ Invisibles (docs/how-it-works/invisibles.md). */
import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_INVISIBLES, flipHideAll, flipInvisible, readInvisibles, shownInvisibles, writeInvisibles,
} from './invisibles'

const AT_FIRST = { layoutMarks: true, hiddenObjects: true, attachmentLines: true, staffRulers: false, selectionRulers: false, objectRulers: false }
const NONE = { layoutMarks: false, hiddenObjects: false, attachmentLines: false, staffRulers: false, selectionRulers: false, objectRulers: false }

describe('the choice', () => {
  it('Hide all hides everything, and again brings back the rows as they were', () => {
    const one = flipInvisible(DEFAULT_INVISIBLES, 'layoutMarks')
    expect(shownInvisibles(one)).toEqual({ ...AT_FIRST, layoutMarks: false })
    expect(shownInvisibles(flipHideAll(one))).toEqual(NONE)
    expect(shownInvisibles(flipHideAll(flipHideAll(one)))).toEqual({ ...AT_FIRST, layoutMarks: false })
  })
  it('asking for one row while all are hidden shows that row alone', () => {
    const choice = flipInvisible(flipHideAll(DEFAULT_INVISIBLES), 'hiddenObjects')
    expect(shownInvisibles(choice)).toEqual({ ...NONE, hiddenObjects: true })
    expect(choice.hideAll).toBe(false)
  })
})

describe('what the browser remembers', () => {
  beforeEach(() => localStorage.clear())

  it('nothing remembered: everything shows but the rulers', () => {
    expect(readInvisibles()).toEqual(DEFAULT_INVISIBLES)
  })
  it('a row the browser has never heard of is as at first, and the others stay', () => {
    localStorage.setItem('opus-editor.view.invisibles', '{"rows":{"layoutMarks":false},"hideAll":false}')
    expect(readInvisibles().rows).toEqual({ ...AT_FIRST, layoutMarks: false })
  })
  it('comes back as it was left', () => {
    const choice = flipHideAll(flipInvisible(DEFAULT_INVISIBLES, 'attachmentLines'))
    writeInvisibles(choice)
    expect(readInvisibles()).toEqual(choice)
  })
  it.each(['{broken', 'null', '7', '{"rows":null}', '{"rows":{"layoutMarks":"no"}}'])('unreadable (%s): as at first', raw => {
    localStorage.setItem('opus-editor.view.invisibles', raw)
    expect(readInvisibles()).toEqual(DEFAULT_INVISIBLES)
  })
})
