/**
 * The region-rewrite machinery over a `Score` — extracted from {@link ScoreModel}, which
 * keeps thin delegators (`setTimeSignature` → `rebarRegion`, `pasteEvents`) to these free
 * functions. This is the meter-change / paste engine: capture the beat-anchored state that
 * a rebar would destroy (boundary ties, slurs, clef/dynamic/tempo anchors, rest shifts),
 * flatten each (staff, voice) lane against the OLD meter, relay it under the NEW meter,
 * materialise the new bars, then re-attach everything by absolute offset + pitch.
 *
 * Every function takes the `score` it operates on plus a {@link RebarDeps} bundle of the
 * ScoreModel callbacks it needs (measure insertion, gap-fill, engraving-override accessors,
 * …) — no shared instance state, matching the `clefOps` / `tupletOps` idiom. Pure code
 * motion out of ScoreModel; the rebar / paste / time-signature test suites are the net.
 */
import type {
  Score, Measure, Note, Chord, ChordRest, NotePitch, TimeSignature, Clef, Dynamic, TempoMark, Hairpin, Ottava, Pedal, GlyphMark, TechniqueText,
  Slur, Trill, EngravingOverride, RestShiftOverride, RestHiddenOverride,
  LeadingSpaceOverride, NoteOffsetOverride } from '@/types/music'
import { restShiftOverrideOf, restHiddenOf, restPositionKey, noteOffsetOverrideOf, spacingPositionKey, measureLeadingSpaces } from './engravingOverrides'
import { slotLength, writtenLength } from '@/utils/durations'
import { getMeterInfo } from '@/utils/meter'
import { flattenRegion, relayEvents, type RebarPiece, type RebarEvent, type BarPlan } from '@/utils/rebar'
import { alterationCode, sameAlteration } from '@/utils/alterationSigns'
import type { Clip, ClipGlissando, ClipSlur, ClipSlurPitch, ClipTrill, ClipTarget } from '@/utils/clip'
import { type Fraction, fracCreate, fracAdd, fracSub, fracCompare, fracEq, fracLt, fracGte } from '@/utils/fraction'
import { measureCapacityFrac } from '@/utils/measureCapacity'
import { staffIndexOfId, matchesStaff, staffIdAtIndex, staffIdForParams, keyStaffId, staffMeasureView } from './staffContent'
import { laneOfSlot, pairIsValid } from '@/utils/tremoloPair'
import { fillGapsWithRests, pushRestSlot } from './restFillOps'
import { repairDanglingTies } from './tieOps'
import { addSlur, repairDanglingSlurs } from './slurOps'
import { addTrill, repairDanglingTrills } from './trillOps'
import {
  addGlissando, captureGlissandi, restoreGlissandi, setGlissandoDirection, setGlissandoEnd, setGlissandoSide,
  setGlissandoText,
} from './glissandoOps'
import { addMeasure, insertMeasureAfter } from './measureOps'
import { collapseEmptyVoices } from './voiceOps'
import { findSlot } from './slotLookup'
import { freshClipLyrics } from './lyricOps'
import { keepCueSilence } from './cueOps'
import { captureStampedSilence, restoreStampedSilence } from './barRestOps'
import { keepLegalCrossings } from './crossStaffOps'
import { clearEngravingOverride, setEngravingOverride } from './overrideOps'
import { cloneFanFresh, chordStoredPitches, fanMemberBeats } from '@/utils/fannedBeam'
import { GRACE_SIDES, cloneGraceFresh, graceGroupOf, gracePitchesOf } from '@/utils/graceNotes'
import { bracketedPitchesOf, cloneBracketedFresh } from '@/utils/bracketedGraces'
import { v4 as uuidv4 } from 'uuid'
import { voiceOf } from '@/utils/lanes'
import { dbg } from '@/utils/debug'

// ==================== Captured-state types ====================

/**
 * A beat-anchored annotation (clef change, dynamic or tempo mark) snapshotted before a
 * rebar, keyed by its absolute beat offset from the region start so it can be re-anchored
 * into the new bar layout. See {@link captureBeatAnchors}.
 */
type CapturedAnchor =
  | { kind: 'clef'; absBeat: Fraction; clef: Clef; staffId?: string }
  | { kind: 'dynamic'; absBeat: Fraction; dyn: Dynamic; overrides?: EngravingOverride[] }
  | { kind: 'tempo'; absBeat: Fraction; mark: TempoMark; overrides?: EngravingOverride[] }
  // Only the START is captured: `length` is an amount of MUSIC, and a rebar leaves the region's
  // total music unchanged, so the extent is invariant and only the anchor needs re-finding.
  | { kind: 'hairpin'; absBeat: Fraction; hairpin: Hairpin; overrides?: EngravingOverride[] }
  // Same again for the octave line — with the CLEF's collision rule on the way back in, not the
  // hairpin's (docs/plans/ottava-plan.md §7.8). See restoreBeatAnchors.
  | { kind: 'ottava'; absBeat: Fraction; ottava: Ottava; overrides?: EngravingOverride[] }
  // …and for the sustain pedal, which takes the ottava's road entire: start-only capture, the clef's
  // collision rule on the way back, no voice (docs/plans/pedal-plan.md §8).
  | { kind: 'pedal'; absBeat: Fraction; pedal: Pedal; overrides?: EngravingOverride[] }
  // …and the user's glyph marks (symbols), which take the DYNAMIC's road: stacking allowed, so no
  // dedupe on the way back (docs/plans/symbol-plan.md §3).
  | { kind: 'glyphMark'; absBeat: Fraction; mark: GlyphMark; overrides?: EngravingOverride[] }
  // …and technique text, the symbols' road exactly: stacking allowed, no dedupe
  // (docs/plans/technique-text-plan.md §3).
  | { kind: 'techniqueText'; absBeat: Fraction; mark: TechniqueText; overrides?: EngravingOverride[] }

/**
 * A rest's manual vertical shift snapshotted before a rebar/paste, keyed by its absolute
 * beat offset from the region start (per voice) so it can travel into the new bar layout.
 * The position-keyed twin of {@link CapturedAnchor}. See {@link captureRestShifts}.
 */
type CapturedRestShift = { voice: number; staffId?: string; absBeat: Fraction; steps: number; hidden: boolean }

/**
 * A note's horizontal offset (client #12) snapshotted before a rebar/paste, keyed by its absolute
 * beat offset from the region start plus (voice, staffId) — the address of the SLOT it hangs off,
 * since a rebar re-mints slot ids. The chord/rest twin of {@link CapturedRestShift} (a note offset
 * is slot-keyed, so it covers chords AND rests, unlike the rest-only shift). See {@link captureNoteOffsets}.
 *
 * ⭐ `member` is the FANNED MEMBER's place in its group (1…count−1), absent for the slot itself. An
 * INDEX is the right address here and nowhere else: a member's offset is keyed by the member's own
 * first pitch id, and `cloneFanFresh` re-mints every one of those when the slot is rebuilt — so the
 * id on the far side is new by construction, while capture and restore are one instant of one
 * passage and the group's order is exactly what it was.
 */
type CapturedNoteOffset = { voice: number; staffId?: string; absBeat: Fraction; x: number; member?: number }

/** A two-note tremolo snapshotted before a rebar/paste, keyed by the FIRST note's absolute offset so
 *  it can be re-found — and re-validated — once the bars are re-tiled. See {@link captureTremoloPairs}. */
type CapturedTremoloPair = { voice: number; staffId?: string; absBeat: Fraction; style?: 'joined' | 'open' }

/** A user-authored leading space snapshotted before a rebar (client #10). No voice and no staff:
 *  the space belongs to the COLUMN, so its whole address is the absolute offset. */
type CapturedLeadingSpace = { absBeat: Fraction; space: number }

/** The pitch identity of a slur anchor (a chord pitch), used to re-find it post-rebar. */
type SlurPitch = { step: NotePitch['step']; alteration?: NotePitch['alteration']; octave: number }

/**
 * One end of a slur snapshotted before a rebar: an IN-region endpoint is keyed by its
 * absolute onset offset from the region start + pitch (so it can be re-found on the
 * rebar'd note); an endpoint OUTSIDE the region keeps its id verbatim (not regenerated).
 */
type CapturedSlurEnd =
  | { offset: Fraction; pitch: SlurPitch; voice: number; grace?: string; externalId?: undefined }
  | { externalId: string; offset?: undefined; pitch?: undefined; voice?: undefined }

/**
 * A slur (live ref) with at least one endpoint inside the rebar region, captured before
 * ids are regenerated. See {@link captureSlurs}.
 */
type CapturedSlur = { slur: Slur; start: CapturedSlurEnd; end: CapturedSlurEnd }

/**
 * A trill (live ref) with at least one anchor inside the rebar region, captured before ids are
 * regenerated. The same shape as {@link CapturedSlur} and deliberately so — a trill is anchored on
 * a slur's terms, so it is re-found on a slur's terms.
 *
 * ⭐ `end` is **undefined** for the one-note trill (no `endNoteId`), which is a third state neither
 * a slur nor a hairpin has: the span is derived from the ties, so there is nothing to snapshot and
 * nothing to re-find. Distinct from a captured end that fails to resolve later — that one degrades
 * INTO this state, and the difference is why `end` is optional rather than a `CapturedSlurEnd` with
 * an empty body.
 */
type CapturedTrill = { trill: Trill; start: CapturedSlurEnd; end?: CapturedSlurEnd }

// ==================== Small local helpers ====================

/** Find a measure by its number (mirrors `ScoreModel.getMeasure`). */
function getMeasure(score: Score, measureNumber: number): Measure | undefined {
  return score.measures.find(m => m.number === measureNumber)
}

/** Deep-copy a time signature, including any additive grouping array. */
function copyTimeSignature(ts: TimeSignature): TimeSignature {
  // SPREAD, then deep-copy the one field that is a reference. Listing the fields by hand is what
  // silently dropped `symbol`: the meter reached the model as 4/4 with a C on it and was stored as
  // a bare 4/4, so the ghost drew C and the score drew 4/4. Every field added to TimeSignature from
  // here on survives this function without anyone remembering to come back to it.
  return ts.grouping ? { ...ts, grouping: [...ts.grouping] } : { ...ts }
}

// ==================== Public entry points ====================

/**
 * Re-bar the region starting at `fromMeasure` under the new meter `ts`. The region runs to
 * the next explicit TS change (or score end); overflow GROWS the region in place (pushing
 * that next change forward) rather than cramming.
 */
