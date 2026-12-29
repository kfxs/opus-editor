/**
 * ⭐ **A GROUP OF MARKS, COPIED AS ONE** (his report, 2026-12-29: Ctrl+click on a technique and a dynamic — *"they are
 * highlited, so it should be selectd both"* — and Ctrl+C copied nothing). Between the two clipboards that existed: ONE
 * element (`./elementClipboard`) and a PASSAGE of notes (`./clipboard`) — a selection of marks with no note in it was
 * neither, for every kind.
 *
 * Each member is its own element clip (`copyElement` — what travels is that module's answer, ⛔ not restated here),
 * plus WHERE it stood relative to the group: its distance in beats from the earliest member and its staff from the
 * topmost. The paste lands the earliest at the anchor and keeps the rest's spacing, each through `pasteElement` onto
 * the event at its place — in ONE undo entry.
 */
import type { Fraction, Score } from '@/types/music'
import { fracAdd, fracCompare, fracCreate, fracSub } from '@/utils/fraction'
import { measureStartOffsets } from '@/utils/measureCapacity'
import { matchesStaff, staffIdAtIndex } from '@/engine/models/staffContent'
import type { SelectedElement } from '../state/EditorState'
import { copyElement, pasteElement, type ElementClip, type ElementClipEngine } from './elementClipboard'
import { anchorOfElement, type PasteAnchor } from './pasteAnchor'
import type { MarkKind } from './enclosedMarks'

interface GroupMember {
  clip: ElementClip
  /** Beats after the group's earliest member. */
  offset: Fraction
  /** Staves below the group's topmost member; absent for a mark with no staff (a tempo). */
  staff?: number
}

export interface MarkGroupClip {
  members: GroupMember[]
}

type GroupEngine = ElementClipEngine & Parameters<typeof anchorOfElement>[0]

/** The absolute beat a (measure, beat) stands at, on the score's spine. */
function absBeat(starts: Map<number, Fraction>, measure: number, beat: Fraction): Fraction | null {
  const start = starts.get(measure)
  return start ? fracAdd(start, beat) : null
}

/**
 * Copy the marks of a selection as a group, or null when fewer than two of them can travel (one is the element
 * clipboard's, and a kind that cannot travel is left out rather than failing the rest).
 */
export function copyMarkGroup(engine: GroupEngine, marks: readonly { kind: MarkKind; id: string }[]): MarkGroupClip | null {
  const starts = measureStartOffsets(engine.getScore().measures)
  const found: { clip: ElementClip; at: Fraction; staff?: number }[] = []
  for (const mark of marks) {
    const element = { kind: mark.kind, id: mark.id } as SelectedElement
    const clip = copyElement(engine, element)
    const anchor = anchorOfElement(engine, element)
    if (!clip || !anchor) continue
    const at = absBeat(starts, anchor.measure, anchor.beat)
    if (!at) continue
    found.push({ clip, at, ...(anchor.staff !== undefined ? { staff: anchor.staff } : {}) })
  }
  if (found.length < 2) return null
  const first = found.reduce((min, f) => (fracCompare(f.at, min) < 0 ? f.at : min), found[0].at)
  const staves = found.map(f => f.staff).filter((s): s is number => s !== undefined)
  const top = staves.length ? Math.min(...staves) : 0
  return {
    members: found.map(f => ({
      clip: f.clip,
      offset: fracSub(f.at, first),
      ...(f.staff !== undefined ? { staff: f.staff - top } : {}),
    })),
  }
}

/** Where `abs` falls: its bar and the latest event onset at or before it there, on `staff` — null past the music. */
function placeOnStaff(score: Score, starts: Map<number, Fraction>, abs: Fraction, staff: number): PasteAnchor | null {
  const ordered = [...score.measures].sort((a, b) => a.number - b.number)
  const staffId = staffIdAtIndex(score, staff)
  for (let i = ordered.length - 1; i >= 0; i--) {
    const m = ordered[i]
    const start = starts.get(m.number)
    if (!start || fracCompare(start, abs) > 0) continue
    const beat = fracSub(abs, start)
    const onsets = m.slots.filter(s => matchesStaff(s.staffId, staffId, score) && fracCompare(s.beat, beat) <= 0)
    if (!onsets.length) return null
    const at = onsets.reduce((best, s) => (fracCompare(s.beat, best.beat) > 0 ? s : best))
    const chord = m.slots.find(s => s.type === 'chord' && matchesStaff(s.staffId, staffId, score)
      && fracCompare(s.beat, at.beat) === 0)
    return {
      measure: m.number, beat: at.beat, staff,
      ...(chord && chord.type === 'chord' && chord.notes[0] ? { noteId: chord.notes[0].id } : {}),
    }
  }
  return null
}

/**
 * Paste the group with its earliest member at `anchor` — ONE undo entry — and answer what it made, to be selected.
 * A member whose place is past the music, or that its kind refuses there, is left out.
 */
export function pasteMarkGroup(engine: GroupEngine, group: MarkGroupClip, anchor: PasteAnchor): SelectedElement[] {
  const score = engine.getScore()
  const starts = measureStartOffsets(score.measures)
  const origin = absBeat(starts, anchor.measure, anchor.beat) ?? fracCreate(0, 1)
  const made: SelectedElement[] = []
  engine.runBatch(`Paste ${group.members.length} marks`, () => {
    for (const member of group.members) {
      const staff = (anchor.staff ?? 0) + (member.staff ?? 0)
      const place = placeOnStaff(score, starts, fracAdd(origin, member.offset), staff)
      if (!place) continue
      const created = pasteElement(engine, member.clip, {
        ...place,
        ...(anchor.voice !== undefined ? { voice: anchor.voice } : {}),
      })
      if (created) made.push(created)
    }
  })
  return made
}
