/** `layout/wordRoom` asked with this render's own casting-off and the letters' own reach: the ink is the font's, which
 *  `layout/` may not read. */
import type { Score } from '@/types/music'
import { wordRoom, type WordRoom } from '@/engine/layout/wordRoom'
import { lyricInk } from './lyricStyle'

export function measureWordRooms(
  score: Score,
  measureWidths: ReadonlyMap<number, { lineNumber: number }>,
): Map<number, WordRoom> {
  return wordRoom(score, n => measureWidths.get(n)?.lineNumber, lyricInk())
}
