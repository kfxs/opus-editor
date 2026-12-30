/**
 * Where the editor remembers a PREFERENCE between sessions — a window's place, what the View menu shows. ⛔ Never
 * score data.
 *
 * `localStorage` can be MISSING (unit tests run in node) and can also THROW on the very first touch
 * (Safari's private mode, a browser with site data switched off). Both mean the same thing here: the
 * editor runs, it just does not remember.
 */
export function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}
