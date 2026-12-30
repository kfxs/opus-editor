/**
 * What **View ▸ Invisibles** remembers: the rows, and *Hide all* over them (docs/how-it-works/invisibles.md). Pure,
 * plus the two calls that keep it in the browser, where the windows' places are kept.
 */
import {
  INVISIBLES_AT_FIRST, INVISIBLE_KINDS, type InvisibleKind, type Invisibles,
} from '@/engine/rendering/invisibles'
import { browserStorage } from '@/utils/browserStorage'

export interface InvisiblesChoice {
  /** Each row's own setting — kept while everything is hidden, so showing again restores it. */
  rows: Invisibles
  hideAll: boolean
}

export const DEFAULT_INVISIBLES: InvisiblesChoice = { rows: INVISIBLES_AT_FIRST, hideAll: false }

/** What the page shows: the rows, or nothing. */
export function shownInvisibles({ rows, hideAll }: InvisiblesChoice): Invisibles {
  return hideAll ? everyRow(() => false) : rows
}

/** Flip one row AS THE USER SEES IT: while everything is hidden, asking for one shows that one alone. */
export function flipInvisible(choice: InvisiblesChoice, kind: InvisibleKind): InvisiblesChoice {
  const shown = shownInvisibles(choice)
  return { rows: { ...shown, [kind]: !shown[kind] }, hideAll: false }
}

/** *Hide all*, and back to the rows as they were. */
export function flipHideAll(choice: InvisiblesChoice): InvisiblesChoice {
  return { ...choice, hideAll: !choice.hideAll }
}

const KEY = 'opus-editor.view.invisibles'

/** The remembered choice. ⭐ Whatever is missing or unreadable is as at first. */
export function readInvisibles(): InvisiblesChoice {
  try {
    const raw = JSON.parse(browserStorage()?.getItem(KEY) ?? 'null') as Partial<InvisiblesChoice> | null
    const rows: Partial<Record<string, unknown>> = raw?.rows ?? {}
    return { rows: everyRow(kind => (typeof rows[kind] === 'boolean' ? rows[kind] : INVISIBLES_AT_FIRST[kind])), hideAll: raw?.hideAll === true }
  } catch {
    return DEFAULT_INVISIBLES
  }
}

export function writeInvisibles(choice: InvisiblesChoice): void {
  try {
    browserStorage()?.setItem(KEY, JSON.stringify(choice))
  } catch {
    // Quota, or no storage at all. A preference is never worth an exception.
  }
}

function everyRow(of: (kind: InvisibleKind) => boolean): Invisibles {
  return Object.fromEntries(INVISIBLE_KINDS.map(kind => [kind, of(kind)])) as Record<InvisibleKind, boolean>
}
