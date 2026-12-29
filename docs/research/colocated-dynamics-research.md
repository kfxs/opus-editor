# Two dynamic / expression marks on ONE note — side by side, or stacked?

> **2026-12-29.** One agent, read-only survey. The question (his): when a dynamic `p` and a separate
> expression word `dolce` (or two expression words) are attached to the same note on the same staff,
> do the engines and the books put them **side by side** (`p dolce` on one line) or **stacked**
> (one above the other)? Who decides the order, and does adding the second ever move the first?
> Context: we currently put the second to the RIGHT of the first on one row (we stopped centring the
> whole row on the note, which had moved the first mark ~100 px).
>
> **Sources.** The three engine clones at `~/dev/engine-sources/` (MuseScore `main` @ `929d1e9`,
> LilyPond `master` @ `beedbfa`, Verovio `develop` @ `efff0bc` — `reference/README.md`), the MusicXML
> 4.0 XSD shipped inside MuseScore, and the four treatises in `reference/`. Every book page below was
> found by grepping the `.txt` and then **read on the scan** (110 dpi; Gould p. 495 also at 400 dpi).
> Gould PDF page = printed + 20; Stone is 2-up (printed 18–19 = PDF 20, 32–33 = PDF 27).
> ⛔ No web search. ⛔ No engine was RUN — every engine claim is read from source, file:line given.
>
> **Two cases, kept apart throughout:**
> - **(a) ONE item** that holds a dynamic *and* words — `p dolce` typed as a single mark.
> - **(b) TWO items** at the same beat — a dynamic, and a separate expression/text object.
>
> On paper the two can look identical; what differs is who places the words and whether the
> dynamic's own anchor survives.

---

## 0. Synthesis

### 0.1 What every source that speaks agrees on

1. **The dynamic keeps its anchor; the words fit around it.** No source moves the dynamic sideways
   because words were added.
   - Gould p. 107: *"Place a dynamic exactly under the first note to which it refers, and fit in
     sub. around the dynamic: usually to the right, so that the placing of the new dynamic is not
     ambiguous."*
   - Stone p. 19: *"If the abbreviation sub. is used, it should follow the dynamic indication rather
     than precede it, so that the new dynamic level will appear precisely where it is to begin."*
   - MuseScore, both cases: the dynamic glyph stays centred on the notehead (case (a)
     `computeCustomTextOffset`; case (b) only the Expression moves) — §2.
   - LilyPond: the documentation treats "a centred whole item" as the *problem* to work around for
     `sempre pp` / `mf espress.` (§3.3).
2. **Words that belong to the dynamic read on the same line, after it**, as long as nothing else
   is in the way. Gould p. 495 (a) `f feroce, in rilievo`; p. 494 `p dolce e molto express.`;
   p. 434 `f con passione`, `p sub., breathy`; p. 468 `p dolce` (choral, both staves);
   p. 107 `p cresc. poco a poco`, `p sub.`, `ff sub.`; Stone p. 33: expression *"directly related to
   a dynamic degree (p subito; sempre mf; ff marc.; etc.): below the staff **along with** the
   dynamic indication."* MusicXML defines the same default for one `<direction>`: its parts
   *"follow one another in sequence visually"* (§5).

### 0.2 Where they differ

