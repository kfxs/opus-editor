# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Important Rules

- **Never commit or push without explicit permission.** Wait for the user to say "commit" or "push" before running git commit or git push commands.
- **⭐ A new feature adds a MODULE. It does not add methods to `MusicEngine`, `ScoreModel` or
  `ScoreRenderer` — nor a per-kind slice to `PaletteController`, `MouseController`,
  `HighlightController`, `RenderController`, `keypadSync` or `devToolbar`.** The facade may gain a
  one-line delegation; the logic lives in a feature module, in the style of `clefOps` / `markOps` /
  `voiceOps` / `rebarOps` / `TieRenderer` / `FanPass` / `GhostRenderer` / `layout/barWidthRoom` /
  `interactions/elements/*`. **A SLICE TOO THIN TO BE LOGIC IS STILL A SLICE**: if what you are
  adding is the twelfth `case` in a family, add the twelfth *module* and a **row in its table** —
  `ELEMENT_SPECS` + `ELEMENT_HIT_ORDER` (`interactions/elements/chain.ts`), `GHOST_DRAWERS` +
  `ToolGhost` (`engine/rendering/`), `MARKING_TOOL_USES_ARMED_LENGTH`. ⭐ **A ROW OWNS ITS BODY**
  (docs/plans/code-shape-plan-2026-09-19.md): a kind's DRAG is `interactions/drags/<kind>.ts`, armed by
  its own element module (⛔ no `arm…Drag`, field or `handle…Drag` on `MouseController`), and what
  the ARROWS do to it is the `keys` column of its row, `elements/<kind>Keys.ts` (⛔ no
  `nudgeSelected<Kind>` closure or `||` link in `shortcutWiring`). **And a SCORE operation goes
  in the core (`engine/models/**`, `utils/**`, `types/**`), not on `MusicEngine`** — that is the
  *editor's* facade (`docs/DESIGN-PRINCIPLES.md` §5). ⛔ **Nor as a new forwarder on `ScoreModel`**:
  a new caller imports the ops module and calls `xOps.fn(model.getScore(), …)` itself — the
  forwarders already there stay, and their count only falls. An IMPORT lint cannot check any of this: putting
  the logic in the wrong layer imports nothing, and a slice in the wrong file imports exactly what it
  would have imported from the right one. ⭐ So it is COUNTED instead: `npm run lint:hubs` (in
  `build:check`) holds, per hub, how many identifiers name an element kind, and that number may only
  FALL — a failing `lint:hubs` means the logic wants its own module, ⛔ not a raised ceiling. See `docs/ARCHITECTURE.md` §"A new feature adds a MODULE"
  for the measurements that made it a rule — extraction without it was undone in nine days, and the
  first version of the rule protected only the three files it named while the growth moved to the
  five it did not.

- **⭐ An engraving-convention question starts at `reference/README.md`, before any web search.** It
  is the tracked manifest of the engraving library — which treatises we hold on disk (gitignored),
  *what each one answered*, the routes that still work, and **the dead ones, marked as dead**. On
  2026-08-17 the archive.org copy of Gould's *Behind Bars* went dark mid-investigation, and two
  agents spent most of their budget rediscovering that; the stale search index still lists it, which
  is what makes the mistake repeatable. ⛔ When a source cannot be reached, the honest report is
  **UNKNOWN** — never "the books are silent", and never a plausible rule with no source behind it.
  ⭐ And a SCAN beats an OCR whenever the question is *what did they draw*:
  a book's engraving can be measured, which is how Gould's p. 111 examples were found to disagree
  with the formula attributed to her.

- **⛔ An engraving NUMBER is never a blocker.** Every distance, thickness, ratio or slope is one
  house style's DEFAULT, and the user will be able to change it — so no default is definitive.
  When work needs a number that is unresearched or undecided: use what runs today (or the
  best-sourced option), build it as a changeable row rather than a constant, note the research as a
  follow-up, and keep going. Research is still wanted (it becomes the preset menu); it never stops a
  phase. Before calling a number "open", grep the feature's own module — it may already be decided.
  See `docs/plans/own-engraving-engine.md` §0.3 rule 13.

- **⭐ Before a new field joins `Score`, `Measure` or `StaffInfo` — or a new kind joins
  `engravingOverrides` — ask: *is it the MUSIC, or is it THIS APPEARANCE of the music?*** The type
  `Score` is a FRAGMENT: one music that may one day be used twice in a document, straight in one
  place and on a path in another (`docs/plans/fragments-and-calligram-model.md` §5, §9b — a
  discussion, nothing built). A note, a sign, a mark, a hand nudge on one of them is the MUSIC and
  goes in as always — ordinary features are not affected. ⛔ What exists only because of WHERE the
  music was laid out is the APPEARANCE — a line or page break, a page, a title or text frame, a
  path, anything keyed by "the system this bar opened" — and it does not join the fragment without
  his word: stop and ask.

## Project Overview

A music score editor with its own engraving engine (first built on VexFlow, which was removed —
docs/history/vexflow-removal-map.md) and WebAudioFont, in plain TypeScript (no UI framework —
Vue was removed, see docs/history/remove-vue-plan.md). Users can add/edit notes on a staff, play back the
score, and export/import JSON.

