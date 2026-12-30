import { createAccidentalSelection } from './accidentalSelection'
import { createArticulationSelection } from './articulationSelection'
import { createArticulationStemAlignSelection } from './articulationStemAlignSelection'
import { createFractionalBeamSideSelection } from './fractionalBeamSideSelection'
import { createBracketedSideSelection } from './bracketedSideSelection'
import { createEnclosureSpanSelection } from './enclosureSpanSelection'
import { createCueSizeSelection } from './cueSizeSelection'
import { createGraceSelection } from './graceSelection'
import { createAccidentalKeySelection } from './accidentalKeySelection'
import { createBeamOverSelection } from './beamOverSelection'
import { createBeamSelection } from './beamSelection'
import { createClefSelection } from './clefSelection'
import { createKeySignatureSelection } from './keySignatureSelection'
import { createDotSelection } from './dotSelection'
import { createDurationSelection } from './durationSelection'
import { createFanEditSelection } from './fanEditSelection'
import { createTrillEditSelection } from './trillEditSelection'
import { createBarlineEditSelection } from './barlineEditSelection'
import { createTupletEditSelection } from './tupletEditSelection'
import { createGlissandoEditSelection } from './glissandoEditSelection'
import { createTupletOffsetSelection } from './tupletOffsetSelection'
import { createGlyphMarkAddSelection } from './glyphMarkAddSelection'
import { createGlyphMarkOffsetSelection } from './glyphMarkOffsetSelection'
import { createLyricOffsetSelection } from './lyricOffsetSelection'
import { createTechniqueOffsetSelection } from './techniqueOffsetSelection'
import { createBeamOffsetSelection } from './beamOffsetSelection'
import { createScoreTextSelection } from './scoreTextSelection'
import { createHairpinEditSelection } from './hairpinEditSelection'
import { createFanSelection } from './fanSelection'
import { createFanStampSelection } from './fanStampSelection'
import { createLineSelection } from './lineSelection'
import { createModeSelection } from './modeSelection'
import { createNoteOffsetSelection } from './noteOffsetSelection'
import { createClefOffsetSelection } from './clefOffsetSelection'
import { createDynamicOffsetSelection } from './dynamicOffsetSelection'
import { createTempoOffsetSelection } from './tempoOffsetSelection'
import { createOttavaGeometrySelection } from './ottavaGeometrySelection'
import { createPedalGeometrySelection } from './pedalGeometrySelection'
import { createTrillGeometrySelection } from './trillGeometrySelection'
import { createRestSelection } from './restSelection'
import { createSelectionInspection } from './selectionInspection'
import { createSlurGeometrySelection } from './slurGeometrySelection'
import { createHairpinGeometrySelection } from './hairpinGeometrySelection'
import { createCautionaryKeyGapSelection } from './cautionaryKeyGapSelection'
import { createPlayRepeatsSelection } from './playRepeatsSelection'
import { createSoundSelection } from './soundSelection'
import { createSubdivideSelection } from './subdivideSelection'
import { createTieSelection } from './tieSelection'
import { createTimeSignatureSelection } from './timeSignatureSelection'
import { createTremoloPairSelection } from './tremoloPairSelection'
import { createTremoloSelection } from './tremoloSelection'
import { createTupletSelection } from './tupletSelection'
import { createVoiceSelection } from './voiceSelection'

