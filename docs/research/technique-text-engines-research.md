# Technique text: how the engines model, place and play it

> **Findings only**, in the manner of `docs/research/glissando-industry-research.md`. ⛔ Nothing here is
> a decision, and no file is named to edit. The feature is TECHNIQUE TEXT: Sibelius's "Technique" text
> style (arco, con sord., div., pizz., senza sord., sul pont., sul tasto, tre corde, una corda, unis.,
> l.v., mute, open, solo, tutti…), which is roman, lower-case text on one staff at a rhythmic position.
> It has no plan yet. When it has one, the choices are made in the plan, and this file is one of its
> lists of options.
> ⚠️ A research file does not know what was DECIDED.
>
> Written 2026-12-29 from disk only, with no web search:
> - **MuseScore** `~/dev/engine-sources/MuseScore` @ `929d1e9` (2026-08-18). Paths below are relative to
>   that tree.
> - **LilyPond** `~/dev/engine-sources/lilypond` @ `beedbfa` (2026-08-18).
> - **Verovio** `~/dev/engine-sources/verovio` @ `efff0bc` (2026-08-18).
> - **MusicXML 4.0 XSD**: `MuseScore/src/importexport/musicxml/schema/musicxml.xsd`, cited as `xsd:N`.
> - **Sibelius**: `reference/sibelius/sibelius-2018.6-reference.pdf` (870 pp.), read with `pdftotext -layout`.
>   Cited as **PDF page (printed page)**. The printed number is the PDF page minus 5 throughout the part
>   read. Where it helps, `sibelius-2022.3-reference.pdf` is cited the same way.
>
> Every claim carries a file:line or a page. **UNKNOWN** marks what could not be established from these
> sources. It does NOT mean "the source is silent on it in general".
>
> Already established elsewhere, and cited here rather than redone: the role vocabulary and sizes
> (`docs/research/score-text-roles-research.md` §1–§2: MuseScore `staffText`, LilyPond `TextScript`,
> MEI `<dir>`, MusicXML `<words>`, Dorico "Performance (playing) technique font" Academico 11 pt =
> 2.2 sp regular); the outside-staff ladder (`docs/how-it-works/above-staff-ladder.md`, TextScript 450);
> and Dorico playing techniques (`docs/research/symbol-anchoring-industry-research.md` §2).

## 0. Synthesis

### 0.1 What every source agrees on

| | MuseScore 4 | LilyPond | Verovio (MEI) | MusicXML 4.0 | Sibelius | Dorico (cited) |
|---|---|---|---|---|---|---|
| **object** | `StaffText` (no playback), or `PlayTechAnnotation` (a `StaffTextBase` + `PlayingTechniqueType`) | `TextScript` (a markup post-event) | `<dir>` (control event) | `<direction>`/`<words>` + optional `<sound><play>` | text object in the **Technique** staff-text style | Playing technique (Type: Glyph or Text) |
| **anchor** | a **Segment** (tick) + a **track** (staff × voice) | a **note/rest in a Voice** (x-parent = NoteColumn) | `@startid` (a note) **or** `@tstamp` + `@staff` | a position in the part's stream, `<staff>`, optional `<voice>`; "associated with the first note … that follows it … not in a different voice" | a **note** ("added to the first note on each staff"), in a voice or "all voices" | a **rhythmic position** in a staff |
| **default side** | **above** (`staffTextPlacement`) | **below** when no `^`/`_` is given (`direction . DOWN`). In practice it is written `^"pizz."` | **below** (`dir below by default`) | none: the `placement` attribute is optional | **above**; in two voices, voice 1 above and voice 2 below | above; up-stem voices above, down-stem voices below |
| **x** | **left** edge at the notehead's left edge (laid out across a 1-notehead-wide box) | the text's origin (left) at the NoteColumn's origin | left-aligned at the start element's x **+ its drawing radius** | left justification if not specified | "Horizontal position relative to note" (a per-style number) | text techniques are left-aligned |
| **upright?** | `FontStyle::Normal` | upright | ⚠️ **italic** (one `<dir>` style for everything) | not specified (font attributes) | "a non-italic non-bold font" | regular |
| **duration** | a **point**; a line is a separate `TextLine` | a point; a line is a separate `TextSpanner` | a point, **or** a span: `@tstamp2`/`@endid` + `@extender` draws dashes | a point; `<dashes>` start/stop is a separate direction-type | a point; a dashed **line** is a separate object | "Has no duration, and can only appear at one rhythmic position" (custom-technique option) |
| **playback** | a STATE per part, until the next annotation (`Natural`/`Open` cancel) | none from the text (a `midiInstrument` change is a separate command) | none | `<sound pizzicato>`; `<play>` = "all notes going forward" | the **playback dictionary**: word → sound-ID change, "until the next sound ID change" by default | a "Playback playing technique" per technique |

⭐ **They all agree on four things.**
1. Technique text is **staff-scoped**, not system-scoped. MuseScore keeps `SystemText` as a separate
   class, and Sibelius keeps System text as one of its "three types of text".
2. It is anchored to **one rhythmic position**, never to a range.
3. Its x is the **note's left side**, never centred over the note.
4. A continuation ("pizz. - - -") is a **separate object**: MuseScore `TextLine`, LilyPond `TextSpanner`,
   Sibelius dashed line, MusicXML `<dashes>`. The one exception is Verovio/MEI, where the `<dir>`
   itself can carry `@extender`.

### 0.2 Where they differ

- **Default side.** Three sources put it ABOVE (MuseScore, Sibelius, Dorico). LilyPond's
  `TextScript.direction` and Verovio's `<dir>` default BELOW: they are general text, and technique is
  one use of them. ⭐ Two engines and two apps flip the side **per voice**:
  - LilyPond: `TextScript` is in `direction-polyphonic-grobs`.
  - Sibelius: voice 1 above, voice 2 below.
  - Dorico: up-stem voices above, down-stem voices below.

  ⚠️ MuseScore does **not** flip it. Voice-based placement is limited to Dynamic, Expression and
  Hairpin (§2.1).