## Tech Stack

- **Framework**: **none.** Vue was removed (docs/history/remove-vue-plan.md) — the editor is plain
  TypeScript and the DOM. ⚠️ Do not add a UI framework, and do not write UI as if one were
  coming; `lint:boundary` refuses framework imports. New UI follows `windows/` and `menus/`:
  a module that builds its own elements and subscribes to state.
- **Notation Rendering**: our own engine (`engine/engrave`, `engine/rendering`, painted by
  `rendering/painter/SvgPainter`). ⭐ VexFlow is GONE from `package.json` (S14 of
  `docs/history/vexflow-removal-map.md`), and `lint:boundary` refuses the import in every file, specs and
  `e2e/` included. The code ported from it is credited in `NOTICE`. S15 took the names too (`ScoreRenderer`; the
  SVG's groups carry their BARE class and id — no `vf-` prefix).
- **Audio Playback**: WebAudioFont (sampled General MIDI; samples fetched from CDN at play time)
- **State Management**: `EditorState` — one plain object behind an emitting Proxy
  (`interactions/state/EditorState.ts`). `subscribe(fn)` fires once per top-level write, and that IS the
  app's reactivity: the toolbar, Keypad, Properties window, score cursor and gutter are all just
  subscribers. ⚠️ Only TOP-LEVEL writes emit — mutating a nested value (`state.selectedItems.set(…)`,
  or a field of the armed tool) is invisible, so always REASSIGN the field.
- **Styling**: Tailwind CSS
- **Build Tool**: Vite (as a bundler/dev server — no framework plugin)
- **Testing**: Vitest (unit) + Playwright (E2E)

## Commands

```bash
npm run dev        # Start dev server
npm run build      # Production build
npm run build:check # Type check + build
npm run test       # Run unit tests (vitest)
npm run test:e2e   # Run the browser GEOMETRY suite (playwright; starts its own vite on :5199)
npm run bake:keypad # Re-bake the Keypad's Beams/Tremolos drawings to outlines after tuning a recipe
                   #   (docs/how-it-works/keypad.md); `keypadBakedIcons.test.ts` is red until you do
npm run audit:tests # Report source modules with no spec naming them
```

## Project Structure

See `docs/ARCHITECTURE.md` for the full layer map, the framework-agnostic
boundary, the "where does X live?" table, and the domain glossary. The
dependency direction is `App.ts → interactions → engine`.

```
src/
  App.ts            # The app: builds the score DOM, constructs the controllers,
                    #   owns the lifecycle. No framework.
  dev/              # SCAFFOLDING, deliberately kept: devToolbar + scoreJsonPanel
                    #   (the strip around the viewport) + renderCensus. Reads state,
                    #   calls the palette; the viewport never knows it exists.
  interactions/     # The framework-agnostic EDITOR — folders only at its top level:
                    #   controllers/ (Mouse/Keyboard/Selection/Highlight/Palette/Render/Gutter +
                    #     ViewportHost (DOM⇄viewport) + shortcutWiring + the sync modules) ·
                    #   state/ (EditorState, the selection, inspectedElement, toolGhost) ·
                    #   propertyControllers/ (one per Properties seam) · stamps/ (what a click of an
                    #     armed tool makes, + the span-tool tables) · walks/ (what a drag or the arrows
                    #     do to a mark) · lanes/ (what the last render says a mark may step to) ·
                    #   clipboard/ · text/ · io/
                    #   elements/ — one module per selectable kind: its hit-test, how it paints,
                    #     the drag it arms and its `keys` row (`<kind>Keys.ts`); `chain.ts` is the table.
                    #   drags/ — ⭐ one GESTURE per drag, state in its closure. `MouseController` holds
                    #     ONE and knows none: `gesture.ts` is the contract, `bodyDrag` / `heldDrag`
                    #     the two frames a mark's walk is a row of, `markEnd` the squares' table.
  bus/              # The UI NOTICEBOARD: one `EditorBus` object of publish/subscribe
                    #   seams that `interactions/` and `windows/` both pin to, so neither
                    #   imports the other. Import `{ bus }` from '@/bus' — never a store
                    #   by name. Per-store modules keep their doc comments.
  menus/            # The menu primitive (MenuLayer + MenuItem + placement), the score's
                    #   right-click Insert menu — and the MENU BAR. ⚠️ THE BAR IS THE DEMO'S
                    #   CHROME, NOT THE APP'S UI: the real interface is undecided and may have
                    #   no bar at all, so its titles/grouping are provisional guesses. Every ROW
                    #   runs a command that already existed (a registered shortcut action, a
                    #   PaletteController method, a window's own toggle) — nothing is
                    #   reimplemented for it, so deleting the bar deletes a list of LABELS.
                    #   `buildMenuBarTitles()` in menus/index.ts is the whole running order.
                    #   Read docs/how-it-works/menus-design.md before treating any of it as settled.
  shortcuts/        # Keyboard shortcut definitions
  engine/           # Framework-agnostic music engine
    MusicEngine.ts        # Facade — coordinates the components below
    NoteEntryCoordinator.ts # Note placement: click → beat, collision, the ORDER of the steps, the commit.
                          #   ⛔ What the entry DOES to the score is `models/` (spanningNoteOps · entryOverwriteOps ·
                          #   durationChangeOps · tupletEntryOps) — a new entry rule goes there, not back here
    commands/             # ⭐ One module per MARK family — `<family>Commands(ctx)`, the editor's
                          #   half of an edit: the ops call, the LIMIT that may refuse a hand-nudge,
                          #   the undo entry. `commandContext` is what they are built from;
                          #   ⛔ what a mark IS stays in `models/<family>Ops`.
    ElementRegistry.ts    # Authoritative hit-testing + pixel↔position
    ViewportModel.ts      # Scroll/zoom viewport state
    models/               # ScoreModel (data model), CollisionDetector,
                          #   clearOps (⭐ a cleared REGION is refilled by the METER, once —
                          #     docs/plans/clear-range-plan.md; ⛔ never one rest per deleted slot,
                          #     and ⛔ never past the region's edge),
                          #   🚧 scoreTextOps (the title + composer as ONE table — SKETCH),
                          #   spanFromNotes (⭐ "which notes did the user mean?" — ONE answer for
                          #     the five span creates) + tieOps (ONE rule for a tie's target)
                          #   + deleteNoteOps / convertToRestOps (⭐ one note's delete / silencing, and the
                          #     REPAIR the bar is owed; the facade keeps the undo LABEL + one `mutate`)
                          #   + restFillOps · slotPlacementOps · measureOps (the fill, the rests a new slot
                          #     evicts, making a measure — ⛔ `rebarOps`/`voiceOps`/`tupletOps` IMPORT these:
                          #     there is no `*Deps` callback bundle left but `ClearRangeDeps`' two)
    layout/               # WHAT the music is drawn on, HOW MUCH ROOM the music earns, and
                          #   derived-view arithmetic off the LAST RENDER (⛔ layout/ may not import
                          #   rendering/ — lint:boundary; MeasureLayout, the HORIZONTAL casting-off,
                          #   + MeasureWidthCache + layoutConfig + thinLineWeight live HERE): surface (canvas
                          #   vs page — authored input, the one member here that isn't
                          #   derived) + pageCastOff (the VERTICAL casting-off) + spacing
                          #   (⭐ THE SPACING RULE — Gould's 3.5×√t + the spring solve, pure)
                          #   + spacingPadding (the INK: measured extents (incl. FLAGS), HEIGHTS
                          #   + a padding table keyed by the PAIR; ⛔ a new drawn element adds a ROW here,
                          #   never a constant elsewhere) + kerning (⭐ two inks only clash where
                          #   they share a vertical BAND — the located ink boxes and what may
                          #   tuck under what) + measureColumns (a measure → its COLUMNS)
                          #   + dotGap / accidentalGap (⭐ the two gaps the 2026-09-14 survey found
                          #   NO shared law for — sourced ROWS, armed by `__dots` / `__accidentals`;
                          #   ⭐ ONE number feeds the ROOM and the INK in each)
                          #   + handSpace (⭐ space added by hand is stored at its NATURAL size, drawn at
                          #   its line's spread; a gesture converts through it)
                          #   + barWidthRoom (the gesture's closed form) + measuredRoom (what
                          #   the ElementRegistry says a column/bar can still give up)
                          #   + barlineSign (⭐ what a boundary's sign is MADE OF — the ONE owner
                          #   of a final bar's / repeat's extent; ⚠️ WHICH sign stands there, and
                          #   whether it may carry wings, is the SCORE's: `models/boundarySign` —
                          #   the core may not import `layout/` or `fonts/`, lint:boundary)
                          #   + ⏸️ softmaxSpacing (VexFlow's softmax, PORTED only because a clef change
                          #   after a bar's last onset still stands where it puts it — his call;
                          #   ⛔ don't build on it: it goes with the clef review, map §9.4 #5)
    rendering/            # ⭐ The renderer's CORE at the top (ScoreRenderer, RenderPass, renderTypes,
                          #   CoordinateMapper, the redraw keys, PagePass) and nine folders:
                          #   engraved/ (the `Engraved*` classes, NoteBuilder) · format/ (columns,
                          #   modifier columns, spacingPass) · painter/ (SvgPainter, glyphPainter,
                          #   svgDrawGroup) · staff/ (stave frame + signs, barlines, key signature) ·
                          #   beams/ · curves/ (slur + tie) · marks/{dynamics,tempo,lines}/ · ghosts/ ·
                          #   eye/ (⭐ a BENT STAFF — `engrave/staff/staffSpine`: a staff is a PATH; lines
                          #   drawn FROM it, each note/clef/barline a RIGID BLOCK placed ON it by ONE
                          #   affine, ⛔ never deformed. `spineScore` reads the open score; shown by
                          #   `__spine.circle()` in its own panel — ⛔ the real canvas asks no spine yet.
                          #   ⭐ `spineSpacing`: WHERE a column stands is the PAGE's spacing asked for one
                          #   justified line — spacing is 1-D, the path only maps it — spaced on the arc
                          #   where the DEEPEST ink stands (a loop's inside is shorter). A BEAMED GROUP is
                          #   one block (`beams/beamGroups` is the page's grouping, shared): beam straight,
                          #   stems parallel, each HEAD placed where the path puts it at its own depth.
                          #   ⭐ docs/plans/bent-staff-plan.md §5 is the PORT MAP — what the spine lacks).
                          #   ⭐ `invisibles` — View ▸ Invisibles: a kind switched off is drawn AS IF FOR PRINT; a new
                          #   hideable object joins `hiddenObjects`, ⛔ not a new row (docs/how-it-works/invisibles.md).
                          #   What follows names the modules that carry a rule — FanPass, GhostRenderer
                          #   (+ HeaderSignGhost / MarkGhost — S11: a ghost drawn by the score's OWN
                          #   classes on our surface, ⛔ never a throwaway VexFlow stave/voice/formatter),
                          #   PagePass (the sheets, drawn behind the music)
                          #   + modifierColumns (S9b — ⭐ OUR modifier contexts, built where
                          #   `joinVoices` built VexFlow's; the modifier rules plug in here)
                          #   + columnFormat (S9h — ⭐ OUR `Formatter.format`: the beamed rests, the
                          #   tick columns, and the softmax walk that `spacingPass` then overwrites)
                          #   + barVoice (S9i — ⭐ OUR `Voice`: a bar's voice, its tick bookkeeping and
                          #   its draw loop; the arithmetic is `layout/tickCount`, VexFlow's `Fraction`
                          #   transcribed — ⛔ it never reduces: a column is keyed by a NUMERATOR)
                          #   + 🚧 ScoreHeaderPass (⛔ A SKETCH — the title + composer at the
                          #     head of page 1; read docs/plans/score-header-sketch.md before
                          #     touching it, and ⛔ do not grow it: the real thing is a FRAME
                          #     of engraved TEXT ITEMS and this is to be thrown away)
                          #   + spacingPass
                          #   (⭐ WHERE each column goes — the model's x's, post-format)
                          #   + BarlineRenderer (⭐ WE draw every barline that ends a bar —
                          #   plain, final, both repeats; VexFlow keeps only the line that
                          #   OPENS a system. docs/plans/barline-types-plan.md §4.6)
                          #   + barlineGap (⭐ the JOIN: the same sign's strokes crossing the
                          #   space BETWEEN two staves — ⛔ never inside `inStaffSpace`, and
                          #   ⛔ never the dots. docs/plans/barline-join-plan.md)
                          #   + SvgPainter (⭐⭐ S13b — THE PAINTER: VexFlow's `SVGContext` transcribed;
                          #   every `DrawContext` on the page is one. ⚠️ its markup is a contract —
                          #   attributes diffed against the group, key order, 3-place rounding)
                          #   + glyphPainter (⭐⭐ THE ONE PLACE a glyph is resolved, measured and
                          #   stamped — no VexFlow since S13a: faces from `fonts/fontCategories` +
                          #   `fonts/fontFace`; ⛔ never measure or stamp a glyph in your own file)
                          #   + EngravedModifier (S12b — ⭐ a note's MODIFIER as ours: the contract the
                          #   note drives, transcribed once; dot/accidental/articulation/
                          #   tremolo/annotation extend it. `attachModifier` is THE way onto a note
                          #   (no cast since S12j-d3) — ⛔ never `note.addModifier(ours)` in your own file;
                          #   likewise `staveFrame.standOn`/`staveOf` for a stave, `stemOf` for a stem)
                          #   + EngravedHead (S12j-a — a notehead as ours, in the note and the fan)
                          #   + EngravedClefChange (S12j-e — an INLINE clef change as ours: VexFlow's
                          #   `ClefNote` transcribed; ⚠️ its ticks are a 256th to the COLUMNS, §9.4 #6) —
                          #   and a note's TICKS are ours (S12j-c, `EngravedNote` over `layout/tickCount`,
                          #   ⛔ unreduced); `columnFormat.TickColumn` / `modifierColumns.ColumnModifiers`
                          #   are plain classes since S12j-b (no cast in since S12j-e)
                          #   + staveFrame / noteRuler / signRun (⭐⭐ THE ONE PLACES a stave (ours since
                          #   S12h) / a `StaveNote` is asked where its lines, bar, heads, stem or signs are —
                          #   docs/history/vexflow-removal-map.md S2/S3. ⚠️ LIVE getters, ⛔ never a
                          #   snapshot: `getNoteStartX` formats the stave, and readers ask a note
                          #   BEFORE its draw too. ⛔ Never call those methods in your own file)
    scene/                # ⭐⭐ WHAT WAS DRAWN, as VALUES — `Scene` + `SceneRecorder` + `sceneBox`
                          #   (⭐ THE RULER: a box COMPUTED from the drawing, ⛔ never measured off
                          #   the page nor asked of a VexFlow object — P6a; it answers NULL rather
                          #   than guess at a glyph we have not measured), a
                          #   `DrawContext` that records instead of painting. ⛔ no DOM, ⛔ no
                          #   vexflow, ⛔ no models. `ScoreRenderer.recordScene(fn)` tees it onto
                          #   the real painter ⇒ ⭐ GEOMETRY IS A UNIT TEST. ⚠️ It sees what went
                          #   through the pass's surface — heads, stems, beams, staff lines, signs —
                          #   ⛔ NOT what is still drawn straight on the painter (the TUPLET's number
                          #   and bracket, `pointerRect` hit targets), ⛔ nor an INK EXTENT.
                          #   docs/plans/own-engraving-engine.md §7.2, P1d
    paint/                # ⭐⭐ THE SURFACE WE DRAW ON, declared by US — `DrawContext` (20
                          #   primitives; the 20th is `bezierCurveTo`, U1's curve)
                          #   + `DrawGroup` (placement/inkBox/discard/tag/tagLast)
                          #   + `Affine` (⭐ a PLACEMENT is a matrix, ⛔ never an x/y).
                          #   ⛔ no DOM, ⛔ no vexflow, ⛔ no models. A pass takes
                          #   `RenderPass.context`; `RenderPass.painter` (our `SvgPainter`) and
                          #   `svgNode()` are the DOM that is LEFT, and `npm run lint:paint` holds
                          #   `svgNode`'s ceiling (it may only fall). docs/plans/own-engraving-engine.md P1b/P1c
    engrave/              # ⭐⭐ WHAT SYMBOLS, WHERE — music → ink through `paint/`, and the home
                          #   P3 moves the NOTE into one piece at a time (docs/plans/note-engraving-plan.md).
                          #   ⛔ no DOM, ⛔ no vexflow (lint:boundary). `notes/ledgerLines` (P3a — the
                          #   ONE owner of the rule AND its ink, where three copies used to be) and
                          #   `notes/flag` (P3b — ⭐ its FONT REACH is a named argument, not a hidden
                          #   `measureText`) + `notes/modifierStart` (S5a — where a note offers its
                          #   modifiers a place to stand; the old monkeypatch is its `MarkAnchor` input)
                          #   + `notes/noteGeometry` (S6 — a note's x's, its displaced heads' room, the
                          #   tie's left end; `EngravedNote` answers the beam's, tuplet's and tie's
                          #   questions from it — VexFlow's getters, transcribed)
                          #   + `notes/keyLines` (S6d — ⭐ WHAT EACH KEY PUTS ON THE STAFF: its LINE
                          #   (`staffLineForSpelling`, the rule the fan already used), its head GLYPH, and
                          #   VexFlow's coarse second-apart flag; ⛔ NOT the displacement walk, which is
                          #   `rendering/format/chordHeadLayout`'s and answers a different question)
                          #   + `notes/stemLength` (S6e — ⭐ HOW FAR A STEM RUNS: its tip, its base, the
                          #   signed stroke; 3½ sp is `STEM_LENGTH_PX`, the ONE inherited row the research
                          #   CONFIRMS; ⛔ not how much EXTENSION the note asks for — that reads a flag)
                          #   + `curves/slurSearch/` (⭐ LilyPond's SLUR SEARCH, ported whole and audited — pure, in
                          #   LilyPond's space; the presets + P8 switches are `rendering/curves/slurSolvers` / `slurRules`,
                          #   docs/plans/slur-search-plan.md)
                          #   + `marks/tupletPlacement` (S8a — ⭐ how far OUT a tuplet's mark stands:
                          #   outside everything on one side, pushed by whichever note reaches FURTHEST;
                          #   ⛔ a max over the group, never a sum. Airs are a named table, ⚠️ Gould
                          #   disagrees with two and it is written down, not acted on)
                          #   + `notes/restAlign` (S9h — where a rest inside a beam sits) + `notes/voiceStack` /
                          #   `dotStack` / `accidentalStack` / `articulationStack` /
                          #   `annotationStack` (S9c–g — ⭐ the RULES a column runs: VexFlow's `StaveNote/
                          #   Dot/Accidental/Articulation/Annotation.format` transcribed EXACTLY, run by
                          #   `rendering/format/modifierColumns` — ⛔ no opinion added; the research docs are
                          #   their menu). ⭐ `rendering/engraved/EngravedNote` WAS the seam where a
                          #   `StaveNote` kept answering while it stopped painting; since S12j-d3
                          #   it is a plain class of ours, importing nothing of VexFlow's.
                          #   + `staff/staffFrame` (⭐⭐ THE ONE module that does staff-line
                          #   arithmetic — `StaffFrame` + `BarFrame`; ⛔ never `top + n × space`
                          #   in a reader, rule 5) + `notes/noteRuler` (the questions a reader asks
                          #   of a drawn note — ⛔ not its BOX, which is P6b's per-reader work)
                          #   + `staff/signRun` (the signs a bar opens and ends with, and where)
                          #   + `staff/signWalk` + `staff/barlineMetrics` (⭐ OUR walk — `Stave.format()`
                          #   transcribed — sets each sign's own `signX`, `rendering/staff/staveSign`)
                          #   + `header/clefSign` / `header/meterSign` (what a clef / a meter DRAWS —
                          #   glyph, line, face, the meter's rows from the MODEL — today's rows)
                          #   + `inheritedDefaults` / `inheritedFonts` (the numbers and faces
                          #   taken from VexFlow, today's values as sourced ROWS)
    audio/                # PlaybackEngine + InstrumentPlayer seam (WebAudioFont)
                          #   + equalTemperament (⭐ THE FIRST TUNING — the ONLY place a written pitch
                          #   becomes a key number; ⛔ never asked which is higher or the same)
  testing/          # SPEC SUPPORT shared across folders — `engineStubs` (the renderer + playback
                    #   `vi.mock` FACTORIES; ⛔ imports nothing of the engine's), `makeEngine`, `fakeSvg`.
                    #   ⛔ Only helpers whose BODIES were identical live here: a spec's `note()` /
                    #   `score()` builder is its own fixture and stays in the spec
  types/            # TypeScript interfaces, one file per domain: duration · pitch · tuplet · notes ·
                    #   signs · marks · engravingOverrides · score. ⭐ `music.ts` is the BARREL —
                    #   import from `@/types/music`; ⛔ a new type goes in its chapter, not the barrel
  utils/            # Pure helpers — fraction, meter, rebar, restFill,
                    #   beaming, clefUtils, pitchSpelling, dynamics, durations,
                    #   alterationSigns (⭐ THE SIGN TABLE — id, SMuFL glyph, rank; a new sign is a ROW),
                    #   pitchOrder (⭐ which pitch is higher, AS WRITTEN — line, then rank; ⛔ never MIDI),
                    #   lanes (voiceOf/staffOf — absent means the first one),
                    #   measureCapacity (how much fits in a bar)
```

**The framework-agnostic boundary is enforced by `npm run lint:boundary`** across
`engine/`, `interactions/`, `bus/`, `windows/`, `menus/` and `dev/` — it is a ratchet
kept in place after Vue's removal so a framework cannot creep back in. The same check
now also holds the layer arrows: `engine/`/`interactions/`/`bus/` may not import
`dev/` (which is why `dev/` really does delete cleanly — the engine talks to
`engine/RenderProbe.ts`, and `App.ts` injects the census), and **`engine/` as a whole**
— not just the score layer (`utils/`, `types/`, `engine/models/`) — may not import
`interactions/` or `bus/`. ⚠️ That last arrow was documented in three places and checked
in none until 2026-07-28: a `tool: MarkingTool` parameter in `ScoreRenderer` passed all
four gates. When the engine needs to be told what the editor has armed, the ENGINE
declares the vocabulary and the editor translates into it — `engine/rendering/ghosts/ghostTypes.ts`
+ `interactions/state/toolGhost.ts`, the same shape as `engine/RenderProbe.ts`.

## Core Types (src/types/music.ts)

Pitch is stored as **spelling** — `step` + `alteration` + `octave` — **not** as a raw MIDI integer.
⭐ `alteration` is an ordered LIST of signs (`['sharp']`, `['doubleFlat']` — the SMuFL name without its
prefix), one row each in the sign table `utils/alterationSigns`; ⛔ ABSENT when unaltered, never `[]`
and never a lone natural (the natural is what the bar's rule DRAWS). Write it with `alterationField` /
`setAlteration`, compare with `sameAlteration`; an update sets it when the KEY is present
(`'alteration' in updates`), so a change to a natural passes `alteration: undefined`. Rests leave the
pitch fields undefined. What a sign SOUNDS like is `engine/audio/equalTemperament`'s table alone.
⭐ The DRAWING speaks `DrawnSignId` — a sign id, `'natural'` (`NATURAL_SIGN`, a row a pitch never
stores) or ♮♯ / ♮♭ (`NATURAL_BEFORE_SIGNS`, K5 — the pitch stores the plain sign + `naturalBefore`): `displayedAccidentals` answers it, the glyph is its ROW's, the ink rows are keyed by it.
⭐ The EDITOR's accidental (`Accidental` — armed, toggled, lit, the accidental tool) IS a `DrawnSignId`
since K1; a Keypad sign key is a SLOT holding one (`windows/keypad/keypadSignSlots`, a slot is its key;
`__keypad.slot('/', 'flat')` reassigns it). ⛔ `'#'`/`'b'`/`'n'` survive only as a label's text.
⭐ Which pitch is HIGHER is asked of `utils/pitchOrder` (the staff's order — line, then the sign's rank
in `utils/alterationSigns`); ⛔ never by converting to MIDI, which only playback (`engine/audio/`) needs.
A typed letter's octave is the nearest LINE in staff steps (`pitchOrder.octaveNearest` / `octaveAbove`).
Specs write a fixture's alteration as a number through `testing/signs` (`withSigns(1)` = a sharp).
`beat` is an exact `Fraction` (see the Fraction/float invariant in ARCHITECTURE.md).

```typescript
// Public flat Note — what addNoteAtBeat / getNote / updateNote return:
Note: { id, step?, alteration?, octave?, duration, dots?, measure, beat (Fraction),
        isRest?, stemDirection?, tiedTo?, tiedFrom?, voice?, staff?, ... }
// Container shapes — getScore() / exportJSON() serialize these directly:
Measure: { id, number, slots: ChordRest[], timeSignature, clefs?, dynamics?,
           tempos?, tuplets, ... }
Score: { id, title, composer?, measures[], staves?, staffGroups?, slurs?,
         engravingOverrides? }
```

> Note: `Score` deliberately has **no** `tempo` / `keySignature` /
> `defaultTimeSignature` / `clef` field — every one of those is resolved
> **positionally** (tempo/meter from `Measure.tempos`/`timeSignatureChange`,
> clef per-staff from `Measure.clefs`), never stored globally. `types/music.ts`
> records why on each (a global would silently mean "the value at bar 1 beat 0" —
> the conflation that made the old `score.clef` bleed across staves).
>
> `ScoreModel` works internally on a richer `Chord / NotePitch / Rest / ChordRest`
> model (the "voice-ready" shape stored in `Measure.slots`) and projects the flat
> `Note` above for the public note API. See `src/types/music.ts` for the full,
> authoritative definitions.

**Duration values**: `'longa'`, `'breve'`, `'w'` (whole), `'h'` (half), `'q'` (quarter), `'8'`, `'16'`, `'32'`,
`'64'`, `'128'`, `'256'`, `'512'` — `DURATION_INFO` (`utils/durations.ts`) is the source of truth; a rule
asks what a note HAS (`durationFlags`, `NOTE_DURATION_ROWS`), ⛔ never a list of these
(docs/plans/other-durations-plan.md).

**Clef types**: `'treble'`, `'bass'`, `'alto'`, `'tenor'`

## MusicEngine API

The `MusicEngine` class is the main interface between UI and engine. Curated
summary — see the class for the full surface (clefs, meter, dynamics, tempo,
slurs, tuplets, staff spacing, engraving overrides each have their own methods).
⭐ The seven MARK families' commands live in `engine/commands/<family>Commands.ts` — ottava, pedal,
trill, hairpin, slur, dynamic, tempo — each built from a `CommandContext` (the undo seams + the
page/band limits) and reached as `engine.<family>.<command>(…)`, e.g. `engine.ottava.nudgeOttava(…)`.
The TIE and the BEAM have theirs the same way (`engine.tie`, `engine.beam` — the beam's nudge also refuses a
stem under `layout/beamStemFloor`).
⛔ A new command for such a family goes in its commands module, never back on `MusicEngine`; the
facade keeps the family's READS (`getOttavaById`, …). ⭐ Every edit ends with ONE `mutate(description)`
(undo entry + dirty flag); a drag frame is `markDirty`, its drop `commitPreviewed`. A commands spec
stands on `commands/fakeCommandContext.ts` — a real `ScoreModel`, no engine. See
docs/plans/code-shape-plan-2026-09-19.md, Phase 3.5:

```typescript
// Note / rest entry — returns the flat Note; null when placement is rejected
addNoteAtBeat(params: NoteParams): Note | null
addNoteAtPosition(coords, duration, accidental?, dots?, ...): Note | null
addChordNote(params: NoteParams): Note
updateNote(noteId: string, updates: Partial<NoteParams>): Note
deleteNote(noteId: string): boolean
convertToRest(noteId: string): Note | null
pasteEvents(...)                 // clipboard paste — reuses the rebar pipeline

// Undo / batching — every mutator saves an undo entry; runBatch makes N edits atomic
runBatch(description: string, fn: () => void): boolean
undo(): boolean; redo(): boolean; canUndo()/canRedo(): boolean

// Rendering
renderScore(): void
renderScoreWithPreview(coords, duration, ...): boolean   // + one ...Ghost() per tool
clearCanvas(): void
getViewMode()/setViewMode(mode: ViewMode)                // paged vs linear view

// Coordinate mapping
pixelToMeasure(coords: PixelCoordinates): number
pixelToPosition(coords, barQuarters): { measure, beat, spelling, staff }

// Playback
play(): Promise<void>; pause(): void; stop(): void
seekToMeasure(measureNumber: number): void; setVolume(volume: number): void

// Import/Export
exportJSON(): string
loadJSON(json: string): void
```

## Key Implementation Details

- **Stem direction**: Calculated based on pitch relative to middle line (B4 for treble clef). `NoteBuilder` sets it with `setStemDirection()` after creating the `EngravedNote` — a habit from VexFlow, whose constructor ignored the option; ours honours `stemDirection`.
- **Coordinate mapping**: ScoreRenderer stores measure bounds; CoordinateMapper converts between pixels and musical positions.
- **Collision detection**: CollisionDetector checks for overlapping notes at same beat/pitch.
- **Rest handling**: Empty beats are filled with rests automatically.
- **The selection is TWO things, deliberately**: `selectedItems`/`selectedNoteId` is the multi-select of NOTES (an anchor and a pivot), and `selectedElement` is the ONE on-score element picked for edit/delete — a discriminated union (`SelectedElement`) covering clef, meter, barline, dynamic, tempo, tuplet, slur, tie, articulation, accidental, a bracketed accidental's brackets (`accidentalEnclosure`), dot, a parenthesised head's brackets (`headEnclosure`), stem, flag (`noteFlag`), beam (`beamGroup` — the whole beam of a group, by its first note; ↑/↓ or a drag push it, its two end SQUARES tilt it — picked by a click or `Tab`, then the arrows move that end; stored RELATIVE to its stems as `beamOffset { start, end }` so `x` keeps its shape; Properties has offset / start / end boxes → `bus.beamOffset` → `BeamOffsetController` → the same `engine.beam` step, limits included), tremolo and measure-range. Selecting IS clearing, so there is no clear-list to keep in sync, and every new element kind MUST join the union. Each kind is then ONE module in `interactions/elements/` — its hit-test, how it paints (its `highlight` and `ink` rows, handed a `HighlightContext` — ⛔ no `apply…` on `HighlightController`, which is only the layer's undo log; a handle's registry type it adds joins `HIGHLIGHT_OWNED_TYPES`), the drag it arms (`interactions/drags/`) and what the arrows do to it (its `keys` row: `nudge` / `reset` / `reanchor` / `cycle`) — plus a row in `ELEMENT_SPECS` (total over the union) and, if a press can land on it, a position in `ELEMENT_HIT_ORDER` (⭐ that array's ORDER is the answer to "who wins a press two glyphs both cover"). `assertNeverElement` still names the two sites that stay switches: Delete (`shortcutWiring`) and the Properties report (`selectionSnapshot`). Always *reassign* the field, never mutate it in place.
- **Marking tools**: the armed stamp/entry tools (clef, time signature, dynamic, tempo, articulation, accidental, tie, dot, a parenthesised head's brackets, rest) are ONE `selectedMarkingTool` union on `EditorState` (`interactions/state/EditorState.ts`) — arming a tool clears the others, and every new tool MUST join the union. Always *reassign* the field, never mutate it in place: the observable Proxy only traps the SET.

## Testing

Unit tests are co-located with source files (`*.test.ts`). Run with `npm run test`.

**A spec is named after its subject, sitting beside it: `Subject.topic.test.ts`.**
A source file splits by *structure*, a spec splits by *topic*, so `ScoreModel.ts`'s
spec has grown chapters — `ScoreModel.fan.test.ts`, `ScoreModel.barWidth.test.ts` —
each still importing `./ScoreModel`. Name a new chapter after the module its
`expect(...)` identifiers are on, **not** its dominant import: the four
`MeasureLayout.*.test.ts` files all construct a `ScoreModel`, but it is the fixture,
not the subject. A test that drives several modules and names none is a *feature
test* and belongs in a per-directory `__tests__/`. `npm run lint:testnames`
(in `build:check`) enforces the sibling rule; `npm run audit:tests` reports the
other direction — modules with no spec naming them, i.e. splits never finished.
See `docs/test-layout-plan.md`.

**⭐ A SPEC MOVES WITH ITS MODULE — extract the tests in the same commit as the code.**
A split that leaves its assertions in the parent has not finished: the parent spec still
knows everything the parent used to do, so it never shrinks and keeps pulling the parent
back, while the extracted module has no contract of its own. That is a structural reason
splits grow back, independent of the "a new feature adds a MODULE" rule above
(`docs/history/modularity-plan-2026-07-28.md` §5 + Phase 0). `npm run audit:tests` lists who is
still owed one; the parent's own API keeps its own tests — move what the *extracted*
module answers for.

**⚠️ A drawn POSITION is not a unit test.** Unit tests run in jsdom, which has no
layout and no fonts: every music glyph measures 0×0, so an assertion about where the
ink landed measures zeros and agrees with itself. Those tests assert node identity,
counts and stave arithmetic — never a glyph's coordinates. Geometry belongs in the
browser suite: `e2e/*.e2e.ts`, run with `npm run test:e2e`, driving the engine alone
through `e2e/harness.ts`'s `window.__h` (readers for noteheads, stems, beam quads,
staves, barlines). It is NOT part of `build:check` — that gate stays browser-free —
so run it either side of any renderer change. See `docs/ARCHITECTURE.md` §"The
browser suite".

⭐⭐ **…except through a SCENE, and that exception is now the preferred route where it reaches.**
`ScoreRenderer.recordScene(fn)` renders normally and hands back what was drawn as plain values
(`engine/scene/`), so *"the barline of bar 3 stands right of bar 2's"* is arithmetic in jsdom —
see `ScoreRenderer.scene.test.ts`. ⚠️ It sees what was drawn through the pass's surface —
noteheads, stems, beams, the stave's lines and signs all are (measured 2026-09-19) — ⛔ **not** what
is still drawn straight on the painter: the TUPLET's number and bracket (`vexTuplet.draw(this.context)`)
and the `pointerRect` hit targets. ⛔ Nor an INK EXTENT, which still needs a font. The browser suite
stays for those.
