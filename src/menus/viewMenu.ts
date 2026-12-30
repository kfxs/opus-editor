import type { MenuBarTitle } from './menuBar'
import type { MenuToggle } from './menuCommands'
import type { MenuItem } from './MenuItem'

/**
 * The **View** menu — the dev shell's `View:` palette, in the bar where it belongs.
 *
 * Those three buttons are not scaffolding: linear-vs-wrapped, a justified or ragged last system, and
 * whether the music is drawn on PAGES are all decisions about the document you are looking at. They
 * only ever lived in `dev/` because that strip was the one place to put a control. This menu is where
 * they graduate to; the dev toggles stay for now (both drive the same `PaletteController`, so they
 * cannot disagree) and can go when the shell does.
 *
 * ⭐ Every row is a TOGGLE, and shows its state with a tick — the first menu to want `checked`, which
 * is why that field now exists on `MenuItem`. A toggle you cannot read is a button you press twice to
 * find out what it did.
 *
 * ONE row for the view mode, not the palette's two. The palette offers `Wrapped` and `Linear` as a
 * radio pair; a tick on "Linear view" says the same thing in half the space AND is exactly what
 * `Ctrl+Shift+L` does, so the row can honestly print that key. A radio pair cannot: the accelerator
 * next to `Wrapped` would be a key that switches you AWAY from wrapped.
 */

/**
 * The View menu's toggles, supplied by the app's glue — the same late-read seam as
 * `InsertMenuActions` / `EditMenuActions`. Optional, so the menu can be built before the app has
 * filled them in; an unwired row reads as off and does nothing.
 */
export interface ViewMenuActions {
  /** Linear view (one endless system) vs wrapped. `PaletteController.toggleViewMode`. */
  linearView?: MenuToggle
  /** Stretch the LAST system to the page width, or leave it ragged. */
  justifyLastSystem?: MenuToggle
  /** Draw on pages instead of the endless sketching canvas. */
  useLayout?: MenuToggle
  /** What the screen shows and paper never does (docs/how-it-works/invisibles.md). */
  showLayoutMarks?: MenuToggle
  showHiddenObjects?: MenuToggle
  showAttachmentLines?: MenuToggle
  hideAllInvisibles?: MenuToggle
  /** The distances between staves (docs/plans/rulers-plan.md). */
  showStaffRulers?: MenuToggle
  /** …and from each selected mark to its staff. */
  showSelectionRulers?: MenuToggle
  /** …and from every mark. No key: Sibelius's is our staff rulers'. */
  showObjectRulers?: MenuToggle
}

/** Read a toggle that may not be wired yet. */
const isOn = (t: MenuToggle | undefined): boolean => t?.isOn() === true

/** A row that is nothing but its toggle. */
const toggleRow = (label: string, of: () => MenuToggle | undefined, shortcut?: string): MenuItem =>
  ({ label, shortcut, checked: () => isOn(of()), onSelect: () => of()?.toggle() })

/**
 * Build the View menu.
 *
 * ⚠️ `Ctrl+Shift+L`, `Alt+Shift+H` and `Alt+Shift+R` are DISPLAY echoes of `ShortcutConfig`'s keys;
 * keep them in step. The other rows have no key, and so print none.
 */
export function buildViewMenu(actions: ViewMenuActions): MenuBarTitle {
  return {
    label: 'View',
    items: [
      {
        label: 'Linear view',
        shortcut: 'Ctrl+Shift+L',
        checked: () => isOn(actions.linearView),
        onSelect: () => actions.linearView?.toggle(),
      },
      { separator: true },
      {
        label: 'Pages',
        checked: () => isOn(actions.useLayout),
        onSelect: () => actions.useLayout?.toggle(),
      },
      {
        label: 'Justify last system',
        checked: () => isOn(actions.justifyLastSystem),
        onSelect: () => actions.justifyLastSystem?.toggle(),
      },
      { separator: true },
      {
        label: 'Invisibles',
        items: [
          toggleRow('Layout marks', () => actions.showLayoutMarks),
          toggleRow('Hidden objects', () => actions.showHiddenObjects, 'Alt+Shift+H'),
          toggleRow('Attachment lines', () => actions.showAttachmentLines),
          { separator: true },
          toggleRow('Hide all', () => actions.hideAllInvisibles),
        ],
      },
      {
        label: 'Rulers',
        items: [
          toggleRow('Staff rulers', () => actions.showStaffRulers, 'Alt+Shift+R'),
          toggleRow('Selection rulers', () => actions.showSelectionRulers),
          toggleRow('Object rulers', () => actions.showObjectRulers),
        ],
      },
    ],
  }
}
