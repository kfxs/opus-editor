/**
 * 🔧 **TECHNIQUE TEXT, FROM THE CONSOLE** — T1 of docs/plans/technique-text-plan.md draws a technique
 * before anything in the editor can make one (Alt+T and the inline editor are T2). On the SELECTED notes:
 *
 * ```js
 *   __technique.add('pizz.')   // one technique per selected note or rest (one undo step each)
 *   __technique.clear()        // remove every technique in the score
 * ```
 *
 * ⚠️ Scaffolding: `dev/` may be deleted whole; `App.ts` wires it. The `dev/glissandoConsole` contract.
 */
import { dbg } from '@/utils/debug'
import type { MusicEngine } from '@/engine/MusicEngine'

/** What the console needs from the app: a render, the engine, and the selected notes. */
export interface TechniqueConsoleDeps {
  render: () => void
  getEngine: () => MusicEngine | null
  selectedNoteIds: () => string[]
}

export function techniqueConsole(deps: TechniqueConsoleDeps) {
  return {
    add(text: string): number {
      const engine = deps.getEngine()
      if (!engine) return 0
      let added = 0
      for (const id of deps.selectedNoteIds()) if (engine.technique.add(id, text)) added++
      if (added) deps.render()
      dbg(`[technique] added "${text}" to ${added} event(s)`)
      return added
    },
    clear(): number {
      const engine = deps.getEngine()
      if (!engine) return 0
      const ids = engine.getScore().measures.flatMap(m => m.techniques ?? []).map(t => t.id)
      for (const id of ids) engine.technique.remove(id)
      if (ids.length) deps.render()
      return ids.length
    },
  }
}
