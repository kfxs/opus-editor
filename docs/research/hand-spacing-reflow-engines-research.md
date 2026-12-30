# Hand-made spacing after a line changes: what MuseScore, LilyPond and Verovio do

> **Findings only.** ⛔ Nothing here is a decision.
>
> The question: the user widened a bar, added space before a note, or moved a staff. Then the line breaks
> somewhere else and is stretched again. What happens to those values?
>
> Written 2026-12-30 from the clones on disk. No web, nothing was run or rendered: every behaviour below is
> READ from source, never observed.
> - **MuseScore** `~/dev/engine-sources/MuseScore` @ `929d1e9` (2026-08-18). `E/` = `src/engraving/`,
>   `HS` = `E/rendering/score/horizontalspacing.cpp`, `SL` = `E/rendering/score/systemlayout.cpp`.
> - **LilyPond** `~/dev/engine-sources/lilypond` @ `beedbfa` (2026-08-18).
> - **Verovio** `~/dev/engine-sources/verovio` @ `efff0bc` (2026-08-18).
> - **Ours**: the working tree of the same day, with the line break (P1) not yet committed.
>
> **sp** = staff space. **INFERRED** = worked out from the code, not stated by it. **UNKNOWN** = not
> established here. A default is one house style's number, not a law.
>
> Siblings: `line-break-engines-research.md` (the break itself), `spacing-model-research.md` (the duration
> laws), `vertical-spacing-research.md` (staff distances in the books). Sibelius, Dorico and Finale are
> covered by another report.

## 0. Synthesis

### 0.1 Side by side

| | MuseScore | ours today | LilyPond | Verovio |
|---|---|---|---|---|
| **bar made wider** | multiplier; the ratio to its neighbours **survives** (§2) | multiplier, but the growth is a **fixed amount** taken from the neighbours | a spacing section; its stretch survives (§6.1) | no such value found |
| **bar made narrower** | same multiplier; the ratio survives | the ratio survives too: a shrink lowers the bar's share (§2.4) | same | not found |
| **space before a note** | sp, **fixed**, handed back whole (§3) | sp, **fixed**, handed back whole | not found as a distance added on top (§6.1) | not found |
| **who pays for that space** | every note on the line | every bar on the line | | |
| **staff distance, one place** | a spacer owned by **a bar**; works on whatever system that bar is in (§5) | keyed by the bar that **opens** the system | keyed by the moment that **opens** the system (§6.1) | not found |
| **staff distance, everywhere** | a value on the staff | a value on the staff | staff properties (not studied) | `@spacing` on the staff definition |

### 0.2 What bears most on us

1. **The two engines agree on the space before a note.** MuseScore calls it "part of the segment width that
   will not be stretched during system justification" (`E/dom/segment.h:368`). So does ours.
2. **They differ on a widened bar.** On an emptier line MuseScore's bar grows with the line; ours keeps the
   same extra amount, so it looks relatively less wide. §2.3 has the numbers.
3. **We treat growth and shrink differently, MuseScore does not** (§2.4).
4. **MuseScore's spacer follows a bar that is IN the system, not the one that opens it.** A break that makes
   another bar open the system does not switch it off (§5.3).
5. **No break or lock command in MuseScore touches any of these values.** What does lose them is rebuilding
   bars: split, join and meter change drop the bar stretch and the note space, but keep the spacers (§4).

### 0.3 UNKNOWN

- How any of this looks on screen, and whether MuseScore's users find it right.
- Whether MuseScore MEANS to drop bar stretch on a meter change, or has just never handled it. The code says
  nothing about it.
- Whether a staff can be dragged directly in MuseScore to change its distance. Only the staff dialog, the
  plugin API and the spacers were found.
- What a part (an extracted score) does with these values after it has been made.
- LilyPond's and Verovio's vertical justification beyond the lines cited.

## 1. MuseScore: the spacing model

**The unit is the segment**, one rhythmic position across all staves. Each note or rest segment is a spring.

### 1.1 The order things enter

1. **Natural width** of each note segment (`HS:734-750`):
   `3.5 sp × durationStretch × userStretch × stretchReduction / spacingDensity`.
   `durationStretch = slope ^ log2(duration / quarter)`, slope 1.5 (`HS:809-816`; `E/style/styledef.cpp:270`).
   The product `durationStretch × userStretch` is stored on the segment (`HS:742`).
