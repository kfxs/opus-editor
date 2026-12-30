# Lyrics — what OUR code already has, and what it lacks

> **2026-12-30.** Read from the code at `16a45e35`; nothing built, nothing run. Fourth of the lyrics
> research set (`lyrics-books-`, `lyrics-engines-`, `lyrics-industry-research.md`). ⛔ **Options, not
> decisions** — §2's recommendation included. Keys follow Sibelius 6 (his decision, 2026-12-30).

## 0. In short

- **Reusable as it stands:** the inline text box, its word menu, text fonts and sizes, selection, drag,
  arrows, Properties, copy/paste patterns. Technique text (T1–T4) is the freshest example of all of it.
- **New, and hard:** (1) words that WIDEN the music, (2) a LEVEL ROW of words with room kept for it
  between staves, (3) typing that JUMPS from note to note.
- A lyric is **not** a technique text with other words. No text mark we have today takes horizontal
  room, belongs to a word that continues on the next note, or draws a line to a later note.

## 1. What each part of the feature meets

| need | what exists | gap |
|---|---|---|
| Type in place | `TextEditController` + `DomTextEdit`, one `EditableTextSource` per kind | one box, one mark, then it closes. `TextEditInsertion` can only INSERT html; no "this key ACTS" hook |
| Right-click symbols | `getContextMenu` → `menus/techniqueMenu` | a new list only |
| Elision sign | `smuflGlyphTable` has `lyricsElisionNarrow` / `lyricsElision` / `lyricsElisionWide` (E550–E552) | not used anywhere yet |
| Font, size | `engrave/textRoles` (one row per role) | a `lyric` row (and chorus italic). He said 2026-12-29: lyrics the same size as expression, for now |
| Select, paint, keys, drag | `interactions/elements/*`, `drags/*`, `ELEMENT_SPECS` | new modules + rows; Delete and Properties grow one case each |
| Hand nudge | `engravingOverrides`, keyed by id | a new kind; a syllable therefore needs an `id` |
| Lines over a system break | `rendering/marks/spanSegments` (ottava, pedal, trill…) | extender and hyphens are DERIVED, so not a span the user anchors |
| Repeat/paste/re-bar | `utils/slotFieldTravel` | see §2 |

## 2. The data model — two shapes

### A. On the chord: `Chord.lyrics?: Syllable[]`

- ➕ The syllable goes wherever the note goes: other voice, other staff, moved, copied.
- ➕ `SLOT_FIELD_TRAVEL` is `satisfies Record<SlotField, …>`: a new chord field **does not compile**
  until someone says what a paste and a re-bar do with it. (Natural answer: the FIRST piece of a split,
  like `graceBefore`.)
- ➕ The width cache key already stringifies `lane.slots` (`MeasureWidthCache.laneFingerprint`), so a
  changed syllable re-measures its bar with no extra work.
- ➖ **The words die with the note.** Entry DELETES what it overwrites (`entryOverwriteOps` →
  `deleteNote`), and note→rest builds a new `Rest` slot (`swapSlotForRest`). Re-entering a wrong pitch
  could eat a syllable. Needs an explicit rule: who inherits the words.

### B. On the bar: `Measure.lyrics?: Lyric[]` at `beat` + `staffId` + `voice` (technique text's shape)

- ➕ Copies modules we have just written; the words survive deleting or re-entering the note.
- ➖ Change the rhythm and syllables stay behind on beats where no note starts.
- ➖ Every move of a note must remember to move its words; `rebarOps`, `staffContent`, the width
  fingerprint and the clipboard each need a new hand-written line.

### What our own documents say (read 2026-12-30)

| document | what it asks of lyrics |
|---|---|
| `DESIGN-PRINCIPLES` §2, music has a position-free form | a copied passage carries its words. On the chord they ride `RebarEvent`; on the bar they need a side channel |
| §3, no layout in the model | hyphens, extender lines, the row's height and the room are DERIVED, never stored |
| §5, the core stands alone | "next note to sing", "shift the words", "read the whole verse" are `models/lyricOps`, not editor code |
| §6, what can change mid-score is positional | ⛔ no `Score.verses` list and no "this score has 3 verses". A syllable names its own line; the lines that exist are the ones in use |
| `fragments-and-calligram-model` §5 | words are the MUSIC ⇒ they belong inside. Repeating a verse number at each system would be the APPEARANCE |
| `grace-notes-plan` §1.1, P0 | the precedent: a property of the CHORD, already solved for paste, split, voice move (*"only with the chord's LAST head"*), ties |

