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
| the edit + undo label | `engine/commands/techniqueTextCommands.ts` (`glyphMarkCommands`) |
| text role | a `technique` row in `engine/engrave/textRoles.ts`: words, **regular**, size = the expression row's 16 pt (2.13 sp) — engines 2.0–2.2 sp, no book number |
| the drawing | `engine/rendering/marks/techniqueText/` — a pass at the symbol's rung (450), left edge on the head's centre (§5 a) |
| select / paint / keys | `interactions/elements/techniqueText.ts` + `techniqueTextKeys.ts`, rows in `ELEMENT_SPECS` / `ELEMENT_HIT_ORDER` |
| drag | `interactions/drags/techniqueText.ts` |
| inline editing | `interactions/text/TechniqueTextSource.ts` (`DynamicTextSource` / `TempoTextSource`) |
| word menu | `menus/techniqueMenu.ts` (`expressionMenu.ts`) |
| Insert ▸ Text ▸ Technique row, Alt+T | `menus/insertMenu.ts`, `shortcuts/ShortcutConfig.ts` |

The two switches that grow a case: Delete (`shortcutWiring`) and the Properties report
(`selectionSnapshot`). Kind name `techniqueText` (two words, so `lint:hubs` counts it only whole).

## 5. Open — his call, one at a time

- ✅ **(a) Horizontal anchor — DECIDED (his word, 2026-12-29): the expression words' rule.** The text's
  left edge on the notehead's CENTRE, running right (`rendering/marks/dynamics/dynamicMarkAnchor.ts` —
  prose is anchored, only a pure level centres). Verovio's point too; MuseScore's left edge at the
  head's LEFT edge (half a head further left) is the alternative row. No book states a rule.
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
  (re-bar carried in `rebarOps`, per staff in `staffContent`), `commands/techniqueTextCommands` (`engine.technique`),
  the `technique` row in `textRoles`, `rendering/marks/technique/` (drawn at the head's centre, moved onto its
  row by `techniqueLinePass` right after the symbols — outside them, inside the tempo). The head lookup the
  symbols used is shared as `rendering/marks/eventHead`. Proof: `e2e/technique.e2e.ts` (above the staff, left edge
  on the head's centre, symbol → technique → tempo with a break test, a stack of two). Made from the console
  until T2: `__technique.add('pizz.')` on the selected notes. ⚠️ No registry box yet (selection is T4), and a
  technique clears only its own column's ink — the symbols' first cut.
- **T2 — making and editing.** Alt+T on a selected note/rest places an empty mark and opens the inline
  editor; double-click re-edits; empty on commit deletes; Insert ▸ Text ▸ Technique row.
- **T3 — the word menu.** Right-click / Menu key while editing: his column 1; then symbols if (c) says so.
- **T4 — the element.** Select, highlight, drag (offset override), arrows, Delete, copy/paste,
  Properties panel, **X** flips above/below (§5 b).

Each phase stops for his UI check.

## 7. Later — not a queue

Continuation line (dashes ending in a hook — Gould p. 493, drawn ≈ 2 pt dashes / 1.6 pt gaps) ·
playback dictionary (word → sound state, cancelled by `arco` / `ord.` / `senza sord.` — Gould's table
p. 427, MuseScore's import table) · *u.c.* / *t.c.* in the pedal row · one instruction shared by two
staves (Gould p. 525) · capitalisation at a piece's start (UNKNOWN in the books).
