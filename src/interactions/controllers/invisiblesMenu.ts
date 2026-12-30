/**
 * **View ▸ Invisibles, acting** (docs/how-it-works/invisibles.md): a row flips the choice, the engine draws by it, the
 * browser remembers it. What the choice MEANS is `../state/invisibles`; what "off" looks like is the engine's.
 */
import type { MusicEngine } from '@/engine/MusicEngine'
import type { InvisibleKind } from '@/engine/rendering/invisibles'
import type { EditorState } from '../state/EditorState'
import {
  flipHideAll, flipInvisible, readInvisibles, shownInvisibles, writeInvisibles, type InvisiblesChoice,
} from '../state/invisibles'
import { selectionIsUnseen } from '../state/unseen'

export interface InvisiblesDeps {
  getEngine: () => MusicEngine | null
  state: EditorState
  deselectAll: () => void
  render: () => void
}

export function createInvisibles({ getEngine, state, deselectAll, render }: InvisiblesDeps) {
  const apply = (choice: InvisiblesChoice): void => {
    state.invisibles = choice
    getEngine()?.setInvisibles(shownInvisibles(choice))
  }
  const choose = (choice: InvisiblesChoice): void => {
    apply(choice)
    writeInvisibles(choice)
    const engine = getEngine()
    // ⛔ Nothing stays selected that is no longer there to see: Delete would act on it.
    if (engine && selectionIsUnseen(engine, state)) deselectAll()
    render()
  }
  return {
    /** Take up what the browser remembers — once, before the first render. */
    restore: () => apply(readInvisibles()),
    row: (kind: InvisibleKind) => ({
      isOn: () => shownInvisibles(state.invisibles)[kind],
      toggle: () => choose(flipInvisible(state.invisibles, kind)),
    }),
    hideAll: {
      isOn: () => state.invisibles.hideAll,
      toggle: () => choose(flipHideAll(state.invisibles)),
    },
  }
}
