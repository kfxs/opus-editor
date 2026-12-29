import { RequestChannel } from './requestChannel'

/**
 * The Properties offset boxes of a selected TECHNIQUE (docs/plans/technique-text-plan.md T4c-3): *"set THIS technique's
 * hand offset to (x, y)"*, ABSOLUTE, in staff spaces (`y` +down). Command-only — `TechniqueOffsetController` applies
 * it through `engine.technique.setOffset`, the same page limit the arrows meet.
 */
export interface TechniqueOffsetRequest {
  id: string
  x: number
  y: number
}

export const createTechniqueOffsetSelection = () => new RequestChannel<TechniqueOffsetRequest>()
