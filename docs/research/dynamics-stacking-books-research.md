# Several marks at one point, and marks on more than one line — what the BOOKS say

> **2026-12-29.** One agent, for the question of CO-LOCATED dynamics and expression text (`p dolce`,
> `mf espress.`, `sub. p`, `sempre f`, two words at one note) and MULTI-LINE dynamics/expression text
> (a word under a dynamic or a hairpin, instructions on two lines, two parts' dynamics on one staff).
> Sources: ONLY the four treatises on disk (`reference/README.md`) — **Gould** *Behind Bars* (PDF =
> printed + 20), **Stone** *Music Notation in the Twentieth Century* (2-up: printed 18–19 = PDF 20,
> 32–33 = PDF 27, 176–177 = PDF 99, 196–197 = PDF 109), **Ross** *The Art of Music Engraving* (PDF =
> printed + 12; appendix A-46 = PDF 268), **Gerou & Lusk** *Essential Dictionary* (2-up: printed 62–63 =
> PDF 33, 142–143 = PDF 73). Every page below was located by grepping the `.txt` and then READ ON THE
> SCAN (110–130 dpi for wording, 600 dpi for the Gould plates that are measured); the OCR is not quoted.
>
> **Already in the repo, cited not redone:** Gould p. 101 sizes and *"Other wording for dynamics such as
> cresc., dim., sempre, is the same size and should use lower-case italic but never a bold typeface"*
> (`score-text-roles-research.md` §2–3); Gould p. 492 roman (technique) vs italic (expression); Gould
> pp. 491–495 and Stone p. 33 on TECHNIQUE text (`technique-text-books-research.md` — its p. 493/495/525
> rows are re-read here only for what they say about DYNAMICS); our one shared dynamics LINE/baseline
> per system (`docs/plans/dynamics-line-and-hairpins-plan.md`). The engines are a separate survey
> (`colocated-dynamics-research.md`) and are not touched here.
>
> ⛔ **Unreached, so UNKNOWN, not silent:** any book not on disk (Gardner Read, Powell, Vinci, Heussenstamm, MOLA
> guidelines, house style sheets). No web source was used.
>
> **Measuring convention.** 1 sp = one staff space on the same plate (Gould 600 dpi: **26.9 px** on
> p. 495, **26.5 px** on p. 525). The p. 107 plates are on a ONE-LINE staff with no space to measure;
> their pixels are converted with p. 495's 26.9 px (same book, same 600 dpi; cross-check: the italic
> x-height is 27 px on p. 107 against 29 px on p. 495, so the scale agrees to ≈ 7 %). "Measured" = ink
> column/row run scans of the 600 dpi render (threshold 128). "Read" = estimated off the zoomed scan,
> ±0.2 sp. Gaps are ink-to-ink; the italic `f` overhangs, so a gap after an `f` reads smaller than after
> a `p`.

---

## 0. Synthesis

### 0.1 Settled — every source that speaks agrees

- **A dynamic and the word that qualifies it go on ONE line, side by side, below the staff.** Stone
  p. 33: words *"Directly related to a dynamic degree (p subito; sempre mf; ff marc.; etc.): below the
  staff along with the dynamic indication."* Gould p. 495 (a): *"Where room allows, place expression
  marks below the stave, after dynamics"*, drawn as `f feroce, in rilievo`. Every Gould plate with a
  dynamic + word sets them on one line: `p cresc. poco a poco` (p. 107), `ff sub.`, `pp sub.`, `p sub.`
  (p. 107), `ff dim. poco a poco` (p. 105), `f con passione`, `p sub., breathy` (p. 434, above, vocal),
  `p dolce` (pp. 468, 525), `pp sul tasto` (p. 525). Stone's own plate p. 176: `mf espr.`.
- **The DYNAMIC stays on the note; the word moves.** Gould p. 107: *"Place a dynamic exactly under the
  first note to which it refers, and fit in sub. around the dynamic: usually to the right, so that the
  placing of the new dynamic is not ambiguous."* Stone p. 19: *"If the abbreviation sub. is used, it
  should follow the dynamic indication rather than precede it, so that the new dynamic level will appear
  precisely where it is to begin."* On every measured Gould plate the dynamic is centred on (or a little
  left of) the head and the word trails to the right (§1.6).
