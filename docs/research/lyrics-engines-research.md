# Lyrics: how MuseScore, LilyPond and Verovio model, space and place them

> **Findings only.** ⛔ Nothing here is a decision, and no file of ours is named to edit. When lyrics get a
> plan, the choices are made there and this file is one of its lists of options.
>
> Written 2026-12-30 from the clones on disk. No web, nothing was run or rendered: every behaviour below
> is READ from source, never observed.
> - **MuseScore** `~/dev/engine-sources/MuseScore` @ `929d1e9` (2026-08-18). `E/` = `src/engraving/`.
> - **LilyPond** `~/dev/engine-sources/lilypond` @ `beedbfa` (2026-08-18). `vocal.itely` =
>   `Documentation/en/notation/vocal.itely`.
> - **Verovio** `~/dev/engine-sources/verovio` @ `efff0bc` (2026-08-18).
>
> **sp** = staff space. Verovio's own unit is half a space (`include/vrv/vrvdef.h:455`), converted here.
> **INFERRED** = deduced from the code, not stated by it. **UNKNOWN** = not established here; it does not
> mean the engine lacks it. Algorithms are described in our own words (GPL sources: nothing is copied).
> A default is one house style's number, not a law.
>
> Siblings: `lyrics-books-research.md` (treatises), `lyrics-industry-research.md` (Sibelius, Dorico,
> Finale, Capella), `lyrics-our-code.md` (our code).

## 0. Synthesis

### 0.1 What all three share

| | MuseScore | LilyPond | Verovio (MEI) |
|---|---|---|---|
| **unit** | one syllable = one object | one syllable = one `LyricText` | one syllable = one `<syl>` |
| **line** | verse number | one `Lyrics` context per line | `<verse n>` |
| **hyphen and extender** | separate line objects, regenerated at layout | separate spanners | drawn from the `syl`, no object of their own |
| **horizontal rule** | a minimum gap between NEIGHBOURING SYLLABLES of one line | same | same |
| **notes with no syllable** | text may overhang them | same | same |
| **interior barlines** | text may pass under them, unless the barline crosses to the next staff | may pass under | may pass under (INFERRED) |
| **vertical rule** | one straight baseline per verse, per staff, per system | same (one per `Lyrics` line) | same |
| **order below the staff** | outside slurs, dynamics, hairpins, pedal | outside everything in the staff's group (INFERRED) | outside every other floating class |
| **hyphen count** | grows with the gap, always at least one if it fits | same | same |
| **extender end** | right edge of the last note's head | same | same |
| **elision** | a tie-like glyph inside one syllable's text | same | same, or two `<syl>` in one verse |

### 0.2 Where they differ

| question | MuseScore | LilyPond | Verovio |
|---|---|---|---|
| **where text lives** | on the chord or rest | in a separate stream, aligned to a voice | on the note or chord |
| **word structure** | stored: single / begin / middle / end | implied by hyphen events | stored: `wordpos` + `con` |
| **melisma length** | stored as ticks | derived from slurs, ties, beams, or `_` skips | derived from the next syllable, or an empty `syl` |
| **ordinary syllable** | centred on the notehead | centred on the notehead | ⚠️ NOT centred: starts ½ sp left of the note |
| **melisma syllable** | left-aligned | left-aligned | same as any other |
| **verse number** | plain text, hung outside the centring | own object, left of the syllable | own `<label>`, left of the syllable |
| **spacing stage** | inside note spacing | inside note spacing (rods) | a correction AFTER note spacing |
| **line distance from staff** | skyline, whole line rigid | skyline, plus springs that share page room | below the staff's deepest ink, no skyline |
| **hyphen at the start of a new system, next syllable on the first note** | drawn | not drawn | drawn; an option omits it |
| **extender shorter than a minimum** | dropped (1.0 sp) | stretched to 1.5 sp where it fits; dropped only if tiny | always drawn |

### 0.3 UNKNOWN

