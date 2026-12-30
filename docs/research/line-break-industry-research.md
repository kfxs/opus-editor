# Forced line breaks (system breaks): the commercial editors

> **Findings only.** ⛔ Nothing here is a decision; §8 lists what a plan has to choose.
>
> Written 2026-12-30. Covers Sibelius in depth, then Dorico and Finale, then Flat, Soundslice and Guitar Pro.
> MuseScore's source and the engraving books are in `line-break-engines-research.md` and
> `line-break-books-research.md`.

**Tags.** No tag = stated in the source named beside it. **[I]** = my inference. **[OPINION]** = a user said it.
**[SEEN]** = read off a real screenshot. **UNKNOWN** = I found no source; it does NOT mean the program lacks it.

**Sources**

| short name | what | where |
|---|---|---|
| **S26** | Sibelius Reference Guide 2026.5 (926 pp.); printed page = PDF page − 56 | https://resources.avid.com/SupportFiles/Sibelius/2026.5/Sibelius_Reference.pdf (85 MB, not kept) |
| **S22** | Sibelius Reference 2022.3; printed page = PDF page − 5 | `reference/sibelius/sibelius-2022.3-reference.pdf` |
| **S6** | Sibelius 6.1 Reference | `reference/sibelius/sibelius-6.1-reference.pdf` |
| **MS** | Sibelius ManuScript Language Guide 2022.3 | `reference/sibelius/manuscript-language-guide-2022.3.pdf` |
| **V** | "Sibelius System & Page Formatting", xlfph, a screen recording of a trial copy | https://www.youtube.com/watch?v=LkSjx2f7kX4 |
| **D** | Dorico Pro Help 6.2 | https://www.steinberg.help/r/dorico-pro/6.2/en |
| **F** | Finale manuals (Windows online, 2011, 2012) | https://usermanuals.finalemusic.com/FinaleWin/Content/Finale/Measure_layout.htm |

---

## 0. Synthesis

- 🚨 **In Sibelius a line break is `Return`. `Ctrl+Return` is the PAGE break.** Every edition checked agrees: 6.1, 2022.3
  and 2026.5. The copy is deliberate: *"Sibelius even uses the same shortcuts for breaks as most word processors"* (S26 p. 668).
- 🚨 **Sibelius's command takes a BARLINE, not a bar**, and the line ends at that barline.
- ⭐ **There are two opposite conventions.** Sibelius: the selected thing ENDS the line. Dorico, Finale, Flat and Soundslice:
  the selected thing STARTS the next line.
- ⭐ **The Sibelius icon is a small blue return arrow (↵ shape), and it is drawn TWICE**: above the barline that ends the line,
  and above the start of the next line. Deleting either one removes the break.
- ⭐ **The user is right that the marks are font glyphs**, but the font is **Opus Special**, not Opus. Proved for three of the
  family; for the solid arrow itself it is a strong inference (§2.2).
- **Delete on the icon removes the break** in Sibelius, Dorico and Flat.
- **The break belongs to a layout, not to the music**, in Sibelius (score and each part) and Dorico (each layout and frame chain).
- **The line before the break is stretched to full width** in Sibelius and Finale. No threshold is documented for it.
- ⚠️ **The big trap is Dorico's**: a break that also *forbids* breaks until the next one. Delete the second and everything
  after the first is crushed into one line (§7).

---

## 1. The command

| | shortcut | what is selected | the break falls | toggle? |
|---|---|---|---|---|
| **Sibelius** | `Return` (main keyboard); *Layout ▸ Breaks ▸ System Break* | a barline | **after** the bar: at that barline | **yes** |
| **Dorico** | `Shift+S` in Engrave mode; *Insert System Break* in the Formatting panel | any note or item | **before** it: snaps to the preceding barline by default | not documented |
| **Finale** | none found; Measure tool, double-click the bar, tick *Begin a new staff system*, then *Update Layout* | a measure | **before** the measure | a checkbox |
| **Flat** | none found; the *System break* tool | cursor in a measure | **before** it | **yes** |
| **Soundslice** | none found; *Toggle line break* | a note or rest in the bar | **before** the bar | **yes** |
| **Guitar Pro 8** | none found; *Bar ▸ Force Line Break* | a bar | *"to start a new system"*; side not stated | UNKNOWN |

