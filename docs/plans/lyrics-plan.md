# Lyrics — words sung under the notes

**Plan, 2026-12-30. Nothing built.** Research: `docs/research/lyrics-books-research.md` (Gould, Stone,
Ross, Gerou & Lusk) · `lyrics-engines-research.md` (MuseScore, LilyPond, Verovio) ·
`lyrics-industry-research.md` (Sibelius, Dorico, Finale, capella, FORTE) · `lyrics-our-code.md` (what our
code has and lacks). Screenshots: `reference/sibelius/lyrics-screenshots/` (gitignored).

⭐ **His priority: basic lyrics working first, so he can test; details little by little.** Each phase
below ends with something to see, then stops for his check.

## 1. Decided by him

| | |
|---|---|
| Keys | **Sibelius's**, for now (user-configurable keys are a later matter for the whole editor) |
| Start line 1 / line 2 | **`Alt+L`** / **`Shift+Alt+L`**. Not Sibelius's: `Ctrl+L` is the browser's, `Ctrl+Alt+L` locks his screen |
| Size | the same as expression and technique, for now (2026-12-29): 16 pt = 2.13 sp. Its small letters are 1 sp tall, which is Gould's size (p. 438) |
| Right-click menu | later, not a priority |

## 2. The model — agreed 2026-12-30 (*"i agree, i guess"*: a light yes, so look at it again after L1)

**The words belong to the CHORD.** Each chord says what is sung on it, once per line:

```ts
// Chord.lyrics?: Lyric[]      at most one per line
type Lyric =
  | { id: string; line: LyricLine; text: string; continues?: true }  // a syllable; `continues`: the word goes on
  | { line: LyricLine; held: true }                                  // still singing the previous one
type LyricLine = number                                              // 1, 2, 3 … ('chorus' joins later)
```

- `held` is what each extra `space` or `-` writes. A held run ends at its LAST mark before the next
  syllable, so a note inserted inside it needs no repair.
- A tied continuation is held without a mark (a re-bar joins and splits ties by itself).
- **Derived, ⛔ never stored:** hyphens, held lines, centred or left-aligned, the row's height, the room.
- ⛔ No list or count of verses on `Score` (`DESIGN-PRINCIPLES` §6). The lines that exist are those in use.
- It is the MUSIC, not its appearance. A hand nudge goes to `engravingOverrides`, by the syllable's id.

| when | the words |
|---|---|
| note REPLACED at the same beat (pitch, length) | stay |
| note deleted, or turned into a rest | go with it; undo brings them back |
| one pitch of a chord deleted | stay with the chord |
| note split by a barline | the syllable on the first piece |
| chord moved to another voice | go with the chord's LAST head (the graces' rule) |
| syllable deleted | its `held` marks go too (Sibelius p. 224) |
| copy, paste, re-bar | carried: `SLOT_FIELD_TRAVEL` will not compile until this is stated |

## 3. How it is drawn

Every number is a changeable row, not a law. Gould wins where she speaks; `M` = measured on her plates.

| | rule | start value |
|---|---|---|
| Face | roman (`lyric` row in `textRoles`) | 16 pt |
| Height | ONE level row per system, staff and line; the lowest ink pushes the WHOLE row (Gould p. 439) | 3.6 sp under the bottom line `M` |
| Clear air above the words | | 1 sp (MuseScore, Verovio; Ross p. 64) |
| Line to line | | 3 sp `M` |
| One note | centred on the notehead (all four books) | |
| Held or tied | left edge at the head's left edge (all four books) | 0 `M` |
| Punctuation at the ends | left out of the centring (Sibelius, MuseScore; the books are silent) | |
| Gap between words | | 0.5 sp `M`, her tightest |
| Hyphen | centred in the gap, half-way up a small letter (Gould p. 448) | 0.8 sp long, one per ≈ 6 sp `M` |
| Hyphen at a system break | at the line's end AND at the new start ("clearest", Gould p. 448) | ⚠️ Sibelius's default is only the end |
| Held line | on the baseline, from after the word to the right edge of the last head (Gould p. 447) | staff-line thickness, 0.3 sp after the word `M` |
| Sinalefa | SMuFL `lyricsElision`, under the baseline, inside one syllable (Gould p. 446) | the font's glyph |

## 4. Room between the notes — the hard part

- ⭐ **A word pushes only the next word of its own row.** Not notes, not the other verses, not the
  other staves. All three engines agree.
- The demand covers ALL the columns between two syllables, spread over them: a **rod over a span**. Our
  floor compares neighbours only, so this is new (`Column.softRods` and `fanSpanRods` are its relatives).
- With a hyphen between, the gap must also hold the hyphen.
- **Barlines:** words may pass under one. If the last word of a bar meets the first of the next, the
  EARLIER bar widens (Verovio). ⚠️ That bar's width then depends on its neighbour, so its width-cache
  key must too. At the two edges of a system, words stay inside the margins.
