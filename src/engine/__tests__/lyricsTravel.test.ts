import { describe, it, expect, vi, beforeEach } from 'vitest'
import { makeEngine } from '@/testing/makeEngine'
import { buildClipboardFromSelection } from '@/interactions/clipboard/clipboard'
import { fracAdd, fracCompare, fracCreate as frac } from '@/utils/fraction'
import { voiceOf } from '@/utils/lanes'
import type { Chord, NoteDuration, PitchStep } from '@/types/music'

vi.mock('../rendering/ScoreRenderer', async () => (await import('@/testing/engineStubs')).scoreRendererStub())
vi.mock('../audio/PlaybackEngine', async () => (await import('@/testing/engineStubs')).playbackEngineStub())

/**
 * ⭐ FEATURE — **what happens to the words when the music under them changes**: the table of
 * docs/plans/lyrics-plan.md §2, case by case, through the real engine. It names no one module: the carrying is in
 * `utils/rebar`, `models/{restWords,rebarOps,slotPlacementOps,voiceOps,lyricOps,heldRuns}` and `NoteEntryCoordinator`.
 */
let engine: ReturnType<typeof makeEngine>
beforeEach(() => {
  engine = makeEngine()
  engine.addMeasure()
})

const put = (step: PitchStep, beat: number, duration: NoteDuration = 'q', extra: object = {}) =>
  engine.addNoteAtBeat({ step, octave: 4, duration, measure: 1, beat: frac(beat, 1), ...extra })!

/** The words as read: one entry per chord in order — `love`, `Al-` (goes on), `_` (held), `.` (nothing) — and
 *  `(love)` for one waiting on a REST. */
const read = (line = 1, voice = 0): string =>
  [...engine.getScore().measures].sort((a, b) => a.number - b.number).flatMap(m => m.slots
    .filter(s => (s.type === 'chord' || !!s.lyrics) && voiceOf(s) === voice)
    .sort((a, b) => fracCompare(a.beat, b.beat)))
    .map(c => {
      const l = c.lyrics?.find(x => x.line === line)
      if (!l) return '.'
      const said = 'held' in l ? '_' : l.text + (l.continues ? '-' : '')
      return c.type === 'rest' ? `(${said})` : said
    }).join(' ')

/** Four quarters: `A` `_` `B` `_`. */
function heldPair() {
  const notes = [put('C', 0), put('D', 1), put('E', 2), put('F', 3)]
  engine.lyric.write(notes[0].id, 1, 'A', false)
  engine.lyric.hold(notes[1].id, 1)
  engine.lyric.write(notes[2].id, 1, 'B', false)
  engine.lyric.hold(notes[3].id, 1)
  expect(read()).toBe('A _ B _')
  return notes
}

describe('a note REPLACED at its beat keeps its words', () => {
  it('⭐ typed over by another pitch', () => {
    const n = put('C', 0)
    engine.lyric.write(n.id, 1, 'love', false)
    put('G', 0)
    expect(read()).toBe('love')
  })

  it('typed over by a LONGER note: its own words stay, the swallowed note\'s go', () => {
    const a = put('C', 0)
    const b = put('D', 1)
    engine.lyric.write(a.id, 1, 'one', false)
    engine.lyric.write(b.id, 1, 'two', false)
    put('G', 0, 'h')
    expect(read()).toBe('one')
  })

  it('typed over by a note that splits at the barline: on the first piece', () => {
    const n = put('C', 3)
    engine.lyric.write(n.id, 1, 'love', false)
    put('G', 3, 'h')
    expect(read()).toBe('love .')
  })

  it('its length changed in place', () => {
    const n = put('C', 0)
    engine.lyric.write(n.id, 1, 'love', false)
    engine.updateNote(n.id, { duration: 'h' })
    expect(read()).toBe('love')
  })

  it('a note entered one beat LATER, over its end, takes nothing', () => {
    const n = put('C', 0, 'h')
    engine.lyric.write(n.id, 1, 'love', false)
    put('G', 1)
    expect(read()).toBe('.')
  })
})

