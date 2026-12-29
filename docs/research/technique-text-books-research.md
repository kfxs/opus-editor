# Technique text (arco, pizz., con sord., div., l.v., una corda …) — what the BOOKS say

> **2026-12-29.** One agent, for the planned TECHNIQUE TEXT (Sibelius's "Technique" text style: roman,
> lower-case staff text on one staff at a rhythmic position — arco, con sord., div., divisi, l.v., mute,
> nat., open, pizz., senza sord., solo, sul pont., sul tasto, tre corde, tremolo, tutti, una corda, unis.).
> Sources: ONLY the four treatises on disk (`reference/README.md`) — **Gould** *Behind Bars* (PDF = printed
> + 20), **Stone** *Music Notation in the Twentieth Century* (2-up; printed 32–33 = PDF 27, 80 = PDF 51,
> 162–163 = PDF 92, 169 = PDF 95, 175 = PDF 98, 234 = PDF 128, 240 = PDF 131, 269 = PDF 145, 270 = PDF 146, 306–307 =
> PDF 164), **Ross** *The Art of Music Engraving* (PDF = printed + 12; the glossary page "A-49" = PDF 271),
> **Gerou & Lusk** *Essential Dictionary* (2-up; printed 42 = PDF 23, 106–107 = PDF 55, 118–119 = PDF 61,
> 120 = PDF 62). Every page below was located by grepping the `.txt` (or a per-page `pdftotext` of the
> PDF) and then **READ ON THE SCAN** (100–110 dpi for wording, 300–600 dpi for plates). The OCR is not quoted.
>
> **Already in the repo, cited not redone:** Gould p. 492's roman/italic system and *"use lower-case
> letters … sufficiently large to be conspicuous, but not use bold type"* (`score-text-fonts-research.md`
> §3.1); Gould pp. 491, 494 (`symbol-anchoring-industry-research.md` §6); sizes in
> `score-text-roles-research.md` §2.
>
> ⛔ **Unreached, so UNKNOWN, not silent:** every other treatise (Read, Powell, Vinci, Heussenstamm, MOLA,
> Adler/orchestration books). No web source was used.
>
> **Measuring convention.** 1 sp = one staff space measured on the same plate. "Measured" = pixel
> column/row scans of a `pdftoppm -gray` render. "Read" = estimated off a zoomed scan, ±0.25 sp. Gould's
> music examples use a staff that is small relative to the body text (on the p. 492 plate the x-height of
> `arco` is **1.1 sp**), so any distance in sp below is a ratio *on her plates*, not a recommended number.

---

## 0. Synthesis

### 0.1 Settled — every source that speaks agrees