export function rebarRegion(score: Score, fromMeasure: number, ts: TimeSignature): void {
  const ordered = [...score.measures].sort((a, b) => a.number - b.number)
  const fromIdx = ordered.findIndex((m) => m.number === fromMeasure)
  if (fromIdx === -1) return

  // Region [fromMeasure..endIdx]; the end is pinned by the next explicit TS
  // change (or the score end). Overflow grows the region in place (pushing any
  // such change forward) rather than cramming — see below.
  let endIdx = fromIdx
  for (let i = fromIdx + 1; i < ordered.length; i++) {
    if (ordered[i].timeSignatureChange) break
    endIdx = i
  }
  const regionMeasures = ordered.slice(fromIdx, endIdx + 1)
  const targetBars = regionMeasures.length

  // Capture ties that cross the region boundary BEFORE ids are regenerated, so
  // they can be re-attached to the rebar'd note at the same position/pitch.
  const boundary = captureBoundaryTies(score, regionMeasures)

  // Capture slurs anchored inside the region before ids are regenerated, so they can
  // be re-attached to the rebar'd notes (otherwise they'd dangle and vanish).
  const slurState = captureSlurs(score, regionMeasures)

  // …and trills, on exactly the same terms and for exactly the same reason (docs/plans/trill-plan.md §2.1).
  const trillState = captureTrills(score, regionMeasures)
  // …and glissandi — only their ANCHOR: the far end is derived (docs/plans/glissando-plan.md G4).
  const glissState = captureRegionGlissandi(score, regionMeasures)

  // Capture beat-anchored annotations (clef changes + dynamics) by their ABSOLUTE
  // offset from the region start, using the OLD capacities — before the meter is
  // overwritten below. They are re-anchored after rebar (see restoreBeatAnchors).
  const anchors = captureBeatAnchors(score, regionMeasures)

  // Capture manual rest shifts the same way — by absolute region-relative offset, before
  // rest-fill regenerates every rest with a fresh id. Re-stamped after materialise.
  const restShifts = captureRestShifts(score, regionMeasures)

  // …and the authored leading spaces (client #10), keyed by offset alone — a space belongs to
  // the column, so it has neither a voice nor a staff to capture.
  const leadingSpaces = captureLeadingSpaces(score, regionMeasures)

  // …and the note horizontal offsets (client #12), slot-keyed and so re-minted by the rebar —
  // captured by (voice, staff, offset), re-stamped onto the slot that starts there afterwards.
  const noteOffsets = captureNoteOffsets(score, regionMeasures)
  // Two-note tremolos travel by POSITION across the re-tile, and must be captured for the same
  // reason as the offsets above: the relay cannot carry the relation, so anything not snapshotted
  // here is silently un-paired by the rebuild.
  const tremoloPairs = captureTremoloPairs(regionMeasures)
  // ⭐ …and the full-bar rests the USER stamped: a lane of rests is collapsed by the rebuild, so the
  // silence is kept by the TIME it covered (docs/plans/voice-measure-rest-plan.md P1).
  const stampedSilence = captureStampedSilence(regionMeasures)

  // Rebar runs one lane per (STAFF, voice): each staff is an independent stream on the
  // shared bar spine, exactly like each voice. Flattening the whole measure per-voice
  // (the pre-multi-staff path) merged every staff's notes into one stream — a TS change
  // then collapsed staff 2's music onto staff 1. Narrow each region measure to the staff
  // first (staffMeasureView filters slots+tuplets) so flattenRegion stays staff-agnostic.
  const staffIndices = (score.staves ?? []).length > 0
    ? (score.staves ?? []).map((_, i) => i)
    : [0]

  // Flatten EVERY (staff, voice) lane against the CURRENT (old) meter — this MUST happen
  // before the meter overwrite, because flattenRegion reads each measure's timeSignature
  // to compute offsets.
  const laneEvents: Array<{ staff: number; voice: number; events: RebarEvent[] }> = []
  for (const staff of staffIndices) {
    const staffId = staffIdAtIndex(score, staff)
    const narrowed = regionMeasures.map(m => staffMeasureView(m, staffId, score))
    const voices = new Set<number>([0])
    for (const nm of narrowed) for (const s of nm.slots) voices.add(voiceOf(s))
    for (const v of voices) {
      laneEvents.push({ staff, voice: v, events: flattenRegion(narrowed, v as 0 | 1 | 2 | 3) })
    }
  }

  // Apply the new meter to every region measure. Re-barring rewrites bars to
  // nominal length, so any pickup override on a rewritten bar is cleared (v1).
  for (const m of regionMeasures) {
    m.timeSignature = copyTimeSignature(ts)
    delete m.actualDurationOverride
  }

  // Relay EACH lane against the NEW meter. Always grow (bounded: false): overflow
  // becomes MORE bars, never crammed. The region grows to the LONGEST lane's plan.
  const meter = getMeterInfo(ts)
  const lanes: Array<{ staff: number; voice: number; plan: BarPlan[] }> = []
  let maxBars = targetBars
  for (const lane of laneEvents) {
    // 'as-needed': this IS the meter change — the barlines moved, so re-spelling is the job.
    const plan = relayEvents(lane.events, meter, { targetBars, bounded: false, respell: 'as-needed' })
    lanes.push({ staff: lane.staff, voice: lane.voice, plan })
    if (plan.length > maxBars) maxBars = plan.length
  }

  // Grow the region in place: insert any extra bars immediately after the last
  // region measure, PUSHING the next TS change (and all downstream content)
  // forward. For an unbounded region the last region measure is the score's
  // last, so this is identical to appending. Insert consecutively so the new
  // bars stay contiguous with the region.
  const lastRegionNumber = regionMeasures[regionMeasures.length - 1].number
  const grow = maxBars - targetBars
  for (let i = 0; i < grow; i++) {
    insertMeasureAfter(score, lastRegionNumber + i, ts)
  }

  // The region now occupies a contiguous run of `maxBars` bars from fromMeasure.
  const regionNumbers: number[] = []
  for (let i = 0; i < maxBars; i++) regionNumbers.push(fromMeasure + i)

  // Materialise every (staff, voice) lane additively (clear-once → per-lane fill → collapse).
  materializeRegion(score, regionNumbers, lanes)
  // BEFORE the rest shifts are restored below: they need the stamped rest standing to land on.
  restoreStampedSilence(score, regionNumbers.map(n => getMeasure(score, n)).filter((m): m is Measure => !!m), stampedSilence)

  // Re-barring regenerated the region's slot ids, so a tie that crossed the
  // region boundary now points at a deleted id. Re-attach it to the rebar'd
  // note at the boundary (same pitch/position); anything unrestorable is then
  // severed so no pointer is left dangling (would crash tie editing).
  restoreBoundaryTies(score, fromMeasure, regionNumbers[regionNumbers.length - 1], boundary)
  repairDanglingTies(score)

  // Re-attach captured slurs to the rebar'd notes (by onset offset + pitch); drop any
  // that can't be re-found, so none is left pointing at a regenerated/deleted id.
  restoreSlurs(score, regionNumbers, slurState)
  repairDanglingSlurs(score)
  restoreTrills(score, regionNumbers, trillState)
  repairDanglingTrills(score)
  restoreGlissandi(score, glissState, capturedEndResolver(score, regionNumbers))

  // Re-anchor the captured clef changes / dynamics into the new bar layout,
  // mapping each absolute offset to the (measure, beat) it now lands on.
  restoreBeatAnchors(score, regionNumbers, anchors)

  // Re-stamp the captured rest shifts onto whatever rest now starts at each offset
  // (dropped where the new tiling has no rest start — plan §4).
  restoreRestShifts(score, regionNumbers, restShifts)

  // …and the authored leading spaces onto whatever column now starts at each offset. Dropped
  // where the new meter has no column there at all — see restoreLeadingSpaces.
  restoreLeadingSpaces(score, regionNumbers, leadingSpaces)

  // …and the note offsets onto whatever slot now starts at each offset (dropped where the new
  // tiling has none — see restoreNoteOffsets).
  restoreNoteOffsets(score, regionNumbers, noteOffsets)
  restoreTremoloPairs(score, regionNumbers, tremoloPairs)
}

/**
 * Paste a {@link Clip} at `target`, OVERWRITING the existing music forward for the clip's
 * span. Reuses the rebar pipeline so the paste inherits its correctness for free: existing
 * content overlapping the paste window is dropped, the clip's events are dropped in at the
 * target offset, and the merged stream is re-barred (barline-crossing notes split with ties,
 * gaps rest-filled, the region grown if it overflows).
 *
 * The region runs from `target.measure` to the next explicit TS change (or score
 * end); a single meter governs it (Phase A: pasting across a meter change is not
 * supported — the clip flows in the target region's meter).
 *
 * ⭐ TWO arguments, not fourteen: the clip is position-independent material and the target is
 * where it lands, so everything a clip carries arrives as a field of it (see `utils/clip.ts`).
 *
 * @returns the ids of the flat notes that landed inside the paste window, for
 *          selecting the pasted material.
 */
export function pasteEvents(
  score: Score,
  clip: Clip,
  target: ClipTarget,
): string[] {
  // ⭐ Pasted INTO cue silence: the rests the paste leaves there stay cue (`cueOps.keepCueSilence`). The
  //    pasted notes are ENTRY and carry the clip's own size (his rule, 2026-09-24).
  return keepCueSilence(score, () => pasteEventsBody(score, clip, target))
}

