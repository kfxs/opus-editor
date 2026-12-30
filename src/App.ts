import { dbg, setDebugLogging } from '@/utils/debug'
import './app.css'
import { MusicEngine } from './engine/MusicEngine'
import { attachedMarksOf } from './interactions/clipboard/attachedMarks'
import { ScoreModel } from './engine/models/ScoreModel'
import { VIEWPORT_HEIGHT } from '@/engine/layout/layoutConfig'
import { DEFAULT_ZOOM, type Rect } from './engine/ViewportModel'
import { createObservableEditorState, pendingArticulations, scoreCursorClass, selectedOf } from './interactions/state/EditorState'
import { HighlightController } from './interactions/controllers/HighlightController'
import { RenderController } from './interactions/controllers/RenderController'
import { runWheelGesture } from '@/interactions/controllers/wheelGestures'
import { SelectionController } from './interactions/controllers/SelectionController'
import { PaletteController } from './interactions/controllers/PaletteController'
import { KeyboardController } from './interactions/controllers/KeyboardController'
import { MouseController } from './interactions/controllers/MouseController'
import { TextEditController } from './interactions/text/TextEditController'
import { DomTextEdit } from './interactions/text/DomTextEdit'
import { GutterController } from './interactions/controllers/GutterController'
import { ClipboardController } from './interactions/clipboard/ClipboardController'
import { NoteOffsetController } from './interactions/propertyControllers/NoteOffsetController'
import { ClefOffsetController } from './interactions/propertyControllers/ClefOffsetController'
import { DynamicOffsetController } from './interactions/propertyControllers/DynamicOffsetController'
import { TempoOffsetController } from './interactions/propertyControllers/TempoOffsetController'
import { SpanMarkGeometryController } from './interactions/propertyControllers/SpanMarkGeometryController'
import { FanEditController } from './interactions/propertyControllers/FanEditController'
import { TrillEditController } from './interactions/propertyControllers/TrillEditController'
import { BarlineEditController } from './interactions/propertyControllers/BarlineEditController'
import { TupletEditController } from './interactions/propertyControllers/TupletEditController'
import { GlissandoEditController } from './interactions/propertyControllers/GlissandoEditController'
import { TupletOffsetController } from './interactions/propertyControllers/TupletOffsetController'
import { BeamOffsetController } from './interactions/propertyControllers/BeamOffsetController'
import { GlyphMarkController } from './interactions/propertyControllers/GlyphMarkController'
import { LyricOffsetController } from './interactions/propertyControllers/LyricOffsetController'
import { TechniqueOffsetController } from './interactions/propertyControllers/TechniqueOffsetController'
import { CautionaryKeyGapController } from './interactions/propertyControllers/CautionaryKeyGapController'
import { ScoreTextController } from './interactions/propertyControllers/ScoreTextController'
import { openScoreTextWindow } from './windows/scoreTextWindow'
import { scoreText, type ScoreTextField } from './engine/models/scoreTextOps'
import { HairpinEditController } from './interactions/propertyControllers/HairpinEditController'
import { SlurGeometryController } from './interactions/propertyControllers/SlurGeometryController'
import { HairpinGeometryController } from './interactions/propertyControllers/HairpinGeometryController'
import { ArticulationStemAlignController } from './interactions/propertyControllers/ArticulationStemAlignController'
import { FractionalBeamSideController } from './interactions/propertyControllers/FractionalBeamSideController'
import { BracketedSideController } from './interactions/propertyControllers/BracketedSideController'
import { EnclosureSpanController } from './interactions/propertyControllers/EnclosureSpanController'
import { CueSizeController } from './interactions/propertyControllers/CueSizeController'
import { createViewportHost } from './interactions/controllers/ViewportHost'
import { playbackStartMeasure } from './interactions/controllers/playbackStart'
import { PASTEBOARD_MARGIN } from './engine/pasteboard'
import { wireShortcuts } from './interactions/controllers/shortcutWiring'
import { crossStaffActions } from './interactions/controllers/crossStaffKeys'
import { wireKeypadSync } from './interactions/controllers/keypadSync'
import { wireKeypadGrace } from './interactions/controllers/keypadGraceWiring'
import { wireKeypadAccidentals } from './interactions/controllers/keypadAccidentalWiring'
import { wireSelectionInspection } from './interactions/controllers/selectionInspectionSync'
import { wireSoundSync } from './interactions/controllers/soundSync'
import { wirePlayRepeatsSync } from './interactions/controllers/playRepeatsSync'
import { measureNumbersShown } from '@/engine/models/measureNumberOps'
import { isSelectedStaffSmall, toggleSelectedStaffSize } from './interactions/controllers/staffSizeToggle'
import { exportScoreJson, exportScorePdfFile, importScoreJson, openExampleScore } from './interactions/io/scoreFileIo'
import { renderCensus, buildSyntheticScore } from './dev/renderCensus' // P0 instrument — temporary
import { layoutFlushCensus } from './dev/layoutFlushCensus' // P0 instrument — temporary
import { groupSignConsole } from './dev/groupSignConsole'
import { slurShapeConsole } from './dev/slurShapeConsole'
import { beamSlopeConsole } from './dev/beamSlopeConsole'
import { spineConsole } from './dev/spineConsole'
import { spinePropertiesWindow, type SpineProperties } from './dev/spinePropertiesWindow'
import type { SpineSign } from './engine/rendering/eye/spineSignSpace'
import { headerGapConsole } from './dev/headerGapConsole'
import { dotGapConsole } from './dev/dotGapConsole'
import { graceConsole } from './dev/graceConsole'
import { cueConsole } from './dev/cueConsole'
import { durationsConsole } from './dev/durationsConsole'
import { glissandoConsole } from './dev/glissandoConsole'
import { canAlignMarkRow } from './interactions/elements/alignRow'
import { createInvisibles } from './interactions/controllers/invisiblesMenu'
import { toggleLineBreakAtSelection } from './interactions/stamps/lineBreakKey'
import { editSelectedTechnique, techniqueActions } from './interactions/text/techniqueEntry'
import { editSelectedLyric, insertLyricOnSelection, lyricActions } from './interactions/text/lyricEntry'
import { lyricRowMenu } from './interactions/text/lyricRowSelect'
import { bracketedConsole } from './dev/bracketedConsole'
import { accidentalGapConsole } from './dev/accidentalGapConsole'
import { keypadSlotConsole } from './dev/keypadSlotConsole'
import { spacingConsole } from './dev/spacingConsole'
import { dumpSpacingCensus, spacingBars } from './dev/spacingCensus' // P0 instrument — temporary
import { dumpBarlineCensus, barlineBoxes } from './dev/barlineCensus' // barline census — temporary
import { lyricConsole } from './dev/lyricConsole'
import { doubleBarlineConsole } from './dev/doubleBarlineConsole'
import { setRenderProbe } from './engine/RenderProbe'
import { createInkBoxOverlay } from './dev/inkBoxOverlay'
import { mountDevToolbar } from './dev/devToolbar'
import { mountLiveBoundaryMark } from './dev/liveBoundaryMark'
import { mountScoreJsonPanel } from './dev/scoreJsonPanel'
import { windows } from './windows'
import { menus, menuActions, buildMenuBarTitles, openMenuAtViewport } from './menus'
import { mountMenuBar } from './menus/menuBar'
import { A4_NORMAL } from './engine/layout/surface'
import { enableGlyphOutlines } from './engine/fonts/glyphOutline'
import { selectedNoteIds } from './interactions/state/selection'

/**
 * The editor application. No framework: it builds its own DOM, wires the controllers, and owns the
 * lifecycle. Everything below it was already framework-agnostic (`lint:boundary` has enforced that
 * for months), so this file is the last piece — the successor to `App.vue`. See
 * docs/history/remove-vue-plan.md.
 *
 * The layout is two things with different lifespans. The **viewport** — the score and everything
 * that draws into it — is the application. The **dev shell** around it (toolbar, Score-JSON dump,
 * both in `src/dev/`) is scaffolding, kept because it is useful while building. The shell reads
 * state and calls controllers; nothing inside the viewport knows it exists, so removing it one day
 * is a deletion rather than an excavation.
 *
 * Reactivity is `EditorState`'s own emitting Proxy and nothing else. Four things on screen follow
 * state rather than being pushed: the toolbar (its own subscriber), the score's mouse cursor, the
 * linear-view gutter's presence, and the Keypad/Properties windows (already wired this way while
 * Vue was still here). Each is one `onStateChange` subscriber.
 */

/**
 * `npm run dev` gets the dev shell; a built site gets the viewport alone.
 *
 * ⚠️ Written as a plain `import.meta.env.DEV` on purpose. Vite substitutes that exact expression
 * with the literal `false` when building, which is what lets Rollup drop the dead branches AND
 * tree-shake `dev/` out of the bundle entirely — the shell is ABSENT from a production build, not
 * merely hidden. Optional-chaining it (`env?.DEV`) would defeat the substitution and ship the code.
 * The cast is only because the project carries no `vite/client` types.
 */
const IS_DEV: boolean = (import.meta as unknown as { env: { DEV: boolean } }).env.DEV

/** scoreContent's own padding (`p-4` = 1rem), applied in app.css. Measure bounds are in the SVG's
 *  space, which starts inside this padding, so anything positioned against them shifts by it. */
const CONTENT_PADDING = 16