/** The rests of a bar's voice, as `beat:duration`. */
const rests = (voice = 0): string => engine.getScore().measures[0].slots
  .filter(s => s.type === 'rest' && voiceOf(s) === voice)
  .sort((a, b) => fracCompare(a.beat, b.beat))
  .map(s => `${s.beat.num / s.beat.den}:${s.duration}`).join(' ')

describe('⭐ a note that goes SILENT leaves its words on the rest (his call, 2026-12-30)', () => {
  it('deleted, or turned into a rest — and the next note typed there takes them back', () => {
    for (const silence of [
      (id: string) => { engine.deleteNote(id) },
      (id: string) => { engine.deleteNotes([id]) },
      (id: string) => { engine.convertToRest(id) },
    ]) {
      engine = makeEngine()
      const n = heldPair()
      silence(n[2].id)
      expect(read()).toBe('A _ (B) _')
      put('G', 2)
      expect(read()).toBe('A _ B _')
      engine.undo()
      engine.undo()
      expect(read()).toBe('A _ B _')
    }
  })

  it('a REST typed over the note', () => {
    const n = put('C', 0)
    engine.lyric.write(n.id, 1, 'love', false)
    engine.addNoteAtBeat({ duration: 'q', measure: 1, beat: frac(0, 1), isRest: true })
    expect(read()).toBe('(love)')
  })

  it('⭐ a PASSAGE deleted: a rest starts at each syllable, and the meter spells the rest of it', () => {
    const n = heldPair()
    engine.deleteNotes(n.map(x => x.id))
    expect(read()).toBe('(A) (B)')
    expect(rests()).toBe('0:h 2:h')
    put('G', 2)
    expect(read()).toBe('(A) B')
  })

  it('without words the passage is refilled as it always was', () => {
    engine.deleteNotes([put('C', 0), put('D', 1), put('E', 2), put('F', 3)].map(n => n.id))
    expect(rests()).toBe('0:w')
  })

  it('a note entered LATER in the bar leaves the word on the rest before it', () => {
    const n = put('C', 0)
    engine.lyric.write(n.id, 1, 'love', false)
    engine.deleteNotes([n.id])
    put('G', 2)
    expect(read()).toBe('(love) .')
  })

  it('⭐ the user takes it off by hand; ⛔ none is begun on a rest', () => {
    const n = put('C', 0)
    engine.lyric.write(n.id, 1, 'love', false)
    const rest = engine.convertToRest(n.id)!
    expect(engine.lyric.write(rest.id, 2, 'new', false)).toBe(false)
    expect(engine.lyric.write(rest.id, 1, 'Love', false)).toBe(true)
    expect(read()).toBe('(Love)')
    expect(engine.lyric.remove(rest.id, 1)).toBe(true)
    expect(read()).toBe('')
    expect(engine.lyric.write(rest.id, 1, 'again', false)).toBe(false)
  })

  it('from a word on a rest, typing goes on to the next NOTE', () => {
    const [a, b] = [put('C', 0), put('D', 1)]
    engine.lyric.write(a.id, 1, 'love', false)
    const rest = engine.convertToRest(a.id)!
    expect(engine.lyric.next(rest.id)).toBe(b.id)
  })

  it('⭐ a second voice stays while a word waits in it, and goes with the word', () => {
    put('G', 0, 'w')
    const low = put('C', 0, 'q', { voice: 1 })
    engine.lyric.write(low.id, 1, 'love', false)
    engine.deleteNotes([low.id])
    expect(read(1, 1)).toBe('(love)')
    const rest = engine.getScore().measures[0].slots.find(s => voiceOf(s) === 1 && s.lyrics)!
    engine.lyric.remove(rest.id, 1)
    expect(rests(1)).toBe('')
  })

  it('a tuplet member', () => {
    engine.createTupletAtBeat(1, 0, '8', { step: 'C', octave: 4 }, 3, 2)
    const first = engine.getScore().measures[0].slots.find((s): s is Chord => s.type === 'chord')!
    engine.lyric.write(first.notes[0].id, 1, 'tri', false)
    engine.deleteNotes([first.notes[0].id])
    expect(read()).toBe('(tri)')
  })

  it('a new meter, and a paste elsewhere, carry it on its rest', () => {
    const n = [put('C', 0), put('D', 1, 'h'), put('E', 3)]
    engine.lyric.write(n[1].id, 1, 'love', false)
    engine.convertToRest(n[1].id)
    engine.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(read()).toBe('. (love) .')
  })

  it('⛔ a whole BAR wiped takes everything in it', () => {
    heldPair()
    engine.clearMeasureStaff(1, 0)
    expect(read()).toBe('')
  })

  it('⭐ one pitch of a chord deleted: they stay with the chord', () => {
    const n = put('C', 0)
    engine.addChordNote({ step: 'E', octave: 4, duration: 'q', measure: 1, beat: frac(0, 1) })
    engine.lyric.write(n.id, 1, 'love', false)
    engine.deleteNote(n.id)
    expect(read()).toBe('love')
  })
})

