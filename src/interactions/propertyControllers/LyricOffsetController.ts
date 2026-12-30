import type { MusicEngine } from '../../engine/MusicEngine'
import { bus } from '@/bus'

/** Applies a syllable's Properties offset through `engine.lyric.setOffset`: the arrows' page limit, ONE undo entry.
 *  A refused one repaints nothing. */
export class LyricOffsetController {
  private unsubscribe: () => void

  constructor(getEngine: () => MusicEngine | null, renderScore: () => void) {
    this.unsubscribe = bus.lyricOffset.onSet(({ id, x, y }) => {
      if (getEngine()?.lyric.setOffset(id, x, y)) renderScore()
    })
  }

  destroy(): void {
    this.unsubscribe()
  }
}
