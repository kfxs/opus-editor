# ARCHITECTURE

A map of the codebase for humans. For *what to build next* and how each feature was built, see
`docs/plans/` (`docs/README.md` says which of them are live). For *how the pieces fit together*, read this.

> ⭐⭐ **THE STANDING PRIORITY: the spacing model, half built.** Horizontal space used to be decided
> by VexFlow's tick-proportional formatter plus one floor per event, so every feature that draws its
> own ink re-derived "how much room does this need" by hand — and each did it differently. The real
> model (Gould: an event's own extent + the space its duration earns) is planned in
> **`docs/plans/spacing-model-plan.md`**, on the evidence in **`docs/research/spacing-model-research.md`** (Gould's
> table, the four engines' formulas, and what our own code measures). ⭐ The rule that ships is
> **LilyPond's** — `(2 + log₂(t / ♪)) × 1.2` staff spaces, so each doubling **adds** 1.2 where every
> other engine multiplies — plus each event's own ink, combined with a `max`.
>
> **Built — P0 through P4, and the rule is what gets DRAWN.** `engine/layout/spacing.ts` is the rule
> and the spring solve; `spacingPadding.ts` is the ink (glyph extents measured off our own drawing,
> plus a padding table keyed by the PAIR of things); `measureColumns.ts` turns a measure into columns
> carrying both; `MeasureLayout` asks them for a bar's width; and `rendering/format/spacingPass.ts` writes
> the x's onto the tick contexts between `format()` and `draw()`, so the tick-proportional
> softmax (VexFlow's, ported into `rendering/format/columnFormat`) no longer decides anything horizontal (⏸️ one exception, his call: a clef change after a bar's
> last onset — `layout/softmaxSpacing`, `vexflow-removal-map.md` §9.4 #5). Measured on the page, to the hundredth: a 32nd
> **1.50**, a 16th **1.80**, an eighth **2.40**, a quarter **3.60**.
>
> ⭐⭐ **And a column is a position in the SYSTEM, so every staff of a measure is handed the same
> columns** — `MeasurePlacement.system`, resolved once per measure. ⚠️ `drawMeasureContent`'s local
> `measure` is that staff's LANE (`placement.view`), and resolving the columns or the lead-in from it
> spaces each staff as though it were alone: measured at 1.0 → 2.4 staff spaces of drift across one bar
> on a grand staff. `kerning.ts` then decides which of a column's inks actually clash, so a left-hand
> accidental no longer buys room in the right hand's gaps.
>
> ⚠️ **Which house?** Gould's √2 power law is still in the code as `GOULD_SPACING`, one field away,
> and is the closer fit to her table (mean error 4.1% against LilyPond's 7.0%). LilyPond's log law
> ships because a log law's **dynamic range is narrower** — longest ÷ shortest falls from 5.6 to 4.0
> — so dense music keeps a far larger share of a line. That was his call, made by eye on his own
> scores, and it is the kind of call the model exists to make cheap: one field, two published tables,
> both tested.
>
> 📄 **Who decides what, and which of it to take next: `docs/history/vexflow-boundary.md`** — the full
> inventory of what we own outright, what VexFlow still decides, where that constrains us, and the
> test for whether a decision is worth taking (⭐ *is there a rule we want to state and can't?* —
> never *do we control this?*). ⚠️ 2026-09-19: VexFlow is REMOVED (`docs/history/vexflow-removal-map.md`
> S14) — nothing is decided by it any more; what it did is our own ported code, and that inventory
> is now history.
>
> 📄 **…and whether the DRAWING should move too: `docs/plans/own-engraving-engine.md`** — the 2026-08-16
> audit (⚠️ 2026-09-19: VexFlow is now removed entirely — `docs/history/vexflow-removal-map.md` §9). The measurements then (all 38 `vexflow` imports lived in ONE directory; `Stave` is a coordinate
> system and `StaveNote` a ruler), the five separable pieces, and ⭐⭐ **the target architecture:
> three stages with a typed SCENE between engraving and painting**, so geometry becomes a unit test
> and the ghost and the PDF stop being second and third drawing paths.
>
> ⭐ **P5 closed the fan**: `fanRoom.ts`, `FAN_MAX_SPAN_STRETCH`, `FAN_MIN_HEAD_GAP_RATIO`,
> `trailingGap`, `fanColumns` and **`MIN_NOTE_SPACING` itself** are all deleted — a fan's members are
> ordinary columns, and each gap is the rule applied to that member's own duration.
>
> ⭐ **And the HEADER** (`engine/layout/headerInk.ts`): what a clef and a meter cost is measured, the
> layout reserves it and the drawing places the first note from the same number — so a line-opening
> bar's music is no longer stretched more than its neighbours', and a two-digit meter gets the room
> it actually takes.
>
> ⏭️ Still owed: **vertical clearance** (an accidental that does not overlap its neighbour vertically
> should not pay the padding); flags and beams as ink; and the preview **ghost**, which formats its
> own stave and does not run the pass.
> ⛔ Resist adding another per-feature constant: that is the pattern the model exists to end.
> **A new element that draws ink adds a ROW to the pair table**, never a constant of its own.

> **The one rule:** dependencies point **inward and downward**. The app shell
> lives at the very top; the music engine at the bottom never knows it exists.
> This is enforced mechanically — see [The framework-agnostic
> boundary](#the-framework-agnostic-boundary).
>
> **There is no UI framework.** Vue was removed (docs/history/remove-vue-plan.md); the
> whole editor is TypeScript and the DOM. Reactivity is `EditorState`'s own
> emitting Proxy — `subscribe(fn)`, one call per top-level write — and nothing
> else. Do not reintroduce a framework without a deliberate decision; the lint
> ratchet below will refuse it.

---

## Layer map

```
┌─────────────────────────────────────────────────────────────┐
│  App.ts        builds the score DOM, constructs the           │  App shell
│                controllers, owns the lifecycle                 │  (plain TS)
├─────────────────────────────────────────────────────────────┤
│  dev/  devToolbar, scoreJsonPanel   ← SCAFFOLDING, kept       │  Dev shell
│      ↓ the strip around the viewport. Reads EditorState and    │
│        calls the palette; nothing inside the viewport knows    │
│        it exists, so it deletes cleanly when it has served     │
│        its purpose. (renderCensus lives here too — the engine   │
│        sees only engine/RenderProbe, and App.ts injects it.)    │
├═════════════════════════════════════════════════════════════┤  ← BOUNDARY
│  windows/  the WINDOW primitive + every floating window:       │  UI
│      Keypad, Properties (panels/ — one module per kind),       │
│      Lines, Symbols, Clef / Key / Time Signature, Tuplet…      │
│      Each builds its own elements and subscribes to state.     │
│  menus/  the MENU primitive, the right-click Insert menu       │
│      and the MENU BAR (⚠️ the demo's chrome — provisional).    │
│      Every row runs a command that already existed.            │
├─────────────────────────────────────────────────────────────┤  ← BOUNDARY
│  interactions/  (framework-agnostic)                          │  Controllers
│      EditorState ............ all editor UI state + THE       │
│                               reactivity (emitting Proxy)      │
│      ViewportHost ........... DOM ⇄ ViewportModel scroll/zoom  │
│      shortcutWiring ......... keybindings → controller actions │
│      MouseController ........ pointer GESTURES + the pre-steps │
│      elements/ .............. one module per selectable kind:   │
│                               its hit-test + how it paints      │
│      KeyboardController ..... letter/rest/chord note entry     │
│      SelectionController .... the selection set + nav          │
│      PaletteController ...... armed tool / duration / accid.   │
│      HighlightController .... recolor SVG groups on select     │
│      ClipboardController .... copy / paste — the MUSIC or one  │
│                               ELEMENT (+ clipboard.ts,         │
│                               elementClipboard, pasteAnchor)   │
│      TextEditController ..... in-canvas DOM text overlay       │
│      RenderController ....... "re-render now" indirection      │
├─────────────────────────────────────────────────────────────┤
│  bus/  the UI NOTICEBOARD — one `EditorBus`, 40 seams          │  UI bus
│      Publish/subscribe stores both `interactions/` and         │  (a leaf)
│      `windows/` pin to, so neither has to import the other.    │
│      Per-store modules keep their doc comments; the EXPORTS    │
│      collapsed to one `bus`, so a second editor on a page is    │
│      one threaded parameter and not a 26-file sweep.            │
├─────────────────────────────────────────────────────────────┤
│  engine/  (framework-agnostic)                               │  Engine
│      MusicEngine ........... FACADE: the single API the UI    │  (facade +
│                              talks to; coordinates everything  │   services)
│      NoteEntryCoordinator .. click → beat, collision, commit   │
│      models/ScoreModel ..... THE data model (see glossary)     │
│      models/{clef,tuplet,rebar,slur,override,mark,voice}Ops     │
│      models/{deleteNote,convertToRest,spanningNote,            │
│        entryOverwrite,durationChange,tupletEntry,restFill,     │
│        slotPlacement,measure,tie}Ops — the entry + repair ops  │
│                              delegated mutation sub-APIs —      │
│                              free funcs over `score`            │
│      models/CollisionDetector                                  │
│      commands/ ............. one module per MARK family —      │
│                              the editor's half of an edit      │
│      engrave/ .............. WHAT SYMBOLS, WHERE — music →     │
│                              ink through paint/ (no DOM)       │
│      paint/ ................ the surface we draw on:           │
│                              DrawContext, DrawGroup, Affine    │
│      scene/ ................ WHAT WAS DRAWN, as values —       │
│                              geometry as a unit test           │
│      fonts/ ................ SMuFL metrics, faces, files       │
│      export/ ............... the score as SVG / PDF            │
│      rendering/ScoreRenderer ... notation → SVG (SvgPainter) │
│      rendering/{FanPass,GhostRenderer,PagePass,ScoreHeader…,  │
│                              Tie…,Slur…}                    │
│                              draw passes: free funcs over the   │
│                              RenderPass / the SVG               │
│      rendering/CoordinateMapper .. pixel ↔ musical position    │
│      rendering/format/spacingPass ... WHERE each column goes — the     │
│                              model's x's, written post-format   │
│      layout/surface ........ WHAT the music is drawn ON —      │
│                              canvas or page, an authored value  │
│      layout/pageCastOff .... the VERTICAL casting-off: which    │
│                              page each system lands on          │
│      layout/{barWidthRoom,measuredRoom} . derived-view          │
│                              arithmetic off the LAST RENDER     │
│      layout/{spacing,spacingPadding,kerning,measureColumns} THE │
│                              SPACING MODEL — how much room an   │
│                              event earns, and what its ink needs│
│      ElementRegistry ....... rendered-element geometry + hit   │
│                              testing (authoritative)           │
│      ViewportModel ......... scroll/zoom box over the content  │
│      UndoRedoManager ....... snapshot stack                    │
│      audio/PlaybackEngine .. WebAudioFont sampled voices       │
│      audio/repeatPlan ...... THE PLAY ORDER — a repeat as legs  │
├─────────────────────────────────────────────────────────────┤
│  utils/  pure functions: fraction, meter, rebar, restFill,    │  Pure
│          beaming, fannedBeam, beatMap, clefUtils, durations,   │  helpers
│          dynamics, lanes, musicUtils, pitchSpelling, slurs,    │
│          artics, alterationSigns (the sign table),             │
│          pitchOrder (which pitch is higher — as WRITTEN)       │
│  types/  the shared interfaces — music.ts is the BARREL        │
│  shortcuts/  declarative keybinding table + manager            │
└─────────────────────────────────────────────────────────────┘
```

**Dependency direction:** each layer may import from the layers below it, never
above. `utils/` import nothing but `types/` and each other. `engine/` and
`interactions/` may use `utils/`. `dev/` reads state and calls controllers.
`App.ts` builds the DOM and wires everything together.

Three arrows used to point the wrong way, and were turned in 2026-07-27's Phase 3
(`docs/history/refactor-plan-2026-07-27.md`):

- **`engine/` imported `dev/renderCensus`** at three sites, so "dev/ deletes cleanly"
  was not true — the renderer would not compile without it. The engine now declares
  `engine/RenderProbe.ts` (an interface defaulting to a no-op) and `App.ts` injects the
  census into it, in dev builds only.
- **`interactions/` ↔ `windows/` pointed at each other**, because six window modules
  imported ~20 `*Selection` stores from `interactions/`. Those stores were never
  interaction logic; they are `src/bus/`, a leaf both sides depend downward on.
  ⚠️ **One runtime edge is left, one way**: `interactions/` opens windows. Two files do it
  (measured 2026-09-20) — `shortcutWiring` (the registry, the `open…Window` functions, the
  Keypad's layouts: a KEY opens a window) and `MouseController` (a double-click on the title
  opens the score-text window). `windows/` imports `interactions/` for TYPES only, erased at
  build. ⛔ A window never imports a controller; a third file opening a window is a smell.
- **`utils/` + `types/` + `engine/models/` were not fenced against `interactions/`** —
  only against VexFlow, rendering, audio and `MusicEngine`. They are now, along with
  `bus/`, which is the arrow `DESIGN-PRINCIPLES.md` §5 cares about most.
- **The score layer was not fenced against `engine/layout/` or `engine/fonts/`** — the docs said
  the core knows no engraving, and `barlineOps` imported `layout/barlineSign` (and through it the
  font metrics) to ask which sign stands at a boundary. What a score IS may not depend on how much
  room or ink it takes. The model-only half — `signAtBoundary`, `wingsAllowed`, the
  `BarlineSignKind` type — is now `engine/models/boundarySign.ts`, and both folders are in the
  score layer's restricted imports. ⚠️ `wingsAllowed` is a table there, because the core cannot
  read the sign's parts; `barlineSign.test.ts` holds it to `hasThickLine`, which does.

A fourth was found in 2026-07-28's modularity review, before it could be crossed:

- **`src/engine/**` as a whole was not fenced against `interactions/`** — only its
  `models/` subtree was, through the score-layer rule above. So `engine/rendering/` and
  `MusicEngine` could import the editor's `EditorState` and pass every gate. The ghost
  pipeline (Phase 2) was about to do exactly that: `drawToolGhost(tool: MarkingTool, …)`
  reads as harmless and would have inverted the arrow silently. The engine now declares
  the vocabulary it wants — `engine/rendering/ghosts/ghostTypes.ts` — and the editor translates
  into it (`interactions/state/toolGhost.ts`), which is the same shape as the `RenderProbe` fix
  above.

`lint:boundary` enforces all four: `engine/`, `interactions/` and `bus/` may not import
`**/dev/*`; **`engine/` may not import `interactions/` or `bus/`**; and the score layer
may not import a renderer, audio, the facade, an interaction controller or the bus.
⚠️ The engine rule excludes `**/*.test.ts` — a test may drive the editor over the engine,
and one does (`ScoreModel.tremoloPair.test.ts` builds a clip through
`interactions/clipboard/clipboard`).

### ⭐⭐ …and a fifth: THE INK HALF DOES NOT MEASURE AT RUNTIME

`engine/layout/**` and `engine/fonts/**` may not touch `document`, `window`, `navigator`,
`getComputedStyle`, `OffscreenCanvas` or `ResizeObserver` — the same `no-restricted-globals`
ratchet the score layer has, for a different reason (docs/plans/font-metrics-plan.md F4).

How much room a glyph needs is answered from **Bravura's own metrics** (`engine/fonts/`),
synchronously, in jsdom, with no font loaded. That is what makes every width unit-testable
without a browser, and what keeps the layout out from behind the font race that
`rendering/painter/musicFontReady.ts` exists to survive — ⚠️ a race that is real and still costs the
*drawing* a deferred first render, because **the drawing half has no metrics table and measures every
glyph off a canvas** — VexFlow's way, kept by the port in `rendering/painter/glyphPainter`
(`reference_vexflow_measures_glyphs_at_render_time`). One `measureText`
in a spacing module would quietly put our half back behind it.

Two import arrows come with it:

- **`engine/fonts/` may not import `engine/rendering/*`** (nor `vexflow` — which no file anywhere
  may import since S14). The font is data and must not know who draws with it — it is the one
  module that stays unchanged when the drawing moves (docs/plans/own-engraving-engine.md P2/P3).
- **`engine/layout/` may not import `engine/rendering/*`** — the arrow is rendering → layout, never
  back: layout decides how much room and where from the score and the font's metrics, and a
  renderer reads its answer. Five imports used to point backwards; what they reached for now
  LIVES in `layout/` — `MeasureLayout` (the horizontal casting-off), `MeasureWidthCache`,
  `layoutConfig`, `thinLineWeight`, `headerInk.drawsTimeSignature`, and `surface`'s `PAGE_FLOW` /
  `PAGE_GAP_PX` — with their specs (docs/plans/code-shape-plan-2026-09-19.md Phase 2.3).

---

## The framework-agnostic boundary

`src/engine/**`, `src/interactions/**`, `src/bus/**`, `src/windows/**`, `src/menus/**`
and `src/dev/**` import **no UI framework**. Neither does `App.ts` — Vue was removed
(docs/history/remove-vue-plan.md), so the boundary now separates *the app shell* from
*everything it wires*, rather than a framework from the rest.

`EditorState` remains a plain object carrying its own emitting Proxy, which is
what made losing the framework a non-event: the Keypad, the Properties window
and the dev toolbar all subscribed to *it*, not to Vue, so none of them changed.
If a framework is ever wanted, it wraps the same object (`reactive(state)` in
Vue, `useSyncExternalStore` in React).

This is **enforced by lint**, not discipline:

```bash
npm run lint:boundary   # fails the build if any of those dirs import a UI framework
                        # — and now, if the layer arrows are pointed the wrong way
```

It is wired into `build:check`, and so is the full `npm run lint` (since 2026-07-27):
the backlog this paragraph used to describe was ten trivial findings, and they are
fixed, so the gate is closed behind them. `build:check` runs these checks before
`tsc`:

```bash
npm run lint:boundary     # no framework anywhere below App.ts; dev/ out of the engine;
                          # engine/ AND the score layer fenced against interactions/ and bus/;
                          # layout/ + fonts/ + paint/ fenced against the DOM;
                          # ⛔ `vexflow` refused in EVERY file, specs included (S14)
npm run lint:testnames    # a spec is named after its sibling subject
npm run lint:singletons   # the singleton count in DESIGN-PRINCIPLES.md is still true
npm run lint:tables       # the kind-tables are still TOTAL over their union
npm run lint:hubs         # ⭐ a hub may not learn more about element KINDS — the module rule, counted
npm run lint:paint        # the `svgNode` escape — a DrawGroup's way back to the DOM — may not grow
npm run lint              # the full ESLint pass
```

⭐⭐ **`lint:paint` was a PROGRESS BAR, and it reached zero** (`docs/plans/own-engraving-engine.md` P1b;
S13b of `docs/history/vexflow-removal-map.md`). The engine draws through its own
`engine/paint/DrawContext`, and behind it on the page is OUR `rendering/painter/SvgPainter`. What needed
VexFlow's context was a countable residue with an allowlist and a ceiling that fell from 24 to 0.
Those two checks are retired — `lint:boundary` refuses the import outright, so there is nothing
left to count — and so is `lint:vexflow`, the removal's census (all zeros; its script is in git
history, its findings in the removal map). What `lint:paint` still holds is its one LIVE ceiling:
the `svgNode` escape, 16 places where drawn ink is handed back to the page.
🚨 It exists because of a measurement rather than a worry: in the 16 days after the migration plan
was written, **every stated rule was kept while the coupling grew 39%**, invisibly, because no
number was being looked at — and a stated trigger in that same plan fired four times unnoticed.
⭐ **A trigger nobody is scheduled to check is a trigger that does not fire.**

The last two are there for the same reason, stated as a rule in
`docs/history/refactor-plan-2026-07-27.md` Phase 0c: **a comment asserting a fact about the
repository gets a script or a test behind it.** A comment asserting a *design* fact
("N:M is two ints, never a Fraction") cannot rot, because the code enforces it. A
comment asserting a *repo* fact — "this check runs", "there are thirteen of these",
"that suite is the source of truth" — can, and every instance of one in these docs
had. This paragraph was itself one of them.

⚠️ **One trap that closing the `lint` gate exposes: ESLint cannot see `{@link}`, and TypeScript can.**
`tsc`'s `noUnusedLocals` counts a `{@link Foo}` reference as a use of `Foo`; ESLint's
`no-unused-vars` has no idea JSDoc exists. In a codebase as `{@link}`-heavy as this one that
divergence has real consequences, so both current instances carry an `eslint-disable-next-line` with
the reason (`keypadLayouts.ts`'s `rework`, `tupletWindow.ts`'s `TupletBracketEnd`). **Do not "clean
up" either one.** Renaming to the `_` prefix that `varsIgnorePattern` allows *breaks the very links
that make it used*, at which point tsc reports it for real; and deleting it throws away the
documentation the link was carrying — in `rework`'s case, the only producer of a live branch in
`KeypadWidget`. If a third case appears, it gets the same treatment, not a rule change.

**Rule of thumb:** new *logic* goes in `interactions/` or `engine/`. `App.ts`
should only build DOM, construct controllers, and connect them — if a line in it
holds a *rule*, it is in the wrong file.

---

## ⭐ A new feature adds a MODULE

> **A new feature adds a module. It does not add methods to `MusicEngine`,
> `ScoreModel` or `ScoreRenderer` — nor a per-kind slice to `PaletteController`,
> `MouseController`, `HighlightController`, `RenderController`, `keypadSync` or
> `devToolbar`.**
>
> The facade may gain a one-line delegation. The logic lives in a feature module, in the style
> of `clefOps` / `markOps` / `voiceOps` / `rebarOps` / `TieRenderer` / `SlurRenderer` /
> `FanPass` / `GhostRenderer` / `layout/barWidthRoom` / `interactions/elements/*`.
>
> **A slice too thin to be logic is still a slice.** If what you are adding is the twelfth
> `case` in a family, add the twelfth *module* and a **row in its table**.
>
> **And a SCORE operation goes in the core, not on `MusicEngine`** — `engine/models/**`,
> `utils/**`, `types/**`. `MusicEngine` is the *editor's* facade
> (`docs/DESIGN-PRINCIPLES.md` §5).

This is the standing convention that `docs/history/refactor-plan-2026-07-27.md` exists to establish,
and it is written down because **extraction without a rule is a rounding error**. The measurement
that says so: the previous pass (2026-07-18) cut `ScoreModel` from 3,714 lines to 2,817 — and in
the 211 commits over the next nine days it grew back by 846, while `ScoreRenderer` grew by
**2,167** and `MusicEngine` by 1,272. Nothing was done wrong in any one of those commits. Each
feature simply landed where the menu action already was.

Phase 6 then cut `ScoreRenderer` 5,491 → 3,744 (the fan pass and the ghosts moved out whole)
and `MusicEngine` 3,696 → 3,256 (the bar-width and measured-room arithmetic). Those numbers are
what the rule protects; without it they come back.

**Why the clause now names eight files and not three** (`docs/history/modularity-plan-2026-07-28.md` §3,
Phase 5). Measured across the window containing that whole pass: the three files the rule NAMED
were cut, and one of them, `ScoreModel`, **grew anyway** — 3,009 → 3,637 — while
`PaletteController`, which the rule did not name, put on 525 and `MouseController` 136. The rule
was not being broken. It forbids putting *logic* in those files, and what lands there is not
logic: it is one more `case`, one more accessor, one more press handler. **The tax is paid in
slices too thin for the first clause to catch**, and a feature pays it into ten files at once — the
fanned beam put 357 lines into two new modules and ~430 lines of wiring into ten shared ones.

What changed in 2026-07-28's Phases 1–3 is that **there is now a table to put the row in.** The
rule stops asking for restraint and starts describing the path of least resistance:

| family | the module you add | the row(s) you add |
|---|---|---|
| a selectable on-score element | `interactions/elements/<kind>.ts` | `ELEMENT_SPECS` (total over the union) + a position in `ELEMENT_HIT_ORDER` (⭐ the order IS the answer to "who wins a press two glyphs both cover") |
| a DRAG gesture | `interactions/drags/<kind>.ts` — `begin<Kind>Drag(host, …)` returns a `Gesture` whose state lives in its closure. A mark that walks the music is a ROW of a shared frame, ⛔ not a frame of its own: `drags/bodyDrag` (free), `drags/heldDrag` (it latches on notes — the hold) | ⛔ none in `MouseController`, and none in `chain.ts`: the kind's element module arms it, `deps.arm(door => begin<Kind>Drag(door.host, …), event)`. A span's SQUARE adds a row to `drags/markEnd`'s table |
| what the ARROWS do to a selected element | `interactions/elements/<kind>Keys.ts` — `{ nudge, reset, reanchor, cycle }`, each optional. ⭐ A span mark writes NO module: its row is `keys: spanMarkKeys('<kind>')`, read off `SPAN_MARK_TOOLS` | `keys:` on the kind's `ELEMENT_SPECS` row — ⛔ no closure and no `\|\|` link in `shortcutWiring`. `chain.test.ts` pins WHICH kinds answer each verb, because a lost row is silent |
| a cursor ghost | a `draw*Ghost` — its OWN module once it is more than a glyph call (`FanGhost`, `TrillGhost`, `OttavaGhost`, `PedalGhost`) | a `ToolGhost` member + a `GHOST_DRAWERS` row + a `toolGhost` case + its class in `GHOST_GROUP_SELECTOR` **and** in `e2e/harness.ts`'s own copy |
| a marking tool | — | `EditorState.MarkingTool` + `MARKING_TOOL_USES_ARMED_LENGTH` |
| a score mutation family | `engine/models/<topic>Ops.ts` | a one-line delegator on `ScoreModel` |

And the counts after it: `ScoreModel` 3,637 → **2,699**, `MouseController` 2,566 → **2,198**,
`RenderController` 360 → **222**, with 31 forwarding methods removed from the ghost pipeline.
⚠️ `PaletteController` is **2,201 and untouched** — the one named file this pass did not reach,
and therefore the honest test of whether the clause is read.

**Why the second clause is not a style preference.** §5 of `DESIGN-PRINCIPLES.md` already forbids
it and names the failure mode exactly: *"someone adds 'merge two passages' to `MusicEngine`
because that is where the menu action lands. It works, ships, and is invisible."* What the
packaging goal (`docs/history/refactor-plan-2026-07-27.md` §Context) changes is the **consequence**:
today a score operation on the facade is a style violation; once the core is published it means
*the feature is not in the package*, and nobody finds out until an ecosystem consumer needs it.

⚠️ **An import lint cannot check this one.** `lint:boundary` makes the import *direction* mechanical, but
putting the logic in the wrong layer imports nothing — a score operation written inside
`MusicEngine` reaches for exactly the same modules it would reach for from the core. The same is
true of the slice clause, for the same reason: a twelfth `case` written into `MouseController`
imports exactly what the twelfth module would have imported. What the tables buy is that a review
has something to point at — "there is a row for this" is checkable by eye in a way that "this
feels like a slice" is not.

⭐ **The slice clause is COUNTED, since imports cannot see it: `npm run lint:hubs`**
(`scripts/check-hubs.mjs`, in `build:check`). For each of the nine hubs — `MusicEngine`,
`ScoreModel`, `ScoreRenderer`, `MouseController`, `PaletteController`, `HighlightController`,
`shortcutWiring`, `PropertiesWidget`, `selectionSnapshot` — it counts the identifier and string
tokens that name an element kind (`previewPedalSlot`, `'hairpin'`), comments excluded, against a
ceiling that may only fall. The kinds are read out of the editor's own unions, so a NEW kind is
counted from the commit that adds it. Code lines are reported beside it and get a ceiling only
once a hub has been emptied (docs/plans/code-shape-plan-2026-09-19.md Phase 2.1 says why). The two
switches kept on purpose — `deleteSelected` and `selectionSnapshot.selectedElements` — are counted
out by name. ⚠️ The layer clause (a score operation on `MusicEngine`) is still review's.

**What is NOT a violation:** a one-line delegation on the facade (that is the facade's job); a
method whose subject genuinely is the class (`ScoreModel.getScore`, `ScoreRenderer.clearGhosts`);
and a helper private to one existing method. The test is *"could someone want this without the
editor?"* — if yes, it is a core module.

⛔ **…but `ScoreModel` gains NO new forwarder.** The delegation clause is `MusicEngine`'s — the
editor's facade, where a one-liner is how the UI reaches the score. `ScoreModel` is not a facade
over its ops modules: a new caller of a score operation imports the ops function and calls
`xOps.fn(model.getScore(), …)` (or hands it the narrow `<X>Model` interface it declares) itself.
The forwarders already on `ScoreModel` stay — they are call sites nobody is owed a rewrite of —
but their count only falls (docs/plans/code-shape-plan-2026-09-19.md, Phase 4.4).

### ⭐⭐ …and the other direction: **a name is not a body**

The clause above says where a *new* slice goes. This one says when to collapse the slices already
there, and it exists because the span-mark pass (`docs/plans/span-mark-family-plan-2026-08-24.md`, four
phases, 2026-08-24→26) got it wrong four estimates running — each time by counting how MANY things
looked alike instead of measuring how BIG each one was.

> **Collapse a copy only when the copy has a BODY.** Before proposing that N per-kind copies become
> one driver plus N rows, measure the copies' bodies — comments and signatures excluded. The trade is
> `N × body` removed against `1 × driver + N × row + one fixed contract`, and a row is never free
> because **each kind still has to speak; it just speaks as data instead of as code.**

What that measurement found, when it was finally taken:

| the claim | measured |
|---|---|
| "148 span methods on `MusicEngine`" | true — combined **body** 454 lines, **median 3** |
| "96 on `ScoreModel`" | true — **91 of them are ONE line**; all 96 total **98** lines of body |
| the four sites that WERE collapsed (stamp, Properties seam, ghost, keys) | 82–94% identical, real bodies — worth it |
| the five `shortcutWiring` closures per kind | 3–5 lines each — collapsing them **cost 19 lines and bought nothing** |

⭐ **The one number to distrust is a count of names.** 147 span-named methods sounds like enormous
duplication and is mostly a facade doing its job. ⛔ A method name repeated across a family is not
evidence of a copy; a *body* repeated across a family is.

⚠️ **And count the HUBS, not just the modules.** A kind that adds no module can still add a slice to
a dozen shared files. The span-mark family had ~14 such hubs; collapsing four of them was worth doing
and left ten. So when a plan says a family "is one idea built five times", ask *at how many of its
sites* — that number, not the number of families, is what the work costs and what it saves.

---

## Where does X live?

| If you're changing… | Go to |
|---|---|
| The note/measure/score data, tie/slur preservation | `engine/models/ScoreModel.ts` |
| Re-barring / paste — the region-rewrite pipeline (capture → relay → materialize → restore) | `engine/models/rebarOps.ts` (free funcs over `score`; ScoreModel delegates). ⭐ No callback bundle since the code-shape plan's 4.3: what it needs of the model — `measureOps`, `restFillOps`, the three dangling-reference sweeps — it imports |
| LYRICS (docs/plans/lyrics-plan.md) — the words on a chord · what a lost syllable's `held` marks do · words left on a rest · the level row · the room the words ask of the spacing · typing them | `engine/models/lyricOps.ts` · `heldRuns.ts` (run by `MusicEngine.markModelDirty`) · `restWords.ts` · `engine/layout/lyricRow.ts` + `engine/rendering/marks/lyrics/` · `engine/layout/lyricRoom.ts` (a HARD span minimum, `spacing.Column.spanRods`; ruler `lyricRuler.ts`; gaps `lyricGap.ts`; equal neighbours `lyricEvenness.ts`) · hyphens and held lines: `engine/models/lyricSpans.ts` → `engine/engrave/marks/lyricConnectors.ts` (how many and where: the rows of `lyricHyphenPlaces.ts`, armed by `marks/lyrics/lyricHyphenRule.ts`) → `marks/lyrics/lyricConnectorPass.ts` · `interactions/text/lyricEntry.ts` + `LyricTextSource.ts` · ONE syllable already written (L4 — select, move to another note, hand offset): `engine/models/syllableOps.ts`, its box from `lyricRowPass`, `interactions/elements/lyricSyllable.ts` + `lyricSyllableKeys.ts` + `drags/lyricSyllable.ts` · the held line / hyphens as a thing to pick, lengthen, delete: `models/heldOps.ts`, `interactions/elements/lyricConnector.ts` · the sinalefa: `engrave/marks/lyricText.ts`, `marks/lyrics/lyricInk.ts` · the room they open between staves and systems: `layout/wordRoom.ts` |
| Clef / tuplet mutations (sibling delegated sub-APIs) | `engine/models/clefOps.ts` / `tupletOps.ts` |
| Deleting a SELECTION — what silence a cleared region leaves | `engine/models/clearOps.ts` (free funcs over `score` + a two-callback `ClearRangeDeps` — the raw delete and `deleteNoteWithRepair`, the two that need the MODEL; `MusicEngine.deleteNotes` is the command). ⭐ The region is emptied and the METER fills it: remove every slot first, then refill each touched bar **once** (`utils/restFill`), so clearing half a 4/4 bar is one half rest and not one rest per slot. ⛔ Only the region — a rest outside the selection bounds the hole and is never swallowed. A single note is a range of one. See `docs/plans/clear-range-plan.md` |
| Slurs / engraving-override WRITES / marks on a slot / voice moves | `engine/models/slurOps.ts` / `overrideOps.ts` / `markOps.ts` / `voiceOps.ts` — free functions over `score`, `ScoreModel` delegates. ⚠️ Override READS stay in `engravingOverrides.ts`, so the renderer (which holds a `Score`) cannot write one |
| Placing a note — WHERE a click lands (grid snap, the nearest rest, the clicked staff), collision, the ORDER of the steps, the commit | `engine/NoteEntryCoordinator.ts` |
| …and what the entry DOES to the score (code-shape plan, Phase 4.2 — one module per subject, ⛔ not one `noteEntryOps`) | `engine/models/spanningNoteOps.ts` (a note past the barline = a tied chain; the next bar's erosion, which spares the slot's OWN continuations) · `entryOverwriteOps.ts` (⚠️ TWO rules on purpose: the keyboard asks whether INTERVALS overlap, the mouse whether a note STARTS inside) · `durationChangeOps.ts` (`changeNote` → `{ note, commit }`) · `tupletEntryOps.ts` (build / apply / `tupletFitsBar`; the keyboard's clamp, the mouse's fill pointer) |
| Deleting ONE note / silencing a slot — and the repair the bar is owed (ties, slurs, the replacement rest, the voice collapse) | `engine/models/deleteNoteOps.ts` / `convertToRestOps.ts`. The facade keeps the undo LABEL and the one `mutate` |
| The REST FILL (every voice of every staff sums to its bar) · placing a slot (the rests it evicts, their ties, the hidden flag) · making a measure | `engine/models/restFillOps.ts` · `slotPlacementOps.ts` · `measureOps.ts` |
| What a click/drag/pan *does* | `interactions/controllers/MouseController.ts` — the press's pre-steps, the pan, box-select, and the ONE gesture in flight. ⭐ Which ELEMENT a press picks is not here: it is `interactions/elements/` and the chain it loops over. ⭐⭐ And what a DRAG does is not here either: `interactions/drags/` — the controller holds a `Gesture`, hands it every move (`move` may answer `false`, "not mine yet", for a press still in its dead zone) and ends it on the release, wherever that happens. It keeps no per-gesture state |
| What an ARROW KEY does to the selected element | ⭐ The element's own row: `ELEMENT_SPECS[kind].keys` (`interactions/elements/keys.ts` is the contract). `nudge` / `reset` move INK (plain = fine, `Ctrl` = coarse, `Ctrl+Backspace`); `reanchor` moves it through the MUSIC (`Ctrl+Shift+←/→` — a model write, usually audible; on a span the ARMED SQUARE says which end); `cycle` is `Tab`. `dx`/`dy` arrive in SCREEN staff-spaces, so a kind with its own convention converts in its row (the tempo's outward `y`). `shortcutWiring` asks the row first and falls through on a decline — what is left in its chains keys off the NOTE selection (a rest's shift, note spacing, bar width, the note offset) |
| Letter-key note entry, chord/rest entry | `interactions/controllers/KeyboardController.ts` |
| The selection set, multi-select, keyboard nav | `interactions/controllers/SelectionController.ts` |
| Ctrl-clicking a MARK into the group | `interactions/state/markGroupSelect.ts` — ⭐ it RE-RUNS the press chain (filtered to the kinds `selectedItems` can hold — `MarkKind`) with a different TAIL: `pick` records instead of replacing, every drag and the editor door are no-ops. ⛔ Never a second hit-test: which mark a press lands on is `ELEMENT_HIT_ORDER`'s answer, padding, note-body guards, priority and all. `SelectionController.toggleMark` is `toggleNote`'s twin, and both start by ABSORBING a single-element selection into the set (`absorbElementIntoSet`) — a plain click on a note lands in the set, a plain click on a mark lands in `selectedElement`, and a Ctrl-click grows what you have either way. See `docs/how-it-works/passage-selection-marks.md` |
| What a BOX selection drags along with its notes | `interactions/clipboard/enclosedMarks.ts` — the dynamics and tempo marks under them, every slur / trill they hold, and every hairpin / octave line / pedal that BEGINS in them (⭐ a span belongs to where it begins — the model's own filing rule — and its extent travels verbatim; ⛔ never truncated), as `SelectionItem`s. ⭐ **The highlight is a promise about the copy**: the clip already took these (`clipboard.ts`'s `*InWindow`), so one module answers it and the highlight, Delete and the paste's own selection all read that answer. ⚠️ The rule is stated twice — here by id, there by offset — and `enclosedMarks.test.ts` asserts the two agree. See `docs/how-it-works/passage-selection-marks.md` |
| Copy / paste | `interactions/clipboard/ClipboardController.ts` dispatches; ⭐ it holds the MUSIC **or** ONE element, never both — the last Ctrl+C is which. WHAT travels: `clipboard.ts` (notes + everything that rides a lane; ⭐ **silence is content** — the clipboard is the one caller that asks `flattenRegion` for `keepRests`, so a copied rest travels as an event in the shape you see (a rebar still treats one as a gap to re-shape), and the clip is usable on its SPAN rather than its event count; 🚨 `RebarEvent.written` carries the authored duration+dots so a dotted quarter does not come back as a quarter tied to an eighth — it wins only where the event survives WHOLE, and only when it describes the length; ⭐ the marks are the INTERSECTION of what the window can carry and what the SELECTION holds — `MarkFilter`) / `elementClipboard.ts` (one mark — a dynamic or a TEMPO mark: its text, how it reads, and what it sounds; ⛔ **no id**, so a paste mints a new one and the copied mark's override nudge stays behind). ⭐ The anchor module says where the selection POINTS; what a kind may do with that point is the kind's own rule and lives there — a tempo mark lands on the nearest ONSET at-or-after it (`tempoOps.tempoAnchorAt`, so the model agrees with `TempoLayout.anchorX`; ⛔ never a barline) and REPLACES the one mark that beat may hold. WHERE it lands: `pasteAnchor.ts` — notes → the earliest one's exact slot, an element → the nearest anchorable point (⭐ a BARLINE means the NEXT bar's downbeat, never the line itself), nothing → **null** and the click decides. ⛔ Model-only: it reads the score, so a culled bar anchors as well as a drawn one. See `docs/plans/element-copy-paste-plan.md` |
| Which tool/duration/accidental is armed | `interactions/controllers/PaletteController.ts` |
| Adding a 9th marking tool (clef/dynamic/stamp/…) | `EditorState.MarkingTool` + build: the compiler names every site — see `docs/how-it-works/marking-tools.md` |
| Adding a selectable on-score element (a new thing a click can pick) | ⭐ ONE new module: `interactions/elements/<kind>.ts` (its hit-test AND how it paints — plus, if it drags, the gesture it arms from `interactions/drags/`, and, if the arrows move it, its `keys`), a row in `ELEMENT_SPECS` and — if a press can land on it — a position in `ELEMENT_HIT_ORDER` (`elements/chain.ts`; the ORDER is the content, and `chain.test.ts` pins it). Then `EditorState.SelectedElement` + build: `assertNeverElement` still names the two sites that stay switches, Delete (`shortcutWiring`) and the Properties report (`selectionSnapshot`) |
| How notation is drawn to SVG | `engine/rendering/ScoreRenderer.ts` — the pass ORDER and the per-bar work. One family per module beside it, each a free function over `RenderPass`: `TieRenderer`, `SlurRenderer`, `DynamicsLayout`, `TempoLayout`, `FanPass`, `GhostRenderer`. ⭐ A new drawn family joins that list; it does not join the renderer |
| **The surface anything is drawn on** | ⭐⭐ `engine/paint/DrawContext.ts` — OUR type, 20 primitives, importing nothing, and implemented on the page by OUR `rendering/painter/SvgPainter` (S13b — VexFlow's `SVGContext` transcribed; ⚠️ its markup is a contract). A pass takes `RenderPass.context`. ⛔ Reach for `RenderPass.painter` only to read the PAGE back (`.svg`) or rewind the ambient ink (`state`/`attributes`). ⛔ `paint/` may not import the DOM, `vexflow`, or `models/` |
| **HOW BIG A DRAWN THING IS** (its ink box) | ⭐⭐ `engine/scene/sceneBox.ts` — computed FROM THE SCENE: a rect from itself, a path from its ops (a cubic's true extrema), a glyph from `fonts/GLYPH_BOXES`, a group as the union of its children **with the caller choosing which count**. ⛔ It never guesses: an unmeasured glyph makes the whole box `null`. `rendering/painter/sceneInk` supplies the pt→px dialect inherited from VexFlow (`scene/` and `fonts/` may not know it). ⚠️ **Nothing consumes it yet** — `ElementRegistry` still stores the boxes the port kept EXACT from VexFlow's (`getBoundingBox` & co., ours now); that switch is P6b (`docs/plans/own-engraving-engine.md` §5 P6) |
| **WHAT A RENDER ACTUALLY DREW** (a geometry assertion without a browser) | ⭐⭐ `engine/scene/` — `ScoreRenderer.recordScene(fn)` tees a `SceneRecorder` onto the real painter, so the page paints as normal and hands back a `Scene`: plain typed values (rect / path / text / pointerRect / group), ⛔ no DOM, ⛔ no VexFlow. Read it with `scenePrimitives` / `sceneGroups` / `walkScene`. ⚠️ It holds what was drawn through the pass's `context` — ⛔ **NOT** what is drawn straight on `RenderPass.painter`. Since S13b everything on the page is painted by OUR code (the painter is our `SvgPainter`; nothing of VexFlow's paints itself), and the note's ink (P3), the beam's lines (P4), the staff and its header (P5) and **every slur and tie arc** (U1) reach the scene; a draw still handed the painter itself (e.g. the tuplet's `draw(this.context!)` in `ScoreRenderer`) does not, and handing it the pass's surface is engine work |
| **A GROUP of drawn ink** (a bar's own `<g>`, a mark's, a ghost's) | ⭐⭐ `engine/paint/DrawGroup.ts` — what `DrawContext.openGroup` gives back, wrapped by `rendering/painter/svgDrawGroup`. Five capabilities: `setPlacement` (⭐ an **affine**, `paint/Affine.ts` — ⛔ never "a scale" or an `(x, y)`), `inkBox` (⚠️ **before** the placement, and **null** in jsdom = *nothing measurable drew*), `discard`, `tag` (the group), `tagLast` (the primitive just drawn). ⛔ `node()` is the escape to the real `SVGGElement` — only for handing ink to the EDITOR to highlight, or recolouring through the page; `npm run lint:paint` counts it. 🚨 A group's `transform` is READ AS TEXT by `moveMeasureGroup` and four specs, so `svgDrawGroup` emits the SVG shorthand where it is exactly equivalent |
| **Stamping one music glyph** (a repeat dot, a `tr`, a key-signature sign, a grouping brace) | ⭐⭐ `engine/rendering/painter/glyphPainter.ts` — `drawGlyph` / `measureGlyph` / `drawTextRun`, and ⛔ **never measure or stamp a glyph in your own file**: it is the ONE place a glyph's face is resolved, measured and stamped (`docs/plans/own-engraving-engine.md` P1a; no VexFlow since S13a — faces from `engine/fonts/fontCategories` + `fontFace`). ⚠️ Sizes are POINTS (`./drawnFontSize`), the `y` is the BASELINE, and a returned width of 0 means *no measurable font* (jsdom), which callers already treat as "draw nothing". 🚨 The tag argument is not a label — it resolves the FONT via `fonts/fontCategories` (VexFlow's `Metrics` categories, ported), so ⛔ never name a tag after one of those categories (`TempoLayout` and `ScoreTuplet` once kept their own VexFlow `Element`s for this reason; both stamp through this module now) |
| A staff that is not STRAIGHT (a circle, any path — eye music) | `engine/engrave/staff/staffSpine.ts` — a `Spine` answers *where am I at distance s, and at what angle* and its inverse; a new shape is a new ROW there. `spineLines.ts` draws the lines FROM it; `engine/rendering/eye/` places rigid blocks ON it (`placementAt` — one affine, ⛔ never a deformation) and `spineScore.ts` reads the open score. ⚠️ Shown only by `__spine.*` in a panel of its own; the real render path asks no spine yet — `docs/plans/bent-staff-plan.md` §4 is the decision list |
| A cursor GHOST (the translucent preview an armed tool shows) | `engine/rendering/ghosts/GhostRenderer.ts` — a `draw*Ghost`, a `ToolGhost` member (`ghostTypes.ts`), a `GHOST_DRAWERS` row, and a case in `interactions/state/toolGhost.ts`. ⭐ A ghost with any drawing of its own gets its OWN module beside it (`FanGhost`, `TrillGhost`, `OttavaGhost`, `PedalGhost`, `HeaderSignGhost`, `MarkGhost`) and reuses ITS PASS's own draw function, so a preview cannot become a different glyph from the engraved mark. ⚠️ The payload is ENGINE-owned, never the editor's `MarkingTool`: `lint:boundary` fences `src/engine/**` off from `@/interactions`. `ScoreRenderer.ghostOverlay` frames every one: take the last ghost down, refuse if there is no page. ⚠️ A ghost's class must be in `GHOST_GROUP_SELECTOR` or it is never removed and smears a trail — and in `e2e/harness.ts`'s own copy of that list, or the browser test reads an empty page |
| **THE INTERPOLATING WALK** — ←/→ moving a mark's INK, and the anchor going with it | `interactions/walks/markWalk.ts` — the identity, the arrival test, the latch, `crossWithoutArrival`; `interactions/walks/markBreakWrap.ts` — the SYSTEM BREAK, and `systemInkAt`. Six families PORT them (`dynamicWalk`, `tempoWalk`, `hairpinWalk`, `ottavaWalk`, `pedalWalk`, and the trill's own FOLD), each with a `*Lane` module holding the drawn x's the mouse and the keyboard both measure. ⭐ **A seventh writes a port, ⛔ never a copy and ⛔ never a `kind` switch.** 🚨🚨 **A system is NOT named by its staff's top-line y** — the first line of every page shares it, which made the wrap measure another sheet's bar (a gap of 128 sp, a mark landed at −117): `systemInkAt` names it by the CONTIGUOUS RUN of bars sharing the row. ⭐ A crossing needs a RE-BASE the page limit does not judge, or a refused re-base leaves the anchor ahead of the ink and the next press crosses again. ⭐ A press whose ink a limit refuses still steps the ANCHOR (`crossWithoutArrival`) — the offset goes HOME, ⛔ not re-based by the gap. See `docs/plans/ottava-plan.md` §P11 and `docs/plans/pedal-plan.md` §P6 |
| A GUIDE from a selected element to what it is attached to (the dashed "anchor line") | `interactions/elements/anchorGuideLine.ts` draws it; the RENDER measures it. ⭐ Kind-agnostic — **adding a kind is two edits, neither in the guide**: the pass that draws the element registers `guides: [{ from, to }]` on its `ElementInfo` (`from` on the element's own INK, `to` on what it hangs off), and the kind's row in `ELEMENT_SPECS` calls it from `highlight`. Six kinds (dynamic, tempo, trill, hairpin, ottava, pedal), and the one question a new one answers is whether it attaches to a NOTE (it is computed from that pitch) or to a PLACE (it governs a region) — the table is in `docs/plans/dynamic-offset-plan.md`. ⭐ A SPAN registers per system fragment and the drawer reads every entry under the id, so each fragment's line is in its own system's coordinates. ⚠️ Ink, not box: see `rendering/marks/dynamics/dynamicMarkInk.ts` for why a bbox corner reads as blank space over a `p`. 🚨 A new coordinate field on a registry entry must be taught to THREE functions (`offsetElement`, `scaleElement`, `shiftById` — where only `from` ends move); `docs/plans/dynamic-offset-plan.md` carries that checklist, the audit that found `segmentEndpoints` missing from two of them, and MuseScore's dispatch table for the kinds still to come |
| WHERE a cursor ghost sits, and whether a tool ALSO takes the blue caret | `engine/rendering/ghosts/ghostCursor.ts` — ⭐⭐ ONE position for every sign-shaped ghost, taken from the accidental's (left of the pointer, centred on its line — his reference, 2026-08-17). ⛔ **Never derive a ghost's offset from where its mark is engraved**: a ghost is a sign FOR THE USER, and two bugs in one day came from forgetting it (`Ped.` dropped below the pointer, where the arrow covered it; `8va` above and `8vb` below, so the eye re-found it on every switch — `docs/plans/pedal-plan.md` §7). And a tool that draws a ghost must NOT be in `scoreCursorClass`'s `cursor-place` list: the TOOLS in it are exactly `toolGhost`'s `null` cases. ⚠️ One entry there is not a tool — an armed PASTE (2026-08-19), which draws nothing at the pointer either since the dashed caret was dropped (`docs/plans/element-copy-paste-plan.md`) |
| How much room an event earns, and how a bar's surplus is shared | `engine/layout/spacing.ts` — the duration curve (LilyPond's log law by default, Gould's √2 power law beside it), the ink as a `max` under it, and Gourlay's spring solve. PURE: `Fraction` in, staff spaces out, no VexFlow and no DOM, so it is testable against *Behind Bars* in node. Its input comes from `engine/layout/measureColumns.ts`, which merges a measure into COLUMNS — one x per rhythmic position across every voice AND staff, with a fan's members ordinary columns and the barline the last one |
| WHERE each column is drawn inside a bar | `engine/rendering/format/spacingPass.ts` — the model's x's written onto the tick contexts after `format()`. ⭐ Nothing between `format()` and `draw()` reads a column's x (`columnFormat.TickColumn`, VexFlow's `TickContext` ported), so the last `setX` wins and beams, ties, tuplets and the `ElementRegistry` all follow for free. ⭐ Staves align because every one is handed the SAME merged column list — **`MeasurePlacement.system`**, resolved once per measure — and not because they share a `Formatter`. 🚨 That last sentence was written in three places and true in none until 2026-07-30: the renderer was resolving each staff's LANE, and a grand staff's two hands drifted 1.0 → 2.4 staff spaces apart across one bar. A claim that one number is shared needs a test that two readers get the SAME number (`e2e/systems.e2e.ts`). ⛔ Skipped on a bar holding a fan until P5 |
| What a CLEF and a METER cost at the front of a bar | `engine/layout/headerInk.ts` — measured per clef, and **1.2 staff spaces per meter DIGIT plus 1.2**, with 1.0 between adjacent parts. ⭐ The layout reserves it and `applyLeadIn` places the first note from the same number, so the two cannot disagree. ⚠️ `LAYOUT_CONFIG.CLEF_HIT_WIDTH` and friends are hit-boxes — a FINGER, not this |
| How much room an event's own GLYPHS need | `engine/layout/spacingPadding.ts` — the extents (notehead, accidental stacks, dots, ledger overhang, **flags**) with their HEIGHTS, and the least space between two adjacent things, **keyed by the pair**. ⭐ Every extent was MEASURED off our own drawing in Chrome and is re-measured by `e2e/spacing.e2e.ts` (widths) and `e2e/kerning.e2e.ts` (heights, via canvas `actualBoundingBox*` — an SVG `<text>`'s box is the FONT's line box and is not a height). ⭐ A new element that takes horizontal room adds a ROW here; ⛔ never a constant of its own. `MIN_COLUMN_GAP` (1.43 spaces) is the model's own floor and the number every drag gesture stops at. ⚠️ A FLAG is counted only where one is DRAWN (`beamRoleAt` = `'single'`): counting it on beamed notes too is what once made an eighth measure wider than a quarter. A BEAM needs no width at all — its ink, and a hook's, lies BETWEEN columns at the stem-tip end |
| Whether two inks CLASH at all | `engine/layout/kerning.ts` — the ink is a list of **located boxes** (reach either side, plus the vertical band), and a gap's floor is a max over box PAIRS that cannot get out of each other's way. ⭐ So a left-hand accidental buys no room in the right hand's gaps, and a low sign tucks under a high notehead — while ⛔ two noteheads never kern (overlapping heads read as SIMULTANEOUS, across staves as within one) and nothing tucks through a barline. ⚠️ A beamed note's stem is treated as reaching the far side of the staff: its real length is not a width-time fact, so the kern is declined rather than risking ink through ink |
| How far a column / a bar may still be squeezed | `engine/layout/measuredRoom.ts` — MEASURED off the last render through `ElementRegistry`, never predicted. ⚠️ The caller owns the staleness rule (`modelDirty` ⇒ decline): a fresh number against an old picture slides the floor one step per press |
| What a bar-width gesture may do (slopes, floors, the ceiling) | `engine/layout/barWidthRoom.ts` — a PURE function of the casting-off + the stored stretch + the view mode + the surface + one measured slack, so `docs/plans/bar-width-plan.md` §4–§5 can be stated in a unit test |
| Which PAGE a system lands on, and where on it | `engine/layout/pageCastOff.ts` — the whole vertical algorithm, and short because system heights are already known. It asks the surface ONE question (`contentHeightPx`; `null` ⇒ never break, which is the canvas), and never how the sheets are ARRANGED — that is a drawing decision and lives in `engine/rendering/PagePass.ts`, which draws them and owns the axis (`PAGE_FLOW`: side by side today, `'vertical'` a real option) in `pageOriginPx`/`surfaceSizePx` and nowhere else. ⚠️ A system taller than a page takes one and overflows it; the `used > 0` guard is what stops that being an infinite loop |
| 🚧 The TITLE and COMPOSER at the head of the first page | `engine/rendering/ScoreHeaderPass.ts` + `engine/models/scoreTextOps.ts` — ⛔ **A SKETCH, and the one row in this table that is scaffolding**: read `docs/plans/score-header-sketch.md` before touching it. Two optional `Score` strings drawn as one block, wrapped view and paper only, with the room taken as `pageCastOff`'s `firstPageHeadPx` so page 1 really does hold fewer systems. Selectable / deletable / double-click-editable as ONE kind (`{ kind: 'scoreText'; field }`), because the two lines differ in nothing a press cares about. ⛔ A third field does not arrive by adding a row — the real thing is a FRAME of engraved text items with ids, and this is to be thrown away rather than grown (`docs/plans/layout-plan.md` §7–§8) |
| The SURFACE the music is drawn on (page size, margins, the width it wraps at) | `engine/layout/surface.ts` — a `Surface` is authored *input*, not derived, and it is the one thing in `engine/layout/` that isn't read off the last render. ⭐ A **canvas** has no physical size (that invariant is what stops a sketching width becoming a page); a **page** is mm. One union in, one flat `SurfaceMetrics` out, so no call site branches on the kind. `MusicEngine` HOLDS the one in use as it holds `viewMode` — ⛔ never `score.layout`, never "the layout *of* the score". `docs/plans/layout-plan.md` |
| An EDIT to a mark (ottava · pedal · trill · hairpin · slur · dynamic · tempo): create, nudge, re-anchor, flip, reset, remove, a drag's preview frames and its drop | `engine/commands/<family>Commands.ts`, reached as `engine.<family>.<command>(…)`. ⭐ Built from a `CommandContext` (`commands/commandContext.ts`): `model()` / `registry()` (FUNCTIONS — undo, redo and load replace the `ScoreModel`), the undo seams (`mutate` · `markDirty` · `commitPreviewed` · `runBatch`) and the `limits` that may refuse a hand-nudge before it is WRITTEN (page · band · span end — shared by every family, so they stay on the facade and are handed over). ⛔ What the mark IS — its span, its slots, its overrides — is `engine/models/<family>Ops`. The family's READS stay on `MusicEngine`. A caller that needs a few commands asks for `{ <family>: Pick<<Family>Commands, …> }`, never the facade. Specs: `commands/fakeCommandContext.ts` |
| A slur's SHAPE — which solver, and the switches | ⭐ `engine/rendering/curves/slurSolvers.ts` — the PRESET table (`house` · `lilypond`, a `whole` and a `piece` solver each; `__slur.solver` / `.brokenSolver`) and `slurRules.ts` — the armed P8 switches (`__slur.rule`). The search itself is PURE: `engine/engrave/curves/slurSearch/` (LilyPond's slur formatter ported, in LilyPond's space — staff spaces, y up), fed by `rendering/curves/slurSearchProblem.ts` (the drawn page → its inputs) and answered through `slurLilypondSolver.ts` (cached). ⛔ A new behaviour is a ROW in `searchDetails.SlurSearchRules`, not a branch in `SlurRenderer`. See `docs/plans/slur-search-plan.md` |
| "Which notes did the user mean?" when a span mark is made over a selection; where a one-note slur ends | `engine/models/spanFromNotes.ts` — `spanFromNotes(source, ids, { byVoice, sounding })` and `nextDistinctSlot`. ONE answer for the five creates |
| A user SYMBOL — any SMuFL glyph anchored to a note or rest (`GlyphMark`, `Measure.glyphMarks`) | ⭐ `docs/plans/symbol-plan.md`. The score ops: `engine/models/glyphMarkOps.ts` (add, add-to-event, remove, flip, the hand offset); the edit + undo: `engine/commands/glyphMarkCommands.ts` (`engine.glyphMark`); any glyph by name, sync: `engine/fonts/smuflGlyphs.ts` over the generated `smuflGlyphTable.ts` (`scripts/generate-smufl-glyph-table.mjs`, ⚠️ Bravura's numbers only — plan T1); drawn in its bar by `rendering/marks/glyphMarks/glyphMarkLayout.ts`, lifted onto its ladder row and stacked by `glyphMarkLinePass.ts` + `layout/glyphMarkStack.ts`; selected/keys/drag: `interactions/elements/glyphMark*.ts`, `interactions/drags/glyphMark.ts`; copied WITH ITS EVENT: `interactions/clipboard/glyphMarkClip.ts`; the Add button: `windows/symbols/addSymbolButton.ts` → `bus.glyphMarkAdd` → `GlyphMarkController` |
| Which note a tie joins to; tying one note or a selection | `engine/models/tieOps.ts` — `tieTargetOf` is the one rule; `MusicEngine.toggleTie` / `.tieSelection` add only the undo entry |
| Marking something as selected on screen | The KIND's own module in `interactions/elements/` — its `ink` row (⭐ asked once per selected id by `elements/selectedInk`: the one a click picked ∪ the ones a box enclosed, so a mark's ink is painted in one place however it got selected) and its `highlight` row (only what a single click earns: the guide line, the handles). Both are handed a `HighlightContext` (`elements/highlightContext.ts`) — ⛔ every DOM write goes through its undo-logged toolkit. Notes are `elements/notePaint.ts`; shared looks are `handleSquare` / `recolour` / `headerGlyphs` / `barlineInk`. `interactions/controllers/HighlightController.ts` is only the LAYER: the undo log, `clearHighlights`, `context()`, the entry cursor. ⭐ **PAINT a mark (`addNode`), don't recolour engraved ink.** A recolour inherits every renderer detail: how many elements a mark is made of, which group owns them, and whether their coordinates are still true (a REUSED measure carries a `translate`, so its rects' own x is stale). See `docs/how-it-works/barline-selection.md` §3 for the four bugs that came of it |
| Hit-testing / "what element is at (x,y)" | `engine/ElementRegistry.ts` |
| Pixel ↔ beat/pitch conversion | `engine/rendering/CoordinateMapper.ts` (+ `ElementRegistry`) |
| Scroll / zoom / viewport | `engine/ViewportModel.ts` (pure), `interactions/controllers/ViewportHost.ts` (DOM) |
| Playback / audio | `engine/audio/PlaybackEngine.ts` (clock + scheduling) |
| **What a REPEAT means to playback** | `engine/audio/repeatPlan.ts` — ⭐⭐ the performance is a list of **LEGS**, ⛔ never a re-ordered score: the same bar sounds more than once, so bar↔time stops being one-to-one and every consumer of that mapping breaks at once (the schedule, the auto-stop, the progress bar, the playhead). A leg is a contiguous run of bars carrying **where in SCORE beats** it comes from and **when in PERFORMANCE seconds** it happens; ⚠️ keeping those two clocks apart is the whole of the care, and a leg's duration is the DIFFERENCE of two `beatsToSeconds` lookups rather than a beat-length × one rate (a repeated passage may straddle a tempo change). ⭐ A score with no repeats is ONE leg, and every arithmetic downstream collapses to what it was. ⛔ `barlineOps` gained no caller: the SIGNS are the music, the ORDER is one performance of them — which is why a checkbox (Play ▸ Play Repeats / the dev shell's 🔁, sharing `bus.playRepeats`) can switch it without touching a score, and why it is not a `Score` field. Voltas / D.C. / D.S. are NOT built — every format holds a volta as a *container of measures*, never a barline attribute, so they are inputs to that same walk |
| **What a BARLINE is made of** | ⚠️ WHICH sign a boundary carries is the score's — `engine/models/boundarySign.ts` (`signAtBoundary`, the precedence). What it is made of: `engine/layout/barlineSign.ts` — the ONE owner of a sign's strokes, dots and extent, in staff spaces from the boundary (four consumers need the same number: the pass that draws it, the width the bar reserves, the hit-box, the highlight). ⭐⭐ Its `SignHalf` rule — **the divider is `shared`, everything left of it belongs to the bar the line ENDS, everything right to the bar it OPENS** — is read off the geometry and answers three separate questions with no second table: which half of a `:||:` a selection lights, whether a sign has a `start` half (⇒ it earns a `repeatStart` hit-box), and where the WINGS go. Drawn by `engine/rendering/staff/BarlineRenderer.ts`: ⭐ **it draws every barline that ends a bar**; the line that OPENS a system is the stave's own (`engrave/staff/openingBarline`, via `EngravedBarline` — VexFlow's until P5b) |
| **Whether a barline runs INTO THE NEXT STAFF** | `engine/models/barlineJoin.ts` — `barlineJoinsBelow(score, staffId, measureNumber)`, the ONE reader, over `StaffInfo.barlineJoinBelow`. ⭐⭐ **The BOUNDARY is in the signature although nothing varies by it yet** (`resolveStaffSize`'s arrangement, `void`ed parameter and all): the contemporary per-boundary mix then changes the lookup *inside this function* and not one caller — *what forecloses a future is a READER THAT ASSUMES, never a field that is missing*. ⛔ Absent = **not joined** (his call: what joins "all barlines" is the reach of the GESTURE, not the state a score starts in), so the feature is inert until asked for. The ink is `engine/rendering/staff/barlineGap.ts`, a module of its own for a reason that is not tidiness: 🚨 **a line crossing two staves belongs to neither SCALE GROUP**, so it may not be drawn inside `inStaffSpace` and takes the SCORE's staff-space — `drawSystemConnector`'s decision for the line joining the same two staves, and MuseScore's `Sid::scaleBarlines = false`. 🚨 Its y comes from the PLACEMENTS: ⚠️ the connector beside it reads its stave directly and is still correct only because `if (multiStaff && plan.isFirstInLine) return` never lets a system's opening bar be translated — a gap segment is drawn at EVERY boundary and has no such shelter. See `docs/plans/barline-join-plan.md` |
| The sound source (swappable) | `engine/audio/InstrumentPlayer.ts` seam → `WebAudioFontInstrument.ts` |
| The public API the UI calls | `engine/MusicEngine.ts` (facade) |
| All editor UI state | `interactions/state/EditorState.ts` |
| A keybinding | `shortcuts/ShortcutConfig.ts` |
| Starting PLAYBACK | `p` (`togglePlayback`) — Sibelius's own key for it, and like Sibelius it plays **from the selection**: `interactions/controllers/playbackStart.ts` answers which bar, ⭐ with a selected BARLINE meaning the bar that starts AFTER it (the line *ends* bar N) and a group meaning its EARLIEST member by position, not by click order. Starting **clears the selection** — during playback the thing you are attending to is the music, and a stray key must not edit the note you left picked. ⭐ `Escape` stops too, ahead of everything else it means. MuseScore spends `p` on its piano-keyboard panel; ⚠️ Space is not available to us, it is note entry's typewriter key. The shortcut calls the SAME `App.togglePlayback` the dev shell's ▶ button runs — a second way to press it, never a second implementation |
| **Playing from somewhere other than the top** | `PlaybackEngine.seekToMeasure` sets the bar; `play()` turns it into an **origin shift** via `playableOverPlan` (`audio/playbackSchedule.ts`, over the play order): drop every note attacked before it, move the rest earlier by the seconds that bar sits at, and set `playbackStartTime = now − startSeconds` so the position loop — which measures from the top of the score — needs no notion of a seek at all. The auto-stop timer subtracts the same offset. ⭐ Since repeats play (§7), "from bar N" means the **FIRST** time it comes round — ambiguous otherwise, and the answer Sibelius, Dorico and MuseScore all give. ⚠️ For months `seekToMeasure` set a field **nothing read**: it moved the position READOUT and not one scheduled note, so every play began at bar 1. It cannot be caught by a unit test (`play()` needs an AudioContext), which is why the decision lives in a pure function that has one |
| What a NUMPAD key does | `windows/keypad/keypadLayouts.ts` — **not** ShortcutConfig, which binds all 16 pad keys to one `keypadKey` action. The pad is the Keypad panel: a key presses the cell under it *on the page that is showing*. See `docs/how-it-works/keypad.md` |
| A pure music calculation (durations, meter, fractions) | `utils/` |
| "which lane is this in?" / "how long is this?" | Four accessors, never a hand-written `?? 0`: `utils/lanes.ts` `voiceOf` / `staffOf` (absent = the first voice/staff) and `utils/durations.ts` `writtenLength` / `slotLength` (`slotLength` prefers `actualDuration`, so a tuplet member and a measure rest time correctly). They resolve an absent FIELD, not an absent OBJECT — `maybeNote?.voice ?? 0` is a different question and stays written out |
| Which notes are beamed together | `utils/beaming.ts` (pure — a run of bars, each with its own `MeterInfo`, → index groups; one bar is a run of one). The per-note override lives on the NOTE (`Chord.beam`), not in `engravingOverrides`. See `docs/how-it-works/beaming.md` |
| A beam that crosses a BARLINE | `rendering/beams/CrossBarBeams.ts` decides which barlines are open (bounded by the system break and by any unpainted bar); the bar gives its joined notes a **placeholder** beam, and the one real `Beam` is drawn in a post-measure pass **outside both measure groups**, like a tie. It rides both bars' `measureShapeKey` and pins them as span anchors. See `docs/plans/cross-barline-beaming-plan.md` |
| How many beam LINES join them (6 sixteenths subdivided 3+3) | `Chord.secondaryBreak` — a SEPARATE field from `Chord.beam`, not a sixth `BeamMode`: which notes are beamed and how they are subdivided are independent statements. Drawn with `EngravedBeam.breakSecondaryAt` (VexFlow's `Beam.breakSecondaryAt`, ported); the index translation is `secondaryBreakIndices` in `utils/beaming.ts`. See `docs/how-it-works/beaming.md` |
| **How LOUD a note plays, and WHICH voices a dynamic governs** | `utils/dynamics.ts` owns the meaning axis (glyph run → level → velocity, and the two resolvers), `utils/dynamicScope.ts` owns the SCOPE: ⭐⭐ **an absent `Dynamic.voice`/`Hairpin.voice` means EVERY voice of the mark's own staff** — the inverse of `utils/lanes`' "absent = the first one", and true for these two kinds only, so ⛔ `voiceOf()` must never be called on them. ⭐ Two predicates, and which one a reader may ask IS the rule: `governsSlot` (staff **and** scope) answers *who gets louder* and *what hangs off this note*; `onSameStaff` (the staff, every voice of it) answers *where the mark may stand* — the walk, the drag, the drawn anchor, the wedge's tips. Fusing them made a voice-2 dynamic unmovable in a bar voice 2 is silent in. ⚠️ `resolveChordLevels` compares the STAFF too, which it never did before 2026-08-19 — a staff-2 `p` used to govern staff-1's voice 1. ⛔ A hairpin still makes NO sound: scope says which voices a wedge *will* govern, and the ramp is not built. See `docs/plans/dynamic-voice-scope-plan.md` — and `docs/plans/playback-semantics-plan.md` for where this is all meant to go (⏭️ RECORDED, not scheduled): the schedule should speak in **pitch + a dynamic value 0..1**, an INTERPRET step should convert to MIDI/velocity, and a crescendo is realised differently on a sustaining instrument than on a decaying one |
| A FANNED (feathered) beam — one note played and drawn as many | `Chord.fan` is the ASSERTION ("play this note as six, accelerating"); the RHYTHM is a projection from `utils/fannedBeam.ts` (`fanMembers`), read by BOTH the drawing (`rendering/beams/FannedBeam.ts`) and the playback so they cannot disagree. The slot keeps its own duration — one event, indivisible, so no re-tile can break the group. Only the PITCHES are stored (`FanMark.members`, member 0 IS the slot's own chord), because a pitch cannot be derived; `normalizeFan` is the one function allowed to keep them in step with `count`. ⭐ Its WIDTH is no longer its own question: each member is an ordinary COLUMN at its own exact beat (`fanMemberBeats`), so the bar asks for the sum of what those durations earn and each gap is the spacing rule applied to that member. That deleted `fanColumns`, `fanRoom.ts` and three more constants — see `docs/plans/spacing-model-plan.md` §P5. Also `docs/plans/fanned-beams-plan.md` + `docs/plans/fanned-beam-pitches-plan.md` |
| Which accidental SIGN a note displays | One forward walk — `displayedAccidentals` (`utils/accidentalState.ts`), read by `NoteBuilder` for the notes (`EngravedNote`) AND by the fan renderer for its hand-drawn member heads, so the drawing can never invent a second rule. Its query twin `prevailingAlterations` answers "what is in force at this beat?" for the palette and the selection. ⚠️ Scope is the CALLER's: pass one lane's slots, and use `measureAccidentalNotes` (not `getMeasureNotes`) where fanned members must count — they alter the bar like any other note |
| **Choosing a colour** | Three semantic modules in `utils/`, never a stray hex: **`voiceColors.ts`** = per-voice note/rest/tuplet selection (V1 blue / V2 green / V3 orange / V4 purple); **`selectionColors.ts`** = the non-voice `INDICATOR_INK` blue, shared by the gutter, the Keypad mode arrow, and every element selection whose ink does NOT belong to one voice's notes (clef/time-sig/barline/tempo text, and — since 2026-08-19 — the **8va** and the **pedal**, each of which governs every voice under it) — orange is reserved for voice 3, so elements must **not** select in orange. ⭐ The line is *does this ink belong to one voice's notes?*, NOT *does the model give it a `voice` field*. The **TRILL** takes a voice colour from the note it is anchored to (its auxiliary is a step above THAT pitch), as ties and slurs do; and the **DYNAMIC** and the **HAIRPIN** take **either**, ASKED OF THE DATA (`markSelectionColor`, `docs/plans/dynamic-voice-scope-plan.md` P2): they are the only kinds carrying a real SCOPE, so a mark governing the whole staff takes this blue and one narrowed to a voice takes that voice's colour. ⚠️ That could only become derived once absent `voice` stopped meaning voice 0; **`chromeColors.ts`** = window/menu/keypad neutrals. Slur-edit handles keep their own orange(open-join)/blue(true-end) language on purpose. |

---

## Key invariants

### Beat is a `Fraction`, except at the pixel boundary

`beat` is an **exact `Fraction`** everywhere in the model and engine — this is why
tuplets and dotted rhythms don't drift. The **only** place beats become floats is
the pixel boundary: when a screen click is quantized to a grid position
(`quantizeBeat()` returns a float), and `beatToFrac()` re-enters exact land.

- New comparisons on beats use `fracCompare` / `fracEq`, **not** `> x + 0.001`.
  (Existing epsilon comparisons are legacy — convert opportunistically when you're
  already editing that function; no mass migration.)
- A function that takes/returns a *float* beat is, by that fact, near the pixel
  boundary. If it's in the model, it should be a `Fraction`.

### The renderer is the source of truth for geometry

`ElementRegistry` records the bbox/SVG group of every drawn element during render;
all hit-testing flows through it. `CoordinateMapper` provides pixel↔position
fallbacks. Don't reinvent "where is this note on screen" — ask the registry.

### A score edit records ONE undo entry — `mutate`

Every mutation ends with `MusicEngine.mutate(description)` (a command family's:
`CommandContext.mutate`), which snapshots for undo and flags the model dirty. A live
drag frame records nothing (`markModelDirty`) and its drop records once
(`commitPreviewed`, which does NOT re-dirty the model — the picture is already on screen).

It was two helpers until 2026-09-20 — `commit()`, which also pushed the score into
`PlaybackEngine`, and `saveOnly()` for ink — and this section said *"a score edit must
resync playback"*. The resync bought nothing: `PlaybackEngine.play()` rebuilds its tempo
map and total duration from the live score when it starts, nothing reads them while
stopped, and the editor does not edit during playback. `setScore` now lives only where
the score OBJECT is replaced — the constructor, undo, redo, load. ⭐ WHICH edits are
audible is still said, per command, in its comment ("AUDIBLE" / "ink only"): it is true
of the music, it just no longer picks a function.

**The undo half is checked, not promised.** `runBatch` decides whether to push a history entry by
counting undo REQUESTS, so a mutator that writes the model and asks for nothing gets no entry and
no stale render, and the next Ctrl+Z takes the edit before it (the multi-note tie did exactly
this). `engine/undoInvariant.ts` wraps every method of an engine under the test runner and throws,
at the outermost call, when the score changed and nothing was asked. Its exceptions are named:
undo / redo / load replace the score, the render repairs gaps, and a gesture's frame defers its
entry to the gesture's commit — ⭐ which makes **`preview*` a contract, not a habit**: a method so
named may skip the undo request but must mark the model dirty, and no other method may skip it.

### ⚠️ A setter nobody reads is not a feature

`PlaybackEngine.seekToMeasure` stored `currentMeasure` and `play()` never looked at it. The method
existed, was called, returned cleanly, and moved the position *readout* — while every play began at
bar 1. It stayed that way until someone said *"I select bar 3 and it starts from the beginning"*.

Two things make this class of bug survive, and both are worth checking for by name:

- **The write side looks finished.** A field is set, a comment says "sets the starting point for the
  next play()", and nothing anywhere is red. Whenever a method's whole body is an assignment,
  **follow the field to its reader** before believing it.
- **The reader was untestable.** `play()` needs an `AudioContext`, so no unit test could have caught
  it. That is an argument for moving the decision OUT: `playableFrom` is now a pure function over
  (notes, tempo map, start beat), and it has the test the method could never have.

The same shape bit the caller: `playbackStart.ts` read `selectedItems`' KEYS (`"note:abc-123"`,
built by `itemKey`) instead of its values, so every engine lookup missed and every note selection
fell through to bar 1 — **and the spec passed**, because it built the Map by hand with bare ids. ⭐ A
fixture that invents its own data shape tests the fixture. Build test data through the same function
the app builds it with.

### ⚠️ A unit test cannot measure a glyph

jsdom implements the DOM tree, not layout or rendering: `HTMLCanvasElement.getContext()` is absent
(hence the `Not implemented:` lines scrolling past every render test) and SVG has no `getBBox()`. So
under Vitest, **everything horizontal or glyph-shaped is fiction and everything from stave arithmetic
is real**:

```
getGlyphWidth()                        0     (every note, every duration)
getNoteHeadBounds()                    yTop === yBottom
preCalculateMinTotalWidth(two 8ths)    8px   (far larger in a browser)
stem extents, stave line Y             REAL — arithmetic, no text involved
```

Two consequences, and the first is the dangerous one:

- **An assertion about glyph geometry passes vacuously** — it measures zeros and agrees with itself.
  This is why the render tests assert **node identity and counts** (`getMeasureSVGGroup`, counting
  `g.beam`) and stave-derived numbers, never a drawn position. That convention is load-bearing.
- ⭐ **Bar width is no longer one of them.** It used to be `max(minNoteWidth × 1.15, slots ×
  MIN_NOTE_SPACING)`, and with `minNoteWidth ≈ 0` headless only the flat floor was ever exercised.
  The spacing model made the whole width path **pure arithmetic over durations and a measured ink
  table**, so it computes identically in node and in Chrome and is fully unit-testable. What still
  needs a browser is whether the TABLE still describes the drawing — `e2e/spacing.e2e.ts` re-measures
  it, which is the pairing every predicted number here needs.

⛔ **Do not "fix" this by stubbing `getContext`.** Fake metrics turn every geometry assertion green on
fiction; a loud "I can't do this" beats a quiet invented number. Installing the `canvas` package alone
has the same effect for a subtler reason: jsdom auto-detects it, so the message disappears and the
numbers become non-zero — measured with whatever fallback face Cairo picks, because Bravura is not a
system font.

If we ever do want real metrics in unit tests, it is feasible and the font registration is
**mandatory**, not optional: the fonts here are `.otf` (`public/fonts/Bravura.otf`), which node-canvas
can `registerFont`, and the injection point would be `rendering/painter/glyphPainter`'s shared measuring
canvas (VexFlow's `Element.setTextMeasurementCanvas`, which the port did not keep as an API). Even then Cairo/FreeType's `actualBoundingBoxAscent/Descent` will not match Skia exactly, so
assertions need tolerances and a real browser stays the source of truth.

### The browser suite — `npm run test:e2e`

That suite now exists (`e2e/`, `playwright.config.ts` — strung by
`docs/history/refactor-plan-2026-07-27.md` Phase 5, as the prerequisite for restructuring the renderer in
Phase 6). It is where **every assertion about a drawn position belongs**, because it is the only
place one can be made honestly.

- `e2e/harness.html` + `e2e/harness.ts` boot the **engine alone** — no `App`, no controllers, no dev
  shell — into a real page, and expose `window.__h`: the engine, plus readers that pull the geometry
  out of the drawing (`noteheads`, `stems`, `quads`, `staves`, `barlines`, `crossBarBeams`,
  `ghosts`, `placed`, `paths`, `texts`, `pages`, `svgSize`).
  A failure there is about the renderer, never about wiring; `App.smoke.test.ts` covers wiring in
  jsdom. One engine per page, deliberately: the renderer reaches back for what it drew with document-wide
  `getElementById` (VexFlow's `getSVGElement` habit, kept by the port), so a second score makes those
  ids ambiguous.
- The readers parse the drawing's **own numbers** — a `<text>`'s `x`/`y`, a `<path>`'s `d` — and not
  `getBBox()`. A music glyph is a `<text>`; its box is the text layout box (160px tall for a
  notehead), not its ink. ⚠️ **But a raw `x`/`d` is the position the element was DRAWN at, which is
  not always where it IS** — two families move after the draw, and a reader blind to that reports
  the previous render:
  - a cursor GHOST is drawn wherever its throwaway stave put it and then moved to the pointer by a
    `transform` on its group — hence `placed()`, which composes the element's CTM;
  - a **reused measure** takes the `MOVED` path (P5.4b): a bar whose shape is unchanged but whose
    place is not is *translated* rather than re-engraved, so its stave lines keep their old `d`.
    `staves()` composes the CTM for the same reason. It did not until pages arrived, and the cost
    was a page spec that failed on a correct render — the one case the net most needs to see.

  Composing a CTM is exact and still not a bbox; where nothing moved, the composed and raw readers
  agree.
- The specs are `*.e2e.ts`, not `*.spec.ts`, so vitest's default glob cannot pick them up and try to
  run them in jsdom.
- They are **not** in `tsconfig.json` and so are not typechecked by `build:check` — the same
  treatment `vite.config.ts`, `scripts/` and `perf/` get, and for the same reason: they are Node
  code, and pulling `@types/node` into the app's program to typecheck six files would re-type
  `setTimeout` and friends across `src/`. `npm run lint` does cover them, and every reader is
  exercised by a passing assertion, so a renamed one goes red.

What it covers today is a **small net, not a golden picture**: noteheads/stems/beams, a fanned group
(head crowding + ramp lines converging), both tremolos, the bar-width gesture landing where it was
asked while the line still justifies, casting-off with a ragged last system, a beam drawn on both
sides of a system break, the **ghosts** (each in its own overlay group, at the pointer, and replaced
rather than piled up), and a real PDF coming out of the export. Enough to catch code motion; add
to it when a geometry feature is worth pinning.

⭐ The ghost specs were added *by* Phase 6a rather than before it, and that is the pattern to copy:
they cover the ~900 lines that phase moved into `GhostRenderer`, and a ghost is the one family jsdom
cannot check even in principle — most of them decide whether to draw at all by asking `getBBox()` for
their own size, which answers `undefined` there, so the unit-test version silently removes the ghost
and returns false. **Move code the net does not cover, and string that part of the net first.**

⚠️ It is deliberately **not** in `build:check` — that gate must stay browser-free and fast. Run it
before and after any renderer restructuring.

---

## Adding a new engraved element

You are adding a hairpin, a trill, an 8va bracket, an invisible bar — anything the renderer draws.
The renderer will **not** draw it just because you put it in the model. It redraws a bar only when it
thinks the bar changed, and it decides that from two cache keys. Answer three questions.

**1. Does it take horizontal space?**
Yes → it belongs in the **width key** (`laneFingerprint`, in `MeasureWidthCache.ts`). An accidental
does. A hairpin does not.

> ⚠️ "Belongs in the width key" is not the same as "will widen the bar", and measuring the second will
> mislead you about the first. 🚨 **This paragraph used to say a bar's width is `events ×
> MIN_NOTE_SPACING` and that glyphs do not move it. Both are dead.** The spacing model
> (`docs/plans/spacing-model-plan.md`) made a bar's width the DURATION rule summed over its columns, with
> each event's own ink as a `max` under it — so a duration moves the width always, and a glyph moves
> it wherever its ink beats the rule (an accidental in a run of 16ths does; the same accidental on a
> quarter does not, because 3.6 staff spaces already has room for it). `MIN_NOTE_SPACING` itself no
> longer exists.
>
> Put it in the key anyway. The key's job is "did this bar change?", and over-including is merely slow
> while a stale picture is not recoverable.
>
> An **event** is any slot — a rest counts exactly as a note does. It did not until `87e321e`, and a
> bar of eight rests drew crammed into the width of an empty one.

**2. Does it change how the bar LOOKS?**
Yes → it belongs in the **shape key** (`measureShapeKey`, in `MeasureRedrawKey.ts`). Everything drawn
does, including the weightless things. The shape key *embeds* the width key, so anything with width
is covered automatically; the reverse is not true.

**3. Does it SPAN bars?**
Yes → it must be a **span anchor** (`ScoreRenderer.spanAnchors`). Otherwise culling removes the bar
holding its endpoint and your element draws detached, or vanishes when the user scrolls. Slurs and
ties already do this.

⚠️ **The second half of question 3: does its ink depend on notes BETWEEN its ends?** A span anchor
pins a bar against being *translated* — a bar that only moved keeps the notes it was drawn with, and
those still report their old coordinates. Two end bars are enough for a span solved from its ends (a
tie, a hairpin, an octave line). 🚨 A **slur** is not one: its arch is solved over the ink of every
note under it (`curves/slurObstacles`), so it pins **every bar it covers**. It pinned only its ends
until 2026-09-21, when a system dragged down in the Gymnopédie left one covered bar translated, its
notes reporting the old y, and a flat slur arched over the place they used to be — a fault that only
exists across two renders of one engine, so a fresh engrave never showed it
(`e2e/slurAfterMove.e2e.ts`). A new span that reads what lies under it owes the same answer.

### Every wrong answer here is silent

Nothing throws. No test goes red. Miss the **shape key** and your element simply *never redraws* —
you edit it, the screen doesn't change, and you go hunting in the renderer for a bug that isn't
there. Miss the **width key** and bars sit at a stale width. So:

> **When unsure, include it.** Putting something in a key where it doesn't belong is merely *slow* —
> the governing clef sat in the width key for months, cost **47% of all layout time**, and never
> mis-drew a single note. Correct-and-slow is recoverable. A stale picture is not.

### The compiler will make you answer

`MEASURE_RENDER_ROLE` (`measureRenderRoles.ts`) classifies every field of `Measure`, typed as
`Record<keyof Measure, …>`. **Add a field to `Measure` and that file stops compiling** until you say
which key it belongs to — and `measureRenderRoles.test.ts` then perturbs your field and checks the
keys actually respond the way you claimed, so a *wrong* answer fails too, not just a missing one.

Fields *inside* a slot (a new `NotePitch.foo`) need no entry: the width key serializes the whole
slot, so they're picked up by construction. That is why it's a content fingerprint and not a list of
fields — see the long comment in `MeasureWidthCache.ts` for what it cost to learn that, and for why
the governing clef and the raw note ids are each deliberately in exactly one of the two keys.

---

## Glossary

Vocabulary that is otherwise tribal knowledge.

| Term | Meaning |
|---|---|
| **fragment** | ⚠️ Three meanings in these docs — say which. (1) The **content**: what the TS type `Score` holds, as against the engraved *score* that wraps it (`docs/plans/instruments-plan.md` §1). (2) An **open-form** unit (`docs/research/20c-notation-survey.md` §5.3). (3) A **rigid** group of ink placed by one affine (`docs/plans/own-engraving-engine.md` §7.5.5) — and a span's per-system piece. ⏭️ `docs/plans/fragments-and-calligram-model.md` (a discussion, nothing built) uses (1) and adds two working words: a **use** (a fragment appearing in a score) and a **figure** (a calligram: uses drawn on paths). |
| **slot** | A time position within a measure that holds one musical event. A slot's `type` is `note`, `rest`, or `chord`. `Measure.slots[]` is the internal storage; the public API flattens these to `Note`s. |
| **`Chord` / `NotePitch` / `Rest` / `ChordRest`** | The **internal** rich data model in `ScoreModel`. A `ChordRest` is a slot; a `Chord` holds multiple `NotePitch`es at one beat; a `Rest` is silence. Every slot carries its voice and staff (`utils/lanes` — absent means the first one). |
| **flat `Note`** | The **public projection** of the internal model (`toFlatNote` / `restToFlatNote`). The UI and JSON see flat `Note`s (`{ id, step, alteration, octave, duration, measure, beat, … }`), never the internal `Chord`/`NotePitch`. Deliberate two-model design — don't collapse it. |
| **voice-ready** | The data model carries up to four voices per staff, and they are entered, drawn and played (`docs/plans/multi-voice-plan.md`; rests placed by `multi-voice-rest-position-plan.md`). The word survives in older docs from when only the data shape existed: a feature that landed "voice-ready" took a `voice` from the start. ⚠️ Absent means the FIRST voice (`utils/lanes.voiceOf`). |
| **written vs. sounding** | Written pitch is what's notated; sounding pitch is what plays (they differ for transposing contexts). Kept distinct in pitch handling. |
| **rebar** | Re-flowing notes across barlines when a measure's capacity changes (e.g. a time-signature edit). Bounded rebar **pushes the next TS change forward** rather than cramming overflow. The pure relay algorithm is `utils/rebar.ts`; the region-rewrite *orchestration* (capture ties/slurs/anchors/rest-shifts → relay → materialize → restore) is `engine/models/rebarOps.ts`. |
| **erosion** | Clearing (eroding) the space a spanning note will occupy in the *next* measure before placing the tied continuation — part of the cross-barline tie-split. |
| **range clear** | What Delete does to a selection: the slots go and the **meter** fills the time they held (`engine/models/clearOps.ts` → `utils/restFill`), rather than each slot leaving a rest of its own length. Only the cleared region is refilled — rests outside the selection bound the hole. A single note is a range of one. Distinct from **silence** (`convertToRest`, the `0` key), where the length is authored and is preserved exactly. |
| **tie-split / spanning note** | A note longer than the remaining bar is split at the barline into a chain of tied notes (current measure remainder + next measure(s)). One primitive, `placeSpanningNote` in `engine/models/spanningNoteOps.ts`, behind two callers: a fresh head (`addSplitNoteWithTie`, note entry) and a reused one (`splitExistingNoteWithTie`, a duration change); a chord crosses with `splitChordWithTie`. |
| **pending-tie** | A tie armed from a note but not yet completed to a partner; re-anchored when its endpoint is deleted. The "first press always flips" / "read the side the renderer last drew" fallbacks support this — they look like hacks but are correct; leave them. |
| **tie vs. slur** | A **tie** joins two *same-pitch* notes into one held sound (`Note.tiedTo`). A **slur** is a phrase mark spanning *different* pitches, a first-class object on `Score.slurs[]`. Different concepts, different code. |
| **beat map** | A linearization of the whole score into an ordered list of beats across measures (`utils/beatMap.ts`), used for cursor navigation and tie-chain expansion. |
| **armed (tool/paste)** | A palette selection (clef, dynamic, time signature) or a pending paste is "armed": the next canvas click places it. Distinct from a *selected* on-score element (chosen for edit/delete) — the armed tool is `EditorState.selectedMarkingTool`, the selected element is `EditorState.selectedElement`, and the two are separate unions because a thing waiting to be placed and a thing already on the page are different states. |
| **measure rest** | A whole-bar rest whose duration is the nominal `'w'` meaning "fill the bar", not a literal whole note — must not be inherited as a real `'w'` duration in non-4/4 bars. The GLYPH it is drawn with is the bar-rest style's (`layout/barRestStyle`: a breve rest from 8 quarters by default), asked through ONE answer, `restVoicePlacement.restDrawnDuration` — ⛔ never a `'w'` assumed at a draw, placement or ink site (docs/plans/other-durations-plan.md P4). |
| **cautionary** | A courtesy clef/time-signature drawn at a line break to warn of an upcoming change. Handled in `ScoreRenderer` (`chooseVoiceMode` / cautionary logic) — legitimately complex; leave it. |
```