function pasteEventsBody(
  score: Score,
  clip: Clip,
  target: ClipTarget,
): string[] {
  const { measure: targetMeasure, beat: targetBeat, voice: targetVoice } = target
  const targetStaff = target.staff ?? 0
  const { lanes: clipLanes, spanBeats } = clip
  const clipDynamics = clip.dynamics ?? []
  const clipSlurs = clip.slurs ?? []
  const clipTrills = clip.trills ?? []
  const clipHairpins = clip.hairpins ?? []
  const clipOttavas = clip.ottavas ?? []
  const clipPedals = clip.pedals ?? []
  const clipTempos = clip.tempos ?? []
  const clipGlyphMarks = clip.glyphMarks ?? []
  const clipTechniques = clip.techniques ?? []
  const clipSpaces = clip.spaces ?? []
  const ordered = [...score.measures].sort((a, b) => a.number - b.number)
  const fromIdx = ordered.findIndex((m) => m.number === targetMeasure)
  if (fromIdx === -1) return []

  // Region [targetMeasure..endIdx]; bounded if a later explicit change pins the end.
  let bounded = false
  let endIdx = fromIdx
  for (let i = fromIdx + 1; i < ordered.length; i++) {
    if (ordered[i].timeSignatureChange) { bounded = true; break }
    endIdx = i
  }
  const regionMeasures = ordered.slice(fromIdx, endIdx + 1)
  const ts = regionMeasures[0].timeSignature

  // The paste window, as offsets from the region start (= targetMeasure start).
  const pasteStart = targetBeat
  const pasteEnd = fracAdd(pasteStart, spanBeats)

  const boundary = captureBoundaryTies(score, regionMeasures)
  const slurState = captureSlurs(score, regionMeasures)
  const trillState = captureTrills(score, regionMeasures)
  const glissState = captureRegionGlissandi(score, regionMeasures)
  const anchors = captureBeatAnchors(score, regionMeasures)
  // Preserve the destination's own rest shifts across the rebar (those outside the paste
  // window survive; ones whose rest the paste overwrites are dropped). The clip's shifts
  // are stamped ON TOP afterwards (last wins) — see §6.5 threading.
  const restShifts = captureRestShifts(score, regionMeasures)
  // Same for the destination's authored leading spaces; the clip's are stamped on top below.
  const leadingSpaces = captureLeadingSpaces(score, regionMeasures)
  // And the destination's own note offsets (client #12); the clip's land on top afterwards.
  const noteOffsets = captureNoteOffsets(score, regionMeasures)
  // Two-note tremolos travel by POSITION across the re-tile, and must be captured for the same
  // reason as the offsets above: the relay cannot carry the relation, so anything not snapshotted
  // here is silently un-paired by the rebuild.
  const tremoloPairs = captureTremoloPairs(regionMeasures)
  // The destination's STAMPED full-bar rests — kept outside the paste window, replaced inside it on
  // the lanes the paste writes (docs/plans/voice-measure-rest-plan.md P1).
  const stampedSilence = captureStampedSilence(regionMeasures)

  const staffIndices = (score.staves ?? []).length > 0
    ? (score.staves ?? []).map((_, i) => i)
    : [0]
  const staffCount = staffIndices.length

  // Re-voicing contract (decision (a)): a clip with exactly ONE distinct voice (across all its
  // staff lanes) drops into the paste target voice (so copy voice 1 → paste into voice 2 works);
  // a multi-voice clip preserves each event's original voice.
  const singleVoice = new Set(clipLanes.map((l) => l.voice)).size === 1

  // Map each RELATIVE-staff lane onto an ABSOLUTE staff: `absStaff = targetStaff + lane.staff`,
  // clamped to the score's staff count. Lanes past the bottom staff are DROPPED + warned — a
  // paste never creates or reorders staves (decision: clamp+warn). `destByStaff[absStaff]` maps
  // that staff's destination voice → the clip events that overwrite its paste window.
  const destByStaff = new Map<number, Map<number, RebarEvent[]>>()
  for (const lane of clipLanes) {
    const absStaff = targetStaff + lane.staff
    if (absStaff < 0 || absStaff >= staffCount) {
      console.warn(`[Paste] clip lane relStaff ${lane.staff} → staff ${absStaff} out of range [0,${staffCount}); dropped`)
      continue
    }
    const destVoice = singleVoice ? targetVoice : lane.voice
    if (!destByStaff.has(absStaff)) destByStaff.set(absStaff, new Map())
    destByStaff.get(absStaff)!.set(destVoice, lane.events)
  }

  // Overwrite semantics for dynamics (Phase 2): a captured destination dynamic that falls inside
  // the paste window ON A DESTINATION (staff, voice) lane is dropped here so the clip's dynamics
  // replace it (rather than stacking). Dynamics outside the window, or on passthrough lanes,
  // survive via the normal restoreBeatAnchors path below.
  // Hairpins take the same rule, keyed on where the wedge STARTS: a destination hairpin starting
  // inside the paste window on a destination lane is replaced by the clip's, and one starting
  // outside it survives even if it runs THROUGH the window — its extent is a count of music, and
  // the paste does not change how much music the region holds.
  // ⭐ Ottavas take the same rule with the VOICE test dropped, because they have no voice: a
  // destination octave line starting inside the paste window on a destination STAFF is replaced by
  // the clip's, whichever voices the paste actually landed in. Anything narrower would let a paste
  // into voice 2 leave a stale 8va governing the notes it just overwrote.
  // ⭐ The user's SYMBOLS take the dynamics' (staff, voice) rule: a symbol belongs to an event, and a
  // destination event the paste overwrote takes its symbols with it — the clip brings its own. Technique text
  // likewise (docs/plans/technique-text-plan.md T4c).
  const survivingAnchors = anchors.filter((a) => {
    if (a.kind !== 'dynamic' && a.kind !== 'hairpin' && a.kind !== 'ottava' && a.kind !== 'pedal' && a.kind !== 'glyphMark' && a.kind !== 'techniqueText') return true
    const inWindow = fracGte(a.absBeat, pasteStart) && fracLt(a.absBeat, pasteEnd)
    if (!inWindow) return true
    if (a.kind === 'ottava') return !destByStaff.has(staffIndexOfId(score, a.ottava.staffId))
    // ⭐ Pedals take the ottava's voice-less rule, and it is the same argument one degree stronger:
    // a destination pedal starting inside the paste window on a destination STAFF is replaced,
    // whichever voices the paste landed in. Anything narrower would leave a stale `Ped.` HOLDING —
    // sustaining, audibly — notes the paste has just overwritten.
    if (a.kind === 'pedal') return !destByStaff.has(staffIndexOfId(score, a.pedal.staffId))
    const lane = a.kind === 'dynamic' ? a.dyn : a.kind === 'glyphMark' || a.kind === 'techniqueText' ? a.mark : a.hairpin
    const dv = destByStaff.get(staffIndexOfId(score, lane.staffId))
    return !dv || !dv.has(voiceOf(lane))
  })

  const meter = getMeterInfo(ts)
  const targetBars = regionMeasures.length

  // Paste runs one lane per (STAFF, voice), exactly like rebar: each staff is an independent
  // stream on the shared bar spine. Only a DESTINATION staff's destination voices get their paste
  // window overwritten by the clip; every other (staff, voice) is passed through verbatim.
  // Narrowing each measure to the staff first (staffMeasureView) means flattenRegion sees only
  // that staff's slots — otherwise the clip drops onto staff 0 AND materializeRegion's clear-all
  // wipes the other staves' content (the "paste deletes the copied staff" bug).
  const lanes: Array<{ staff: number; voice: number; plan: BarPlan[] }> = []
  let maxBars = targetBars
  for (const staff of staffIndices) {
    const staffId = staffIdAtIndex(score, staff)
    const narrowed = regionMeasures.map((m) => staffMeasureView(m, staffId, score))
    const destVoices = destByStaff.get(staff)

    // Voice 0 is always re-laid so a grown region keeps its rest spine. On a destination staff we
    // also re-lay the clip's destination voices (they may not exist there yet).
    const voices = new Set<number>([0])
    for (const nm of narrowed) for (const s of nm.slots) voices.add(voiceOf(s))
    if (destVoices) for (const dv of destVoices.keys()) voices.add(dv)

    for (const v of voices) {
      const existing = flattenRegion(narrowed, v as 0 | 1 | 2 | 3)
      const clip = destVoices?.get(v)
      let events: RebarEvent[]
      if (clip) {
        // Overwrite: keep existing events wholly outside the paste window; anything
        // overlapping it is replaced by the (shifted) clip, with rest-fill covering
        // any remainder.
        const kept = existing.filter((e) => {
          const end = fracAdd(e.offset, e.duration)
          return fracCompare(end, pasteStart) <= 0 || fracGte(e.offset, pasteEnd)
        })
        const shifted = freshClipLyrics(clip).map((e, i) => ({
          ...e, offset: fracAdd(e.offset, pasteStart),
          // Its two ends meet music they were never tied to.
          ...(i === 0 && { tiedBack: undefined }), ...(i === clip.length - 1 && { tiedOn: undefined }),
        }))
        events = [...kept, ...shifted].sort((a, b) => fracCompare(a.offset, b.offset))
      } else {
        // Passthrough (same meter — barlines don't move, growth only appends a tail
        // this lane ignores). This is what keeps the non-target staves intact.
        events = existing
      }
      // ⭐ 'faithful': a paste puts music BACK, it does not re-shape it — so the authored figures
      // stand, and anything the relay has to invent is reported rather than done quietly. ⚠️ This
      // lane may be untouched destination music passed through, which needs the promise just as
      // much: a paste into bar 4 must not re-spell bar 5.
      const p = relayEvents(events, meter, {
        targetBars, bounded, respell: 'faithful',
        onImprovised: ({ offset, reason }) =>
          dbg(`[paste] respelled staff ${staff} voice ${v} at beat ${offset.num}/${offset.den} — ${reason}`),
      })
      lanes.push({ staff, voice: v, plan: p })
      if (p.length > maxBars) maxBars = p.length
    }
  }

  const regionNumbers = regionMeasures.map((m) => m.number)
  for (let i = targetBars; i < maxBars; i++) {
    regionNumbers.push(addMeasure(score, ts).number)
  }

  const created = materializeRegion(score, regionNumbers, lanes)
  restoreStampedSilence(
    score, regionNumbers.map(n => getMeasure(score, n)).filter((m): m is Measure => !!m), stampedSilence,
    { from: pasteStart, to: pasteEnd, wrote: (staffId, voice) => !!destByStaff.get(staffIndexOfId(score, staffId))?.has(voice) },
  )
  // …and the CLIP's own stamped silences, re-based by the paste start onto the lane each landed in
  // (relative → absolute staff, a single-voice clip re-voiced) — the mapping the rest shifts use below.
  restoreStampedSilence(
    score, regionNumbers.map(n => getMeasure(score, n)).filter((m): m is Measure => !!m),
    clipLanes.flatMap(({ staff, voice, stampedSilence }) => {
      const absStaff = targetStaff + staff
      if (absStaff < 0 || absStaff >= staffCount) return []
      const staffId = keyStaffId(score, absStaff)
      const destVoice = singleVoice ? targetVoice : voice
      return (stampedSilence ?? []).map(s => ({
        staffId, voice: destVoice, from: fracAdd(pasteStart, s.from), to: fracAdd(pasteStart, s.to),
      }))
    }),
  )
  restoreBoundaryTies(score, targetMeasure, regionNumbers[regionNumbers.length - 1], boundary)
  repairDanglingTies(score)
  restoreSlurs(score, regionNumbers, slurState)
  repairDanglingSlurs(score)
  restoreTrills(score, regionNumbers, trillState)
  repairDanglingTrills(score)
  restoreGlissandi(score, glissState, capturedEndResolver(score, regionNumbers))
  // Re-anchor the clip's own slurs onto the freshly-pasted notes (Phase 3), mapping rel→abs
  // staff (drop overflow) + re-voicing single-voice clips — the slur analogue of clip dynamics.
  restoreClipSlurs(score, regionNumbers, clipSlurs, targetStaff, targetVoice, singleVoice, pasteStart, staffCount)
  // …and the clip's own trills, on the same staff-aware lookup (docs/plans/trill-plan.md §2.3).
  restoreClipTrills(score, regionNumbers, clipTrills, targetStaff, targetVoice, singleVoice, pasteStart, staffCount)
  restoreClipGlissandi(score, regionNumbers, clip.glissandi ?? [], { targetStaff, targetVoice, singleVoice, pasteStart, staffCount })
  restoreBeatAnchors(score, regionNumbers, survivingAnchors)
  // Re-anchor the clip's own dynamics on top (Phase 2): re-base each clip-relative offset by the
  // paste start, map the RELATIVE staff onto an absolute one (clamped — drop overflow lanes), and
  // re-voice a single-voice clip into the target voice (mirroring the destVoices rule). Routed
  // through the same restoreBeatAnchors path the destination's dynamics use.
  const clipAnchors: CapturedAnchor[] = []
  for (const cd of clipDynamics) {
    const absStaff = targetStaff + cd.staff
    if (absStaff < 0 || absStaff >= staffCount) continue // overflow — already warned for its lane
    const staffId = staffIdAtIndex(score, absStaff)
    const dyn: Dynamic = {
      id: uuidv4(),
      beat: fracCreate(0, 1), // restoreBeatAnchors overwrites this from absBeat
      text: cd.text,
      // ⛔⭐ **A mark's SCOPE is never re-voiced by a paste** — it travels verbatim, absence included
      // (his call, 2026-08-19). The single-voice re-voicing beside it is for NOTES, which are IN a
      // stream; a dynamic only says which stream gets louder, and dropping the clip somewhere else
      // does not change that any more than it changes the mark's text.
      ...(cd.voice === undefined ? {} : { voice: cd.voice as 0 | 1 | 2 | 3 }),
      ...(cd.placement !== undefined ? { placement: cd.placement } : {}),
      ...(staffId !== undefined ? { staffId } : {}),
    }
    clipAnchors.push({ kind: 'dynamic', absBeat: fracAdd(pasteStart, cd.offset), dyn, ...(cd.engraving?.length ? { overrides: cd.engraving } : {}) })
  }
  // The clip's hairpins ride the identical road — re-based start, rel→abs staff, single-voice
  // re-voicing — with `length` copied through: it is an amount of music, not an address, so the
  // paste position cannot change it. (Only fully-enclosed hairpins are ever in the clip, so a
  // pasted wedge cannot run past the material that came with it.)
  for (const ch of clipHairpins) {
    const absStaff = targetStaff + ch.staff
    if (absStaff < 0 || absStaff >= staffCount) continue // overflow — already warned for its lane
    const staffId = staffIdAtIndex(score, absStaff)
    const hairpin: Hairpin = {
      id: uuidv4(),
      type: ch.type,
      beat: fracCreate(0, 1), // restoreBeatAnchors overwrites this from absBeat
      length: ch.length,
      // Same ⛔ as the dynamic above: the wedge's scope travels verbatim, unscoped included.
      ...(ch.voice === undefined ? {} : { voice: ch.voice as 0 | 1 | 2 | 3 }),
      ...(ch.placement !== undefined ? { placement: ch.placement } : {}),
      ...(staffId !== undefined ? { staffId } : {}),
    }
    // ⭐ …and whatever the wedge carried travels with it: its end nudges and its mouth, re-stamped
    // under the new id on the way in ({@link stampOverrides}). His rule, 2026-08-20 — a passage
    // copied to be repeated must not need the shaping done again.
    clipAnchors.push({
      kind: 'hairpin', absBeat: fracAdd(pasteStart, ch.offset), hairpin,
      ...(ch.engraving?.length ? { overrides: ch.engraving } : {}),
    })
  }
  // The clip's octave lines take the same road minus the re-voicing, since an ottava has no voice
  // to re-voice. `length` copies through for the hairpin's reason (an amount of music, not an
  // address), and only fully-enclosed ottavas are ever in a clip — so a pasted bracket cannot run
  // past the material that came with it and transpose music the copy never covered.
  for (const co of clipOttavas) {
    const absStaff = targetStaff + co.staff
    if (absStaff < 0 || absStaff >= staffCount) continue // overflow — already warned for its lane
    const staffId = staffIdAtIndex(score, absStaff)
    const ottava: Ottava = {
      id: uuidv4(),
      beat: fracCreate(0, 1), // restoreBeatAnchors overwrites this from absBeat
      length: co.length,
      shift: co.shift,
      ...(staffId !== undefined ? { staffId } : {}),
    }
    clipAnchors.push({
      kind: 'ottava', absBeat: fracAdd(pasteStart, co.offset), ottava,
      ...(co.engraving?.length ? { overrides: co.engraving } : {}),
    })
  }
  // The clip's sustain pedals take the ottava's road exactly — no re-voicing (a pedal has no voice),
  // `length` copied through as an amount of music, and only fully-enclosed pedals are ever in a clip,
  // so a pasted press always arrives with the lift that ends it and cannot hold down music the copy
  // never covered.
  for (const cp of clipPedals) {
    const absStaff = targetStaff + cp.staff
    if (absStaff < 0 || absStaff >= staffCount) continue // overflow — already warned for its lane
    const staffId = staffIdAtIndex(score, absStaff)
    const pedal: Pedal = {
      id: uuidv4(),
      beat: fracCreate(0, 1), // restoreBeatAnchors overwrites this from absBeat
      length: cp.length,
      ...(staffId !== undefined ? { staffId } : {}),
    }
    clipAnchors.push({
      kind: 'pedal', absBeat: fracAdd(pasteStart, cp.offset), pedal,
      ...(cp.engraving?.length ? { overrides: cp.engraving } : {}),
    })
  }
  // ⭐ The clip's TEMPO MARKS are the simplest of the family: a tempo mark is SYSTEM-level, so
  // there is no relative staff to map, no voice to re-voice, and no overflow lane to drop — the
  // re-based offset is the whole of it. `restoreBeatAnchors` already knows the kind (it is how the
  // DESTINATION's marks survive a rebar), including the one-per-beat rule it enforces there.
  for (const ct of clipTempos) {
    const mark: TempoMark = {
      id: uuidv4(),
      beat: fracCreate(0, 1), // restoreBeatAnchors overwrites this from absBeat
      ...(ct.text !== undefined ? { text: ct.text } : {}),
      ...(ct.unit !== undefined ? { unit: ct.unit } : {}),
      ...(ct.dots !== undefined ? { dots: ct.dots } : {}),
      ...(ct.bpm !== undefined ? { bpm: ct.bpm } : {}),
    }
    clipAnchors.push({
      kind: 'tempo', absBeat: fracAdd(pasteStart, ct.offset), mark,
      ...(ct.engraving?.length ? { overrides: ct.engraving } : {}),
    })
  }
  // …and the user's symbols (docs/plans/symbol-plan.md P5): the dynamics' road, with ONE difference —
  // a symbol belongs to an EVENT in a stream, so a single-voice clip re-voices it into the target
  // voice exactly as it re-voices the notes it stood on.
  for (const cg of clipGlyphMarks) {
    const absStaff = targetStaff + cg.staff
    if (absStaff < 0 || absStaff >= staffCount) continue // overflow — already warned for its lane
    const staffId = staffIdAtIndex(score, absStaff)
    const voice = (singleVoice ? targetVoice : cg.voice) as 0 | 1 | 2 | 3
    const mark: GlyphMark = {
      id: uuidv4(),
      glyph: cg.glyph,
      beat: fracCreate(0, 1), // restoreBeatAnchors overwrites this from absBeat
      ...(voice ? { voice } : {}),
      ...(cg.placement !== undefined ? { placement: cg.placement } : {}),
      ...(staffId !== undefined ? { staffId } : {}),
    }
    clipAnchors.push({
      kind: 'glyphMark', absBeat: fracAdd(pasteStart, cg.offset), mark,
      ...(cg.engraving?.length ? { overrides: cg.engraving } : {}),
    })
  }
  // …and technique text (docs/plans/technique-text-plan.md T4c), on the symbols' terms exactly.
  for (const ct of clipTechniques) {
    const absStaff = targetStaff + ct.staff
    if (absStaff < 0 || absStaff >= staffCount) continue
    const staffId = staffIdAtIndex(score, absStaff)
    const voice = (singleVoice ? targetVoice : ct.voice) as 0 | 1 | 2 | 3
    const mark: TechniqueText = {
      id: uuidv4(),
      text: ct.text,
      beat: fracCreate(0, 1), // restoreBeatAnchors overwrites this from absBeat
      ...(voice ? { voice } : {}),
      ...(ct.placement !== undefined ? { placement: ct.placement } : {}),
      ...(staffId !== undefined ? { staffId } : {}),
    }
    clipAnchors.push({
      kind: 'techniqueText', absBeat: fracAdd(pasteStart, ct.offset), mark,
      ...(ct.engraving?.length ? { overrides: ct.engraving } : {}),
    })
  }
  restoreBeatAnchors(score, regionNumbers, clipAnchors)
  // Re-stamp the destination's own rest shifts; the clip's shifts are applied after this,
  // so they win on any position collision.
  restoreRestShifts(score, regionNumbers, restShifts)
  // The destination's own leading spaces, likewise — the clip's land on top further down.
  restoreLeadingSpaces(score, regionNumbers, leadingSpaces)
  // The destination's own note offsets, likewise — the clip's are stamped on top further down.
  restoreNoteOffsets(score, regionNumbers, noteOffsets)
  restoreTremoloPairs(score, regionNumbers, tremoloPairs)

  // Apply the clip's rest shifts at the paste window: re-base each clip-relative offset by
  // the paste start, and re-voice a single-voice clip into the target voice (mirroring the
  // destVoices rule above). restoreRestShifts drops any whose rest the paste didn't produce.
  // Rest overrides are position-keyed by (measure, staffId, voice, beat). The clip lane's
  // RELATIVE staff maps onto an absolute destination staff the same way clef/dynamic content
  // does (`absStaff = targetStaff + lane.staff`), so a multi-staff clip's shifts land on the
  // right staff rather than collapsing onto staff 0. `keyStaffId` gives the absent-for-staff-0
  // id that matches the destination rest slot's own `staffId`.
  const clipCaptured: CapturedRestShift[] = []
  for (const { staff, voice, restShifts } of clipLanes) {
    const destVoice = singleVoice ? targetVoice : voice
    const destStaffId = keyStaffId(score, targetStaff + staff)
    for (const rs of restShifts ?? []) {
      clipCaptured.push({ voice: destVoice, staffId: destStaffId, absBeat: fracAdd(pasteStart, rs.offset), steps: rs.steps, hidden: false })
    }
  }
  // The clip's hidden rests travel the same way (client #6). A hidden rest may carry no
  // shift, so it arrives as its own captured entry (steps 0, hidden true).
  for (const { staff, voice, restHidden } of clipLanes) {
    const destVoice = singleVoice ? targetVoice : voice
    const destStaffId = keyStaffId(score, targetStaff + staff)
    for (const rh of restHidden ?? []) {
      clipCaptured.push({ voice: destVoice, staffId: destStaffId, absBeat: fracAdd(pasteStart, rh.offset), steps: 0, hidden: true })
    }
  }
  restoreRestShifts(score, regionNumbers, clipCaptured)

  // The clip's authored spaces (client #10) travel the same way, and are the simplest of the lot:
  // a space carries no voice and no staff, so re-basing its offset by the paste start is the whole
  // of the mapping — there is nothing to re-voice and nothing to re-staff. Stamped after the
  // destination's, so the clip wins where both spaced the same column.
  restoreLeadingSpaces(
    score, regionNumbers,
    clipSpaces.map((cs) => ({ absBeat: fracAdd(pasteStart, cs.offset), space: cs.space })),
  )

  // The clip's note offsets (client #12) travel like its rest shifts: re-base each clip-relative
  // offset by the paste start, map the RELATIVE staff onto an absolute one (`keyStaffId` for the
  // absent-for-staff-0 id), and re-voice a single-voice clip into the target voice. restoreNoteOffsets
  // drops any whose slot the paste didn't produce, and stamps on top of the destination's (last wins).
  const clipCapturedOffsets: CapturedNoteOffset[] = []
  for (const { staff, voice, noteOffsets: offsets } of clipLanes) {
    const destVoice = singleVoice ? targetVoice : voice
    const destStaffId = keyStaffId(score, targetStaff + staff)
    for (const no of offsets ?? []) {
      clipCapturedOffsets.push({ voice: destVoice, staffId: destStaffId, absBeat: fracAdd(pasteStart, no.offset), x: no.x, member: no.member })
    }
  }
  restoreNoteOffsets(score, regionNumbers, clipCapturedOffsets)

  // ⭐ The clip's TWO-NOTE TREMOLOS, re-based and re-voiced exactly like its note offsets — "I should
  // be able to paste what I copied". They travel outside `events` on purpose (see
  // `ClipLane.tremoloPairs`): the relay must keep dropping the relation, because a split event
  // hands its marks to every piece, while a copy that carries BOTH notes can simply reproduce it.
  //
  // ⚠️ RE-VALIDATED against the tiling that actually arrived, never trusted. The paste may land the
  // pair against a different meter, split it across a barline, or drop the partner off the end of the
  // region — all of which make it no longer a pair, and `pairIsValid` is the one predicate that says
  // so. A mark that does not survive the landing is simply not applied.
  const clipPairs: CapturedTremoloPair[] = []
  for (const { staff, voice, tremoloPairs } of clipLanes) {
    const destVoice = singleVoice ? targetVoice : voice
    const destStaffId = keyStaffId(score, targetStaff + staff)
    for (const tp of tremoloPairs ?? []) {
      clipPairs.push({ voice: destVoice, staffId: destStaffId, absBeat: fracAdd(pasteStart, tp.offset), style: tp.style })
    }
  }
  restoreTremoloPairs(score, regionNumbers, clipPairs)

  // Collect the ids of notes whose absolute offset falls inside the paste window.
  const startOfMeasure = new Map<number, Fraction>()
  let base = fracCreate(0, 1)
  for (const num of regionNumbers) {
    startOfMeasure.set(num, base)
    const m = getMeasure(score, num)
    base = fracAdd(base, m ? measureCapacityFrac(m) : fracCreate(0, 1))
  }
  const pastedIds: string[] = []
  for (const { chord } of created) {
    // Only the pasted notes: a destination staff's destination voices (passthrough lanes on
    // other staves can share a voice number, so scope by staff too).
    const dv = destByStaff.get(staffIndexOfId(score, chord.staffId))
    if (!dv || !dv.has(voiceOf(chord))) continue
    const mStart = startOfMeasure.get(chord.measure)
    if (!mStart) continue
    const absOffset = fracAdd(mStart, chord.beat)
    if (fracGte(absOffset, pasteStart) && fracLt(absOffset, pasteEnd)) {
      // ⭐ `chordStoredPitches`, not `chord.notes`: this list is not a report, it is the SELECTION —
      // `ClipboardController.placeAt` feeds it straight to `selectNotes`. Pasting a fan and being
      // left holding only its owner was this walk, not the selection.
      for (const np of chordStoredPitches(chord)) pastedIds.push(np.id)
      // …and its GRACES, which are heads you can click too (docs/plans/grace-notes-plan.md §7).
      for (const np of gracePitchesOf(chord)) pastedIds.push(np.id)
      // …and its BRACKETED graces — clickable since bracketed-grace-plan P2b.
      for (const np of bracketedPitchesOf(chord)) pastedIds.push(np.id)
    }
  }
  return pastedIds
}

