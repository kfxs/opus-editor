# Technique text — `pizz.`, `arco`, `con sord.` on one staff, at a beat

**Plan, 2026-12-29. Nothing built.** Sibelius's *Technique* text (Insert ▸ Text ▸ Technique, his
screenshots in `~/Desktop/SIBELIUS-REFERENCE/technique.png`, `text-menu.png`). Research behind it:
`docs/research/technique-text-books-research.md` (the four books) and
`docs/research/technique-text-engines-research.md` (MuseScore, LilyPond, Verovio, MusicXML, the
Sibelius 2018 Reference). Older pieces: `score-text-roles-research.md` §1.6/§2/§5.1,
`above-staff-ladder.md`, `symbol-anchoring-industry-research.md` §2.

## 1. What it is — and what it is NOT

A short **roman, lower-case** instruction (Gould p. 492: *"roman type is used for … technical
instructions"*, *"not bold"*) that belongs to **one staff** at **one rhythmic position**, standing
**above** the staff. The words may carry music symbols (his screenshot's columns 2–3: ♮ ♯ ♭, note
values, tremolo strokes, harmonic/stopped signs), exactly as an expression already carries dynamics
glyphs.

- ⛔ **Not a `Dynamic`.** That kind is italic, below, and parsed for loudness. Gould's split (roman
  instruction vs italic expression, p. 492) is the reason the books, MuseScore and Dorico keep two roles.
- ⛔ **Not a `GlyphMark`** (a symbol): that is one SMuFL glyph with no words. Technique text is the
  same SHAPE of mark, so it copies the symbol feature's modules one for one (§4).
- ⛔ **Not a line.** The word is a point in every source; a dashed `pizz. - - -┐` is a separate line
  object (engines §3, Gould p. 493). Later, §6.
- ⛔ **Not playback, not yet.** Sibelius matches the word against a playback dictionary; MuseScore
  stores a technique type. Our playback is an early demo — §6.
- ⛔ **Not una corda / tre corde as text above.** All three books that cover them put them in the
  PEDAL row as *u.c.* / *t.c.* (Gould p. 333/337, Stone p. 270, G&L p. 107). §6.

## 2. Decided

| | decision | source |
|---|---|---|
| **Shortcut** | **Alt+T** — ⚠️ not Sibelius's Ctrl+T, which Chrome reserves (new tab) | HIS call, 2026-12-29; may change later |
| **Style** | roman (regular), lower case, words face | Gould p. 492 — every book that speaks agrees |
| **Default side** | ABOVE the staff | all four books; MuseScore, Sibelius, Dorico (LilyPond/Verovio default below as *generic* text) |
| **Order outward** | outside articulations, slurs, dynamics-above, the ottava; inside tempo | Gould p. 427 (*"furthest from a note"*), LilyPond `TextScript` 450, MuseScore/Verovio layout order |
| **Spacing** | takes no horizontal room | every engine; no book says it pushes spacing (UNKNOWN there) |
| **Size** | **the SAME as expression — and lyrics will be too**; only tempo is larger. Both rows 16 pt = 2.13 sp | HIS rule FOR NOW, 2026-12-29 — a house-style DEFAULT, ⛔ not a law: each role keeps its own `textRoles` row so a user's house style can set them apart later. MuseScore 2.02 / 2.02 / 2.02, Verovio 2.25 for all three, LilyPond one `TextScript` for both; Gould p. 438's lyric x-height of one space = 2.14 sp. ⚠️ It LOOKED bigger while the expression was Georgia italic (caps 16 px vs 14); since 2026-12-29 both are ACADEMICO (its real italic now ships — `fonts/fontFiles`), measured identical: 21.3 px, x-height 10, caps 16 |

## 3. The model (proposal — the symbol's shape, with words for a glyph)

```ts
// types/marks.ts — beside GlyphMark
interface TechniqueText {
  id: string
  text: string                   // verbatim; symbols inside it as in Dynamic.text
  beat: Fraction                 // on a slot boundary
  staffId?: string               // absent = staff 0
  voice?: 0 | 1 | 2 | 3          // the event it was added to
  placement?: 'above' | 'below'  // absent = above
}
// Measure.techniques?: TechniqueText[]
```

