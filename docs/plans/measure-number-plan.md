# Measure numbers — the printed bar number (2026-09-28, revised 2026-12-30)

**Status: S1 (the data) and S2 (the drawing and the menu) built and seen by him (2026-12-30); size and height are rows he may still change.** §2, §3, §5 and §6 were rewritten on 2026-12-30 after his decisions: the
setting is SAVED, in `Score.layout`, and its switch is in the Score menu (it was session-only, in the dev toolbar).

His ask: *"lets think now how to do measure numbers, we dont have it yet, we have it for linear view but this
is another thing … in the beginning we will have it … just in the beginning of the system (first system dont
show it) … a button in the dev shell cause this is temporary and we can select to show or not and default is
not show … measure number can be configurable in the future for the user (for example, maybe the user in some
point want to enter a random number) … for measure number and label we have to know position font size style
we need numbers."*

Research (findings only — ⛔ they do not know what is decided here):
`docs/research/measure-number-books-research.md` · `docs/research/measure-number-engines-research.md` ·
`docs/research/measure-number-industry-research.md`. The staff label's numbers from the same research went to
`docs/plans/staff-label-plan.md` §4.

## 0. What it is — and what it is not

- ⭐ **The printed number at the start of each system, above the top staff — except the first system.** It is
  Gould's rule word for word (p. 484: *"at the beginning of each system, ideally above the clef of the top
  stave"*; *"The first bar of a piece … is not labelled"*), and the default of LilyPond, MuseScore, Verovio,
  Sibelius and Dorico (engines §0, industry §0).
- ⛔ **It is NOT linear view's gutter number** (`rendering/GutterRenderer` — a frozen reading aid on the screen,
  Arial 11 px, not engraving). The two stay separate (his word); whether the gutter later shows the PRINTED
  number instead of the bar's index is his call (§7).
- ⛔ **It is NOT `Measure.number`.** That field is the bar's INDEX — renumbered on every insert (`measureOps`,
  `ScoreModel.insertMeasureAfter`) and the ADDRESS the whole editor finds a bar by (the registry, commands,
  `getSystemOpeningMeasureNumber`). Every standard keeps the bar's identity apart from the number printed on it,
  and the printed one is TEXT (MusicXML `number` token + `text`; MEI `@n` string + `<mNum>`; industry §0).