- How any of this looks on the page: nothing was rendered.
- MuseScore: whether "Select similar" really takes one verse. The subtype is the verse
  (`E/dom/lyrics.cpp:82-85`), but the selection path was not traced.
- MuseScore: why its own comment calls the bottom-margin step a hack, and what it breaks
  (`E/rendering/score/lyricslayout.cpp:712-752`).
- LilyPond: any special treatment of punctuation when centring. None was found in the lyric code.
- Verovio: any refrain, translation or MusicXML export support. None was seen.

## 1. Data model

### 1.1 MuseScore: a syllable on a chord or rest

- `Lyrics` is a text object whose parent is a **ChordRest** (`E/dom/lyrics.h:50-60`). The ChordRest keeps a
  list of them (`E/dom/chordrest.h:212`), looked up by verse and placement (`E/dom/chordrest.cpp:1192-1210`).
  It belongs to the chord, not to one of its notes.
- Fields: `verse` (0-based), `ticks` (melisma), `syllabic` (single by default / begin / middle / end), a
  pointer to its line, `avoidBarlines` (`E/dom/lyrics.h:116-121`).
- **Melisma length** counts from the syllable to the START of the last chord covered. A melisma over a
  single chord is stored as a tiny epsilon, which the source comment itself calls a horrible hack
  (`E/dom/lyrics.h:46`).
- **The hyphen or extender** is a generated `LyricsLine`, made or removed at layout
  (`E/rendering/score/lyricslayout.cpp:386-508`). A user-owned `PartialLyricsLine` covers a line arriving
  after a repeat (`E/dom/lyrics.h:214-249`).
- **Placement** is per syllable, below by default (`E/dom/lyrics.cpp:489-490`).

| event | what happens | source |
|---|---|---|
| rest | may carry a lyric | `E/editing/edit.cpp:790-805` |
| grace note | redirected to the main chord | `edit.cpp:794-798` |
| tied chord | an ordinary target, nothing special | INFERRED: no tie check in `notationinteraction.cpp:6555-6702` |
| tuplet | no special case seen | INFERRED |
| last note of a chord deleted | becomes a bare rest, the lyric is lost | `edit.cpp:1144-1190` (loss INFERRED) |
| one note of several deleted | lyric stays | same |
| note re-entered over the chord | lyric moves to the new chord | `E/editing/cmd.cpp:915-921, 1007-1014` |
| duration changed | same object, only its duration properties change, so the lyric stays | `cmd.cpp:1469-1620`; `edit.cpp:3813-3817` (INFERRED) |
| voice changed | lyric follows, unless the target has that verse | `E/editing/editvoice.cpp:312-326` |
| new lyric inside a melisma | the melisma is shortened | `E/dom/lyrics.cpp:299-320` |
| the melisma's end chord disappears | its length is repaired at layout | `lyricslayout.cpp:435-472` |
| hyphen or extender deleted | the syllable's `ticks` and `syllabic` are reset | `edit.cpp:1446-1454` |
| verse changed onto an occupied one | the two swap | `E/dom/lyrics.cpp:553-572` |

### 1.2 LilyPond: a separate stream

- Each line of text is its own `Lyrics` context (`ly/engraver-init.ly:626-675`), aligned to a named voice by
  `\addlyrics`, `\lyricsto` or `associatedVoice` (`vocal.itely:211-230, 332-350`). It can also carry explicit
  durations (268-300).
- One syllable is consumed per new melodic event
  (`lily/lyric-combine-music-iterator.cc:135-152, 297-351`). Melodic events are notes only, not rests
  (`scm/define-event-classes.scm:88-89`), so **rests are skipped**.
- **A melisma is inferred from the music**: slur, tie, manual beam, or an explicit melisma
  (`scm/define-context-properties.scm:999-1000`; `vocal.itely:629-760`). `_` skips one note by hand (713-716).
- Grace notes are skipped by default (`lyric-combine-music-iterator.cc:327-334`).
- Hyphen `--` and extender `__` are events of their own (`lily/lexer.ll:601-613`; `lily/parser.yy:3271-3276`).
- ⚠️ Consequence: inserting or deleting one note shifts every later syllable in the line (INFERRED).