- **Who it plays for.** MuseScore writes the technique to **every track of the part** (all staves and
  voices). Sibelius tracks it **per staff** ("Sibelius doesn't know if a player moves from one staff to
  another"). Sibelius text can also be in one voice, several voices or all voices, which "doesn't affect
  the visual appearance … but can be useful for playback". MusicXML's `<play>` applies "to all notes
  going forward in score order".
- **How a word maps to a sound.**
  - MuseScore stores an **enum** chosen when the item is created (`PlayingTechniqueType`, 24 values),
    independent of the text.
  - Sibelius **matches the text** against a user-editable dictionary (prefix, case-insensitive: "pizz"
    matches "pizz.", "pizzicato" and "pizza").
  - MusicXML carries the sound **beside** the words (`<sound>`), and the words alone mean nothing.
  - MuseScore's MusicXML importer bridges the two models with a substring table, longest phrase first
    (§4.3).
- **What cancels what.**
  - MuseScore: a new annotation simply **replaces** the state (a map of tick → type, read
    less-or-equal). "arco", "normal" and "natural" are all `Natural`, and "open" is its own type.
    `Natural` and `Open` also clear sound-flag text articulations.
  - Sibelius: dictionary entries **add and remove** sound-ID elements ("+pizzicato" / "-pizzicato",
    "-mute +sul ponticello", `[reset]`). Elements in the same group are mutually exclusive, so
    "col legno" replaces "pizzicato".

### 0.3 UNKNOWN

- The contents of Sibelius's **Technique word menu** and of its **default playback dictionary**. The
  2018.6 manual says both exist and can be edited, and names only examples: "mute", "pizz.", "a2",
  "solo", "tremolo", "con sord.", "legato", "arco", "col legno" (§5.1, §6.2).
- Sibelius's Technique style numbers: font, size, "Horizontal position relative to note", vertical
  distance, and Magnetic Layout priority. The manual describes the dialogs, but the values are in
  screenshots (§5.2).
- How MuseScore's synthesizers realise each `mpe::ArticulationType`. That code is in the muse
  framework (`muse::mpe`), which is not in this clone (`src/framework` is absent).
- Dorico's continuation behaviour for text playing techniques. Not in the cited Dorico material.

## 1. Data model: what object, anchored to what

### 1.1 MuseScore 4

- **Three classes share one base.** `StaffTextBase : TextBase` (`src/engraving/dom/stafftextbase.h:41`)
  is the parent of `StaffText` and of `PlayTechAnnotation`
  (`src/engraving/dom/playtechannotation.h:30`: `class PlayTechAnnotation final : public StaffTextBase`).
  `SystemText` is a separate class (`src/engraving/dom/systemtext.h`) for text that belongs to the system.
- **Parent and anchor.** The constructor takes a `Segment* parent`
  (`playtechannotation.h:36`, `stafftextbase.h:46`), so the item is a segment *annotation* at a tick. Its
  `track()` gives staff and voice; the item flag is `ON_STAFF` (`playtechannotation.cpp:40`).
- **The technique is a field, not the text.** `m_techniqueType` (`playtechannotation.h:55`) is typed
  separately from the displayed text, and `m_playPlayTechAnnotation` (`:56`) is a per-item "play" toggle
  (`Pid::PLAY_TECH_TYPE`, `Pid::PLAY`, `playtechannotation.cpp:73-103`). The default type is `Natural`
  (`:110-111`).
- **The enum** `PlayingTechniqueType` (`src/engraving/types/types.h:994-1021`) has these values:
  `Undefined, Natural, Pizzicato, Open, Mute, Tremolo, Detache, Martele, ColLegno, SulPonticello,
  SulTasto, Vibrato, Legato, Distortion, Overdrive, Harmonics, JazzTone`, plus eight handbells values
  (`HandbellsSwing … HandbellsR`, which include `HandbellsLV` "Let vibrate" and `HandbellsDamp`). The
  XML and user names are in `src/engraving/types/typesconv.cpp:2165-2194`, for example `natural` is
  shown as "Normal" and `col_legno` as "Col legno".
- **Style.** A technique annotation reuses the STAFF text style (`propertyDefault(TEXT_STYLE)` →
  `TextStyleType::STAFF`, `playtechannotation.cpp:108-109`) and the staff-text placement and
  min-distance (`:34-37`). Handbells symbols are the exception and use ARTICULATION.
- **Legacy (MuseScore 3).** `StaffTextBase` still carries `m_channelNames[4]`, one MIDI channel name per
  voice (`stafftextbase.h:51-52, 80`). That was the MS3 "Staff Text Properties → Change Channel" page
  (the comment at `src/engraving/rw/compat/compatutils.cpp:202`). On load,
  `replaceStaffTextWithPlayTechniqueAnnotation` (`compatutils.cpp:198-275`) turns any staff text whose
  plain text, or voice-0 channel name, is one of `natural normal open mute distortion overdriven
  harmonics jazz arco pizzicato tremolo` into a `PlayTechAnnotation`, keeping its text and track.
- **Sound flags.** A `StaffText` can carry a `SoundFlag` (`tlayout.cpp:5301-5303`), which is MuseScore
  4's per-segment sound preset and "playing technique" string (§4.1).

### 1.2 LilyPond

- `c'^"pizz."` creates a `TextScriptEvent` (`scm/ly-syntax-constructors.scm:105-112`). That is a
  **post-event of the note**, not an object of its own.
- `Text_engraver` makes the `TextScript` grob (`lily/text-engraver.cc:64`) and sets its x-parent to the
  **NoteColumn**, or to the rest if there are no heads (`:84-98`). The engraver is `\consists` in the
  **Voice** context (`ly/engraver-init.ly:358-359, 408`), so the text belongs to a voice.
- `TextScript` is documented as *"A markup attached to a grob like a note head"*
  (`scm/define-grobs.scm:3838-3839`).
- The docs send pizz./arco here: *"Textual indications such as "pizz." and "arco" are added as simple
  text -- see Text scripts"* (`Documentation/en/notation/unfretted-strings.itely:43-44`). The example is
  `a'8^"pizz." g f e …` (`Documentation/en/notation/text.itely:195`).

### 1.3 Verovio / MEI

- `class Dir : public ControlElement, TextListInterface, TextDirInterface, TimeSpanningInterface,
  AttExtender, AttLang, AttLineRendBase, AttVerticalGroup` (`include/vrv/dir.h:26-33`, registered
  `src/dir.cpp:44-49`).
- It is a **control event**, anchored by `@startid` or `@tstamp` (`TimePointInterface::GetStart`,
  `src/view_control.cpp:1757-1759`: *"Cannot draw a dir that has no start position"*) and by `@staff`
  (`GetTstampStaves`, `:1777`). It may also have an end (`@tstamp2`/`@endid`), because it is
  time-spanning.
- MEI has one element for expression and technique alike (`score-text-roles-research.md` §1.3).
- MuseScore's MEI exporter tags a technique annotation `<dir type="mscore-playtech-annotation">`
  (`MuseScore/src/importexport/mei/internal/meiconverter.cpp:1216-1217`, `DIR_TYPE` = `"mscore-"` at
  `meiconverter.h:70`), and the importer reads it back (`meiconverter.cpp:78-79`).

### 1.4 MusicXML 4.0

- `<direction>` = `direction-type+`, `offset?`, `editorial-voice-direction`, `staff?`, `sound?`,
  `listening?`, with attributes `placement`, `directive` and `system` (`xsd:3462-3484`). Its anchoring
  rule: *"A direction is a musical indication that is not necessarily attached to a specific note … For
  applications where a specific direction is indeed attached to a specific note, the direction element
  can be associated with the first note element that follows it in score order that is not in a
  different voice."* (`xsd:3464`).
- `<words>`: *"specifies a standard text direction. The enclosure is none if not specified. The language
  is Italian ("it") if not specified. Left justification is used if not specified."* (`xsd:3495-3498`).
  It is the same element for tempo, expression and technique (`score-text-roles-research.md` §1.4).
- **The sound is a sibling element, not part of the words:**
  - `<sound pizzicato="yes|no">`: *"Pizzicato in a sound element effects all following notes. Yes
    indicates pizzicato, no indicates arco."* (`xsd:4123-4174`).
  - `<sound><play>` (`xsd:4158`) is `ipa | mute | semi-pitched | other-play` (`xsd:2747-2763`). Its rule
    is *"When used as part of a sound element, it applies to all notes going forward in score order …
    When used as part of a note element, it applies to the current note only."* (`xsd:2749`).
  - `mute` values are `on off straight cup harmon-no-stem harmon-stem bucket plunger hat solotone
    practice stop-mute stop-hand echo palm` (`xsd:253-275`).
  - `<other-play type="…">` is free (`xsd:2736-2745`).
  - A `<note>` can also carry `<play>` and `pizzicato` itself (`xsd:5221, 5234`).
- **Symbols, not words.** `<string-mute type="on|off">` (*"string mute on and mute off symbols"*,
  `xsd:4205-4212`), `<staff-divide>` (the SMuFL divide arrows, `xsd:4183-4189`) and `<damp>` (harp,
  `xsd:3514-3517`) are direction-types for the **symbol** forms of con/senza sord., div./unis. and
  damping.
- **Note-attached alternatives.** `<technical>` (`xsd:5526`) holds the note-attached techniques
  (`up-bow, down-bow, harmonic, open-string, thumb-position, stopped, snap-pizzicato, … open,
  half-muted, harmon-mute, golpe, other-technical`), which are not text directions.
- **Soft pedal.** `<sound soft-pedal>` (yes / no / 0–100) is the una corda / tre corde playback
  attribute (`xsd:4123` documentation, `:4178`).

### 1.5 Sibelius

- *"Technique … writing playing techniques such as "mute," "pizz.", etc. Shortcut: Ctrl+T"*
  (PDF 477 (472), table "Important text styles", in the **Staff text** group).
- Sibelius has *"three types of text"*:
  - **Staff text**, *"text that applies to a single staff, typically directions for a single
    instrument"*.
  - **System text**, which *"applies to all staves"*.
  - Blank page text.

  (PDF 476 (471).)
- **Anchor: a note.** *"Entered text is added to the first note on each staff in the selection"*
  (PDF 474 (469)). For playback, words in staff text *"take effect on the note to which they are
  attached"* (PDF 629 (624)).
- **Voice.** *"staff-attached text and lines can either be in a single voice, a combination of voices, or
  all voices: this doesn't affect the visual appearance of the score, but can be useful for playback"*.
  Alt+5 means all voices. *"You cannot automatically create text or lines in a combination of voices:
  they are always created in a single voice initially"* (PDF 302 (297)).
- **Div./unis. and players.** *"Indicate where the staves divide or join, or where the players change,
  using the Technique text style to write (e.g.) "1.2" or "a 2" or "div." or "unis.""* (PDF 194 (189)).
  Explode reads Technique words such as `1., 2., a1., a2.` (PDF 311 (306)).

### 1.6 Dorico (from `symbol-anchoring-industry-research.md` §2)

A playing technique has a Type (Glyph or Text), a Default placement (Above or Below), Popover text, a
Playback playing technique and a **Duration** (*"Has no duration, and can only appear at one rhythmic
position"*). It attaches to a rhythmic position in a staff.

## 2. Placement

### 2.1 MuseScore 4: the numbers (`src/engraving/style/styledef.cpp`)

| style | value | line |
|---|---|---|
| `staffTextFontFace` / `Size` / `Style` | Edwin / 10 pt / **Normal** | 1371-1375 |
| `staffTextAlign` | LEFT, BASELINE | 1377 |
| `staffTextOffsetType` | SPATIUM | 1378 |
| `staffTextPlacement` | **ABOVE** | 1379 |
| `staffTextPosAbove` / `PosBelow` | (0, **−1.0** sp) / (0, **2.5** sp) | 1380-1381 |
| `staffTextMinDistance` | **0.5 sp** | 1382 |
| `staffTextPosition` (the H anchor) | LEFT | 1389 |
| `skylineMinHorizontalClearance` | 0.25 sp | 795 |
| for comparison, `systemText…` | Normal, ABOVE, PosAbove −2.0 sp, PosBelow 3.5 sp, min 0.5 sp | 1351-1369 |
| for comparison, `expression…` | **Italic**, **BELOW**, PosAbove −1.5, PosBelow 2.5, min 0.5 sp | 1189-1207 |

The style table ties these to the item: `staffTextStyle` maps `Sid::staffTextPosition → Pid::POSITION`,
and `{ staffTextPosAbove, staffTextPosBelow }` is its offset pair (`src/engraving/style/textstyle.cpp:778-798`).

- **Horizontal.** `StaffTextBase::positionRelativeToNoteheadRest()` returns **true**
  (`stafftextbase.h:74`). The horizontal layout then sets the reference width to one black notehead,
  `layoutWidth = symWidth(noteheadBlack) * mag`, and applies `position` LEFT, HCENTER or RIGHT within it
  (`src/engraving/rendering/score/textlayout.cpp:212-226`). With the default `LEFT`, the text's left
  edge sits at the segment x, which is the notehead's left edge. HCENTER would centre it on a
  notehead-wide box.
- **Vertical.** `Autoplace::autoplaceSegmentElement` (`src/engraving/rendering/score/autoplace.cpp:39-114`)
  takes the staff's north or south skyline and filters out items that should ignore each other. It
  measures the distance with `skylineMinHorizontalClearance`, and if `d > −minDistance` moves the text
  out by `d + minDistance` (`:100-107`). `layoutStaffText` and `layoutPlayTechAnnotation` both call
  it (`src/engraving/rendering/score/tlayout.cpp:5286-5304`, `:4531-…`).
- **Per voice: no.** Voice-driven placement (`setPlacementBasedOnVoiceAssignment`,
  `src/engraving/dom/engravingitem.cpp:1445-1475`) only reaches items whose
  `hasVoiceAssignmentProperties()` is true: `Dynamic` (`dynamic.h:113`), `Expression`
  (`expression.h:60`), `Hairpin` (`hairpin.h:166`), and `Text` only inside a text-line segment
  (`text.cpp:113-120`). Staff text and play-technique annotations keep the styled ABOVE whatever their
  voice.
- **Order against other marks.** Items are laid out in a fixed order within a system, and each one
  avoids the skyline the earlier ones left (`src/engraving/rendering/score/systemlayout.cpp`):

  | step | line |
  |---|---|
  | articulations | 1285 |
  | **slurs** | 1294 |
  | trills | |
  | sticking, fermatas, figured bass | |
  | **dynamics + expression + hairpins** | 1330 |
  | all other spanners, incl. **TextLine** | 1332 |
  | measure numbers | |
  | **ottavas** | 1348 |
  | pedal | |
  | lyrics | 1351 |
  | harmonies | |
  | **staff text** | 1362 |
  | instrument changes | |
  | **play-tech annotations / capo / string tunings / triplet feel** | 1370 |
  | system text | 1378 |
  | voltas | |
  | rehearsal marks | 1384 |
  | **tempo** | 1389 |

  The collection step files `STAFF_TEXT` and `PLAYTECH_ANNOTATION` in separate buckets
  (`systemlayout.cpp:1556-1571`). ⇒ Technique text is laid out *after* dynamics, ottava and its own
  continuation lines, and *before* system text, rehearsal marks and tempo. ⚠️ That "laid out later" means
  "stacked further out" is an inference from the skyline mechanism, not a stated rule.

### 2.2 LilyPond: `TextScript` (`scm/define-grobs.scm:3806-3839`)

| property | value |
|---|---|
| `direction` | **DOWN** (neutral `-"…"`; `^` / `_` override, `lily/text-engraver.cc:73-75`) |
| `outside-staff-priority` | **450** |
| `padding` | 0.3 |
| `staff-padding` | 0.5 |
| `outside-staff-horizontal-padding` | 0.2 |
| `avoid-slur` | `around`, `slur-padding 0.5` |
| `script-priority` | 200 (+ i for the i-th text on the same note, `text-engraver.cc:66-70`) |
| `self-alignment-X`, `parent-alignment-X` | **#f**, #f |
| `X-align-on-main-noteheads` | #t |
| `extra-spacing-width` | `(+inf.0 . -inf.0)`: the text takes **no horizontal space** unless `\textLengthOn` (`ly/property-init.ly:920-926`; docs `text.itely:208-215`) |

- **x.** `X-offset` is `aligned-on-x-parent`. With both alignments `#f`, nothing is added
  (`lily/self-alignment-interface.cc:150-175`), so the text's own origin, its left edge, sits on the
  NoteColumn's origin. `X-align-on-main-noteheads` only matters once a parent alignment is set
  (`:143-145`).
- **Per voice: yes.** `TextScript` is in `direction-polyphonic-grobs` (`scm/music-functions.scm:655-672`),
  so `\voiceOne` points it up and `\voiceTwo` points it down.
- **Priorities near it** (`define-grobs.scm`):

  | grob | priority | line |
  |---|---|---|
  | TrillSpanner | 50 | 4086 |
  | DynamicLineSpanner | 250 | 1408 |
  | TextSpanner | 350 | 3855 |
  | OttavaBracket | 400 | 2719 |
  | **TextScript** | **450** | 3813 |
  | CombineTextScript | 475 | 1085 |
  | InstrumentSwitch | 500 | 1875 |
  | VoltaBracketSpanner | 600 | 4334 |
  | MetronomeMark | 1300 | 2347 |
  | RehearsalMark | 1500 | 2892 |

  A higher number stands further from the staff. Slurs are not outside-staff objects: `avoid-slur
  around` handles them.

### 2.3 Verovio: `<dir>`

- **Side.** *"dir below by default"*: `m_place = … : STAFFREL_below` (`src/floatingobject.cpp:248-253`).
- **x.** `x = start->GetDrawingX() + start->GetDrawingRadius(m_doc)`, which is the start element's x
  plus half its notehead (`src/view_control.cpp:1784`). The text is *"left aligned by default (with both
  @tstamp and @startid)"* (`:1773-1775`), unless a `<rend @halign>` child says otherwise.
- **Face.** Text font, `FONTSTYLE_italic` (`:1766-1769`), at the **lyric** font size
  (`GetDrawingLyricFont`, `:1794`).
- **Distance.** `@dir.dist` on `<scoreDef>` or `<staffDef>` (`src/doc.cpp:2242-2252`). Otherwise the
  default top and bottom margin is 0.5 MEI units (`m_defaultTopMargin`, `m_defaultBottomMargin`,
  `src/options.cpp:1661, 1673`). An MEI unit is half a staff space, so this is 0.25 sp.
- **Order.** The collision pass runs class by class (`src/adjustfloatingpositionerfunctor.cpp:172-281`):

  | class | line |
  |---|---|
  | LV, TIE, **SLUR** | 172-178 |
  | … FING | 199 |
  | **DYNAM** | 202 |
  | **HAIRPIN** | 205 |
  | BRACKETSPAN | 214 |
  | **OCTAVE** | 217 |
  | BREATH, FERMATA | 220-223 |
  | **DIR** | 226 |
  | CPMARK, REPEATMARK | 235-238 |
  | **TEMPO** | 241 |
  | PEDAL | 244 |
  | HARM | 253 |
  | ENDING | 262 |
  | REH | 271 |

  Directions are then aligned per side as a group (`:229-233`). A `<dir place="within">` skips
  collision handling (`:131-134`).
- **Per voice: no.** No voice-dependent default was found in `floatingobject.cpp:248-253`.

### 2.4 MusicXML

- `placement="above|below"` is optional (`xsd:2093-2097`). The schema sets no default side.
- `directive="yes"` aligns the left side with the time signature, or with the first notational element
  (`xsd:1981-1985`). That is the "at the head of the bar" alternative to note alignment.
- `default-x`, `relative-x`, `halign` and `justify` come from the print-style groups (`xsd:2014-2032`).

### 2.5 Sibelius

- **Side.** *"Technique text goes above the staff. For music in two voices, both Expression and
  Technique text goes above the staff for Voice 1 and below for Voice 2. If Expression or Technique text
  applies to both hands of a keyboard instrument, it should go between the staves."* (margin note,
  PDF 478 (473)).