It is the MUSIC (CLAUDE.md's fragment question): an instruction to the player at a beat, not an
appearance. A hand nudge goes to `engravingOverrides`, keyed by id, like a symbol's.

## 4. Where the code goes — the symbol's modules, renamed

| what | module (copy of …) |
|---|---|
| type + `Measure.techniques` | `types/marks.ts`, `types/score.ts` |
| add / remove / find | `engine/models/techniqueTextOps.ts` (`glyphMarkOps`) |
| the edit + undo label | `engine/commands/techniqueCommands.ts` (`glyphMarkCommands`) |
| text role | a `technique` row in `engine/engrave/textRoles.ts`: words, **regular**, size = the expression row's 16 pt (2.13 sp) — engines 2.0–2.2 sp, no book number |
| the drawing | `engine/rendering/marks/techniqueText/` — a pass at the symbol's rung (450), left edge at the head's left edge (§5 a) |
| select / paint / keys | `interactions/elements/techniqueText.ts` + `techniqueTextKeys.ts`, rows in `ELEMENT_SPECS` / `ELEMENT_HIT_ORDER` |
| drag | `interactions/drags/techniqueText.ts` |
| inline editing | `interactions/text/TechniqueTextSource.ts` (`DynamicTextSource` / `TempoTextSource`) |
| word menu | `menus/techniqueMenu.ts` (`expressionMenu.ts`) |
| Insert ▸ Text ▸ Technique row, Alt+T | `menus/insertMenu.ts`, `shortcuts/ShortcutConfig.ts` |

The two switches that grow a case: Delete (`shortcutWiring`) and the Properties report
(`selectionSnapshot`). Kind name `techniqueText` (two words, so `lint:hubs` counts it only whole).

## 5. Open — his call, one at a time

- ✅ **(a) Horizontal anchor — LilyPond's: the text's left edge at the notehead's LEFT edge.** His rule,
  2026-12-29: *"if is not clear in gould we should use lilypond"* — no book states one. LilyPond's `TextScript`
  sets no self/parent alignment, so its origin sits on the note column's, the head's left edge
  (`define-grobs.scm`; `lily/self-alignment-interface.cc:159-175`; `lily/text-engraver.cc:85-98`); MuseScore
  agrees. ⚠️ Superseded the same day: first recorded as the expression words' point (the head's CENTRE,
  `dynamicMarkAnchor`), before LilyPond was read — half a head to the right of this.
- ✅ **(b) Two voices — DECIDED (his word, 2026-12-29): ALWAYS above to start, the user decides.** No
  per-voice rule: **X** flips a selected technique below / back above, as it does other marks
  (`state/flipSelection`). Gould p. 493 (lower part below, `div.` above), Sibelius and Dorico flip
  voice 2 below; MuseScore keeps all above — a per-voice default stays a possible row later.
- ✅ **(c) Symbols inside the words — DECIDED (his word, 2026-12-29): follow tempo and expression.**
  The symbol is a character in `text`, drawn in the music face by a `techniqueSymbol` row in
  `textRoles` (like `tempoSymbol`); inserted from the word menu and Ctrl+number-pad keys (like
  `tempoMenu` / the expression Ctrl+letters). Words in T2, the symbol columns with the menu in T3.
- **(d) The word list** — default: his screenshot's column 1 (arco … una corda), a row list he can edit.
  (`una corda` / `tre corde` stay in it until the pedal-row form in §7 exists.)

## 6. Phases

- **T1 — model + drawing.** 🔨 BUILT 2026-12-29, his UI check owed. `Measure.techniques` + `models/techniqueTextOps`
  (re-bar carried in `rebarOps`, per staff in `staffContent`), `commands/techniqueCommands` (`engine.technique`),
  the `technique` row in `textRoles`, `rendering/marks/technique/` (drawn from the head's left edge, moved onto its
  row by `techniqueLinePass` right after the symbols — outside them, inside the tempo). The head lookup the
  symbols used is shared as `rendering/marks/eventHead`. Proof: `e2e/technique.e2e.ts` (above the staff, left edge
  at the head's left edge, symbol → technique → tempo with a break test, a stack of two). Made from the console
  until T2: `__technique.add('pizz.')` on the selected notes. ⚠️ No registry box yet (selection is T4), and a
  technique cleared only its own column's ink — ✅ FIXED 2026-12-29: it measures its drawn words and clears every column they cover (a long instruction ran under a high note's ledger lines one beat on; `e2e/technique.e2e.ts`, break-tested). Still stops at the barline.