### 1.3 Verovio: MEI, a syllable on a note

- `note` or `chord` > `verse@n` > optional `label` > one or more `syl` (`src/note.cpp:150`;
  `src/chord.cpp:181`; `src/verse.cpp:61-74`). A rest is not among the parents found.
- `syl@wordpos` = initial / medial / terminal; `syl@con` = dash, extender, elision or space.
- **Ends are derived**: a pass per staff, layer and verse links each syllable to the next
  (`src/preparedatafunctor.cpp:1066-1167`; `src/doc.cpp:884-904`). An extender ends at an explicit EMPTY
  `syl`, or else at the last note before the next syllable.

## 2. Horizontal position and note spacing

### 2.1 Where a syllable stands

| | rule | source |
|---|---|---|
| MuseScore, ordinary | centred on a box ONE STANDARD NOTEHEAD wide at the chord origin, not on the real head | `lyricslayout.cpp:103-117`; `E/rendering/score/textlayout.cpp:212-227` |
| MuseScore, melisma or starting with a digit | left-aligned (style) | `lyricslayout.cpp:103-117` |
| MuseScore, number and punctuation | non-letters at both ends are left out of the centring, so they hang outside | `lyricslayout.cpp:69-99, 132-162` |
| LilyPond, ordinary | centred on the main noteheads | `lily/lyric-engraver.cc:167-185`; `scm/define-grobs.scm:2214-2240` |
| LilyPond, melisma | left-aligned (`lyricMelismaAlignment`) | `lyric-engraver.cc:80-86, 180-183`; `ly/engraver-init.ly:912` |
| Verovio | left edge ½ sp left of the note's x, scaled by lyric size | `src/adjustsylspacingfunctor.cpp:117-131` |

MuseScore counts a hyphenated syllable as a melisma too, when the next chord has no syllable in that verse
(`E/dom/lyrics.cpp:126-164`). `lyricsCenterDashedSyllables` (off) centres those instead.

### 2.2 How the width reaches note spacing (the part that matters most)

**MuseScore: inside the normal spacing.**
1. Lyrics are laid out per measure BEFORE spacing (`E/rendering/score/measurelayout.cpp:280-293`).
2. Each adds to its chord's shape a zero-height "wall" that collides at any height
   (`E/rendering/score/chordlayout.cpp:3361-3375`; `E/infrastructure/shape.cpp:47-62`).
3. The collision table then lets it collide with nearly everything: notes, other verses and barlines are
   ignored, only lyrics of the SAME verse must stay apart
   (`E/rendering/score/horizontalspacing.cpp:1806-1823, 1719`). One exception: the last note of a melisma
   against the next syllable (1757-1760).
4. Each segment is compared with ALL previous ones, not only its neighbour. Missing room is **shared equally
   among the notes in between** (`horizontalspacing.cpp:347-400`).
5. The gap grows to make room for a hyphen (`horizontalspacing.cpp:1595-1616`).

**LilyPond: rods inside the spring problem.**
1. Between two syllables there is always a spanner: `LyricHyphen`, or an invisible `LyricSpace` between
   words (`lily/hyphen-engraver.cc:101-107`).
2. It sets a minimum distance (a rod) between the two columns, whatever lies between
   (`lily/lyric-hyphen.cc:160-196`; `lily/rod.cc:57-67`). The springs in between share the stretch.
3. The text's own box is slightly reduced in height so notes above it can be spaced freely
   (`scm/define-grobs.scm:2216-2219`, by its own comment).

**Verovio: a correction afterwards.**
1. Notes are spaced first, then a pass runs per staff, layer and verse (`src/page.cpp:446-473, 756-782`),
   before justification.
2. An overlap is first absorbed by sliding the PREVIOUS syllable left into free room, at most 1.5 sp and one
   syllable back (`src/verse.cpp:76-100`).
3. The rest stretches the columns between the two notes proportionally (`src/horizontalaligner.cpp:210-244`).
   Across a barline only the first measure widens (`adjustsylspacingfunctor.cpp:182-190`).