describe('🚨 no orphan `held`, whichever way the syllable is lost', () => {
  it('its note swallowed by a longer one (which replaced a HELD note, and keeps that mark)', () => {
    heldPair()
    put('D', 1, 'h')
    expect(read()).toBe('A _ .')
  })

  it('the syllable itself deleted', () => {
    const n = heldPair()
    engine.lyric.remove(n[0].id, 1)
    expect(read()).toBe('. . B _')
  })

  it('a syllable written in the MIDDLE of a run: the marks after it were the old word\'s', () => {
    const n = [put('C', 0), put('D', 1), put('E', 2), put('F', 3)]
    engine.lyric.write(n[0].id, 1, 'A', false)
    engine.lyric.hold(n[1].id, 1)
    engine.lyric.hold(n[2].id, 1)
    engine.lyric.hold(n[3].id, 1)
    engine.lyric.write(n[2].id, 1, 'X', false)
    expect(read()).toBe('A _ X .')
  })

  it('⭐ a syllable RE-WRITTEN keeps its run', () => {
    const n = heldPair()
    engine.lyric.write(n[0].id, 1, 'Ah', false)
    expect(read()).toBe('Ah _ B _')
  })
})

describe('voices', () => {
  it('⭐ the words go with the chord\'s LAST head', () => {
    const n = put('C', 0)
    const top = engine.addChordNote({ step: 'E', octave: 4, duration: 'q', measure: 1, beat: frac(0, 1) })
    engine.lyric.write(n.id, 1, 'love', false)
    engine.moveNoteToVoice(top.id, 1)
    expect([read(1, 0), read(1, 1)]).toEqual(['love', '.'])
    engine.moveNoteToVoice(n.id, 1)
    expect(read(1, 1)).toBe('love')
  })

  it('merged into a chord that has words: the destination\'s stay, line by line', () => {
    const a = put('C', 0)
    const b = put('G', 0, 'q', { voice: 1 })
    engine.lyric.write(a.id, 1, 'mine', false)
    engine.lyric.write(a.id, 2, 'second', false)
    engine.lyric.write(b.id, 1, 'theirs', false)
    engine.moveNoteToVoice(a.id, 1)
    expect([read(1, 1), read(2, 1)]).toEqual(['theirs', 'second'])
  })

  it('a whole phrase moved keeps its held runs', () => {
    const n = heldPair()
    engine.moveSelectionToVoice(n.map(x => x.id), 1)
    expect(read(1, 1)).toBe('A _ B _')
  })
})