// ==================== Region walk helpers ====================

/**
 * Walk a run of measures accumulating each one's capacity, invoking `visit` with the
 * absolute beat at which each STARTS (region beat 0 = the first measure's downbeat) and
 * its capacity. The ONE capacity accumulation the rebar capture passes share — capture
 * turns `start` into absolute offsets; {@link regionRanges} turns it into a lookup table.
 */
function forEachRegionMeasure(
  measures: Measure[],
  visit: (measure: Measure, start: Fraction, cap: Fraction) => void,
): void {
  let base = fracCreate(0, 1)
  for (const m of measures) {
    const cap = measureCapacityFrac(m)
    visit(m, base, cap)
    base = fracAdd(base, cap)
  }
}

/**
 * The region's measures (resolved from their numbers), each tagged with its absolute start
 * beat and capacity — the table {@link restoreBeatAnchors} / {@link restoreRestShifts} search
 * to place a captured offset back into the rebar'd bars. Missing numbers are skipped.
 */
function regionRanges(score: Score, regionNumbers: number[]): Array<{ measure: Measure; start: Fraction; cap: Fraction }> {
  const measures = regionNumbers
    .map((n) => getMeasure(score, n))
    .filter((m): m is Measure => m !== undefined)
  const ranges: Array<{ measure: Measure; start: Fraction; cap: Fraction }> = []
  forEachRegionMeasure(measures, (measure, start, cap) => ranges.push({ measure, start, cap }))
  return ranges
}

/** Which range an absolute offset lands in (the bar whose [start, start+cap) contains it);
 *  an offset past the region is clamped to the last bar. Assumes `ranges` is non-empty. */
function rangeForOffset(
  ranges: Array<{ measure: Measure; start: Fraction; cap: Fraction }>,
  absBeat: Fraction,
): { measure: Measure; start: Fraction; cap: Fraction } {
  for (const r of ranges) {
    if (fracGte(absBeat, r.start) && fracLt(absBeat, fracAdd(r.start, r.cap))) return r
  }
  return ranges[ranges.length - 1]
}

// ==================== Capture / restore: beat anchors ====================

/**
 * Capture each region clef change / dynamic / tempo mark by its ABSOLUTE beat offset from the
 * region start (cumulative measure capacities + the item's in-measure beat),
 * measured with the measures' CURRENT (pre-rebar) capacities. Mirrors how
 * {@link captureBoundaryTies} snapshots state before ids/bars are regenerated.
 * The originals are wiped by {@link clearMeasureForRebar}; {@link restoreBeatAnchors}
 * re-creates them (fresh ids) at the position each offset maps to afterwards.
 */
function captureBeatAnchors(score: Score, regionMeasures: Measure[]): CapturedAnchor[] {
  const out: CapturedAnchor[] = []
  forEachRegionMeasure(regionMeasures, (m, base) => {
    for (const c of m.clefs ?? []) {
      out.push({ kind: 'clef', absBeat: fracAdd(base, c.beat), clef: c.clef, staffId: c.staffId })
    }
    for (const d of m.dynamics ?? []) {
      out.push({ kind: 'dynamic', absBeat: fracAdd(base, d.beat), dyn: d, ...takeOverrides(score, d.id) })
    }
    // Tempo marks are beat-anchored too, so a meter change would silently DELETE them
    // (clearMeasureForRebar drops the array) unless they ride this seam. They carry no
    // staff/voice — a tempo mark is system-level — so the offset is the whole key.
    for (const t of m.tempos ?? []) {
      out.push({ kind: 'tempo', absBeat: fracAdd(base, t.beat), mark: t, ...takeOverrides(score, t.id) })
    }
    // Hairpins ride the same seam as the dynamics above, for the same reason and with one extra:
    // clearMeasureForRebar deletes the array, so anything not captured here is gone. The wedge's
    // `length` travels verbatim (see the CapturedAnchor comment).
    for (const h of m.hairpins ?? []) {
      out.push({ kind: 'hairpin', absBeat: fracAdd(base, h.beat), hairpin: h, ...takeOverrides(score, h.id) })
    }
    // Octave lines ride it too, and the cost of missing this loop is the loudest on the seam: an
    // ottava dropped by a meter change does not merely disappear from the page, it silently
    // transposes the passage back an octave.
    for (const o of m.ottavas ?? []) {
      out.push({ kind: 'ottava', absBeat: fracAdd(base, o.beat), ottava: o, ...takeOverrides(score, o.id) })
    }
    // Sustain pedals, on the same terms — and clearMeasureForRebar deletes their array too, so a
    // pedal missing from this loop is gone rather than stale. What that costs is heard as well as
    // seen: the notes it held stop ringing.
    for (const p of m.pedals ?? []) {
      out.push({ kind: 'pedal', absBeat: fracAdd(base, p.beat), pedal: p, ...takeOverrides(score, p.id) })
    }
    // Glyph marks (the user's symbols) — beat-anchored, so on this seam or gone: clearMeasureForRebar
    // deletes their array. Captured in stored order, so marks sharing a beat come back in the order
    // they were added — which is their stack.
    for (const g of m.glyphMarks ?? []) {
      out.push({ kind: 'glyphMark', absBeat: fracAdd(base, g.beat), mark: g, ...takeOverrides(score, g.id) })
    }
    // Technique text — the symbols' terms: clearMeasureForRebar deletes the array, so on this seam or gone.
    for (const t of m.techniques ?? []) {
      out.push({ kind: 'techniqueText', absBeat: fracAdd(base, t.beat), mark: t, ...takeOverrides(score, t.id) })
    }
  })
  return out
}

/**
 * ⭐⭐ **EVERY OVERRIDE A MARK CARRIES, taken off its OLD id** — the seam that keeps hand work alive
 * across a rebar and a paste, for every kind at once.
 *
 * 🚨 **The id is regenerated on the way back in** ({@link restoreBeatAnchors} mints a fresh uuid for
 * each mark), so an id-keyed override orphans unless it rides here: the JSON keeps a dead entry and
 * the mark comes back at its default. That was found for the dynamic on 2026-07-19 and for the tempo
 * mark on 2026-08-19, each time as a bespoke `offset` field — ⛔ and a bespoke field per kind is why
 * the hairpin's three overrides (two end nudges and the mouth) still orphaned in 2026-08-20, four
 * days after they shipped.
 *
 * ⭐ **So it is not per kind.** `score.engravingOverrides[id]` is already a LIST of whatever that
 * element carries, so this takes the list, clears the old key, and hands it back to be re-stamped —
 * and a mark kind that grows a fourth override needs no change anywhere on this seam.
 *
 * ⛔ **The POSITION-keyed overrides are not here** (a rest's shift, the note spacing of a bar): they
 * are keyed by `{measureId}:…` rather than by a mark's id, and they ride `captureRestShifts` — the
 * twin — because what they are about is a PLACE in the destination, not a thing that travelled.
 */
function takeOverrides(score: Score, id: string): { overrides?: EngravingOverride[] } {
  const held = score.engravingOverrides?.[id]
  if (!held?.length) return {}
  const overrides = held.map(o => ({ ...o }))
  clearEngravingOverride(score, id)
  return { overrides }
}

/** Put a captured mark's overrides back, under the id it has NOW — {@link takeOverrides}' other
 *  half, and the reason a mark keeps its hand work across a rebar or a paste. */
