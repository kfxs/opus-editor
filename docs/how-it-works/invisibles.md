# The invisibles — what the screen shows and paper never does

**View ▸ Invisibles** (2026-12-30, his ask; the model is Sibelius's *View ▸ Invisibles*). Things the editor draws
to help you work, that are no part of the printed music:

| Row | What it shows | Where it is drawn |
|---|---|---|
| **Layout marks** | the line break's arrow (page breaks, when they exist) | `rendering/staff/lineBreakMark` |
| **Hidden objects** | what the user HID, in gray: today a **rest** and a **barline** | `rendering/hiddenElements` |
| **Attachment lines** | the dotted line from the selected mark to what it hangs off | `interactions/elements/anchorGuideLine` |
| **Staff rulers** (their row is in *View ▸ Rulers*) | the distances between staves, and to the page's edges. ⭐ The one kind that starts OFF (`docs/plans/rulers-plan.md`) | `rendering/rulers/` |
| **Selection rulers** (*View ▸ Rulers* too) | from each selected MARK to its staff; starts OFF. Drawn by the highlight layer, no render | `interactions/elements/markRulers` |
| **Object rulers** (*View ▸ Rulers* too) | the same for EVERY mark drawn; starts OFF | `interactions/elements/markRulers` |
| **Hide all** | nothing of the above; pressing it again brings the rows back as they were | — |

**Key**: `Alt+Shift+H` for Hidden objects, Sibelius's own (its reference 2022.3, the shortcut list). It has none for
the other rows, and neither do we. (`Ctrl+Shift+H` hides the rest itself.)

## The rules

- ⭐ **Switched off = drawn as if for print.** `rendering/invisibles.audienceFor` answers *paper* for that kind, and the
  print audience already knows what to leave out. ⛔ No second way of hiding.
- ⭐ **The music never moves.** A hidden rest still fills its beat and holds its column. View state is not in the
  layout key.
- ⭐ **What cannot be seen cannot be touched** (Sibelius: *"invisible and uneditable"*). No press lands on it, `←`/`→`
  pass over it, and it is let go if it was selected. A passage may still CONTAIN one: it is music, so it is copied
  with the rest.
- Switching a row off never undoes anything: the line stays broken, `Enter` still works.
- **Remembered by the browser**, where the windows' places are (`utils/browserStorage`), ⛔ not by the score.
  ⭐ **Nothing remembered ⇒ everything shows** (his rule), but the rulers, which start off (his too). ⚠️ Sibelius starts with hidden objects off; we do not.
- While *Hide all* is on, pressing one row shows that row alone.
- ⛔ The dashes between a pedal's two signs are not an attachment line: they are a handle you can grab.

## ⭐ More things will be hideable — how the next one joins

He expects more hidden objects than the rest and the barline (*"in the future we will have more hidden objects"*):
notes, texts, dynamics, clefs… ⛔ Each one does NOT get a row in the menu. It joins **Hidden objects**:

1. **Ink**: hand its drawn group to `applyHiddenTreatment(group, audience)`, with the audience
   `audienceFor('hiddenObjects', …)` — gray, gone from the screen, or gone from paper, all three answered.
2. **Presses**: register it with `ElementInfo.unseen` when it is not drawn, and have its `hit` skip those.
3. **Keyboard and selection**: one more question in `interactions/state/unseen`.

A new icon about the LAYOUT (a page break, a locked line) joins **Layout marks** instead.