2. **Minimum distances**: a segment is pushed right if its ink would touch an earlier one. The push is shared
   by the note segments in between (`HS:385-405`).
3. **The user's space before the note** is added to its position (`HS:293-294`) and recorded on the PREVIOUS
   segment as width that does not stretch (`HS:309-312`).
4. **Minimum bar width**, 8 sp, by stretching that bar alone (`HS:1053-1090`; `styledef.cpp:176`).
5. **The line is filled or squeezed** (`SL:440-448`).

Bar stretch and note space are therefore both in the width used to decide where an automatic break falls
(`SL:211, 224`).

### 1.2 Sharing the surplus

`justifySystem` builds one list of springs for the WHOLE line, across bars (`HS:198-212`):

```cpp
double springConst = 1 / s.stretch();
double width = s.width() - s.widthOffset();
double preTension = width * springConst;
```

`stretchSegmentsToWidth` then finds one force for the line (`HS:1098-1116`). A spring moves only if the force
exceeds its pre-tension:

```cpp
double newWidth = force / spring2.springConst;
spring2.segment->setWidth(newWidth + spring2.segment->widthOffset());
```

In words: `width = force × durationStretch × userStretch + fixed part`.

- A segment at its natural width has a pre-tension of 3.5 sp, whatever its duration or its bar's stretch
  (INFERRED from the two formulas).
- A segment held wider by its ink has more. It waits until the others have caught up.
- Clefs, signatures, barlines and the gap before a bar's first note are not in the list, so they never
  stretch.

### 1.3 A line that is too long

Reached when the line cannot be broken any earlier, such as one bar wider than the line, or a system lock. `squeezeSystemToFit` (`HS:137-185`):

1. Reduces the duration space in steps of 33 % and the ink padding in steps of 20 %. Bar stretch still applies;
   the note space stays whole, since neither factor touches it (INFERRED, `HS:293, 309, 747`).
2. If that fails, multiplies every note segment's whole width: "give up and allow collisions" (`HS:162-184`).
   Only here is the user's space scaled down (INFERRED).

## 2. MuseScore: bar stretch

### 2.1 How it is stored and set

- One number per bar, default 1.0: `Measure::m_userStretch` (`E/dom/measure.h:431`; `measure.cpp:202`).
  In the file it is `stretch` (`E/dom/property.cpp:255`), written once per bar, not per staff
  (`E/rw/write/measurewrite.cpp:58, 78`).
- **Commands**: `}` adds 0.1, `{` takes 0.1 (`src/app/configs/data/shortcuts.xml:396-401`;
  `src/notationscene/internal/notationactioncontroller.cpp:68, 500-501`). They need a range selection and add
  the same 0.1 to each bar (`E/editing/editstretch.cpp:32-54`).
- **Properties**: "Measure width", in %, 0 to 1000 (`HorizontalSpacingSection.qml:64-86`).
- **Limits**: 0.1 to 10, applied during layout (`HS:739`), not to the stored number.
- Ignored in the float view (`measure.cpp:3271-3274`).

### 2.2 Does the ratio survive? Yes

Every spring on the line gets the same force, and `userStretch` multiplies it. So the music of a bar at 1.5 is
1.5 times that of an equal plain bar, however empty the line (INFERRED from §1.2). Two limits:

- **It is the MUSIC's width, not the bar's.** The clef, the barline and the first gap stay fixed.
- **It holds once no segment is held by its ink.** On a tight line a shrunk bar may be stuck at its ink or at
  the 8 sp minimum, and look less narrow than asked. The emptier the line, the closer to the exact ratio.

A bar alone on its line shows no effect: the factor cancels out (INFERRED). Ours is the same.

### 2.3 Worked example

Worked out from the formulas; nothing was run. The line is 100 sp. Every bar has four quarter notes, so
14 sp of music. Fixed parts are assumed: 8 sp in the first bar, 1.5 sp in each other. Bar 1 is stretched 1.5.

**Before the break**: five bars. **After it**: a break leaves bars 1 and 2 alone.

| | natural length | force | bar 1 music | each plain bar | ratio | difference |
|---|---|---|---|---|---|---|
| MuseScore, 5 bars | 91 sp | 86 / 22 = 3.91 | 23.5 | 15.6 | **1.50** | 7.8 |
| MuseScore, 2 bars | 44.5 sp | 90.5 / 10 = 9.05 | 54.3 | 36.2 | **1.50** | 18.1 |
| ours, 5 bars | | | 24.2 | 15.5 | 1.57 | 8.8 |
| ours, 2 bars | | | 52.3 | 38.3 | **1.37** | 14.0 |