/**
 * **The editor's UI bus** — the shared publish/subscribe seams between the controllers
 * (`interactions/`) and the panels that have no business seeing them (`windows/`).
 *
 * WHY IT IS A DIRECTORY OF ITS OWN. These stores lived in `interactions/` and were imported by name
 * from six window modules, while `interactions/controllers/shortcutWiring` imported the windows back: two
 * directories pointing at each other, which `docs/ARCHITECTURE.md`'s *"dependencies point inward and
 * downward"* does not describe. They were never interaction LOGIC — they are a noticeboard both
 * layers pin to. Filed as a leaf, both sides depend downward on it and neither on the other
 * (docs/history/refactor-plan-2026-07-27.md 3b).
 *
 * WHY IT IS ONE OBJECT. Each store used to be its own module-level singleton, imported by name —
 * `keypadPress.ts` named fourteen of them, `KeypadWidget.ts` fifteen. `docs/DESIGN-PRINCIPLES.md` §1
 * says nothing may assume there is exactly one editor, and boundary case 5 records that those
 * singletons are where that is not yet true, on the argument that undoing them is *"a contained
 * sweep because the list is known and short"*. Collapsing the exports is what keeps that true: the
 * day a second editor shares a page, {@link bus} goes and `createEditorBus()` is threaded through
 * `createEditorApp` instead — a change to about five files rather than twenty-six.
 *
 * ⚠️ The per-store MODULES stay, one per line below. Each carries the doc comment that explains its
 * own semantics — why a rest is `'rest'` and not a boolean, why the tremolo PAIR is a second axis
 * and never one of the count's values — and those explanations are the reason this bus is readable
 * at all. What collapsed is the twenty-one exports, not the twenty-one files.
 *
 * ⛔ NOT here: `windows/keypad/keypadPageSelection`. It is the same kind of store, but its value is a
 * `KeypadPageId` — vocabulary owned by the Keypad's own layout table — so putting it on the bus
 * would make the bus depend UPWARD on `windows/`, which is the one thing this directory exists to
 * prevent. It lives beside the layouts it names instead.
 */
