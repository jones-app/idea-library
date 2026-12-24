# Components

The parts the examples are built from. Each entry says when to use it, how it
looks and how it behaves. Sizes, colours and names refer to the tokens in
[README.md](README.md). Write the CSS in the page; don't copy a shared file.

Contents: [Page header](#page-header) · [Card](#card) ·
[Section label](#section-label) · [Tab bar](#tab-bar) ·
[Back button](#back-button) · [Segmented control](#segmented-control) ·
[Buttons](#buttons) · [Fields](#fields) ·
[Select](#select) · [Checkbox and switch](#checkbox-and-switch) ·
[Chips](#chips) ·
[Stepper](#stepper) · [List row](#list-row) · [Stat tile](#stat-tile) ·
[Progress bar](#progress-bar) · [Chart](#chart) ·
[Empty state](#empty-state) · [Collapsible section](#collapsible-section) ·
[Dialog](#dialog) · [Sheet](#sheet) · [Toast and undo](#toast-and-undo) ·
[Data menu](#data-menu) · [Game overlay](#game-overlay) · [HUD](#hud) ·
[On-screen controls](#on-screen-controls) ·
[Panel over a canvas](#panel-over-a-canvas) ·
[Piece controls](#piece-controls)

## Structure

### Page header

- **Use:** every utility page, once, at the top. Expressive and full-screen
  pages have none.
- **Looks:** one row. The title on the left (`<h1>`, 22px, 700, may start with
  the page's emoji), at most two controls on the right: an outlined icon button
  for the data menu or settings, and a unit or period picker if the whole page
  depends on it.
- **Behaves:** the title wraps instead of pushing controls off screen
  (`min-width: 0`). It scrolls away with the page; only a page with tabs keeps
  the header sticky.
- **Not:** a subtitle that explains the app, a logo, a row of five buttons.

### Card

- **Use:** to group things that belong together: a form, a list, a chart.
- **Looks:** `--surface`, 1px `--border`, `--radius`, 14–16px padding, no
  shadow. Cards stack with a 12px gap.
- **Behaves:** static. A card that can be tapped as a whole shows it with a
  chevron or a pressed state and is a real `<button>` or link.
- **Not:** cards inside cards. Inside a card, separate with a divider line or
  space.

### Section label

- **Use:** the heading of a card or of a group of rows.
- **Looks:** `<h2>`, 12px, 600, uppercase, `letter-spacing: .08em`, `--muted`.
  A count, total or small action may sit at the right end of the same row in
  normal case.
- **Not:** a second style of heading on the same page. Titles of things
  (a recipe, a plant) are 18px, 600, in `--fg`.

## Navigation

Which pattern to use is in [README.md](README.md#navigation).

### Tab bar

- **Use:** three to five separate areas people keep switching between (Today /
  History / Settings). One screen needs no navigation, and two to four views of
  the same thing are a [segmented control](#segmented-control). More than five
  areas are a home screen that lists them.
- **Looks:** full width at the bottom edge, `--surface` with a 1px `--border`
  on top and no shadow. Equal tabs, each a 20px SVG icon over a one-word 12px
  label, at least 48px tall. The selected one is `--accent`; the others are
  `--muted`.
- **Variants:** the selected tab is also marked by a tinted **pill** behind its
  icon, or by a 3px `--accent` **line** at the bar's top edge, 40px wide and
  centred above it. The line is one element that slides to the new tab in
  `--dur` with `--ease-move`, and jumps under reduced motion. Either is fine; a page uses one.
- **Clear of the edges:** the background runs to the bottom of the screen and
  the tabs stay above the home indicator, with
  `padding-bottom: max(8px, env(safe-area-inset-bottom))` and
  `viewport-fit=cover` in the viewport meta. The page's bottom padding is the
  bar's height plus 16px, and toasts sit 12px above the bar. Dialogs and
  sheets cover it.
- **Behaves:** `<nav aria-label>` with buttons and `aria-current="page"`. The
  view cross-fades. The selection is saved, each tab keeps its scroll
  position, and tapping the current tab scrolls to its top. If the keyboard
  pushes the bar up, it hides while a field has focus.
- **Not:** Add or another action as a tab; a second row of top-level tabs at
  the top; a bar on an expressive or full-screen page.

### Back button

- **Use:** the top left of every detail screen opened from a list.
- **Looks:** a quiet 44px button, a chevron and the name of the screen it
  returns to ("‹ Recipes"), above that screen's title.
- **Behaves:** returns to the same place in the list. The page never relies on
  browser history: Jones shows no browser controls, and the system back
  button or edge swipe can leave the page altogether.
- **Not:** a bare arrow, which reads like the one Jones shows above the page.

### Segmented control

- **Use:** switching between two to four views or modes of the same thing
  (Week / Month, Solo / Two players). More than four, or filters that
  combine, are chips.
- **Looks:** one pill-shaped track in `--bg` with a 1px `--border`; the
  selected segment is a `--surface` pill (or `--accent` fill when it is the
  page's main switch). 36–40px tall, equal-width segments.
- **Behaves:** buttons with `aria-pressed`, or a `role="tablist"` when each
  segment shows a different panel. The pill slides to the new segment and
  the content below cross-fades. The selection is saved.

## Actions

### Buttons

Four kinds, and a page uses each for one job:

| Kind | Looks | Use |
| --- | --- | --- |
| **Primary** | `--accent` fill, `--on-accent` text, 600, no border. 44px in a row with other buttons; 48px only when it spans the full width by itself | The one main action of a view: Add, Save, Start. One per view |
| **Secondary** | 1px `--border`, `--fg` text, 44px. `--bg` fill inside a card, as fields have; `--surface` on the page ground | Everything else that is an action |
| **Icon** | A 44px square with the secondary button's fill and border, an SVG icon in `--fg`, and an `aria-label` | Controls in the page header: the data menu (⋯), settings |
| **Quiet** | No fill or border, `--muted` text or icon, 44px square tap area | Row actions, close, a row's more (⋯) |

- **Shape:** 10px radius, 16px side padding. A primary button under a form
  spans its width; in a dialog buttons sit at the right, primary last.
- **Danger:** a secondary button with `--danger` text. It becomes a `--danger`
  fill with `--on-danger` text only as the confirming button inside a dialog.
- **States:** a pressed button scales to 0.97, and a full-width row dims
  instead of scaling;
  disabled drops to 50% opacity and ignores taps; `:focus-visible` shows a 2px
  `--accent` outline with a 2px offset, the same on every focusable thing.
- **Not:** an ink-black primary on one page and an accent primary on the next;
  emoji-only buttons; two primaries side by side.

### Chips

- **Use:** filters and tags; picking one or several from a short set.
- **Looks:** 999px radius, 36px tall, 14px side padding, `--surface` with a
  1px `--border`; selected is an `--accent` fill with `--on-accent` text.
- **Behaves:** a row that scrolls sideways when it doesn't fit, with padding
  below for the scroll bar and focus ring. "All" comes first.

### Stepper

- **Use:** a small whole number changed by ones: servings, quantity, score.
- **Looks:** − value +, the value centred with tabular numerals, the two
  buttons 36–44px squares with 10px radius.
- **Behaves:** stops at its limits (the button disables); holding repeats.
  The value is also editable by typing when it can get large.

## Input

### Fields

- **Use:** all text, number, date and time entry.
- **Looks:** 44px tall, 10px radius, 1px `--border`, `--bg` fill when inside a
  card (`--surface` when on the page), 12px side padding, 16px text. The
  caption sits above the field: 13px, `--muted`, in a `<label>` that wraps
  both.
- **Behaves:** the right keyboard (`inputmode`, `type`), `autocomplete` off
  where suggestions make no sense, Enter submits the form. Fields in a row
  shrink (`min-width: 0`) instead of overflowing. Date and time fields follow
  the skill's note for iOS.
- **Errors:** a 13px `--danger` line under the field, naming what to fix.
  Don't clear what was typed.
- **Not:** placeholder text as the only label.

### Select

- **Looks:** exactly like a field, with its own chevron in `currentColor`
  12px from the right edge (`appearance: none`; see the skill).
- **Use:** five or more options, or little space. Two to four options that
  matter are a segmented control.

### Checkbox and switch

- **Use:** a checkbox to tick something off or include it; a switch for a
  setting that takes effect at once.
- **Looks:** the box is 22px with a 6px radius, `--accent` when ticked; the
  switch is a 44×26px pill. Either sits in one `<label>` with its text, 44px
  tall, the whole row tappable.
- **Behaves:** the switch's thumb slides across while the track changes
  colour; the checkbox's tick scales in.

## Content

### List row

- **Use:** each record in a list: an expense, a task, a plant.
- **Looks:** leading mark (emoji, colour dot, checkbox) · title with an
  optional 13px `--muted` second line · trailing value or badge · at most one
  quiet action. At least 48px tall, 1px `--border` divider between rows, none
  after the last.
- **Behaves:** tapping the row opens it for editing in a sheet, unless the
  row has a more natural main action (go there, mark it done). A tappable row
  shows a chevron. Delete lives in the sheet or behind the row's ⋯, and
  offers undo. Long titles wrap (`overflow-wrap: anywhere`); the value never
  does.
- **Not:** a bare × as the only way to change a record; three buttons on
  every row.

### Stat tile

- **Use:** a number the page is about: a total, a streak, an average.
- **Looks:** a 13px `--muted` label above the number (22–40px, 700, tabular
  numerals), with an optional 13px line of context below ("▲ 12 since last
  week" in `--good` or `--danger`). Two or three tiles share a row in equal
  columns; one tile alone may be the hero at the top of the page.

### Progress bar

- **Looks:** 6px tall, 999px radius, a `--border`-coloured track, `--accent`
  fill; the fill turns `--danger` only when a limit is passed. The numbers it
  stands for are written next to it.

### Chart

- **Looks:** drawn in SVG or canvas from the tokens: series in `--accent`
  (then the page's named series colours), gridlines in `--border`, labels
  12px in `--muted`. No chart border, no 3D, no legend when there is one
  series.
- **Behaves:** redraws when the theme changes and when the page resizes; a
  tap or hover shows the exact value; with no data it shows the empty state,
  not empty axes.

### Empty state

- **Use:** every list, chart and board that can be empty, including after a
  filter matches nothing.
- **Looks:** centred in the place the content would be: one line saying what
  goes here, one 13px `--muted` line saying how to start, and the button that
  adds the first one. A dashed 1px `--border` may frame it.

### Collapsible section

- **Use:** settings, budgets, advanced options: things set once and seldom
  touched.
- **Looks:** a card whose `<summary>` is a section label with a chevron that
  turns when open, 44px tall, with equal space above and below when closed.

## Overlays

### Dialog

- **Use:** a question that needs an answer before anything else happens:
  confirming a deletion, naming something, choosing merge or replace on
  import. Never `alert()`, `confirm()` or `prompt()`; 59 examples still call
  them and appear to do nothing where they are blocked.
- **Looks:** a `<dialog>`, `--surface`, `--radius`, at most 340px wide with
  16px to the screen edge, 18px padding, a `--scrim` backdrop. The question is
  one sentence that names the thing; buttons sit at the right, Cancel first,
  the confirming button last and named for what it does.
- **Behaves:** fades and scales in and animates out (see
  [motion.md](motion.md)). Escape and a
  tap on the backdrop cancel. Focus starts on the safe choice (or on the text
  field when there is one) and returns to the button that opened it. It is
  always vertically centred, also with a text field: while it is open,
  follow `window.visualViewport` (resize and scroll) and centre it in the
  area the on-screen keyboard leaves free, capping its height to that area
  with the body scrolling inside, so the field it focuses stays in view. A
  dialog asked from a sheet closes the sheet first.

### Sheet

- **Use:** adding or editing a record, settings, and the data menu: anything
  with more than one field.
- **Looks:** a `<dialog>` that slides up from the bottom on a phone and is a
  centred panel (max 560px) on wider screens. Three parts: a head with the
  title (18px, 600) and a quiet close button, a body that scrolls, a foot
  with the actions, clear of the home indicator. `max-height:
  calc(100dvh - 32px)`.
- **Behaves:** closes on Escape, the backdrop and its close button. Closing
  an edited form without saving keeps the draft or asks. A sheet that saves
  as you type ends with Done, not Save and Cancel. With a text field it sits
  near the top of the screen on a phone, above the keyboard.

### Toast and undo

- **Use:** to confirm something that happened without a visible change
  ("Copied", "Exported 42 rows") and to offer Undo after a deletion.
- **Looks:** a pill above the bottom edge and the safe area, `--fg` fill with
  `--bg` text (the inverse of the page), 13px, with one optional text button.
- **Behaves:** rises and fades in, leaves after about 4 seconds (longer with
  Undo), one at a time, announced with `role="status"`. A copy button may
  instead change its own label to "Copied" for a moment.
- **Rule of thumb:** deleting one record acts at once and offers Undo;
  clearing everything asks first in a dialog.

### Data menu

- **Use:** a page that keeps records and has two or more data actions. It
  opens from the outlined ⋯ or settings button in the header, as a sheet.
  A page with one data action puts a single quiet button at the end of the
  page instead.
- **Holds**, in this order: Export, Import, the page's settings, Remove
  sample data (while there is any), and Clear all data last, in `--danger`,
  behind a dialog.
- **Not:** a row of Export / Import / Reset buttons at the bottom of the
  page, in a different place and wording on each example; export or import
  added to a page only to fill the menu.

## Full-screen pages

### Game overlay

- **Use:** the start, pause, game-over and level-complete screens of a game
  or simulation.
- **Looks:** one centred card over the scene, dimmed by a `--scrim` that
  covers the whole viewport: `--surface`, `--radius`, max 320px. The title
  (22px, 700), two lines at most on how to play, one primary button (Start,
  Resume, Play again), secondary options under it. The same card for all four
  states; only the words change. The title and numbers may use the game's
  own display font.
- **Holds** sound and high scores too: sound as a switch; scores inline up to
  five rows, otherwise in a sheet.
- **Behaves:** the game is paused while it shows, and whenever the page is
  hidden. The game's own colours stay on the canvas; the card uses the
  tokens, so it follows light and dark.
- **Not:** a themed start screen, pad or palette swapped for a generic one.
  Fix sizes, tap targets and contrast, and keep the game's character.

### HUD

- **Use:** score, level, lives, time during play.
- **Looks:** small translucent pills along the top, clear of the notch: a
  12px uppercase label with a tabular number. Pause is a 44px quiet button at
  the top right, always visible; sound and scores live in the overlay.

### On-screen controls

- **Use:** when play needs more than a tap or drag on the scene itself.
- **Looks:** round translucent buttons, at least 56px, in the bottom corners
  within thumb reach and clear of the home indicator, with an SVG icon. A
  four-way pad may be a centred cross. Map-style buttons (zoom, reset) are
  48px.
- **Behaves:** pointer events with `touch-action: none`; the keyboard does
  the same on a computer, and the overlay names the keys.

### Panel over a canvas

- **Use:** the settings of a simulation or toy that sit on top of its scene.
- **Looks:** compact. A panel taller than about a quarter of the screen can
  be collapsed, and remembers that it was.
- **Not:** things that were visible moved behind an extra tap, unless space
  forces it.

## Expressive pages

### Piece controls

- **Use:** the few controls a card, story or poster needs: Replay, Share,
  Print, Next page.
- **Looks:** the shared secondary button, sat under the piece or along the
  bottom edge, centred, never on top of the artwork. A translucent
  `--surface` fill is fine over a busy background.
- **Behaves:** Share uses `navigator.share` with a download or copy fallback;
  Print appears only when `window.print` exists. The piece shows its content
  at once: an opening animation is short, can be skipped with a tap, and the
  first screen is never blank.
