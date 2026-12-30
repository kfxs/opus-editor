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

  it('⭐ focusNow takes the focus in the same tick; a centred box hangs on its middle', () => {
    mount({ focusNow: true, anchor: 'centre' })
    expect(document.activeElement).toBe(overlay())
    expect(overlay().style.transform).toBe('translateX(-50%)')
  })
})