### Sibelius

- **How**: *"Select the barline at which you want to break"*, then *"choose System Break (shortcut Return, on the main
  keyboard) or Page Break (shortcut Control+Return or Command+Return)"* (S26 p. 668; S22 p. 651; S6 p. 433 and §8.5).
  The shortcut list calls it *"System Break on/off"* (S22 p. 763).
- **Removing**: *"just do exactly the same as above, or select the layout mark symbol … and press Delete"* (S26 p. 668).
- **Several at once**: Ctrl-click several barlines and press `Return`; or select one and *Select More* to take them all (S26 p. 672).
- **On an automatic break** the same key cycles *"three states: auto, suppressed and manual"* (S26 p. 667).
- **Another way in**: the Inspector's Bars panel has a drop-down of the break at the selected barline (S22 p. 210).
- **With a bar, a range or a note selected**: **UNKNOWN**. The manual only ever says barline. Mailing-list posts disagree,
  and I could read them only as search excerpts (the site answers 403): one says a barline is required, another in the same
  thread says it is not (https://www.freelists.org/post/sib-access/system-breaks-and-question-about-chord-symbols,1 and `…,10`).
- **The last bar**: **UNKNOWN**.

### Dorico

- *"A system break is inserted at the rhythmic position of the earliest selected item. If breaks are disallowed within bars, it
  snaps to the preceding barline."* So a range gives ONE break, at its start.
  ([Inserting](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/page_formatting/page_formatting_system_breaks_inserting_t.html))
- Breaks inside a bar are a preference: *Snap system and frame breaks to barlines when creating*
  ([Allowing/Disallowing breaks within bars](https://www.steinberg.help/r/dorico-pro/6.2/en), Preferences ▸ Note Input and Editing).
- `Shift+S` is not available in Write mode because it ends slurs there. A Steinberg developer adds that a break needs to know
  which frame it is in, and Write mode does not (https://forums.steinberg.net/t/112490, posts 7 and 12).

---

## 2. The icon

| | looks like | where | colour | prints? | shown / hidden |
|---|---|---|---|---|---|
| **Sibelius** | solid return arrow: right, down, back left to an arrowhead | above the top staff, **at both sides of the break** | blue; orange if only in this part | only if the user asks | *View ▸ Invisibles ▸ Layout Marks*, on by default |
| **Dorico** | a text label, white **SYSTEM BREAK** on a purple flag | above the staff, at the first position of the new line | purple; solid when selected, translucent when not | no, by default | *View ▸ Signposts ▸ System Breaks* |
| **Finale** | an arrow going down then right (2011); a white return arrow on a grey button (current manual) | on the measure that starts the line; exact spot UNKNOWN | black / grey | no | *View ▸ Show ▸ Page Layout Icons* |
| **Flat** | return arrow (the tool's icon) | on the page; exact look UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |

### 2.1 Sibelius, from the manual and from real screenshots

- *"layout marks appear at both sides of a break: a system break, for example, shows a symbol above the barline at the end of
  the system, and above the initial barline at the start of the next system"* (S26 p. 672).
- **Colours** (S26 p. 671): blue = in the score or showing through to the parts; orange = only in this part; red = a "bad"
  automatic page break.
- **Printing**: *"If you want to, you can print your score with these options included (with, for example, … layout marks in
  blue)"* (S22 p. 742).
- **[SEEN]** in V at 0:38, a grand staff: one icon per side, over the TOP staff only. The end icon sits over the barline and a
  little left of it; the start icon sits left of the line's beginning, clear of the bar number.
- **[SEEN]** measured on that frame (staff space ≈ 8.5 px, so ± 0.1): about **1.4 spaces wide, 1.3 high**, its bottom about
  **3.5 spaces above the top line**. One default score, not a published rule.

**The family of marks** (S26 p. 671, S22 p. 654, S6 p. 596: the same drawing in all three):

| mark | drawing |
|---|---|
| manual system break | solid return arrow |
| automatic system break | the same arrow, dotted |
| suppressed automatic system break | the dotted arrow, crossed out |
| manual page break | a page with a folded corner |
| automatic page break / none suitable / suppressed | dashed page / with a small × / crossed out |
| special page break / suppressed | page with a dashed page inside / crossed out |
| keep bars together | two arrows pointing at each other |
| after *Make into Page* | a page full of lines, above each barline |
| section end | thin + thick barline |
| split multirest | a multirest bar cut in half |

⭐ One system: **solid = the user did it, dotted = the program did it, crossed = the user refused it.**

### 2.2 Is it a font glyph?

**Yes for the family; the font is Opus Special.**

1. The 6.1 manual shows three marks inline in its text, and in the PDF they are characters of an embedded font named
   **`OpusSpecial`**: the dotted system break is code **U+F0D6** (S6 p. 589), the good and bad page breaks are **U+F0FE** and
   **U+F0FF** (S6 p. 590). I extracted this from the PDF. In 2022.3 the same place prints `÷`, which is what code D6 gives in
   an ordinary Mac encoding: the font was lost there [I].
2. The marks are ordinary entries of the symbol table. *Layout Marks* is a row of *Edit Symbols* (S22 p. 649), described as
   *"Used by Sibelius to show page/system breaks etc.—it's unlikely you'll want to use these"* (S22 p. 366). ManuScript has
   `BreakSymbols` at index 464 (MS p. 132).
3. Objects *"are drawn using a symbol, which itself is a character or combination of characters from a music font"*
   (S22 p. 685), and *Special symbols* are those *"not found in any other font except Opus Special, Reprise Special, Helsinki
   Special and Inkpen2 Special"* (S22 p. 686).

**Not proved:** the code of the SOLID arrow. The big tables draw it as outlines, not as a character. That it is in Opus Special
beside its dotted twin is [I].

**SMuFL has no such glyph.** In SMuFL 1.4's `glyphnames.json` (2,932 names) the nearest are `systemDivider` and
`splitBarDivider`, which are printed signs with other meanings. So a SMuFL font cannot be expected to supply it, and ours will
have to be drawn.

### 2.3 Dorico

- *"Selected signposts appear solid, while unselected signposts appear translucent."* Signposts at one place *"stack vertically
  so that they do not overlap"*, and *"are considered annotations and are not printed by default"*
  ([Signposts](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/write_mode/write_mode_visual_elements/write_mode_signposts_c.html)).

### 2.4 Screenshots on disk

All in `reference/line-break/` (gitignored). Each was opened and checked.

| file | shows | source |
|---|---|---|
| ⭐ `sibelius-system-break-both-marks_video-LkSjx2f7kX4_0m38.png` | the whole window: both blue marks, the ribbon's Breaks group | V at 0:38 |
| ⭐ `sibelius-system-break-end-of-line_crop12x.png` | the mark over the barline, enlarged | crop of the same |
| `sibelius-system-break-start-of-next-line_crop10x.png` | the mark at the next line's start | crop of the same |
| `sibelius-page-break-both-marks_video-LkSjx2f7kX4_0m56.png` | page-break marks on two pages, and the system-break marks | V at 0:56 |
| `sibelius-system-and-page-break_crop8x.png` | arrow and page icon together, for size | crop of the same |
| `sibelius-2022.3-reference-p654-all-layout-marks.png` | the official table, sharp (vector source) | S22 p. 654 |
| `sibelius-2026.5-reference-p671-all-layout-marks.png` | the same table, current edition | S26 p. 671 |
| `sibelius-6.1-reference-p589-auto-system-break-opus-special-glyph.png` | the dotted arrow set as an Opus Special character | S6 p. 589 |
| `dorico-6.2-system-break-signpost-selected.png` | the purple SYSTEM BREAK flag, selected | [System breaks](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/page_formatting/page_formatting_system_breaks_c.html) |
| `finale-27-begin-new-system-icon.png` | grey button, white return arrow (24 px) | https://usermanuals.finalemusic.com/FinaleWin/Content/Resources/Images/toolsIcons/BeginNewSystem.png |
| `finale-2011-begin-new-system-icon.gif` | arrow down then right | https://usermanuals.finalemusic.com/Finale2011Win/Content/image396_38x28.gif |
| `finale-2011-system-lock-icon.gif` | grey padlock with a note on it | …/image794.gif |
| `finale-2011-page-break-icon.gif` | yellow page | …/image796.gif |
| `flat-system-break-tool.jpg` | Flat's tool button, a return arrow (not a mark on a score) | https://help.flat.io/assets/img/editor/system-break.jpg |

`musescore-break-icons.png` in the same folder is not from this pass.

---

## 3. Select, delete, copy, move

| | Sibelius | Dorico | Flat |
|---|---|---|---|
| **select** | click the mark | click the signpost, in Write or Engrave mode; Ctrl-click for more | click it on the page |
| **delete** | `Delete` on *"any layout mark symbol"* (S26 p. 672) | `Backspace` or `Delete` | *"Click on the system break on the page then click on delete"* |
| **copy** | UNKNOWN | in Write mode, select it and Alt-click elsewhere (user, [thread](https://forums.steinberg.net/t/system-break-in-write-mode/930540)) | UNKNOWN |
| **move by dragging** | not documented | not documented | UNKNOWN |
| **remove many** | select bars, *Unlock Format* (`Ctrl+Shift+U`) | *Reset Layout* | UNKNOWN |

⚠️ In Sibelius *Unlock Format* removes breaks, locks and *keep together* all at once, but not special page breaks (S26 p. 671).
Soundslice has *Reset all line breaks*.
([Flat](https://help.flat.io/en/music-notation-software/system-break) ·
[Soundslice](https://www.soundslice.com/help/en/creating/notations/243/line-breaks/) ·
[Dorico, deleting](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/page_formatting/page_formatting_system_breaks_deleting_t.html))

---

## 4. What the break belongs to

- **Sibelius: the end of a bar.** `BreakType` is a property of the Bar: *"The break at the end of this bar"* (MS p. 40). One value
  per bar out of eight, so a bar cannot hold two kinds of break [I]:

  | value | meaning (MS pp. 128–129) |
  |---|---|
  | `Default` | *"No break. The bar can appear anywhere."* |
  | `EndOfSystemOrPage` | **the ordinary system break**: end of a line, or of a page |
  | `EndOfPage` | the page break |
  | `MiddleOfSystem` | keep with the next bar: never at a line's end |
  | `EndOfSystem` | from Lock Format: a line's end, but not a page's |
  | `MiddleOfPage`, `NotEndOfSystem`, `SpecialPageBreak` | the rest |

  ⭐ Avid renamed `SystemBreak` and `NoBreak` because the names *"were confusing"*: what is stored is a **constraint on where
  the bar may stand**, not an instruction to break.
- **Sibelius: score and parts are separate**, with a default hand-over (S26 pp. 670–671): the score's system breaks are **not**
  shown in the parts, *"because system breaks are normally used to tidy up the formatting in the full score and are irrelevant to
  the layout of the parts"*. Page breaks become system breaks in the parts. *Keep system breaks* reverses the first rule
  (S22 p. 701). A break made in a part stays in that part. Score subsets are independent the same way (S26 p. 722).
- **Dorico: a rhythmic position, per layout and per frame chain**: *"each layout and frame chain can have system breaks at
  different rhythmic positions"* ([System breaks](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/page_formatting/page_formatting_system_breaks_c.html)).
  *Propagate Part Formatting* copies breaks between parts, never to or from a full score.
- **Dorico hangs other things on the break**: staff size and which staves are visible are changed from a break onward; doing the
  second where there is none creates one ([Hiding/Showing staves](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/page_formatting/page_formatting_staves_hiding_showing_manually_t.html)).
- **Finale: an attribute of the measure that STARTS the line.** Whether parts have their own: UNKNOWN.
- **MusicXML: the start of the next bar.** `<print new-system="yes">`, *"Normally this is the first music data within a measure"*.
  `no` means *"force the current music onto the same system as the preceding music"*
  (`reference/microtonal/standards/musicxml.xsd` line 2339). A break stored on the bar before it must shift by one on export [I].

---

## 5. The related family

| | what it does | with a forced line break |
|---|---|---|
| **Sibelius** page break | the bar ends a page | same slot; a system break on a page's last line is *"effectively the same as a page break"* (S26 p. 669) |
| **Sibelius** Make Into System (`Alt+Shift+M`) | the selected bars become exactly one line, *"locked … even if you reformat"* (S22 p. 660) | a break before and after, plus *keep together* between (V, 1:14–1:36) |
| **Sibelius** Keep Bars Together | these bars stay on one line | the `MiddleOfSystem` value on the inner bars |
| **Sibelius** Lock Format (`Ctrl+Shift+L`) | freezes the present lines; spacing inside may still move | writes a mark on each barline |
| **Sibelius** Auto Breaks | every *n* bars, or at rehearsal marks, tempo, double barlines, key changes, long multirests; with *System must be n% full* | *"obeys"* manual breaks (S26 p. 667) |
| **Sibelius** Split bar | two irregular bars, optional system break and invisible barline between (S26 p. 202) | how a break inside a bar is done |
| **Dorico** Make into System | two breaks, the first with **Wait for next system break** on | the property forbids any automatic break before the next forced one |
| **Dorico** Lock Layout | a break at the start of every line, all with *Wait* on | *Reset Layout* deletes them all |
| **Dorico** bars per system | a layout option | plain breaks are listed beside it; priority not stated |
| **Dorico** move bars (`,` and `.`) | sends bars to the previous / next line | adds breaks at both ends, with *Wait* on |
| **Finale** system locks | fixes which bars share a line: `Ctrl+L`, *Fit Measures*, or `Ctrl+↑/↓` | **the lock wins**: locked bars *"won't be affected by … Begin a New Staff System"* |
| **Finale** split point | lets a bar break inside, only *"if Finale thinks it's necessary"* | separate feature |
| **Guitar Pro, Soundslice** Prevent Line Break | this bar stays with the one before | the opposite value |

---

## 6. Interactions

| question | Sibelius | Dorico | Finale / others |
|---|---|---|---|
| **Is the line before the break stretched?** | **Yes.** *"The music will spread out so it ends at the specified point—more specifically, Sibelius spreads out the two systems leading up to the break"* (S26 p. 668). [SEEN] 7 bars, then 6, at full width where 10 had stood | full width; a user-forum regular: *"the width of the systems doesn't change"* | Finale: **yes**, *"the preceding single measure could stretch across the entire system"* |
| **Is there a threshold?** | none documented for forced breaks. *System must be n% full* is for automatic ones only | only for a flow's FINAL line: justified when more than half full. A forced line in the middle: none documented | UNKNOWN |
| **Too much music before the break** | the constraint only fixes where one bar stands, so earlier bars still wrap and a short line can appear before the break [I] | without *Wait*, music casts off *"as normal"*; with it, all is forced into one line | Soundslice shrinks spacing or zoom |
| **Inside a multirest** | **UNKNOWN** for a system break. *Split Multirest* is a separate mark | not selectable: hide or split the multirest first | Finale: UNKNOWN |
| **Inside a 2- or 4-bar repeat** | mark is shown, but *"will only take effect if you delete the repeat bars"* (S26 p. 432) | allowed, and it splits the phrase | – |
| **The bar is deleted** | not stated; stored on the bar, so it should go with it [I] | *"Any signposts in the selection are also deleted"* | UNKNOWN |
| **Bars are joined / remade** | *Make Into Bar*: the break *"will be removed and you have to add the break back"* (S22 p. 196) | – | – |
| **Bars inserted or pasted there** | UNKNOWN | UNKNOWN | UNKNOWN |
| **Galley / panorama** | can be made, mark is drawn, *"you won't see their effect"* (S6 p. 435; S22 p. 736) | galley is one endless line; whether the signpost shows there: UNKNOWN | Soundslice: ignored in Horizontal layout |

⚠️ *"Spreads out the two systems leading up to the break"*: Sibelius softens a short last line by moving bars from the line
before. Nothing else about how it shares them is documented.

Links: [Dorico final systems](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/page_formatting/page_formatting_final_system_justification_changing_t.html) ·
[Dorico deleting bars](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/notation_reference/notation_reference_bars/notation_reference_bars_deleting_t.html) ·
[forum on width](https://forums.steinberg.net/t/what-are-system-breaks-for/796274).

---

## 7. Complaints a new design should avoid

1. 🚨 **Deleting one break wrecks the rest.** *"deleting a system break collapses all the following music into one line"*
   ([2025](https://forums.steinberg.net/t/how-do-i-avoid-this-from-happening-when-i-delete-system-breaks/1013960); same in
   [2019](https://forums.steinberg.net/t/can-anyone-explain-this-crazy-train-wreck-of-a-score/122388)). Cause: *Wait for next*.
   *Lesson [I]: "break here" and "do not break until there" must be two things, and the second needs both its ends.*
2. **Breaks you cannot see.** The usual diagnosis in the 2019 thread is that the signposts were hidden:
   *"You can't filter things that you can't see"*.
3. **Breaks the user did not make.** Someone found two breaks they had not knowingly added; another says one nudge of note
   spacing creates them ([thread](https://forums.steinberg.net/t/what-are-system-breaks-for/796274)).
4. **A mode switch for a frequent act.** *"switch mode, shift-S, switch mode is inefficient every few bars"*
   ([thread](https://forums.steinberg.net/t/request-shift-s-system-break-in-write-mode/112490)).
5. **Moving the break throws away vertical spacing.** Dorico keys it to what begins the line: *"if the bar at the start of the
   system changes, the adjustment will be lost"* (Spreadbury, 2019 thread). *Relevant to anything of ours keyed by the bar a
   system opens with [I].*
6. **One stretched bar.** Finale's manual warns of it twice.
7. **Too many breaks.** Avid: *"Do not routinely put system breaks at the end of normal systems as this will cause formatting
   problems if you change the music. If in doubt, don't use a system break"* (S26 p. 668).

I found no Sibelius user complaint that I could open and read.

---

## 8. What the plan has to choose

- **The key.** Asked for: `Ctrl+Enter`. In Sibelius that is the page break and plain `Enter` is the line break. Following the
  request spends the key a later page break would want.
- **With a BAR selected, before or after it?** Sibelius breaks after, but from a barline. The programs that take a bar or a note
  (Dorico, Finale, Flat, Soundslice) break before.
- **One icon or two.** Sibelius draws two for one break; both select and delete it.
- **How the icon is drawn.** No SMuFL glyph exists.
- **What stores it.** Commercial practice puts it with the layout: Sibelius per score/part, Dorico per layout.
- **A very short line**: stretch it (Sibelius, Finale) or apply a threshold (nobody documents one for a forced break).

## 9. Still UNKNOWN, and dead routes

**UNKNOWN**: Sibelius `Return` with a bar, range or note selected, and at the last bar; the solid arrow's code in Opus Special;
Sibelius copying a passage that holds a break; a Sibelius break inside a multirest; bars inserted at a break, in any program;
whether Finale parts have their own; Flat's mark on the page; Guitar Pro's side of the bar. StaffPad and Notion: nothing found.

**Routes**
- ⭐ `resources.avid.com/SupportFiles/Sibelius/<version>/Sibelius_Reference.pdf` answers for 2024.10, 2025.10 and 2026.5.
- ⭐ Dorico help text: `https://www.steinberg.help/api/khub/maps/BYbh2hvBDwUCjSijIhHcqA/topics` (list), then `/topics/<id>/content`.
- ⛔ `archive.steinberg.help` now answers 403. The reference README still lists it as the working route.
- ⛔ `freelists.org`: 403. `rpmseattle.com/of_note/?p=…`: now lands on Scoring Notes, 404.
- `usermanuals.finalemusic.com/FinaleWin/…`: pages that exist answer; wrong names give 403, not 404.