- **T2 — making and editing.** 🔨 BUILT 2026-12-29, his UI check owed. **Alt+T** on a selected note or rest
  places a PREVIEW and opens the inline box blank over it; Enter / click-away commits placement + words as ONE
  undo entry; an empty box leaves nothing; Escape FINISHES as it does for expression and tempo (changed words
  are kept, an untouched box goes — `TextEditController.escape`). Insert ▸ Text ▸ Technique runs the same
  registered action. Modules: `interactions/text/techniqueEntry` (registered through `wireShortcuts(…).register`
  — the controller and `shortcutWiring` are at their line ceilings) and `TechniqueTextSource`. The renderer
  gained ONE generic seam for the mark being typed in, `RenderPass.suppressedTextId`, ⛔ not a per-kind field.
  ⭐ Hidden, but it KEEPS ITS ROW in a stack (fixed 2026-12-29, `c91ffac7` — his report: editing the lower of two
  techniques dropped the upper one onto the box): the line pass lays it out and files its band; it is only not drawn.
  ⚠️ Nothing selected → Alt+T does nothing (no click-to-place tool). The T1 console helper is gone.
  ⭐ Found in his check, and SHARED by all three text editors (expression, tempo, technique): an open box stayed
  put on screen through a zoom or a scroll. `DomTextEdit` now holds the box in the score's own coordinates and
  `reposition()`s it from the viewport's `onChange` (`e2e/textEditFollowsView.e2e.ts`, break-tested).
