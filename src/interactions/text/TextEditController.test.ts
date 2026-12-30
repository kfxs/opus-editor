import { describe, it, expect, beforeEach, vi } from 'vitest'
import { TextEditController, type EditableTextSource, type TextEditDom, type TextEditMountOptions } from './TextEditController'
import { createEditorState, type EditorState } from '../state/EditorState'

/** Fake DOM layer: records mount/unmount and lets tests drive commit/cancel + typing. */
class FakeDom implements TextEditDom {
  mounted = false
  text = ''
  opts: TextEditMountOptions | null = null
  mount(opts: TextEditMountOptions): void {
    this.mounted = true
    this.text = opts.text
    this.opts = opts
  }
  getText(): string { return this.text }
  unmount(): void { this.mounted = false }
  repositioned = 0
  reposition(): void { this.repositioned++ }
  getFocusPoint(): { x: number; y: number } | null { return this.mounted ? { x: 10, y: 20 } : null }
  // test helpers
  type(t: string): void { this.text = t }
  fireCommit(): void { this.opts?.onCommit() }
  fireEscape(): void { this.opts?.onEscape() }
}

interface Calls { commit: string[]; cancel: number; hide: boolean[] }

function makeSource(overrides: Partial<EditableTextSource> = {}): EditableTextSource & { calls: Calls } {
  const calls: Calls = { commit: [], cancel: 0, hide: [] }
  const source: EditableTextSource & { calls: Calls } = {
    targetId: 'd1',
    kind: 'dynamic',
    isNew: false,
    getText: () => 'seed',
    getScreenRect: () => ({ x: 0, y: 0, width: 0, height: 0 }),
    getFontCSS: () => ({ fontFamily: '', fontSize: '', fontStyle: '', color: '' }),
    commit: (t: string) => { calls.commit.push(t) },
    cancel: () => { calls.cancel++ },
    hideOriginal: (h: boolean) => { calls.hide.push(h) },
    calls,
    ...overrides,
  }
  return source
}

