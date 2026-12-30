# Hand-made spacing when the line breaks somewhere else: the commercial editors

> **Findings only.** ⛔ Nothing here is a decision; §8 lists what a plan has to choose.
>
> Written 2026-12-30. Sibelius in depth, Dorico and Finale short. MuseScore is a separate pass.
> The break itself is in [line-break-industry-research.md](line-break-industry-research.md).

**Tags.** No tag = stated in the source named beside it. **[I]** = my inference. **[DEV]** = a developer of the program said it.
**[USER]** = a user or a review said it. **UNKNOWN** = I found no source; it does NOT mean the program lacks it.

⚠️ I ran no copy of Sibelius, Dorico or Finale. Nothing here was measured on a page.

**Sources**

| short name | what | where |
|---|---|---|
| **S26** | Sibelius Reference Guide 2026.5; printed pages (PDF page − 56) | https://resources.avid.com/SupportFiles/Sibelius/2026.5/Sibelius_Reference.pdf |
| **S22**, **S6** | the 2022.3 and 6.1 References | `reference/sibelius/` |
| **MS** | ManuScript Language Guide 2022.3; printed pages (PDF page − 5) | `reference/sibelius/manuscript-language-guide-2022.3.pdf` |
| **CHAT n** | sibelius.com's old help forum, thread n | `https://www.sibelius.com/cgi-bin/helpcenter/chat/chat.pl?com=thread&start=n&groupid=3&guest=1` |
| **SN** | Scoring Notes (reviews and tips; the 2010-era posts are by Daniel Spreadbury, then of Sibelius) | links in the text |
| **D** | Dorico Pro Help 6.2, and the Version Histories | links in the text |
| **ST n** | Steinberg forum, thread n | `https://forums.steinberg.net/t/n` |
| **F** | Finale manual, Windows online | https://usermanuals.finalemusic.com/FinaleWin/ |
| **MUSX** | `musxdom`, a third-party description of Finale's file, tested against real files | https://github.com/rpatters1/musxdom, `src/musx/dom/Others.h` |

---

## 0. Synthesis

- ⭐ **Sibelius keeps hand note spacing when the lines change.** The manual says so for the largest re-line there is, normal
  view to Panorama and back (§2). A break by itself is nowhere listed as something that resets it.
- 🚨 **It is NOT a fixed distance there.** It is justified with the rest of the line: *"the adjusted spacing may be narrower
  or wider when you switch back to normal view, because Sibelius then has to justify the spacing"* (S26 p. 748).
- **The exact arithmetic is UNKNOWN**: whether a hand-made gap is multiplied like the others or only shares an equal addition.
- **Finale does scale it**, and its file shows how (§6.2). **Dorico avoids the question**: a hand adjustment writes a break at
  both ends of the line, so the line cannot change.
- ⭐ **What destroys hand spacing in Sibelius is EDITING, not breaking**: a respace of the bar, by command or by itself (§3).
- **Staff distance for one system**: Sibelius's rule for a system that starts at another bar is **UNKNOWN**. Its two documented
  relatives (indent, staff size) both follow the bar that opens the system (§4). Dorico first dropped the distance, and since
  3.1 keeps it by the system's place in the frame. Finale files it under the system's number.

---

## 1. Sibelius: what the gesture changes, and what is stored