- **Above the stave.** Gould p. 492 (*"Player allocation, instrument changes and technical instructions
  are placed above the stave"*), p. 491 (*"A short, specific local instruction (e.g. basic technical
  description) should appear above the appropriate stave"*), p. 563 (mutes *"above the first relevant
  note"*); Stone p. 33 (*"Indications such as pizz., arco, a2, bocca chiusa, mute, take Picc., div., solo,
  tutti, etc.: above the staff"*); G&L p. 42 (*"All text for bowing indications is placed above the
  staff"*), p. 118 (`a2` *"above staff"*). Dynamics are the counterpart below (instrumental).
- **Vocal: everything above.** Gould p. 434 (*"Dynamics, expression marks and verbal instructions go
  above the stave in order to leave the space below the stave clear for the sung text"*), p. 465
  (choral: *"above each individual stave"*); Stone p. 33 (*"In vocal and choral music, all such
  instructions must be placed above the staff or staves"*).
- **`arco` cancels `pizz.`; `ord.` (ordinario) returns to normal** from sul pont. / sul tasto / col
  legno / non vib. Gould pp. 401, 426–427, 495; Stone pp. 80, 234, 307; G&L p. 42.
- **Abbreviations end in a full stop** (`pizz.`, `div.`, `unis.`, `ord.`, `norm.`, `sord.`, `sul pont.`,
  `l.v.`) — with Stone's two exceptions `clb` / `clt` (§4).
- **una corda / tre corde** are the soft-pedal words; abbreviations `u.c.` / `t.c.` (Gould p. 336, G&L
  p. 107; Stone p. 269 gives `U.C.` only). `con sord.` must **not** be used for it (Gould p. 337).

### 0.2 Where they disagree (or only one speaks)

| question | Gould | Stone | Ross | G&L |
|---|---|---|---|---|
| typeface | **roman**, lower case, not bold (p. 492); *"These terms appear in roman type"* — arco/pizz. (p. 401) | not stated; his p. 163 score plate prints `pizz.` `arco` in a heavy roman (read) | glossary (A-49) sets `pizzicato (pizz.)`, `arco` in italic — but the whole glossary is italic, so no rule; `trem` **"(in italics)"** (p. 200) | not stated; the p. 42 examples are bold italic, but the book bold-italicises every term it defines, so no rule |
| tremolo word | `trem.` is a bowing technique (Table 6, p. 426) ⇒ roman by p. 492 | — | **italic** `trem.` at the start of the passage (p. 200) | — |
| instrument change (`muta in …`) | above, roman (p. 492) | `take Picc.` above (p. 33) | concert band: **below** the staff, *muta* italic; jazz: above (p. 206) | — |
| horizontal anchor | no single rule; must not *appear to start with later notes* — stack over the first note **or** start over a previous rest (p. 493); plates measured in §2 | — | — | plates only: `a2`, `I.` begin at the first note (p. 118) |
| duration line | **dotted line + end bracket** for a specific duration (p. 493); solid line + arrowhead for a *transition* (p. 493) | sign + line ending in a hook, an arrow, or `ord.` (p. 234); the pedal family's line + hook (p. 270) | — | — |
| when `Solo` needs `Tutti` | `tutti` after one or more players were silent; `tutti` **and** `unis.` after silent + divided (p. 430) | `Tutti` only if the solo was played by fewer than the full section; no end-indication otherwise (p. 175) | — | — |

### 0.3 UNKNOWN (no source on disk answers it)

- A stated **distance** from the stave or from the notes for technique text (no book gives one; Gould's
  plates measured in §6 only).
- Whether technique text **pushes the horizontal spacing** of the music — no book discusses it.
- The **length/shape** of the end hook of a technique's dotted line, in words (Gould only draws it; §3.3
  measures her drawing).
- Capitalisation of the first word **at the start of a piece/section** (`Pizz.` vs `pizz.`): Gould says
  *lower-case* without exception (p. 492); the other three never address it. Stone capitalises *Solo* /
  *Tutti* / *One Solo* in his prose (p. 175) but draws no example.
- Harp and guitar placement beyond `l.v.` (§5), brass mute *spacing*, percussion technique words.
- Ross on technique text in general: his book has no section on it (grep: only the glossary, `trem`,
  instrument changes).

---

## 1. Vertical placement

| source | statement | page |
|---|---|---|
| Gould | *"Player allocation, instrument changes and technical instructions are placed above the stave and use lower-case letters."* | p. 492 (PDF 512), scan |
| Gould | *"A short, specific local instruction (e.g. basic technical description) should appear above the appropriate stave. More complex explanation should take a footnote."* | p. 491, scan |
| Gould | ⭐ *"Technical instructions go furthest from a note, since it is more important that information as to how the note should sound goes closest to it."* Order, furthest → closest: ⊓/V (bowing), pause, string indication, fingering, open string/harmonic circle, articulation. *"The symbols go above the stave, except where there is a lower part with separate stems."* | p. 427, scan |
| Gould | **Expression marks vs technique** (p. 495): *"Where room allows, place expression marks below the stave, after dynamics (a) … Where space below the stave is limited, move expression marks above the stave, after any technical instructions (c)"*. Plate (c) stacks `1. solo, con sord.` (roman) **above** *con eleganza* (italic), i.e. the technique outermost. | p. 495, scan + plate |
| Gould | **Slur**: on the p. 407 plate `arco ord.` sits above the slur that starts under it (read). | p. 407, plate |
| Gould | **Two parts on one stave**: *"Where there are two parts on one stave, and both require instructions, those for the lower part go below the stave … A divisi indication remains above the stave … Dynamics for both parts appear between the stave and the instructions."* The cello plate: above = `div., con sord., sul pont.` over `pp`; below = `p` then `pizz. (senza sord.)` further out; later `arco / sul pont.` under the lower part's `f`. | p. 493, scan + plate |
| Gould | **Mutes on a shared stave**: *"Parts that share stems share performance instructions … Where parts have separate stems, for clarity place mute indications above the stave for up-stemmed parts, and below the stave for down-stemmed parts"* (plate: `div., con sord.` above, `con sord. pp` below). | p. 530, scan |
| Gould | Divided strings below: the p. 430 plate puts `gli altri, / div. a 2` **below** the stave for the lower line. | p. 430, plate |
| Gould | **Adjacent staves may share** *"technical instructions, dynamics and expression marks. These should be centred between the two staves and accompanied by a small curly brace"* (plate: `{pp sul tasto`, `con sord., / pos. ord. {`). | p. 525, scan |
| Gould | **Vocal**: *"Dynamics, expression marks and verbal instructions go above the stave in order to leave the space below the stave clear for the sung text. This ensures that technical instructions cannot be confused with the text"*; plate: `ƒ con passione`, `p sub., breathy`, `nat., molto vib.` all on one line above the stave, sharing it with the hairpins. | p. 434, scan |
| Gould | **Choral**: *"Dynamics, expression marks and technical instructions: place these above each individual stave so that each singer can see them immediately"*. | p. 465, text layer + p. 434 |
| Gould | **Parts**: *"Provide technical instructions and numerals for multiple-rest bars above each stave so that they are not overlooked."* | p. 583, text layer |
| Stone | *"2. TECHNICAL — Indications such as pizz., arco, a2, bocca chiusa, mute, take Picc., div., solo, tutti, etc.: above the staff. N.B.: In vocal and choral music, all such instructions must be placed above the staff or staves."* Expressive words *"Directly related to a dynamic degree (p subito; sempre mf; ff marc.; etc.): below the staff along with the dynamic"*; *"Not directly related to the dynamics … preferably above"*. | p. 33 (PDF 27), scan |
| Stone | Measure numbers: *"If a measure number coincides with a tempo indication or other instruction appearing above the staff, it is placed above such instructions."* | p. 169 (PDF 95), scan |
| G&L | *"PLACEMENT OF TEXT — All text for bowing indications is placed above the staff."* | p. 42 (PDF 23), scan |
| G&L | Shared staff: `a2` / `I.` / `II.` *"above staff"*; *"If the two parts move independently, a separate set of directions is needed for each part, above and below the staff."* | pp. 118–120, scan |
| Ross | Bowing signs *"placed above the noteheads, stems or beams. Due to insufficient room or divisi parts requiring double stems, these signs are inverted and placed below the staff."* (signs, not words). Instrument change: concert band *"usually written below the staff"*, jazz *"above the staff"*. | pp. 200, 206 (PDF 212, 218), scan |

**Piano (una corda / tre corde).** Gould's Table 2 lists the una corda with the pedals (`una corda` /
`tre corde`, or `una corda ___⌋`; confirmation at a new system `(u.c.)`), and her plate on p. 333 draws
`u.c. ⌋` **below the lower stave** among the pedal lines. Order and distance: *"Where an una corda marking
has a shorter extension line than the other pedals, it may be placed closer to the stave"* (p. 337). The
pedal family's stacking (Table 2, pp. 332–333) is already in `reference/README.md`. Stone lists *U.C.* with
the pedals (*"The vertical order of pedal indications should be as given above"* — Ped., Sost. Ped., U.C.,
p. 270). G&L p. 107 gives the una corda under *Pedal marks* (whose placement, p. 105, is *"below the grand
staff"* — README). ⚠️ So the soft-pedal words are, in all three, a **pedal-row** item below the grand
staff, not above-stave technique text. Gould p. 493's cello example also writes `sulla corda` (a string
technique) in the same roman — that is a different instruction.

## 2. Horizontal alignment

**No book states a left/centre rule in words for technique text.** What is stated:

- Gould p. 492: *"Place instructions as close as possible to the notes to which they refer, rather than
  over previous rests, so that they are not accidentally overlooked"* — plate: `arco … pizz.` over their
  notes *"and not"* over the preceding rest bar / rests.
- Gould p. 493: *"In order for combined instructions to be seen to apply to the first affected note, and
  not appear to start with later notes (c), they must either be stacked above the first note (a) or start
  over a previous rest (b)"*. ⚠️ This partly overrides p. 492 for LONG text: starting over a previous rest is
  allowed when the alternative is drifting past the note.
- Gould p. 426, Table 6 + *"Order of text instructions"*: the left-to-right ORDER within one instruction
  (§4).
- Gould p. 72: *"l.v. is written after the note"* (plate: `l.v.` above, to the right of the head).
- G&L p. 107: *"una corda … or u.c. is placed where the pedal is pressed"*.

**Gould's plates, measured** (600 dpi; sp per plate; "head" = the notehead's left edge):