### 2.3 Minimum gaps

| | between words | inside a word (hyphen) | after a melisma |
|---|---|---|---|
| MuseScore | 0.25 sp | 0.5 sp (dash 0.4 + 2 × 0.05) | 0.20 sp from the last note |
| LilyPond | 0.45 sp | 0.1 sp (⚠️ the hyphen may then vanish) | not separately stated |
| Verovio | 0.6 sp | 2 × the hyphen's width | not separately stated |

Sources: `E/rendering/paddingtable.cpp:207-212`, `horizontalspacing.cpp:1595-1616`;
`scm/define-grobs.scm:2150-2168, 2202-2212`; `src/syl.cpp:100-132`. MuseScore squeezes its gaps when a
system is overfull (`horizontalspacing.cpp:146-185`).

### 2.4 Barlines and system edges

- **MuseScore**: only a barline that SPANS to the next staff pushes the text, by 0.3 × x-height, with a
  per-lyric switch (`horizontalspacing.cpp:546-603`). A style, on by default, can also hide the barline behind
  text (`E/style/styledef.cpp:187`; `E/rendering/score/masklayout.cpp:49-174`); its exact effect on lyrics was not traced.
  Both system margins are checked, with room for a hyphen or extender at the right (477-544).
- **LilyPond**: barlines are not avoided by default; the manual shows how to switch it on
  (`vocal.itely:1208-1222`). `keep-inside-line` holds the text inside both margins
  (`scm/define-grobs.scm:2527, 2746`; `lily/simple-spacer.cc:431-432`).
- **Verovio**: only the final barline of a system limits the last syllable
  (`adjustsylspacingfunctor.cpp:69-93`).

## 3. Vertical position

**MuseScore** (`lyricslayout.cpp:510-752`)
1. Default baseline of verse 1: 3.0 sp below the bottom line. Next verses at the font's line spacing.
2. If a verse comes nearer than 1.0 sp to the staff's skyline, it AND every verse outside it move together.
   The line stays straight across the system.
3. A verse number with no text keeps its row, because y comes from the number.
4. The lyrics then join the skyline, with 1.5 sp below them, which pushes the next staff away.
5. Order (`E/rendering/score/systemlayout.cpp:1290-1423`): slurs, dynamics and hairpins, ottavas, pedals,
   **lyrics**, then chord symbols, staff text, tempo.

**LilyPond**
- A `Lyrics` line is a "loose line" between staves, leaning towards the staff above
  (`ly/engraver-init.ly:646-658`). Page layout places it with springs and skyline minimums
  (`lily/page-layout-problem.cc:845-1060, 1262-1342`).
- Distance to the staff's CENTRE 5.5 sp, so about 3.5 sp below the bottom line (INFERRED). Line to line at
  least 2.8 sp. Padding 0.5 sp to its own staff, 1.5 sp to the staff on the other side.
- Above the staff: `alignAboveContext` (`vocal.itely:1022-1050`).

**Verovio**
- Lyrics are the last floating class (`src/adjustfloatingpositionerfunctor.cpp:225-282`) and take a
  full-width band below the staff's deepest ink (37-67). A comment says lyrics need a full line anyway
  (`src/calcbboxoverflowsfunctor.cpp:122-125`).
- Baselines are counted from the bottom verse up (`src/view_element.cpp:2235-2264`). Line to line is about
  2.2 sp at default size (INFERRED: capital-I height plus q descender from `data/text/Times.xml`, plus 0.25 sp).
- With verses present, staff distance uses the SUM of both staves' overflows
  (`src/verticalaligner.cpp:673-683`). Empty verse rows stay unless `lyricVerseCollapse` (492-522).

## 4. Hyphens