describe('re-bar', () => {
  it('⭐ a new meter carries syllables and held marks; a split note keeps its word on the first piece', () => {
    const n = [put('C', 0), put('D', 1, 'h'), put('E', 3)]
    engine.lyric.write(n[0].id, 1, 'A', true)
    engine.lyric.write(n[1].id, 1, 'men', false)
    engine.lyric.hold(n[2].id, 1)
    engine.setTimeSignature(1, { numerator: 2, denominator: 4 })
    // C | D~ ‖ ~D E: the tied half-note is two pieces now.
    expect(read()).toBe('A- men . _')
  })

  it('⭐ a tied note with a syllable of its OWN is not merged into the chain', () => {
    const a = put('C', 0)
    const b = put('C', 1)
    engine.toggleTie(a.id)
    engine.lyric.write(a.id, 1, 'one', false)
    engine.lyric.write(b.id, 1, 'two', false)
    engine.setTimeSignature(1, { numerator: 3, denominator: 4 })
    expect(read()).toBe('one two')
    expect(engine.getScore().measures[0].slots.flatMap(s => s.type === 'chord' ? s.notes : [])[0].tiedTo, 'and the tie stands').toBeTruthy()
  })
})

describe('copy and paste', () => {
  const paste = (ids: string[], beat: number, measure = 2) =>
    engine.pasteEvents(buildClipboardFromSelection(engine.getScore(), ids)!, { measure, beat: frac(beat, 1), voice: 0 })

  it('⭐ the words come with their notes, under fresh ids; the covered ones go', () => {
    const n = heldPair()
    const old = engine.addNoteAtBeat({ step: 'B', octave: 4, duration: 'q', measure: 2, beat: frac(0, 1) })!
    engine.lyric.write(old.id, 1, 'old', false)
    paste([n[0].id, n[1].id], 0)
    expect(read()).toBe('A _ B _ A _')
    const ids = engine.getScore().measures.flatMap(m => m.slots)
      .flatMap(s => (s.type === 'chord' ? s.lyrics ?? [] : [])).flatMap(l => ('id' in l ? [l.id] : []))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('🚨 a copy that begins INSIDE a melisma leaves the marks before its first syllable behind', () => {
    const n = heldPair()
    paste([n[1].id, n[2].id, n[3].id], 0)
    expect(read()).toBe('A _ B _ . B _')
  })

  it('a clip pasted twice: both runs stand', () => {
    const n = heldPair()
    paste([n[0].id, n[1].id], 0)
    paste([n[0].id, n[1].id], 2)
    expect(read()).toBe('A _ B _ A _ A _')
  })

  it('⭐ a TUPLET\'s words, copied whole', () => {
    const t = engine.createTupletAtBeat(1, 0, '8', { step: 'C', octave: 4 }, 3, 2)!
    const tuplet = engine.getScore().measures[0].tuplets[0]
    const member = (k: number) => engine.getScore().measures[0].slots
      .filter((s): s is Chord => s.type === 'chord' && s.tupletId === tuplet.id)[k]
    engine.addNoteAtBeat({ step: 'D', octave: 4, duration: '8', measure: 1, beat: fracAdd(tuplet.startBeat, frac(1, 3)) })
    expect(t).toBeTruthy()
    engine.lyric.write(member(0).notes[0].id, 1, 'tri', true)
    engine.lyric.hold(member(1).notes[0].id, 1)
    paste([member(0).notes[0].id, member(1).notes[0].id], 0)
    expect(read()).toBe('tri- _ tri- _')
  })
})

it('several notes collapsed into a fan: the first one\'s words stay', () => {
  const n = [put('C', 0), put('D', 1), put('E', 2)]
  engine.lyric.write(n[0].id, 1, 'one', false)
  engine.lyric.write(n[1].id, 1, 'two', false)
  engine.collapseIntoFan(n.map(x => x.id), 'accel')
  expect(read()).toBe('one')
})
