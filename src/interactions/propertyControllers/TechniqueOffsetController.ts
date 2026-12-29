import type { MusicEngine } from '../../engine/MusicEngine'
import { bus } from '@/bus'
import type { TechniqueOffsetRequest } from '@/bus'
import { dbg } from '../../utils/debug'

/**
 * Applies a technique's Properties offset (docs/plans/technique-text-plan.md T4c-3) — the symbol's shape
 * (`GlyphMarkController.applyOffset`): an ABSOLUTE offset through `engine.technique.setOffset`, which meets the arrows'
 * page limit and saves the undo entry. A refused one repaints nothing.
 */
export class TechniqueOffsetController {
  private unsubscribe: () => void

  constructor(
    private getEngine: () => MusicEngine | null,
    private renderScore: () => void,
  ) {
    this.unsubscribe = bus.techniqueOffset.onSet((req) => this.apply(req))
  }

  private apply(req: TechniqueOffsetRequest): void {
    const engine = this.getEngine()
    if (!engine || !engine.technique.setOffset(req.id, req.x, req.y)) return
    this.renderScore()
    dbg(`[Technique] Properties offset ${req.x}, ${req.y} on ${req.id}`)
  }

  destroy(): void {
    this.unsubscribe()
  }
}