- On entry: *"A cursor appears under (for Expression text) or over (for Technique text) the first
  note"* (PDF 474 (469)).
- **The defaults are numbers in the Default Positions dialog** (PDF 746-747 (741-742)):
  - *"Horizontal position relative to note sets the default horizontal position … enter negative numbers
    if you want to position objects to the left of the note to which they are attached (for, say,
    dynamics)"*.
  - *"Vertical position relative to staff"*, measured from *"Above top of staff, Below bottom of staff,
    Above middle of staff and Below middle of staff"*.
  - *"Different default position on vocal staves"*.
  - Creating Text: *"Above/Below top/middle/bottom of staff specifies the position of the baseline …
    relative to the specified staff line"*.

  ⇒ The x is a signed number of spaces from the note. The Technique row's values are **UNKNOWN**: the
  dialog is a screenshot.
- **Magnetic Layout.** *"notes are always positioned on or closest to the staff, along with … slurs …
  Other kinds of objects then radiate outwards from the staff, with important instructions like lyrics,
  dynamics and playing techniques next closest to the staff … Above these objects come things like chord
  symbols … Above chord symbols come system markings like tempo markings, 1st and 2nd ending lines …
  and rehearsal marks"* (PDF 704 (699)).

  The options dialog has a **Pri.** column per object type (*"the lower the number, the higher the
  precedence, and the closer to the staff"*), *"Minimum distance around object (spaces)"*, allowed move
  directions, and grouping (PDF 708 (703)). The Technique row's values are **UNKNOWN**.

## 3. Duration and continuation

All sources treat the word itself as a **point**. A dashed continuation is a separate line object,
except in MEI.

- **MuseScore.**
  - The Text palette offers "Staff text line", a `TextLine` with `setBeginText(u"Staff")` and a 90° end
    hook (`src/palette/internal/palettecreator.cpp:1528-1531`). The Lines palette offers the same, plus
    a plain "Text line" (`palettecreator.cpp:1283-1298`).
  - `textLine` defaults: placement ABOVE, PosAbove −1 sp, line width 0.15 sp, line style **SOLID**,
    dash 4/4, hook 1.5 sp, text style Normal, min distance 0.7 sp (`styledef.cpp:816-830, 1529-1536,
    2049`). The user sets it to dashed.
  - Guitar-specific techniques with a line have **their own** spanners:
    - `LetRing`: text "let ring", **DASHED** 5/5, 0.11 sp, BELOW, end hook `HOOK_90T`
      (`styledef.cpp:1957-1981`).
    - `PalmMute` (`styledef.cpp:2009-…`).
  - These two spanners play back (`LET_RING` → `Pedal`, `PALM_MUTE` → `PalmMute`,
    `src/engraving/playback/metaparsers/internal/spannersmetaparser.cpp:40-83`). A `TextLine` is **not**
    among the playable spanner types (same list, `:40-50`). The line is visual only; the technique's
    duration is the annotation-to-annotation state (§4.1).
- **LilyPond.** `\startTextSpan` / `\stopTextSpan` with
  `\override TextSpanner.bound-details.left.text = "…"` (`text.itely:270-300`). `TextSpanner` defaults:
  `style dashed-line`, `dash-period 3.0`, `dash-fraction 0.2`, **italic**, `direction UP`,
  `staff-padding 0.8`, `outside-staff-priority 350`, bound padding 0.25 (`define-grobs.scm:3841-3870`).
  Upright text needs `\markup \upright` (`text.itely:288-299`).
- **Verovio / MEI.** The `<dir>` itself may span: `@tstamp2`/`@endid` plus `@extender="true"` draws
  dashes from the text's right edge to the end (`DrawControlElementConnector`,
  `src/view_control.cpp:1240-1300`). The dash geometry: `dashSpace` = staff size × 5/3, half-dash
  2/3 unit, `m_extenderLineMinSpace` 1.5 units, line thickness `m_lyricLineThickness` 0.25 units
  (`src/options.cpp:1299, 1396`). An extender widens the horizontal-overlap margin to 8 units
  (`src/floatingobject.cpp:453`).

  The MusicXML importer folds `<words>` + `<dashes type="start">…<dashes type="stop">` into one
  `<dir extender="true">` (`src/iomusxml.cpp:2301-2362, 2386-2420`).
