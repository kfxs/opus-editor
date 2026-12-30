/**
 * 🚨 **NO ORPHAN `held`** (docs/plans/lyrics-plan.md §2). A `held` mark says *still singing the previous
 * syllable*, so when that syllable is lost — its note swallowed, moved, pasted over — its
 * marks go with it (and its hand offset, `./syllableOps`): in `A held · B held`, losing B must not make B's mark extend A.
 *
 * ⭐ One clean-up for every road that can lose one, ⛔ not a call in each: this remembers which syllable each
 * mark was singing when the score last settled, and drops the marks whose answer changed. Marks are known by
 * IDENTITY, which is why a `Lyric` is replaced and never mutated (`./lyricOps`), and why a re-bar passes them
 * through by reference.
 */
import type { Lyric, Score } from '@/types/music'
import { dbg } from '@/utils/debug'
import { fracCompare } from '@/utils/fraction'
import { voiceOf } from '@/utils/lanes'
import { isSyllable } from './lyricOps'
import { firstStaffId } from './staffContent'
import { dropOrphanOffsets } from './syllableOps'

export class HeldRuns {
  /** The score last seen. Another one (load, undo, redo) is taken as it is: there is nothing to compare with. */
  private seen: Score | undefined
  private sings = new WeakMap<Lyric, string>()

  /** The score has settled after an edit: drop what the edit orphaned, and remember the rest. */
  settle(score: Score): void {
    const known = this.seen === score
    this.seen = score
    const first = firstStaffId(score)
    /** `staff|voice|line` → the syllable being sung there. */
    const singing = new Map<string, string>()
    const living = new Set<string>()
    let dropped = 0
    for (const measure of [...score.measures].sort((a, b) => a.number - b.number)) {
      // Most bars of most scores: nothing to sort, nothing to ask.
      const sung = measure.slots.filter(s => s.lyrics).sort((a, b) => fracCompare(a.beat, b.beat))
      for (const slot of sung) {
        if (!slot.lyrics) continue
        const kept = slot.lyrics.filter(lyric => {
          const lane = `${slot.staffId ?? first}|${voiceOf(slot)}|${lyric.line}`
          if (isSyllable(lyric)) {
            singing.set(lane, lyric.id)
            living.add(lyric.id)
            return true
          }
          const now = singing.get(lane)
          const was = this.sings.get(lyric)
          if (known && (now === undefined || (was !== undefined && was !== now))) return false
          if (now !== undefined) this.sings.set(lyric, now)
          return true
        })
        if (kept.length === slot.lyrics.length) continue
        dropped += slot.lyrics.length - kept.length
        if (kept.length) slot.lyrics = kept
        else delete slot.lyrics
      }
    }
    dropOrphanOffsets(score, living)
    if (dropped) dbg(`[lyrics] dropped ${dropped} held mark(s) whose syllable went`)
  }
}
