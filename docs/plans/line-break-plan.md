# Line break — end the line here, by hand

**Plan, 2026-12-30. ✅ P1–P3 built and checked by him on screen.** Next is §7. Research: [books](../research/line-break-books-research.md) ·
[engines](../research/line-break-engines-research.md) · [industry](../research/line-break-industry-research.md).
Pictures (gitignored): `reference/line-break/`.

Select a barline or a bar, press `Enter`, and the next bar starts a new line. A small icon that never
prints marks the place; click it and `Delete` removes the break.

## 1. Decided by him (2026-12-30)

| | decision | his words |
|---|---|---|
| **A** | The break is APPEARANCE, not music, and points at its bar | *"yes, the break is appearance, linked to its bar"* |
| **B** | It comes AFTER the selected bar, so it belongs to the bar that ENDS the line | *"i select the bar and the breack comes after the bar selected"* |
| **C** | The key is `Enter`, Sibelius's own | *"we will use sibleius key that is enter"* |
| **D** | ⛔ No page break yet | *"we dont do page break yet we dont have real page"* |

He selects the BARLINE in Sibelius. A selected bar was offered as well, meaning the line that ends it.

## 2. The data

```ts
Score.layout?: { breaks: LineBreak[] }          // names provisional
LineBreak    = { id: string; measureId: string; kind: 'line' }
```

- A top-level compartment of the ONE JSON, beside the music, with the status `engravingOverrides` and
  `playback` have: it clones, saves and undoes with the score value. Absent when there are no breaks.
- ⭐ The break names its bar by `Measure.id`; the bar knows nothing of it. Take the compartment out and
  the music is untouched. The day a fragment has several USES
  ([fragments-and-calligram-model](fragments-and-calligram-model.md) §5) it moves onto the use whole.
- ⛔ Not a field on `Measure` (that is the music), ⛔ not `engravingOverrides` (a nudge follows the music
  into every use, a break does not).
- ⛔ This compartment holds POSITIONAL statements only. Page size and `justifyLastLine` are document-wide
  and stay the open question of `docs/DESIGN-PRINCIPLES.md`; this plan does not settle it.
- At most one break per bar.

**Graphical music** (his question): where a line means something — a breath, a free block — the music is
the UNIT, and the line's end follows from it. That would be a new musical object that causes a break.
⛔ Not designed here.

## 3. What it does

| case | behaviour | like |
|---|---|---|
| `Enter` where a break already is | removes it (toggle) | Sibelius, MuseScore |
| several bars selected | after the last one | MuseScore (which also breaks before the first) |
| a `\|:` selected | the line it stands on, i.e. after the bar before it; the one opening bar 1 declines | `selectedBoundaryMeasure` |
| the line before the break | stretched to full width, however short | Sibelius, Finale, MuseScore; today's code |
| too much music before the break | automatic breaks still happen, then the forced one | MuseScore, LilyPond |
| the score's last bar | kept and shown; it acts when a bar is added after it | follows from B |
| a bar added after it | that bar starts the next line | follows from B |
| its bar is deleted | the break goes with it | MuseScore |
| a meter change | stays on its bar, by id; the music around it may shift | rebar keeps measure ids |
| the user's own widths and spaces | still applied on the new lines, today at the size they were given. ⏭️ His decision, 2026-12-30: *"yes, both like sibelius, but finish the line break first"* — see §7 | Sibelius keeps them too |
| a staff distance set for ONE system | ⚠️ keyed by the bar that OPENS the system, so where a break makes another bar open it, that distance waits unused and returns if the bar opens a line again | today's rule on any re-wrap |
| copy / paste of notes | the break is not copied | it is not the music |
| linear view | the icon shows, the line does not break | Sibelius Panorama |
| PDF | no icon | all |

⛔ *Keep these bars on one line* is a different statement and is not built here. Dorico joins the two, and
deleting one break can then crush all the following music into one line (industry report).

## 4. The icon

- SMuFL has no glyph for it. Sibelius's is in Opus Special, MuseScore's in an icon font whose author the
  file does not name. ⇒ **We draw our own**: the return arrow, one filled shape through the
  pass's surface: thin, a rounded bend, a small solid head — his pick of five (2026-12-30, *"C thin solid arrow"*).
- **One** icon, above the top staff at the end barline. (Sibelius draws a second at the start of the next
  line; not in the first version.)