| | MuseScore | LilyPond | Verovio |
|---|---|---|---|
| **drawn as** | a line | a rounded box | a rectangle |
| **count** | gap ÷ max distance, rounded up; at least 1 | gap ÷ period, about to the nearest; at least 1 | gap ÷ spacing; at least 1 if it fits |
| **distribution** | half gaps at both ends (style), or equal | fixed period, row centred | centred |
| **repeat distance** | 16.0 sp | 10.0 sp | about 6.7 sp |
| **length** | 0.4 to 0.6 sp | 0.66 sp, shrinks to 0.3 | width of the font's `-` |
| **height above baseline** | half the x-height | 0.42 sp | 0.45 sp |
| **too tight** | spacing always reserves room (`lyricsDashForce`) | dropped, except at a line end | dropped |
| **new system** | restarts before the first note, even if that note has the next syllable | not drawn in that case (`kill-zero-spanned-time`) | drawn; `lyricNoStartHyphen` omits it |

Sources: `lyricslayout.cpp:264-363, 762-768`, `E/dom/lyricsline.cpp:176-184`,
`systemlayout.cpp:991-998`; `lily/lyric-hyphen.cc:35-158`, `vocal.itely:848-851`;
`src/view_control.cpp:1409-1509`.

- MuseScore looks for the next syllable in any voice of the staff (`E/dom/utils.cpp:1860-1887`).
- LilyPond removes a hyphen with nothing after it and warns (`lily/hyphen-engraver.cc:118-208`).

## 5. Extender (melisma line)

| | MuseScore | LilyPond | Verovio |
|---|---|---|---|
| **starts** | text's right edge + 0.20 sp | text's right edge + one thickness | text's right edge + 0.25 sp |
| **ends** | right edge of the last head | right edge of the last head, never past the next syllable | right edge of the last head |
| **thickness** | 0.10 sp | about 0.08 sp | 0.125 sp |
| **height** | bottom edge on the baseline (INFERRED) | stands on the baseline | stands on the baseline |
| **minimum** | dropped under 1.0 sp unless forced | 1.5 sp where it fits; dropped under 1.5 thicknesses | none |
| **system break** | to the system's end, resumes at the first note | to the line's end, resumes | to the barline, resumes 1 sp left of the first barline |
| **who asks for it** | the user (`_`) | the user (`__`); `autoExtenders` optional | the encoding (`con="u"`) |

Sources: `lyricslayout.cpp:231-262, 834-841`; `lily/lyric-extender.cc:32-133`, `lily/extender-engraver.cc`;
`src/view_control.cpp:304-306, 411-415, 1409-1442, 1510-1515`.

## 6. Elision (two syllables on one note)

- **MuseScore**: a glyph typed into the text. `Ctrl+Alt+-` inserts SMuFL `lyricsElision`
  (`E/editing/textedit.cpp:743-747`); narrow and wide forms are in the special-characters dialog
  (`src/palette/widgets/specialcharactersdialog.cpp:83-85`). Two words with no sign: `Ctrl+Space`, a
  non-breaking space (`textedit.cpp:643-646`).
- **LilyPond**: `~` in the text becomes a small tie with 0.3 sp each side. A shorter one is used when a single
  character stands between two ties (`scm/define-markup-commands.scm:4857-4914`; `scm/output-lib.scm:1701-1708`).
- **Verovio**: `con="b"`, or `_` inside the text. An option picks regular (default), narrow, wide or the
  Unicode undertie U+203F (`include/vrv/options.h:66-70`; `src/view_text.cpp:254-306`).

## 7. Verses, refrains, translations

| | MuseScore | LilyPond | Verovio |
|---|---|---|---|
| **number** | typed as text, never generated | `\stanza "1."`, bold, 1.0 sp left of the syllable | `<label>` |
| **repeated on each system** | not found | `stanzaReminders` | `<labelAbbr>` on the first verse of later systems |
| **numbers aligned between verses** | no | `Stanza_number_align_engraver` | no |
| **refrain or translation** | no object | no object: another line, or markup | none seen |
| **italics** | font style per syllable; two text styles, for odd and even verses | any override per line | font style on `syl` |