| | side by side | stacked | the first moves? |
|---|---|---|---|
| **Gould** (books) | ✅ the default: expression *"after dynamics"* (p. 495 (a)) | only when a **hairpin** takes the space right of the dynamic: hairpin level with the dynamic, *"place the expression mark below"* (p. 495 (b)); above the stave the expression goes under the technical instruction (p. 495 (c)) | no (p. 107) |
| **Stone** | ✅ dynamic-related words *"along with"* the dynamic (p. 33), `p sub.` after (p. 19) | — he sends words *not* related to the dynamic (*grazioso, marcato, heavy*) to the **other side**: *"preferably above the staff"* (p. 33), so they never share a side with the dynamic | no (p. 19) |
| **MuseScore 4** | ✅ (b) Dynamic + Expression on the same segment/track/side: the Expression is **shifted horizontally to just right of the dynamic** (gap 0.2 sp after an `f`, else 0.5 sp) — `tlayout.cpp:1984–2009`. (a) one Dynamic with extra text: the text hangs off, the glyph stays centred | — two Expressions on one note are **not** separated at all (same-type text ignores itself in the skyline, `autoplace.cpp:410–418`) — read from source: they would overlap | horizontally no; **vertically yes** — the snapped chain dynamic+expression+hairpin is aligned to its outermost member's height (`alignmentlayout.cpp:94–123`) |
| **LilyPond** | (a) only, via one markup (`\markup { \dynamic p \italic dolce }` or `make-dynamic-script`) | ✅ (b) `c\p _\markup{dolce}`: the TextScript (outside-staff-priority **450**) is placed **outside** the dynamics line (priority **250**) wherever their x-extents overlap — i.e. `dolce` **below** `p` | no: `p` stays centred; `dolce` is left-aligned at the notehead |
| **Verovio** | (a) one `<dynam>p dolce</dynam>` is drawn as one string, **centred as a whole** (with `@startid`) — so here the `p` is NOT on the note | ✅ (b) `<dynam>` + `<dir>` at one note: DYNAM is placed before DIR, and the dir is pushed out past any box it overlaps → `dir` **outside** (below) the dynam | (b) no. (a) yes — the whole string is centred, so the `p` sits left of the note |

### 0.3 Who decides the ORDER

- **Books:** dynamic first (leftmost / nearest the staff), expression after it — Gould p. 495
  *"after dynamics"*; above the stave, *"after any technical instructions"*, which the plate draws as
  the technique on top and the expression under it, both starting at the same x (p. 495 (c)).
  For **combined technical instructions** Gould's stacking is a different rule: the list must not
  *appear to start with later notes*, so it is *"stacked above the first note"* or started over a
  previous rest (p. 493) — that is the technique-text rule, not a dynamics rule.
- **MuseScore:** by TYPE, not by the order you entered them: all Dynamics of a system are laid out
  before all Expressions (`systemlayout.cpp:1045–1058`), so the dynamic is always the left one.
  Within one type, segment storage order = insertion order (`segment.cpp:721ff.` `push_back`).
- **LilyPond:** by `outside-staff-priority` (lower = nearer the staff); equal priorities are ordered
  by left edge, then *"the one encountered first will be placed closer to the staff"*
  (`axis-group-interface.cc:841–847`; `Documentation/en/learning/tweaks.itely:2172–2175`).
- **Verovio:** by element CLASS in a fixed pass order — DYNAM (`adjustfloatingpositionerfunctor.cpp:202`)
  before DIR (`:226`).

### 0.4 UNKNOWN

- **Two expression WORDS at one note** (`dolce` + `cantabile` as two items, no dynamic): no book
  speaks to it. Gould's only stacked words are a technique instruction over an expression (p. 495
  (c)) and a comma-joined technique list (p. 493). The engines differ (MuseScore overlaps them,
  LilyPond/Verovio stack them by their generic collision pass) — there is no *engraving* source.
- **Two DYNAMICS at one note** on one side: no source. (MuseScore's skyline makes dynamics ignore
  each other, `autoplace.cpp:406–408`.)
- Whether Gould's `f feroce, in rilievo` is "one item" or "two items" is not a question a printed
  page can answer: the book shows the ink, not the data model.
- Gould gives **no gap** between dynamic and words in prose; only MuseScore states one
  (0.2 / 0.5 sp, scaled — `expression.cpp:73–84`). An engraving NUMBER, not a blocker.
- Stone/Ross/G&L on a hairpin *starting* on the same note as `p dolce`: Gould alone (p. 495 (b)).

---

## 1. The books

### 1.1 Gould, *Behind Bars* (all read on the scan)

**p. 495, *Expression marks*** (PDF 515) — the one paragraph that answers the question directly:

> *"Where room allows, place expression marks below the stave, after dynamics (a). When a hairpin
> immediately follows a dynamic, align the hairpin with the dynamic, and place the expression mark
> below (b). Where space below the stave is limited, move expression marks above the stave, after any
> technical instructions (c)."* … *"A braced part (keyboard and harp) places expression marks that
> apply to both hands between the staves, after dynamics."*

The three plates, read at 400 dpi:
- **(a)** `f` centred under the first note, `feroce, in rilievo` on the **same baseline**
  immediately to its right. Side by side.
- **(b)** `f` under the first note, a `<` `>` pair level with it, and `espress.` on a **second line
  below**, starting roughly where the hairpin starts. The hairpin wins the line; the words stack
  outward.
- **(c)** above the stave: `1. solo, con sord.` (roman, technique) on top, `con eleganza` (italic,
  expression) **under it, nearer the stave**, both left-aligned at the first note; the `f<>` stays
  below the stave.

So *"after"* means **to the right on the dynamic's line** when that line is free, and **one line
further out** when a hairpin occupies it. In (c) it means **below the technique text** in the stack.

**p. 107, *Sudden dynamic changes*** (PDF 127):
> *"Place a dynamic exactly under the first note to which it refers, and fit in sub. around the
> dynamic: usually to the right, so that the placing of the new dynamic is not ambiguous. When a rest
> precedes the dynamic, sub. may also precede the dynamic"* — plates `f … p sub.` ✓, `f … sub. p` ✓
> (rest before), `f … sub. p` ✗ *"ambiguous starting point for p"*.

Same page, interim dynamics plate: `p cresc. poco a poco` on one line.

**p. 106, *Qualifying dynamic change*** (PDF 126) — words with a HAIRPIN, the nearest analogue to
case (b) p. 495: *"Qualifying text should be placed above or below a hairpin — to place text inside a
hairpin obscures the text or opens up the hairpin too much"*; and *"Qualifying text occurring before
or after a hairpin is ambiguous as it appears to refer to the starting or finishing dynamic"* —
plate marked **incorrect**: `p poco< molto>`. (I.e. words placed right after a dynamic are READ as
belonging to that dynamic — which is why `p dolce` on one line works.)

**p. 494** (PDF 514), *simile* plate: `p dolce e molto express.` — one line, under the first note.

**p. 434, *Placing dynamics, expression marks and technical instructions*** (vocal, PDF 454):
*"Dynamics, expression marks and verbal instructions go above the stave"* — plate: `f con passione`
then hairpins on the same line; `p sub., breathy`; `nat., molto vib.` — all single lines.

**p. 468, *Two-stave SATB layout*** (PDF 488): *"Place dynamics and expression marks above the treble
stave and below the bass stave"* — plate: `p dolce` on one line on both staves (the tempo
`Moderato` above it, a different kind).

**p. 493** (PDF 513), technique text, for comparison with our technique stack: *"In order for
combined instructions to be seen to apply to the first affected note, and not appear to start with
later notes (c), they must either be stacked above the first note (a) or start over a previous rest
(b)"* — plate (a) `unis., arco` / `poco sul pont.` as two left-aligned lines; (c) ✗ one long line
running past later notes. ⚠️ This is about technical instructions, and the trigger is *length
running into later notes*, not "two marks at one beat".