- Force = (100 − fixed parts) / (sum of the stretches). For five bars: (100 − 14) / (4 × 1.5 + 16 × 1).
- **Ours** by `distributeLineWidths`: equal bars share the line (17.2 or 45.25 sp of music each). Bar 1 then
  adds a fixed 14 × 0.5 = 7 sp, taken from the others.
- So our bar 1 is a little WIDER than MuseScore's on the full line and narrower on the empty one.

### 2.4 Where ours already behaves like MuseScore

| | what changes | on an emptier line |
|---|---|---|
| our bar, stretch **under** 1 | `naturalWidth` falls, so its share falls (`src/engine/layout/MeasureLayout.ts:487-496`) | the ratio survives (INFERRED) |
| our bar, stretch **over** 1 | `naturalWidth` is unchanged; `growthOf` is added after (`MeasureLayout.ts`, step 2 of `distributeLineWidths`) | the extra amount survives, the ratio does not |

The code says the difference is on purpose: "A SHRINK lowers the bar's claim on the line; a GROWTH takes room
from its neighbours" (`MeasureLayout.ts:441`).

## 3. MuseScore: space before a note

### 3.1 What it is

- `Segment::m_extraLeadingSpace`, in sp, default 0 (`E/dom/segment.h:366`; `segment.cpp:1169-1170`). It belongs
  to the rhythmic position, so all voices and staves move together. Ours is the same.
- **Set by** dragging a note sideways, never below 0 (`E/dom/note.cpp:2958-2978`); by Shift+drag of a note in
  edit mode or of a rest, with no such floor (`note.cpp:2826-2829`; `rest.cpp:149-153`); or by "Leading space"
  in Properties.
- **There is no trailing space.** Readers for old files still name `trailingSpace`, and one marks it
  "obsolete" (`E/rw/read400/tread.cpp:3533`). No current property has that name.

### 3.2 It does not scale

It is left out of the spring and added back whole (§1.2). Bar stretch does not multiply it either: the width
offset is added after the multiplication (`HS:1113-1114`).

Same example as §2.3, no bar stretched, 2 sp added before beat 3 of bar 1:

| | gap before beat 3 | the other gaps |
|---|---|---|
| 5 bars, nothing added | 4.30 | 4.30 |
| 5 bars, 2 sp added | **6.20** | 4.20 |
| 2 bars, nothing added | 11.31 | 11.31 |
| 2 bars, 2 sp added | **13.06** | 11.06 |

The difference is 2 sp on both lines. It looks smaller on the empty one: 1.48 times its neighbours, then 1.18.

### 3.3 What it does to the neighbours

- **On a stretched line, every note on the line pays**, in proportion to its stretch, in all bars. No single
  neighbour pays (INFERRED from the one force).
- **Before the line is stretched, only the next segment pays.** The note moves but the running position does not
  (`HS:293-294, 319`), so the following gap shrinks until its ink stops it, and only then does the line get
  longer (INFERRED). A small space may therefore not change where the automatic break falls. Ours always counts
  it in full (`measureUserSpacePx`).
- **Before a bar's first note**, it widens the barline's segment, which is not a spring, so it is fixed there too
  (INFERRED, `HS:1151-1153`).
- A negative space cannot take more than the previous segment's natural width (`HS:311`).

Ours caps the total at 60 % of the line (`USER_SPACE_LINE_FRACTION`). No such cap was found in MuseScore.

## 4. MuseScore: what discards the values

| action | bar stretch | note space | spacers |
|---|---|---|---|
| add or remove a line break, or a system lock | kept | kept | kept |
| Reset layout stretch | **to 1.0**, selection or whole score | kept | kept |
| Reset shapes and positions | kept | **to 0**, on the selected items | kept |
| Reset to default layout | **to 1.0** | **to 0** | **removed** |
| delete a note (it becomes a rest) | kept | kept | kept |
| delete a range, or overwrite with a longer note | kept | **lost** where the position no longer has anything | kept |
| copy and paste a range | not copied | not pasted | not copied |
| delete the bar | lost | lost | lost |
| **split or join bars** | **lost** | **lost** | **kept** |
| **change the time signature** | **lost** up to the next signature | **lost** there | **kept** |