- ⭐ **It is EDITORIAL** (his word, 2026-12-30: *"barnumbers in my opinion is more an editorial thing so in
  rehersal the director and musicians can refer to that or the musicologist can identify something quickly"*).
  A fragment being sketched does not need it, *"or maybe a standard number for copying and know what bar is
  what"*: that WORKING number is the bar's index, shown on screen and never printed, as the gutter does today.

## 1. ⭐ ONE resolver answers "what number does this bar print?" — from day one

`printedMeasureNumber(score, index) → string | null` in the core (`engine/models/measureNumberOps`, principle 5).
⭐ A second question sits beside it: *does this bar SHOW its number?* The drawing asks both for each bar and never
asks "are bar numbers on?". Whether a bar OPENS A LINE is handed in by the caller: a figure or a bent staff may
have no system start, so the resolver never assumes a page. Everything that prints a bar number asks it; ⛔ nothing prints `measure.number`. Today it is only a rule:

- **the bar's position, counted from the first COMPLETE bar** — ⭐ a pickup that opens the score is not counted
  (Gould p. 484: *"The first complete bar (and not an up-beat) is bar 1"*; Stone p. 168; MuseScore excludes it).
  Our pickup is the first bar carrying `actualDurationOverride` shorter than its meter
  (`utils/measureCapacity`). ⚠️ Sibelius numbers it 0 and LilyPond shares 1 with the next bar — a row
  (`notCounted` ⭐ default / `zero`), and it never shows at a system start's first system anyway.
- `null` = the bar prints no number (a pickup under `notCounted`).

⭐ **Why build the resolver before anything is stored:** his future (*"the user … want to enter a random
number"*) then changes ONE function's inputs and no reader. It is the tempo / meter / clef lesson
(principle 6): the day the second value appears, everything already asks the right question.

## 2. The data — statements in `Score.layout`

⭐ **Decided by him, 2026-12-30**: saved in the JSON, in `layout`, beside the line breaks (*"if you think it should
go in layout we can do it"*). Absent = no numbers, so the examples do not change.

```ts
layout: { barNumbers: [ { show: 'systems' } ] }      // built now; no bar named = from the beginning
```

- ⭐ **Appearance, not music** (this plan said "content" until 2026-12-30). A fragment used twice has other
  numbers each time, so they belong to the USE, as line breaks do (`fragments-and-calligram-model.md` §5).
- ⭐ **A list of statements, ⛔ not one value for the whole score.** The display may change along the score (his
  example: every bar, then only system starts, then every 10), so a single `show` would really mean "from bar 1
  until the first change" (principle 6). It also keeps the open question of whole-score settings (page size,
  `justifyLastLine`) untouched: `layout` still holds positional statements only.
- `systems` = each system's first bar, except the first system. **Linear view** draws none; its gutter keeps its own.
- ⚠️ `ScoreLayout.breaks` is required today and `lineBreakOps` deletes the whole `layout` when the last break
  goes: both must learn that `layout` can hold bar numbers alone.

## 3. The FUTURE — ⛔ NOT built now, and nothing stored for it

*"it is something potential… probably we not doing ever but the door has to be open"*. Each would be one more
entry, naming its bar by `measureId` (⛔ never by number, ⛔ never "system 2": systems move) and holding from there on:

```ts
{ measureId, show: 'every' }   { measureId, show: { every: 10 } }   { measureId, startAt: 50 }
```

- **What the number IS and how it is SHOWN are independent statements.** The other numbering ones the editors
  have (industry §0, §3–§6): don't count this bar · a suffix run, *12a 12b* · free text instead of a number.
- The bars after a `startAt` count on from it by themselves: the resolver walks from the nearest earlier statement.
- **Fragments:** "continue from the item before" is one more INPUT to the resolver.
- **Staves whose barlines do not coincide:** Gould p. 484 says use rehearsal marks; an entry could name a staff.
- Every 5 or 10 bars: Stone's "customary", ⚠️ Gould says *"should be avoided"*.

## 4. Engraving — the NUMBERS (each a changeable ROW; ⭐ default = Gould unless he decides)

| | ⭐ `gould` (default) | alternatives |
|---|---|---|
| **staff** | the TOP staff only (p. 484) | Stone: also above the strings / piano / accompaniment (Later) |
| **horizontal** | the number's LEFT ink **flush with the staff's left end** — over the clef (p. 490, measured Δ −1 px) | MuseScore / Sibelius / Dorico: left at the initial barline (the same x here) · Verovio: centred on it · LilyPond: right edge AT the system's left edge, before the clef |
| **vertical** | ⚠️ **now 1.83 sp**, 0.4 over the clef (2026-12-30, Finale's; MuseScore's 2.0 stood a little far to his eye, and her 2.4 goes with larger figures). Baseline **2.4 sp** above the top line (p. 490), and never less than **0.55 sp** of white above the ink below it (the clef's top, measured) | MuseScore 2.0 sp + 0.5 sp min · Stone 2.0–2.2 sp · Verovio 1.35 sp fixed · LilyPond 1.0 sp padding on the skyline |
| **size** | ⚠️ **now ≈ 1.14 sp** (a 1.61 sp font, MuseScore's 8 pt): 1.65 was too big to his eye, and is a ratio on a small staff (books §6, correction); provisional until the editions are measured. Digit height **1.65 sp** (p. 490), staff-scaled with the top staff | Stone 1.4–1.5 sp · MuseScore 8 pt FIXED ≈ 1.6 sp · LilyPond ≈ 1.75 sp · Verovio 1.8 sp em |
| **style** | **italic**, unframed (p. 484: *"italic to differentiate bar numbers from roman-type page numbers"*) | LilyPond upright · frames: Stone prefers a rectangle to a circle |
| **face** | the WORDS face (`textFamily(style)`), as every text instruction | — |

- ⚠️ A DIGIT height is not a font size: the font size is the one whose figures come to 1.65 sp in the words
  face — read from the face's metrics, ⛔ never guessed. The size in points is stated nowhere (books §3).
- **What it clears is the CLEF** (`rendering/marks/measureNumberMark`): the number stands over the signs that open the
  line, and the marks above the music begin after them, so it needs no rung on the ladder. A TEMPO mark at the same
  bar stands BESIDE it, so whether one goes above the other (Stone p. 169 / Gould p. 520) does not arise.
  ⚠️ A number of four figures would reach over the first notes of a line with only a clef: not handled.
- **It PRINTS** (engraving, not an affordance) and takes NO horizontal room — nothing is cast off differently.
- The staff label (`staff-label-plan.md`) stands LEFT of the system; the number stands ABOVE the clef — they
  do not meet.

## 5. The switch — a row in the Score menu

**`Bar Numbers`**, checked when on, off by default. His call; provisional like the whole menu bar. ⭐ It adds or
removes ONLY the entry that names no bar, so switching off never erases a later statement such as `startAt: 50`.
It edits the score, so it is undoable: the command goes in its own `engine/commands/` module, the menu gets one row.

## 6. Steps — ⭐ one at a time

| Step | Scope | He sees |
|---|---|---|
| ✅ **S1** | The data (§2), the two questions (§1) with the pickup rule, save / load, undo. | nothing yet; tests only |
| ✅ **S2** | The drawing at each system start (§4), the PDF, and the menu row (§5). | numbers on and off |

## 7. Later — ⛔ not a queue

The statements of §3 and their UI · other staves (Stone) · a bar split
across systems in parentheses *(122)* (Gould p. 490) · 1st / 2nd endings (count through ⭐ vs a/b — Gould
p. 237) · multi-bar-rest ranges · selecting the number on the score + Properties (its own element module) ·
the tempo-mark order (§4) · the gutter showing the printed number · the bent staff's port-map row
(`bent-staff-plan.md` §5) · MusicXML / MEI import-export (`number` vs `text`, `@n` vs `<mNum>`).