- **MusicXML.** `<dashes type="start|stop|continue" number>` is its own direction-type, *"used for
  instance with cresc. and dim. marks"* (`xsd:3399-3405`). The words and the dashes are combined in one
  `<direction>` (*"words followed by the start of a dashed line"*, `xsd:3464`).
- **Sibelius.**
  - *"Dashed lines are for showing the extent of a marking such as cresc. Use these lines instead of
    typing a row of hyphens"* (PDF 379 (374)).
  - A line can have *"An optional start—either a symbol … or item of text"*, *"Some optional text
    running along the line"* and *"An optional continuation symbol—this is what appears at the start of
    the system when a line continues"* (PDF 394-395 (389-390)).
  - The playback dictionary's Staff Lines page offers *"Until end of line … or Until end of last note
    under line"* (PDF 629 (624)).
- **Dorico.** The only documented duration option is the one quoted in §1.6. Whether a text playing
  technique can carry a continuation line is **UNKNOWN** here.

## 4. Playback

### 4.1 MuseScore 4: a per-part state

- **What is written.** `PlaybackContext::updatePlayTechMap`
  (`src/engraving/playback/playbackcontext.cpp:374-397`) runs only if the annotation's Play flag is on
  and its type is not `Undefined`. It writes `m_playTechniquesByTrack[idx][tick] = type` for **every
  track in the part's range** (`:388-393`).