- **Breaks and locks**: no line in `cmdToggleLayoutBreak` (`E/editing/cmd.cpp:1737-1871`) or
  `E/editing/editsystemlocks.cpp` mentions these values.
- **Resets**: `editstretch.cpp:56-85`; `E/dom/engravingitem.cpp:406-414` with `note.cpp:2411-2418`;
  `E/editing/reset.cpp:93-226, 259-294`. The reset reaches the segment because a note hands an unknown
  property to its parent (`engravingitem.cpp:1211-1214`).
- **Notes**: a single deleted chord is replaced by a rest in the same segment (`E/editing/edit.cpp:1157-1172`).
  Elsewhere an empty segment is removed, and its space with it (`edit.cpp:2662-2666, 4764-4770`).
- **Split, join, meter**: all three make NEW bars and pour the music in (`E/editing/splitjoinmeasure.cpp:97-164,
  252-305`; `E/editing/edittimesig.cpp:204-235`). The backup that carries things across, `E/dom/range.cpp`,
  saves breaks and spacers (`:1237-1276, 1332-1393`). It never mentions `userStretch` or `leadingSpace`, so both
  start from their defaults (INFERRED).
- A spacer is put back by the time of its bar's MIDDLE (`range.cpp:1344, 1384`), a break by its bar's end.
- Setting the signature that is already there rebuilds nothing (`edittimesig.cpp:514-547`).
- **Copied ranges** hold staves and segments, no bar properties (`E/rw/write/writer.cpp:319-344`), so bar stretch
  and spacers stay behind (INFERRED).
- **Paste**: the copied text does contain the space (`E/rw/write/twrite.cpp:3746`), but the paste reader has no
  case for it (`E/rw/read500/read500.cpp:356` onward) (INFERRED).
- **Multimeasure rests** are bars of their own with their own stretch: the command walks them
  (`editstretch.cpp:40`), and nothing copies the stretch of the bars inside (`mmrestlayout.cpp:181-219`)
  (INFERRED).

**Ours**: a meter change captures and restores the note spaces by time, where a column still starts there
(`src/engine/models/rebarOps.ts:1266-1323`). The bar stretch stays because the bar keeps its id
(`docs/plans/bar-width-plan.md` §1). We keep more than MuseScore here.

## 5. MuseScore: staff and system distance

### 5.1 Who owns what

| value | owner | reach |
|---|---|---|
| spacer up, down, fixed | **one bar, on one staff** (`E/dom/measure.h:104-107, 131-132`) | the system that bar is in |
| "Extra distance above staff" | the **staff** (`E/dom/staff.h:284`; `editstaff.ui:1097`) | every system |
| default distances | the style | the whole score |
| a value stored on a **system** | none found; systems are emptied and refilled at each layout (`SL:566-577`) | |

- **Spacer**: in sp. A drag stops at 2 sp (`E/dom/spacer.cpp:79-94`). A bar holds one up and one down per staff;
  "fixed" takes the place of "down" (`E/dom/measure.cpp:868-879`).

### 5.2 How they act

Between two staves of a system (`SL:2250-2301`):

1. Start from the style's distance and ADD the lower staff's own extra distance (`:2257`).
2. Go through **all the bars of the system**. Up and down spacers are minimums, and the largest wins. The first
   fixed one replaces the result and ends the search:

   ```cpp
   if (sp->spacerType() == SpacerType::FIXED) {
       dist = staff->staffHeight(m->tick()) + sp->absoluteGap();
       fixedSpace = true;
       break;
   ```
3. Without a fixed spacer, the ink may still push the staves apart (`:2279-2301`).

**Between systems** (`SL:2453-2542`) the same rules apply, with down or fixed spacers under the upper system's last
staff and up spacers over the lower system's first staff. The staff's own distance is a minimum there, not an
addition (`:2502`).

**Filling the page**: vertical spreading is on by default (`styledef.cpp:95`). An up or down spacer only sets the
starting gap, which may still grow. A fixed one never does (`E/rendering/score/verticalgapdata.cpp:45-53, 154-158`).

### 5.3 When the breaks move

- **The spacer goes where its bar goes** and acts on the system that now holds it, whichever bar opens it
  (INFERRED from the loop over all bars).
- If the bar moves away, the old system falls back to the automatic distance.
- If two bars with spacers meet on one system, the larger wins; a fixed one beats both.