interface EditorBus {
  /** The armed note duration — the Keypad's 1–6 keys. */
  duration: ReturnType<typeof createDurationSelection>
  /** The armed accidental — ♮ ♯ ♭. Re-pressing the lit one takes it off. */
  accidental: ReturnType<typeof createAccidentalSelection>
  /** Accent / staccato / tenuto — a SET, since a note can wear all three. */
  articulation: ReturnType<typeof createArticulationSelection>
  /** Properties' "align to stem" checkbox. Command-only. */
  articulationStemAlign: ReturnType<typeof createArticulationStemAlignSelection>
  /** ⭐ Which way one note's fractional beam points; `null` = the metric default. */
  fractionalBeamSide: ReturnType<typeof createFractionalBeamSideSelection>
  /** ⭐ A selected bracketed grace's side — before / after its target (bracketed-grace-plan P6). */
  bracketedSide: ReturnType<typeof createBracketedSideSelection>
  /** ⭐ A bracketed chord's one-pair switch — one pair round it, or a pair per head (parenthesised-note-plan P5). */
  enclosureSpan: ReturnType<typeof createEnclosureSpanSelection>
  cueSize: ReturnType<typeof createCueSizeSelection>
  /** ⭐ The Keypad's Grace-page keys — appoggiatura, acciaccatura, bracketed grace (`./graceSelection`). */
  grace: ReturnType<typeof createGraceSelection>
  /** ⭐ The Keypad Accidentals page's non-slot keys — `Enter`, the accidental's parentheses (`./accidentalKeySelection`). */
  accidentalKeys: ReturnType<typeof createAccidentalKeySelection>
  /** The beam MODE keys — a set, because authored beam and engraved role can differ. */
  beam: ReturnType<typeof createBeamSelection>
  /** The beam-over-a-rest flag. */
  beamOver: ReturnType<typeof createBeamOverSelection>
  /** The armed clef, plus the cautionary decision that travels with it. */
  clef: ReturnType<typeof createClefSelection>
  /** ⭐ The armed KEY SIGNATURE — the Key Signature window's stepper. The value is an alteration
   *  LIST, never a `fifths` integer (`bus/keySignatureSelection`). */
  keySignature: ReturnType<typeof createKeySignatureSelection>
  /** The dot key. */
  dot: ReturnType<typeof createDotSelection>
  /** Properties' fan inputs (count / beams / ramp range / spread). Command-only. */
  fanEdit: ReturnType<typeof createFanEditSelection>
  trillEdit: ReturnType<typeof createTrillEditSelection>
  /** ⭐ The Properties barline chooser — the sign at one LINE, `:||:` included. */
  barlineEdit: ReturnType<typeof createBarlineEditSelection>
  /** The Properties tuplet bracket chooser → `TupletEditController`. */
  tupletEdit: ReturnType<typeof createTupletEditSelection>
  /** The Properties glissando side / end / direction → `GlissandoEditController`. */
  glissandoEdit: ReturnType<typeof createGlissandoEditSelection>
  /** The Properties tuplet offset box → `TupletOffsetController`. */
  tupletOffset: ReturnType<typeof createTupletOffsetSelection>
  /** The Properties beam boxes — the whole beam, or one end → `BeamOffsetController`. */
  beamOffset: ReturnType<typeof createBeamOffsetSelection>
  /** The Symbols window's Add symbol button — a glyph onto the selected event → `GlyphMarkController`. */
  glyphMarkAdd: ReturnType<typeof createGlyphMarkAddSelection>
  /** The Properties offset boxes of a selected symbol → `GlyphMarkController`. */
  glyphMarkOffset: ReturnType<typeof createGlyphMarkOffsetSelection>
  /** The Properties offset boxes of a selected syllable → `LyricOffsetController`. */
  lyricOffset: ReturnType<typeof createLyricOffsetSelection>
  /** The Properties offset boxes of a selected technique → `TechniqueOffsetController`. */
  techniqueOffset: ReturnType<typeof createTechniqueOffsetSelection>
  /** 🚧 The Add Title / Add Composer dialog — one field's new text. Command-only, and SCAFFOLDING
   *  (`engine/rendering/ScoreHeaderPass`). */
  scoreText: ReturnType<typeof createScoreTextSelection>
  hairpinEdit: ReturnType<typeof createHairpinEditSelection>
  /** The two feathered-beam keys, `accel.` and `rit.` — a radio, not a pair of toggles. */
  fan: ReturnType<typeof createFanSelection>
  /** The feather the Feathered Beam window asked for, as the sentence the dialog was told. Press-only.
   *  A second fan channel and not a value of {@link EditorBus.fan}: that one MARKS notes that exist,
   *  this one ARMS a stamp for notes that do not. */
  fanStamp: ReturnType<typeof createFanStampSelection>
  /**
   * The LINES family — slur, the two hairpins, trill, the two octave lines, pedal. Highlight lights
   * the armed one; a press means "apply, or arm", which `interactions/stamps/lineTools` routes.
   */
  line: ReturnType<typeof createLineSelection>
  /** Selection mode as a Keypad key (the Select arrow). */
  mode: ReturnType<typeof createModeSelection>
  /** Properties' horizontal note-offset input. Command-only. */
  noteOffset: ReturnType<typeof createNoteOffsetSelection>
  /** Properties' horizontal INLINE-CLEF offset input — `noteOffset`'s twin, addressed positionally. */
  clefOffset: ReturnType<typeof createClefOffsetSelection>
  /** The Properties dynamic/expression offset inputs — `noteOffset`'s twin, two axes. */
  dynamicOffset: ReturnType<typeof createDynamicOffsetSelection>
  tempoOffset: ReturnType<typeof createTempoOffsetSelection>
  /** The Properties ottava offset inputs — two horizontals and ONE shared height. */
  ottavaGeometry: ReturnType<typeof createOttavaGeometrySelection>
  pedalGeometry: ReturnType<typeof createPedalGeometrySelection>
  trillGeometry: ReturnType<typeof createTrillGeometrySelection>
  /** Properties' slur-handle inputs (each end's offset, each arc control point). Command-only. */
  slurGeometry: ReturnType<typeof createSlurGeometrySelection>
  /** Properties' hairpin-end inputs — the wedge's RESHAPE only, never its extent. Command-only. */
  hairpinGeometry: ReturnType<typeof createHairpinGeometrySelection>
  /** ⭐ The bare staff after a CAUTIONARY key signature, asked for from Properties (his ask,
   *  2026-08-28). Geometry: it moves ink and changes no key. */
  cautionaryKeyGap: ReturnType<typeof createCautionaryKeyGapSelection>
  /** Whether what is selected IS A REST — the other half of the duration keys' statement. */
  rest: ReturnType<typeof createRestSelection>
  /** The score's playback sound (a GM program). Dev picker + Play ▸ Score Sound. The VALUE lives in
   *  the score (`Score.playback`); this is the seam, and its highlight mirrors what is in force. */
  /** ⭐ Does playback take the repeats? Dev toolbar checkbox + Play ▸ Play Repeats. */
  playRepeats: ReturnType<typeof createPlayRepeatsSelection>
  sound: ReturnType<typeof createSoundSelection>
  /** The subdivide key (secondary beam break). */
  subdivide: ReturnType<typeof createSubdivideSelection>
  /** The tie key. */
  tie: ReturnType<typeof createTieSelection>
  /** The armed meter, with its cautionary and pickup decisions. Press-only. */
  timeSignature: ReturnType<typeof createTimeSignatureSelection>
  /** The single-note tremolo keys — 1–5 strokes and the Penderecki sign. */
  tremolo: ReturnType<typeof createTremoloSelection>
  /** The TWO-NOTE tremolo key. A second axis beside {@link EditorBus.tremolo}, never one of its values. */
  tremoloPair: ReturnType<typeof createTremoloPairSelection>
  /** The tuplet the Tuplet window asked for, as the sentence the user typed. Press-only. */
  tuplet: ReturnType<typeof createTupletSelection>
  /** The active entry voice, 1–4. Never null — there is always one. */
  voice: ReturnType<typeof createVoiceSelection>
  /**
   * The current selection RESOLVED TO OBJECTS, for anything that wants to show it (the Properties
   * window). One channel only — a panel that displays the selection has nothing to press back.
   * Module: `selectionInspection.ts`.
   */
  inspection: ReturnType<typeof createSelectionInspection>
}