function stampOverrides(score: Score, id: string, overrides?: EngravingOverride[]): void {
  for (const override of overrides ?? []) setEngravingOverride(score, id, override)
}

/**
 * Re-anchor captured clef changes / dynamics / tempo marks into the rebar’d region: walk the
 * new bars accumulating their capacities, find which measure each absolute offset
 * now lands in, and re-create the annotation there at the local beat. An offset
 * past the (defensively) rebuilt region is clamped to the last bar. A collision
 * at the same beat (+ voice, for dynamics) is overwritten — last wins.
 */
function restoreBeatAnchors(score: Score, regionNumbers: number[], anchors: CapturedAnchor[]): void {
  if (anchors.length === 0) return

  const ranges = regionRanges(score, regionNumbers)
  if (ranges.length === 0) return

  for (const a of anchors) {
    const target = rangeForOffset(ranges, a.absBeat)
    let beat = fracSub(a.absBeat, target.start)
    if (fracLt(beat, fracCreate(0, 1))) beat = fracCreate(0, 1)
    if (fracGte(beat, target.cap)) beat = target.cap // clamp into the bar (defensive)
    const m = target.measure

    if (a.kind === 'clef') {
      if (!m.clefs) m.clefs = []
      // Dedupe within the SAME staff only — a staff-0 and staff-1 clef change may share a beat.
      const dup = m.clefs.findIndex((c) => fracCompare(c.beat, beat) === 0 && matchesStaff(c.staffId, a.staffId, score))
      if (dup !== -1) m.clefs.splice(dup, 1)
      m.clefs.push({ id: uuidv4(), beat, clef: a.clef, ...(a.staffId !== undefined ? { staffId: a.staffId } : {}) })
      m.clefs.sort((x, y) => fracCompare(x.beat, y.beat))
    } else if (a.kind === 'tempo') {
      // Tempo takes the CLEF rule, not the dynamics rule: at most one mark per beat, last
      // wins. Two tempo marks on one beat is not a thing (docs/plans/tempo-marks-plan.md §4).
      if (!m.tempos) m.tempos = []
      const dup = m.tempos.findIndex((t) => fracCompare(t.beat, beat) === 0)
      if (dup !== -1) m.tempos.splice(dup, 1)
      const tempoId = uuidv4()
      m.tempos.push({ ...a.mark, id: tempoId, beat })
      m.tempos.sort((x, y) => fracCompare(x.beat, y.beat))
      stampOverrides(score, tempoId, a.overrides)
    } else if (a.kind === 'hairpin') {
      // Hairpins take the DYNAMICS rule, not the clef one: they may stack at a beat, so no dedupe.
      // Only the start moves — `length` is carried through untouched.
      //
      // ⚠️ The id is regenerated here, exactly as a dynamic's is — so the wedge's three overrides
      // (both end nudges and the hand-set mouth) ride {@link takeOverrides} and are re-stamped
      // below. 🚨 That comment used to say "nothing writes one today"; the wedge grew them on
      // 2026-08-17 and they orphaned on every rebar until 2026-08-20.
      if (!m.hairpins) m.hairpins = []
      const hairpinId = uuidv4()
      m.hairpins.push({ ...a.hairpin, id: hairpinId, beat })
      m.hairpins.sort((x, y) => fracCompare(x.beat, y.beat))
      stampOverrides(score, hairpinId, a.overrides)
    } else if (a.kind === 'ottava') {
      // ⭐ Ottavas take the CLEF rule, not the hairpin one that stands two branches up: at most one
      // per (beat, STAFF), last wins. Two wedges at a beat are two readable marks; two octave
      // shifts governing one staff from one beat is a contradiction nothing downstream can resolve
      // — `soundingShiftAt` would have to pick, and it would pick by array order.
      // ⚠️ Dedupe within the SAME staff only, exactly as the clef branch does: a staff-0 and a
      // staff-1 octave line may share a beat and mean different things.
      if (!m.ottavas) m.ottavas = []
      const dup = m.ottavas.findIndex((o) => fracCompare(o.beat, beat) === 0 && matchesStaff(o.staffId, a.ottava.staffId, score))
      if (dup !== -1) m.ottavas.splice(dup, 1)
      // The id is regenerated here, as a hairpin's is — so whatever the bracket carries rides
      // {@link takeOverrides} with it.
      const ottavaId = uuidv4()
      m.ottavas.push({ ...a.ottava, id: ottavaId, beat })
      m.ottavas.sort((x, y) => fracCompare(x.beat, y.beat))
      stampOverrides(score, ottavaId, a.overrides)
    } else if (a.kind === 'pedal') {
      // ⭐ Pedals take the CLEF rule the branch above takes, and the reason is physical rather than
      // notational: two octave shifts on a beat are a contradiction a reader cannot resolve, two
      // pedal presses on a beat are a contradiction the PIANIST cannot perform. One damper, one
      // foot (docs/plans/pedal-plan.md §3.3).
      // ⚠️ Per STAFF, as the clef and ottava branches are — and ⛔ NOT per staff-and-voice: a pedal
      // has no voice to compare (docs/plans/pedal-plan.md §3.1).
      // ⚠️ Overlap that does NOT share a beat is left standing, exactly as `pedalOps.addPedal`
      // leaves it: a rebar re-anchors, it does not adjudicate gestures, and playback resolves
      // positionally.
      if (!m.pedals) m.pedals = []
      const dup = m.pedals.findIndex((p) => fracCompare(p.beat, beat) === 0 && matchesStaff(p.staffId, a.pedal.staffId, score))
      if (dup !== -1) m.pedals.splice(dup, 1)
      // The id is regenerated here, as a hairpin's and an ottava's are — the day anything is keyed
      // by a pedal id (a hand-moved `✻`, docs/plans/pedal-plan.md §6.3), THIS is the site that must
      // re-stamp it.
      const pedalId = uuidv4()
      m.pedals.push({ ...a.pedal, id: pedalId, beat })
      m.pedals.sort((x, y) => fracCompare(x.beat, y.beat))
      stampOverrides(score, pedalId, a.overrides)
    } else if (a.kind === 'glyphMark') {
      // Glyph marks take the DYNAMICS rule: any number may share an address, so no dedupe. Pushed in
      // capture order and re-sorted stably, so marks sharing a beat keep their stack order.
      if (!m.glyphMarks) m.glyphMarks = []
      const markId = uuidv4()
      m.glyphMarks.push({ ...a.mark, id: markId, beat })
      m.glyphMarks.sort((x, y) => fracCompare(x.beat, y.beat))
      stampOverrides(score, markId, a.overrides)
    } else if (a.kind === 'techniqueText') {
      // The glyph mark's rule: any number share an address, pushed in capture order, re-sorted stably.
      if (!m.techniques) m.techniques = []
      const markId = uuidv4()
      m.techniques.push({ ...a.mark, id: markId, beat })
      m.techniques.sort((x, y) => fracCompare(x.beat, y.beat))
      stampOverrides(score, markId, a.overrides)
    } else {
      // Dynamics may stack at one (beat, voice) — keep them all (no dedupe).
      if (!m.dynamics) m.dynamics = []
      const newId = uuidv4()
      m.dynamics.push({ ...a.dyn, id: newId, beat })
      m.dynamics.sort((x, y) => fracCompare(x.beat, y.beat))
      stampOverrides(score, newId, a.overrides)
    }
  }
}

// ==================== Capture / restore: rest shifts ====================

/**
 * Capture each region rest-shift override by its ABSOLUTE beat offset from the region
 * start (per voice), measured with the measures' CURRENT (pre-rebar) capacities, then
 * CLEAR the stored override — it is re-stamped by {@link restoreRestShifts} after the bars
 * are regenerated, or intentionally dropped if the new tiling has no rest at that offset.
 * The position-keyed twin of {@link captureBeatAnchors}. See docs/plans/rest-shift-plan.md §3.2.
 */
function captureRestShifts(score: Score, regionMeasures: Measure[]): CapturedRestShift[] {
  const out: CapturedRestShift[] = []
  forEachRegionMeasure(regionMeasures, (m, base) => {
    for (const s of m.slots) {
      if (s.type !== 'rest') continue
      const voice = voiceOf(s)
      const key = restPositionKey(m.id, voice, s.beat, s.staffId)
      // One pass captures BOTH rest engraving overrides (shift + hidden, client #5/#6) —
      // they share the position address, so they travel together. Capture when either is set.
      const steps = restShiftOverrideOf(score, key)?.steps ?? 0
      const hidden = restHiddenOf(score, key)
      if (steps === 0 && !hidden) continue
      out.push({ voice, staffId: s.staffId, absBeat: fracAdd(base, s.beat), steps, hidden })
      if (steps !== 0) clearEngravingOverride(score, key, 'restShift')
      if (hidden) clearEngravingOverride(score, key, 'restHidden')
    }
  })
  return out
}

/**
 * Re-stamp captured rest shifts into the rebar'd/pasted region: walk the new bars
 * accumulating capacities, find which measure each absolute offset now lands in, and —
 * ONLY IF a rest of that voice actually STARTS at the local beat — write the override
 * there. Unlike {@link restoreBeatAnchors} (which always re-creates the annotation at the
 * clamped beat), a rest shift is meaningless without a rest, so an offset whose rest the
 * new tiling moved/merged away is silently DROPPED (plan §4, benign). Overwrites on a
 * collision (last wins), so paste can stamp the clip's shifts on top of the destination's
 * by calling this again — the captured offsets are region-relative, so paste re-bases the
 * clip's offsets by the paste start and routes them through this same path.
 * See docs/plans/rest-shift-plan.md §3.2 / §6.4.
 */
function restoreRestShifts(score: Score, regionNumbers: number[], captured: CapturedRestShift[]): void {
  if (captured.length === 0) return

  const ranges = regionRanges(score, regionNumbers)
  if (ranges.length === 0) return

  for (const c of captured) {
    if (c.steps === 0 && !c.hidden) continue
    const target = rangeForOffset(ranges, c.absBeat)
    const beat = fracSub(c.absBeat, target.start)
    const m = target.measure
    // Stamp ONLY when a rest of this voice STARTS exactly here (plan §6.4). No accessor
    // exists post-materialise, so read the slots directly.
    const hasRest = m.slots.some(
      (s) => s.type === 'rest' && voiceOf(s) === c.voice && (s.staffId ?? undefined) === (c.staffId ?? undefined) && fracCompare(s.beat, beat) === 0,
    )
    if (!hasRest) continue
    const key = restPositionKey(m.id, c.voice, beat, c.staffId)
    // Re-stamp BOTH captured rest engraving overrides at the new position (client #5/#6).
    if (c.steps !== 0) {
      const next: RestShiftOverride = { kind: 'restShift', steps: c.steps }
      setEngravingOverride(score, key, next)
    }
    if (c.hidden) {
      const next: RestHiddenOverride = { kind: 'restHidden' }
      setEngravingOverride(score, key, next)
    }
  }
}

// ==================== Capture / restore: note offsets ====================

/**
 * Capture each region note-offset override (client #12) by its ABSOLUTE beat offset from the region
 * start plus (voice, staffId), measured with the CURRENT (pre-rebar) capacities, then CLEAR the
 * stored override — {@link restoreNoteOffsets} re-stamps it under the fresh slot id afterwards, or
 * drops it if the new tiling has no slot starting there. The slot-keyed twin of
 * {@link captureRestShifts}; it covers BOTH chords and rests, because a note offset hangs off the
 * whole slot (a chord moves as a unit). See docs/plans/note-offset-plan.md.
 */
function captureNoteOffsets(score: Score, regionMeasures: Measure[]): CapturedNoteOffset[] {
  const out: CapturedNoteOffset[] = []
  forEachRegionMeasure(regionMeasures, (m, base) => {
    for (const s of m.slots) {
      const absBeat = fracAdd(base, s.beat)
      const ov = noteOffsetOverrideOf(score, s.id)
      if (ov && ov.x !== 0) {
        out.push({ voice: voiceOf(s), staffId: s.staffId, absBeat, x: ov.x })
        clearEngravingOverride(score, s.id, 'noteOffset')
      }
      // ⭐ …and every FANNED MEMBER's own offset, at the SLOT's beat plus its index. A member has no
      // beat the tiling can hand back (it lives between the slot's column and the next), so the
      // group's own address plus a place in it is the whole address — see {@link CapturedNoteOffset}.
      if (s.type !== 'chord' || !s.fan?.members) continue
      s.fan.members.forEach((m, k) => {
        const id = m.pitches[0]?.id
        if (!id) return
        const mov = noteOffsetOverrideOf(score, id)
        if (!mov || mov.x === 0) return
        out.push({ voice: voiceOf(s), staffId: s.staffId, absBeat, x: mov.x, member: k + 1 })
        clearEngravingOverride(score, id, 'noteOffset')
      })
    }
  })
  return out
}

/**
 * Re-stamp captured note offsets into the rebar'd/pasted region: map each absolute offset to the
 * (measure, beat) it now lands on, and write the override onto whatever slot of that (voice, staff)
 * now STARTS exactly there. Unlike a rest shift this is not rest-only — a chord slot or a rest slot
 * satisfies it — but the same "no slot start → silently DROP" rule applies (a note the new tiling
 * moved/merged away loses its offset, benign; docs/plans/note-offset-plan.md deferred-travel note). Keyed
 * by the fresh slot id, so it survives the id re-mint. Overwrites on a collision (last wins), so
 * paste stamps the clip's offsets on top of the destination's by calling this again.
 *
 * ⭐ **A captured MEMBER lands on the member of the same index**, keyed by ITS fresh first pitch id —
 * and drops by the same rule, one level in: a slot that arrived without a fan, or with a shorter
 * one, has no member `k` to carry it. Neither drop is an error; both are the tiling saying the thing
 * that was offset is not there any more.
 */