- **A word that qualifies a HAIRPIN goes above or below it, never inside, never on its line before or
  after.** Gould p. 106: *"Qualifying text should be placed above or below a hairpin – to place text
  inside a hairpin obscures the text or opens up the hairpin too much"* and *"Qualifying text occurring
  before or after a hairpin is ambiguous as it appears to refer to the starting or finishing dynamic"*
  (drawn `p poco< molto>` marked *incorrect*). Ross p. 187 rule 1 *"A term should not be hidden inside a
  wedge"*, p. 188 rule 2 *"A term should be placed above or below a sign."* This is the one place the
  books put dynamics-family text on a SECOND LINE as a matter of rule.
- **Two parts on one staff with different dynamics: up-stem part's dynamics above, down-stem part's
  below.** Gould p. 101, p. 323 (*"Dynamics for independent lines on the same stave should be placed at
  the stem end of each part"*), Stone p. 32 (*"at the stem side of the up- and downstemmed parts"*), Ross
  p. 205 (*"If the instruments move independently of each other, each part may require its own dynamics,
  above and below the staff"*), G&L p. 63 (*"the dynamics will be placed above and below the staff"*). Shared dynamic when the parts
  agree (Gould pp. 101, 529; Ross p. 205 *"If both instruments share the same stem, all dynamics go in
  the proper place – below the staff for instruments, and above the staff for voices"*).
- **Grand staff: dynamics for both hands are centred between the staves**; different dynamics per hand
  move toward their own staff, or outside it. Gould p. 323, Stone p. 32, Ross p. 186 rule 4, G&L p. 63.

### 0.2 Where they disagree

| question | Gould | Stone | Ross | G&L |
|---|---|---|---|---|
| horizontal anchor of a dynamic | **centred on the notehead** (p. 102); 3+ letters before a close next dynamic: *"the last character aligns with the notehead"* (p. 103) | — | *"A multiple mark straddles the stem of the notehead which it is beneath"* (p. 186) | ***slightly* before the notehead** (p. 62) |
| may `sub.` precede the dynamic? | yes, *"When a rest precedes the dynamic"* (p. 107; drawn `sub. p` after a rest as correct, after a note as *"ambiguous starting point for p"*) | **no** — *"should follow"*, drawn `sub. p` as *not* (p. 19) | — | — |
| where does an expression word NOT tied to the dynamic go? | **below, after the dynamics**; above only *"Where space below the stave is limited … after any technical instructions"* (p. 495) | **above**: *"Not directly related to the dynamics (grazioso, marcato, heavy, scorrevole, mit Humor, etc.): preferably above the staff"* (p. 33) | — | — |
| word order with `sempre` | `cresc./dim. sempre` (p. 107) — word after | `sempre mf` (p. 33) — word before | — | — |
| two parts, different dynamics, voices (choir) | *"it is best to place all voices on separate staves, since it is confusing to have two sets of dynamics for one stave"* (p. 468) | *"the dynamics should always be placed above, with only the text below"* (p. 32) | — | — |

### 0.3 The numbers (Gould's plates, measured — §1.6)

| what | value | where |
|---|---|---|
| gap dynamic → trailing word (same line) | **0.33–0.6 sp** ink-to-ink (`ff sub.` 0.33, `f feroce` 0.45, `pp sub.` 0.6, `p dolce` 0.6); one outlier `p cresc.` **1.2 sp** | pp. 107, 495, 525 |
| ordinary word space in the same italic | ≈ 0.8 sp (`in rilievo` 22 px, `a poco` 21 px) | pp. 495, 107 |
| word's baseline | the DYNAMIC's baseline — the italic word sits on the line the dynamic's body sits on (read, every plate); exception: p. 105's sloped version raises `dim. poco a poco` to follow the music | pp. 105, 107, 495, 525 |
| word BELOW a hairpin (`poco`) | hairpin bottom → word x-height top **0.67 sp**; hairpin centre → word baseline **2.3 sp** | p. 107 |
| word below dynamic + hairpin (`espress.`, (b)) | starts at the dynamic's RIGHT edge (0 px apart), not centred on the note; dynamic bottom → word top **0.33 sp**; hairpin centre → word baseline **2.84 sp** | p. 495 (b) |
| two stacked lines of text above the staff ((c)) | **left-aligned** (1 px), left edge ≈ the first head's left edge; baseline-to-baseline **2.53 sp**; nearest line's baseline → top staff line **1.0 sp** | p. 495 (c) |
| two stacked lines between staves (`con sord., / pos. ord.`) | **left-aligned** (6 px = 0.2 sp); baseline-to-baseline **2.26 sp**; the BLOCK centred in the gap (block centre 1419.5 vs gap centre 1414.5 px) | p. 525 |

### 0.4 UNKNOWN (no book on disk answers it)

- **Breaking ONE long expression text onto two lines** — no rule in any of the four. Stacking is shown
  only for SEPARATE items (technique items, technique over expression, a word under a hairpin).
- **Alignment of a stacked word under a dynamic** — one drawing only (p. 495 (b): left edge at the
  dynamic's right edge). Gould's two `poco`s under hairpins on p. 107 disagree with each other (one
  toward the hairpin's end, one at its start); Ross p. 188 sets `poco` / `molto` at the hairpin's start.
  No sentence states an alignment.
- **Order of TWO expression words at one point** beyond Gould's single drawing `f feroce, in rilievo`
  (one phrase, comma-joined). Whether two expression words are ever stacked — not addressed.
- **Vertical gap between a dynamic and a word stacked under it, as a rule** — only the measurements
  above; no book states one.
- **A "read X before Y" principle** stated as such — none. What exists is local: `sub.` after the dynamic
  (Gould p. 107, Stone p. 19), qualifying text not before/after a hairpin (Gould p. 106), combined
  instructions over the first note (Gould p. 493), cancellations at the new entry (Gould p. 495).
- **Ross and G&L on a dynamic + expression word at one point** — neither book addresses it (grepped:
  no `dolce`/`espress`/`subito`/`sempre` in a dynamics context; Ross's word list A-47 is a glossary).

---

## 1. Gould, *Behind Bars* (on disk, full)

Pages read: printed 101–108 (PDF 121–128), 323 (343), 434 (454), 468 (488), 493 (513), 495 (515),
525 (545), 529 (549).

### 1.1 One dynamic + one qualifying word (Q1)

- p. 107 (*Sudden dynamic changes*): *"Place a dynamic exactly under the first note to which it refers,
  and fit in sub. around the dynamic: usually to the right, so that the placing of the new dynamic is
  not ambiguous. When a rest precedes the dynamic, sub. may also precede the dynamic"*. Drawn: `p sub.`
  *or* `sub. p` after a rest; `p sub.` *but not* `sub. p` after a note (*"ambiguous starting point for
  p"*). In both correct versions the `p` is at the same x, under its note; only the word moves.
- p. 107 (*Interim dynamics*): `p cresc. poco a poco` on one line, the `p` under the first note.
- p. 107: `ppp —<— ff sub. —>— pp sub.`, with `poco` UNDER each hairpin.
- p. 108: `p f sub. pp non cresc. … ff p sub. pp mf sub.` (the "rather than" version) — dynamic + word
  on one line throughout.
- p. 105: `ff dim. poco a poco`, one line, on the dynamics' horizontal plane.
- p. 495 *Expression marks*: *"Where room allows, place expression marks below the stave, after dynamics
  (a). When a hairpin immediately follows a dynamic, align the hairpin with the dynamic, and place the
  expression mark below (b)."* ⭐ So the second line is triggered by the HAIRPIN taking the place after
  the dynamic: the line beside the dynamic belongs to the hairpin, the word drops below.
- p. 434 (vocal, above): `f con passione`, `p sub., breathy`.
- pp. 468, 525: `p dolce`.

### 1.2 Two expression instructions at one point (Q2)

- p. 495 (a): `f feroce, in rilievo` — two expression terms joined by a comma into ONE phrase after the
  dynamic, one line.
- p. 434: `p sub., breathy` — `sub.` and a second qualifier comma-joined, one line.
- p. 493 (technique, cited from `technique-text-books-research.md`): *"In order for combined instructions
  to be seen to apply to the first affected note, and not appear to start with later notes (c), they
  must either be stacked above the first note (a) or start over a previous rest (b)"* — (a) stacks
  `unis., arco / poco sul pont.` and `nat., / sulla corda`; (b) runs `unis., arco, poco sul pont.` on one
  line from a previous rest. ⚠️ Stated for technical instructions; Gould does not repeat it for
  expression marks.
- p. 495 (c): technique and expression at one point ABOVE: `1. solo, con sord.` (roman) over *con
  eleganza* (italic) — stacked, the expression NEARER the staff (*"after any technical instructions"*).

### 1.3 Multi-line order (Q3, Q5)

The order nearest → furthest, as Gould states or draws it:

| side | nearest the staff → furthest | source |
|---|---|---|
| below (single staff) | articulation / slur / octave sign / tuplet → **dynamic + hairpin** → **expression word** (when a hairpin follows the dynamic) | p. 101 (*"other markings – such as those for articulation, slurs, octave signs and tuplet brackets – are required to be closer to notes, so add these markings to the music before positioning dynamics"*); p. 495 (b) |
| below, a qualifying word | hairpin → word under it | p. 106, p. 107 |
| above (no room below) | **expression** → **technique** (technique outermost) | p. 495 (c) |
| two parts on one staff, each side | **dynamics** → **instructions** | p. 493: *"Dynamics for both parts appear between the stave and the instructions"* — drawn above as `pp` under `div., con sord., sul pont.`, below as `p` over `pizz. (senza sord.)` and `f` over `arco / sul pont.` |
| braced part | expression marks for both hands *"between the staves, after dynamics"* | p. 495 |

⚠️ The p. 493 cello plate's LAST bar breaks its own sentence: below the staff `ord.` stands higher (nearer
the staff, left of the note) and the lower part's `p` further out (read). Above, the same bar sets
`ord. p` on one line, technique word first, the dynamic on the note.

### 1.4 Two parts on one staff, and the grand staff (Q4)

- p. 101: *"All parts on one stave are assumed to have a common dynamic (placed below the stave) unless
  otherwise specified … When parts sharing a stave have individual dynamics, each part must take separate
  stems. Dynamics for the up-stemmed part are then placed above the stave"*.
- p. 102: *"When a middle voice requires a separate dynamic, this must be placed beside its notehead"*
  (drawn: `mp` left of a chord's middle note).
- p. 323: *"Dynamics that apply to both hands are centred between the staves. Individual dynamics for
  each hand should, in the first instance, stay in the middle of the system, but move close to their
  associated stave … If positioning dynamics for both hands mid-system is insufficiently clear, place
  those for (usually only) one hand outside the system. The overriding consideration should be that
  dynamics are as close as possible to the part they affect."* And: *"Dynamics for independent lines on
  the same stave should be placed at the stem end of each part."*
- p. 101 + p. 525: two adjacent staves of one family *"may share a line of dynamics, centred between the
  two staves, the sharing indicated with a brace"*; p. 525 *"Adjacent staves may share technical
  instructions, dynamics and expression marks. These should be centred between the two staves and
  accompanied by a small curly brace"* (drawn `{pp sul tasto`, `con sord., / pos. ord. {`, `{p dolce`).
- p. 529: *"Two separately stemmed parts entering together may share a dynamic … They require separate
  dynamic indications only when their dynamics differ."*
- p. 468 (SATB on two staves): *"Place dynamics and expression marks above the treble stave and below the
  bass stave, to apply to both voices on each stave. If a voice part requires separate dynamics, then it
  is best to place all voices on separate staves, since it is confusing to have two sets of dynamics for
  one stave."* Drawn: `p dolce` above the S/A stave and below the T/B stave.

### 1.5 Relation to the dynamics line and hairpins (Q5)

- p. 105: *"When a sequence of changing dynamics involves hairpins, keep such markings on the same
  horizontal plane whenever possible"* — the trailing `dim. poco a poco` rides that plane in the level
  version; in the sloped version it sits higher, by its note (read).
- p. 495 (b): *"align the hairpin with the dynamic, and place the expression mark below"* — the
  dynamics line keeps dynamic + hairpin; the word is a second line under it.
- p. 106: qualifying words above or below the hairpin (drawn below: `poco`, `molto`, `più`).
- Technique text furthest out on the same side: p. 495 (c), p. 493 (see §1.3).

### 1.6 Measurements (600 dpi)

| plate | what | px | sp |
|---|---|---|---|
| p. 495 (a) | `f` 868–929, first head 897–933 | `f` centre 0.6 sp left of the head centre (its descender reaches left) | — |
| p. 495 (a) | `f` → `feroce` | 12 | 0.45 |
| p. 495 (a) | word space `in rilievo` / comma gap `feroce, in` | 22 / 25 | 0.8 / 0.9 |
| p. 495 (b) | `f` 1699–1760, head 1723–1759 | `f` centre 0.43 sp left of the head centre | — |
| p. 495 (b) | `f` → `<` | 12 | 0.45 |
| p. 495 (b) | `espress.` left edge vs `f` right edge | 1760 / 1760 | 0 |
| p. 495 (b) | `f` bottom (2910) → `espress.` x-height top (2919) | 9 | 0.33 |
| p. 495 (b) | hairpin centre (2871.5) → `espress.` baseline (2948) | 76.5 | 2.84 |
| p. 495 (b) | bottom staff line → `f` top | 42 | 1.56 |
| p. 495 (c) | `1. solo, con sord.` left / `con eleganza` left | 2431 / 2432 | aligned |
| p. 495 (c) | baseline 2595 → baseline 2663 | 68 | 2.53 |
| p. 495 (c) | roman baseline → italic ascender top | 22 | 0.82 |
| p. 495 (c) | italic baseline → top staff line (2690) | 27 | 1.0 |
| p. 107 | `p` → `cresc.` | 33 | 1.2 (scale borrowed) |
| p. 107 | `ff` → `sub.` | 9 | 0.33 (scale borrowed) |
| p. 107 | hairpin → `pp` / `pp` → `sub.` | 24 / 16 | 0.9 / 0.6 (scale borrowed) |
| p. 107 | hairpin bottom → `poco` x-height top / hairpin centre → `poco` baseline | 18 / 62 | 0.67 / 2.3 (scale borrowed) |
| p. 525 | `p` 2420–2474 → `dolce` 2490 | 16 | 0.6 |
| p. 525 | `p dolce` vertical centre vs gap centre | 1420 / 1414.5 | centred |
| p. 525 | `con sord.,` left / `pos. ord.` left | 2094 / 2100 | 0.2 |
| p. 525 | baseline → baseline | 60 | 2.26 |

---

## 2. Stone, *Music Notation in the Twentieth Century* (on disk, full)

Pages read: printed 18–19 (PDF 20), 32–33 (PDF 27), 176 (PDF 99), 197 (PDF 109).

- p. 33, *Playing Instructions, 1. Expressive*: *"Directly related to a dynamic degree (p subito; sempre
  mf; ff marc.; etc.): below the staff along with the dynamic indication. Not directly related to the
  dynamics (grazioso, marcato, heavy, scorrevole, mit Humor, etc.): preferably above the staff."*
  *2. Technical*: above; *"In vocal and choral music, all such instructions must be placed above the
  staff or staves."* ⭐ The split is by MEANING (is it about loudness?), not by room — the opposite of
  Gould p. 495's room-driven rule.
- p. 19, *Subito*: *"The rapid changes of dynamic levels … often leave too little space for the
  abbreviation sub. A vertical stroke should be used instead"*; *"If the abbreviation sub. is used, it
  should follow the dynamic indication rather than precede it, so that the new dynamic level will appear
  precisely where it is to begin"* — drawn `mf — p sub.` *not* `mf — sub. p`.
- p. 32, *Dynamics*: *"Single staves with two or more polyphonic parts: at the stem side of the up- and
  downstemmed parts. Double staves (piano, etc.): centered between staves unless polyphonic texture makes
  it necessary to position dynamics close to the respective voices."* Vocal: *"Although the two parts
  should be notated with double stems, the dynamics should always be placed above, with only the text
  below."* Choral two-staff reductions: *"above and below the staves (text between the staves)."*
- p. 176 plate: `mf espr.` one line below the staff (band score, `2. one Solo` above).
- p. 197, *"Cracked" Tone* (a sign joined to a dynamic, not a word): *"Add a bold, upper-case K to the
  dynamic marking"* (drawn `sfz K`, `fff K`); *"If too little space is available to place the K after the
  dynamic marking, it may appear above the note or below the dynamic. (The K should not be too far from
  the note-head.)"* — the only sentence in the four books that STACKS an addition under a dynamic, and
  only as the fallback for lack of room; after it on the same line is the default.
- p. 176: italic for *"expression marks and dynamics"*, roman for technique (cited for the type split only).

Nothing on multi-line text order, alignment, or spacing: **UNKNOWN** for Stone.

## 3. Ross, *The Art of Music Engraving* (on disk, full)

Pages read: printed 186–188 (PDF 198–200), 205 (PDF 217), A-46 (PDF 268).

- p. 205: *"If both instruments share the same stem, all dynamics go in the proper place – below the
  staff for instruments, and above the staff for voices. If the instruments move independently of each
  other, each part may require its own dynamics, above and below the staff."* Drawn: `mf < ff > mf` above
  for the upper part, `sfz <` below for the lower.

- p. 186: *"A mark is usually located below the note to which it applies. A multiple mark straddles the
  stem of the notehead which it is beneath."* Rule 4: *"In keyboard music the dynamics marks are placed
  midway between the two staves, providing that the dynamics are the same for both staves. If the volume
  on either hand is different, the marks usually go below the staff to which they apply."*
- p. 187 rule 5: *"When there is a lyric with two-stave keyboard music, the dynamics mark is generally
  placed below the lyric. But if no room is available, the mark may go above the lyric."*
- p. 187–188, signs with marks/terms: rule 1 *"A term should not be hidden inside a wedge; nor should it
  destroy the artistry of the work by causing the wedge to open too wide"*; rule 2 *"A term should be
  placed above or below a sign"* (drawn: `poco` below and `molto` above, each at the wedge's START);
  rule 3 *"A mark should be aligned horizontally with a sign."*
- A-46: a tempo mark with *"companion terms of expression or mood … may be in Roman type or italic,
  quite often in parenthesis"* — `Moderately, with expression` / `Moderately (with expression)`: one
  line, comma or parentheses. (Tempo, not dynamics — an adjacent precedent for joining two terms.)

Nothing on a dynamic + expression word at one point, or on stacked text: **UNKNOWN** for Ross.

## 4. Gerou & Lusk, *Essential Dictionary* (on disk, full)

Pages read: printed 62–63 (PDF 33), 142 (PDF 73).

- p. 62: *"Place the dynamic sign slightly before the notehead whenever possible."* (Disagrees with
  Gould's centring.)
- p. 63: *"When two parts share a staff and the dynamics vary between parts, the dynamics will be placed
  above and below the staff."* Grand staff: *"Dynamics are placed between the two staves. If two
  different dynamics are needed for each staff, the dynamics may be placed above for the top staff and
  below for the bottom, or in positions that clarify the situation best."* Vocal: above the staff.
- p. 142: *"Tempo marks indicating the rate of speed may be followed by an expression mark"* —
  `Presto con brio`, `Slowly, with much emotion`: one line (tempo, adjacent precedent).

Nothing on dynamic + expression word, or on stacked text: **UNKNOWN** for G&L.

---

## 5. Per question

1. **Dynamic + expression word** — one line, dynamic first, word trailing (Gould pp. 105, 107, 434,
   468, 495, 525; Stone pp. 19, 33, 176). Dynamic centred on the note (Gould p. 102; G&L says slightly
   before). Gap 0.33–0.6 sp measured (one 1.2 sp outlier), no stated value. The word drops to a SECOND
   line under the dynamic only when a hairpin follows the dynamic (Gould p. 495 (b)); a sign joined to a
   dynamic stacks under it only for lack of room (Stone p. 197). `sub.` after, or before only after a
   rest (Gould) / always after (Stone).
2. **Two expression instructions** — combined into one phrase with a comma (Gould p. 495 (a), p. 434);
   technique + expression at one point stacked, technique outermost (p. 495 (c)); technique items
   stacked over the first note or run on from a previous rest (p. 493). Stacking two EXPRESSION words:
   UNKNOWN.
3. **Multi-line order / alignment** — order in §1.3 (dynamics nearest, then expression, then technique;
   a qualifying word under its hairpin). Alignment: left-aligned in both measured stacks (p. 495 (c),
   p. 525), the stack starting at or before the first note; no sentence states it. Breaking one long text
   onto two lines: UNKNOWN.
4. **Two parts on one staff / grand staff** — §0.1; Gould p. 102 middle voice beside its head; voices:
   Gould prefers separate staves (p. 468), Stone all above (p. 32).
5. **Relation to the dynamics line** — dynamics and hairpins share a horizontal plane (Gould p. 105,
   Ross p. 188 rule 3); qualifying words above/below hairpins (Gould p. 106, Ross p. 188); a trailing word
   sits on the dynamic's baseline (every plate, read); technique furthest out (Gould pp. 493, 495).
6. **"Read X before Y"** — only the local rules listed in §0.4; no general principle stated.