- **What is read.** `playingTechnique(track, tick)` looks up the last entry at or before the tick and
  falls back to `Natural` (`:110-126`). ⇒ The state holds until the next annotation. Nothing has to
  "end" it.
- **Cancelling.**
  - `Natural` (which "arco", "normal" and "natural" all map to) and `Open` also write an
    `ORDINARY_PLAYING_TECHNIQUE_CODE` text-articulation, which cancels any sound-flag technique
    (`:384-396`).
  - A sound flag whose technique is "ordinary" writes `Natural` into the map (`:454-458`).
- **Enum → sound.** `articulationFromPlayTechType` (`src/engraving/playback/utils/expressionutils.h:130-154`):

  | `PlayingTechniqueType` | `mpe::ArticulationType` |
  |---|---|
  | Natural | Standard |
  | Pizzicato | Pizzicato |
  | Open | Open |
  | Mute | Mute |
  | Tremolo | **Tremolo64th** |
  | Detache | Detache |
  | Martele | Martele |
  | ColLegno | ColLegno |
  | SulPonticello | SulPont |
  | SulTasto | SulTasto |
  | Distortion | Distortion |
  | Overdrive | Overdrive |
  | Harmonics | Harmonic |
  | JazzTone | JazzTone |
  | Vibrato | Vibrato |
  | Legato | Legato |
  | HandbellsLV | **Pedal** |
  | HandbellsR | Ring |

  Each note gets the articulation from the profile's pattern, if the profile has one
  (`src/engraving/playback/metaparsers/notearticulationsparser.cpp:134-169`). `Standard` adds nothing.
  `HandbellsLV` lasts until the next `HandbellsDamp`, or forever (`:157-161`).