- Size, height and colour are changeable rows. Sibelius's measures about 1.4 × 1.3
  staff spaces, 3.5 above the staff; ours is 1.6 × 1.8, 3.2 above (his: *"should be biguer"*, then
  *"the horizontal line should be smaller the vertical line looks nice"*). Colour: ⭐ BLUE, like Sibelius — his choice
  (2026-12-30: *"i prefer blue like sibelius"*), ⛔ not the gray of our other non-printing ink. ⚠️ Our
  selection colour is blue too, so a SELECTED icon is darker AND framed (`elements/lineBreak`).
- It takes no room in the spacing and pushes no other mark.

## 5. Where the code goes

| what | where |
|---|---|
| types | `types/score.ts` |
| add, remove, toggle, read, drop with its bar, check on load | new `engine/models/lineBreakOps.ts` |
| the break in the casting-off | `MeasureLayout.calculateMeasureWidths`: one more reason to close a line. ⛔ Not in the linear branch |
| the undoable command | new `engine/commands/breakCommands.ts`, reached as `engine.breaks` |
| which bar a selection means | a new module in `interactions/`, shared with `shortcutWiring.selectedBoundaryMeasure` |
| `Enter` | one more answer in the chain that already declines when no text is selected (`App.ts`, `editSelectedText`) |
| the drawing | new `engine/rendering/staff/lineBreakMark.ts`, called by the barlines' pass; nothing for the `'print'` audience |
| select, highlight | new `interactions/elements/lineBreak.ts`, a row in `ELEMENT_SPECS` and in `ELEMENT_HIT_ORDER` |
| Delete, Properties | a case in each of the two exhaustive switches |

⚠️ `ScoreModel.removeMeasure` must drop the break: it clears no measure-keyed entry today.
⚠️ A second system edge appears wherever the user wants one, so a one-bar line stretched to full width is
now easy to make. Gould p. 489 warns against it; ⛔ we do not stop the user.

## 6. Steps — one at a time, he checks each on screen

- **P1 — the line breaks.** Data, casting-off, `Enter` on a barline or a bar, undo, save and load.
  *He sees:* `Enter` breaks the line, `Enter` again joins it.
- **P2 — the icon.** Drawn, on screen only. *He sees:* the arrow; a PDF without it.
- **P3 — select and delete.** Click, highlight, `Delete`, Properties. *He sees:* the icon goes and the
  line joins again.

Later, ⛔ not a queue: page breaks · a break before AND after a selected passage ·
✅ hiding the icons ([invisibles](../how-it-works/invisibles.md)) ·
the second icon · keep bars together · a break in the middle of a bar.

## 7. After this plan: hand-made space that stretches with its line

⭐ **Decided by him, 2026-12-30** (⛔ not part of P1–P3): a bar he widened and a space he added
both stretch and shrink with the line, as in Sibelius (*"yes, both like sibelius, but finish the line break
first"*). His condition: on the line where he made it, it looks as it does today (*"i like space like is now
without the line break... this should not change"*).

- Before this, both were a FIXED amount once the line was stretched. Sibelius justifies them with the rest of the line;
  MuseScore scales the bar's width and keeps the added space fixed. Research:
  [industry](../research/hand-spacing-reflow-industry-research.md) ·
  [engines](../research/hand-spacing-reflow-engines-research.md).
- ⭐ **The rule: a hand-made space is stored at its NATURAL size, before the line is stretched**, and is then
  justified with the rest. One number, one meaning on any line. ⛔ Not "also store how stretched the line was"
  (considered and dropped: it goes wrong when music is copied, and leaves two behaviours for good).
- So his picture does not move, the gestures convert what the hand did into the natural size, and
  `public/examples/syrinx.json` (45 leading spaces, 2 gaps — the only example with any) is converted once.
- UNKNOWN: whether Sibelius multiplies by the line's factor or shares the leftover evenly.

**Steps**, each checked by him on screen:
- **S1 — a widened bar. ✅ Built and committed.** `distributeLineWidths` multiplies the growth by the line's
  own `spread` (`MeasureWidthInfo`); `barWidthRoom` divides by it, so the barline still follows the pointer.
  ⛔ Who PAYS is unchanged (empty bars first, his earlier rule), so growth is spread only while they have room;
  past that the bar holds until the line re-wraps. A bar made NARROWER already followed the line.
- **S2 — added space. ✅ Built, checked by him and committed.** Leading spaces and the gap before a barline are drawn at
  the line's spread (`layout/handSpace`, `MeasureWidthInfo.handSpread`), and the keys and the drag store what
  this line will draw at the size the hand asked for. `syrinx.json` converted once: same lines, every note and
  barline within 0.01 px of where the fixed spaces put it.
- ⚠️ A score saved BEFORE this opens with its widened bars and added spaces a little larger, on a line that is
  spread. ⛔ No migration (the project's rule); Syrinx was the only example with any.