/** A complete, independent set of bus seams. One call per editor. */
export function createEditorBus(): EditorBus {
  return {
    duration: createDurationSelection(),
    accidental: createAccidentalSelection(),
    articulation: createArticulationSelection(),
    articulationStemAlign: createArticulationStemAlignSelection(),
    fractionalBeamSide: createFractionalBeamSideSelection(),
    bracketedSide: createBracketedSideSelection(),
    enclosureSpan: createEnclosureSpanSelection(),
    cueSize: createCueSizeSelection(),
    grace: createGraceSelection(),
    accidentalKeys: createAccidentalKeySelection(),
    beam: createBeamSelection(),
    beamOver: createBeamOverSelection(),
    clef: createClefSelection(),
    keySignature: createKeySignatureSelection(),
    dot: createDotSelection(),
    fanEdit: createFanEditSelection(),
    trillEdit: createTrillEditSelection(),
    barlineEdit: createBarlineEditSelection(),
    tupletEdit: createTupletEditSelection(),
    glissandoEdit: createGlissandoEditSelection(),
    tupletOffset: createTupletOffsetSelection(),
    beamOffset: createBeamOffsetSelection(),
    glyphMarkAdd: createGlyphMarkAddSelection(),
    glyphMarkOffset: createGlyphMarkOffsetSelection(),
    lyricOffset: createLyricOffsetSelection(),
    techniqueOffset: createTechniqueOffsetSelection(),
    scoreText: createScoreTextSelection(),
    hairpinEdit: createHairpinEditSelection(),
    fan: createFanSelection(),
    fanStamp: createFanStampSelection(),
    line: createLineSelection(),
    mode: createModeSelection(),
    noteOffset: createNoteOffsetSelection(),
    clefOffset: createClefOffsetSelection(),
    dynamicOffset: createDynamicOffsetSelection(),
    tempoOffset: createTempoOffsetSelection(),
    ottavaGeometry: createOttavaGeometrySelection(),
    pedalGeometry: createPedalGeometrySelection(),
    trillGeometry: createTrillGeometrySelection(),
    slurGeometry: createSlurGeometrySelection(),
    hairpinGeometry: createHairpinGeometrySelection(),
    cautionaryKeyGap: createCautionaryKeyGapSelection(),
    rest: createRestSelection(),
    playRepeats: createPlayRepeatsSelection(),
    sound: createSoundSelection(),
    subdivide: createSubdivideSelection(),
    tie: createTieSelection(),
    timeSignature: createTimeSignatureSelection(),
    tremolo: createTremoloSelection(),
    tremoloPair: createTremoloPairSelection(),
    tuplet: createTupletSelection(),
    voice: createVoiceSelection(),
    inspection: createSelectionInspection(),
  }
}

