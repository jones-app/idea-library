# Design guidelines for examples

How the example pages in this library should look and feel. These are
guidelines to build from, not code to import: every example stays one
self-contained HTML file with its own CSS.

[`skills/jones-artifacts/SKILL.md`](../skills/jones-artifacts/SKILL.md) says
what makes a page *work* in Jones (offline, saved data, light and dark, touch).
This folder says what makes the examples look like they belong to one library.
Where the two overlap, the skill wins.

- **This file**: the principles, the three kinds of page, and the shared
  tokens (colour, type, spacing, shape, motion).
- **[components.md](components.md)**: the component library, one entry per
  component: when to use it, how it looks, how it behaves.
- **[motion.md](motion.md)**: how pages move between states: the principles,
  the duration and easing tokens, and one transition per change.
- **[style-guide.html](style-guide.html)**: all of it as a page to try, with
  theme controls, a live sample of every component, and a prompt to copy
  that applies the guide to an existing artifact. **Inspect** in the preview
  shows the size, spacing, radius, text and colours of whatever you tap.

## Principles

1. **The content is the design.** A page opens on the thing itself: the
   tracker's numbers, the game's board, the card. No splash screens, no
   marketing header, no explanation above the first useful control.
2. **Quiet chrome, one accent.** Neutral page and surfaces, one accent colour
   per page that marks the primary action and the selected state. Extra
   colours carry meaning (over budget, done, a chart series) and nothing else.
3. **It feels like an app.** Controls are thumb-sized, state changes animate
   briefly, nothing zooms or scrolls sideways, questions are asked in the page.
4. **Same job, same component.** A destructive action always asks the same
   way, a section label always looks the same, a primary button is always the
   accent fill. People who have used one example can use the next.
5. **Personality goes into the piece, not the controls.** A birthday card may
   look like nothing else in the library. Its Replay button looks like every
   other button.

## Three kinds of page

Decide which one the idea is before designing anything. It sets how much of
the system applies.

| Kind | Regions (usually) | What it is | What is shared |
| --- | --- | --- | --- |
| **Utility** | tools, data, home, planning, learning | Trackers, planners, calculators, converters, quizzes | Everything here: tokens, layout, every component |
| **Expressive** | cards, stories, design, music | A card, a story, a poster, an instrument: a piece with its own mood | Its own palette and typeface. Shared controls: buttons, fields, dialogs, toasts, spacing and shape |
| **Full-screen** | games, motion | A canvas or scene that fills the screen | Its own world. Shared start and pause overlay, HUD, on-screen controls, and settings sheet |

The region is a hint, not a rule: a quiz game with a list of categories is a
utility page; a generative-art toy in `design` is full-screen.

Two notes on the edges:

- **Mixed pages** have an expressive look but keep the person's records (a
  gratitude jar, a pet's care log). Their look follows the expressive rules,
  their behaviour follows the utility rules, and they may have a header.
- **Expressive pages** bend three rules. Artwork may use its own colour token
  when `--accent` has to be darker for contrast; the piece's own writing or
  drawing surface is exempt from the field rules; and the type scale and the
  muted section labels are advisory there.

## Tokens

Name tokens the same way on every page, so a fix or a theme reaches all of
them. These are the names the Jones skill uses in its own example.

| Token | Role |
| --- | --- |
| `--bg` | Page ground |
| `--surface` | Cards, sheets, raised areas |
| `--fg` | Text |
| `--muted` | Secondary text, labels, hints |
| `--border` | Hairlines around cards and fields, dividers |
| `--accent` | Primary action, selection, focus ring |
| `--on-accent` | Text and icons on an accent fill |
| `--good`, `--warn`, `--danger` | Status, only when the page has status to show |
| `--on-danger` | Text on a danger fill (the confirming button of a dialog) |
| `--scrim` | The dimmed backdrop behind dialogs, sheets and overlays |
| `--shadow` | The one shadow, for things that float |
| `--radius` | Corner radius of cards and sheets |
| `--font`, `--heading-font` | Body and heading font stacks |

Extra tokens are fine when a page needs them (`--board`, `--sky`, a chart
series). Name them for what they are, not for a colour (`--over`, not `--red`).
On a full-screen page `--bg` may be the scene's own colour.

`--scrim` and the motion tokens (durations and easings) are declared in a
`:root, ::backdrop` rule, because older WebViews do not let `::backdrop`
inherit from `:root`.

Every page defines the tokens three times, as the skill shows: light on
`:root`, dark under `prefers-color-scheme` guarded by
`:root:not([data-relic-color-scheme="light"])`, and dark again under
`:root[data-relic-color-scheme="dark"]`. A fourth rule,
`:root[data-jones-look]`, maps the tokens onto Jones's `--j-*` variables so the
page can follow the app's theme. Only 3 of the 220 examples have that rule
today; every utility page should.

### Colour

- **Ground and surface.** Light: a faintly tinted off-white ground
  (lightness about 96%) with white or near-white surfaces. Dark: a near-black
  ground (about 6–8%) with surfaces one step lighter (about 10–12%). The tint
  leans toward the accent's hue; it is never a saturated colour.
- **Text.** `--fg` is near-black or near-white, not pure. `--muted` keeps at
  least 4.5:1 against both `--bg` and `--surface`.