| plate | text | where its left edge stands | how |
|---|---|---|---|
| p. 492 | `arco` over a ♯C | 0.4 sp right of the ♯'s left edge, i.e. over the accidental; its centre ≈ 0.6 sp right of the head's centre | measured |
| p. 492 | `pizz.` over a quaver | **1.85 sp left of the head**, over the quaver rest; its centre is ≈ the head's centre (−0.35 sp) — a short word set roughly CENTRED | measured |
| p. 493 (a) | `nat., / sulla corda` (stacked) | at the head (≈0 sp) | read |
| p. 493 (a) | `unis., arco / poco sul pont.` | at the barline, ≈4 sp before the head (the 4/4 sits between) | read |
| p. 493 cello | `div., con sord., sul pont.` | ≈4.7 sp before the head, in the previous bar over its rest — (b) | read |
| p. 493 cello | `ord.` + `p` before a head | text ends where the dynamic starts; the dynamic stands just left of the head | read |
| p. 434 | `nat., molto vib.` | ≈0.5–0.65 sp before the head (after a breath mark) | read |
| p. 407 | `sul pont.` over ♯F | at the accidental | read |
| Stone p. 163 | `pizz.`, `arco` | at the accidental of each chord | read |
| G&L p. 118 | `a2`, `I.` | at the first note | read |