describe('TextEditController', () => {
  let state: EditorState
  let dom: FakeDom
  let ctrl: TextEditController

  beforeEach(() => {
    state = createEditorState()
    dom = new FakeDom()
    ctrl = new TextEditController(state, dom)
  })

  it('⭐ a zoom or scroll moves the box ONLY while an edit is open (his report, 2026-12-29)', () => {
    ctrl.reposition()
    expect(dom.repositioned).toBe(0)
    ctrl.open(makeSource())
    ctrl.reposition()
    expect(dom.repositioned).toBe(1)
    dom.type('x')
    dom.fireCommit()
    ctrl.reposition()
    expect(dom.repositioned).toBe(1)
  })

  it('⭐ while an edit is open a zoom holds the BOX; with none it has no opinion (the pointer keeps it)', () => {
    expect(ctrl.zoomFocus()).toBeNull()
    ctrl.open(makeSource())
    expect(ctrl.zoomFocus()).toEqual({ x: 10, y: 20 })
    dom.type('x')
    dom.fireCommit()
    expect(ctrl.zoomFocus()).toBeNull()
  })

  it('open seeds the overlay, hides the original, and sets editingText', () => {
    const source = makeSource({ targetId: 'abc', isNew: true })
    ctrl.open(source)

    expect(ctrl.isEditing()).toBe(true)
    expect(dom.mounted).toBe(true)
    expect(dom.text).toBe('seed')
    expect(source.calls.hide).toEqual([true])
    expect(state.editingText).toEqual({ targetId: 'abc', kind: 'dynamic', isNew: true })
  })

  it('commit writes the current text, restores the original, and clears state', () => {
    const source = makeSource()
    ctrl.open(source)
    dom.type('dolce')
    dom.fireCommit()

    expect(source.calls.commit).toEqual(['dolce'])
    expect(source.calls.hide).toEqual([true, false]) // hidden on open, restored on close
    expect(ctrl.isEditing()).toBe(false)
    expect(state.editingText).toBeNull()
    expect(dom.mounted).toBe(false)
  })

  // Escape FINISHES an edit; it does not throw it away. Reaching for the key that means "I'm done"
  // used to lose the phrase you had just typed.
  it('escape COMMITS text that was changed', () => {
    const source = makeSource()
    ctrl.open(source)
    dom.type('dolce')
    dom.fireEscape()

    expect(source.calls.commit).toEqual(['dolce'])
    expect(source.calls.cancel).toBe(0)
    expect(source.calls.hide).toEqual([true, false])
    expect(ctrl.isEditing()).toBe(false)
    expect(state.editingText).toBeNull()
  })

  // …and an untouched mark writes NOTHING. Committing identical text would push an undo entry for
  // a no-op, and it is this path that makes a freshly placed blank mark vanish (the source's own
  // cancel removes a new target).
  it('escape CANCELS when the text was never touched', () => {
    const source = makeSource()
    ctrl.open(source)
    dom.fireEscape()

    expect(source.calls.commit).toEqual([])
    expect(source.calls.cancel).toBe(1)
    expect(ctrl.isEditing()).toBe(false)
  })

  // Whitespace-only differences are not edits: the box hands back non-breaking spaces where plain
  // ones were typed, and every source trims before writing.
  it('escape treats a whitespace-only difference as untouched', () => {
    const source = makeSource({ getText: () => 'f' })
    ctrl.open(source)
    dom.type('\u00A0f ')
    dom.fireEscape()

    expect(source.calls.commit).toEqual([])
    expect(source.calls.cancel).toBe(1)
  })

  // Clearing the text and pressing Escape means DELETE, because commit already reads empty that
  // way — the two keys must not disagree about what an empty box means.
  it('escape commits an emptied text, so clearing then escaping removes the mark', () => {
    const source = makeSource({ getText: () => 'f' })
    ctrl.open(source)
    dom.type('')
    dom.fireEscape()

    expect(source.calls.commit).toEqual([''])
    expect(source.calls.cancel).toBe(0)
  })

  it('commits an empty string through to the source (empty-text rule lives in the source)', () => {
    const source = makeSource({ isNew: true })
    ctrl.open(source)
    dom.type('')
    dom.fireCommit()
    expect(source.calls.commit).toEqual([''])
  })

  it('opening a second edit commits the first', () => {
    const first = makeSource({ targetId: 'first' })
    ctrl.open(first)
    dom.type('first text')

    const second = makeSource({ targetId: 'second' })
    ctrl.open(second)

    expect(first.calls.commit).toEqual(['first text'])
    expect(state.editingText).toEqual({ targetId: 'second', kind: 'dynamic', isNew: false })
    expect(ctrl.isEditing()).toBe(true)
  })

  it('commit / cancel are no-ops when not editing', () => {
    expect(() => ctrl.commit()).not.toThrow()
    expect(() => ctrl.escape()).not.toThrow()
    expect(state.editingText).toBeNull()
  })

  describe('⭐ a key that ACTS (a syllable\'s space and hyphen)', () => {
    it('closes the box, hands over what was typed, and calls neither commit nor cancel', () => {
      const run = vi.fn(() => expect(ctrl.isEditing()).toBe(false))
      const source = makeSource({ getActions: () => [{ key: ' ', run }] })
      ctrl.open(source)
      dom.type('love')
      expect(dom.opts!.actionKeys).toEqual([' '])
      dom.opts!.onAction!(' ')
      expect(run).toHaveBeenCalledWith('love')
      expect([source.calls.commit, source.calls.cancel]).toEqual([[], 0])
      expect(state.editingText).toBeNull()
    })

    it('⭐ a box it opens takes the focus AT ONCE — the next letter must not reach the score', () => {
      const next = makeSource({ targetId: 'd2' })
      ctrl.open(makeSource({ getActions: () => [{ key: '-', run: () => ctrl.open(next) }] }))
      expect(dom.opts!.focusNow).toBe(false)
      dom.opts!.onAction!('-')
      expect(state.editingText?.targetId).toBe('d2')
      expect(dom.opts!.focusNow).toBe(true)
    })
  })
})
