// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { DomTextEdit } from './DomTextEdit'

/** Subject: `./DomTextEdit` — keys that ACT instead of typing (a syllable's `space` and `-`). */
describe('DomTextEdit — action keys', () => {
  const dom = new DomTextEdit()
  afterEach(() => dom.unmount())
  const overlay = () => document.querySelector('.text-edit-overlay') as HTMLElement
  const mount = (over: object = {}) => {
    const onAction = vi.fn()
    dom.mount({
      text: '', rect: { x: 100, y: 10, width: 0, height: 20 },
      font: { fontFamily: 'serif', fontSize: '14pt', fontStyle: 'normal', color: '#000' },
      onCommit: vi.fn(), onEscape: vi.fn(), actionKeys: [' ', '-'], onAction, ...over,
    })
    return onAction
  }
  const press = (key: string, init: KeyboardEventInit = {}) => {
    const e = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true, ...init })
    overlay().dispatchEvent(e)
    return e
  }

  it('⭐ reports the key and keeps it out of the text', () => {
    const onAction = mount()
    expect(press(' ').defaultPrevented).toBe(true)
    expect(press('-').defaultPrevented).toBe(true)
    expect(onAction.mock.calls).toEqual([[' '], ['-']])
    expect(press('a').defaultPrevented).toBe(false)
  })

  it('🚨 not while an accent is being composed: ´ then space types the accent', () => {
    const onAction = mount()
    press(' ', { isComposing: true })
    press('Dead')
    press('Shift') // a modifier on the way does not end it
    expect(press(' ').defaultPrevented).toBe(false)
    expect(onAction).not.toHaveBeenCalled()
    press(' ') // …and the one after is a space again
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('a key held down is swallowed, ⛔ not repeated; with Ctrl it is not this key', () => {
    const onAction = mount()
    expect(press(' ', { repeat: true }).defaultPrevented).toBe(true)
    press('-', { ctrlKey: true })
    expect(onAction).not.toHaveBeenCalled()
  })

  it('⭐ an EDGE key acts only with the caret at that end; inside the text, or with text selected, it is typing', () => {
    const onAction = mount({ text: 'love', focusNow: true, edgeKeys: [{ key: 'ArrowLeft', at: 'start' }, { key: 'ArrowRight', at: 'end' }] })
    const select = (from: number, to: number) => getSelection()!.setBaseAndExtent(overlay().firstChild!, from, overlay().firstChild!, to)
    expect(press('ArrowLeft').defaultPrevented, 'it opens at the end').toBe(false)
    select(0, 4)
    expect(press('ArrowLeft').defaultPrevented).toBe(false)
    select(2, 2)
    expect(press('ArrowRight').defaultPrevented).toBe(false)
    expect(onAction).not.toHaveBeenCalled()
    select(4, 4)
    expect(press('ArrowRight', { shiftKey: true }).defaultPrevented).toBe(false)
    expect(press('ArrowRight').defaultPrevented).toBe(true)
    select(0, 0)
    press('ArrowLeft')
    expect(onAction.mock.calls).toEqual([['ArrowRight'], ['ArrowLeft']])
  })

  it('an empty box is at both ends; `caret: start` opens it there', () => {
    const edgeKeys = [{ key: 'Backspace', at: 'start' }]
    let onAction = mount({ focusNow: true, edgeKeys })
    press('Backspace')
    expect(onAction).toHaveBeenCalledTimes(1)
    dom.unmount()
    onAction = mount({ text: 'love', focusNow: true, caret: 'start', edgeKeys })
    press('Backspace')
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('⭐ a key that INSERTS: `_` a sinalefa, `Ctrl+Space` and `Ctrl+-` the characters that otherwise act', () => {
    const insertions = [
      { key: '_', shift: true, html: '‿' }, { key: ' ', ctrl: true, html: '&nbsp;' }, { key: '-', ctrl: true, html: '-' },
    ]
    const onAction = mount({ text: 'mio', focusNow: true, insertions })
    expect(press('_', { shiftKey: true }).defaultPrevented).toBe(true)
    press(' ', { ctrlKey: true })
    expect(press('-', { ctrlKey: true }).defaultPrevented, 'the browser must not zoom').toBe(true)
    expect(dom.getText().replace(/\u00A0/g, ' ')).toBe('mio‿ -')
    expect(onAction).not.toHaveBeenCalled()
    press('Dead')
    expect(press('_', { shiftKey: true }).defaultPrevented, 'an accent is being typed').toBe(false)
  })

  it('⭐ focusNow takes the focus in the same tick; a centred box hangs on its middle', () => {
    mount({ focusNow: true, anchor: 'centre' })
    expect(document.activeElement).toBe(overlay())
    expect(overlay().style.transform).toBe('translateX(-50%)')
  })
})