**pp. 101–105** (dynamics chapter): no sentence on a dynamic plus a separate expression word.
p. 104 has the hairpin yielding to the dynamic (*"the hairpin starts later and finishes earlier, so
that the dynamic centres on the notehead"*) — same direction: the dynamic keeps its anchor.

### 1.2 Stone, *Music Notation in the Twentieth Century* (read on the scan)

**pp. 32–33** (PDF 27), *Placement of Dynamics and Other Verbal Indications*, *C. Playing
Instructions, 1. Expressive*:
> *"Directly related to a dynamic degree (p subito; sempre mf; ff marc.; etc.): below the staff along
> with the dynamic indication.*
> *Not directly related to the dynamics (grazioso, marcato, heavy, scorrevole, mit Humor, etc.):
> preferably above the staff."*

⭐ Stone is the one source that **separates by meaning**: a word that modifies the dynamic shares
its line; a free expression word goes to the opposite side of the staff. So under Stone, `p` +
`grazioso` are not co-located at all; `p` + `subito` are, on one line.

**p. 19** (PDF 20), *F. Subito changes*: *"If the abbreviation sub. is used, it should follow the
dynamic indication rather than precede it, so that the new dynamic level will appear precisely
where it is to begin"* — plate `mf< p sub.` ✓, `mf< sub. p` ✗.

### 1.3 Ross, *The Art of Music Engraving*

pp. 186–188 (dynamics): nothing on a dynamic plus an expression word at one note. Only the hairpin
rules — *"A term should not be hidden inside a wedge"*, *"A term should be placed above or below a
sign"*, *"A mark should be aligned horizontally with a sign"* (p. 188). Same direction as Gould
p. 106 / p. 495 (b): a hairpin stays on the dynamic's line, words go above/below it. (Grep only — the
pages carry no co-located `p dolce` example.) His only "mark with an expression" passage is about
TEMPO marks (`Moderately, with expression`, p. A-46): side by side, or the words in parentheses.

### 1.4 Gerou & Lusk, *Essential Dictionary*

Dynamics pp. 60–65: **nothing** on dynamic + words. *"Musical elements should not be placed within
the opening of the signs"* (hairpins, p. 61). Their "with expression marks" entry is again TEMPO
(`Presto con brio`, `Slowly, with much emotion` — one line).

---

## 2. MuseScore 4

The model has two separate item types — `Dynamic` and `Expression` (italic text style, default
**below**, **left**-aligned: `styledef.cpp:1195–1207`) — plus generic `StaffText`.

### 2.1 Case (b): a Dynamic and an Expression on the same note → side by side, expression moves

`TLayout::layoutExpression`, `src/engraving/rendering/score/tlayout.cpp:1937–2009`:

```cpp
Dynamic* dynamic = toDynamic(segment->findAnnotation(ElementType::DYNAMIC, item->track(), item->track()));
...
if (!dynamic || dynamic->placeAbove() != item->placeAbove() || dynamic->voiceAssignment() != item->voiceAssignment()
    || !dynamic->visible()) {
    Autoplace::autoplaceSegmentElement(item, ldata);
    return;
}
// If there is a dynamic on same segment and track make space for it horizontally
double padding = item->computeDynamicExpressionDistance(dynamic);
double dynamicRight = dynamic->shape().translate(dynamic->pos()).right();
double expressionLeft = ldata->bbox().translated(item->pos()).left();
double difference = expressionLeft - dynamicRight - padding;
ldata->moveX(-difference);
if (item->snapToDynamics()) {
    ldata->connectItemSnappedBefore(dynamic);
}
```

- Only the **Expression** is moved; the dynamic was already laid out (dynamics are laid out first,
  `systemlayout.cpp:1045–1058`).
- The gap: `Expression::computeDynamicExpressionDistance`, `dom/expression.cpp:73–84` — *"We are
  essentially faking the kerning behaviour of dynamic VS expression text"*: **0.2 sp** if the dynamic
  ends in an `f`, else **0.5 sp**, times `0.5 × (dynamic symbolScale + expression size/10)`.
- `snapToDynamics` defaults **true** (`styledef.cpp:812`); snapped, the pair drags together
  (`dom/dynamichairpingroup.cpp:212–223`) and resets together (`dom/dynamic.cpp:416–420`,
  `dom/expression.cpp:180–188`).
