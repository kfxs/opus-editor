/**
 * The lyric box's WORD MENU (docs/plans/lyrics-plan.md L6d) — right-click or the Menu key while a syllable is typed. Sibelius
 * gives lyrics its *Symbols* list: accented letters, ß, the elision, the dashes (`reference/sibelius/lyrics-screenshots`).
 *
 * First what `-`, `space` and `_` cannot be shown to do, with its key; then the signs a keyboard may not have. A sign is
 * plain text, and its row's label is what it places, in the roman the words are set in.
 */
import { ELISION } from '../engine/engrave/marks/lyricText'
import type { MenuItem } from './MenuItem'

/** Opening and closing, double then single: English and Spanish, German, French. */
const QUOTES = [['“', '”', '‘', '’'], ['„', '“', '‚', '‘'], ['«', '»', '‹', '›']]
const SIGNS = ['’', '–', '—', '…', '¡', '¿']

/** By letter, a column each group: a menu column must fit the window. */
const LETTERS: readonly (readonly string[])[] = [
  ['à', 'á', 'â', 'ã', 'ä', 'å', 'æ', 'ç'],
  ['è', 'é', 'ê', 'ë', 'ì', 'í', 'î', 'ï'],
  ['ñ', 'ò', 'ó', 'ô', 'õ', 'ö', 'ø', 'œ'],
  ['ù', 'ú', 'û', 'ü', 'ý', 'ÿ', 'ß'],
]
/** ⛔ Not `toUpperCase()` on ß: that is two letters. */
const CAPITALS = LETTERS.map(column => column.filter(l => l !== 'ß').map(l => l.toUpperCase()))

/** The rows whose key the box also binds (`LyricTextSource.getInsertions`); keep the labels in step. */
const TYPED: readonly { label: string; text: string; shortcut: string }[] = [
  { label: 'Elision  a‿e', text: ELISION, shortcut: '_' },
  { label: 'Space, same note', text: '\u00A0', shortcut: 'Ctrl+Space' },
  { label: 'Hyphen, same note', text: '-', shortcut: 'Ctrl+-' },
]

export function buildLyricMenu(insert: (text: string) => void): MenuItem[] {
  const sign = (label: string): MenuItem => ({ label, labelFont: 'roman', onSelect: () => insert(label) })
  const columns = (groups: readonly (readonly string[])[]): MenuItem[] =>
    groups.flatMap((group, i) => [...(i ? [{ columnBreak: true as const }] : []), ...group.map(sign)])
  return [
    ...TYPED.map(({ label, text, shortcut }): MenuItem => ({ label, shortcut, onSelect: () => insert(text) })),
    { separator: true },
    { label: 'Accented Letters', items: columns(LETTERS) },
    { label: 'Accented Capitals', items: columns(CAPITALS) },
    { label: 'Quotation Marks', items: columns(QUOTES) },
    { separator: true },
    ...SIGNS.map(sign),
  ]
}
