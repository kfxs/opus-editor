# Rulers — the distances of the page, shown on screen

**Status: all three kinds BUILT and seen by him, 2026-12-30. Paused at his word: *"for the moment we keep the things as it is… maybe in the future we add more"*.** Pictures and their URLs: `reference/distance-rulers/` (gitignored, `sources.md`).

His ask: *"some lines with arrows that measure distance, vertical distance between staves and other distances… useful
for the user to visualize the measure (but is not part of the music or the data)"*.

## 1. Decided

- **Staff rulers first** (the other two followed the same day). *"maybe in the future we do all that Sibelius make"* ⇒ the other two kinds (§2) stay
  possible, and nothing here is written so that only a staff can have a ruler.
- **Shown or hidden by the user.** A page full of numbers is therefore not a problem (his answer, about object rulers).
- **Not music, not data.** Never in the JSON, never printed, never in the spacing. View state, like the Invisibles
  (`docs/how-it-works/invisibles.md`).
- **Filled arrowheads** (*"i think we can do filled arrow"*); the rest of the look is Sibelius's, measured (§4).
- ⭐ **Nothing depends on today's layout** (*"remember that the layout can change in the future and the margins and
  everything"*): a ruler reads where the staves stand and where their own sheet ends, asked per system, ⛔ never a
  margin's value.

## 2. What Sibelius has

*View ▸ Rulers*, a group beside *Invisibles* (reference 2022.3, "Rulers", PDF p. 748; the picture is in 6.1, p. 473).

| kind | shows | key (Windows) | ours |
|---|---|---|---|
| **Staff rulers** | between adjacent staves, and from staves to the page edges | `Ctrl+Alt+Shift+R` | **now** |
| Selection rulers | the selected objects to their staff, vertically | none listed | **now** |
| Object rulers | every attached object to its staff, vertically | `Alt+Shift+R` | **now**, no key |

- Unit: spaces, mm, inches or points, a preference.
- The manual suggests staff rulers *before moving staves*, and warns that staff and object rulers slow the screen.
- In the picture: thin, pale blue, at both sides of the system, the number in the middle of the line, one decimal;
  a horizontal one from the page edge to the staff. It is too blurred to say how the ends are drawn.
- Newer versions: **solid** where the gap was set by hand, **dashed** where it is automatic (Scoring Notes, cited in
  `docs/research/hand-spacing-reflow-industry-research.md`).

**MuseScore** (source, `929d1e9`): its `NotationRuler` marks BEATS during note entry, not distances. No distance display
found by a word search. Its spacer (`TLayout::layoutSpacer`) is a saved object, but its shape is worth a look: a line
with ends one space wide, an arrowhead for "at least", a flat bar for "exactly".

## 3. Staff rulers — what is measured

| ruler | from | to |
|---|---|---|
| between two staves of a system | the upper staff's bottom line | the lower staff's top line |
| between two systems | the last staff's bottom line | the next system's top line |
| above the first staff of a page | the page's edge | its top line |
| below the last staff of a page | its bottom line | the page's edge |
| the side (horizontal) | the page's edge | the staff's left end |

- ⭐ Bottom line to top line is how the engraving literature states these distances (`layout/staffStride`).
- **Unit: staff spaces**, one decimal. ⚠️ On a small staff a "space" is ambiguous, so a ruler counts FULL-SIZE spaces:
  one unit for the whole page. Millimetres can be a later choice.
- **Live**: a staff dragged to change its space renders each frame, so its ruler follows.
- **Canvas and linear view have no page**: only the rulers between staves (and between systems) are drawn there.
- Between two pages there is no distance: the page edges answer.

## 4. The look — measured, his pick owed

### Sibelius, by pixels

Staff rulers off a sharp 2020.1 picture (23 px = 1 staff space), so ± 0.05 sp.

| part | value |
|---|---|
| line | 0.13 sp thick, violet-blue `#6A6CD5` |
| automatic gap | **dashed**: 0.25 sp on, 0.25 off |
| gap set by hand | **solid** (Scoring Notes says so; the drag in the GIF shows it) |
| ends | open arrowheads, 0.85 sp wide, 0.8 tall, the tip ON the staff line |
| number | serif, digits 1.2 sp tall, in the middle of the line, which stops around it; same colour |
| from the staff to the ruler | gray dashes `#B1B1B1`, 0.5 on, 0.5 off, starting 0.55 sp from the barline |
| place | 3 sp outside the system |

- **Page edges**: a vertical one from the page's top edge to the first staff, and a **horizontal, solid** one from each
  staff's end to the side of the page, its number in the middle of the line.
- **With a bracket** the side ruler still ends at the STAFF, passing behind the bracket, as ours does. Computed off the
  Sibelius 6 picture: its vertical rulers give 1.904 px a unit (44.8 and 12.8 agree), and its side number, a blurred
  *39.1*, then ends on the staff's left line; the bracket's outer edge would read 37.5.
- **Object rulers** (a readable picture, not a sharp one): the same arrows, smaller gaps. They stand at the object's left edge,
  from the staff's top line up to the text's **baseline**. Chord symbols are dashed, the title and composer solid.