- Vertically, the two are made to ignore each other when on the same segment
  (`autoplace.cpp:420–424`: *"Dynamics and expressions should ignore each other if on the same
  segment"*), so they share one baseline; then `AlignmentLayout::alignItemsWithTheirSnappingChain`
  (`alignmentlayout.cpp:94–123`) moves every member of the chain (dynamic → expression → hairpin) to
  the **outermost** member's optical-centre y. ⇒ The dynamic **can move vertically** if the
  expression needed to sit further out; it never moves horizontally.
- If no dynamic matches (different side, voice, or invisible), the Expression is placed on its own:
  left-aligned at the note, stacked by the skyline like any text.

### 2.2 Case (a): one Dynamic carrying words (`mf espress.`) → glyph stays on the note

`DynamicsLayout::layoutDynamic`, `rendering/score/dynamicslayout.cpp:36–43`:
*"If the dynamic contains custom text, keep it aligned"* → `computeCustomTextOffset`
(`:100–131`) lays out a reference Dynamic holding only the bare glyph, finds that fragment in the
real text, and shifts by the difference — so the `mf` glyph stays centred on the notehead (with its
SMuFL optical centre, `:88–97`) and the words hang off to the side they were typed on. Default
`centerOnNotehead = true` (`styledef.cpp:813`).

### 2.3 Two Expressions (or two Dynamics) on one note

`Autoplace::itemsShouldIgnoreEachOther`, `autoplace.cpp:406–418`: dynamics ignore dynamics and
hairpins; and for the same type, *"Items of same type should ignore each other in most cases"* —
`DYNAMIC`, `EXPRESSION`, `STICKING` are in the ignore set. So two Expressions are **not separated**
by autoplace; both would snap right of the same dynamic, or both sit at the note. Read from source,
not run. By contrast two **StaffText** items (not in the set) do collide in the skyline and stack
vertically (staff text is laid out after dynamics/expressions, `systemlayout.cpp` ~1362).

### 2.4 MusicXML import

`importmusicxmlpass2.cpp`: a `<direction>` holding `<words>` + `<dynamics>` is **split** into a
separate Expression (when the words are italic, below, no metronome: `:3594`) and a Dynamic
(`:3711ff.`) — i.e. MuseScore turns case-(a)-in-the-file into case (b), and §2.1 puts them back
side by side.

---

## 3. LilyPond

### 3.1 Case (b): `c4\p _\markup { \italic dolce }` → stacked, dynamic nearer the staff

- `DynamicText` lives in a `DynamicLineSpanner` with **outside-staff-priority 250**
  (`scm/define-grobs.scm:1408`); it is centred on the main noteheads: `self-alignment-X CENTER`,
  `parent-alignment-X CENTER`, `X-align-on-main-noteheads #t` (`:1442–1449`).
- `TextScript`: **outside-staff-priority 450**, `direction DOWN`, `self-alignment-X #f`,
  `parent-alignment-X #f` (`:3810–3819`). With both #f, `Self_alignment_interface::aligned_on_parent`
  adds nothing (`lily/self-alignment-interface.cc:150–175`), so the text's origin (its left edge)
  sits at the notehead's left — **left-aligned at the note**.
- Placement order: *"The outside-staff objects are taken one by one, beginning with the object with
  the lowest outside-staff-priority, and placed so that they do not collide with any objects that
  have already been placed … If two objects have the same outside-staff-priority the one encountered
  first will be placed closer to the staff"* (`Documentation/en/learning/tweaks.itely:2166–2175`;
  code `lily/axis-group-interface.cc:841–847`, sorted by priority then left edge).
- ⇒ `p` (centred) and `dolce` (left at the head) overlap in x, so `dolce` is pushed **outside**
  the dynamics line: **stacked, `dolce` below `p`**. Two TextScripts on one note likewise stack, the
  first-encountered nearer the staff. The `p` does not move.
- The two lines are *coupled horizontally* through the `DynamicLineSpanner` only among dynamics
  and hairpins (`Documentation/snippets/breaking-horizontal-alignment-of-dynamics-and-textscripts.ly`).

### 3.2 Case (a): one markup → one line