Sources: `E/dom/lyrics.cpp:487-488`; `vocal.itely:1827-1896`, `scm/scheme-engravers.scm:2687-2753`,
`scm/define-grobs.scm:3416-3433`; `adjustsylspacingfunctor.cpp:97-111, 152-154`,
`src/view_element.cpp:1978-2022`. MuseScore's odd and even styles are identical by default.
LilyPond also handles stanzas with different rhythms (`vocal.itely:2057-2130`).

## 8. Two voices on a staff, shared text

- **MuseScore**: any voice may carry lyrics; all voices share ONE stack of verses. Different words for voice
  2 are another verse, or placement above. No shared text between staves was found.
- **LilyPond**: any line can follow any voice. Divisi and shared lyrics are documented, the latter with a hidden
  `NullVoice` as aligner (`vocal.itely:1654, 1734-1820`).
- **Verovio**: spacing runs per layer, the vertical stack is per staff, so two layers with the same `n` share
  a line (INFERRED).

## 9. Defaults, in staff spaces

| | MuseScore (`E/style/styledef.cpp`) | LilyPond (`scm/define-grobs.scm`) | Verovio (`src/options.cpp`) |
|---|---|---|---|
| font | Edwin 10 pt (:136-149) | text font, one step up (:2214-2240) | Times (`src/resources.cpp:81-84`) |
| size | ≈ 2.0 (INFERRED: 10 pt ÷ 4.96 pt) | ≈ 2.47 (INFERRED: 12.35 pt ÷ 5 pt) | 2.25 (:1404) |
| first baseline below the bottom line | 3.0 (:108) | ≈ 3.5 (INFERRED, `ly/engraver-init.ly:646-658`) | below the deepest ink |
| above the staff | −2.0 (:107) | from `alignAboveContext` | mirrored |
| clearance from the staff's marks | 1.0 (:109) | 0.5 | 1.0 (:1408) |
| line to line | font line spacing × 1.0 (:112) | at least 2.8 | ≈ 2.2 (INFERRED) |
| clearance beyond the last line | 1.5 (:110) | 1.5 | 0.25 (:1661) |
| gap between words | 0.25 (:111) | 0.45 (:2202-2212) | 0.6 (:1412) |
| hyphen length | 0.4 to 0.6 (:113-114) | 0.66, min 0.3 (:2150-2168) | glyph width |
| hyphen thickness | 0.10 (:124) | ≈ 0.13 | 0.125 (:1396) |
| hyphen repeat | 16.0 (:115) | 10.0 | ≈ 6.7 |
| extender thickness | 0.10 (:119) | ≈ 0.08 (:2139-2148) | 0.125 (:1396) |
| extender gap after text | 0.20 (:122) | its thickness | 0.25 |
| extender minimum | 1.0 (:129) | 1.5 | none |

## 10. MuseScore editing (recorded only: our keys follow Sibelius)

Keys from `src/app/configs/data/shortcuts.xml`:

| key | action | line |
|---|---|---|
| `Ctrl+L` | start lyrics on the selected note, in the first free verse | 780 |
| `Space` | next note, word ends | 949 |
| `-` | next note, word continues | 963 |
| `Shift+-` (`_`) | extend a melisma | 968 |
| `Return` | new verse on the same note | 980 |
| `Up` / `Down` | previous or next verse | 976, 972 |
| `Left` / `Right` at the text's edge, `Shift+Space`, `Backspace` at the start | move without changing the word structure | 953-960 |
| `Ctrl+Space` | a real space inside the syllable | `textedit.cpp:643-646` |

- **Moving** (`src/notation/internal/notationinteraction.cpp:6555-6702`): the next CHORD in the same voice.
  Rests are skipped unless they already have a lyric in that verse. Tied notes are NOT skipped.
- **The key writes the structure on both sides**: `-` turns single into begin and end into middle, on the
  syllable left behind (6710-6962). `Space` undoes that. `-` on empty notes keeps stretching the same hyphen.
- **`_`** repeated extends the melisma one note at a time (7569-7799).
- **Leaving an empty lyric** removes it (`textedit.cpp:185-226`).
- **Paste**: each paste consumes ONE syllable, cut at space, `-`, `_` or a newline, then advances. The rest
  stays on the clipboard for the next paste (`notationinteraction.cpp:239-265, 5120-5153`).