- **Accent.** One per page, picked to suit the subject (green for money,
  terracotta for baking). It needs 4.5:1 against the surface as text and its
  `--on-accent` needs 4.5:1 on it as a fill. The dark palette uses a lighter,
  slightly less saturated step of the same hue, with dark `--on-accent` when
  that reads better.
- **Status.** Green, amber and red mean good, warning and danger everywhere.
  If the accent is warm or red on a page that shows status, tell the two
  apart by icon or label, not by colour alone. Series colours in a chart may
  sit near status hues.
- **No hard-coded colours below the token rules.** `color: #fff` on a button
  breaks under a theme; use `--on-accent`.

### Type

- **Utility pages use the system font**:
  `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.
  Expressive pages may use a system serif (`"Iowan Old Style", Palatino,
  Georgia, serif`), rounded (`ui-rounded`) or monospace stack for headings or
  throughout. No web fonts.
- **One scale**, in px:

  | Size | Weight | Use |
  | --- | --- | --- |
  | 12 | 600, uppercase, `letter-spacing: .08em`, `--muted` | Section labels |
  | 13 | 400 | Secondary text, hints, field captions |
  | 16 | 400 | Body, list rows, every field |
  | 18 | 600 | Card and dialog titles |
  | 22 | 700 | Page title |
  | 28–40 | 700 | The page's key number |

  Body line height 1.4–1.5; headings 1.2. Numbers that change or line up use
  `font-variant-numeric: tabular-nums`.
- Nothing readable goes below 12px. Fields are 16px, always, so phones don't
  zoom into them.

### Space and layout

- **Spacing steps:** 4, 8, 12, 16, 24. Gap between cards 12; padding inside a
  card 14–16; gap inside a row of controls 8.
- **Page:** one centred column, `max-width: 560px` for a single-column tool,
  up to 760px when it gains a second column from about 720px up. Side padding
  12–16px. Top and bottom padding use `max(…, env(safe-area-inset-*))`.
- **Order on the page:** header, then the summary or the main action, then
  the list or detail, then settings and data actions last.
- Full-screen pages pin the scene to the viewport (`100dvh`) and lay controls
  over it, clear of the safe areas.

### Navigation

Use the least navigation the page needs, and one main pattern per page.

| The page has | Use |
| --- | --- |
| One screen (most pages) | No navigation |
| Two to four views of the same thing | [Segmented control](components.md#segmented-control) at the top, under the title |
| Three to five separate areas people keep switching between | [Tab bar](components.md#tab-bar) at the bottom |
| More areas than that | A home screen that lists them |
| A record opened from a list | A detail screen with a [back button](components.md#back-button) |
| A short task: add, edit, settings | A [sheet](components.md#sheet) over the current screen |

Expressive and full-screen pages have no tab bar. Actions such as Add are not
tabs. Pages reopen on the last tab, and never rely on browser history.

### Shape and depth

- **Radius:** 10px for fields, buttons and small tiles; 16px (`--radius`) for
  cards, sheets and dialogs; 999px for chips and pills; 50% for round buttons
  and avatars. Nothing in between.
- **Borders before shadows.** A card is a surface with a 1px `--border`.
  Shadows are for things that float above the page: dialogs, sheets, toasts,
  a floating action button. One shadow recipe, soft and low, in `--shadow`.
- Gradients belong to expressive and full-screen pages and to charts, not to
  utility chrome.

### Sizes

- **Tap targets** are at least 44px tall. A compact control inside a dense
  row (a stepper, a segmented control, a chip) may go down to 36px when it has
  8px of clear space around it.
- **Buttons and fields** are 44px, and buttons that share a row are all
  44px. 48px is only for a primary button that spans the full width by
  itself.
- **Map-style buttons** over a canvas (zoom, reset) are 48px.

### Motion

The full rules, with a transition for every change of state, are in
[motion.md](motion.md). In short:

- Three durations: `--dur-fast` 120ms for feedback on a control, `--dur`
  200ms for things that appear or disappear, `--dur-slow` 280ms for sheets
  and other large surfaces. Entering eases out; leaving eases in and is a
  little faster.
- Anything that moves animates `transform` and `opacity` only. Colour may
  transition for state fills on chips, switches, checkboxes and segments.
- Dialogs fade and scale in; sheets slide up; toasts rise and fade. All of
  them animate out before they are removed.
- Under `prefers-reduced-motion`, movement becomes a short fade. Every page
  that animates checks it; ambient animation (a lava lamp, a starfield) stops,
  with a visible way to start it again. A decorative loop on an expressive
  page simply stops.

### Icons and emoji

- Emoji are fine as illustrations: a category, a mood, a food. They are not
  button labels on their own; a button has text, or an inline SVG icon in
  `currentColor` with an `aria-label`.
- Icons are inline SVG, 18–20px, 1.75px stroke, drawn in `currentColor`.
- The page title may start with the page's `jones:icon` emoji. One, not three.

### Words

- Sentence case everywhere, including buttons and headings. Uppercase only in
  section labels.
- Buttons say what they do: "Add expense", "Save run", not "Submit" or "OK".
- Destructive questions name the thing: "Delete 'Groceries'?" with "Delete"
  and "Cancel", not "Are you sure?" with "Yes" and "No".
- Empty states say what goes here and how to add the first one.
- Sample data is labelled as sample data and can be removed on its own.