`Documentation/en/notation/expressive.itely:768–848`, *New dynamic marks*: `moltoF = \markup { molto
\dynamic f }` (a TextScript), or `make-dynamic-script` (a DynamicText) — *"Using
make-dynamic-script instead of an ordinary markup ensures vertical alignment of markup objects and
hairpins that are attached to the same note head."* Snippets
`combining-dynamics-with-markup-texts{,-2}.ly`: `più f` / `p subito` as one object.

### 3.3 …and centring the whole item is a known DEFECT, hand-corrected

`expressive.itely:832–833` builds `mfEspress = \markup { \center-align \line { \hspace #3.7 mf
\normal-text \italic espress. } }` — the `\hspace #3.7` exists only to push the centred whole back
so the `mf` sits on the note. The snippet
`Documentation/snippets/horizontally-aligning-custom-dynamics-like--pi--f-.ly` says it outright:
*"Since dynamics are usually centered under the note, the \pp would be displayed way after the note
it applies to. To correctly align the "sempre pp" horizontally so that it is aligned as if it were
only the \pp, there are several approaches"* — six manual workarounds, each with a stated drawback.
⇒ LilyPond agrees the target is "dynamic on the note", and has **no automatic** way to get it for
case (a).

---

## 4. Verovio

### 4.1 Case (b): `<dynam>` + `<dir>` at the same note → stacked

- Horizontal: a `<dynam>` is centred with `@startid`, left-aligned with `@tstamp`
  (`src/view_control.cpp:1852–1857`); a `<dir>` is *"left aligned by default (with both @tstamp and
  @startid)"* (`:1774–1775`); both anchored at the note's centre x (`start x + radius`).
- Vertical: `AdjustFloatingPositionersFunctor::VisitSystem` processes classes in a fixed order —
  DYNAM (`src/adjustfloatingpositionerfunctor.cpp:202`), HAIRPIN, then much later DIR (`:226`). Each
  positioner is moved past every already-placed box it overlaps horizontally (`:137–142`). ⇒ the
  `dir` goes **outside** (below) the `dynam`: **stacked**. The dynam does not move.
- DYNAM + HAIRPIN sharing a drawing group are aligned to one y (`:206–210`, group functor
  `:320–375`); DIR has its own group pass (`:228–232`), not shared with dynamics.

### 4.2 Case (a): one `<dynam>p dolce</dynam>` → one line, centred AS A WHOLE

`Dynam::GetSymbolsInStr` (`src/dynam.cpp:122–170`) splits the string into glyph tokens (`p`) and
word tokens (`dolce`) for drawing (`view_text.cpp:114`); but the alignment is applied to the whole
text run (`view_control.cpp:1900`: `dc->StartText(…, alignment)`), and *"it is center only if it is
a symbol"* (comment `:1890–1891`, for the symbol-only path). So with `@startid` the whole `p dolce`
is centred and the `p` lands **left of the note** — the one source where adding words moves the
dynamic.

---

## 5. MusicXML 4.0 (`MuseScore/src/importexport/musicxml/schema/musicxml.xsd`)

`direction`, `:3462–3466`:
> *"A direction is a musical indication that is not necessarily attached to a specific note. **Two
> or more may be combined to indicate words followed by the start of a dashed line, the end of a
> wedge followed by dynamics, etc.** … By default, a series of direction-type elements and a series
> of child elements of a direction-type within a single direction element **follow one another in
> sequence visually**."*

So **one** `<direction>` holding `<dynamics><p/></dynamics>` and `<words>dolce</words>` is, by the
format's own default, **one line, left to right, in document order**. `words` is *"Left
justification … if not specified"* (`:3497`). The `dynamics` type allows letter combinations
(`sfmp`) but says nothing about words (`:2444–2450`).

For **two separate** `<direction>` elements at the same position the schema states **no** default
arrangement — position comes from each one's `default-y` / `relative-x` / `placement`. (MuseScore's
importer adds words and dynamics as "delayed directions" and sorts them by `default-y` before adding, `importmusicxmlpass2.cpp:3672–3676, 3759–3763, 2980`.)