⭐ An opportunity, nothing to build: the fragment plan lets a score use one fragment twice, choosing
staves and bars. A strophic song is that with different WORDS, so a use could one day also choose
which verse. It only needs lines to be named by number, which costs nothing now.

### Recommendation: A, with the word on the CHORD (⛔ not on one pitch)

MuseScore stores it so, and MEI may; on a single pitch, deleting that pitch of a chord loses the word.
LilyPond's stream gives one thing A lacks: treating a verse as one text. That can be an OPERATION over
A (read a line as text, write a text along the notes, shift words by one) instead of the storage.

**Each chord says what is sung on it, per line:**

```ts
// Chord.lyrics?: Lyric[]      — at most one per line
type Lyric =
  | { id: string; line: LyricLine; text: string; continues?: true }  // a syllable; `continues` = the word goes on
  | { line: LyricLine; held: true }                                  // still singing the previous one
```

- ⭐ `held` is what each extra `space` / `-` writes in Sibelius's typing. The extender runs to the last
  `held` note. No end-note id to dangle, no length to repair (MuseScore repairs its stored length in
  two places), and no empty-syllable trick (Verovio's "stop early").
- A TIED continuation counts as held without a mark (Gould p. 439: tied notes are a held syllable). It
  has to: the re-bar collapses a tie chain into one event and splits it again.
- A note inserted inside a held run needs no mark: the run goes to the LAST `held` before the next syllable.
- Elision is inside `text`. Centred or flush left is derived from held or not (all four books).
- `LyricLine`: a verse number, or chorus. Exact form open.

**The rule for words when a note goes** (proposal): REPLACING a note (new pitch, new length, same beat)
keeps its words; DELETING it, or turning it into a rest, deletes them, and undo brings them back.

### What a syllable has to say

| fact | note |
|---|---|
| `id` | selection, nudge |
| line | verse 1…n, or chorus. ⛔ Not limited to 5: Sibelius's five are only its default styles |
| `text` | one string, elision and inner spaces included (`Ky-ri-e‿e`) |
| does the word CONTINUE? | decides hyphens; one boolean says it (begin/middle/end is derivable) |
| how far it is HELD | decides the extender. Proposal above: a `held` mark on each held note |
| above the staff? | per line rather than per syllable, probably |

⭐ Hyphens and extender lines are DRAWN from these, never stored. All of it is the MUSIC, not its
appearance (CLAUDE.md's fragment question); only a hand nudge is an override.

**Verse numbers** (`1.`): part of the text, as Sibelius does, or their own field. Open.

## 3. Horizontal room — the hardest part

The spacing model (`layout/spacing`, `kerning`, `measureColumns`) works on COLUMNS: a spring from the
duration, and a floor from the ink.

1. **The floor only compares NEIGHBOURING columns** (`inkFloor(column, next)`). If the piano has
   quavers under a singer's crotchets, two syllables are two columns apart and their collision is
   never looked at.
2. **A lyric as an ordinary ink box would push too much.** `MAY_KERN` lets a pair overlap only when it
   is listed; an unlisted pair keeps apart **even on different staves**. A word would push the piano's
   notes sideways, and also the note above the next word. A word may only push the next WORD of its row.
3. ⇒ It wants a **minimum over a SPAN of columns** (a rod). Two relatives exist: `Column.softRods`
   (spans, but soft — a squeezed bar ignores it; the glissando) and `fanSpanRods` (hard, spreads one
   demand over a span; the fan). Neither is exactly this. Hard or soft is an open question.
4. **Bars are spaced one at a time.** The last word of a bar and the first of the next never meet in
   one calculation; overhanging the barline needs a rule at both edges.
5. **Text must be MEASURED before the layout**, and today nothing in `layout/` measures words.
   `measureTextRun` lives in `rendering/`, which `layout/` may not import (`lint:boundary`). Either the
   ruler is handed in, or letter widths move to `fonts/`. ⚠️ If a width is cached before the font has
   loaded it is wrong and stays wrong. ⚠️ In jsdom every text is 0 wide, so tests need a fake ruler;
   real proof is e2e.
6. **While typing, the bar grows** — so the box, and possibly the line breaks, move under the cursor.

## 4. Vertical room

- **One level row.** `layout/dynamicsLine` keeps a line but lets a mark drop under a low note. For
  words that would make syllables jump. `above-staff-ladder.md` §1 already says it: *"Lyrics must be
  [read as a row], or the syllables jump."* ⇒ one height per (system, staff, line), from the LOWEST ink
  of the whole system — the alternative `dynamicsLine` names and rejects for dynamics.
- **No automatic room between staves.** `staffStride`: 6.5 spaces between staves and 11 between systems,
  constants; only a hand override changes them. Several verses will reach the staff below. ⇒ staff
  distance must learn to grow for lyrics (`staffSpacingLayout`, which also feeds the page breaks).
- **Order below the staff** today: trill → ottava → dynamics → pedal. Lyrics need a rung. Gould p. 434
  puts dynamics ABOVE in vocal music (quoted in `technique-text-books-research.md` §0.1); ours default
  below. Automatic, or the user's choice?

## 5. Typing

- **A chain, not a box.** `-` and `space` must commit, find the next note, and re-open. The controller
  opens and closes one source; it needs a step to a next source. The kind union (`'dynamic' | 'tempo' |
  'technique'`) grows by one, in two places (`TextEditController`, `EditorState.editingText`).
- **Which note is next?** Same voice and staff; skip rests; a tied note, graces, a fan's members: open.
- **Undo:** one entry per syllable, or per run of typing? Open.
- `getText()` TRIMS, so a space typed at the end is lost: harmless for the plain `space` key, relevant
  for `Ctrl+space`.

### Keys that clash

| Sibelius key | problem |
|---|---|
| `Ctrl+Alt+L` (line 2) | 🚨 **locks the screen on his machine** — it is Cinnamon's lock-screen key (read from `gsettings`, 2026-12-30). It never reaches the page. ✅ **HIS keys, 2026-12-30: `Shift+Alt+L`** (free in our shortcuts) |
| `Ctrl+L` (line 1) | the browser's address-bar key. ✅ **HIS key, 2026-12-30: `Alt+L`** (free; the sibling of technique's `Alt+T`) |
| `Ctrl+-` (hyphen that stays) | zooms out elsewhere in our app; the text box must claim it while typing. ⚠️ to be tested |
| `Ctrl+Shift+P`, `Ctrl+Shift+A` | reset / select the line: ours already has its own reset keys. Check in the plan |
| `-`, `space`, `_`, `Shift+space` | no clash while typing |

`L` alone (Lines window) and `Ctrl+Shift+L` are taken by us; neither is needed.

## 6. Where the code would go

New modules only (`lint:hubs`): the type in `types/`, `models/lyricOps`, `commands/lyricCommands`
(`engine.lyric`), a `textRoles` row, `layout/lyricRoom` (width) and `layout/lyricRows` (height),
`rendering/marks/lyrics/`, `interactions/text/LyricTextSource` + `lyricEntry`, `elements/lyric` +
`lyricKeys`, `drags/lyric`, `menus/lyricMenu`, and the Insert ▸ Text ▸ Lyrics rows.

## 7. A natural order (to discuss)

1. Model + drawing one line, level, no spacing · 2. room between notes · 3. typing with `-` and `space`
· 4. hyphens and extenders, system breaks · 5. elision and the menu · 6. more verses, chorus, room
between staves · 7. select, move, copy, Properties · 8. later: above the staff, from a text file,
automatic syllables.

## 8. Questions only he can answer

Kept for the plan, one at a time: the model above · what happens to the words when a note is deleted or
re-entered · may a squeezed bar let words touch · dynamics above automatically in
vocal music · verse numbers typed or separate · undo per syllable or per run.