| gesture | what changes | source |
|---|---|---|
| drag a note or rest, or `Alt+Shift+←/→` | the space at that rhythmic position, on every staff | S26 p. 689; *"the entire beat in your score stays aligned, with all the music on that beat moving as well"* ([SN](https://www.scoringnotes.com/tips/horizontal-note-spacing-in-sibelius/)) |
| the same keys on a passage or a bar | the passage is squashed or spread *"proportionally"* | S26 p. 689; the word is from the same SN page |
| drag a barline | the width of *"a completely empty bar or of a multirest"* | same SN page. The Reference only says note spacing includes *"notes, chords, rests and barlines"* (p. 689) |
| *X* in the Inspector | one note, moved off its place; an offset in spaces, not spacing | S26 p. 691 |
| *Gap before bar* in the Inspector | the indent if the bar starts a system, else a gap in a split system | S26 p. 217 |

- **There is no separate "bar width"** in the manual or in ManuScript. A bar is widened by spreading its notes. **[I]** So
  Sibelius has one kind of horizontal override where we have two (`barWidth.stretch` and `leadingSpace`).
- **What is stored: UNKNOWN.** ManuScript has no property for a note's spacing. `NoteSpacingRule` (MS p. 65) is the house rule,
  `Bar.Respace()` only *"Respaces the notes in this bar"* (MS p. 40), and `Dx` is the X offset.
- **[I]** What is stored behaves like *an unjustified width after each position*, which justification then stretches. Three
  documented facts point there: the rule's values are *"the unjustified space after"* a note (S26 p. 690); a new rule leaves
  *"the existing spacings … unaffected"* until a reset (S26 p. 688), so every note already carries its own spacing; and hand
  adjustments are shown in Panorama, where the line's stretch is different (§2).
- **It belongs to a view of the score.** Score, each part and each score subset have their own note spacing (S26 pp. 706, 722).

---

## 2. Sibelius: after a break, when the line is justified again

**How a line is justified.** Bars are fitted at the rule's spacing, *"and then any leftover space is added evenly between all the
notes, spreading them out until they reach the right margin"* (S26 p. 684). Elsewhere the manual calls it *"the variable
justification factor used on every system"* (S26 p. 748). ⚠️ *Added evenly* and *factor* are different sums; the manual does not
settle which.

**Is hand spacing kept?** The clearest statement is about Panorama, where the whole score is one line with a fixed stretch:

> *"any manual adjustments you make to note spacing are shown in Panorama, so if you widen the spacing of a bar in normal view …
> those adjustments are shown in Panorama as well. Be aware also that if you adjust the note spacing in Panorama, the adjusted
> spacing may be narrower or wider when you switch back to normal view, because Sibelius then has to justify the spacing to make
> the music fit the width of the page."* (S26 p. 748; same in S22 p. 736 and S6 p. 436)

| question | answer |
|---|---|
| Kept when bars move to another line? | **Yes [I, strong]**: it survives the change of lines above, and no source lists a break as a reset |
| A fixed distance? | **No**: *"narrower or wider"* after justification |
| Does it scale? | It changes with the line's stretch. Whether by the same factor as its neighbours: **UNKNOWN** |
| Lost? | Not by the break. See §3 for what does lose it |
| **A line made emptier** (a break; fewer bars) | **[I]** the adjusted gap grows with the rest |
| **A line made fuller** | gaps shrink towards each object's *Minimum Space*; *"Only if Sibelius cannot fit the total minimum spacings … will it have to squash them even closer together"* (S26 p. 691). A tightening by hand can then jump: next paragraph |

⚠️ **On a full line, hand spacing is not steady.** [DEV] Spreadbury, 2010: with `Shift+Alt+←` *"the system justification algorithm
reaches a tipping point and that's where the jump occurs"*, and the cure is *"to steal some space from elsewhere in the system"*
(CHAT 488785). So Sibelius lays the whole system out again after each nudge, hand spacing included.

**A line whose bars are locked** behaves as ours does when one bar is widened: *"the note spacing in the surrounding bars on that
system become more compressed"* ([SN](https://www.scoringnotes.com/of-note/sibelius-quick-tip-to-widen-or-squash-note-spacing/)).

**No source tests the exact case** (widen, press `Return`, compare).

---

## 3. Sibelius: what discards or protects it

| action | hand note spacing |
|---|---|
| **Reset Note Spacing** (`Ctrl+Shift+N`) | discarded in the selection: *"reset it to default"* (S26 p. 689) |
| **Entering or deleting notes** | respaced, always: *"entering or deleting notes still results in note respacing"* (S26 p. 693). How far from the edit: UNKNOWN |
| **Other edits** (lyrics, chord symbols, accidentals, ties, transposing, respelling…) | respaced by default. Since 2025.7, with *Auto-Respace* off, *"any manual edits to note layout in the score stay in place"* (S26 p. 693, with the list) |
| **A new Note Spacing Rule**, or a house style with one | kept: *"the existing spacings are unaffected"* until a reset (S26 p. 688) |
| **Adding or removing staves in a part** | *"the note spacing of the entire part is reset"* (S26 p. 705) |
| **Opening an old score with *Optical note spacing* ticked** | *"Overrides any manual adjustments"* (S26 p. 28) |
| **Lock Format** | does not protect it. It *"stops the bars from reflowing"* but *"doesn't prevent spacing changes within a system"* (S26 p. 676) |
| **Make Into System** | fixes which bars share the line. Not stated for spacing; it is listed as one way to *"condense or expand"* a passage (S26 p. 689) **[I]** so it re-justifies |
| **Auto Breaks, a system break** | not listed as a reset anywhere. A review advises a break AND a reset to clear one bad gap ([SN](https://www.scoringnotes.com/reviews/sibelius-2018-4-released/)); **[I]** the break alone does not respace |
| **Magnetic Layout** | *"does not change the note spacing … or the staff spacing"* (S26 p. 659) |

⭐ The *Auto-Respace* list of what no longer respaces has edits to the music only. Breaks are not in it.

---

## 4. Sibelius: staff distances set for one system

**The gesture and its reach.** Select a bar and drag (`Alt+↑/↓`): the gap above that staff changes. *"Precisely which staves and
systems move is determined by the extent of your initial selection"*, and *"selecting a bar is sufficient"* (S26 pp. 654–655).

**What it is attached to: not stated.** ManuScript clears it by bar: `Bar.ResetSpaceAroundBar(above, below)` *"for the given
bar"* (MS p. 40) and `Staff.ResetSpaceAroundStaff(above, below, from bar, to bar)` (MS p. 85). There is no call to read it.
**[I]** It is filed under bars of one staff, probably every bar of the system. Not proved.

**When another bar opens the system: UNKNOWN.** No manual, developer or forum statement found. The two nearest documented cases:

| relative | attached to | when the breaks move |
|---|---|---|
| **indent of one system** | *"set for that particular barline only"* | *"to keep the format the same you're recommended to put a system or page break at the end of the preceding system"*. Otherwise, mid-line, it becomes a gap that makes *"a divided system"* (S26 p. 176) |
| **staff size for one system** (since 8.5) | the selected bars; it makes system breaks around them (S26 p. 217) | if bars of different sizes share a line, *"Sibelius will use the staff size of the first bar in the system"*; if you delete the breaks *"you may lose any staff size changes"* ([USER], [SN](https://www.scoringnotes.com/news/sibelius-8-5-introduces-staff-sizes-on-a-per-system-basis/)) |

**What is documented about how long it lasts**

- It holds *"until you reset the position of the staves"*, and until then ignores changes to the default spacing (S26 p. 655).
- It is protected from *Auto-Optimize* (S26 p. 654). [USER] It lasts *"until either Optimize Staff Spacing is invoked for that
  staff, or Reset Space Above or Below"*, and a solid staff ruler marks a hand-set gap, a dashed one an automatic gap
  ([SN](https://www.scoringnotes.com/reviews/sibelius-2020-1/)).
- Vertical justification still acts around it, *"without affecting your ability to adjust the distance"* (S26 p. 653).
- Panorama has its own staff distances: they change *"without it affecting normal view"* (S26 p. 748). Note spacing, by contrast,
  is shared with Panorama.

---

## 5. Complaints

1. **An edit wipes hand spacing.** One added note, and *"a week of work on layout of the score was completely gone"*. A regular's
   answer: *"There is no way to 'lock formatting' of the positions of notes"* (CHAT 727292).
2. **A fix in one bar undoes another.** *"I manually correct the spacing in one bar and then this adjustment is completely lost
   while I correct the spacing in quite DIFFERENT bar"* (CHAT 488785, answered by Spreadbury, §2).
3. **A dragged barline is not protected** from a reset, nor by *Lock Format* (CHAT 685065, version 6).
4. **Absurd staff distances after bars change system.** After splitting a bar and moving it to the next or previous system with
   *Make Into System*, in imported MusicXML: *"the system spacing is beyond absurd (staves on top of each other, for example…)"*
   ([2010](https://www.sibeliusforum.com/viewtopic.php?t=4970)). Cause not established. It is the only report found that joins a
   hand-made break and staff distance.
5. **Staves that ignore the settings**, because they were dragged once, long ago (CHAT 722452). Spreadbury later doubted the easy
   drag: *"I often wonder whether we were right to make changing vertical staff spacing by dragging the staves up and down so
   easy"* ([SN](https://www.scoringnotes.com/tutorials/tutorial-layout-formatting-sibelius-5/)).

⭐ I found **no** complaint that a system break lost or distorted hand NOTE spacing. That is weak evidence, not proof.

---

## 6. Dorico and Finale

### 6.1 Dorico

- **Note Spacing tool**: moves a rhythmic position on every staff of the system; it *"increases/decreases the spacing to the left"*.
- ⭐ **The line is locked at once**: *"System breaks are automatically inserted at the start/end of each system in which you adjusted
  note spacing"*
  ([Adjusting note spacing](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/engrave_mode/engrave_mode_note_spacing_individual_rhythmic_positions_t.html)).
  The reason: *"This ensures that making spacing adjustments does not cause the casting-off of your layout to change"*
  ([1.1.10 history](https://blog.dorico.com/wp-content/uploads/2017/08/dorico-version-history-1.1.10.pdf), p. 26).
- **If the line changes anyway**: Lillie Harris, author of the manual, 2021: *"your tweaks would be in a different context and also in
  previous versions would have been lost entirely"* (ST 731226). So today they are kept **[I]**. Whether they scale: **UNKNOWN**.
- Users dislike the surprise breaks: *"driving me completely bonkers"* (same thread, post 10).
- **Staff spacing, before 3.1**: *"if the bar at the start of the system changes, the adjustment will be lost"*, though *"it's OK for a
  bar to drop off the end"* [DEV] (ST 122388).
- ⭐ **Since 3.1 (January 2020)**: *"Even if the rhythmic position of the start of the system changes, provided the same number of systems
  are present in the music frame"* and the staff is shown, *"the adjustment will be applied"*
  ([3.1 history](https://blog.dorico.com/wp-content/uploads/2020/01/Dorico_3.1_Version_History.pdf), "Maintaining staff spacing
  adjustments"). [DEV] 2023: *"they are indexed by page according to the number of systems on that page"* (ST 869127).
- **The cost of that**: after bars were added, a user found *"spacing adjustments on systems I never touched, and spacing adjustments
  missing from systems where I applied them"* (ST 708552, 2021).
- The manual still warns: they are *"automatically deleted if the frame in which they occur changes"*
  ([Staff spacing](https://www.steinberg.help/r/dorico-pro/6.2/en/dorico/topics/page_formatting/page_formatting_staff_spacing_c.html)).

### 6.2 Finale

- **Bar width**: stored on the measure, and it is an ideal, not the drawn width: *"'Ideal' measure width in Evpu. Page layout determines
  actual width"* (MUSX). The plug-in kit calls it the *"(relative) measure width"* (https://pdk.finalelua.com/class_f_c_measure.html).
  *Update Layout* *"justifies the measures with the page margins"* (F, Music spacing). **So a hand-set width stretches with the line [I].**
- **Beat positions**: each bar has a beat chart whose handles move a beat in all staves (F, Beat positions).
- ⭐ **When the user moves one, his positions become the new ideal ones and the minimums are switched off**: *"Finale transitions the array
  from automatic to manual"* and sets the first minimum to 0 *"and all others … to 1"*. Justification works with *"scaled ideal
  positions"* (MUSX, `BeatChartElement`). **[I]** A hand-made gap therefore grows and shrinks by the same factor as its bar.
- **A break or Update Layout** moves bars and re-justifies. It does not respace the notes: that is a separate command (F, Music spacing).
- **What discards it**: *Music Spacing*, which also runs by itself while entering notes unless *Automatic Music Spacing* is off. For
  notes dragged one by one there is a choice of *Clear · Ignore · Incorporate* (F, Document Options ▸ Music Spacing).
- **Staff distance for one system** is an array filed under the **system** (MUSX, `StaffUsed`, *"the SystemCmper of a system"*), not under a
  bar. **[I]** It would stay with the third system when other bars come to stand there. What *Update Layout* really does: UNKNOWN.

---

## 7. The same, beside ours

| situation | Sibelius | Dorico | Finale | ours today |
|---|---|---|---|---|
| hand space before a note, line re-justified | kept; justified with the line, not fixed | kept; the line is locked first | kept; scales [I] | kept; **fixed**, up to a cap of 60 % of the line |
| hand-widened bar, line re-justified | the same thing as the row above | no such thing | kept; scales [I] | kept; the extra is a **fixed amount** taken from the neighbours |
| hand-narrowed bar | the same thing again | – | kept; scales [I] | its claim falls, so it **does** share in the stretch |
| staff distance, another bar opens the system | **UNKNOWN** | kept, by place in the frame | filed by system number | not used; returns if its bar opens a line again |
| adding notes in the bar | hand spacing respaced | moved along with the music (3.1 and later) | respaced if automatic | kept |

- **Kept through a break: we agree with all three.**
- ⚠️ **Fixed while the music stretches: no source supports it.** Sibelius's manual contradicts it, Finale's file contradicts it,
  Dorico's is unknown. On an emptier line our hand-made gap looks smaller beside its neighbours than the user left it; on a fuller
  line, larger.
- ⚠️ `docs/plans/bar-width-plan.md` ("Open", 2) keeps the gap fixed *"following Finale/Dorico"*. I found nothing behind that for
  either program.
- Ours keeps hand spacing through edits, which is what Sibelius's users ask for (§5).
- Our staff distance follows Dorico's rule before 3.1, except that we do not delete the value. Dorico replaced that rule.

---

## 8. What a plan has to choose

- **Fixed or stretched** for the space before a note and the wider bar. Sibelius and Finale stretch; ours does not.
- **If stretched, by what sum**: the line's own factor (Finale) or an equal share of the leftover (one reading of Sibelius).
- **Which system a staff distance follows** when another bar opens it: the opening bar only (ours), any bar it was set on (a reading
  of Sibelius's per-bar reset), or the place on the page (Dorico, Finale). Each has a known fault: lost, spread to two systems, or
  landed on the wrong music.
- **Whether to protect the line** as Dorico does, by writing breaks. Users dislike breaks they did not make.

## 9. Still UNKNOWN, and routes

**UNKNOWN**: how Sibelius stores a note's spacing; whether a hand-made gap scales by the line's factor or by an equal addition; what
Sibelius does with a system's staff distance when another bar opens it, and when a line joins bars with different distances; how far
an edit's automatic respace reaches; whether Dorico scales an adjustment; what Finale's *Update Layout* does to per-system staff
distances.

⭐ **The first three need a short test in a real copy of Sibelius**: two equal bars, widen one, note the two widths, press `Return` to
empty the line, compare the ratio; then drag one staff on system 2, move the break by one bar, and look.

**Routes**
- ⭐ **sibelius.com's old help forum still answers**, with developer posts (address in the table above; `http` and `https`). It has no
  search left: thread numbers come from a web search. Post dates carry no year.
- ⭐ `forums.steinberg.net/t/<n>.json` gives whole threads. `blog.dorico.com/wp-content/uploads/…Version_History.pdf` answers.
- ⭐ MUSX's header comments explain Finale's stored numbers; the PDK pages at `pdk.finalelua.com` name them.
- ⛔ `vi-control.net`: 403 (a thread there asks for exactly this lock in Sibelius; unread). ⛔ `rpmseattle.com/of_note/…` lands on
  Scoring Notes; the article is at `ofnote.nycmusicservices.com`. The Sibelius 5 layout video is lost.
- Copies of every page quoted: `reference/hand-spacing-reflow/` (gitignored), with the manuals as text.