- **Under MIDI / GM.** The instruments file still declares per-instrument channels. The violin has
  `arco` = program 40, `pizzicato` = 45 "Pizzicato Strings" and `tremolo` = 44 "Tremolo Strings"
  (`share/instruments/instruments.xml:16092-16103`).

  How the synthesizer side maps `mpe::ArticulationType` to these channels or to sample sets is
  **UNKNOWN**, because `muse::mpe` and the synth are in the framework, which is not in this clone.

### 4.2 Sibelius: the playback dictionary and sound IDs

- *"Sibelius reads and interprets not only text (such as mf, pizz. and legato) when playing back"*. The
  **Staff Text** page of Play ▸ Interpretation ▸ Dictionary is *"for playing instructions that apply only
  to a single staff"* (PDF 620 (615)).
- **Matching.** *"Case sensitive … should normally be switched off"*; *"Whole word … most musical terms
  can be abbreviated, so it is common to switch this option off. For example, Sibelius will change to a
  pizzicato string sound when confronted with any word beginning with the letters "pizz," so that
  "pizz," "pizz." … and "pizzicato" will all produce the same effect. ("pizza" will also work …) Don't
  put a period … at the end of your word in this dialog if it's an abbreviation"*. Regular expressions
  are optional (PDF 621 (616)).