So: the text never STARTS after its note; a short word sits roughly over the head; a long or combined one
begins at the note or earlier. Whether the anchor is "left edge at the note" or "centred" is **UNKNOWN** —
no book says, and the plates show both.

## 3. Duration and cancellation

### 3.1 A technique is a state until cancelled

| source | statement | page |
|---|---|---|
| Gould | *"The term arco cancels pizzicato. These terms appear in roman type in the music"*; a note *"is assumed to be bowed unless indicated to be plucked"*. | p. 401, scan |
| Gould | ⭐ **The cancel table**: div. a leggio / divide by desk → div. ord.* / divide by player; con sord. → senza sord.; snap pizz. → pizz. ord.*; col legno tratto / battuto → arco ord.*; trem. → non trem.; arm. → non arm.; spiccato / jeté → sulla corda / ord.*; alla punta / al tallone → pos. ord.*; non vib. / senza vib. → vib. / con vib. / vib. ord.* — *"* ord. / nat. / norm."* | p. 427, scan |
| Gould | *"The terms ord., nat., or norm. cancel non-standard techniques"* (p. 426); p. 495 *"Non-standard techniques may be cancelled by any of the directives as follows: ord. (modo ordinario), nat. (posizione naturale), norm. (posizione normale). These are always placed at a subsequent entry … never at the end of a previous one where they are liable to be overlooked."* | pp. 426, 495, scan |
| Gould | *"A return to normal bowing is indicated arco ord., arco nat., or arco norm. (ord., nat., or norm., without the instruction arco, is less clear)"*. A pizzicato note *"is assumed to be played in its normal position unless otherwise indicated"*, so after `pizz.` a sul-pont passage must be cancelled or restated at the next arco note. | p. 407, scan |
| Gould | `sul tasto`: *"It is not always necessary to cancel this instruction since the bow must move further from the fingerboard for any dynamic other than very soft."* | p. 407, scan |
| Gould | Mutes: *"The instruction senza sord. goes before the first unmuted notes. The less commonly used via sord. is placed directly after a muted passage"*; brass mutes *"cancelled by senza sord. or open (aperto in Italian)"*; horn: the next open note after hand-stopping takes a circle, *"not … open, which implies removing a mute"*. | pp. 426, 263, scan |
| Gould | Divided strings: `div.` → `div. a 3`, `div. a 4` → back to two lines `div. a 2` → `unis.`; *"Where one or more players has been silent and the rest of the section divided, a return to a single line requires a tutti as well as a unis. instruction"*; `non div.` for an undivided chord. | pp. 428–430, scan |
| Gould | Una corda released by `tre corde` (abbrev. t.c.); *"Indicate prolonged use of the soft pedal with una corda sempre."* | pp. 336–337, scan |
| Stone | Vibrato: *"the resumption of normal vibrato should be marked ord. or norm."* (plate: `molto vib.` … `ord.` … `non vib. (or n.v.)` above the staff). | p. 80, scan |
| Stone | Section: *"no indications are given to show the end of a full-section or single-instrument solo. However, if the solo was played by fewer instruments than the full section, the word Tutti must appear …"*; *"When a string section is divided equally, it is marked div., and when it resumes playing in unison, it is marked unis. (not a 2)"*; double stops after a divisi → *"non div., rather than unis."* | p. 175, scan |
| Stone | Mutes in strings: *"sord. (sordino) and via sord. ('mute off') … At the beginning of the unmuted section the instruction is senza sord."* | p. 162, scan |
| G&L | *"Pizzicato is cancelled with the arco indication"*; *"With any of the following indications, ord. or ordinario is commonly used to indicate the return to normal playing: non vib. sul pont. sul tasto col legno"*. | p. 42, scan |
| G&L | *"tre corde (three strings) or t.c. indicates the return to normal."* | p. 107, scan |

