# Forced line breaks: how MuseScore, LilyPond and Verovio store, draw and obey them

> **Findings only.** ⛔ Nothing here is a decision. When the line break gets a plan, the choices are made
> there and this file is one of its lists of options.
>
> Written 2026-12-30 from the clones on disk. No web, nothing was run or rendered: every behaviour below
> is READ from source, never observed.
> - **MuseScore** `~/dev/engine-sources/MuseScore` @ `929d1e9` (2026-08-18). `E/` = `src/engraving/`,
>   `N/` = `src/notation/internal/`. ⚠️ Its `muse` submodule (`muse_framework`) is **not checked out**.
> - **LilyPond** `~/dev/engine-sources/lilypond` @ `beedbfa` (2026-08-18). `spacing.itely` =
>   `Documentation/en/notation/spacing.itely`.
> - **Verovio** `~/dev/engine-sources/verovio` @ `efff0bc` (2026-08-18).
>
> **sp** = staff space. **INFERRED** = deduced from the code, not stated by it. **UNKNOWN** = not
> established here; it does not mean the engine lacks it. Algorithms are described in our own words, with
> only the short quotes that settle a point. A default is one house style's number, not a law.
>
> Sibling: `line-break-books-research.md` (treatises).

## 0. Synthesis

### 0.1 Side by side

| | MuseScore | LilyPond | Verovio (MEI) |
|---|---|---|---|
| **what it is** | an element owned by a measure | an event at a moment in the music | an element between two measures |
| **before or after the bar** | AFTER: on the bar that ends the line | neither: the point between columns, even mid-bar | between: the next measure opens the line |
| **scope** | one score; each part has its own | the whole score | the whole score |
| **line too long before the break** | breaks automatically earlier too | same, chosen by the optimiser | depends on the mode; `encoded` and `line` squeeze instead |
| **ended line** | stretched to full width, however short | stretched, unless `ragged-right` | stretched |
| **the opposite, "do not break here"** | yes, "no break"; also system locks | yes, `\noBreak` | not found |
| **icon** | a glyph of the program's UI icon font | none (text input) | none |

### 0.2 What bears most on a design

1. **MuseScore stores the break on the bar that ENDS the line.** Its MusicXML import has to move
   `new-system="yes"` one bar back, because MusicXML states it on the bar that OPENS the line (§1.8).
2. **The break is independent per part.** Only section breaks are shared (§1.1).
3. **A break adds a constraint and turns nothing off.** Overflow is tested first, so a forced break can leave
   a very short line after an automatic one (§1.5).
4. **A range toggles two breaks**: after its last bar and before its first, to put the selection on one line.
5. **`Ctrl+Enter` is a PAGE break in MuseScore.** The system break is plain `Enter` (§1.2).
6. **The icon takes no room**: placed after spacing, left out of the skyline, never printed (§1.3).
7. **Deleting the bar loses the break.** Splitting, joining and re-barring keep it, by its time position (§1.6).
8. **The MuseScore icon is not in this clone.** Its shape and its own licence are UNKNOWN (§4).

### 0.3 UNKNOWN

- The icon's outline, ink size, font family name and font licence (`muse` is not checked out).
- How anything looks on screen, and whether a hidden icon really still takes a click (the code suggests yes).
- Marked INFERRED below and never observed: breaks inside a multimeasure rest, consecutive breaks, a part
  losing its breaks when re-barred, and range copy leaving breaks behind.

## 1. MuseScore

### 1.1 Data

- `LayoutBreak` is an item whose parent is a measure or a frame (`E/dom/layoutbreak.h:32-46, 56`), always on
  track 0 (`E/dom/measurebase.cpp:508`).
- Four types: `PAGE, LINE, SECTION, NOBREAK` (`E/types/types.h:449-452`). The interface calls them "System
  break", "Page break", "Section break" and "Keep measures on the same system"
  (`E/types/typesconv.cpp:2400-2404`).
- The measure also keeps one flag per type, in step with the elements: `lineBreak()` reads
  `ElementFlag::LINE_BREAK` (`E/dom/measurebase.h:143-144`; `measurebase.cpp:179-250`).
- **Exclusions**, applied when one is added (`measurebase.cpp:187-213`): LINE clears page, section and
  no-break. PAGE clears line and no-break. SECTION clears line and no-break. NOBREAK clears all the others.
- A section break carries more: pause, long names, restart of measure numbers, first-system indent, courtesy
  signs (`layoutbreak.h:88-93`).
