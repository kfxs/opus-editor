import type { MenuItem } from './MenuItem'
import type { NoteDuration } from '../types/music'
import { GLYPH, NOTE_GLYPH, NOTE_KEYPAD } from './tempoMenu'

/**
 * The technique editor's WORD MENU (docs/plans/technique-text-plan.md T3) — right-click (or the Menu key)
 * while the technique text cursor blinks, Sibelius's Technique word menu (his screenshot,
 * `~/Desktop/SIBELIUS-REFERENCE/technique.png`). The tempo menu's sibling, and built the same way:
 *
 *   COLUMN 1 — the WORDS, his screenshot's first column verbatim and in its order, set ROMAN (the score
 *              engraves technique text roman, Gould p. 492), so a row is a specimen.
 *   COLUMN 2 — `unis.`, the ACCIDENTALS (the chord-symbol cut, made to sit in a text line), the NOTE VALUES,
 *              the augmentation dot and the two ARROWS — each with its screenshot key.
 *   COLUMN 3 — beamed notes, the triplet, and the string signs.
 *
 * ⭐ The mark IS its text (his call (c)): a symbol is a SMuFL codepoint IN the string, drawn in the music face by
 * `rendering/marks/technique/techniqueRuns`. Two doors, the EXPRESSION menu's: a word goes in as plain text, a
 * symbol as an atomic CHIP (`TechniqueTextSource`) — several symbols are built from several codepoints (the
 * beamed pair, the bracketed triplet), and a caret must not land inside one. A row's label is what it places.
 *
 * ⏭️ Left out of his screenshot, and why: the accented letters and the curly quotes / dashes (the OS keyboard
 * types them — the tempo menu dropped them too); and three string signs whose meaning the screenshot does not
 * show (`⊥` Ctrl+Alt+9, `⊤` Ctrl+Alt+8, `ǂ` Ctrl+Alt+plus) and the notes-with-tremolo-strokes rows — owed his word.
 */

/** A symbol row, and its key: ONE table for the menu's shortcut LABEL and the editor's real binding
 *  (`interactions/text/TechniqueTextSource.getInsertions`), so the two can never drift (`NOTE_KEYPAD`'s rule). */
export interface TechniqueSymbol {
  char: string
  /** The physical key (`KeyboardEvent.code`) with Ctrl — the numeric KEYPAD, as the screenshot's
   *  "Ctrl+NUMERO n"; the top-row `Ctrl+1…9` is the browser's tab switch and never reaches the page. */
  code?: string
  /** …or a `KeyboardEvent.key` with Ctrl. */
  key?: string
  alt?: boolean
  /** The label the menu shows for the key. */
  shortcut?: string
}

/** The technique words, his screenshot's column 1 — free text: a row only spares the typing. */
const WORDS: readonly string[] = [
  'arco', 'con sord.', 'div.', 'divisi', 'l.v.', 'mute', 'nat.', 'open', 'pizz.',
  'senza sord.', 'solo', 'sul pont.', 'sul tasto', 'tre corde', 'tremolo', 'tutti', 'una corda',
]

/** ♮ ♯ ♭ on Ctrl+Num 7 / 8 / 9 (his screenshot), then 𝄪 and 𝄫 — SMuFL's chord-symbol accidentals, cut to
 *  stand on a text baseline (`csymAccidental…`, U+ED60–ED64). */
export const ACCIDENTALS: readonly TechniqueSymbol[] = [
  { char: '', code: 'Numpad7', shortcut: 'Ctrl+Num 7' }, // csymAccidentalNatural
  { char: '', code: 'Numpad8', shortcut: 'Ctrl+Num 8' }, // csymAccidentalSharp
  { char: '', code: 'Numpad9', shortcut: 'Ctrl+Num 9' }, // csymAccidentalFlat
  { char: '' },                                          // csymAccidentalDoubleSharp
  { char: '' },                                          // csymAccidentalDoubleFlat
]

/** The note values, shortest → longest, on the tempo menu's keypad numbers (32nd = 1 … whole = 6 — the
 *  screenshot's own), then the square breve; the metronome-note cut, made for text (`tempoMenu`). */
const NOTE_ORDER: readonly NoteDuration[] = ['32', '16', '8', 'q', 'h', 'w']
export const NOTES: readonly TechniqueSymbol[] = [
  ...NOTE_ORDER.map((d): TechniqueSymbol => ({
    char: NOTE_GLYPH[d], code: `Numpad${NOTE_KEYPAD[d]}`, shortcut: `Ctrl+Num ${NOTE_KEYPAD[d]}`,
  })),
  { char: GLYPH.breve },
]

/** The dot (Ctrl+Num .), and the two arrows — a technique's TRANSITION (`sul pont. → ord.`, Gould p. 493) —
 *  on the screenshot's keys: ← Ctrl+' and → Ctrl+¡. */
export const MARKS: readonly TechniqueSymbol[] = [
  { char: GLYPH.dot, code: 'NumpadDecimal', shortcut: 'Ctrl+Num .' },
  { char: '', key: "'", shortcut: "Ctrl+'" },  // arrowBlackLeft
  { char: '', key: '¡', shortcut: 'Ctrl+¡' },  // arrowBlackRight
]

/** Column 3: the beamed pair and the bracketed triplet (as the tempo menu composes them), and `+` — the
 *  left-hand pizzicato / stopped sign (`pluckedLeftHandPizzicato`) — on the screenshot's Ctrl+Alt+Num 7.
 *  ⚠️ The triplet's Ctrl+3 is a LABEL only: the top-row Ctrl+3 is the browser's and cannot be taken. */
export const SIGNS: readonly TechniqueSymbol[] = [
  { char: `${GLYPH.noteStem}${GLYPH.beam8}${GLYPH.noteFrac8}` },
  { char: `${GLYPH.tupletBracketStart}${GLYPH.tuplet3}${GLYPH.tupletBracketEnd}`, shortcut: 'Ctrl+3' },
  { char: '', code: 'Numpad7', alt: true, shortcut: 'Ctrl+Alt+Num 7' }, // pluckedLeftHandPizzicato
]

/** Every symbol that carries a real key — what the editor binds. */
export function techniqueSymbolKeys(): TechniqueSymbol[] {
  return [...ACCIDENTALS, ...NOTES, ...MARKS, ...SIGNS].filter(s => s.code || s.key)
}

/** How the menu puts something at the caret — the expression menu's two doors. */
interface TechniqueMenuInsert {
  /** A word, as plain text. */
  text(s: string): void
  /** A symbol's characters, as ONE atomic chip. */
  symbol(chars: string): void
}

/** Build the palette — three columns (`MenuLayer` lays a `columnBreak` out side by side). */
export function buildTechniqueMenu(insert: TechniqueMenuInsert): MenuItem[] {
  const word = (label: string): MenuItem => ({ label, labelFont: 'roman', onSelect: () => insert.text(label) })
  const symbol = (s: TechniqueSymbol): MenuItem =>
    ({ label: s.char, labelFont: 'note', shortcut: s.shortcut, onSelect: () => insert.symbol(s.char) })
  return [
    ...WORDS.map(word),
    { columnBreak: true },
    word('unis.'),
    ...ACCIDENTALS.map(symbol),
    { separator: true },
    ...NOTES.map(symbol),
    { separator: true },
    ...MARKS.map(symbol),
    { columnBreak: true },
    ...SIGNS.map(symbol),
  ]
}
