/**
 * ⭐ **TECHNIQUE TEXT TRAVELS WITH ITS EVENT** (docs/plans/technique-text-plan.md T4c) — the user's symbols'
 * arrangement (`./glyphMarkClip`), and for their reason: a technique belongs to the note or rest it stands on, so a
 * copied passage carries the techniques of the events it carries — and only those — ⛔ never through the mark
 * selection. Its overrides ride along, so the hand offset (and the free row a second one was given when it was
 * made — manual mode, `models/coLocatedOffset`) comes with it.
 */
import type { EngravingOverride, Fraction, Measure, Score, TechniqueText } from '@/types/music'
import type { ClipTechnique } from '@/utils/clip'
import { measureStartOffsets as measureStarts } from '@/utils/measureCapacity'
import { fracAdd, fracSub } from '@/utils/fraction'
import { staffIndexOfId } from '@/engine/models/staffContent'
import { marksOnEvents } from './glyphMarkClip'

/** ⭐ THE ONE RULE for "does this technique come with these notes?" — asked by the copy and the passage box alike. */
export function techniquesOnEvents(score: Score, ids: ReadonlySet<string>): { measure: Measure; mark: TechniqueText }[] {
  return marksOnEvents(score, ids, m => m.techniques)
}

/** Every technique on a copied event, as {@link ClipTechnique}s re-based to the copy. */
export function techniquesOnCopiedEvents(
  score: Score,
  copied: ReadonlySet<string>,
  topStaff: number,
  spanStart: Fraction,
): ClipTechnique[] {
  const starts = measureStarts(score.measures)
  const out: ClipTechnique[] = []
  for (const { measure, mark: t } of techniquesOnEvents(score, copied)) {
    const mStart = starts.get(measure.number)
    if (!mStart) continue
    const held: EngravingOverride[] | undefined = score.engravingOverrides?.[t.id]
    out.push({
      staff: staffIndexOfId(score, t.staffId) - topStaff,
      voice: t.voice ?? 0,
      offset: fracSub(fracAdd(mStart, t.beat), spanStart),
      text: t.text,
      ...(t.placement !== undefined ? { placement: t.placement } : {}),
      ...(held?.length ? { engraving: held.map(o => ({ ...o })) } : {}),
    })
  }
  return out
}