- **File**: `<LayoutBreak><subtype>line</subtype></LayoutBreak>` inside `<Measure>`, on the first staff only
  (`E/rw/write/measurewrite.cpp:116-143`; `E/rw/write/twrite.cpp:2321-2333`; read at
  `E/rw/read500/tread.cpp:2313-2343`).
- **Parts**: creating a part copies no line, page or no-break; only a section break is cloned and linked
  (`E/dom/excerpt.cpp:1103-1109, 1132-1140`). Adding a line break later touches one score; a section break goes
  to all (`E/editing/edit.cpp:4084-4176`).

### 1.2 The command

One toggle for all types: `Score::cmdToggleLayoutBreak` (`E/editing/cmd.cpp:1737-1871`).

| selected | what is toggled | where |
|---|---|---|
| one bar | that bar | `cmd.cpp:1768-1776` |
| several bars | the last bar AND the bar before the range | same |
| note, barline, icon or other | the bar it is in; with several items, only the last item's bar | `:1777-1807` |
| a start-repeat barline | the previous bar | `:1790-1796` |
| a frame | the frame | `:1777-1807` |

> "if more than one measure selected, also toggle break *before* the range (to try to fit selection on a
> single line)" (`cmd.cpp:1771-1772`)

- Each bar flips on its own (`val = !mb->lineBreak()`, `cmd.cpp:1823`), so with one break present and one
  absent, the range command swaps them (INFERRED).
- **An existing line break is removed. An existing page break is replaced** by the line break (`:1829-1832`).
- **Undo**: one step, "Toggle layout break", covering both bars (`N/notationinteraction.cpp:5717-5722`).
- **Available** with any selection, except while editing text (`N/notationinteraction.cpp:5712-5715`).

| shortcut (`src/app/configs/data/shortcuts.xml`) | command |
|---|---|
| `Return` / `Enter` (`:827-829`) | system break |
| `Ctrl+Return` / `Ctrl+Enter` (`:832-834`) | page break |
| `Alt+Return` / `Alt+Enter` (`:837-839`) | apply system lock |
| `Alt+L` (`:993-994`) | toggle system lock |
| none found | section break |

- The Layout palette offers the four breaks (`src/palette/internal/palettecreator.cpp:540-550`); clicking one
  runs the same toggle (`N/notationinteraction.cpp:2329-2333, 2454-2458`).
- Reset Layout removes all line and page breaks and all locks, but not section breaks
  (`E/editing/reset.cpp:222-225, 259-294`).

### 1.3 The icon

- **A font glyph**: line `U+F483`, page `U+F484`, section `U+F485`, no-break `U+F486`
  (`E/dom/layoutbreak.cpp:85-98`). The font is the program's UI icon font, not a music font
  (`Font font(configuration()->iconsFontFamily(), Font::Type::Icon)`, `layoutbreak.cpp:261-266`). See §4.
- **Size**: 12 pt (`E/dom/mscore.h:73`) times the element's scale, so it follows the staff size
  (`E/dom/engravingitem.cpp:330-333`).
- **Colour**: a "formatting" colour, magenta `#C31989` by default and a user setting
  (`E/internal/engravingconfiguration.cpp:163-165`). Selected: the selection colour
  (`E/rendering/score/tdraw.cpp:2170-2176`).
- **Position** (`E/rendering/score/tlayout.cpp:3887-3911`): the icon's right edge stands 0.5 sp left of the
  bar's right edge, 2.5 sp above the top line. A second icon goes to its left, 0.5 sp away. The no-break icon
  is centred on the barline.
- **One per break**, over the system's top staff (INFERRED from the measure's origin), not one per staff.
- **Spacing**: none. It is laid out from the bar's final width (`E/rendering/score/measurelayout.cpp:101-102`),
  and the skyline takes only markers and jumps from the measure's own items
  (`E/rendering/score/systemlayout.cpp:1446-1450`). So it may overlap notation (INFERRED).
- **Hidden or printed**: `if (opt.isPrinting || !item->score()->showUnprintable()) return;` (`tdraw.cpp:2166`).
  Print, PDF, PNG (`N/notationpainting.cpp:216, 226, 236`) and SVG
  (`src/importexport/imagesexport/internal/svgwriter.cpp:118`) all set `isPrinting`. "Show unprintable" is on by
  default (`E/dom/score.h:980`) and saved in the file (`E/rw/write/writer.cpp:158`).

