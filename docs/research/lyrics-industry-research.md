# Lyrics — the commercial editors and the interchange standards

> **Findings only.** ⛔ Nothing here is a decision; §9 lists options, not choices.
>
> Written 2026-12-30. Covers Sibelius, Dorico, Finale, capella, FORTE, and MusicXML / MEI / SMuFL.
> MuseScore, LilyPond and Verovio are in `lyrics-engines-research.md`; the treatises are in
> `lyrics-books-research.md`.

**Tags.** No tag = stated in the source linked in that section. **[I]** = my inference.
**[OPINION]** = a user or reviewer said it. **UNKNOWN** = not reachable or not documented; it does
NOT mean the program lacks it. "Not documented" = I read that program's lyrics pages and did not find it.

**Sources read in full or in their lyrics chapters**

| short name | what | where |
|---|---|---|
| **S6** | Sibelius 6.1 Reference §3.3, printed pp. 224–233; shortcuts pp. 429–431 | `reference/sibelius/sibelius-6.1-reference-fulltext.txt` |
| **S22** | Sibelius 2022.3 Reference §5.7, printed pp. 460–469 | `reference/sibelius/sibelius-2022.3-reference.pdf` |
| **D6** | Dorico Pro Help 6.2.50 (EN), every page with "lyric" in its title | https://www.steinberg.help/r/dorico-pro/6.2/en |
| **F** | Finale for Windows online manual | https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Lyrics.htm |
| **C10** | capella 10.0 manual (German, 316 pp., © 2026), pp. 100–105 + index hits | https://support.capella-software.com/download/capella/capella-de-win.pdf |
| **FO12** | FORTE 12 manual (German), pp. 151–158 | https://fortenotation.com/handbuch/FORTE12Handbuch.pdf |

Dead or refused links are listed in §10.

---

## 0. Synthesis

- ⭐ **Space and hyphen are universal.** In all five programs `Space` ends a word and goes to the next
  note, `-` ends a syllable and goes to the next note. Nobody differs.
- ⭐ **A melisma is made two different ways.** Sibelius, Dorico and Finale: press `Space` (or `-`) again
  once per note, and the line or hyphens appear by themselves. capella and FORTE: type `_` for the line.
- 🚨 **`_` is the one real key conflict.** It is the **elision** in Sibelius and Dorico, but the
  **extender line** in capella and FORTE (and, as an option, in Finale).
- **`↑` / `↓` change verse while typing** in Dorico, Finale and capella. Sibelius documents no such key:
  a line is chosen before typing, by menu or by `Ctrl+L` / `Ctrl+Alt+L`. Adding it would not contradict
  a documented Sibelius lyrics key [I].
- **Two ideas of what lyrics are.** *Text on each note* (Sibelius, Dorico, capella, FORTE) against
  *one stored text that notes point into* (Finale, where the window and the score are linked both ways).
- **Everyone has a "whole text" view except Sibelius**, and each gives it different powers: Finale's can
  add and remove, capella's can add, shift and copy, Dorico's can only correct (the count must match).
- **Automatic syllable splitting is Sibelius's alone** among these programs' own documented features.
- **One lyric line shared by two staves is not a real object in any of them.** They imitate it:
  Sibelius by hand, Finale by linked copies, capella and FORTE by centring the line between two staves.
  Dorico's users name this as the main choral gap.

---

## 1. The model: kinds of line, how many, how to choose

| | kinds of line | how many | above the staff | how the user picks the line |
|---|---|---|---|---|
| **Sibelius** | text styles: *Lyrics line 1…5*, *Lyrics (chorus)* (italic), *Lyrics above staff*, *Block lyrics* | 5 ready-made; more by making a new text style. By edition (S22 feature table): 2 / 5 / unlimited | its own style | menu, or `Ctrl+L` (line 1), `Ctrl+Alt+L` (line 2) |
| **Dorico** | numbered line, chorus, **translation** of any line, including of the chorus | no limit stated; the filters go to line 5 | any line, by placement | in the popover: `↑`/`↓`, `Shift+↑`/`↓` for above/below, `Alt+↓` for translation |
| **Finale** | Verse, Chorus, Section — *"identical in every respect"* apart from default font and position | **512 of each** | by moving the baseline | `↑`/`↓`, *Specify Current Lyric*, or the window's drop-down |
| **capella** | verses only | **9 per voice**; skipped ones count | whole voice: above / below / auto / centred between staves | `↑`/`↓` |
| **FORTE** | Verse, Refrain, block text | 16 verses in Premium (6 Home, 2 Basic); any number of refrains | yes: below / above / **between staves** | palette drop-downs; at the end of the notes the cursor goes to the start of the next verse |

