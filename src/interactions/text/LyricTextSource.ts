/**
 * ⭐ {@link EditableTextSource} for ONE syllable of sung words (docs/plans/lyrics-plan.md §5): a note, a line, and
 * what the box holds for them.
 *
 * - **Its place is COMPUTED**, from the drawn note and the row the last render worked out
 *   (`ElementRegistry` `lyricRowY`). ⛔ Not technique text's hidden placeholder word: that would one day widen
 *   the bar it measures.
 * - It opens CENTRED on the head and stays so while you type — left-aligned when the syllable is held or tied.
 * - `-` and `space` ACT ({@link getActions}): they write, and hand on to the next note. The chain itself is
 *   `./lyricEntry`'s; this knows one syllable.
 * - `←` / `Backspace` at the start go to the syllable before, `→` at the end to the next note (Sibelius's).
 * - `_` types a sinalefa, `Ctrl+Space` a space, `Ctrl+-` a hyphen ({@link getInsertions}).
 * - On a note the word before is HELD on the box is empty: `Backspace` stops the holding there and steps back, so it
 *   eats the line note by note; `Delete` does the same and stays (his report, 2026-12-30: neither did anything).
 * - A syllable's box left EMPTY deletes it. An empty box on a note without one writes nothing.
 */
import type { MusicEngine } from '../../engine/MusicEngine'
import type { LyricLine } from '../../types/music'
import { isSyllable, lyricHost } from '../../engine/models/lyricOps'
import { sustainedSyllables } from '../../engine/models/lyricSpans'
import { lyricLineDrop } from '../../engine/layout/lyricRow'
import { STAFF_SPACE_PX } from '../../engine/models/staffSize'
import { lyricFont, lyricFontPx } from '../../engine/rendering/marks/lyrics/lyricStyle'
import { buildLyricMenu } from '../../menus/lyricMenu'
import type { MenuItem } from '../../menus/MenuItem'
import { ELISION } from '../../engine/engrave/marks/lyricText'
import type { EditableTextSource, TextEditAction, TextEditInsert, TextEditInsertion } from './TextEditController'

/** From a head's centre to its left edge, in staff spaces — a black head's half. Places the BOX only. */
const HALF_HEAD_SPACES = 0.59

export interface LyricSourceDeps {
  engine: MusicEngine
  getCanvas: () => HTMLElement | null
  render: () => void
  /** Go on to the note sung after this one. */
  onward: (noteId: string, line: LyricLine) => void
  /** To the note the caret left this box for, and which side it comes in from. */
  goTo: (noteId: string, line: LyricLine, caret?: 'start') => void
  /** To the note sung just before this one, word or none. */
  backFrom: (noteId: string, line: LyricLine) => void
  /** The box was closed on this note (⛔ not left for another). */
  finished?: (noteId: string, line: LyricLine) => void
  caret?: 'start'
}

interface Place {
  rect: { x: number; y: number; width: number; height: number }
  baselineY: number | undefined
  fontPx: number
}

export class LyricTextSource implements EditableTextSource {
  readonly kind = 'lyric' as const
  readonly targetId: string
  readonly isNew: boolean
  readonly anchor: 'left' | 'centre'
  readonly caret: 'start' | undefined
  /** The syllable already on this note, when there is one. */
  private readonly syllableId: string | undefined
  /** The word before is held on this note: the box is empty, and `Backspace` / `Delete` in it stop that here. */
  private readonly held: boolean
  private readonly seed: string
  private readonly continues: boolean
  private readonly place: Place

  constructor(private readonly deps: LyricSourceDeps, private readonly noteId: string, private readonly line: LyricLine) {
    const score = deps.engine.getScore()
    const was = deps.engine.lyric.on(noteId, line)
    const syllable = isSyllable(was) ? was : undefined
    this.syllableId = syllable?.id
    this.held = !!was && !syllable
    this.seed = syllable?.text ?? ''
    this.continues = !!syllable?.continues
    this.targetId = syllable?.id ?? noteId
    this.isNew = !syllable
    this.caret = deps.caret
    const host = lyricHost(score, noteId)
    const sustained = syllable
      ? sustainedSyllables(score).has(syllable.id)
      : host?.type === 'chord' && host.notes.every(n => n.tiedTo)
    this.anchor = sustained ? 'left' : 'centre'
    this.place = this.measure()
  }