### 1.4 Selecting, deleting, copying, dragging

- **Select**: an ordinary item, hit by its box (`N/notationinteraction.cpp:733-808`). Keyboard navigation also
  reaches it from the top staff (`E/dom/segment.cpp:2150-2151`).
- **Delete**: the ordinary item delete (`E/editing/edit.cpp:1589-1592`); removal clears the flag and asks for a
  new layout (`measurebase.cpp:228-260`). Pressing `Enter` on a selected icon removes it too (INFERRED).
- **Deleting the contents of a range** does not touch breaks (no break code found there).
- **Drag**: a placed icon cannot be moved; it lacks the movable flag (`layoutbreak.cpp:50-51`). One dragged from
  the palette lands on a bar, whatever the staff (`E/dom/measure.cpp:1406-1414`). Dropping the type already there
  changes nothing (`measure.cpp:1633-1681`); dropping another type on an icon replaces it
  (`layoutbreak.cpp:109-124`).
- **Copy**: a single icon can be copied and pasted onto a target that accepts it (`E/dom/select.cpp:1042-1066`;
  `E/editing/paste.cpp:571-641`). A copied RANGE is written as staves and segments
  (`E/rw/write/writer.cpp:319-344`), with no measure items, so its breaks stay behind (INFERRED).

### 1.5 Layout

The loop is `SystemLayout::collectSystem` (`E/rendering/score/systemlayout.cpp:101-484`): greedy, one line at a
time.

1. Append the next bar and measure the line.
2. **Overflow first** (`:224-225`): if the line is too wide and has more than one bar, the last bar is taken
   back and the line ends there. A no-break walks the end further back (`:230-242`).
3. **Then the forced break** (`:278-292`): in page and system view the line ends when the bar just added has a
   page, line or section break, or a lock ends there or starts next. `:334` leaves the loop.

| case | result |
|---|---|
| too many bars before the break | an automatic break comes first; the forced one ends the next, maybe short, line |
| breaks on consecutive bars | each bar is its own line (INFERRED) |
| break on the last bar | no effect and no empty line (INFERRED) |
| continuous view | ignored: `lineBreak = false` (`:287-291`); the icon still draws (INFERRED) |
| break at the end of a multimeasure rest | works: the last bar's items move to the rest (`E/rendering/score/mmrestlayout.cpp:221-233`) |
| break inside a multimeasure rest | neither splits the rest nor breaks the line: no line-break test in `mmrestlayout.cpp:642-712` (INFERRED) |

- **Stretching** (`:486-516`): a line under `lastSystemFillLimit` (default 0.3, `E/style/styledef.cpp:319`) is
  left short only if no music follows it. A line ended by a forced LINE break has music after it, so it is
  **always stretched**, even with one short bar. A SECTION break counts as an end, so its line may stay short
  (`:495-498`).
- **Side effects**: a beam does not continue across the break (`E/rendering/score/beamlayout.cpp:688-691`), and a
  short bar after a break is treated as a pickup (`E/dom/measure.cpp:2122-2130`).

### 1.6 Editing around a break

| edit | what happens to the break |
|---|---|
| delete its bar | lost with the bar; nothing moves it back a bar (`E/editing/edit.cpp:5042-5135`, no such code found) |
| insert a bar before the bar that has it | stays at that bar's end |
| insert a bar after it | stays; the new bar opens the new line (`E/dom/masterscore.cpp:517-720`, breaks not mentioned) |
| split its bar | goes to the second half |
| join two bars | a break on either ends up after the joined bar (INFERRED) |
| change the time signature | goes to the new bar that contains the old break's time |

- The last three share one mechanism: line and page breaks are saved by the END TIME of their bar and put back on
  the bar where `tick < pos <= endTick` (`E/dom/range.cpp:1237-1276`; `E/editing/splitjoinmeasure.cpp:47-164,
  190-305`; `E/editing/edittimesig.cpp:171-237`).
- No-breaks and section breaks are not saved that way. A section break stops a re-bar
  (`edittimesig.cpp:319-376`).
- The save reads the master score only, so a part loses its own breaks in that stretch (INFERRED,
  `edittimesig.cpp:192-237`).

### 1.7 System locks

- A lock is a RANGE of bars held by the score, not by a bar: `Score::m_systemLocks` (`E/dom/score.h:958`;
  `E/dom/rangelock.h:30-77`), written as `<systemLock>` with a start and an end bar (`twrite.cpp:611-619`).