- **Measuring words:** `layout/` may not import `rendering/`, so the ruler is handed in. ⚠️ Widths
  measured before the text font has loaded must be thrown away. jsdom measures 0: unit specs use a fake
  ruler, and the proof is e2e.

## 5. Typing

| key | does |
|---|---|
| `Alt+L` / `Shift+Alt+L` | open line 1 / 2 on the selected note |
| `-` | ends the syllable (`continues`), next note |
| `space` | ends the word, next note |
| `-` / `space` with nothing typed | `held` on this note, next note |
| `_` | sinalefa, stays |
| `Ctrl+space` / `Ctrl+-` | a real space / hyphen, stays |
| `←` / `→` / `Backspace` at the box's edge | the neighbouring syllable |
| `Esc`, click away | finish |
| syllable selected: `Enter` · `space` / `Shift+space` · `Delete` | edit · move one note on / back · delete |

- **Next note** = same staff and voice, skipping rests and tied continuations; it crosses barlines and
  systems. ⛔ Graces and the inner notes of a fan are not sung in the first version.
- If that note already has a syllable, the box opens with it. After the last note, typing finishes.
- One undo entry per syllable (default, easy to change).
- ⚠️ A growing bar moves the music while typing: the box must follow its note, also to another system.
- ⚠️ `Ctrl+-` zooms out elsewhere in the app; the box must take it first. Test in his browser.
- `TextEditController` edits one mark and closes. It gains one general thing, a key that ACTS; the
  chain from note to note is `lyricEntry`'s.

## 6. Phases

**L1 — type and see.** Model, ops and travel (§2), `Alt+L`, `-`, `space`, `Esc`, click away; words drawn in
a level row, centred or left-aligned. Words may still collide. *You can write a melody's text.*

**L2 — the words make room.** §4: between words, across barlines, at the margins. *Long words no longer
overlap.*

**L3 — hyphens and held lines**, with system breaks. *It looks like a printed song.*

**L4 — correct it.** Click a syllable, edit, delete, `space` / `Shift+space`, arrows and drag for a hand
nudge, reset, `←` `→` `Backspace` across syllables. Double-click edits.

**L5 — sinalefa and the second line.** `_`, `Ctrl+space`, `Ctrl+-`; `Shift+Alt+L`; lines stacked; staves and
systems move apart to fit them. The Insert ▸ Text ▸ Lyrics submenu (lines 1–5). ⚠️ Staff distance is a constant
today (`staffStride`) and feeds the page breaks: this is the second hard part.

**L6 — the rest of an ordinary mark.** Properties, box selection, copying only the words, select a whole
line, the right-click menu.

**Later, not planned:** `↑` / `↓` to change line while typing (Dorico, Finale, capella) · chorus and
italic lines · verse numbers as their own thing (until then, typed: `1.` `Ctrl+space` `The`) · above the
staff, and two voices each with words · dynamics above the staff in vocal music · shift all words by one
note · paste a text along the notes, syllables split automatically · one text for two staves · verse
blocks at the end · MusicXML.

## 7. Where the code goes

New modules only; the hubs gain a row or one delegating line.

| what | module |
|---|---|
| type | `types/notes.ts` |
| write, delete, next note to sing, held runs | `engine/models/lyricOps.ts` |
| edits + undo (`engine.lyric`) | `engine/commands/lyricCommands.ts` |
| what travels | rows in `utils/slotFieldTravel`; carried by `utils/rebar`, `models/rebarOps` |
| room / row height | `engine/layout/lyricRoom.ts` / `lyricRow.ts` |
| drawing | `engine/rendering/marks/lyrics/` |
| typing | `interactions/text/LyricTextSource.ts`, `lyricEntry.ts` |
| select, keys, drag | `interactions/elements/lyric.ts`, `lyricKeys.ts`, `drags/lyric.ts` |

**Proof.** Unit: the §2 table case by case, next note, held runs, rods with a fake ruler. Browser (`e2e/lyrics`):
level row over a low note, centred and left-aligned, no overlap with quavers on another staff, across a
barline, hyphen and line ends, the box over its note while typing.

## 8. Open — his calls, one at a time

- ✅ **(a)** The model and its replace/delete rule (§2): agreed 2026-12-30, to be checked by using L1.
- **(b)** Before L2: may a bar squeezed BY HAND let words overlap, as a glissando's room allows? Default: no.
- **(c)** Before L3: the hyphen at the start of a new system: Gould's (yes) or Sibelius's (no)? Default: Gould.
- **(d)** Before L5: when staves need more room, does it happen by itself? Default: yes, and a hand-set
  distance is added on top.