/**
 * The app's single bus.
 *
 * If two editors ever share a page this export goes, and `createEditorBus()` is threaded through
 * `createEditorApp` instead — ONE seam to change, which is the whole point of the collapse above.
 * Until then, one editor, one bus, and nothing behaves differently for it.
 */
export const bus = createEditorBus()

export type { ArmedClef } from './clefSelection'
export type { ArmedTimeSignature } from './timeSignatureSelection'
export type { ArmedTuplet } from './tupletSelection'
export type { ArmedFanStamp, FanStampContext } from './fanStampSelection'
export type { FanEditRequest } from './fanEditSelection'
export type { TrillEditRequest } from './trillEditSelection'
export type { BarlineEditRequest } from './barlineEditSelection'
export type { TupletEditRequest } from './tupletEditSelection'
export type { GlissandoEditRequest } from './glissandoEditSelection'
export type { TupletOffsetRequest } from './tupletOffsetSelection'
export type { BeamOffsetRequest } from './beamOffsetSelection'
export type { GlyphMarkAddRequest } from './glyphMarkAddSelection'
export type { GlyphMarkOffsetRequest } from './glyphMarkOffsetSelection'
export type { LyricOffsetRequest } from './lyricOffsetSelection'
export type { TechniqueOffsetRequest } from './techniqueOffsetSelection'
export type { ScoreTextRequest } from './scoreTextSelection'
export type { HairpinEditRequest } from './hairpinEditSelection'
export type { NoteOffsetRequest } from './noteOffsetSelection'
export type { ClefOffsetRequest } from './clefOffsetSelection'
export type { DynamicOffsetRequest } from './dynamicOffsetSelection'
export type { TempoOffsetRequest } from './tempoOffsetSelection'
export type { OttavaGeometryRequest, OttavaEndRequest, OttavaHeightRequest } from './ottavaGeometrySelection'
export type { PedalGeometryRequest, PedalEndRequest, PedalHeightRequest } from './pedalGeometrySelection'
export type { TrillGeometryRequest, TrillEndRequest, TrillHeightRequest } from './trillGeometrySelection'
export type { SlurGeometryRequest, SlurGeometryTarget } from './slurGeometrySelection'
export type { HairpinGeometryRequest, HairpinEndRequest, HairpinApertureRequest } from './hairpinGeometrySelection'
export type { CautionaryKeyGapRequest } from './cautionaryKeyGapSelection'
export type { ArticulationStemAlignRequest } from './articulationStemAlignSelection'
export type { FractionalBeamSideRequest } from './fractionalBeamSideSelection'
export type { BracketedSideRequest } from './bracketedSideSelection'
export type { EnclosureSpanRequest } from './enclosureSpanSelection'
export type { CueSizeRequest } from './cueSizeSelection'
export type { GraceKey } from './graceSelection'
export type { AccidentalKey } from './accidentalKeySelection'