Details worth keeping:

- **Dorico places the chorus between line 1 and line 2**, and a translation directly under its own line;
  both italic by default. A line missing from a whole system leaves no gap: the others close up.
  ([Types of lyrics](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_lyrics/notation_reference_lyrics_types_r.html),
  [Positions](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_lyrics/notation_reference_lyrics_positions_c.html))
- **Dorico's popover shows its state**: a number, `c` for chorus, `*` after a number for translation,
  and an above/below sign. It can be dragged up or down out of the way.
  ([Lyrics popover](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/write_mode/write_mode_notations_input/write_mode_lyrics_popover_r.html))
- **capella's lyrics belong to a voice**, so two voices give 18 lines [I]. Its own FAQ recommends that for
  more than nine verses. ([FAQ](https://www.capella-software.com/us/support/faq-capella/lyrics/text-for-more-than-9-verses/))
- **capella cannot put a syllable on a rest**; MusicXML can, and such syllables are dropped on import (C10 p. 218).

### Finale's two ways of entering

1. **Type Into Score**: click a note, type.
2. **Click Assignment**: write or paste the text in the *Lyrics window*, then click notes; each click
   places the next syllable. `Ctrl`+click pours all of it at once, skipping rests, tied notes and other layers.

Both feed the same store. Changing a syllable in the window changes *every* note that uses it, and the reverse.
Erasing with the Selection tool or *Adjust Syllables* takes the lyric off the score but keeps it in the window.
([Lyrics](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Lyrics.htm),
[Lyrics window](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/EDITLYRC.htm))

---

## 2. Keys while typing

Windows keys; on Mac read Cmd for Ctrl and Opt for Alt unless noted. Bold = differs from Sibelius.

| action | **Sibelius** | Dorico | Finale | capella | FORTE |
|---|---|---|---|---|---|
| start | `Ctrl+L`; `Ctrl+Alt+L` line 2 | `Shift+L` | Lyrics tool, click a note | `Ctrl+L` | palette button |
| next word | `Space` | `Space` | `Space` | `Space` | `Space` or `Tab` |
| next syllable | `-` | `-` | `-` | `-` | `-` |
| hold a word (line) | `Space` per note | `Space` per note | `Space` per note | **`_`** at the end of the syllable | **`_`** per note |
| hold a syllable (hyphens) | `-` per note | `-` per note | not documented in detail | **`=` once**, or `-` per note | `-` per note |
| elision | `_` | `_` | **no key**: a hard space, or a special-font character | **`Space` at the start or middle of a syllable** | not documented |
| literal space | `Ctrl+Space` (Mac `Opt+Space`) | **`Shift+Alt+Space`** | `Ctrl+Space` | **`Space` at the start or middle of a syllable** | not documented |
| literal hyphen | `Ctrl+-` (Mac `Opt+-`) | **`Alt+-`** | **`Alt+0173`** | **backslash before it** | not documented |
| change verse | not documented | `↑` / `↓` | `↑` / `↓` | `↑` / `↓` | not documented as a key |
| above / below staff | separate style | `Shift+↑` / `Shift+↓` | – | – | palette |
| translation line | – | `Alt+↓` | – | – | – |
| back or forward a character | `←` / `→` | `←` / `→` | not documented | `←` / `→` (crosses into the next syllable) | not documented |
| previous / next syllable | arrows and `Backspace` move between syllables | `Alt+←` / `Alt+→` | `Backspace` selects the previous syllable whole | `Ctrl+←` / `Ctrl+→` | `Shift+Tab` back |
| left-align this syllable | – | (property) | `Ctrl+[` in *Adjust Syllables* | **`<` before it** | right-click |
| italic from here on | `Ctrl+I` | (dialog) | (window) | (per verse) | right-click |
| paste next syllable | `Ctrl+V` | `Ctrl+V` | – | – | – |
| finish | `Esc` | `Esc` or `Return` | not documented | `Esc` | `Esc` or `Return` |

Sources: S6 pp. 224–230, 429–431 and S22 pp. 759–762 (same keys) ·
Dorico [Navigation during lyric input](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/write_mode/write_mode_notations_input/write_mode_lyrics_inputting_navigation_r.html)
and [Inputting lyrics](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/write_mode/write_mode_notations_input/write_mode_lyrics_inputting_t.html) ·
Finale [Lyrics](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Lyrics.htm)
and [Shortcuts](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Keyboard_Shortcuts_and_Special_Mouse_Clicks.htm) ·
C10 pp. 42, 50, 101–102 · FO12 pp. 152–153.

Notes:

- **Sibelius's `Esc`** comes from its general "stop editing text" row, not from the lyrics chapter.
- **capella's `=`** is typed once and fills evenly spaced hyphens up to the next syllable or rest. A user
  quoted by capella uses `=` for every split, since a plain one-note split still gets its one hyphen.
  ([hint](https://www.capella-software.com/us/support/hotline-issues/lyrics-and-melismata/))
- **capella skips rests** when advancing (C10 p. 101); Finale does so when pouring.
- **Sibelius when pasting:** pressing `Space` even inside a word is fine; the hyphen is still written.
- **Dorico's popover closes itself** at the last note of the voice.

---

## 3. Elision and special symbols

| | how | appearance |
|---|---|---|
| **Sibelius** | `_` while typing; the text-file import adds it by itself where Italian or Spanish needs it | an elision character. S6 also suggests it as a small slur in block lyrics |
| **Dorico** | `_` | an *elision slur*; its width is an option. Default scale **0.5** since 4.1 (1.0 kept for old files) ([review](https://www.scoringnotes.com/reviews/dorico-4-1/)) |
| **Finale** | hard space; or type a capital `I` and set it in the font *EngraverFontSet* | a gap; or a small slur |
| **capella** | a space inside the syllable, "needed for Italian or Spanish" | a gap. No slur is described |
| **FORTE** | not documented | UNKNOWN |

**Right-click menus on a lyric**, as far as documented:

- **Dorico**: *Edit Line of Lyrics*, *Edit Single Lyric*, change line, translation, above / below, copy.
  No symbol list is described.
- **Finale** (on a syllable's handle): clear manual position, align default / centre / left / right, justify
  the same four, *Include Lyric Number*, unlink / relink in parts.
  ([Contextual menus](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Contextual_menus.htm#Lyrics_tool))
- **FORTE**: bold / italic / underline, verse number, align left / middle / right.
- **Sibelius**: S6 has a "word menu" key while editing text (`Shift+F10` or right-click). What it holds for
  lyrics is another agent's search. **capella**: UNKNOWN.

So the documented lyric menus are about **line, alignment and verse number**. ⚠️ None lists the elision
as a menu item; it is always a key.

---

## 4. Editing afterwards

| | Sibelius | Dorico | Finale | capella |
|---|---|---|---|---|
| move one syllable to another note | select, `Space` / `Shift+Space` | move it rhythmically in Write mode | – | – |
| shift the rest along | not documented as one command | not documented as one command | ⭐ *Shift Lyrics*: left or right by one note, **to the end** or **to the next open note**, or *rotate* | ⭐ insert `/` at the start of the line in the editor |
| lengthen / shorten the line or hyphens | select the right end, `Space` / `Shift+Space` | lengthen / shorten the lyric; handles in Engrave mode | drag the handle | – |
| turn a space into a hyphen | – | ⭐ *syllable type*: whole word / start / middle / end | edit the window | edit in place |
| select a whole line | `Ctrl+Shift+A` | `Ctrl+Shift+A` repeated, or filters by line / side / chorus / translation | – | mark it in the editor |
| change verse or kind | change the text style; lyrics cannot become non-lyrics | ⭐ whole line by menu; **if the number is taken, the two lines swap** | copy text to another verse | – |
| edit as one block | – | *Edit Lyrics*: corrections only | *Lyrics window*: full | *Liedtext-Editor*: full, applied with a button |
| check spelling / splits | plug-in *Check Lyrics Hyphenation* | – | – | text search finds whole words across syllables |

- Deleting a syllable in Sibelius also deletes the line or hyphens to its right.
- **Deleting only the line**: Finale, click its handle and `Delete` ([manual](https://usermanuals.finalemusic.com/Finale2012Mac/Content/Finale/Lyrics18.htm)); MuseScore, select it and delete (`edit.cpp`, `LYRICSLINE_SEGMENT`: the syllable's length and its place in the word are reset). Sibelius 6 documents only shortening it (p. 224); Dorico, shortening, or retyping the syllable with one `Space` ([forum](https://forums.steinberg.net/t/how-to-delete-extender-lines-from-solfege-entered-as-lyrics/124746)).
- **Dorico's block editor** shows the current and the target number of syllables, and refuses to close with
  OK until they match. Non-breaking spaces show as a middle dot.
  ([Edit Lyrics](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_lyrics/notation_reference_lyrics_edit_lyrics_dialog_r.html))
- **capella's block editor** shows either this system's verses or one voice through the piece. Text that
  does not fit the notes turns **red** and is dropped on *Übernehmen* (Apply) (C10 pp. 102–103).
- **Finale's window** has two switches: does deleting, or inserting, a syllable pull the rest along?
  ([options](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/IDD_LYRIC_WINDOW_OPTS.htm))

Sources: S6 pp. 224–227, 431 · D6 · F and
[Shift Lyrics](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/LYSHFDLG.htm) · C10 pp. 42, 102–103.

---

## 5. Paste, automatic splitting, export

| | paste | pour a whole text | automatic syllables | export |
|---|---|---|---|---|
| **Sibelius** | `Ctrl+V` per syllable. Undo puts the syllable **back on the clipboard** | ⭐ *From Text File*: **slurs mark the melismas** | ⭐ English, French, German, Italian, Spanish, Latin; `{German}` in the file switches language; asks about unclear words | plug-in, one file, verses separated |
| **Dorico** | `Ctrl+V` per syllable, split beforehand | no: one at a time, per D6 | no: *"not always reliable"*, use outside tools | text file for the whole project, hyphens removed |
| **Finale** | into the window | `Ctrl`+click | not documented | dialog: type, number, option to remove hyphens |
| **capella** | *Import* button | yes, spread over the notes, "always needs touching up" | not built in; a user script exists for German, Dutch and English | *Export* button to the clipboard, signs removed |
| **FORTE** | into the properties field, **a dot per note without text** | same | not documented | not documented |

Sources: S6 pp. 225–229 · Dorico
[Copying and pasting](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_lyrics/notation_reference_lyrics_copying_pasting_t.html),
[Exporting](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_lyrics/notation_reference_lyrics_exporting_t.html) ·
Finale [Export](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/ExportLyrics.htm) · C10 p. 103 ·
[capella wiki script](https://wiki.sins942.ch/index.php?title=Liedtext_Editor) · FO12 p. 152.

Copying a line inside **Sibelius** when the rhythm is the same: select one syllable, `Ctrl+Shift+A`, copy,
select the first note, paste. **Finale** places copied lyrics only where the beats coincide.

---

## 6. Engraving

### 6.1 Rules

| | Sibelius | Dorico | Finale | capella |
|---|---|---|---|---|
| syllable on one note | centred | centred | centred | centred |
| syllable on a tie | – | left-aligned | – | – |
| melisma, end of word | left-aligned | left-aligned | own setting | `_` left-aligns it |
| melisma, mid-word | left-aligned; option to centre | left-aligned | own setting | centred unless `<` [I] |
| first syllable of the piece / of a system | – | – | own settings; first syllable left-justified by default | – |
| punctuation ignored when centring | yes, option | option | option, with an editable character list | not documented |
| verse number hangs left | yes | – | – | separated with `#` |
| hyphen may vanish when tight | yes, option (since 6.2) | minimum space is an option | – | option |
| hyphen at the start of the next system | off by default | option | always / only if the first syllable is on note 2 or later / never | – |
| only one hyphen | option | by gap size | set a very large gap | with `-` instead of `=` |
| extender ends | – | right edge of the last notehead | at or before the next syllable | end of the next note |
| lyrics widen the notes | yes, option | yes, option; syllables also slide sideways first | yes, option | yes, option |
| overhang the barline before | option: *Allow first syllable to overhang barline* | – | long first syllables "float" left | – |
| avoids collisions vertically | whole line moves, across the system | per line, per system | baselines are fixed | "auto" since version 9 |

Two rules worth noting:

- **Dorico lets a syllable slide off its note before it widens the music.** Its help shows *"breeze"* moved
  right to make room for *"spring"*. The amount is an option.
- **Finale's baseline has four levels**, shown as four triangles in the margin: whole piece, this staff, this
  staff in this system, the next syllable.

### 6.2 Numbers that ARE documented

| value | number | source |
|---|---|---|
| Sibelius, gap between hyphens in a melisma | **8 spaces**; useful range 6–12 | [Scoring Notes, 2010](https://www.scoringnotes.com/tips/working-with-lyric-hyphens/) |
| Dorico, elision slur width | scale **0.5** | [Scoring Notes, 4.1](https://www.scoringnotes.com/reviews/dorico-4-1/) |
| Dorico, moving a line by key | ¼ space; ½ with Shift; 1 with Ctrl; 1/32 with Ctrl+Shift | [help](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_lyrics/notation_reference_lyrics_moving_vertically_t.html) |

**UNKNOWN**: every other default — baseline, distance between verses, minimum gap between syllables, extender
thickness and offset, font sizes — for all five programs. The manuals name the settings, not the values.

Sources: S6 pp. 230–233 · S22 pp. 466–469 (vertical grouping: PDF pp. 648, 652) · D6 *Positions of lyrics*,
*Lyric hyphens and lyric extender lines* · Finale
[Document Options – Lyrics](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Document_Options_dialog_box.htm#Lyrics) ·
C10 pp. 101, 104, 176–178.

---

## 7. Verse numbers, blocks, two voices, choral work

| | verse numbers | verses at the end | two voices, one staff | one line for two staves |
|---|---|---|---|---|
| **Sibelius** | typed with a hard space (`1.` + `Ctrl+Space` + `The`), or a plug-in that lines them up | *Block lyrics* style | choose a note of the voice; voice 1 gets *Lyrics above staff* | written once and placed by hand between the staves |
| **Dorico** | ⭐ automatic, on or off for the project or one syllable; period or not; own style | ordinary text [I] | each voice has its own lines; above or below | not available; condensing repeats them (§8) |
| **Finale** | *Auto-Number*, or typed with a hard space | ordinary text [I] | layers; `Shift`+click for voice 2 | ⭐ *Clone Lyric*: copies that stay linked |
| **capella** | `1.` then `#`; only at the start of a line | advised, for many verses | ⭐ *auto*: each voice's text goes to its stem side | ⭐ centred between two staves, automatically |
| **FORTE** | automatic when a verse is added | ⭐ block text placed at the end by a checkbox | above and below | ⭐ *between the staves*, recommended for choir and piano |

### What is special in capella

1. **`=`, a melisma hyphen that maintains itself** (§2). None of the others documents a single keystroke for it.
2. **Automatic side by voice**: below normally; once a second voice also has words, each goes to its stem side (C10 p. 104).
3. **Centred between two staves** as a placement, not a hand move (C10 p. 104). FORTE has this too.
4. **Two voices may carry the same words exactly on top of each other**, so the score looks like one line while
   each extracted part keeps its text. The manual says so, and capella deliberately does not move the lyric
   when it shifts a note to avoid a collision (C10 p. 94).
5. **The editor as a tool for moving words between voices**: copy a verse, choose another staff and voice at the
   top, paste, see the excess in red (C10 p. 103).
6. **One-verse and two-verse passages mixed**: use three verses at half distance, with the middle one empty where
   the text is shared (C10 p. 105). A trick rather than a feature.
7. **Broken ties for verses that split differently**: a dashed or dotted tie marks it (C10 p. 75).
8. **Verse *n* on repeat *n*** when exporting MIDI (C10 pp. 209, 221), plus practice tracks for choir leaders (p. 232).
9. **Search finds whole words** across syllables, though not across a system break (C10 p. 42).

capella has **no** chorus or translation kind, and its nine-verse limit counts skipped lines. For chant it offers
only an example file (C10 p. 265). Finale's advice for chant is hidden "ghost" notes under one long note
([Chant](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Chant.htm)).

**Finale's choral advice** is *Clone Lyric* for homophonic passages: correct once, all voices change
([Choral music](https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Choral_music.htm)).

**Sibelius's plug-ins for vocal music**: add slurs to melismas, traditional beaming by syllable, verse numbers,
align lyrics, export, check hyphenation, compare the words of two staves (S22 PDF pp. 514–519, 729, 734).
capella has the syllable-beaming one too, noting the style is no longer usual (C10 p. 259).

---

## 8. What users say [OPINION]

Few threads each; read them as examples, not a survey.

**Dorico**
- 🚨 *Choral condensing is the repeated complaint.* Condensing soprano and alto shows the words twice, above and
  below. The product lead in 2022: lyric handling there is *"really not good enough for production use"*
  ([thread](https://forums.steinberg.net/t/bad-positioning-of-lyrics-when-condensing/799519)). Still raised in
  [2024–2026](https://forums.steinberg.net/t/condensing-lyrics-with-sa-tb-in-score/924928) and in
  [August 2026](https://forums.steinberg.net/t/choral-condensing-vs-divisi-lyrics-and-xml-export-a-major-workflow-gap/1038392),
  where a user asks for one set of lyrics attached to the staff above *and* the one below.
- *No pouring and no automatic splitting*
  ([1](https://forums.steinberg.net/t/entering-lyrics-in-one-go/100092),
  [2](https://forums.steinberg.net/t/frustrations-lyrics/134685)). Others answer that preparing the text takes as
  long as typing it, and prefer Dorico's entry to Finale's.
- *Hyphen count in long melismas is hard to control* ([thread](https://forums.steinberg.net/t/fr-controlling-the-number-of-hyphens/839235)).
  The per-syllable gap property in D6 may answer this [I].

**Sibelius**
- Praised for paste and automatic splitting, even by people who add that it is sometimes wrong (threads above).
- A hyphen at the end of a system can hit its syllable; the fix is a hidden handle
  ([Scoring Notes, 2025](https://www.scoringnotes.com/tips/improve-lyric-hyphen-position-at-the-end-of-a-system-in-sibelius/)).

**Finale**
- Lyrics going to rests or to the second note of a tie ([one user](https://forums.steinberg.net/t/frustrations-lyrics/134685));
  lyrics landing on the wrong layer in an SSA score ([thread](https://www.finaleforum.com/viewtopic.php?p=66504)).
- The elision slur is hard to find ([European forum, German](https://finaleforum.superflexible.net/v3/viewtopic.php?t=2849)).

**capella**
- 🚨 *The extender line across a system break* is wrong or missing when one note is left on the new line
  ([2025](https://www.capella-community.de/forum/capella-liedtext-mit-verlangertem-unterstrich),
  [older](https://www.notensatzforum.net/t1425f1-Texteingabe-Unterstrich-in-die-naechste-Zeile-mitnehmen.html)).
  The manual says this case has been right since 8.0.5 (C10 p. 178).
- A long note at the end of a system shows no line to the margin
  ([thread](https://www.notensatzforum.net/t1186f1-Liedtext-am-Zeilenende.html)).

---

## 9. The interchange side

### MusicXML 4.0
([schema](https://raw.githubusercontent.com/w3c/musicxml/v4.0/schema/musicxml.xsd))

- `<lyric>` sits on a **note**. `number` says which line; `name` can say *verse* or *chorus*. Default: centred, below.
- `<syllabic>` is `single` / `begin` / `middle` / `end`. This is exactly Dorico's *syllable type*.
- ⭐ **The hyphen is not stored as text.** A `-` in the text means a word that really has one.
- `<elision>` holds the sign: no-break space, underscore, undertie U+203F, or a SMuFL glyph name. Each half may
  have its own `<syllabic>`, so an elision joins two *words* and keeps both.
- `<extend>` is the line, with start / stop / continue.
- `print-object="no"` hides one lyric; the schema gives later verses printed as a block as the example.
- `time-only` says which repeat a lyric belongs to. `<laughing>` and `<humming>` replace text.
- `<lyric-font>` and `<lyric-language>` set defaults per line. There is no translation flag [I].

### MEI 5
([chapter 8](https://music-encoding.org/guidelines/v5/content/lyricsperfdir.html),
[`syl`](https://music-encoding.org/guidelines/v5/elements/syl.html))

- `verse` inside `note`, holding one or more `syl`; `refrain` is its sister. `lg` / `l` keep a whole text apart from the notes.
- `@wordpos`: i / m / t / s. `@con`, the join after the syllable: space, dash, underscore (extension), tilde (elision)
  and four drawn elision shapes.
- A **translation is another `verse`** with a different `xml:lang`. `verse` can carry a `label` (the verse number).

### SMuFL
([Lyrics range](https://w3c-cg.github.io/smufl/latest/tables/lyrics.html), U+E550–E55F)

`lyricsElisionNarrow` E550 · `lyricsElision` E551 · `lyricsElisionWide` E552 · `lyricsHyphenBaseline` E553 ·
`lyricsHyphenBaselineNonBreaking` E554 · `lyricsTextRepeat` E555. Three elision widths, one symbol for *"repeat the text"*.

**All three agree** [I]: a syllable is attached to a note and stores *its place in the word*; hyphens and lines are
drawn from that, not typed; an elision is two texts under one note.

### Options for us — not decisions

- **Keep `_` as elision** (Sibelius, Dorico). capella's and FORTE's line comes from repeating `Space`, so no key is lost.
- **`↑`/`↓` to change verse while typing**: three of the other four do it; Sibelius documents nothing for it (its behaviour there is not verified).
- **`=` as a self-filling hyphen**: Sibelius gives it no lyrics meaning, but someone may want a literal `=`.
- **Shift along** with Finale's two ranges: to the end, or to the next open note.
- **A whole-text window** showing the count (Dorico) and the excess in red (capella).
- **Swap when a line number is taken** (Dorico).
- **"Between the staves" as a placement** (capella, FORTE). A line that truly belongs to two staves would go further
  than any of the five.
- **Slurs tell the import where melismas are** (Sibelius).

---

## 10. What changed in Sibelius after 6.1, and what stayed UNKNOWN

**6.1 → 2022.3**: the lyrics chapter is nearly the same text and every key is the same. Differences found: commands
moved to *Text ▸ Lyrics* on the ribbon; *Block lyrics* is now in that lyrics gallery; the new option *Hyphens allowed
to disappear when syllables are too close together* (added in 6.2, per Scoring Notes); the 2 / 5 / unlimited split by edition.
**After 2022.3**: Avid's *What's New* PDF for 2026.2–2026.5 does not mention lyrics
([PDF](https://resources.avid.com/SupportFiles/Sibelius/2026.5/Whats_New_in_Sibelius.pdf)). 2022.4–2025: UNKNOWN. A search
snippet says July 2025 can stop lyrics from respacing notes; I could not open the page, so it is **unverified**.

**UNKNOWN**
- Nearly all default distances and sizes (§6.2).
- capella's right-click menu, and the full list of signs in its editor (the manual sends the reader to the program's info icon).
- Whether capella can draw an elision slur, not only a gap.
- Dorico 6.x lyric changes by version. FORTE's elision, literal space and literal hyphen.
- PriMus, Encore, Notion, Overture, Score, StaffPad: no documentation found or not pursued.

**Dead or refused**
- `support.capella-software.com/download/capella/capella-de.pdf`: 404, though search engines still list it. ⭐ Use `capella-de-win.pdf`.
- `web.archive.org` copy of that file: cut at 1 MB; further requests got 429.
- `bjungmann.hier-im-netz.de/Benutzerhandbuch-blind.pdf` (capella 7 manual): 423. `manualzz.com`: 403.
- `download.steinberg.net/…/Dorico_6.1.10_Version_History.pdf`: 403. `avid.com/resource-center/*`: 403. `makemusic.zendesk.com`: 403.
- Dorico help pages need JavaScript; their text comes from the site's public API, `https://www.steinberg.help/api/khub/maps`.