function restoreNoteOffsets(score: Score, regionNumbers: number[], captured: CapturedNoteOffset[]): void {
  if (captured.length === 0) return

  const ranges = regionRanges(score, regionNumbers)
  if (ranges.length === 0) return

  for (const c of captured) {
    if (c.x === 0) continue
    const target = rangeForOffset(ranges, c.absBeat)
    const beat = fracSub(c.absBeat, target.start)
    const slot = target.measure.slots.find(
      (s) => voiceOf(s) === c.voice && (s.staffId ?? undefined) === (c.staffId ?? undefined) && fracCompare(s.beat, beat) === 0,
    )
    if (!slot) continue // the new tiling has no slot starting here → drop (benign)
    let key: string | undefined = slot.id
    if (c.member !== undefined) {
      key = slot.type === 'chord' ? slot.fan?.members?.[c.member - 1]?.pitches[0]?.id : undefined
      if (!key) continue // the slot that arrived carries no member k → drop, same rule one level in
    }
    const next: NoteOffsetOverride = { kind: 'noteOffset', x: c.x }
    setEngravingOverride(score, key, next)
  }
}

/**
 * Snapshot every two-note tremolo in the region by ABSOLUTE offset, so it can be re-found after the
 * bars are re-tiled — the twin of {@link captureNoteOffsets}, and the missing half of the pair's
 * travel story.
 *
 * ⚠️ WITHOUT THIS A PASTE DESTROYS THE PAIRS IT LANDS NEAR, not just the ones it overwrites. Every
 * slot in the rebuilt region goes through the relay, and `RebarEvent` deliberately has no
 * `tremoloPair` field — so a paste into bar 4 quietly un-paired a mark at bar 4 beat 0 *and* one in
 * bar 5, neither of which the paste touched. Reported: *"last paste broke the already correct
 * things."*
 *
 * ⚠️ POSITION-KEYED, WHICH IS WHY IT IS SAFE where carrying the flag on the event would not be. The
 * relay hands a split event's marks to EVERY piece, so a `tremoloPair` riding `RebarEvent` would
 * mint a bogus pair between two halves of one tie-split note (docs/plans/two-note-tremolo-plan.md §1).
 * This re-finds the slot that now STARTS at the same absolute offset and re-applies only where
 * `pairIsValid` still holds — so a pair the new tiling tore apart is simply not written back, which
 * is the drop, done cleanly.
 */
function captureTremoloPairs(regionMeasures: Measure[]): CapturedTremoloPair[] {
  const out: CapturedTremoloPair[] = []
  forEachRegionMeasure(regionMeasures, (m, base) => {
    for (const s of m.slots) {
      if (s.type !== 'chord' || !s.tremoloPair) continue
      out.push({ voice: voiceOf(s), staffId: s.staffId, absBeat: fracAdd(base, s.beat), style: s.tremoloPairStyle })
    }
  })
  return out
}

/**
 * Re-apply two-note tremolos onto the slots a rebar or paste produced, keyed by absolute offset
 * within the region (the same address {@link restoreNoteOffsets} uses).
 *
 * ⚠️ The mark is only written where it is still a NOTATION. The clip says "these two alternated";
 * whether they still can is a question about the bars they landed in, and only `pairIsValid` — read
 * off the destination's own lane — can answer it. A partner that arrived a different length, a
 * barline that came between them, a region that ended first: all of them mean no pair, and none of
 * them is an error. The flag is simply not written, which is what keeps a paste from minting the
 * dead flags §1 spends its length warning about.
 */
function restoreTremoloPairs(score: Score, regionNumbers: number[], captured: CapturedTremoloPair[]): void {
  if (captured.length === 0) return
  const ranges = regionRanges(score, regionNumbers)
  if (ranges.length === 0) return

  for (const c of captured) {
    const target = rangeForOffset(ranges, c.absBeat)
    const beat = fracSub(c.absBeat, target.start)
    const slot = target.measure.slots.find(
      (s) => voiceOf(s) === c.voice && (s.staffId ?? undefined) === (c.staffId ?? undefined) && fracCompare(s.beat, beat) === 0,
    )
    if (!slot || slot.type !== 'chord') continue
    const lane = laneOfSlot(target.measure.slots, slot)
    if (!pairIsValid(lane, lane.indexOf(slot))) continue
    slot.tremoloPair = true
    if (c.style) slot.tremoloPairStyle = c.style
  }
}

// ==================== Capture / restore: leading spaces ====================

/**
 * Capture and clear every user-authored leading space in the region (client #10 — see
 * docs/plans/note-spacing-plan.md §6), keyed by its **absolute** offset from the region start so it can
 * be re-found after the bars are re-tiled.
 *
 * The twin of {@link captureRestShifts}, and position-keyed for the same reason — but with neither
 * a voice nor a staff, because a space belongs to the *column*, not to a note in it. One space per
 * rhythmic position, however many voices and staves happen to sound there.
 */
function captureLeadingSpaces(score: Score, regionMeasures: Measure[]): CapturedLeadingSpace[] {
  const out: CapturedLeadingSpace[] = []
  forEachRegionMeasure(regionMeasures, (m, base) => {
    for (const { beat, space } of measureLeadingSpaces(score, m.id)) {
      out.push({ absBeat: fracAdd(base, beat), space })
      clearEngravingOverride(score, spacingPositionKey(m.id, beat), 'leadingSpace')
    }
  })
  return out
}

/**
 * Re-stamp captured leading spaces into the re-barred/pasted region: map each absolute offset to
 * the (measure, beat) it now lands on, and write the override there — **but only if some event
 * still starts at that beat.**
 *
 * That condition IS §6's auto-reset, stated positively. A space without a column is not a small
 * error, it is a meaningless one: the width math would still widen the bar and the render would
 * find nothing to shift, leaving a hole nobody asked for. So a meter change or a paste that
 * dissolves the column drops its space with it — explicitly, here at the write site, never as a
 * later sweep over "what looks orphaned".
 *
 * Any voice and any staff satisfies the test, mirroring the key: the column exists if *anything*
 * starts there. Overwrites on collision (last wins), so paste can stamp the clip's spaces on top
 * of the destination's by calling this twice.
 */
/**
 * Does anything start at this beat — **counting a fanned group's MEMBERS**, which is the §7 half of
 * the rule (docs/plans/note-spacing-plan.md). A member is not a slot: its beat is an arbitrary rational
 * inside one, so the plain `slots.some(...)` test called every member space orphaned and dropped it
 * at the first meter change or paste. A member IS a column here in the only sense the test means —
 * there is a head drawn at that position for the space to open a gap before.
 */
function columnExistsAt(m: Measure, beat: Fraction): boolean {
  return m.slots.some((s) => {
    if (fracCompare(s.beat, beat) === 0) return true
    if (s.type !== 'chord' || !s.fan) return false
    const total = slotLength(s)
    return fanMemberBeats(s.fan, total, s.beat).some((b) => fracCompare(b, beat) === 0)
  })
}

function restoreLeadingSpaces(score: Score, regionNumbers: number[], captured: CapturedLeadingSpace[]): void {
  if (captured.length === 0) return

  const ranges = regionRanges(score, regionNumbers)
  if (ranges.length === 0) return

  for (const c of captured) {
    if (c.space === 0) continue
    const target = rangeForOffset(ranges, c.absBeat)
    const beat = fracSub(c.absBeat, target.start)
    const m = target.measure
    if (!columnExistsAt(m, beat)) continue // no column → no space
    const next: LeadingSpaceOverride = { kind: 'leadingSpace', space: c.space }
    setEngravingOverride(score, spacingPositionKey(m.id, beat), next)
  }
}

// ==================== Capture / restore: boundary ties ====================

/**
 * Record ties that cross the region's edges: an external note tied INTO the
 * region (incoming) or tied FROM the region out to a later note (outgoing).
 * Keyed by the external note id + its pitch, so the partner can be re-found in
 * the rebar'd region by position/pitch.
 */
function captureBoundaryTies(score: Score, regionMeasures: Measure[]): {
  incoming: Array<{ externalId: string; pitch: { step: Note['step']; alteration?: Note['alteration']; octave: number }; voice: number }>
  outgoing: Array<{ externalId: string; pitch: { step: Note['step']; alteration?: Note['alteration']; octave: number }; voice: number }>
} {
  const regionIds = new Set<string>()
  for (const m of regionMeasures) {
    for (const s of m.slots) {
      if (s.type === 'chord') for (const p of s.notes) regionIds.add(p.id)
      else regionIds.add(s.id)
    }
  }
  const lo = regionMeasures[0].number
  const hi = regionMeasures[regionMeasures.length - 1].number
  const incoming: Array<{ externalId: string; pitch: { step: Note['step']; alteration?: Note['alteration']; octave: number }; voice: number }> = []
  const outgoing: typeof incoming = []
  for (const m of score.measures) {
    if (m.number >= lo && m.number <= hi) continue // external notes only
    for (const s of m.slots) {
      if (s.type !== 'chord') continue
      // A tie never crosses voices, so the in-region partner shares this external
      // note's voice — record it so the re-find can filter to the right voice
      // (a unison in another voice at the boundary must not steal the tie).
      const voice = voiceOf(s)
      for (const p of s.notes) {
        const pitch = { step: p.step, alteration: p.alteration, octave: p.octave }
        if (p.tiedTo && regionIds.has(p.tiedTo)) incoming.push({ externalId: p.id, pitch, voice })
        if (p.tiedFrom && regionIds.has(p.tiedFrom)) outgoing.push({ externalId: p.id, pitch, voice })
      }
    }
  }
  return { incoming, outgoing }
}

/** Re-attach captured boundary ties to the rebar'd note at the boundary. */
function restoreBoundaryTies(
  score: Score,
  firstMeasure: number,
  lastMeasure: number,
  boundary: ReturnType<typeof captureBoundaryTies>,
): void {
  for (const { externalId, pitch, voice } of boundary.incoming) {
    const targetId = boundaryPitchId(score, firstMeasure, pitch, 'first', voice)
    if (targetId) linkTieById(score, externalId, targetId)
  }
  for (const { externalId, pitch, voice } of boundary.outgoing) {
    const sourceId = boundaryPitchId(score, lastMeasure, pitch, 'last', voice)
    if (sourceId) linkTieById(score, sourceId, externalId)
  }
}

/** Id of the matching pitch in the first/last chord (by beat) of a measure, within a voice. */
function boundaryPitchId(
  score: Score,
  measureNumber: number,
  pitch: { step: Note['step']; alteration?: Note['alteration']; octave: number },
  which: 'first' | 'last',
  voice: number,
): string | undefined {
  const m = getMeasure(score, measureNumber)
  if (!m) return undefined
  const chords = (m.slots.filter((s) => s.type === 'chord') as Chord[])
    .filter((c) => voiceOf(c) === voice) // ties never cross voices
    .sort((a, b) => fracCompare(a.beat, b.beat))
  const ordered = which === 'first' ? chords : chords.reverse()
  for (const c of ordered) {
    const np = c.notes.find((p) => p.step === pitch.step && sameAlteration(p.alteration, pitch.alteration) && p.octave === pitch.octave)
    if (np) return np.id
  }
  return undefined
}

/** Directly link `fromId` →(tiedTo)→ `toId` on their chord pitches. */
function linkTieById(score: Score, fromId: string, toId: string): void {
  const from = findSlot(score, fromId)
  const to = findSlot(score, toId)
  if (!from || from.type !== 'chord' || !to || to.type !== 'chord') return
  from.pitch.tiedTo = toId
  to.pitch.tiedFrom = fromId
}

// ==================== The anchors a slur and a trill are re-found by ====================

/** A region note as a span's end is re-found by: WHEN it starts (absolute, from the region's
 *  start), WHAT it is, and its voice. */
type RegionAnchor = { offset: Fraction; pitch: SlurPitch; voice: number; grace?: string }

/**
 * Region pitch id → its anchor, measured with the measures' CURRENT (pre-rebar) capacities — what
 * {@link captureSlurs} and {@link captureTrills} each built, because the question is identical:
 * *which note is this, once the barlines have moved?*
 */
function regionAnchorsById(regionMeasures: Measure[]): Map<string, RegionAnchor> {
  const inRegion = new Map<string, RegionAnchor>()
  forEachRegionMeasure(regionMeasures, (m, base) => {
    for (const s of m.slots) {
      if (s.type !== 'chord') continue
      const offset = fracAdd(base, s.beat)
      const voice = voiceOf(s)
      for (const p of s.notes) {
        inRegion.set(p.id, { offset, pitch: { step: p.step, alteration: p.alteration, octave: p.octave }, voice })
      }
    }
  })
  forEachRegionGracePitch(regionMeasures, (p, s, offset, grace) => {
    inRegion.set(p.id, { offset, pitch: { step: p.step, alteration: p.alteration, octave: p.octave }, voice: voiceOf(s), grace })
  })
  return inRegion
}

/**
 * Every GRACE pitch of the region, with the anchor its host is re-found by. A re-bar mints the
 * graces fresh ids (`cloneGraceFresh`), so a slur on one must be re-found like a head's — by its
 * HOST's onset + voice, plus WHICH grace (`grace`: side + index in the group) and its pitch.
 *
 * ⚠️ A group AFTER rides the LAST piece of a split host (`utils/rebar`), so it is keyed by the
 * host's END, which a split does not move; a group BEFORE rides the first piece, keyed by its start.
 */