- **Effects.** A word can carry Control change, Dynamic, Dynamic change, Dynamic envelope, Program
  change, **Sound ID change** (*"add or remove techniques from the present sound"*) or Rhythmic Feel.
  *"A staff-attached rhythmic feel entered in staff text (such as Technique text) will take precedence
  over a system-wide rhythmic feel"* (PDF 621-622 (616-617)).
- **Add, remove, reset.** *"the word "pizz" may be defined to produce a sound ID change of +pizzicato,
  while "arco" may be -pizzicato. You can also define … -mute +sul ponticello … To remove all current
  elements, type [reset]"* (PDF 629 (624)).
- **How long it lasts.** *"you can specify whether the sound ID change should take effect Until the next
  sound ID change, Until the start of the next note, or Until the end of the next note. Normally a sound
  ID change takes effect until another instruction to the contrary (e.g. the instruction "mute" …)"*
  (PDF 629 (624)).
- **Where it starts.** *"Words entered in staff text (e.g. dynamics and words such as pizz.) take effect
  on the note to which they are attached"*, while system text takes effect *"at the start of the bar"*
  (PDF 629 (624)).
- **Mutual exclusion.** A solo violin starts as `strings.violin`, and markings *"such as articulations,
  slurs, text instructions for specific playing techniques like pizz. … modify the sound ID by adding or
  subtracting elements"* (PDF 685 (680)).

  Elements are ordered by group: Macro quality (pizzicato, col legno, …), Ensemble, Duration,
  Attack/dynamics, **Micro quality (sul tasto, sul pont, mute, mute.harmon, open, …)**, Ornament
  (tremolo, trill, …), Players, Repetition speed, Length modifier, Variant. *"the techniques in each
  group … are treated as mutually exclusive … if a staff is currently using strings.violin.pizzicato
  and a text instruction "col legno" is reached, Sibelius knows to replace the pizzicato element"*
  (PDF 686 (681)).
- **Per staff, not per player.** *"you may need to put a hidden dynamic and/or playing technique (e.g.
  pizz., mute) at the start of the next system … because playback effects are tracked along each
  staff"* (PDF 613 (608)).
- **Repeat bars.** *"any instructions that would result in a change of sound (e.g. "pizz." or "mute")
  will only take effect on the first note following the repeat bars"* (PDF 457 (452)).
- **Una corda.** Sibelius documents it only as a MIDI message (*"Control change 67 simulates … the una
  corda (left) pedal"*, `~C67,127` / `~C67,0`, PDF 681 (676)). Whether the default dictionary maps the
  words "una corda" or "tre corde" is **UNKNOWN**.
- **Checking.** A proof-reading plug-in, *"Check pizzicatos writes warnings in the score where an "arco"
  or "pizz." seems to be surplus or missing"* (PDF 792 (787)).

### 4.3 MusicXML ⇄ MuseScore

- **Export** (`src/importexport/musicxml/internal/export/exportmusicxml.cpp:5053-5088`):
  - Pizzicato → `<sound pizzicato="yes"/>`, and leaving Pizzicato → `pizzicato="no"`.
  - Mute → `<play><mute>on`, and Open → `<mute>off`.
  - Any other type → `<play><other-play type="sul_ponticello">…`.
  - Natural writes no `<sound>` unless it leaves pizzicato.
- **Import of explicit sound** (`importmusicxmlpass2.cpp:4125-4166`): `pizzicato yes|no` →
  pizzicato/natural, `mute off` → open, any other mute → mute, `other-play@type` → read as the XML
  name.
- **Import by inference** (`getPlayingTechnique`, `importmusicxmlpass2.cpp:5009-5057`). This runs only
  when "infer text type" is on. It strips punctuation, lower-cases the words, and tries substrings
  *"longest-first so specific phrases match before their substrings (e.g. "without mute" before "mute",
  "con sord" before "ord")"*:

  > `palm mute`/`palmmute` → none · `without mute` → Open · `distortion` · `senza sord` → **Open** ·
  > `harmonics` · `overdrive` · `sul pont` · `sul tast` · `con sord` → **Mute** · `detache` · `martele` ·
  > `natural` · `no mute` → Open · `unmuted` → Open · `vibrato` · `legato` · `normal` → Natural ·
  > `legno` → ColLegno · `open` → Open · `arco` → **Natural** · `jazz` · `mute` → Mute · `pizz` →
  > Pizzicato · `sord` → Mute · `trem` → Tremolo · `ord` → **Natural**

  This table is the one place in the sources that spells out the cancelling words: **senza sord. → open,
  arco / ord. / normal / natural → natural**.
- **Verovio.** `src/midifunctor.cpp` has no handler for `DIR` (its only "Dir" is the pedal's direction,
  `:906-929`), so a `<dir>` has no playback effect.
- **LilyPond.** Text has no playback. A GM switch is a separate command,
  `\set Staff.midiInstrument = "pizzicato strings"` (`scm/midi.scm:78`). `ly/articulate.ly` has no
  pizz./arco handling (grep for "pizz" finds nothing).

## 5. UI

### 5.1 Sibelius

- **Shortcut.** Ctrl+T on Windows; on Mac the manual's glyph is lost in extraction (PDF 830 (825),
  "Creating text"). *"Text style shortcuts are Ctrl … plus the initial letter (e.g. … Ctrl+T … for
  Technique, Ctrl+Alt+T … for Tempo)"* (PDF 160 (155)).