### 3.2 Restating (confirmation)

- Gould p. 493: *"After a rest period, it is useful confirmation to repeat instructions in brackets,
  especially when neighbouring performers have different technical instructions"* — cello plate
  `pizz. (senza sord.)`; p. 407 plate `(sul pont.)` at a new entry after rests (*"either confirmed in
  brackets at each new entry … or cancelled"*).
- Gould p. 564 (parts): *"Confirm the continued use of a mute after a period of rests and at the
  beginning of a subsequent movement. Bracket an instruction that is used for purely confirmation
  purposes, to show that it is not a new instruction"* — plate `(straight mute)`, `(muted)`. Advance
  warning: *"add con sord. or with mute and via sord. or remove mute at the first available rest"* (p. 564,
  plate: `con sord.` over a rest bar).
- Gould Table 2 p. 333: una corda confirmed at a new system as `(u.c.)`.
- Stone p. 162 (parts, brass): *"take mute"* / *"mute off"* as warnings after the last bar of the previous
  section — *"(Such instructions do not appear in scores.)"* — and *"At the beginnings of the muted or
  unmuted sections the instruction must be repeated: 'mute' and 'open'."*
- G&L p. 118: *"If the unison continues after a page turn, repeat a2 in parentheses."*
- Gould p. 494: `sim.` *"is used to indicate repeated technical instructions or expression marks. It is
  usual to write it in italic even when referring to technical instructions. Do not use sim. at the
  beginning of a system."*

### 3.3 A technique with a stated extent: the line

- Gould p. 493: ⭐ *"An instruction required for a specific duration takes a dotted line (not a solid
  line) and end bracket:"* `sul G - - - - - - - -⌉`. And p. 427: *"Techniques that are followed by a dotted
  line ---⌉ for their duration do not require cancelling verbally."* Guitar p. 381: *"Alternatively, a dotted
  line extends for the duration of the technique (see Technical instructions, p. 492)."* (⚠️ the
  cross-reference says p. 492; the sentence itself is on p. 493.)
- Gould p. 493: *"An extended passage can take a sign that is standard for finishing a technical
  instruction (the sign 𝄋, the coda sign or pedal-release sign ✻) instead"* — *molto legato al segno 𝄋*.