- A whole number has no decimal: *4*, *12*, *15*.
- **Selection rulers**: only the small Sibelius 6 picture. The manual describes them as object rulers for the selection alone.
- **They do not print** (two of sibelius.com's own hint sheets: *"don't worry, they won't print"*).

### The others

- **Dorico** (*Engrave ▸ Staff Spacing*, a mode): flat bars at the ends, the number white on a blue box with its unit,
  dotted lines to the staves, a hand-moved staff red. The number can be typed into. No object ruler found.
- **Finale**: a red bracket and a gray number, only while a staff is dragged.

### Three looks drawn on our music (`ours-three-looks.png`)

**A** open arrows, dashed or solid, serif number (Sibelius's) · **B** thin with filled arrows, sans number · **C** flat bars, the
number in a box, filled when set by hand (Dorico's). **His pick: filled arrows**, with the table above for the rest and the
layout marks' blue `#6352D1`, his choice for that family.

The rulers stand at the LEFT of the system, in the free strip beside the music: 3 sp away, or in the strip's middle when
it is narrower (the canvas). ⏭️ Sibelius 6 shows them at both sides: his call once he has seen one.

## 4b. Selection rulers — what is measured

- **Every selected MARK**: the clicked one, or all in a passage (`MARK_KINDS`: dynamic, hairpin, slur, trill, ottava, pedal,
  tempo, symbol, technique, syllable). ⏭️ NOT notes, nor what belongs to a note (articulation, accidental, tie, beam).
- **At the mark's beginning, from the staff's near line.** A **dynamic to its middle, a hairpin to its CLOSED POINT** (the
  right end of a `>`): both stand on the dynamics line *Align in a row* uses, so marks on one line show one number. His two
  reports: a `<` and a `>` in a row read 3.8 and 3.3 when measured to the nearest ink, and an arrow into the middle of an open
  mouth points at nothing. The other marks to their ink nearest the staff.
- ⚠️ Sibelius measures a text to its BASELINE; what it does with a hairpin is not seen in any picture.
- A mark that reaches into the staff there has no distance, and no ruler.
- Solid once moved up or down by hand, dashed where the layout put it.
- **The look** is Sibelius's own product page (`sibelius-product-page-all-rulers.png`, 43 px a space): the ruler stands 1.85 sp
  beside the mark, on its outer side, with gray dashes from the arrow's tip back to the mark; figures 0.95 sp tall, in the line
  (ours beside it where the distance is too short). It measures *mf* to its BASELINE (4.63). A second ruler (4) belongs to a
  mark cut off by the picture, 0.6 sp higher: where a hairpin's axis would be, but not seen.

## 5. How it is built

- `engine/rendering/rulers/`: `staffRulers` MEASURES (pure: staves and sheets in, `Ruler`s out), `drawRuler` draws one,
  its numbers changeable rows (`RULER_STYLE`), and `RulerPass` feeds the first to the second.
  `markRuler` measures one mark for `interactions/elements/markRulers`, which draws with the highlights: no render,
  and a drag's ruler follows. A new kind of mark is measured by joining `MARK_KINDS`; ⛔ the rulers keep no list.
- **Shown or not** joins the Invisibles' switch (`rendering/invisibles`), so *Hide all* covers it and print never draws it.
- Not selectable, not hit-tested: a press goes through to the music.
- ⚠️ Bars out of view are not drawn, but their staff geometry is known. Rulers are per SYSTEM, so they cost little.

## 6. Chosen by default, his to change

1. **Off at first**, and remembered by the browser like the Invisibles: his, confirmed.
2. **Its own menu**, *View ▸ Rulers*, as Sibelius: room for three.
3. **The key**: `Alt+Shift+R`, his. Sibelius's `Ctrl+Alt+Shift+R` is Linux Mint's screen recorder, which takes the press before the
   browser. In Sibelius `Alt+Shift+R` is the object rulers': ours will have no key.

## 7. Steps

1. The measuring, pure, with its tests.
2. The drawing and the menu row; his check on screen.
3. Selection rulers (built).
4. Object rulers (built): the selection's, for every mark.
5. Later, on his word: the unit (mm, inches), rulers at the right side too, a ruler for selected NOTES (he tried it twice).

## 8. When the editor grows — what a ruler needs to be told

His question and his reminder, 2026-12-30: *"we will do graphical scores and probably will have different and strange shapes"*.

| what is added | what it costs here |
|---|---|
| **A new mark** | Nothing: it joins `MARK_KINDS`, as the box and the group already ask, and is measured from where it was drawn to its staff. `e2e/markRulers` fails until it has a case |
| **A mark of a strange shape** | Its own rule in `markRuler`, when "the edge nearest the staff, where it begins" points at nothing one sees. A hairpin (its closed point) and a dynamic (its middle) are the two so far. The test of a good rule: marks on one line show one number, and the arrow ends on ink |
| **What is not a mark** (notes, accidentals, articulations, tuplet numbers, bar numbers) | No ruler today. A choice to make, his |
| **New staves, margins, page sizes** | Nothing: the staff rulers read what was laid out |
| ⚠️ **A bent staff** (`bent-staff-plan.md`) | New work. Every ruler here is a straight vertical or horizontal line, and `StaffGeometry` is five heights. On a path, "how far from the staff" is measured ALONG THE NORMAL at the mark's place, and between two staves the distance can change all along them |
| ⚠️ **A mark with no staff** (free on the page) | Nothing to measure to: `staffOfMark` answers undefined and there is no ruler. To the page's edges, perhaps |