- **Creating.** *"first select a note near where you want the text to appear, then type … Ctrl+T"*. *"If
  you have a note or other object selected, Sibelius will automatically create the text at that point;
  if you have nothing selected, the mouse pointer will change color … and you can click in the score"*
  (PDF 468 (463)).
- **Several staves at once.** Select across staves and press Ctrl+Start+T (Windows). *"Sibelius adds the
  entered text on the first note in the selection on each staff"* (PDF 474 (469)).
- **Editing.** Double-click, Return or F2 starts editing, Esc stops it, and several selected text items
  of one style can be edited together (PDF 468, 474).
- **The word menu.** *"Each text style has its own appropriate word menu … To obtain the word menu,
  simply right-click (Windows) or Control-click (Mac) while creating or editing text"*. Shift+F10 also
  opens it (PDF 830 (825)). The menus are editable in Preferences ▸ Word Menus: add or reorder words,
  give a word a shortcut, "Use music text font", change the menu font size. A style is linked to a menu
  in Edit Text Style ▸ General ▸ *Word menu* (PDF 472-473 (467-468)).

  *"You can also write musical symbols such as accidentals in Technique text using the word menu, which
  is useful for things like harp music"* (PDF 478 (473)). Harp pedal diagrams in Technique text have
  Ctrl+Alt+7/8/9/+ on the keypad (PDF 830 (825)).
- **Text style properties.**
  - *"This is for writing technical instructions that are not normally written in italics, e.g. mute,
    pizz., a2, solo, tremolo"* (PDF 478 (473)).
  - House-style advice: *"Technique: use a non-italic non-bold font"*. Composer, lyricist and
    dedication should use *"the same font and a similar size to Technique"* (PDF 503 (498)).
  - Technique sits in the **Techniques** category, next to Drum set legend, Expression, Fingering,
    Guitar fingering and Percussion stickings (PDF 481 (476)).
  - Positions: Default Positions (§2.5) and Magnetic Layout options (§2.5).
  - The face, size and position numbers are **UNKNOWN** (screenshots).
- **Selection.** The filter *"Technique Text: selects all text in the Technique style"* (PDF 221 (216)).

### 5.2 MuseScore 4

- **Text palette** (`newTextPalette`, `palettecreator.cpp:1516-1617`): Staff text, Staff text line,
  System text, System text line, Expression text (BELOW), Instrument change, Rehearsal mark. Then the
  **play-technique annotations** (`:1564-1578`), each created with its text and its type (`:1580-1589`).
  - "tremolo" is the only one built with `TextStyleType::EXPRESSION` (`expressionType = true`, `:1568`,
    applied `:1582-1584`), so it is italic.
  - "arco" is user-named "Arco" but typed `Natural` (`:1567`).
- **Typing.** A staff text is entered as free text. Typing a technique word into plain Staff text does
  *not* create a `PlayTechAnnotation`: only the palette, the MusicXML/MEI import and the MS3 compat step
  create one (§1.1, §4.3).
- **Guitar palette** repeats `distort, overdrive, harmonics, jazz tone, normal` (`palettecreator.cpp:1848-1867`).
- **Handbells palette** has `R`, `LV` and SMuFL damp/swing/echo symbols as play-tech annotations
  (`palettecreator.cpp:2027-2080`).

## 6. The default word lists

### 6.1 MuseScore: the play-technique items it ships

| list | words, in palette order | source |
|---|---|---|
| Text palette, default | `legato`, `pizz.`, `arco`, `tremolo` (italic), `mute`, `open`, `distort`, `overdrive`, `harmonics`, `jazz tone`, `normal` | `palettecreator.cpp:1564-1578` |
| Text palette, full ("more") only | `détaché`, `martelé`, `col legno`, `sul pont.`, `sul tasto`, `vibrato` | `:1600-1607` (inside `if (!defaultPalette)`, `:1591`) |
| Guitar palette | `distort`, `overdrive`, `harmonics`, `jazz tone`, `normal` | `:1853-1859` |
| Handbells palette | `R`, `LV`, damp, swing up/down, echo 1 (default) · swing, echo 2 (full) | `:2027-2075` |

Not in any MuseScore play-technique list: con sord. / senza sord. (only via MusicXML inference, as
Mute / Open), div., unis., solo, tutti, una corda, tre corde, sul G and similar, ord., nat., flautando,
l.v. (outside handbells). Those are plain Staff text with no playback.

### 6.2 Sibelius

- The **Technique word menu's contents** are **UNKNOWN** from the 2018.6 and 2022.3 manuals. Neither
  lists the menu, only how to open and edit it (§5.1).
- Words the manual itself names as Technique or dictionary examples:
  - "mute", "pizz." (PDF 477)
  - "mute", "pizz.", "a2", "solo", "tremolo" (PDF 478)
  - "1.2", "a 2", "div.", "unis." (PDF 194)
  - "1., 2., 3., 4., a1., a2., a3., a4." (PDF 311)
  - "con sord.", "pizz.", "legato" (PDF 608)
  - "pizz", "arco", "mute", "sul ponticello" (PDF 629)
  - "col legno" (PDF 686)
- Sibelius 2022.3's *Import Sibelius files* auto-assign table (a neighbouring feature, not the word
  menu) matches the techniques **Con sord** from "Mute, sord, con sord, con sordino, or sordino",
  **pizzicato** from "Pizz or pizzicatto", and **Col legno** from "col legno or legno"
  (`sibelius-2022.3-reference.pdf` PDF 44 (39)).

### 6.3 LilyPond and Verovio

Neither ships a technique word list. `^"…"` and `<dir>` take any text. LilyPond's only predefined
string-technique *signs* are articulations such as `\snappizzicato` (`ly/script-init.ly:60`), not text.
