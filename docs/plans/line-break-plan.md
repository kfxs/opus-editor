# Line break — end the line here, by hand

**Plan, 2026-12-30. Nothing built.** Research: [books](../research/line-break-books-research.md) ·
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
| copy / paste of notes | the break is not copied | it is not the music |
| linear view | the icon shows, the line does not break | Sibelius Panorama |
| PDF | no icon | all |

⛔ *Keep these bars on one line* is a different statement and is not built here. Dorico joins the two, and
deleting one break can then crush all the following music into one line (industry report).

## 4. The icon

- SMuFL has no glyph for it. Sibelius's is in Opus Special, MuseScore's in an icon font whose author the
  file does not name. ⇒ **We draw our own**: the return arrow, as strokes through the pass's surface.
- **One** icon, above the top staff at the end barline. (Sibelius draws a second at the start of the next
  line; not in the first version.)
- Size, height and colour are changeable rows. Start from the measured Sibelius ones: about 1.4 × 1.3
  staff spaces, about 3.5 above the staff. Colour: the gray our other non-printing ink uses
  (`HIDDEN_ELEMENT_COLOR`).
- It takes no room in the spacing and pushes no other mark.

## 5. Where the code goes

| what | where |
|---|---|
| types | `types/score.ts` |
| add, remove, toggle, read, drop with its bar, check on load | new `engine/models/lineBreakOps.ts` |
| the break in the casting-off | `MeasureLayout.calculateMeasureWidths`: one more reason to close a line. ⛔ Not in the linear branch |
| the undoable command | new `engine/commands/lineBreakCommands.ts` |
| which bar a selection means | a new module in `interactions/`, shared with `shortcutWiring.selectedBoundaryMeasure` |
| `Enter` | one more answer in the chain that already declines when no text is selected (`App.ts`, `editSelectedText`) |
| the drawing | new `engine/rendering/staff/lineBreakMark.ts`; nothing for the `'print'` audience |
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

Later, ⛔ not a queue: page breaks · a break before AND after a selected passage · hiding the icons ·
the second icon · keep bars together · a break in the middle of a bar.