/** Ctrl+wheel (and trackpad pinch) zoom sensitivity: factor = exp(-deltaY · k), so zoom is
 *  continuous and multiplicative. Tuned so one mouse notch (~100px deltaY) ≈ a ~15% step while a
 *  trackpad pinch stays smooth. See docs/plans/zoom-plan.md §7 Phase 3. */
const ZOOM_WHEEL_K = 0.0015

/**
 * The score box's fixed classes; `scoreCursorClass` appends the one that varies.
 *
 * Rounded only in the dev shell, where the score is a card sitting among other controls. A built
 * site gives the score the whole window, and a full-bleed surface with rounded corners reads as a
 * panel that failed to fit rather than as the page you are working on.
 */
const SCORE_CANVAS_CLASS = IS_DEV
  ? 'score-container bg-slate-200 rounded-b-lg overflow-auto'
  : 'score-container bg-slate-200 overflow-auto'

export interface EditorApp {
  destroy(): void
}

function div(className: string): HTMLDivElement {
  const el = document.createElement('div')
  el.className = className
  return el
}

export function createEditorApp(host: HTMLElement): EditorApp {
  // ---------------------------------------------------------------------------------------------
  // DOM
  //
  // Built up-front and in one place, so every controller below can be handed a real element rather
  // than a maybe-null ref that populates a render pass later.
  // ---------------------------------------------------------------------------------------------
  /*
   * Two shapes, one policy (the same `IS_DEV` that decides the shell exists at all).
   *
   * The dev shell is a PAGE: a padded column with the score as one card among the toolbar and the
   * JSON dump, free to grow taller than the window and scroll. A built site is an APPLICATION: the
   * score takes the whole window and nothing else is on screen, so the outer box is exactly one
   * viewport tall and does not scroll — the only thing that scrolls is the music, inside its own
   * box. Every wrapper is then `h-full` so that single definite height reaches the score.
   */
  const page = IS_DEV
    ? div('min-h-screen bg-gray-900 text-white p-8')
    : div('h-screen overflow-hidden bg-gray-900 text-white')
  const upper = div(IS_DEV ? 'mb-8' : 'h-full')
  // A column in a built site, so the menu bar takes its own height off the top and the score gets
  // exactly the rest — `flex-1 min-h-0` below is what stops the music pushing the window taller than
  // the screen. In the dev shell the score already states a fixed height, so nothing is being divided.
  const card = div(IS_DEV ? 'bg-gray-800 p-4 rounded-lg' : 'h-full bg-gray-800 flex flex-col')

  // The dev toolbar fills this itself (src/dev/devToolbar.ts).
  const toolbarHost = div('')

  // The dev-only "live build ↓" rule fills this itself (src/dev/liveBoundaryMark.ts) — everything
  // BELOW it is what a built site ships, everything above is scaffolding.
  const liveMarkHost = div('')

  // The menu bar fills this itself (src/menus/menuBar.ts). It sits directly on top of the score box —
  // that adjacency is not cosmetic: the menu layer fills the SCORE viewport, so a dropdown opens at
  // that box's top edge, which reads as hanging from the bar only while the two actually touch.
  const menuBarHost = div(IS_DEV ? 'rounded-t-lg overflow-hidden' : 'flex-none')

  /*
   * Score area = fixed-size viewport (owns scroll) + inner content surface (holds the SVG).
   *
   * `scoreViewport` is the positioning context for the linear-view gutter, which is pinned OUTSIDE
   * the scroll box — a child of it would scroll away with the music, the one thing it must not do.
   * overflow-hidden clips it, since the gutter tracks the score SVG's vertical bounds and hangs past
   * the top/bottom of the window when the music is scrolled.
   *
   * `scoreCanvas` owns scrolling and is what `querySelector('svg')` runs against. `scoreContent` is
   * the engine's render target — VexFlow wipes it with innerHTML='' on every render, so it must NOT
   * be the outer scroll box. Padding stays on the inner surface so bbox coords stay aligned with the
   * viewport scroll. See docs/plans/navigation-viewport-plan.md §4.
   */
  const scoreViewport = div(
    IS_DEV ? 'relative overflow-hidden rounded-b-lg' : 'relative overflow-hidden flex-1 min-h-0',
  )
  const scoreCanvas = div(SCORE_CANVAS_CLASS)
  // A fixed height is a DEV measurement — the score is one card in a column, so it needs a stated
  // size. Given the whole window, the box takes what the window has; `VIEWPORT_HEIGHT` would then
  // be an arbitrary crop with dead space under it. The host's ResizeObserver feeds either one to
  // the model the same way, so nothing downstream can tell the difference.
  scoreCanvas.style.height = IS_DEV ? `${VIEWPORT_HEIGHT}px` : '100%'

  /*
   * Zoom DOM (docs/plans/zoom-plan.md §3): the `sizer` takes an explicit size = naturalSvgSize × zoom so
   * the scroll bars get their range; the `zoomLayer` carries transform: scale(zoom) so the visuals
   * scale without a re-render. The viewport host writes both from the same scalar.
   */
  const scoreSizer = div('score-sizer')
  const scoreZoomLayer = div('score-zoom-layer')
  const scoreContent = div('p-4')

  /*
   * Playback cursor — a green vertical bar at the start of the playing measure. Sibling of
   * scoreContent INSIDE the zoomLayer (NOT a child of scoreContent, which VexFlow wipes every
   * render). Living in the scaled layer, it scales and scrolls with the music for free, so its
   * translate stays pure layout coords.
   */
  const playCursor = div('play-cursor')
  playCursor.style.display = 'none'

  /*
   * The frozen left gutter (docs/plans/linear-view-plan.md §P3) — the clef and meter in force at the
   * current scroll-x, so they stay readable at bar 400. A SEPARATE, DOM-pinned SVG: drawing it into
   * the score SVG at scrollX would re-render the whole score on every scroll event. It also sits
   * outside the zoom layer, so GutterController applies the zoom scalar (and the content padding) by
   * hand. Linear view only — it is built here, in its correct DOM position (before the window layer
   * mounts), and hidden rather than created on demand, which keeps the stacking order fixed.
   */
  const scoreGutter = div('score-gutter bg-slate-200')
  scoreGutter.style.display = 'none'

  // The Score-JSON dump fills this itself (src/dev/scoreJsonPanel.ts).
  const jsonHost = div('bg-gray-800 p-4 rounded-lg text-left')

  scoreZoomLayer.append(scoreContent, playCursor)
  scoreSizer.appendChild(scoreZoomLayer)
  scoreCanvas.appendChild(scoreSizer)
  scoreViewport.append(scoreCanvas, scoreGutter)
  // The two dev hosts are not merely left empty in a built site, they are never ADDED: `jsonHost`
  // carries its own padding and background, so an empty one would draw a grey slab under the score.
  if (IS_DEV) card.append(toolbarHost, liveMarkHost)
  card.appendChild(menuBarHost)
  card.appendChild(scoreViewport)
  upper.appendChild(card)
  page.appendChild(upper)
  if (IS_DEV) page.appendChild(jsonHost)
  host.appendChild(page)

  // ---------------------------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------------------------
  // One plain object behind an emitting Proxy: writes notify, and that IS the reactivity. Nothing
  // wraps it any more — the `reactive(bareState)` line that used to sit here, and the one-write-path
  // rule it forced (a write through the bare object was invisible to Vue), are both gone.
  const { state, subscribe: onStateChange } = createObservableEditorState()

  let engine: MusicEngine | null = null
  const getEngine = () => engine

  // ---------------------------------------------------------------------------------------------
  // Controllers, in dependency order
  // ---------------------------------------------------------------------------------------------
  const highlight = new HighlightController(getEngine, () => scoreCanvas, state)

  /**
   * Set when linear view is entered, consumed by the first render that follows — see the render
   * hook below. ⚠️ It cannot be done at the moment the mode is switched: what the gutter may hang
   * over is read off the LAST render, and that is still the paged one, whose left margin is a
   * different number entirely. Acting on it lands the view at the wrong limit, with the opening
   * meter hidden behind the gutter.
   */
  let pendingLinearStart = false

  // A render can move the music under a fixed scroll-x, so the gutter refreshes after each one.
  const renderer = new RenderController(getEngine, state, highlight, () => {
    gutter.refresh()
    if (pendingLinearStart) {
      pendingLinearStart = false
      // The gutter has just re-declared its limit from THIS render's geometry, so asking for 0 puts
      // the view exactly on it: bar 1, with its clef and meter clear of the gutter.
      viewport.scrollTo(0, viewport.model.getScroll().y)
    }
  })

  // ⭐ The music faces' REAL glyph outlines, read from the font files at runtime (`engine/fonts/glyphOutline`):
  //   what a glissando measures an accidental's ink against. Async — the render that arrives before a face
  //   uses the box, and this asks for the one that uses the ink.
  enableGlyphOutlines(() => renderer.renderScore())

  // ViewportModel ⇄ DOM scroll wiring — the only DOM-aware viewport piece.
  /** Bound once the text editor exists, below. ⚠️ A late binding, ⛔ not a direct `textEdit` call: the viewport
   *  reports its first change BEFORE that `const` is initialised, and reading it there throws (boot died). */
  let repositionTextEdit: () => void = () => {}
  const viewport = createViewportHost(
    () => scoreCanvas, () => scoreContent, () => scoreSizer, () => scoreZoomLayer,
    () => onViewChange(),
    // Linear view opens at the START of the music, not centred on the desk: the strip runs off to
    // the right for as long as the score lasts, so its middle is bar 40-something and its beginning
    // is where you read from. The pinned gutter's limit then places it exactly.
    () => (state.viewMode === 'linear' ? 'start' : 'center'),
  )
  /**
   * Scroll / zoom / resize settled. Two things hang off it.
   *
   * The gutter, because it is the one thing on screen that a scroll changes without the score
   * re-rendering — and, since P6, the **virtualization window**: the engine is told where the user
   * is looking, and re-engraves only if the viewport has escaped the strip of music it already drew
   * (`setVisibleRect` answers that; it is false for almost every scroll event, so this stays the
   * free CSS scroll it was). The render goes through `renderer.renderScore()` rather than the engine
   * directly, so a note scrolling back into view is repainted *with its highlight*.
   */
  function onViewChange(): void {
    if (engine) {
      // ⭐ Zoom changes what a pixel is, and the barlines are drawn ON pixels. A zoom is a CSS
      // transform over a finished SVG — nothing re-renders — so this is the one thing that has to
      // be told: two attributes per barline, no engraving (`engine/rendering/staff/barlineInk.ts`).
      //
      // Called unconditionally, on scroll as much as on zoom. ⛔ Do NOT re-add a "did the zoom
      // change?" guard here: the model's zoom and the scale the score is DRAWN at are not the same
      // thing at startup — the SVG exists before the layer's transform is written — and a guard on
      // the model's number is exactly what made the first render stay wrong until the user zoomed.
      // The pass gates itself on the MEASURED scale, and costs one matrix read when nothing moved.
      engine.hintBarlines()
      const v = viewport.model.getVisibleRect()
      // The viewport rect is measured from the zoom layer's origin, which sits CONTENT_PADDING
      // inside the SVG's; measure boxes are in the SVG's own space. Shift to match.
      const needsRender = engine.setVisibleRect({
        x: v.x - CONTENT_PADDING,
        y: v.y - CONTENT_PADDING,
        width: v.width,
        height: v.height,
      })
      if (needsRender) renderer.renderScore()
    }
    gutter.refresh()
    // ⭐ An open text box sits outside the zoomed layer: it has to be told, or it stays put on screen while
    //   the score moves away under it (his report, 2026-12-29 — expression, tempo and technique alike).
    repositionTextEdit()
  }

  // Linear view's frozen left gutter. The element always exists; it is only *shown* in linear view,
  // and the getter reports null otherwise — so the controller sees exactly what the old `v-if` gave
  // it, without the element's position in the DOM ever changing.
  const gutter = new GutterController(
    getEngine,
    () => (state.viewMode === 'linear' ? scoreGutter : null),
    () => scoreContent,
    viewport.model,
    // ⭐ A pinned gutter is also a LIMIT ON PANNING — it names the bar underneath it, so it may
    // never be panned off the paper and left describing a bar from the middle of the pasteboard.
    // The controller works out how far it may hang over (from where the score's opening meter is
    // engraved); the viewport turns that into a scroll range.
    gutter => viewport.setPinnedGutter(gutter),
    () => scoreCanvas,
  )

  // ⭐ The page floats on a PASTEBOARD and the editor opens looking at the middle of it — the score
  // is an object on a desk, not content flush to a box's top-left corner. Stated here, by the app,
  // for the same reason the opening surface is (`MusicEngineConfig.surface` above): the engine
  // defaults the margin to 0 and has no opinion about how much desk a person wants.
  //
  // ⚠️ AFTER the gutter, not with the rest of the viewport wiring: sizing the desk re-sizes the
  // surface, which notifies, and `onViewChange` repaints the gutter — reaching a `const` that does
  // not exist yet. (Caught by App.smoke.test and by the app refusing to boot.)
  viewport.setPasteboard(PASTEBOARD_MARGIN)

  const selection = new SelectionController(
    getEngine,
    state,
    rect => viewport.ensureVisible(rect),
    () => renderer.renderScore(),
  )

  const clipboard = new ClipboardController(getEngine, state, selection, renderer)

  // PaletteController needs mouse.getLastMousePosition; mouse is constructed below, and the closure
  // resolves it lazily at call time — long after the temporal dead zone has closed.
  const palette = new PaletteController(
    getEngine,
    state,
    () => renderer.renderScore(),
    // Draw the preview for whatever is armed — renderToolGhost, the SAME function the mouse calls on
    // every move. Not `renderPreview`, which only ever draws a ghost NOTE and so cannot preview a
    // marking tool.
    (c) => renderer.renderToolGhost(c),
    () => mouse?.getLastMousePosition() ?? null,
    (id) => selection.selectNote(id),
    () => selection.deselectAll(),
  )

  const keyboard = new KeyboardController(
    getEngine,
    state,
    () => pendingArticulations(state),
    () => renderer.renderScore(),
    (id) => selection.moveCaretTo(id),
    () => selection.getContextPosition(),
    () => selection.scrollSelectedNoteIntoView(),
  )

  // The in-canvas text editor: the framework-agnostic controller paired with the real-DOM overlay.
  // The menu opener is INJECTED rather than imported by the overlay itself, so DomTextEdit depends
  // on nothing but the DOM (and interactions/ -> menus/ never becomes a cycle). `isOpen` rides along
  // because the overlay must stand down from Enter/Escape/arrows while a menu is up — its keydown
  // listener runs before the menu's, so it would otherwise eat them.
  // The score's <svg> rides along so the box can FOLLOW its mark when the view zooms or scrolls (`onViewChange`).
  const textEdit = new TextEditController(state, new DomTextEdit(
    openMenuAtViewport, () => menus.isOpen, () => scoreCanvas.querySelector('svg'), () => scoreCanvas,
  ))
  repositionTextEdit = () => textEdit.reposition()

  const mouse: MouseController = new MouseController(
    getEngine,
    () => scoreCanvas,
    state,
    selection,
    renderer,
    () => pendingArticulations(state),
    () => textEdit,
    clipboard,
    () => palette.armDynamicEntry(),
    () => palette.armTempoEntry(),
    (dx, dy) => viewport.scrollBy(dx, dy),
    () => viewport.model.getZoom(),
  )

  // Hand the Insert menu its command callbacks. The menu lives in plain TS (src/menus); this is the
  // one glue line that lends it a controller — Insert ▸ Text ▸ Expression runs the same action as
  // Ctrl+E.
  menuActions.insertExpression = () => mouse.insertExpression()
  menuActions.insertTempo = () => mouse.insertTempo()
  // ⭐ Insert ▸ Barline ▸ … — the palette's own command, so a row APPLIES to a selected line and ARMS
  // the stamp when nothing is selected. ⛔ Not a second implementation of "place a barline": that
  // gesture is `interactions/stamps/barlineStamp` and it changed twice on the day it was written (the Edit
  // menu's rule — "a row is not a second implementation of its key").
  // ⚠️ Since 2026-08-26 this is the family's ONLY door: the dev shell's five buttons were deleted
  // when it arrived, on the rule the Lines row went out under.
  menuActions.pressBarline = (sign) => palette.pressBarline(sign)
  // ⭐⭐ …and the way back to a mark whose ink has been nudged off screen: right-click ▸ Select lists
  // what hangs off the ONE selected note (`interactions/clipboard/attachedMarks`, whose header explains why no
  // affordance drawn ON the ink can serve). The row assigns the very selection a click on that ink
  // would have made, so every existing repair — the squares, the arrows, Ctrl+Backspace, the
  // Properties reset — then works unchanged.
  menuActions.attachedMarks = () => {
    const engine = getEngine()
    // …or, on a syllable, its whole line of words (`text/lyricRowSelect`).
    const rows = lyricRowMenu({ state, getEngine, render: () => renderer.renderScore() })
    if (rows.length) return rows
    if (!engine || state.selectedItems.size !== 1) return []
    const item = [...state.selectedItems.values()][0]
    if (item.kind !== 'note') return []
    return attachedMarksOf(engine, item.id).map(mark => ({
      label: mark.label,
      select: () => {
        // ⚠️ Selecting IS clearing: the note selection goes, exactly as it does when a mark's own
        // hit-test picks it (`elements/chain`'s shared tail), so the arrows serve the mark and not
        // the note that led us to it.
        state.selectedItems = new Map()
        state.selectedElement = mark.element
        renderer.renderScore()
      },
    }))
  }

  const shortcuts = wireShortcuts(
    state, getEngine,
    selection, palette, keyboard, renderer, clipboard,
    viewport,
    () => mouse.getLastMousePosition(),
    () => mouse.insertExpression(),
    () => mouse.insertTempo(),
    () => mouse.editSelectedDynamic(),
    // `p` — the same toggle the ▶ button runs; the shortcut is a second way to press it, never a
    // second implementation of it.
    () => { void togglePlayback() },
  )
  // Cross-staff's two actions live in their own module and register themselves here.
  shortcuts.register(crossStaffActions(getEngine, state, () => renderer.renderScore()))
  // Alt+T — technique text, likewise in its own module (docs/plans/technique-text-plan.md T2); the Insert
  // menu's row runs the same registered action. ⭐ ENTER edits the selected TEXT mark — a technique first, else
  // a dynamic (`editSelectedText` in ShortcutConfig): each answer DECLINES (false) when its kind is not selected.
  const techniqueDeps = { state, editors: mouse.markEditors }
  const lyricDeps = { ...techniqueDeps, ensureVisible: (rect: Rect) => viewport.ensureVisible(rect) }
  shortcuts.register({
    ...techniqueActions(techniqueDeps),
    // Alt+L — the sung words (docs/plans/lyrics-plan.md).
    ...lyricActions(lyricDeps, () => shortcuts.run('pressSpace')),
    editSelectedText: () => editSelectedTechnique(techniqueDeps) || editSelectedLyric(lyricDeps) || mouse.editSelectedDynamic()
      // …and with a barline or a bar selected, Enter ends the line there (docs/plans/line-break-plan.md).
      || toggleLineBreakAtSelection({ state, getEngine, render: () => renderer.renderScore() }),
  })
  menuActions.insertTechnique = () => shortcuts.run('insertTechniqueOnSelection')
  menuActions.insertLyrics = line => insertLyricOnSelection(lyricDeps, line)

  // The Edit menu's commands. ⭐ Each is the REGISTERED ACTION the accelerator runs, invoked by name
  // — not a second call into the controllers. `deleteSelected` alone is a switch over every
  // selectable element kind, and the day a menu row grows its own copy of that is the day the two
  // start disagreeing. The menu shows the key and runs the key's handler; that is all it does.
  menuActions.undo = () => shortcuts.run('undo')
  menuActions.redo = () => shortcuts.run('redo')
  menuActions.copy = () => shortcuts.run('copySelection')
  menuActions.paste = () => shortcuts.run('pasteClipboard')
  menuActions.deleteSelection = () => shortcuts.run('deleteSelected')
  menuActions.alignInRow = { run: () => shortcuts.run('alignInRow'), enabled: () => canAlignMarkRow(state, getEngine()) }

  // The View menu's toggles — the dev shell's `View:` palette, driving the SAME PaletteController
  // calls those buttons drive, so the two surfaces cannot disagree and the shell can go whenever it
  // goes. `isOn` reads the state as the row is painted; the tick is never a remembered copy.
  menuActions.linearView = {
    isOn: () => state.viewMode === 'linear',
    toggle: () => palette.toggleViewMode(),
  }
  menuActions.justifyLastSystem = {
    isOn: () => state.justifyLastLine,
    toggle: () => palette.setJustifyLastLine(!state.justifyLastLine),
  }
  const invisibles = createInvisibles({
    getEngine, state, deselectAll: () => selection.deselectAll(), render: () => renderer.renderScore(),
  })
  menuActions.showLayoutMarks = invisibles.row('layoutMarks')
  menuActions.showHiddenObjects = invisibles.row('hiddenObjects')
  shortcuts.register({ toggleHiddenObjects: invisibles.row('hiddenObjects').toggle })
  menuActions.showAttachmentLines = invisibles.row('attachmentLines')
  menuActions.hideAllInvisibles = invisibles.hideAll
  menuActions.showStaffRulers = invisibles.row('staffRulers')
  menuActions.showSelectionRulers = invisibles.row('selectionRulers')
  menuActions.showObjectRulers = invisibles.row('objectRulers')
  shortcuts.register({ toggleStaffRulers: invisibles.row('staffRulers').toggle })
  menuActions.useLayout = {
    isOn: () => state.useLayout,
    toggle: () => palette.setUseLayout(!state.useLayout),
  }

  // File — the same three doors the dev shell has, through the one implementation
  // (`interactions/io/scoreFileIo.ts`). ⚠️ Import REPLACES the open score with no confirmation; see the
  // warning on `fileMenu.ts`.
  const withEngine = (fn: (e: MusicEngine) => void) => () => { const e = getEngine(); if (e) fn(e) }
  menuActions.exportPdf = { run: withEngine(e => { void exportScorePdfFile(e) }) }
  menuActions.exportJson = { run: withEngine(e => exportScoreJson(e)) }
  const loadHooks = {
    beforeLoad: () => selection.deselectAll(),
    afterLoad: () => renderer.renderScore(),
    // ⭐ A file may say how it was being LOOKED at, and it is applied through the SAME path the View
    //   menu takes — `palette.setJustifyLastLine` does engine, then state, then render, so the
    //   toolbar's checkmark cannot drift from what was drawn. ⛔ Never `engine.set…` from here.
    applyView: (view: { justifyLastLine?: boolean }) => {
      if (view.justifyLastLine !== undefined) palette.setJustifyLastLine(view.justifyLastLine)
    },
  }
  menuActions.importJson = { run: withEngine(e => importScoreJson(e, loadHooks)) }
  // An example is a load like any other — same hooks, same swap, only the text comes from
  // `public/examples/` instead of a picker.
  menuActions.openExample = {
    run: (example) => { const e = getEngine(); if (e) void openExampleScore(e, example.file, loadHooks) },
  }

  // The Score menu — the dev shell's `Staff:` and `Measure:` palettes, driving the same palette
  // methods. ⭐ `enabled` is the same question the toolbar's buttons ask, and it is two different
  // questions: the staff commands want a PLAIN-clicked bar (the single box), the measure commands a
  // Ctrl+Shift+click span (the double box). That is why the rows grey out separately.
  const singleBox = () => selectedOf(state, 'measureRange')?.boxStyle === 'single'
  const doubleBox = () => selectedOf(state, 'measureRange')?.boxStyle === 'double'
  menuActions.addStaffAbove = { run: () => palette.addStaffAbove(), enabled: singleBox }
  menuActions.addStaffBelow = { run: () => palette.addStaffBelow(), enabled: singleBox }
  menuActions.smallStaff = {
    // An ENGINE read, not a state one: the size lives on the staff, so this is the same pair of
    // functions the toolbar's `Small` button uses (`interactions/controllers/staffSizeToggle.ts` owns the rule — it
    // left `dev/` when this menu shipped, since nothing in a built site may import the shell).
    isOn: () => isSelectedStaffSmall(state, getEngine()),
    toggle: () => { if (toggleSelectedStaffSize(state, getEngine())) renderer.renderScore() },
    enabled: singleBox,
  }
  menuActions.barNumbers = {
    isOn: () => { const e = getEngine(); return !!e && measureNumbersShown(e.getScore()) },
    toggle: withEngine(e => { e.measureNumbers.toggle(); renderer.renderScore() }),
  }
  // 🚧 The SCORE'S OWN TEXT — Add Title / Add Composer, each opening the one-box dialog on what the
  // score currently says (the window is a dumb publisher and may not read it —
  // `bus/scoreTextSelection`). ⛔ Scaffolding: see `engine/rendering/ScoreHeaderPass`.
  // ⭐ No `enabled`: these edit the document, not a selection, so they are always available.
  const openScoreText = (field: ScoreTextField) => () => {
    const score = getEngine()?.getScore()
    openScoreTextWindow(windows, field, score ? scoreText(score, field) : undefined)
  }
  // ⭐ THE GROUPING SIGNS — the same `PaletteController` method the dev shell's `Group:` row runs,
  //   so the menu and the toolbar cannot drift. ⭐ No `enabled`: APPLIES-else-ARMS means an empty
  //   selection is a legal input (it arms the stamp), not a missing one.
  menuActions.insertBrace = { run: () => palette.pressGroupSymbol('brace') }
  menuActions.insertBracket = { run: () => palette.pressGroupSymbol('bracket') }
  menuActions.addTitle = { run: openScoreText('title') }
  menuActions.addComposer = { run: openScoreText('composer') }
  menuActions.addMeasureBefore = { run: () => palette.addMeasureBefore(), enabled: doubleBox }
  // The one with a key: Ctrl+Shift+B, so it goes through the registered action like every Edit row.
  menuActions.addMeasureAfter = { run: () => shortcuts.run('addMeasureAfter'), enabled: doubleBox }

  // Play ▸ Play/Stop — the transport the `p` key and the toolbar's ▶ already share. The row's LABEL
  // is the state (Play ⇄ Stop), so it reads the same field the toolbar's button lights from.
  menuActions.playback = {
    isOn: () => state.playbackState === 'playing',
    toggle: () => shortcuts.run('togglePlayback'),
  }

  // ---------------------------------------------------------------------------------------------
  // State-driven view updates — the whole of it
  // ---------------------------------------------------------------------------------------------
  let lastCursorClass = ''
  let lastGutterShown: boolean | null = null

  function syncFromState(): void {
    // The score box's cursor: hidden while panning, the blue placement pointer under an armed paste
    // or a tool that arms with no ghost (expression / tempo / slur stamp).
    const cursor = scoreCursorClass(state)
    if (cursor !== lastCursorClass) {
      lastCursorClass = cursor
      scoreCanvas.className = `${SCORE_CANVAS_CLASS} ${cursor}`
    }
    // The gutter exists only in linear view. Painting it and dropping it are both the controller's
    // job; this just decides whether it is on screen.
    const showGutter = state.viewMode === 'linear'
    if (showGutter !== lastGutterShown) {
      lastGutterShown = showGutter
      scoreGutter.style.display = showGutter ? '' : 'none'
      if (showGutter) {
        // Refresh FIRST: painting the gutter is also what declares it to the viewport, and the
        // scroll below is clamped by the limit that declaration sets up.
        gutter.refresh()
        // ⭐ Entering linear view puts you at the BEGINNING of the music. The strip runs off to the
        // right for as long as the score lasts, so wherever the page-view scroll happened to be is
        // an arbitrary place to land — and the one position that is never arbitrary is the one the
        // gutter's own limit defines: bar 1, with its clef and meter in the clear. Asking for 0 and
        // letting the clamp place it keeps that in ONE place (ViewportModel.pinnedBandX) — but only
        // once the score has been RE-ENGRAVED as a strip, hence the flag.
        pendingLinearStart = true
      } else gutter.detach()
    }
    // While a hand/grab pan is active, hide the OS pointer everywhere — not just over the score —
    // so it stays hidden when the drag crosses the viewport edge. (The score element also carries
    // `cursor-none` for the common in-bounds case; this covers off-bounds.)
    document.body.style.cursor = state.isPanning ? 'none' : ''
  }

  const stopStateSync = onStateChange(syncFromState)

  // The Keypad's wired controls (duration, accidental, articulation, dot, tie) and the Properties
  // window's selection feed. Both were cut over to the state's own change-notification while Vue was
  // still here, which is why neither needed touching to lose it.
  const stopKeypadSync = wireKeypadSync(state, palette, onStateChange, getEngine)
  // ⭐ …and the Keypad's GRACE keys, wired the dev toolbar's way (`interactions/controllers/keypadGraceWiring`).
  const stopKeypadGrace = wireKeypadGrace(state, () => palette.dotKeyHost(), getEngine, onStateChange)
  // ⭐ …and the Accidentals page's `Enter`, the accidental's parentheses (`interactions/controllers/keypadAccidentalWiring`, K3).
  const stopKeypadAccidentals = wireKeypadAccidentals(state, () => palette.dotKeyHost(), getEngine, onStateChange)
  const stopSelectionInspection = wireSelectionInspection(state, getEngine, onStateChange)
  // The playback sound: `bus.sound` ⇄ the engine. Two surfaces choose it (the dev picker, Play ▸
  // Score Sound) and neither talks to the engine — this is the one place that does.
  // ⚠️ `onStateChange` is not decoration: this is wired BEFORE the engine exists, so the model
  // subscription it needs (an import or an undo changes the sound with nobody pressing) can only be
  // made on a later turn — see the note in the module.
  const stopSoundSync = wireSoundSync(getEngine, onStateChange)
  // ⭐ …and the PLAY REPEATS seam beside it — `bus.playRepeats` ⇄ the engine, so the dev toolbar's
  // checkbox and Play ▸ Play Repeats stay in step without either holding the value. ⚠️ No
  // `onStateChange`: unlike the sound this is not score data, so nothing but a press can move it.
  const stopPlayRepeatsSync = wirePlayRepeatsSync(getEngine)

  // The Properties note-offset input publishes to `noteOffsetSelection`; this controller owns the
  // engine apply (client #12, docs/plans/note-offset-plan.md §B) so the window stays a dumb publisher.
  const noteOffset = new NoteOffsetController(getEngine, () => renderer.renderScore())
  // …and the INLINE CLEF's horizontal offset, addressed positionally (his ask, 2026-08-28).
  const clefOffset = new ClefOffsetController(getEngine, () => renderer.renderScore())
  // …and the same wire for a dynamic/expression's offset (his ask, 2026-08-17). Two axes, one seam.
  const dynamicOffset = new DynamicOffsetController(getEngine, () => renderer.renderScore())
  // …and the tempo mark's, the same two axes through the same kind of seam (his ask, 2026-08-19).
  const tempoOffset = new TempoOffsetController(getEngine, () => renderer.renderScore())
  // …and the octave bracket's three offset numbers (two ends + the one shared height).
  const ottavaGeometry = new SpanMarkGeometryController('ottava', getEngine, () => renderer.renderScore())
  // ⭐ The PEDAL's boxes too; the remaining kinds join the same controller a row at a time.
  const pedalGeometry = new SpanMarkGeometryController('pedal', getEngine, () => renderer.renderScore())
  const trillGeometry = new SpanMarkGeometryController('trill', getEngine, () => renderer.renderScore())
  // The Properties "align to stem" checkbox publishes to `articulationStemAlignSelection`; this
  // controller owns the engine apply, same boundary as the note-offset input above.
  const articulationStemAlign = new ArticulationStemAlignController(getEngine, () => renderer.renderScore())
  // …and the Properties fractional-beam control, on the same boundary (docs/research/beam-hook-research.md §8).
  const fractionalBeamSide = new FractionalBeamSideController(getEngine, () => renderer.renderScore())
  const bracketedSide = new BracketedSideController(getEngine, () => renderer.renderScore())
  // ⭐ …and a bracketed chord's one-pair switch (parenthesised-note-plan P5), on the same boundary.
  const enclosureSpan = new EnclosureSpanController(getEngine, () => renderer.renderScore())
  const cueSize = new CueSizeController(getEngine, () => renderer.renderScore())
  // The Properties fan inputs publish to `fanEditSelection`; this controller owns the engine apply
  // (docs/plans/fanned-beams-plan.md §3, P4), the same boundary as the two above.
  const fanEdit = new FanEditController(getEngine, () => renderer.renderScore())
  // …and the Properties trill control, on the same boundary (docs/plans/trill-plan.md §1 rule 6).
  const trillEdit = new TrillEditController(getEngine, () => renderer.renderScore())
  const hairpinEdit = new HairpinEditController(getEngine, () => renderer.renderScore())
  // …and the Properties BARLINE chooser, on the same boundary. ⭐ The one of these that names a LINE
  // rather than an element id — which is what makes the back-to-back `:||:` reachable at all
  // (docs/plans/barline-types-plan.md §8 P6).
  const barlineEdit = new BarlineEditController(getEngine, () => renderer.renderScore())
  const tupletEdit = new TupletEditController(getEngine, () => renderer.renderScore())
  const glissandoEdit = new GlissandoEditController(getEngine, () => renderer.renderScore())
  const tupletOffset = new TupletOffsetController(getEngine, () => renderer.renderScore())
  // ⭐ The Properties BEAM boxes — the whole beam and each end (his ask, 2026-09-28).
  const beamOffset = new BeamOffsetController(getEngine, () => renderer.renderScore())
  // ⭐ The Symbols window's Add symbol button (docs/plans/symbol-plan.md P2).
  const glyphMarkAdd = new GlyphMarkController(getEngine, () => renderer.renderScore())
  // ⭐ …and a technique's Properties offset (docs/plans/technique-text-plan.md T4c-3).
  const lyricOffset = new LyricOffsetController(getEngine, () => renderer.renderScore())
  const techniqueOffset = new TechniqueOffsetController(getEngine, () => renderer.renderScore())
  // ⭐ The cautionary key signature's trailing gap, from the Properties panel (his ask, 2026-08-28).
  const cautionaryKeyGap = new CautionaryKeyGapController(getEngine, () => renderer.renderScore())
  // …and the 🚧 Add Title / Add Composer dialog, on the same boundary. ⛔ Scaffolding.
  const scoreTextEdit = new ScoreTextController(getEngine, () => renderer.renderScore())
  // …and the Properties SLUR HANDLE inputs — each end's offset and each arc control point. It takes
  // `state` as well as the engine, the one of these that does: which system a split slur's arc row
  // writes to is the ARMED dot's business, and that lives in the selection.
  const slurGeometry = new SlurGeometryController(state, getEngine, () => renderer.renderScore())
  // …and the Properties HAIRPIN END inputs — the wedge's reshape (the override), never its extent.
  const hairpinGeometry = new HairpinGeometryController(getEngine, () => renderer.renderScore())

  // ---------------------------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------------------------
  /** Ctrl+wheel zoom toward the cursor. A window-level listener registered `{ passive: false }` so
   *  preventDefault() actually kills the browser's page-zoom — done whenever Ctrl is held, whether
   *  or not the pointer is over the score ("zoom is always score zoom", docs/plans/zoom-plan.md §7). */
  function handleZoomWheel(e: WheelEvent): void {
    // ⭐ A modifier + wheel may mean something on the score — today the hairpin's MOUTH
    // (`interactions/controllers/wheelGestures`, which owns the table and declines when nothing is armed). It is
    // asked FIRST because `Ctrl` is zoom's alone; a row that took the wheel kills the scroll.
    const gesture = runWheelGesture(state, engine, e)
    if (gesture.consumed) {
      // ⭐ CONSUMED even when nothing changed (the mouth at its bound): while that square is armed
      // the wheel is the mark's, and letting it fall through would scroll the page sideways under
      // the user's hand — his report, 2026-08-20.
      e.preventDefault()
      if (gesture.changed) renderer.renderScore()
      return
    }
    if (!e.ctrlKey) return
    e.preventDefault()
    const rect = scoreCanvas.getBoundingClientRect()
    // Focal = cursor relative to the viewport, clamped inside it so an out-of-bounds pointer still
    // zooms toward the nearest edge rather than off-screen. ⭐ While a text box is open it is the BOX instead,
    // so the words being typed stay where they are and the score grows round them (his ask, 2026-12-29).
    const at = textEdit.zoomFocus() ?? { x: e.clientX, y: e.clientY }
    const focal = {
      x: Math.min(Math.max(at.x - rect.left, 0), scoreCanvas.clientWidth),
      y: Math.min(Math.max(at.y - rect.top, 0), scoreCanvas.clientHeight),
    }
    viewport.zoomAt(Math.exp(-e.deltaY * ZOOM_WHEEL_K), focal)
  }

  // Order matches what the Vue hooks produced: the viewport and the mouse attach before the engine
  // exists. Both cope — the viewport's MutationObserver binds to the SVG the moment VexFlow inserts
  // it, and the mouse reads the engine through a getter.
  viewport.attach()
  // MouseController.setup() attaches only the DOCUMENT-level listeners (click-outside). The five
  // element-level handlers are the host's to bind — they were `@click`/`@mousemove`/… on the score
  // div in the template, and they are these lines now. Without them nothing on the score responds:
  // no ghost under the pointer, no click-to-place, no selection, no drag.
  const onCanvasClick = (e: MouseEvent) => mouse.handleClick(e)
  const onCanvasMouseDown = (e: MouseEvent) => mouse.handleMouseDown(e)
  const onCanvasMouseMove = (e: MouseEvent) => mouse.handleMouseMove(e)
  const onCanvasMouseUp = (e: MouseEvent) => mouse.handleMouseUp(e)
  const onCanvasMouseLeave = () => mouse.handleMouseLeave()
  scoreCanvas.addEventListener('click', onCanvasClick)
  scoreCanvas.addEventListener('mousedown', onCanvasMouseDown)
  scoreCanvas.addEventListener('mousemove', onCanvasMouseMove)
  scoreCanvas.addEventListener('mouseup', onCanvasMouseUp)
  scoreCanvas.addEventListener('mouseleave', onCanvasMouseLeave)
  mouse.setup()
  window.addEventListener('wheel', handleZoomWheel, { passive: false })

  /** 🔧 The notes the editor has selected, the ANCHOR first — for the spine panel's highlight and its window. */
  /** The editor's selected clef (a bar's OPENING one — the only clef the spine draws) or meter, as the spine names it. */
  const spineSelectedSign = (): SpineSign | null => {
    const element = state.selectedElement
    if (element?.kind === 'clef' && element.beat === 0) return { kind: 'clef', measure: element.measure, staff: element.staff }
    if (element?.kind === 'timeSignature') return { kind: 'timeSignature', measure: element.measure }
    return null
  }
  const spineSelectedNotes = (): string[] => [...new Set([
    ...(state.selectedNoteId ? [state.selectedNoteId] : []),
    ...selectedNoteIds(state.selectedItems.values()),
  ])]

  /** 🔧 The read-only Spine Properties window (`dev/spinePropertiesWindow`) — built with the spine panel below. */
  let spineProperties: SpineProperties | null = null

  // Empty in a built site — `destroy()` iterates it either way, so there is nothing to special-case.
  const devShell = IS_DEV
    ? [
        mountDevToolbar(toolbarHost, {
          state, palette, getEngine, onStateChange, togglePlayback,
          renderScore: () => renderer.renderScore(),
          // The window is built with the spine panel, further down — reached through the variable.
          toggleSpineProperties: () => spineProperties?.toggle(),
        }),
        mountLiveBoundaryMark(liveMarkHost),
        mountScoreJsonPanel(jsonHost, {
          getEngine,
          onBeforeLoad: () => selection.deselectAll(),
          onAfterLoad: () => renderer.renderScore(),
        }),
      ]
    : []

  // Mounted INSIDE the viewport wrapper but OUTSIDE the scroll box (a sibling of it), so a window
  // lives in the score area — clipped to it, and clamped to it when dragged — while sitting outside
  // the transform: scale(zoom) layer: it neither scrolls away with the music nor zooms with it.
  windows.mount(scoreViewport)

  // The menu bar. ⚠️ DEMO CHROME, not the app's UI — the titles and their grouping are provisional
  // guesses (docs/how-it-works/menus-design.md §"The menu bar is PROVISIONAL"); every ROW, though, runs a command
  // that already existed, so dropping the bar is deleting these three lines and `buildMenuBarTitles`.
  // Mounted after the layers, because a title's dropdown opens in the menu layer.
  const menuBar = mountMenuBar(menuBarHost, menus, buildMenuBarTitles(), {
    brand: 'Opus Editor',
  })

  // ⭐ The editor opens **on a page**: you are writing music for paper, and `Use layout` off is the
  // deliberate step away from it rather than the way back. Stated here rather than defaulted in the
  // engine — see `MusicEngineConfig.surface`. No `width`: the surface answers that, and the first
  // render resizes the SVG to whatever it cast off onto.
  engine = new MusicEngine({ container: scoreContent, height: 400, surface: A4_NORMAL })
  invisibles.restore()

  // Playback-follow: keep the playing measure inside the viewport. We react only when the measure
  // number changes (not every position tick), and viewport.ensureVisible self-gates — it scrolls
  // only when the measure nears the window edge — so this pages along by ~a line without continuous
  // jitter. Reset on (re)start so playback re-follows from the top.
  let lastFollowedMeasure = -1
  engine.setPlaybackCallbacks({
    onStateChange: s => {
      state.playbackState = s
      if (s === 'playing') lastFollowedMeasure = -1
      // Hide the cursor whenever we're not actively playing (stop/pause).
      else hidePlayCursor()
    },
    onPositionChange: pos => {
      if (pos.measure === lastFollowedMeasure) return
      lastFollowedMeasure = pos.measure
      const rect = engine?.getMeasureRect(pos.measure)
      if (rect) {
        viewport.ensureVisible(rect)
        // Pin the green bar to the measure's left edge (start). Per-measure granularity for now;
        // beat-level gliding would interpolate within rect using pos.beat.
        playCursor.style.transform =
          `translate(${rect.x + CONTENT_PADDING}px, ${rect.y + CONTENT_PADDING}px)`
        playCursor.style.height = `${rect.height}px`
        playCursor.style.display = ''
      }
    },
    onPlaybackComplete: () => { state.playbackState = 'stopped'; hidePlayCursor() },
  })

  function hidePlayCursor(): void {
    playCursor.style.display = 'none'
  }

  shortcuts.enable()
  initializeEmptyScore()
  // Open zoomed OUT (DEFAULT_ZOOM), before the first render rather than after: the model's own
  // identity is 100%, and where the EDITOR opens is this file's call, not the model's.
  viewport.model.setZoom(DEFAULT_ZOOM)
  syncFromState()
  renderer.renderScore()
  // Now that the engine exists, hand it the window (P6). The first render above drew the whole
  // score, because until this moment nothing had told the engine where the viewport is. Doing it
  // explicitly rather than waiting for the next scroll/resize observer to fire keeps the moment
  // culling switches on deterministic.
  onViewChange()
  // Guarded at the CALL, not inside the function: an early `return` leaves the body reachable as far
  // as the bundler is concerned, so the instruments shipped. Never calling it makes them droppable.
  if (IS_DEV) installPerfInstruments()

  function initializeEmptyScore(): void {
    if (!engine) return
    engine.clearAllNotes()
    // TOP UP to the default length rather than adding a fixed number — the model mints a measure of
    // its own, and "add 63" would quietly mean something else the day that changes.
    while (engine.getScore().measures.length < ScoreModel.DEFAULT_SCORE_MEASURES) {
      engine.addMeasure()
    }
  }

  /**
   * Play / stop — the `p` key and the toolbar's button, one function so they cannot drift.
   *
   * ⭐ **Playback starts at what you have selected** (`interactions/controllers/playbackStart.ts`): the bar the
   * selected element belongs to, the earliest bar of a selected group, the bar AFTER a selected
   * barline, or the top when nothing is selected. Sibelius's behaviour, and the reason `p` is the
   * play key here.
   *
   * ⭐ …and starting **clears the selection**, deliberately. What is selected is what an edit would
   * act on, and during playback the thing you are attending to is the music going past, not the note
   * you left picked — a stray key would otherwise edit it. Also: the play cursor and the selection
   * highlight are two marks competing to say "here", and only one of them is telling the truth once
   * the music is moving.
   */
  async function togglePlayback(): Promise<void> {
    if (!engine) return
    if (state.playbackState === 'playing') {
      engine.stop()
    } else {
      // Read the start BEFORE clearing — the selection is the question and the answer both.
      engine.seekToMeasure(playbackStartMeasure(state, engine))
      selection.deselectAll()
      renderer.renderScore()
      try {
        await engine.play()
      } catch (error) {
        console.error('Playback error:', error)
      }
    }
  }

  /**
   * TEMPORARY — the P0 render-performance instrument (docs/history/render-performance-plan.md §8).
   * Dev builds only; delete when P0 closes. From the DevTools console:
   *
   *   __perf.load(200)      // a synthetic 200-bar score (4 quarters/bar), same density as the bench
   *   __census.enable()     // start recording renders, tagged by what caused them
   *   …edit, click, hover…
   *   __census.dump()       // a table: renders per cause, and the layout:draw split per render
   */
  function installPerfInstruments(): void {
    const w = window as unknown as Record<string, unknown>
    // The engine only knows the `RenderProbe` seam and defaults it to a no-op, so it compiles with
    // `dev/` deleted (docs/history/refactor-plan-2026-07-27.md 3a). App.ts is the one place allowed to know
    // both, so it is the one place that plugs the real instrument in — and only in a dev build.
    setRenderProbe(renderCensus)
    w.__census = renderCensus
    // Hit-box VISUALIZER (dev tool). Draws every registered hit-box as a coloured SVG rectangle
    // right on the score, so you can SEE which click-boxes are inflated or mis-placed — reads the
    // registry, which always holds the CURRENT boxes (no re-render needed). Born from
    // docs/history/tight-bbox-plan.md §7 (it made the fat rest-carrying-a-dynamic box visible) and kept as a
    // general debugging aid. __bbox.show() draws all (labelled `type W×H`); __bbox.show('rest')
    // filters to one type; __bbox.hide() clears.
    const inkBoxOverlay = createInkBoxOverlay(() => engine)
    w.__bbox = {
      show: (only?: string) => {
        if (!engine) return
        const svg = document.querySelector('.score-container svg') as SVGSVGElement | null
        if (!svg) { console.warn('[bbox] no score <svg> found'); return }
        const NS = 'http://www.w3.org/2000/svg'
        svg.querySelector('#bbox-overlay')?.remove()
        const overlay = document.createElementNS(NS, 'g')
        overlay.setAttribute('id', 'bbox-overlay')
        const color: Record<string, string> = {
          rest: '#e11d48', note: '#2563eb', dynamic: '#16a34a', accidental: '#d97706',
          articulation: '#9333ea', dot: '#0891b2', clef: '#7c3aed', timeSignature: '#be185d',
        }
        let n = 0
        for (const el of engine.getElementRegistry().getAll()) {
          if (only && el.type !== only) continue
          const b = el.bbox
          if (!b || b.width <= 0 || b.height <= 0) continue
          const c = color[el.type] ?? '#64748b'
          const rect = document.createElementNS(NS, 'rect')
          rect.setAttribute('x', String(b.x)); rect.setAttribute('y', String(b.y))
          rect.setAttribute('width', String(b.width)); rect.setAttribute('height', String(b.height))
          rect.setAttribute('fill', c); rect.setAttribute('fill-opacity', '0.1')
          rect.setAttribute('stroke', c); rect.setAttribute('stroke-width', el.type === 'rest' ? '1.5' : '0.75')
          overlay.appendChild(rect)
          const label = document.createElementNS(NS, 'text')
          label.setAttribute('x', String(b.x)); label.setAttribute('y', String(b.y - 1))
          label.setAttribute('fill', c); label.setAttribute('font-size', '6')
          label.textContent = `${el.type} ${Math.round(b.width)}×${Math.round(b.height)}`
          overlay.appendChild(label)
          n++
        }
        svg.appendChild(overlay)
        console.log(`[bbox] drew ${n} hit-box(es)${only ? ` type=${only}` : ''}. Rest boxes are red. __bbox.hide() to clear.`)
      },
      // ⭐⭐ P6: the SAME picture, drawn from OUR ruler — `dev/inkBoxOverlay`. His ask, 2026-09-14:
      // *"this should show our bbox and not vexflow bbox"*. It is two commands rather than one
      // while the registry still stores VexFlow's, because the disagreement between them IS the
      // migration's remaining work, and a visualiser that hid it would be worse than useless.
      ink: (only?: string) => inkBoxOverlay.ink(only),
      hide: () => {
        document.querySelector('#bbox-overlay')?.remove()
        inkBoxOverlay.hide()
        console.log('[bbox] overlay cleared')
      },
    }
    w.__perf = {
      load: (bars: number, staves = 1) => {
        if (!engine) return
        selection.selectNote(null)
        engine.loadJSON(buildSyntheticScore(bars, staves))
        renderer.renderScore()
        dbg(`[perf] loaded ${bars} bars × ${staves} staves`)
      },
    }
    // The spacing model's own P0 instrument (docs/plans/spacing-model-plan.md P0) — the census of the
    // DRAWN gaps, in staff spaces, for the score actually on screen. Scoped to the score container
    // so it measures the music and not a window's preview.
    w.__spacing = {
      dump: () => dumpSpacingCensus(document.querySelector('.score-container') ?? document),
      bars: () => spacingBars(document.querySelector('.score-container') ?? document),
    }
    // Where each barline's ink lands ON THE DEVICE PIXEL GRID — the instrument for "some barlines
    // look thicker than others", which no headless check can see (src/dev/barlineCensus.ts).
    // `rehint` re-runs the hinting pass by hand, so its effect can be watched happening.
    w.__barlines = {
      dump: () => dumpBarlineCensus(document.querySelector('.score-container') ?? document),
      rehint: () => { engine?.hintBarlines(true); dumpBarlineCensus(document.querySelector('.score-container') ?? document) },
      // Which barlines can be CLICKED, which can be SEEN, and which will refuse a width drag.
      boxes: () => engine && barlineBoxes(engine, document.querySelector('.score-container') ?? document),
      // The thin double barline's GAP rows, Gould default (docs/plans/double-barline-plan.md).
      ...doubleBarlineConsole(() => renderer.renderScore()),
    }
    // WHICH CALL SITE pays the forced style+layout flush — the question the region census
    // structurally cannot answer, because a wall-clock region reports where the bill LANDED
    // (src/dev/layoutFlushCensus.ts). ⛔ Patches prototypes, so it is off until `enable()`.
    w.__flush = layoutFlushCensus
    // ⭐ The GROUPING SIGNS — author a brace/bracket from the console and see whether it drew, since
    // the real authoring (docs/plans/braces-brackets-plan.md P5) does not exist yet. See the module for
    // the three ways it is scaffolding and not the feature.
    w.__groups = groupSignConsole(
      () => engine, () => document.querySelector('.score-container') ?? document,
      () => state, () => renderer.renderScore(),
    )
    // ⚠️ HIS EXPERIMENT, 2026-08-31 — the slur's SHAPE, live: three engines' height laws and the
    // control indent, so the taste call is settled by his eye on his own music rather than by my
    // arithmetic (src/dev/slurShapeConsole.ts). ⛔ Default = what shipped.
    w.__slur = slurShapeConsole(() => renderer.renderScore())
    // ⚠️ EXPERIMENT, HIS (2026-09-01) — which beam-slope rule is armed. ⛔ Default = what P4b built,
    // and `__beams.rule('vexflow')` is yesterday's picture (src/dev/beamSlopeConsole.ts).
    w.__beams = beamSlopeConsole(() => renderer.renderScore())
    // ⚠️ EXPERIMENT, HIS (2026-09-01) — the SPACING law, six houses live. ⛔ Default = LilyPond's,
    // which is what ships (src/dev/spacingConsole.ts).
    w.__spacing = spacingConsole(() => renderer.renderScore())
    // ⚠️ EXPERIMENT, HIS (2026-09-02) — how far the header→first-note gap closes in front of an
    // ACCIDENTAL. ✅ Default = MuseScore's 1.5 floor, HIS CHOICE after comparing all four rows on his
    // own music (src/dev/headerGapConsole.ts).
    w.__header = headerGapConsole(() => renderer.renderScore())
    // ⚠️ EXPERIMENT, HIS (2026-09-14) — the AUGMENTATION DOT's two gaps, off the back of the survey
    // that found no shared law: Gould's plate draws them unequal, Ross's equal, and the four engines
    // split four ways (src/engine/layout/dotGap.ts). Armed row = what his 2026-08 report put on the
    // page, so building the table moved nothing.
    w.__dots = dotGapConsole(() => renderer.renderScore())
    w.__lyrics = lyricConsole(() => renderer.renderScore())
    // ⚠️ EXPERIMENT, HIS (2026-09-14) — the ACCIDENTAL's gap, and the step that CLOSED the 0.10-vs-
    // 0.30 mismatch between what the model reserved and what the page drew (engine/layout/accidentalGap).
    w.__accidentals = accidentalGapConsole(() => renderer.renderScore())
    // ⚠️ EXPERIMENT, HIS (2026-09-22) — the GRACE note's size, every row the research found
    // (engine/layout/graceRoom). Armed row = D5's 2/3, so building the knob moved nothing.
    w.__grace = graceConsole(() => renderer.renderScore())
    // ⭐ The Keypad's SIGN SLOTS (alteration-signs K1) — reassign what a sign key holds, session-only.
    w.__keypad = keypadSlotConsole()
    // ⚠️ EXPERIMENT, HIS (2026-09-24) — the CUE note's size and its ledger weight (engine/layout/cueSize).
    //   Armed rows = his calls (gouldRoss ¾, gould ledgers).
    w.__cue = cueConsole(() => renderer.renderScore())
    // The long values' house style (docs/plans/other-durations-plan.md P4): the breve's and longa's heads,
    // the longa's stem side, the bar rest's glyph — his defaults armed, every other source a row.
    w.__durations = durationsConsole(() => renderer.renderScore())
    // ⚠️ EXPERIMENT, HIS (2026-09-25) — the GLISSANDO's rows: Gould armed, the engines beside her
    // (engine/engrave/marks/glissandoLine).
    w.__gliss = glissandoConsole({
      render: () => renderer.renderScore(),
      getEngine: () => engine,
      selectedNoteIds: () => selectedNoteIds(state.selectedItems.values()),
    })
    // 🔧 P0 of the BRACKETED grace (docs/plans/bracketed-grace-plan.md) — the model, poked by hand
    // before anything draws it (src/dev/bracketedConsole.ts).
    w.__bracketed = bracketedConsole({ getEngine: () => engine, selectedNoteId: () => state.selectedNoteId, render: () => renderer.renderScore() })
    // ⭐ 2026-09-21 — a BENT STAFF's machinery, in its own draggable panel, drawn LIVE from the open
    // score: a staff is a path, a note a rigid block placed on it (docs/plans/bent-staff-plan.md A; src/dev/spineConsole.ts).
    const spine = spineConsole({
      getScore: () => engine?.getScore() ?? null,
      exportJSON: () => engine?.exportJSON() ?? '',
      load: json => {
        if (!engine) return
        selection.selectNote(null)
        engine.loadJSON(json)
        renderer.renderScore()
      },
      // ⭐ The spine SHARES the editor's selection (docs/plans/bent-staff-plan.md §9.1): a click in the panel
      //    selects as a click on the page does, and the panel wears whatever the editor has selected.
      // …then the page's render, which is what paints its highlight (the page's own click does the same).
      // A barline is picked as the page's own barline press picks it (`MouseController`'s `pick`): the note
      // selection cleared, the ONE selected element set.
      select: pick => {
        selection.selectNote(pick?.kind === 'note' ? pick.id : null)
        if (pick?.kind === 'barline') state.selectedElement = { kind: 'barline', measure: pick.measure }
        // ⭐ A header clef — the bar's OPENING clef, beat 0 — or its meter, in the editor's own words (his ask, 2026-09-28).
        if (pick?.kind === 'clef') state.selectedElement = { kind: 'clef', measure: pick.measure, beat: 0, staff: pick.staff }
        if (pick?.kind === 'timeSignature') state.selectedElement = { kind: 'timeSignature', measure: pick.measure }
        renderer.renderScore()
      },
      selected: () => ({
        ids: new Set(spineSelectedNotes()),
        barline: state.selectedElement?.kind === 'barline' ? state.selectedElement.measure : null,
        sign: spineSelectedSign(),
      }),
      onSelectionChange: fn => onStateChange(key => {
        if (key === 'selectedItems' || key === 'selectedNoteId' || key === 'selectedElement') fn()
      }),
    })
    w.__spine = spine
    // 🔧 …and the window that REPORTS what is selected there (read-only — plan §9, his word 2026-09-27).
    spineProperties = spinePropertiesWindow({
      windows,
      getScore: () => engine?.getScore() ?? null,
      selected: () => ({
        ids: spineSelectedNotes(),
        barline: state.selectedElement?.kind === 'barline' ? state.selectedElement.measure : null,
        sign: spineSelectedSign(),
      }),
      onSelectionChange: fn => onStateChange(key => {
        if (key === 'selectedItems' || key === 'selectedNoteId' || key === 'selectedElement') fn()
      }),
      placed: () => spine.placed(),
      onRedraw: fn => spine.onRedraw(fn),
      stretch: { of: measure => spine.stretchOf(measure), set: (measure, value) => spine.setStretch(measure, value) },
      barlineSpace: { of: measure => spine.barlineSpaceOf(measure), set: (measure, value) => spine.setBarlineSpace(measure, value) },
      space: { of: id => spine.spaceOf(id), set: (id, value) => spine.setSpace(id, value) },
      signSpace: { of: sign => spine.signSpaceOf(sign), set: (sign, value) => spine.setSignSpace(sign, value) },
    })
    // ⏱ 2026-08-30 — **THE LOG ITSELF IS A COST, and it has to be switchable to be measured.**
    //   His report: a held arrow key *"freezes somehow"*, *"sometime ok sometime not"*. The console
    //   is charged per character AND per line, and DevTools charges more as its buffer fills — so a
    //   trace that is free in a production build (where the switch is off) is not free while he is
    //   watching it. ⛔ Not a preference: it is the control in the experiment.
    w.__dbg = {
      on: () => { setDebugLogging(true); console.log('[dbg] on') },
      off: () => { console.log('[dbg] off — hold the key and see'); setDebugLogging(false) },
    }
    dbg('[dbg] __dbg.off() / __dbg.on() — the trace is ON a hot path; turn it off to time the app')
    dbg('[perf] P0 instruments: __perf.load(200), __census.enable(), __census.dump()')
    dbg('[flush] forced-layout census: __flush.enable() … __flush.dump() — WHO pays the reflow')
    dbg('[bbox] hit-box visualizer: __bbox.show() / __bbox.show(\'rest\') / __bbox.hide()')
    dbg('[spacing] column census: __spacing.dump() — drawn gaps in staff spaces')
    dbg("[barlines] pixel-grid census: __barlines.dump() — are they landing on whole pixels? · thin DOUBLE gap: __barlines.double('gould'|'prose'|'proseWhite'|'proseOuter'|'gerouLusk'|'finalBar'|'lilypond'|'musescore'|'verovio'|'bravuraGlyph'|'sebastian'|'finale'|'dorico'|'vexflow') / .doubleDump() / .doubleReset()")
    dbg('[groups] __groups.bracket() / .brace() / .subBracket() / .none() / .dump() — needs 2+ staves')
    dbg("[slur] shape experiment: __slur.law('musescore'|'verovio'|'lilypond') / .indent(0.167) / .dump() / .reset() · preset: __slur.solver('house') / .brokenSolver('lilypond') · rows: __slur.rule()")
    dbg("[beams] slope experiment: __beams.rule('vexflow'|'musescore'|'interval'|'lilypond'|'verovio') / .dump() / .reset()")
    dbg("[header] accidental gap: __header.rule('musescore'|'gouldDrawn'|'gould'|'lilypond'|'none') / .dump() / .reset()")
    dbg("[header] CLEF→METER gap: __header.clefMeter('stone'|'books'|'rossCompass'|'lilypond') / .dumpClefMeter() / .resetClefMeter()")
    dbg("[accidentals] accidental→notehead gap: __accidentals.gap('house'|'musescore'|'lilypond'|'ross') / .dump() / .reset()")
    dbg("[lyrics] room between syllables: __lyrics.gap('gould'|'lilypond'|'musescore'|'verovio') / .even(1.2|1|'off') / .dump() / .reset()")
    dbg("[dots] augmentation-dot gaps: __dots.gap('house'|'gould'|'gouldDrawn'|'ross'|'lilypond'|'musescore'|'verovio'|'vexflow') / .dump() / .reset() — ⚠️ look at a DOUBLE dot · a REST's: __dots.restGap('gould'|'followNotes'|'lilypond'|'musescore'|'verovio'|'vexflow') / .restReset() · past a FLAG: __dots.flag('gould'|'ross'|'gerouLusk'|'lilypond'|'musescore'|'verovio'|'vexflow') / .flagReset() · two VOICES: __dots.voice('gould'|'verovio'|'vexflow') / .voiceReset() · a colliding CHORD: __dots.chord('gould'|'lilypond'|'musescore'|'verovio'|'vexflow') / .chordReset() · SIZE: __dots.size('gould'|'font'|'ross'|'gerouLusk') / .sizeReset() · a TIE: __dots.tie('gould'|'gerouLusk') / .tieReset()")
    dbg("[grace] grace-note size: __grace.size('house'|'dorico'|'gould'|'musescore'|'lilypond'|…|0.62) / .dump() / .reset() · no-flag slash: __grace.slash({ length, angle, crossBelowTip }) / .resetSlash() · beamed slash: __grace.beamSlash('bravura'|'musescore'|'lilypond'|'none') / .beamSlash({ glyphLeft, glyphDown }) / .resetBeamSlash()")
    dbg("[durations] long values: __durations.breveHead('round'|'square') / .longaHead('round'|'square') / .longaStem('right'|'normal') / .barRest('convention'|'whole'|'lilypond') / .reset()")
    dbg("[cue] cue-note size: __cue.size('gouldRoss'|'gouldDrawn'|'musescore'|'gerouLusk'|'lilypond'|0.7) / .ledger('gould'|'full') / .graceSize('multiply'|'graceWins'|'musescore'|'sibelius'|'lilypond'|0.5) / .brackets('gould'|'shrink') / .spacing('gould'|'dorico'|'none') / .dump() / .reset()")
    dbg('[spine] a bent staff, LIVE from the open score: __spine.circle({ notes: 8 }) loads fourths · .show({ radius, size, zoom, opacity }) bends what is open — size = the MUSIC\'s (1 = the page\'s staff) on the same circle, zoom = the CANVAS\'s, opacity = the panel background\'s (0–1) · .straight({ size, zoom }) / .clear() — in the panel: drag a CORNER to resize the canvas · RIGHT-drag pans the drawing · CTRL+wheel zooms it (the preview only)')
    dbg("[spacing] law experiment: __spacing.law('lilypond'|'gould'|'musescore'|'verovio'|'finale'|'dorico'|'even'|'proportional') / .dump() / .reset()")
  }

  return {
    destroy(): void {
      window.removeEventListener('wheel', handleZoomWheel)
      scoreCanvas.removeEventListener('click', onCanvasClick)
      scoreCanvas.removeEventListener('mousedown', onCanvasMouseDown)
      scoreCanvas.removeEventListener('mousemove', onCanvasMouseMove)
      scoreCanvas.removeEventListener('mouseup', onCanvasMouseUp)
      scoreCanvas.removeEventListener('mouseleave', onCanvasMouseLeave)
      shortcuts.disable()
      stopStateSync()
      stopKeypadSync()
      stopKeypadGrace()
      stopKeypadAccidentals()
      stopSelectionInspection()
      stopSoundSync()
      stopPlayRepeatsSync()
      noteOffset.destroy()
      clefOffset.destroy()
      dynamicOffset.destroy()
      tempoOffset.destroy()
      ottavaGeometry.destroy()
      pedalGeometry.destroy()
      trillGeometry.destroy()
      articulationStemAlign.destroy()
      fractionalBeamSide.destroy()
      bracketedSide.destroy()
      enclosureSpan.destroy()
      cueSize.destroy()
      fanEdit.destroy()
      trillEdit.destroy()
      hairpinEdit.destroy()
      scoreTextEdit.destroy()
      barlineEdit.destroy()
      tupletEdit.destroy()
      glissandoEdit.destroy()
      tupletOffset.destroy()
      beamOffset.destroy()
      glyphMarkAdd.destroy()
      lyricOffset.destroy()
      techniqueOffset.destroy()
      cautionaryKeyGap.destroy()
      slurGeometry.destroy()
      hairpinGeometry.destroy()
      for (const part of devShell) part.destroy()
      menuBar.destroy()
      viewport.detach()
      gutter.detach()
      mouse.teardown()
      windows.destroy()
      engine?.dispose()
      engine = null
      page.remove()
    },
  }
}