- **A break says "end the line here". A lock says "exactly these bars are one line"**: it turns the overflow test
  off (`systemlayout.cpp:224`), and the line is squeezed to fit, colliding if it must (`:442-444`;
  `E/rendering/score/horizontalspacing.cpp:162`).
- They exclude each other. A line break inside a lock removes it and re-locks the bars after the break
  (`E/editing/editsystemlocks.cpp:425-441`). A new lock removes the line breaks inside it (`:443-495`).
- Deleting bars shrinks or rebuilds a lock (`:497-520`), so a lock survives where a break would be lost.
- "Move bar to next system", with no lock involved, simply adds a line break (`:319-366`).
- A lock has its own icon, `U+F487` (`E/dom/systemlockindicator.h`), left of any break icon
  (`tlayout.cpp:3777-3801`). `Delete` on it removes the lock (`edit.cpp:1557-1562`).

### 1.8 Import and export

- **MusicXML in**: `new-system="yes"` on a bar becomes a line break on the PREVIOUS bar, if the import
  preference is on (`src/importexport/musicxml/internal/import/importmusicxmlpass1.cpp:2906-2920`).
- **MusicXML out**: all system starts by default, or only the forced ones, or none
  (`src/importexport/musicxml/internal/musicxmlconfiguration.cpp:62`; `exportmusicxml.cpp:7476-7496`).
- **MEI**: `<sb>` at every system start, with `@type` `mscore-manual` on the forced ones
  (`src/importexport/mei/internal/meiconverter.h:66`; `meiexporter.cpp:276-297`). Only those come back, on the
  bar before (`meiimporter.cpp:1525-1539`).

## 2. LilyPond

- `\break`, `\noBreak` and `\allowBreak` are one event with a permission: `force`, empty or `allow`
  (`ly/declarations-init.ly:62-64`).
- `\autoLineBreaksOff` sets the column's `line-break-permission` to false; `\autoBreaksOff` does lines and pages
  (`ly/property-init.ly:573-593`). Lines may then run past the right margin (`spacing.itely:1649-1655`).
- **Owner**: the score's column at that moment (`lily/paper-column-engraver.cc:68-112`), so it applies to every
  staff. It works mid-bar: `\break` "forces a break in all cases, regardless" of a bar line
  (`spacing.itely:1561-1565`; `lily/context.cc:1044-1051`).
- **Where it enters**: LilyPond scores every possible line (start column, end column) and picks the best set. When
  it reaches a forced column it stops trying longer lines (`lily/simple-spacer.cc:517-519`), so no candidate
  crosses a break. The optimiser then works as usual (`lily/constrained-breaking.cc:82-124`), so extra automatic
  breaks before the forced one are chosen together, not greedily.
- A line that cannot fit costs infinity (`simple-spacer.cc:509-516`); with no solution it warns "cannot find line
  breaking that satisfies constraints" (`constrained-breaking.cc:196-197`).
- **Stretching** depends on `ragged-right` and `ragged-last` (`constrained-breaking.cc:129-148`), not on whether
  the break was forced.

## 3. Verovio

- MEI `<sb/>` is an element between measures (`src/sb.cpp:30-38`; `include/vrv/sb.h:25`).
- **MusicXML**: `<print new-system="yes">` is read, from the first part only, as an `<sb>` before that measure
  (`src/iomusxml.cpp:1974-1977, 4087-4103`). MusicXML and MEI thus agree with each other: the break belongs to
  the start of the next line.

| `--breaks` (`src/options.cpp:1000-1002`; `src/toolkit.cpp:870-924`) | lines | long line |
|---|---|---|
| `auto` (default) | automatic; `<sb>` ignored but kept in the file | breaks |
| `encoded` | only where `<sb>` or `<pb>` says | squeezed, with a warning |
| `line` | only where `<sb>` says; pages automatic | squeezed, with a warning |
| `smart` | automatic, plus an `<sb>` when the line is already 0.66 full | breaks |
| `none` | one line | not justified |

- So no mode means "obey every forced break, and break automatically between them", which is what MuseScore and
  LilyPond do.
- A first or doubled `<sb>` makes no empty line (`src/castofffunctor.cpp:492-506`).
- Lines are stretched, except a last one under 0.8 full (`src/justifyfunctor.cpp:125-132`;
  `options.cpp:1055-1058`). The squeeze warning is at `justifyfunctor.cpp:108-123`.

