# Lyrics — words sung under the notes

**Plan, 2026-12-30. L1 to L6 done the same day; ⏸️ lyrics are LEFT HERE for now, his word. What is open: §6, *Later*.** Research: `docs/research/lyrics-books-research.md` (Gould, Stone,
Ross, Gerou & Lusk) · `lyrics-engines-research.md` (MuseScore, LilyPond, Verovio) ·
`lyrics-industry-research.md` (Sibelius, Dorico, Finale, capella, FORTE) · `lyrics-our-code.md` (what our
code has and lacks). Screenshots: `reference/sibelius/lyrics-screenshots/` (gitignored).

**Amended the same day**, after reading the plan against the code (nothing was run): §2 orphan `held`
marks and the replace cases, §3 the row's rung, §4 keys and the barline, §5 the next box, L5 split in two.

⭐ **His priority: basic lyrics working first, so he can test; details little by little.** Each phase
below ends with something to see, then stops for his check.

## 1. Decided by him

| | |
|---|---|
| Keys | **Sibelius's**, for now (user-configurable keys are a later matter for the whole editor) |
| Start line 1 / line 2 | **`Alt+L`** / **`Shift+Alt+L`**. Not Sibelius's: `Ctrl+L` is the browser's, `Ctrl+Alt+L` locks his screen |
| Size | the same as expression and technique, for now (2026-12-29): 16 pt = 2.13 sp. Its small letters are 1 sp tall, which is Gould's size (p. 438) |
| Right-click menu | L6d |

## 2. The model — agreed 2026-12-30 (*"i agree, i guess"*: a light yes, so look at it again after L1)

**The words belong to the CHORD.** Each chord says what is sung on it, once per line:

```ts
// Chord.lyrics?: Lyric[]      at most one per line (Rest.lyrics: waiting for a note, `restWords`)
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
| note deleted, or turned into a rest | ⭐ WAIT on the rest, and the next note there takes them (his call, 2026-12-30: Dorico's, so nothing is lost by accident). Taken off by hand: `Alt+L` on the rest, empty the box. ⛔ None is begun on a rest |
| a passage deleted | the same: the refill starts a rest at each syllable (`restWords`) |
| a whole bar wiped (its box + Delete) | go: everything in the box does |
| one pitch of a chord deleted | stay with the chord |
| note split by a barline | the syllable on the first piece |
| chord moved to another voice | go with the chord's LAST head (the graces' rule) |
| syllable deleted | its `held` marks go too (Sibelius p. 224) |
| a longer note swallows later ones | the swallowed notes' words go |
| paste over notes | the pasted music's words win; the covered ones go |
| chord merged into one that has words | the destination's stay, line by line |
| tied note with a syllable of its own | re-bar must NOT merge it into the chain (`collapseTies`), or it is lost; the two stay TIED (`RebarEvent.tiedOn`) |
| several notes collapsed into a fan | the first note's words stay, the others' go |
| copy, paste, re-bar | carried: `SLOT_FIELD_TRAVEL` will not compile until this is stated |

- 🚨 **No orphan `held`.** However a syllable is lost (deleted, swallowed, moved, pasted
  over), its `held` run goes with it: in `A held · B held`, losing B must not make B's mark extend A. A paste
  that starts inside a melisma drops the marks before its first syllable. One clean-up, `models/heldRuns`, at
  the one place every edit passes (`MusicEngine.markModelDirty`). A `space` or `-` with no earlier syllable on the line writes nothing.
- ⚠️ **"Replaced keeps its words" is work, not a given:** entry DELETES the old chord and builds a new one
  (`entryOverwriteOps`, keyboard and mouse paths), so the words must be carried across on purpose.
- A tuplet is copied whole (`materializeAtomicPiece`): its syllables need fresh ids there too.

## 3. How it is drawn

Every number is a changeable row, not a law. Gould wins where she speaks; `M` = measured on her plates.

| | rule | start value |
|---|---|---|
| Face | roman (`lyric` row in `textRoles`) | 16 pt |
| Height | ONE level row per system, staff and line; the lowest ink pushes the WHOLE row (Gould p. 439) | 3.6 sp under the bottom line `M` |
| Rung below the staff | the words stand outside EVERYTHING else there, dynamics and pedal included (all three engines). Default, his to change; Gould puts dynamics above in vocal music (later) | |
| Clear air above the words | | 1 sp (MuseScore, Verovio; Ross p. 64) |
| Line to line | | 3 sp `M` |
| One note | centred on the notehead (all four books) | |
| Held or tied | left edge at the head's left edge (all four books) | 0 `M` |
| Punctuation at the ends | left out of the centring (Sibelius, MuseScore; the books are silent) | |
| Gap between words · between two syllables of one word, hyphen included | Presets: `layout/lyricGap`, `__lyrics.gap(…)`. Default Gould, his call 2026-12-30 after trying LilyPond's (syllables too close) | 0.5 sp · 1.4 sp `M` (33 of her hyphens: 1.1 at the tightest, mostly 1.2–1.8; his own hand-set *com-ba* is 1.43). ⚠️ The `lilypond` row's 0.1 holds no hyphen |
| Equal notes beside a pushed one | They open too (`layout/lyricEvenness`; Gould p. 440 "minimise distortion"; Sibelius 6 manual p. 611, by hand). In one voice, up to a rest or the barline; the first thing a tight line gives up. No engine does it | at most 1.2 × `M`; `__lyrics.even(…)` |
| Hyphen | centred in the gap, half-way up a small letter (Gould p. 448) | 0.7 sp long, at least 0.2 of air each side `M` |
| How many hyphens, and where | Presets: `engrave/marks/lyricHyphenPlaces`, `__lyrics.hyphens(…)`. Default Gould, his call 2026-12-30. The count comes from the DISTANCE, ⛔ never from the notes (no book or engine counts them). Gould alone keeps them from under a notehead (p. 448, "may look like a tenuto line"; Stone p. 301): the clear places that leave the distances most equal, or one hyphen fewer | one per ≈ 6 sp `M`, 0.3 sp clear of a head. LilyPond 10 · MuseScore 16 · Verovio 6.7 |
| Hyphen at a system break | at the line's end AND at the new start ("clearest", Gould p. 448) | ⚠️ Sibelius's default is only the end |
| Held line | on the baseline, from after the word to the right edge of the last head (Gould p. 447) | staff-line thickness, 0.3 sp after the word `M` |
| Sinalefa | a small tie under the baseline, inside one syllable, the whole centred as one (Gould p. 446) | SMuFL `lyricsElisionNarrow` (1.46 sp; hers 1.5 `M`), texts 1.25 sp apart, 0.35 under the baseline `M` |

The rung is the ORDER of the passes in `ScoreRenderer`: the lyric pass runs after the pedals, reads
`pass.occupiedBands` over the whole system and files its own claim. ⛔ No priority table.

## 4. Room between the notes — the hard part

- ⭐ **A word pushes only the next word of its own row.** Not notes, not the other verses, not the
  other staves. All three engines agree.
- The demand covers ALL the columns between two syllables, spread over them: a **rod over a span**. Our
  floor compares neighbours only, so this is new (`Column.softRods` and `fanSpanRods` are its relatives).
- With a hyphen between, the gap must also hold the hyphen.
- **Barlines:** words may pass under one. If the last word of a bar meets the first of the next, the
  EARLIER bar widens (Verovio). At the two edges of a system, words stay inside the margins.
- 🚨 **The REDRAW key, not the width cache** (`MeasureWidthCache` is no longer consulted). A bar whose spacing
  depends on the next bar's first word must say so in `measureShapeKey`, as `noteLineRoom` does.
- ⚠️ **The barline rule is circular:** a bar's demand depends on whether the next bar shares its system, and
  that is decided from the widths. Start: break the lines as if every bar had a neighbour on its system, then
  correct each system's last bar (margin instead of neighbour) and re-justify that line only, never re-wrapping,
  as `applyCautionaryClefs` does. If the margin needs MORE than the neighbour did, the line is squeezed.
- **Measuring words:** `layout/` may not import `rendering/`, so the ruler is handed in. The first
  render already waits for the default text font (`musicFontReady`), and a font switch already forces new
  widths (`widthRowGenerations`). jsdom measures 0: unit specs use a fake
  ruler, and the proof is e2e.

## 5. Typing

| key | does |
|---|---|
| `Alt+L` / `Shift+Alt+L` | open line 1 / 2 on the selected note |
| `Ctrl+Shift+A` on a selected syllable | select its line of words in the system; again, in the piece |
| `-` | ends the syllable (`continues`), next note |
| `space` | ends the word, next note |
| `-` / `space` with nothing typed | `held` on this note, next note. ⭐ The last key says what the word is, as in MuseScore: `space` = finished, a LINE; `-` = it goes on, hyphens (his report 2026-12-30, *que* typed `que-`) |
| `_` | sinalefa, stays |
| `Ctrl+space` / `Ctrl+-` | a real space / hyphen, stays |
| `←` / `→` / `Backspace` at the box's edge | the neighbouring syllable |
| `Esc`, click away | finish |
| syllable selected: `Enter` · `space` / `Shift+space` · `Delete` | edit · move one note on / back · delete |
| … `←` / `→` · `Ctrl+←/→`, `↑` / `↓` | the syllable before / after · nudge (his rule, 2026-12-30: as for notes) |
| held line or hyphens selected: `space` / `Shift+space` · `Delete` | a note longer / shorter (Sibelius 6 p. 224) · take it off (Finale, MuseScore) |
| a held note's empty box: `Backspace` · `Delete` | stop the holding here and step back · and stay |

- **Next note** = same staff and voice, skipping rests and tied continuations; it crosses barlines and
  systems. ⛔ Graces and the inner notes of a fan are not sung in the first version.
- If that note already has a syllable, the box opens with it. After the last note, typing finishes.
- One undo entry per syllable (default, easy to change).
- ⚠️ A growing bar moves the music while typing: the box must follow its note, also to another system.
- ⚠️ `Ctrl+-` zooms out elsewhere in the app; the box must take it first. Test in his browser.
- **The next note may not be drawn** (off-screen bars are culled): scroll to it first
  (`getScrollRectForNote`), render, then open the box.
- **The box's place is computed** from the note and the row. ⛔ Not technique text's hidden placeholder word: from
  L2 it would widen the bar.
- 🚨 **Accents:** `space`, `-` and `_` must be ignored while a dead key is composing (`isComposing`); nothing
  handles that today.
- An existing syllable's box left EMPTY deletes the syllable: L1's only way to delete one. `Enter` finishes, as `Esc`.
- `TextEditController` edits one mark and closes. It gains one general thing, a key that ACTS; the
  chain from note to note is `lyricEntry`'s.

## 6. Phases

**L1 — type and see.** Model, ops and travel (§2), `Alt+L`, `-`, `space`, `Esc`, click away; words drawn in
a level row on its rung, centred or left-aligned; an emptied box deletes. Words may still collide. *You can write a melody's text.*

**L2 — the words make room.** §4: between words, across barlines, at the margins. *Long words no longer
overlap.* ✅ 2026-12-30. ⏭️ The look is "much better", not final: he fine-tunes it later, with the spacing of the
house style as a whole (`__lyrics.gap(…)` / `.even(…)`), after the feature is built.

**L3 — hyphens and held lines**, with system breaks. *It looks like a printed song.* ✅ 2026-12-30:
`models/lyricSpans` (from where to where), `engrave/marks/lyricConnectors` (one hyphen, one line), `engrave/marks/lyricHyphenPlaces` (how many and where: presets),
`rendering/marks/lyrics/lyricConnectorPass`. A word left at `com-` with nothing after it shows its hyphen before
the next note; one HELD on with `-` and nothing to go on to is a finished word, so a line (`lyricSpans.goesOn`, his report). ⏭️ Not done: hyphens stopping at a long rest; extra room
for a held line that begins at the very end of a system (Gould p. 447; too short, it is not drawn).

**L4 — correct it.** Click a syllable, edit, delete, `space` / `Shift+space`, arrows and drag for a hand
nudge, reset, `←` `→` `Backspace` across syllables. Double-click edits. ✅ 2026-12-30:
`models/syllableOps` (by the syllable's own id), `interactions/elements/lyricSyllable`, `drags/lyricSyllable`. Our choices:
a move is REFUSED where another syllable stands (what Sibelius does there is not documented), a `held` mark gives way;
moving drops the sideways nudge and keeps the lift; a nudge changes neither the row nor the spacing, and hyphens and
lines follow it. A copy does not take the nudge. ⏭️ L6: the Properties panel (its offset, horizontal AND vertical: his ask, 2026-12-30) and the box selection. After L4: the held line and the hyphens are
selectable (`models/heldOps`, `elements/lyricConnector`); not done: dragging the line's end (Finale, Dorico).

**L5a — sinalefa and the second line.** `_`, `Ctrl+space`, `Ctrl+-`; `Shift+Alt+L`; lines stacked. The Insert ▸
Text ▸ Lyrics submenu (lines 1–5). *Two verses under one melody.* ✅ 2026-12-30: stored as `‿` in the text, drawn by
`rendering/marks/lyrics/lyricInk`, numbers in `engrave/marks/lyricText` LYRIC_ELISION.

**L5b — staves and systems move apart to fit the words.** ✅ 2026-12-30: `layout/wordRoom`, numbers in
WORD_ROOM. The staff distance feeds the page breaks and is fixed BEFORE slurs and dynamics are placed, so the row's
height is ESTIMATED from the notes. Clear air under the words: 1.5 sp to the next staff (MuseScore, LilyPond; Ross 1), 3 sp
to the next system (ours). Only systems with words; the hand's staff spacing adds to it. ⚠️ Not counted: a dynamic, slur
or pedal between the notes and the words, which push the row lower than the estimate. *Nothing touches the next staff.*

**L6a — several syllables, and Properties.** ✅ 2026-12-30: `Ctrl`+click adds or removes a syllable, a
box takes the words of its notes (`interactions/clipboard/enclosedMarks`); together they nudge, drag, reset and delete, one undo each.
Deleting a BOX takes its lit words; deleting one note still leaves its word on the rest (L1). Properties: offset, both ways.
Hyphens and held lines follow words moved by hand (`engrave/marks/lyricConnectorLift`, his report the same day): a line
stands on its own word's baseline (Gould 447, Stone 299, Ross 183, G&L 85); a hyphen between two words at different heights stands
halfway (OURS, no book has it; MuseScore: level with the second).

**L6b — select a whole line.** ✅ 2026-12-30 (`interactions/text/lyricRowSelect`): with a syllable selected, `Ctrl+Shift+A` (Sibelius's *Select More*, Dorico's too)
takes the words of its line on that staff in that SYSTEM; pressed again, through the whole piece. Every voice of the staff
counts: they are one row on the page. Also right-click ▸ Select, on a selected syllable. Then the
group's keys: `↑`/`↓`, `Ctrl+Backspace`, `Delete`.

**L6c — copying only the words.** ✅ 2026-12-30 (`models/lyricRunOps`, `interactions/clipboard/lyricClip`):
`Ctrl+C` with only syllables selected, `Ctrl+V` on a note. They go down NOTE BY NOTE, not beat by beat (ours; Sibelius's row paste
is for the same rhythm, where both agree), replacing the words they land on; held marks travel, hand offsets do not. Onto a
selected syllable of another line, words of one line take that line.

**L6d — the right-click menu while typing.** ✅ 2026-12-30 (`menus/lyricMenu`): Sibelius's *Symbols* list for
lyrics: the elision, the space and hyphen that stay on the note, accented letters and capitals, quotation marks (German „ “ and
the dieresis: his asks), dashes, `¡ ¿`.

**Later, known gaps:** the room between syllables is to be fine-tuned with the house style (his word) · a held line that would start
at a system's very end · hyphens stopping at a long rest · dragging the line's end · a dynamic, slur or pedal between notes and
words is not counted in the staff distance (L5b) · words copied together with other marks do not travel.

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
| write, delete, next note to sing, what travels | `engine/models/lyricOps.ts` |
| no orphan `held` | `engine/models/heldRuns.ts` |
| words waiting on a rest | `engine/models/restWords.ts` |
| edits + undo (`engine.lyric`) | `engine/commands/lyricCommands.ts` |
| what travels | rows in `utils/slotFieldTravel`; carried by `utils/rebar`, `models/rebarOps` |
| room / row height | `engine/layout/lyricRoom.ts` / `lyricRow.ts` |
| drawing | `engine/rendering/marks/lyrics/` |
| typing | `interactions/text/LyricTextSource.ts`, `lyricEntry.ts` |
| select, keys, drag | `interactions/elements/lyric.ts`, `lyricKeys.ts`, `drags/lyric.ts` |

**Proof.** Unit: the §2 table case by case, no orphan `held`, next note, held runs, rods with a fake ruler. Browser (`e2e/lyrics`):
level row over a low note, centred and left-aligned, no overlap with quavers on another staff, across a
barline, hyphen and line ends, the box over its note while typing.

## 8. Open — his calls, one at a time

- ✅ **(a)** The model and its replace/delete rule (§2): agreed 2026-12-30, to be checked by using L1.
- **(b)** May a bar squeezed BY HAND let words overlap, as a glissando's room allows? Built as the default: no.
- **(c)** The hyphen at the start of a new system: Gould's (yes) is built, as the default; Sibelius has none. His to change.
- **(d)** Before L5b: when staves need more room, does it happen by itself? Default: yes, and a hand-set
  distance is added on top.