function forEachRegionGracePitch(
  measures: Measure[],
  visit: (pitch: NotePitch, slot: ChordRest, offset: Fraction, grace: string) => void,
): void {
  forEachRegionMeasure(measures, (m, base) => {
    for (const s of m.slots) {
      for (const side of GRACE_SIDES) {
        const group = graceGroupOf(s, side)
        if (!group) continue
        const start = fracAdd(base, s.beat)
        const offset = side === 'before' ? start : fracAdd(start, slotLength(s))
        group.notes.forEach((note, k) => {
          for (const p of note.pitches) visit(p, s, offset, `${side}${k}`)
        })
      }
    }
  })
}

/** Every chord pitch of the NEW region with its absolute onset offset. A number with no measure
 *  behind it is skipped, and does not advance the offset. */
function forEachRegionPitch(
  score: Score,
  regionNumbers: number[],
  visit: (pitch: NotePitch, slot: ChordRest, offset: Fraction) => void,
): void {
  const measures = regionNumbers.map(num => getMeasure(score, num)).filter((m): m is Measure => !!m)
  forEachRegionMeasure(measures, (m, base) => {
    for (const s of m.slots) {
      if (s.type !== 'chord') continue
      const offset = fracAdd(base, s.beat)
      for (const p of s.notes) visit(p, s, offset)
    }
  })
}

/**
 * The captured end → the id it has NOW, for {@link restoreSlurs} and {@link restoreTrills}: an
 * external end keeps its id; an in-region one is re-found by absolute onset offset + pitch + voice
 * (the first chord at the offset wins). ⚠️ STAFF-BLIND, unlike {@link clipEndResolver}.
 */
function capturedEndResolver(score: Score, regionNumbers: number[]): (end: CapturedSlurEnd) => string | undefined {
  const lookup = new Map<string, string>()
  forEachRegionPitch(score, regionNumbers, (p, s, offset) => {
    const key = slurAnchorKey(offset, { step: p.step, alteration: p.alteration, octave: p.octave }, voiceOf(s))
    if (!lookup.has(key)) lookup.set(key, p.id)
  })
  const measures = regionNumbers.map(num => getMeasure(score, num)).filter((m): m is Measure => !!m)
  forEachRegionGracePitch(measures, (p, s, offset, grace) => {
    const key = slurAnchorKey(offset, { step: p.step, alteration: p.alteration, octave: p.octave }, voiceOf(s), grace)
    if (!lookup.has(key)) lookup.set(key, p.id)
  })
  return end => end.externalId !== undefined
    ? end.externalId
    : lookup.get(slurAnchorKey(end.offset, end.pitch, end.voice, end.grace))
}

/** Where a paste is landing — what turns a clip's RELATIVE address into a note of the score. */
interface ClipLanding {
  targetStaff: number
  targetVoice: number
  singleVoice: boolean
  pasteStart: Fraction
  staffCount: number
}

/**
 * A clip end (relative staff / voice / clip-relative offset / pitch) → the pasted note now sitting
 * there, for {@link restoreClipSlurs} and {@link restoreClipTrills}: the staff maps onto an absolute
 * one (dropped if it overflows the staff count), a single-voice clip is re-voiced into the target
 * voice, the offset is re-based by the paste start. ⭐ STAFF-AWARE, so a multi-staff paste anchors
 * each end on the intended staff (first chord wins).
 */
function clipEndResolver(
  score: Score,
  regionNumbers: number[],
  { targetStaff, targetVoice, singleVoice, pasteStart, staffCount }: ClipLanding,
): (relStaff: number, endVoice: number, relOffset: Fraction, pitch: ClipSlurPitch) => string | undefined {
  const offKey = (off: Fraction): string => { const r = fracCreate(off.num, off.den); return `${r.num}/${r.den}` }
  const key = (staff: number, voice: number, off: Fraction, p: ClipSlurPitch): string =>
    `${staff}|v${voice}|${offKey(off)}|${p.step}/${alterationCode(p.alteration)}/${p.octave}`

  const lookup = new Map<string, string>()
  forEachRegionPitch(score, regionNumbers, (p, s, offset) => {
    const k = key(staffIndexOfId(score, s.staffId), voiceOf(s), offset, { step: p.step, alteration: p.alteration, octave: p.octave })
    if (!lookup.has(k)) lookup.set(k, p.id)
  })

  return (relStaff, endVoice, relOffset, pitch) => {
    const absStaff = targetStaff + relStaff
    if (absStaff < 0 || absStaff >= staffCount) return undefined
    const voice = singleVoice ? targetVoice : endVoice
    return lookup.get(key(absStaff, voice, fracAdd(pasteStart, relOffset), pitch))
  }
}

// ==================== Capture / restore: slurs ====================

/**
 * Snapshot every slur with at least one endpoint inside the region BEFORE re-barring
 * regenerates note ids. Each in-region endpoint is recorded by its ABSOLUTE onset
 * offset from the region start (pre-rebar capacities) + pitch, so it can be re-found
 * on the rebar'd note at the same position/pitch; an endpoint OUTSIDE the region keeps
 * its id verbatim (those ids aren't regenerated). Mirrors {@link captureBoundaryTies}.
 */
function captureSlurs(score: Score, regionMeasures: Measure[]): CapturedSlur[] {
  const slurs = score.slurs
  if (!slurs || slurs.length === 0) return []

  const inRegion = regionAnchorsById(regionMeasures)

  const captured: CapturedSlur[] = []
  for (const slur of slurs) {
    const start = inRegion.get(slur.startNoteId)
    const end = inRegion.get(slur.endNoteId)
    if (!start && !end) continue // slur lies wholly outside the region — untouched
    captured.push({ slur, start: start ?? { externalId: slur.startNoteId }, end: end ?? { externalId: slur.endNoteId } })
  }
  return captured
}

/** Canonical lookup key for a slur anchor: absolute onset offset + exact pitch + voice (+ which
 *  grace, for a grace anchor — see {@link forEachRegionGracePitch}). */
function slurAnchorKey(offset: Fraction, pitch: SlurPitch, voice: number, grace?: string): string {
  const key = `${offset.num}/${offset.den}|${pitch.step}/${alterationCode(pitch.alteration)}/${pitch.octave}|v${voice}`
  return grace === undefined ? key : `${key}|g${grace}`
}

/**
 * Re-attach captured slurs to the rebar'd region: re-find each in-region endpoint by
 * its absolute onset offset + pitch (the chord that now starts there), keeping any
 * external endpoint id as-is. A slur whose endpoint can't be re-found (its note was
 * overwritten/dropped), or that collapses to a single point, is removed — never left
 * dangling. Mirrors {@link restoreBoundaryTies}.
 */
function restoreSlurs(score: Score, regionNumbers: number[], captured: CapturedSlur[]): void {
  if (captured.length === 0) return
  const slurs = score.slurs
  if (!slurs) return

  const resolve = capturedEndResolver(score, regionNumbers)

  for (const c of captured) {
    const idx = slurs.indexOf(c.slur)
    if (idx === -1) continue
    const newStart = resolve(c.start)
    const newEnd = resolve(c.end)
    if (!newStart || !newEnd || newStart === newEnd) {
      slurs.splice(idx, 1)
      clearEngravingOverride(score, c.slur.id) // auto-reset (§3.3): endpoint unrecoverable on rebar → slur dropped
      continue
    }
    c.slur.startNoteId = newStart
    c.slur.endNoteId = newEnd
  }
}

// ==================== Capture: glissandi ====================

/** The region's glissando anchors, on the slur's key (onset offset + pitch + voice) — the ops module
 *  owns the rule, this only hands it the region's key. */
function captureRegionGlissandi(score: Score, regionMeasures: Measure[]) {
  if (!score.glissandi?.length) return []
  const inRegion = regionAnchorsById(regionMeasures)
  return captureGlissandi(score, id => inRegion.get(id))
}

// ==================== Capture / restore: trills ====================

/**
 * Snapshot every trill with at least one anchor inside the region BEFORE re-barring regenerates
 * note ids — the slur's pass, on the slur's key, for the same reason.
 *
 * ⚠️⚠️ **Without this, a meter change deletes every trill it touches.** A trill is anchored by note
 * identity ({@link Trill}), a re-bar re-mints every id in the region, and the dangling sweep would
 * then find nothing to point at — so "just let the belt handle it" is not a lighter-touch option,
 * it is the feature silently removing the user's marks. This is the whole of docs/plans/trill-plan.md §2.1
 * and the amendment that plan needed most.
 *
 * The key is `captureSlurs`' — absolute onset offset from the region start (pre-rebar capacities)
 * + pitch + voice — because the question is identical: *which note is this, once the barlines have
 * moved?* An anchor OUTSIDE the region keeps its id verbatim (those are not regenerated), and an
 * absent `endNoteId` captures as `undefined` rather than as an unresolvable end.
 */
function captureTrills(score: Score, regionMeasures: Measure[]): CapturedTrill[] {
  const trills = score.trills
  if (!trills || trills.length === 0) return []

  const inRegion = regionAnchorsById(regionMeasures)

  const captured: CapturedTrill[] = []
  for (const trill of trills) {
    const start = inRegion.get(trill.startNoteId)
    const end = trill.endNoteId !== undefined ? inRegion.get(trill.endNoteId) : undefined
    if (!start && !end) continue // wholly outside the region — untouched
    captured.push({
      trill,
      start: start ?? { externalId: trill.startNoteId },
      end: trill.endNoteId === undefined ? undefined : end ?? { externalId: trill.endNoteId },
    })
  }
  return captured
}

/**
 * Re-attach captured trills to the rebar'd region — {@link restoreSlurs}'s pass, with one
 * difference that matters.
 *
 * ⭐ **A trill whose START cannot be re-found is dropped; one whose END cannot be is DEGRADED** to
 * the one-note trill rather than removed. The sign belongs to a note that is still there, so the
 * mark is still true and only the line's length was in doubt — and `Trill.endNoteId` being optional
 * is exactly the state to fall back to. A slur has no such fallback (an arc needs two ends), which
 * is why it drops on either.
 */
function restoreTrills(score: Score, regionNumbers: number[], captured: CapturedTrill[]): void {
  if (captured.length === 0) return
  const trills = score.trills
  if (!trills) return

  const resolve = capturedEndResolver(score, regionNumbers)

  for (const c of captured) {
    const idx = trills.indexOf(c.trill)
    if (idx === -1) continue
    const newStart = resolve(c.start)
    if (!newStart) {
      trills.splice(idx, 1)
      clearEngravingOverride(score, c.trill.id) // auto-reset (§3.3): the sign's own note is unrecoverable
      dbg('[rebar.restoreTrills] start unrecoverable — trill dropped')
      continue
    }
    c.trill.startNoteId = newStart
    const newEnd = c.end ? resolve(c.end) : undefined
    if (newEnd !== undefined && newEnd !== newStart) c.trill.endNoteId = newEnd
    else delete c.trill.endNoteId
  }
}

/**
 * Create the clip's own trills on the freshly-pasted notes — {@link restoreClipSlurs}'s twin, on
 * the same staff-aware lookup, because a multi-staff paste must anchor on the intended staff.
 *
 * A trill whose start can't be re-found is skipped entirely; one whose END can't be lands as the
 * one-note trill, for {@link restoreTrills}'s reason.
 */
function restoreClipTrills(
  score: Score,
  regionNumbers: number[],
  clipTrills: ClipTrill[],
  targetStaff: number,
  targetVoice: number,
  singleVoice: boolean,
  pasteStart: Fraction,
  staffCount: number,
): void {
  if (clipTrills.length === 0) return

  const resolve = clipEndResolver(score, regionNumbers, { targetStaff, targetVoice, singleVoice, pasteStart, staffCount })

  for (const ct of clipTrills) {
    const startId = resolve(ct.startStaff, ct.startVoice, ct.startOffset, ct.startPitch)
    if (!startId) continue
    const endId = ct.endOffset !== undefined && ct.endPitch !== undefined
      ? resolve(ct.endStaff ?? ct.startStaff, ct.endVoice ?? ct.startVoice, ct.endOffset, ct.endPitch)
      : undefined
    const voice = (singleVoice ? targetVoice : ct.startVoice) as 0 | 1 | 2 | 3
    const trill = addTrill(score, {
      startNoteId: startId,
      ...(endId !== undefined && endId !== startId ? { endNoteId: endId } : {}),
      voice,
      ...(ct.placement !== undefined ? { placement: ct.placement } : {}),
    })
    // ⭐ …and whatever the sign carried travels with it, re-stamped under the id it has now — the
    // same seam every other mark rides ({@link stampOverrides}).
    if (trill) stampOverrides(score, trill.id, ct.engraving)
  }
}

/**
 * Put the clip's glissandi back on the pasted notes — each re-found by its anchor (staff / voice / offset /
 * pitch, staff-aware), with its side, end, direction and hand work. One whose anchor can't be re-found is
 * skipped. Its far end is derived wherever it lands (docs/plans/glissando-plan.md G4).
 */
function restoreClipGlissandi(score: Score, regionNumbers: number[], clipGlissandi: ClipGlissando[], landing: ClipLanding): void {
  if (clipGlissandi.length === 0) return
  const resolve = clipEndResolver(score, regionNumbers, landing)
  for (const cg of clipGlissandi) {
    const noteId = resolve(cg.staff, cg.voice, cg.offset, cg.pitch)
    if (!noteId) continue
    const g = addGlissando(score, noteId)
    if (!g) continue
    if (cg.side) setGlissandoSide(score, g.id, cg.side)
    if (cg.end) setGlissandoEnd(score, g.id, cg.end)
    if (cg.direction) setGlissandoDirection(score, g.id, cg.direction)
    if (cg.text) setGlissandoText(score, g.id, cg.text)
    stampOverrides(score, g.id, cg.engraving)
  }
}