  /** The note and the row, through the score SVG's screen transform. */
  private measure(): Place {
    const nowhere: Place = { rect: { x: 0, y: 0, width: 0, height: 0 }, baselineY: undefined, fontPx: lyricFontPx() }
    const registry = this.deps.engine.getElementRegistry()
    const note = registry.getById(this.noteId)
    const ctm = this.deps.getCanvas()?.querySelector('svg')?.getScreenCTM?.()
    if (note?.measure === undefined || !ctm || typeof DOMPoint !== 'function') return nowhere
    const staff = registry.getStaffGeometry(note.measure, note.staff ?? 0)
    if (staff?.lyricRowY === undefined) return nowhere
    const centre = note.headX ?? note.bbox.x + note.bbox.width / 2
    const x = this.anchor === 'centre' ? centre : centre - HALF_HEAD_SPACES * staff.lineSpacing
    const y = staff.lyricRowY + lyricLineDrop(this.line) * staff.lineSpacing
    const p = new DOMPoint(x, y).matrixTransform(ctm)
    // The words are drawn inside their staff's own scale, and the view's zoom is in the transform.
    const fontPx = lyricFontPx() * (staff.lineSpacing / STAFF_SPACE_PX) * ctm.a
    return { rect: { x: p.x, y: p.y - fontPx, width: 0, height: fontPx }, baselineY: p.y, fontPx }
  }

  getText(): string { return this.seed }
  getScreenRect(): Place['rect'] { return this.place.rect }
  getBaselineY(): number | undefined { return this.place.baselineY }

  getFontCSS(): { fontFamily: string; fontSize: string; fontStyle: string; fontWeight: string; color: string } {
    const font = lyricFont()
    return {
      fontFamily: font.family, fontSize: `${this.place.fontPx}px`,
      fontStyle: font.style ?? 'normal', fontWeight: font.weight ?? 'normal', color: '#000000',
    }
  }

  /** What `-` and `space` cannot type because they act, and `_`: the sinalefa (Sibelius's and Dorico's key). */
  getInsertions(): TextEditInsertion[] {
    return [
      // With and without Shift: where `_` lives depends on the keyboard.
      { key: '_', html: ELISION }, { key: '_', shift: true, html: ELISION },
      { key: ' ', ctrl: true, html: '&nbsp;' }, { key: '-', ctrl: true, html: '-' },
    ]
  }

  /** The accented letters, quotes and dashes, and the three keys above as rows (`menus/lyricMenu`). */
  getContextMenu(insert: TextEditInsert): MenuItem[] {
    return buildLyricMenu(text => insert.text(text))
  }

  /** `-` ends the syllable, `space` ends the word; with nothing typed either one HOLDS the word before it. */
  getActions(): TextEditAction[] {
    const { lyric } = this.deps.engine
    const back = lyric.previousSyllable(this.noteId, this.line)
    const next = lyric.next(this.noteId)
    const leaveFor = (noteId: string, caret?: 'start') => (text: string): void => {
      this.write(text)
      this.deps.goTo(noteId, this.line, caret)
    }
    const stopHolding = (then: () => void) => (text: string): void => {
      if (text) this.write(text)
      else this.deps.engine.lyric.stopHolding(this.noteId, this.line)
      this.deps.render()
      then()
    }
    const unhold: TextEditAction[] = this.held ? [
      { key: 'Backspace', at: 'start', run: stopHolding(() => this.deps.backFrom(this.noteId, this.line)) },
      { key: 'Delete', at: 'end', run: stopHolding(() => this.deps.goTo(this.noteId, this.line)) },
    ] : []
    return [
      ...unhold,
      { key: '-', run: text => this.goOn(text, true) }, { key: ' ', run: text => this.goOn(text, false) },
      // Out of the text sideways: the word is kept as it is and the caret goes into its neighbour.
      ...(back ? [{ key: 'ArrowLeft', at: 'start' as const, run: leaveFor(back) }, { key: 'Backspace', at: 'start' as const, run: leaveFor(back) }] : []),
      ...(next ? [{ key: 'ArrowRight', at: 'end' as const, run: leaveFor(next, 'start') }] : []),
    ]
  }

  private goOn(typed: string, continues: boolean): void {
    const text = asSung(typed)
    if (text) this.deps.engine.lyric.write(this.noteId, this.line, text, continues)
    else this.deps.engine.lyric.hold(this.noteId, this.line, continues)
    this.deps.render()
    this.deps.onward(this.noteId, this.line)
  }

  commit(typed: string): void {
    this.write(typed)
    this.deps.finished?.(this.noteId, this.line)
  }

  private write(typed: string): void {
    const text = asSung(typed)
    if (text) this.deps.engine.lyric.write(this.noteId, this.line, text, this.continues)
    else if (this.syllableId) this.deps.engine.lyric.remove(this.noteId, this.line)
    this.deps.render()
  }

  cancel(): void {
    this.deps.render()
    this.deps.finished?.(this.noteId, this.line)
  }

  /** ⚠️ Showing it again does not render: every way out of the box ({@link commit}, {@link cancel}, an action) does. */
  hideOriginal(hidden: boolean): void {
    if (!this.syllableId) return
    this.deps.engine.setSuppressedTextId(hidden ? this.syllableId : null)
    if (hidden) this.deps.render()
  }
}

/** The box gives back non-breaking spaces where plain ones were typed. */
function asSung(typed: string): string {
  return typed.replace(/\s+/g, ' ').trim()
}