- **T3 — the word menu.** 🔨 BUILT 2026-12-29, his UI check owed. Right-click / Menu key while typing:
  `menus/techniqueMenu` — his screenshot's 17 words (roman specimens), then `unis.`, ♮ ♯ ♭ (Ctrl+Num 7/8/9) 𝄪 𝄫
  (SMuFL's chord-symbol cut), the note values (Ctrl+Num 1–6) and breve, the dot (Ctrl+Num .), ← (Ctrl+') → (Ctrl+¡),
  the beamed pair, the bracketed triplet (Ctrl+3 a LABEL only — the browser's), `+` left-hand pizz. (Ctrl+Alt+Num 7).
  ONE table for labels and keys (`techniqueSymbolKeys`). ⭐ The EXPRESSION's way, his steer: a symbol goes into
  the box as an ATOMIC CHIP (`TechniqueTextSource.techniqueSymbolChipHtml` — a multi-codepoint symbol is one
  token; Backspace takes it whole), sized and raised as `em` ratios; drawn by `techniqueRuns` — words in the text
  face, each symbol in the music face at the new `techniqueSymbol` row (16 pt, the words' size = the SMuFL text-face
  convention) standing on the words' baseline. `keepSpaces` moved to `painter/` (tempo + technique).
  ⏭️ Owed his word: the screenshot's `⊥` (Ctrl+Alt+9), `⊤` (Ctrl+Alt+8), `ǂ` (Ctrl+Alt+plus) and the
  notes-with-tremolo-strokes rows (their meaning is not in the screenshot); the accented letters and quotes /
  dashes left to the OS keyboard, as the tempo menu does.
- **T4 — the element**, in three steps, each stopping for his check (his call, 2026-12-29):
  - **T4a** 🔨 BUILT 2026-12-29, his check owed — click SELECTS it (its words recoloured + the dotted guide to its
    note), Delete removes it, a DOUBLE-click or ENTER re-opens its words, and leaving the box leaves it selected
    (the expression's rule). Kind `techniqueText` in `SelectedElement`, `elements/techniqueText` (after the symbol in
    `ELEMENT_HIT_ORDER`), its registry box + guide drawn by `techniqueLayout` and moved by the line pass. Opening a
    box on ANY text mark moved out of `MouseController` into `interactions/text/markEditors` (the hub fell
    252→244 kinds, 1029→1000 lines — ceilings lowered); Enter is `editSelectedText`, asking technique then
    dynamic (App.ts). The commands module is `techniqueCommands` (the family's name, as `tempoCommands`).
    `e2e/techniqueSelect.e2e.ts` drives the real app.
  - **T4b** 🔨 BUILT 2026-12-29, his check owed — a press that travels DRAGS it (`drags/techniqueText`), the ARROWS
    nudge it (`elements/techniqueTextKeys`; plain fine, Ctrl coarse, refused off the page), **Ctrl+Backspace** resets,
    **X** flips above/below (§5 b, a row in `state/flipSelection`). The hand offset is a `techniqueOffset` override
    keyed by the id, riding ON the ladder's row (the symbol's arrangement), applied by the line pass. ⭐ It RE-ANCHORS *"like the expression"* (his call, 2026-12-29): ←/→ and a drag WALK
    it through its lane's events (`walks/techniqueWalk` — the dynamic's port: the stop is the head's x, its own
    staff AND voice), **Ctrl+Shift+←/→** moves it one event (`models/techniqueSlotOps` — the sideways nudge is
    cleared, the lift kept, re-filed across a barline). ⭐ MANUAL MODE (his call, 2026-12-29): two techniques at
    one beat are no longer stacked by the line pass — the second is given the first free row as its OFFSET when it is
    made (`models/coLocatedOffset`), so Properties tells the truth and removing one moves nothing (the 2026-12-29
    section of docs/plans/dynamics-line-and-hairpins-plan.md).
  - **T4c** — in three phases, each stopping for his check:
    - **T4c-1 copy/paste** ✅ 2026-12-29, his check passed. A technique TRAVELS WITH ITS EVENT, the user
      symbol's terms (`clipboard/techniqueClip`, sharing `glyphMarkClip.marksOnEvents` — one rule for "does it come
      with these notes?"): a copied note or rest carries its techniques and their overrides (the hand offset), a
      single-voice paste re-voices them, and a paste over an event takes the destination's techniques with it
      (`rebarOps`, the symbols' (staff, voice) rule). Ctrl+C on ONE selected technique, Ctrl+V on a note: its words
      and side land on that note's event (`elementClipboard`, `engine.technique.addAt`) — cleared of a technique
      already there (manual mode, `models/coLocatedOffset`), ⛔ no offset copied.
      ⭐ **A GROUP OF MARKS with no note** (his report: Ctrl+click a dynamic and a technique — lit — and Ctrl+C copied
      nothing; *"just the text without notes"*): `clipboard/markGroupClip` copies each member as its element clip plus
      its distance from the earliest, and the paste lands the earliest on the selected note and the rest at their
      distance, ONE undo entry, selected as a group. For EVERY mark kind, not only technique.
    - **T4c-2 box (passage) selection** ✅ 2026-12-29, his check passed — `techniqueText` is a `MarkKind`
      (`clipboard/enclosedMarks`): the box takes the techniques its notes carry (`techniqueClip.techniquesOnEvents` —
      the symbols' rule, so it lights what a copy takes), Ctrl+click adds one to a group, Delete removes them, a
      group drag moves them (`drags/markGroup`). The paint moved into the element's `ink` row.
    - **T4c-3 the Properties panel** ✅ 2026-12-29 — a selected technique shows its offset as
      x / y boxes (`windows/properties/panels/techniqueText`, the symbol's row), read from the SAME override the
      arrows, the drag and the creation's free row write; a commit publishes `bus.techniqueOffset` →
      `propertyControllers/TechniqueOffsetController` → `engine.technique.setOffset` (the arrows' page limit, one
      undo entry).

Each phase stops for his UI check.

## 6b. Syrinx, 2026-12-29

The two *(trille)* in `public/examples/syrinx.json` were EXPRESSIONS faked into place (below the staff, hand-offset
≈ 11–12 sp up). Converted to real technique text — above, the expression offsets dropped, his own technique offsets
set by eye. An A/B render of the example moved nothing else but the comma before the first *(trille)* and the
fermata in the bar of the second, ≈ 1 sp LEFT — see the 🐞 below; he kept the new places.

🐞 **OPEN (not fixed): an expression in a bar inflates its notes' `glyphWidth`** (31 px for a 12 px head — the
annotation is counted into the note's box), and `marks/eventHead.eventHeadPoint` centres a symbol on
`originX + glyphWidth / 2`, so in ANY bar holding an expression a symbol (and the technique's guide end) stands
≈ 1 sp right of its head. Found by the Syrinx A/B; the fix is to centre on the HEAD's own width.

## 7. Later — not a queue

Continuation line (dashes ending in a hook — Gould p. 493, drawn ≈ 2 pt dashes / 1.6 pt gaps) ·
playback dictionary (word → sound state, cancelled by `arco` / `ord.` / `senza sord.` — Gould's table
p. 427, MuseScore's import table) · *u.c.* / *t.c.* in the pedal row · one instruction shared by two
staves (Gould p. 525) · capitalisation at a piece's start (UNKNOWN in the books).