/**
 * Create the clip's own slurs on the freshly-pasted notes (paste Phase 3). Each captured
 * endpoint is addressed by RELATIVE staff / voice / clip-relative offset / pitch; this maps
 * the staff onto an absolute one (`targetStaff + relStaff`, dropped if it overflows the staff
 * count), re-voices a single-voice clip into the target voice, re-bases the offset by the
 * paste start, and re-finds the note now sitting there — then adds a fresh {@link Slur}. A
 * slur whose endpoint can't be re-found (note overwritten/clamped) or that collapses to a
 * point is skipped. Uses a STAFF-AWARE lookup (unlike {@link restoreSlurs}, which is
 * staff-blind) so a multi-staff paste anchors each endpoint on the intended staff.
 */
function restoreClipSlurs(
  score: Score,
  regionNumbers: number[],
  clipSlurs: ClipSlur[],
  targetStaff: number,
  targetVoice: number,
  singleVoice: boolean,
  pasteStart: Fraction,
  staffCount: number,
): void {
  if (clipSlurs.length === 0) return

  const resolve = clipEndResolver(score, regionNumbers, { targetStaff, targetVoice, singleVoice, pasteStart, staffCount })

  for (const cs of clipSlurs) {
    const startId = resolve(cs.startStaff, cs.startVoice, cs.startOffset, cs.startPitch)
    const endId = resolve(cs.endStaff, cs.endVoice, cs.endOffset, cs.endPitch)
    if (!startId || !endId || startId === endId) continue
    const voice = (singleVoice ? targetVoice : cs.startVoice) as 0 | 1 | 2 | 3
    const slur = addSlur(score, {
      startNoteId: startId,
      endNoteId: endId,
      voice,
      ...(cs.placement !== undefined ? { placement: cs.placement } : {}),
    })
    // ⭐ The curve's SHAPE rides along: its endpoint nudges and its arc deltas are overrides keyed by
    // the slur's id, and a paste mints a new one ({@link stampOverrides}).
    stampOverrides(score, slur.id, cs.engraving)
  }
}

// ==================== Materialise ====================

/**
 * Wipe a measure's slots/tuplets and beat-anchored annotations ahead of a rebar
 * materialise. Called ONCE per region measure (clears ALL voices) before any
 * voice's plan is materialised — see {@link materializeRegion}.
 */
function clearMeasureForRebar(measure: Measure): void {
  measure.slots = []
  measure.tuplets = []
  delete measure.clefs // mid-bar clefs anchored to moved beats are dropped (Phase 8 limitation)
  delete measure.dynamics // dynamics share the clef limitation: beat anchors don't survive a rebar
  delete measure.tempos // ditto — re-anchored by absolute offset in restoreBeatAnchors
  // ⚠️⚠️ AND HAIRPINS, and this line is load-bearing in a way the others are not. A new
  // measure-level array that is NOT deleted here does not vanish — it SURVIVES the wipe holding
  // its old beat while the bar's music is re-tiled around it, i.e. a wedge left pointing at music
  // that moved, with no error and with "it's still there" passing any test that counts them.
  // Deleting it makes captureBeatAnchors/restoreBeatAnchors the only road back, so a missed
  // capture is a visible loss instead of a silent lie.
  delete measure.hairpins
  delete measure.ottavas // …and the octave lines, for that same load-bearing reason
  delete measure.pedals // …and the sustain pedals, likewise (docs/plans/pedal-plan.md §8)
  delete measure.glyphMarks // …and the user's symbols, likewise (docs/plans/symbol-plan.md §3)
  delete measure.techniques // …and technique text, likewise (docs/plans/technique-text-plan.md §3)
}

/**
 * Materialise ONE voice's rebar {@link RebarPiece} plan into a measure
 * ADDITIVELY — does NOT wipe the measure (call {@link clearMeasureForRebar} once
 * per measure first). Each created chord/rest is tagged with `voice`; voice 0
 * stays stored as `undefined` (data-model invariant — see `pushRestSlot`).
 */
function materializeVoiceBar(
  score: Score,
  measure: Measure,
  plan: RebarPiece[],
  voice: number,
  staff: number,
  created: Array<{ piece: RebarPiece; chord: Chord }>,
): void {
  // The staffId this lane's slots carry (absent = staff 0, byte-identical at N=1). Tuplet
  // (atomic) slots already carry it via structuredClone of the captured source slots.
  const staffId = staffIdForParams(score, staff)
  for (const piece of plan) {
    if (piece.atomic && piece.payload) {
      // Tuplet: structuredClone preserves the source slot's voice AND staff — no args.
      materializeAtomicPiece(measure, piece)
      continue
    }
    if (piece.isRest) {
      pushRestSlot(
        measure,
        { beat: piece.beat, duration: piece.duration, dots: piece.dots, isMeasureRest: piece.isMeasureRest },
        voice,
        staffId,
      )
      // ⭐ A grace written on the rest rides its first piece (D7 reversed) — fresh ids, as a chord's.
      const rest = measure.slots[measure.slots.length - 1]
      if (piece.graceBefore && rest?.type === 'rest') rest.graceBefore = cloneGraceFresh(piece.graceBefore)
      if (piece.bracketedBefore && rest?.type === 'rest') rest.bracketedBefore = cloneBracketedFresh(piece.bracketedBefore)
      if (piece.cue && rest?.type === 'rest') rest.cue = true
      if (piece.lyrics && rest?.type === 'rest') rest.lyrics = piece.lyrics
      continue
    }
    const chord: Chord = {
      id: uuidv4(),
      type: 'chord',
      beat: piece.beat,
      duration: piece.duration,
      measure: measure.number,
      actualDuration: writtenLength(piece),
      notes: (piece.pitches ?? []).map((p) => {
        const np: NotePitch = { id: uuidv4(), step: p.step, alteration: p.alteration, octave: p.octave }
        if (p.forceAccidental) np.forceAccidental = true
        if (p.displayStaffId !== undefined) np.displayStaffId = p.displayStaffId
        if (p.enclosure) np.enclosure = p.enclosure
        if (p.accidentalEnclosure) np.accidentalEnclosure = p.accidentalEnclosure
        if (p.naturalBefore) np.naturalBefore = true
        return np
      }),
    }
    if (voice) chord.voice = voice as 0 | 1 | 2 | 3
    if (staffId !== undefined) chord.staffId = staffId
    if (piece.dots) chord.dots = piece.dots
    if (piece.stemDirection) chord.stemDirection = piece.stemDirection
    if (piece.articulations) chord.articulations = piece.articulations
    if (piece.articulationPlacement) chord.articulationPlacement = piece.articulationPlacement
    if (piece.articulationStemAlign) chord.articulationStemAlign = true
    if (piece.tremolo) chord.tremolo = piece.tremolo
    // ⭐ Cloned with FRESH member pitch ids, for the same reason the chord's own notes get them just
    // above: a relay piece is a copy, and a paste can land the same payload twice. Two live slots
    // sharing a pitch id is silent — `getElementById` is document-wide and the first in tree order
    // wins. See {@link cloneFanFresh}.
    if (piece.fan) chord.fan = cloneFanFresh(piece.fan)
    // ⚠️ …and a COLLAPSED fan's span does not survive being re-tiled. `FanMark.length` says "this
    // gesture lasts 7/16" — a length the relay has just split into a dotted quarter tied to a
    // sixteenth, keeping the fan on the FIRST piece (the §7 rule above). Left standing, the mark
    // would claim time the piece beside it now holds, and two slots would sound over each other.
    // So the fan reverts to spanning the piece it landed on, which is what every fan meant before
    // a passage could be collapsed into one (`engine/models/fanCollapse.ts`). The music keeps its
    // total length either way — the tied piece holds what the ramp gave up.
    if (chord.fan?.length && !fracEq(chord.fan.length, writtenLength(piece))) delete chord.fan.length
    // Graces: fresh pitch ids, for the fan's reason just above (docs/plans/grace-notes-plan.md §1.1).
    if (piece.graceBefore) chord.graceBefore = cloneGraceFresh(piece.graceBefore)
    if (piece.graceAfter) chord.graceAfter = cloneGraceFresh(piece.graceAfter)
    // Bracketed graces: fresh ids, for the graces' reason (docs/plans/bracketed-grace-plan.md §1).
    if (piece.bracketedBefore) chord.bracketedBefore = cloneBracketedFresh(piece.bracketedBefore)
    if (piece.bracketedAfter) chord.bracketedAfter = cloneBracketedFresh(piece.bracketedAfter)
    if (piece.beam) chord.beam = piece.beam
    if (piece.secondaryBreak) chord.secondaryBreak = true
    if (piece.fractionalBeamSide) chord.fractionalBeamSide = piece.fractionalBeamSide
    if (piece.enclosureSpan) chord.enclosureSpan = piece.enclosureSpan
    if (piece.cue) chord.cue = true
    if (piece.lyrics) chord.lyrics = piece.lyrics
    measure.slots.push(chord)
    created.push({ piece, chord })
  }

  // ⭐ A head's `displayStaffId` travelled here verbatim (a relay piece, a tuplet's cloned slots, a
  // clip). It is an ABSOLUTE id, so it is only still a crossing if it is legal from the staff the
  // chord has just landed on — a paste onto a far staff brings the head home rather than leaving
  // a stem across three staves. Idempotent, so every chord of the bar may be asked.
  for (const slot of measure.slots) if (slot.type === 'chord') keepLegalCrossings(score, slot)

  measure.slots.sort((a, b) => fracCompare(a.beat, b.beat))
}

/**
 * Materialise a whole region from a per-voice plan map — the shared additive
 * core behind both {@link rebarRegion} and {@link pasteEvents}. Steps (plan
 * Phase 1 §4–7):
 *   1. clear every region measure once (all voices),
 *   2. materialise each voice additively with a PER-VOICE tie chain
 *      ({@link linkRebarTies} must not bridge voices),
 *   3. voice-0 safety rest-fill for any grown bars,
 *   4. collapse rests-only secondary voices.
 * Returns every created chord piece (across all voices) for caller-side use
 * (e.g. paste needs the voice-0 pieces to report pasted ids).
 */
function materializeRegion(
  score: Score,
  regionNumbers: number[],
  lanes: Array<{ staff: number; voice: number; plan: BarPlan[] }>,
): Array<{ piece: RebarPiece; chord: Chord }> {
  for (const num of regionNumbers) {
    const m = getMeasure(score, num)
    if (m) clearMeasureForRebar(m)
  }

  const allCreated: Array<{ piece: RebarPiece; chord: Chord }> = []
  for (const { staff, voice, plan } of lanes) {
    const created: Array<{ piece: RebarPiece; chord: Chord }> = []
    for (let i = 0; i < plan.length; i++) {
      const m = getMeasure(score, regionNumbers[i])
      if (m) materializeVoiceBar(score, m, plan[i], voice, staff, created)
    }
    linkRebarTies(created) // per-(staff,voice) chain only
    allCreated.push(...created)
  }

  for (const num of regionNumbers) {
    const m = getMeasure(score, num)
    if (m) fillGapsWithRests(score, m) // adds the missing voice-0 rest in grown bars
    collapseEmptyVoices(score, num) // drop a secondary voice that re-laid to all-rests
  }

  return allCreated
}

/** Re-create an atomic tuplet (verbatim slots, fresh ids) at the piece's beat. */
function materializeAtomicPiece(measure: Measure, piece: RebarPiece): void {
  const payload = piece.payload
  if (!payload) return
  const newTupletId = uuidv4()
  const delta = fracSub(piece.beat, payload.def.startBeat)
  measure.tuplets.push({ ...payload.def, id: newTupletId, startBeat: piece.beat })

  for (const src of payload.slots) {
    const slot = structuredClone(src)
    slot.id = uuidv4()
    slot.tupletId = newTupletId
    slot.measure = measure.number
    slot.beat = fracAdd(src.beat, delta)
    if (slot.type === 'chord') {
      slot.notes = slot.notes.map((p) => ({
        ...p,
        id: uuidv4(),
        tiedTo: undefined,
        tiedFrom: undefined,
      }))
      // ⭐ …and its GRACES' ids: `structuredClone` copies them verbatim, and a pasted tuplet would
      // otherwise hold the same grace pitch ids as its source (a grace in a tuplet is the chord's).
      if (slot.graceBefore) slot.graceBefore = cloneGraceFresh(slot.graceBefore)
      if (slot.graceAfter) slot.graceAfter = cloneGraceFresh(slot.graceAfter)
      if (slot.bracketedBefore) slot.bracketedBefore = cloneBracketedFresh(slot.bracketedBefore)
      if (slot.bracketedAfter) slot.bracketedAfter = cloneBracketedFresh(slot.bracketedAfter)
      // …but its WORDS by reference: a `held` mark is known by its identity (`heldRuns`), and a CLIP's were
      // already given fresh ids on the way in.
    }
    if (src.lyrics) slot.lyrics = src.lyrics
    measure.slots.push(slot)
  }
}

/** Link `tiedTo`/`tiedFrom` across consecutive tied chord pieces from rebar. */
function linkRebarTies(created: Array<{ piece: RebarPiece; chord: Chord }>): void {
  let pending: Chord | null = null
  for (const { piece, chord } of created) {
    if (piece.tieFromPrev && pending) {
      for (const cur of chord.notes) {
        const prev = pending.notes.find(
          (p) => p.step === cur.step && sameAlteration(p.alteration, cur.alteration) && p.octave === cur.octave,
        )
        if (prev) {
          prev.tiedTo = cur.id
          cur.tiedFrom = prev.id
        }
      }
    }
    pending = piece.tieToNext ? chord : null
  }
}