Example: bars 5 to 8 are one system, and a break is added after bar 6.

| | bars 5–6 | bars 7–8 |
|---|---|---|
| MuseScore, spacer on bar 7 | automatic | **keeps it** |
| MuseScore, spacer on bar 5 | **keeps it** | automatic |
| ours, set on that system (key: bar 5) | **keeps it** | the staff's own value, or 0 |

The clear difference is a break that makes an EARLIER bar open the system. With a break after bar 3, bar 4 opens
it and bar 5 is inside: a MuseScore spacer on bar 5 still works. Our value waits unused, because bar 4 opens the system now
(`src/engine/models/engravingOverrides.ts:551-585`).

## 6. LilyPond and Verovio

### 6.1 LilyPond

- **A stretch over a passage**: `\newSpacingSection` with `spacing-increment` starts at a musical moment and lasts
  until the next section (`Documentation/en/notation/spacing.itely:3108-3155`). It does not depend on the breaks.
  - Both the ideal width and the stretchability of each spring are proportional to the increment
    (`lily/spacing-basic.cc:151-161`; `lily/spacing-options.cc:95-105`), and one force acts on the line
    (`lily/spring.cc:219-237`). So a widened passage takes proportionally more of the surplus, as in MuseScore
    (INFERRED). The total ratio is not exact, because the notehead's width is then added
    (`lily/note-spacing.cc:77`).
- **Extra width on one object**: `extra-spacing-width` makes its box larger for spacing only
  (`spacing.itely:3462-3480`; `lily/separation-item.cc:166-169`). That raises a MINIMUM distance. A stretched
  spring already longer than the minimum does not change (`spring.cc:236`), so on an emptier line the extra
  **disappears** (INFERRED). It is the opposite of MuseScore's note space.
- **Fixed gaps** do exist, but after a clef, signature or barline: `fixed-space`
  (`scm/define-grob-properties.scm:1185-1187`; `lily/staff-spacing.cc:169-173, 200`).
- **Staff distance for one system**: `line-break-system-details` with `alignment-distances`
  (`spacing.itely:2738-2810`). It is read from the system's LEFT edge only
  (`get_property (sp->get_bound (LEFT), ...)`, `lily/page-layout-problem.cc:1168-1171`). If another moment opens the
  system, the value is not read (INFERRED). **This is the same rule as ours.**

### 6.2 Verovio

- **Lines are stretched by one factor**: every position between a bar's barlines is multiplied by it
  (`src/justifyfunctor.cpp:44-52, 114-115`). There are no springs and no fixed part inside a bar. Any extra space
  already in those positions would scale with the line.
- **No user value for a bar's width or the space before a note was found.** Horizontal spacing is set by global
  options (`src/options.cpp:1508-1514`). `@ho` moves an object only when it is drawn (`src/view.cpp:136-150`), so
  it changes no spacing and does not scale. `@width` was found on a multiple rest, as a minimum
  (`src/adjustxposfunctor.cpp:280-287`).
- **Staff distance** is `@spacing` on the staff definition, or `@spacing.staff` on the score definition
  (`src/verticalaligner.cpp:578-616`). It is not tied to one system.

## 7. What does not transfer

1. **The exact ratio comes from MuseScore's one list of springs.** It spreads the surplus over NOTES across the
   whole line, and a bar's width is only the sum. We decide BAR widths first and space the notes inside
   afterwards. Its formula cannot be pasted in; only the outcome can be compared.
2. **MuseScore has no idea of who pays.** Everyone does. We take growth from empty bars first, then from bars with
   music, down to their ink (`docs/plans/bar-width-plan.md` §1.5). A pure ratio would drop that order.
3. **In MuseScore a widened bar can push another off the line**, because its stretched width is what the overflow
   test sees (INFERRED, `SL:211, 224`). We squeeze the neighbours first and wrap only when they are at their floors.
4. **We drag the barline and MuseScore does not.** It adds 0.1 or takes a typed percentage, so it never has to keep
   a barline under the pointer. Our fixed transfer is tied to that gesture (`barWidthRoom`).
5. **Dense lines differ.** MuseScore's squeeze is for lines that cannot be broken; ours also runs beside a grown bar.
6. **The duration laws differ**: 1.5 per doubling there, √2 here. This changes the widths but not the answers above.

**What does transfer, because it does not depend on the spring model:** the note space as a fixed distance (both
already agree), and which bar owns a staff distance.