- Gould p. 493: *"Transition between one technique and another takes a solid line with an arrowhead"* —
  `senza vib. ——→ molto vib.`; p. 407: *"An arrow indicates moving the bow from one area of the string to
  another. Trim the length of the arrow to reflect the duration of this transition"* (plate `sul pont.
  —→ ord.`, `—→ sul tasto`).
- Gould p. 494: *"A trill line is useful to indicate the presence and duration of a sound, technique or
  manoeuvre where more detailed information is unnecessary."*
- Una corda: Gould Table 2 `una corda ______⌋` (solid line, upward hook at the release — the pedal style);
  Stone p. 270 *"Precede the extension line with Sost. Ped. or U.C."*, abbreviations *"further shortened …
  to S. … and U."*
- Stone p. 234 (harp): a damping sign followed by a line ending in a hook, an arrow, or `ord.`: *"(Put
  ordinario [ord.] at end of arrowed passage.)"*

**Gould's `sul G` line, measured** (p. 493, 600 dpi, no staff on the plate — so in text units):

| what | value |
|---|---|
| dashes | 16–18 px long (≈ 2.0 pt), gaps 12–13 px (≈ 1.6 pt) — **dashed**, though she calls it "dotted" |
| stroke | 4–5 px (≈ 0.55 pt) |
| height | the dashes sit ON the text baseline (rows 89–93 vs baseline row 93) |
| end hook | a vertical stroke DOWN from the line's end, ≈ 17 px below the dash (≈ 2.0 pt; ≈ 0.4 × the `G`'s height of 45 px) |
| text → first dash | the first dash starts right after the `G` (≈ a word space or less, read) |

## 4. Abbreviations and wording

- **Language** — Gould p. 492: *"Expression marks and technical instructions may use either [Italian or
  the composer's language]. Detailed technical instructions need clear, unambiguous wording … elaborate
  instructions in Italian may well be ignored by a non-Italian speaker."* Mutes: *"usually given in
  Italian"* (strings p. 426); brass *"may be in either language"* (p. 563), `mute` / `open` (p. 263).
- **Italic in prose, roman in the music** — Gould prints these terms italic in her running text but roman
  on the plates; the music typeface is the p. 492 rule. ⚠️ Gould p. 492 also: *"Some common instructions
  related to playing styles are almost always given in italic: staccato, legato, glissando, bisbigliando,
  sons étouffés … Once instructions become very technical, they usually take roman type."*
- **Gould's abbreviations** (scan): *con sord. / sordina(e)*, *senza sord.*, *via sord.* (p. 426); *sul
  pont. / s.p. / pont.*, *poco sul pont.*, *molto sul pont.* (p. 407); *sul tasto*, abbrev. *s.t. / tasto*
  (p. 407); *col legno batt. / c.l. batt. / c.l.b.*, *col legno tratto / c.l.t.* (p. 406); *pizz.* (p. 408);
  *div.*, *div. a 3*, *div. a 2*, *unis. (unisoni)* (p. 428); *ord. (modo ordinario)*, *nat. (posizione
  naturale)*, *norm. (posizione normale)* (p. 495); *l.v.* (laissez vibrer / lasciar vibrare, p. 72); *u.c.*,
  *t.c.* (p. 336); *gli altri (altri / g.a.)* (p. 429).
- **Stone's table** (p. 307, scan): col legno battuto **clb**, col legno tratto **clt** (no full stops),
  divisi div., non divisi non div., normale norm., ordinario ord., pizzicato pizz., sul ponticello **s.p.**,
  sul tasto **s.t.**; *n.v.* preferred to *s.v.* (p. 80 footnote); *Laisser vibrer (l.v.)* (p. 240).
- **Capitalisation** — Gould p. 492: *"use lower-case letters"*. Every plate in all four books shows the
  words lower case (`arco`, `pizz.`, `div.`, `unis.`, `l.v.`, `con sord.`); exceptions are names:
  `sul G`, Ross's `Muta in English Horn` / `Change to Flute` (p. 206, instrument changes). Stone's prose
  capitalises *Solo*, *Tutti* (p. 175) — no plate. Capitalising the first word of a piece: **UNKNOWN**.
- **Combining instructions on one line** — Gould: comma-separated (`unis., arco, poco sul pont.`;
  `div., con sord., sul pont.`; `tutti, arco`) or stacked one per line over the first note (p. 493 (a));
  ⭐ the ORDER is Table 6, p. 426: *number of players → division → mute → playing method → area on string →
  bowing technique → part of bow → expressive technique → string label* (e.g. `tutti` · `unis./div.` ·
  `con sord.` · `arco/pizz./col legno` · `sul pont./sul tasto` · `trem./sulla corda/…` · `alla punta/al
  tallone` · `con/senza vibrato, glissando` · `IV/sul G`); *"Specify player distribution first … playing
  techniques go afterwards, closest to the relevant notes"*; *"Position a mute instruction after player
  numbers (if these are specified), as the first of any technical instructions, since the player needs time
  to attach or remove the mute"*; *"Mute instructions precede division where no player numbers are given,
  e.g. con sord., div. arco"* (p. 426). Bracketed rider: `div. (arco)` (p. 430), `pizz. (senza sord.)`
  (p. 493). With a dynamic on the same line: `ord. p` (p. 493) but `pp sul tasto` (p. 525) — no rule.

## 5. Instrument-specific (only where placement or form differs)

| instrument | what differs | source |
|---|---|---|
| strings | mute instruction goes FIRST in a combination; `senza sord.` before the first unmuted note, `via sord.` right after the muted passage | Gould p. 426 |
| strings | `sul tasto` need not be cancelled | Gould p. 407 |
| strings, score | `div.` stays above even when the lower part's instructions go below | Gould p. 493 |
| strings, parts | *"the divided part should have two staves in an instrumental part"*; *"In a player's copy, assign a separate stave for each technique"* | Gould pp. 493, 430 |
| brass | `con sord.` / `mute` ↔ `senza sord.` / `open`; horn hand-stopping is `+` over the note, the return a circle, NOT `open` | Gould p. 263 |
| piano | una corda/tre corde: soft-pedal row BELOW the grand staff (§1), may carry a solid line + hook; `con sord.` forbidden for it | Gould pp. 333, 336–337; Stone pp. 269–270; G&L p. 107 |
| harp / l.v. | `l.v.` *"written after the note"*, open tie optional (*"l.v. or a tie alone is sufficient"*); harp: *"Both indications together are unnecessary"*; `l.v. sempre` plate set BETWEEN the harp staves | Gould pp. 72, 363 |
| harp / l.v. | `l.v.` at the end of the open tie, above or below on the tie's side; *"(The l.v. is optional.)"* | Stone p. 240, plate (set in bold italic there — read) |
| guitar | `sul punt.`, `sul tasto`, `flautando` above the stave; cancelled by ord./nat./norm. or a dotted line | Gould p. 381 |
| percussion | damping words above the stave, *"below the stave if more visually helpful"* | Gould p. 291 (text layer) |
| winds/brass, shared stave | `a2`, `I.`/`II.` above (G&L p. 118); mutes above for up-stems, below for down-stems; `1.2. muted` above / `3. (open)` below (Gould p. 530) | |

## 6. Collisions and spacing

- **Stacking order** — Gould p. 427: technique text is the outermost above-stave item for strings
  (bowing signs, pause, string number, fingering, harmonic circle, articulation all go closer); p. 495:
  expression text moved above goes *under* the technique text; Stone p. 169: a measure number goes
  above instructions. Slur: inside the text (Gould p. 407 plate).
- **With dynamics** — instrumental: technique above, dynamic below (all four). Shared stave, two parts:
  *"Dynamics for both parts appear between the stave and the instructions"* (Gould p. 493).
- **Distance from the stave** — no book states one (**UNKNOWN**). Gould p. 492 plate, measured: `arco`'s
  baseline **1.35 sp** above the top line (descender of `pizz.` clears it by ≈0.85 sp); the p. 407 plate
  raises `pizz.` above a high note and stacks `sul / pont.` over a low one — the text follows the local
  notes rather than one baseline (read).
- **Gould p. 319**: *"Centred rests should not be used where the music requires many dynamics or
  technical instructions in the middle of the system, as this space will become cluttered."* — the only
  sentence found that ties technique text to horizontal room.
- **Whether text pushes note spacing**: **UNKNOWN** — no book discusses it for instructions. (Ross's
  sentence that *"The music is spaced to fit the words"* is about lyrics; not read on the scan here.)

## 7. One note vs a passage; parts vs score

- **Passage vs one note** — the instruction holds until cancelled (§3.1); a specific extent takes the
  dotted line + end bracket and then needs no verbal cancel (Gould pp. 493, 427); a transition takes an
  arrow (p. 493). Gould p. 494: a symbol may replace *"copious repeated verbal instructions"* once
  explained. *"Where a technique occurs only occasionally, a short verbal description is more helpful
  than an invented symbol"* (p. 494).
- **Parts vs score** — Gould p. 493: the two-parts-on-a-stave layout *"is acceptable only in a score"*;
  p. 564: advance mute warnings at the first available rest in parts; p. 583: technique text above each
  stave of multi-stave parts; p. 525: shared instructions between staves in a score, but *"where there is
  room, it is always better to give the information to individual pairs of staves to ensure that the
  instruction is included when instrumental parts are extracted"*. Stone p. 162: `take mute` / `mute off`
  warnings appear in parts and *"do not appear in scores"*; p. 175: a *Solo* of the second/third kind
  appears *"only … in the part(s)"*.