## 4. Can we reuse MuseScore's icon?

**Not from this clone: the drawing is not here, and neither is the licence that travels with it.** What follows
reports what the texts say. ⚠️ It is not legal advice.

### 4.1 The asset

- **In the score**: `U+F483` line, `U+F484` page, `U+F485` section, `U+F486` no-break, in the UI icon font
  (§1.3). Glyph names: UNKNOWN.
- **In the palette**: the same glyphs. The palette builds real `LayoutBreak` items
  (`palettecreator.cpp:540-550`), drawn with the same font and code in the plain foreground colour
  (`E/rendering/single/singledraw.cpp:1973-1983`). The Properties panel's section icon comes from the same icon set
  by name (`.../sectionbreaks/sectionbreaksettingsmodel.cpp:35`).
- **The font file is missing.** The family name is asked of the framework
  (`E/internal/engravingconfiguration.cpp:263-266`), which is the submodule `muse`
  (`https://github.com/musescore/muse_framework.git`, pinned at `6308157d`). Its folder is empty.
- **Checked**: all fonts in the three clones, on this system and in `public/fonts` (422 of 423 parsed). Only
  Bravura and Bravura Text have a glyph at these codes, and it is unrelated: `U+F483` there is
  `articMarcatoStaccatoAboveSmall` (`fonts/bravura/bravura_metadata.json:47579`). No SVG or painter path for it
  was found.
- `fonts/README.md:14` says `mscore` "Contains the UI icon font". That looks out of date: neither
  `MScore.otf` nor `mscore.sfd` has these codes.
- ⛔ **So no PNG was made.** Drawing `U+F483` from a font we have would show a marcato, not a line break.

### 4.2 The licence

- **The icon font's own licence, copyright and reserved name: UNKNOWN.**
- What this repository says of its fonts, `LICENSE.txt:8-10`:
  > "All fonts included in MuseScore Studio are made available under the GNU Freefont License, and those fonts are
  > covered by the following special exception"

  The exception is about DOCUMENTS that embed an unaltered font. It says nothing about an app that ships it.
- That sentence is not reliable for one font: the same repository ships fonts under the OFL (`fonts/leland/LICENSE.txt`,
  `fonts/bravura/OFL.txt`), and `MScore.otf` names GPLv3 or later with a font exception in its own name table.
  Whether it covers a font kept in another repository is a legal judgement: uncertain.
- The CODE that places the icon is `GPL-3.0-only` (`E/dom/layoutbreak.cpp:2`).

### 4.3 What each possible licence would ask of us

Our project is AGPL-3.0-or-later (`package.json`, `LICENSE`).

| if the icon font is | shipping a subset, or outlines in our source |
|---|---|
| **GPLv3** | Our `LICENSE` §13 permits combining with GPLv3 work; that part stays GPLv3. Keep its notices and mark changes with a date (GPLv3 §5a). `NOTICE` already does this for the LilyPond slur search |
| **OFL 1.1** | Its copyright line and licence text must travel with it (clause 2). A modified version may not use a reserved name (3) and must stay under the OFL (5). The OFL counts deleting parts and changing formats as modifying, so a subset looks like a Modified Version |
| **anything else, or none stated** | cannot be answered from here |

- Whether outlines pasted into TypeScript are still "Font Software", and whether so simple a shape is protected at
  all: legal judgements, uncertain.
- **How we credit fonts now**: `NOTICE` has one "Music fonts" section, naming Bravura and Academico only. The
  licence texts sit beside the files in `public/fonts/*OFL.txt`, and `docs/how-it-works/fonts-we-ship.md` has a row
  per family. ⚠️ `NOTICE` says Academico's licence file is missing, but `public/fonts/Academico-OFL.txt` exists.

### 4.4 Verovio and LilyPond

- **Neither has a line-break icon.** Verovio writes an empty group for `<sb>` (`src/view_control.cpp:3044-3047`).
  LilyPond takes text input; no break glyph was found in `mf/`.
- For reference, LilyPond's font sources are dual-licensed, "GPL+Font exception and the SIL Open Font License"
  (`LICENSE`), and Verovio is LGPLv3 (`COPYING.LESSER`).

### 4.5 What would settle it

Fetch `muse_framework` at `6308157d`, then read the font's name table and any licence beside it. This was outside
the task (no downloads). Drawing our own icon avoids the question altogether.