- **Copy lyrics to clipboard** takes the whole text, follows repeats and joins the syllables
  (`E/dom/score.cpp:4490-4578`).
- **Selected, not editing**: `Up` / `Down` change the verse (`E/editing/cmd.cpp:1694-1701`).

## 11. MusicXML

| | import | export |
|---|---|---|
| **MuseScore** | `importmusicxmlpass2.cpp:8175-8290`: `syllabic`, `elision` (its text, its SMuFL name, or a default glyph), `extend`, `placement`. At most 16 verses (:135). An extend ends at `stop`, at the next lyric of that verse, or at a rest (226-253, 7479-7481). Grace-note lyrics move to the main note (7458-7485) | `exportmusicxml.cpp:6098-6144`: `number`, `placement` if above, `syllabic`, text, and a bare `<extend/>` with no `stop` |
| **LilyPond** | `scripts/musicxml2ly.py:3540-3655`: begin and middle give `--`, extend gives `__`; `stop` and `continue` are ignored; U+203F gives `~`, any other elision a space | none looked for |
| **Verovio** | `src/iomusxml.cpp:3366-3482`: `syllabic` gives wordpos + con; extend `stop` gives an empty `syl`; leading digits become a `label`; placement is commented out (3383) | none seen |

⭐ Two importers meet "1. Word" as one text and need a policy. Verovio splits it; MuseScore keeps it as text and
hangs it outside at layout.

## 12. What this means for a small editor

⛔ Observations and options, not decisions.

### 12.1 The shape that recurs

1. A **syllable** with its text, its line, and its place in the word.
2. **Connectors that are consequences**: hyphen and extender are worked out from the syllables, not placed by
   the user.
3. **One horizontal rule**: neighbouring syllables of the same line keep a minimum gap. Nothing else needs
   avoiding, except spanning barlines and the margins.
4. **One vertical rule**: a line of text is straight across the system, and is placed after everything else
   below the staff.

### 12.2 The real forks

| fork | options seen | what it costs |
|---|---|---|
| **where text lives** | on the note (MuseScore, MEI) / a stream (LilyPond) | On the note: inserting a note leaves the other words alone, but a deleted note takes its word with it. A stream: a whole poem can be typed at once, but one note shifts every later word |
| **chord or note** | chord or rest (MuseScore) / note or chord (MEI) | On one note of a chord, deleting that note would lose the word |
| **melisma end** | stored (MuseScore) / derived (Verovio) | Stored needs repair after edits, and MuseScore repairs it in two places. Derived needs a rule for "stop early": Verovio uses an empty syllable |
| **spacing stage** | inside note spacing / a later correction | Inside gives evenly shared room. Later is simpler, but notes are respaced after the fact |
| **distance from the staff** | skyline / a fixed band below the deepest ink | The band is simpler and always safe, but one low note anywhere lowers the whole line |
| **verse number** | text that hangs outside / an object of its own | Text needs no new thing to edit. An object can be repeated on each system |

### 12.3 Known hard parts

- **Non-adjacent syllables.** The gap runs between two syllables with several notes between them. All three
  spread the extra room over those notes; checking only the next column is not enough.
- **Text wider than its note at the margins**: the first syllable to the left, the last to the right, where a
  hyphen may need room too.
- **System breaks**: a hyphen or extender has two halves, and the engines disagree about the hyphen before a
  first-note syllable.
- **Room for the hyphen** must be reserved in spacing, or it vanishes in tight music, as in LilyPond.
- **A one-note extender** needs its own state. MuseScore stores a fake tiny length for it.
- **Spanning barlines** cut through lyrics between two joined staves.
- **Several voices** share one stack of lines in MuseScore and Verovio.
- **Text width** drives note spacing, so a missing font means wrong spacing, not just wrong letters.
- **A line's height depends on the whole system**, so one edited note can move every word in it.
