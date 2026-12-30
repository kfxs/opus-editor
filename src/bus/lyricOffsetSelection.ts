import { RequestChannel } from './requestChannel'

/** The Properties offset boxes of a selected SYLLABLE (docs/plans/lyrics-plan.md L6): *"set its hand offset to (x, y)"*,
 *  ABSOLUTE, in staff spaces (`y` +down). `LyricOffsetController` applies it. */
export interface LyricOffsetRequest {
  id: string
  x: number
  y: number
}

export const createLyricOffsetSelection = () => new RequestChannel<LyricOffsetRequest>()
