---
name: example-feedback
description: >-
  Work through feedback on the Jones idea library's example artifacts — the maintainer's reviews from the review page (examples.json) and emails people sent with the Jones app's or website's "Send feedback" button — fixing each example and, when the problem comes from the prompt, the idea's prompt too. Use when asked to handle, address or apply reviews, review notes or feedback on examples or prompts, or when feedback emails ("Jones feedback: …") or idea suggestions ("Jones idea: …") are pasted or attached.
metadata:
  internal: true
---

# Handle example feedback

Run `npm install` once in the library checkout. Examples live in
`ideas/<id>/example.html`; the prompt they were built from is
`ideas/<id>/idea.json` next to it. Feedback comes from two places:

- **Reviews** the maintainer made with `npm run review`, stored in
  `examples.json`. A "good" review of the current version is what the
  website shows as Verified, so only the maintainer's reviews count. A review names the version it was given
  for; changing the example bumps its version, which closes the review.
- **User emails** from the app's and website's feedback button. They name the idea, the example version the
  person saw, whether they changed the blanks, and their device. There is one
  button for the prompt and the example together, so tell from the message
  which one it's about (older emails also carry an "About:" line).

The goal is examples that are a good starting point with no obvious errors —
not every wish granted. People can iterate on their own copies.

## 1. Collect the work

1. If `examples.json` has uncommitted reviews, commit that file
   on its own first ("Record example reviews"). Never stage unrelated changes;
   the working tree often holds the maintainer's other work.
2. Build the worklist:
   - Reviews: `npm run feedback` lists open ones ("needs work", or
     any status with a note, on the current version). Ones marked "update
     the prompt too" need a prompt change as well (step 3).
     A note can point at the element it means, picked on the review page:
     `[el: <selector> “<text>” @ x%,y%]`. The selector matched exactly one
     element in the running page when it was picked (the DOM the example's
     script built, so it may not appear literally in the HTML); the text is
     that element's label or text, cut to 40 characters; `@ x%,y%`, when
     present, is where inside it (a canvas, svg or image, say) the reviewer
     pointed. Read "this", "here" and the like in the note as that element.
     A reference on its own line followed by text is a comment typed on the
     element itself (the picker's comment field): the text is about it.
   - Emails: save what was pasted to a scratch file and run
     `npm run feedback -- <file>` (add `--json` if useful). It
     matches each email to its example and flags feedback about an older
     version than today's — check whether that's already fixed before acting.
3. Read each item's idea (prompt, blanks, caveat) and its example file.

## 2. Reproduce before fixing

Look at the problem the way the person saw it. Use the in-app browser for
quick looks, and Playwright (`node_modules/playwright-core`, Chromium and
WebKit — WebKit is what Jones uses on iOS; `npx playwright install chromium webkit`) for anything to script: a 390×760
viewport, both light and dark, and `data-relic-color-scheme` set as Jones does.

- Reviews are usually made in a Chromium-based browser inside the review
  page; users are usually on an iPhone (WebKit). Check both.
- Screenshot mid-animation, not just at rest, for "jitters" or "flickers".
- For print issues, render `page.pdf()` in Chromium and lay out WebKit at A4
  width (794px) with `emulateMedia({ media: 'print' })`.
- For gestures, drive `page.mouse` (drag, wheel with Control) rather than
  dispatching synthetic events.
- Touch gestures (long press, drag, swipe) need the iOS Simulator: Playwright's
  desktop WebKit never pans or cancels a pointer the way a phone does, so a
  drag that passes there can still fail on an iPhone. Serve the examples with
  `npm run review`, open
  `http://127.0.0.1:<port>/examples/<id>.html` in the simulator (it reaches
  this Mac's localhost; add `?v=<anything>` after a change to skip the cache),
  and drive it with the simulator's `touch_path` (a long press is a held
  point with a delay before it), `swipe` and `tap`, taking screenshots.
- If you can't reproduce it, fix the most plausible cause, make the code
  sturdier around it, and say plainly in the report that it's unconfirmed.

## 3. Decide: example only, or prompt too?

A review marked **"update the prompt too"** (the checkbox under the note on
the review page; `updatePrompt: true` in `examples.json`, and the worklist
says so) is already decided: change the prompt so it asks for what the note
describes, and fix the example to match. Still keep the change short and
within the idea; if the note asks for something that doesn't belong in a
prompt, do the example part and say why in the report.

For every other item, decide yourself:

Change the **prompt** when someone using it would likely get the same
problem, and it matters:

- the example lacks something any good version of this idea needs, which
  the prompt never asked for (removing sample data, pause/restart in a game,
  usage notes for copied code, a way to hide controls on a display);
- the prompt is ambiguous and invites the weak version (e.g. "copy the
  settings as a snippet" produced a settings object that does nothing);
- a user asked for the prompt to produce something different, and it fits
  the idea.

Fix the **example only** for bugs in this particular build (layout, spacing,
contrast, drawing mistakes, broken gestures) and for small extras that are
nice but not essential (a copy button, another theme).

When the prompt changes, the example must do what the new prompt says. Keep
prompts short: add a clause, don't rewrite. Keep `{{blanks}}` intact and
ideas rated 3 or lower with a caveat (the tests check both).

Don't do a request that is out of scope for the idea, unsafe, or better left
to the person's own remix; list it in the report instead. A user asking for
something doesn't make it a prompt change on its own; judge it the same way.

## 4. Fix

Follow the Jones artifact contract the examples already follow:

- one self-contained HTML file under 150 KB; classic `<script src>` from
  cdnjs only, no module imports or stylesheet links;
- a `<meta name="description">` beside the `<title>`: one short sentence
  (under 120 characters) saying what this example does, with its specifics
  ("Spanish vocabulary cards that…", not the idea's generic summary) — Jones
  shows it on the idea's page and the card. Update it when a fix changes
  what the example is;
- a `<meta name="jones:icon" content="🌙">` on its own line right after the
  description: one emoji that becomes the artifact's icon when it is added
  to Jones. Write it exactly in that form; the version fingerprint leaves
  that line out, so changing the icon doesn't bump the version;
- a `<meta name="jones:category" content="tools">` on the line after it,
  with the idea's `region`. Jones imports it as a tag so the artifact can be
  searched; like the icon, it is left out of the version fingerprint;
- saved state in `localStorage`, one key per record where records can be
  edited on two devices, with `read`/`write` helpers that set aside
  unreadable values; re-render on the `storage` event;
- light and dark from `prefers-color-scheme`, with
  `html[data-relic-color-scheme]` winning; canvas/SVG code re-themes on
  the marker changing and on `reliccolorschemechange`;
- no globals (wrap in an IIFE and declare every variable), no sideways
  scrolling at 390px, `[hidden] { display: none !important }` when using
  `hidden`, reduced motion respected, tap targets about 40px or more.

What a fix adds or redraws (a dialog, a toast, a button, a rewritten colour
block, a transition) follows the library's design guidelines in `design/`:
`README.md` for tokens and sizes, `components.md` for the parts, `motion.md`
for transitions. Use their token names (`--bg`, `--surface`, `--fg`,
`--muted`, `--border`, `--accent`, `--on-accent`) in what you write, and
rename an example's older ones (`--ink`, `--card`, `--panel`, `--line`) only
while you are editing that file anyway. Don't restyle parts the feedback
doesn't concern.

Pitfalls that caused real bugs here:

- CSS variables in SVG presentation attributes (`stroke="var(--x)"`) don't
  resolve everywhere — set colours from CSS.
- Borders and dashes on elements animated in 3D get redrawn every frame;
  `will-change: transform` keeps them steady (or avoid dashes).
- `<details>` fires `toggle` asynchronously; re-rendering a list closes
  open items unless you remember which were open.
- Seeded sample data comes back on reload unless seeding is remembered with
  its own flag.
- Speech (`speechSynthesis`) can end with a click; don't `cancel()` when
  nothing is speaking, and keep a silent Web Audio stream open while reading.
- `touch-action: pan-x pan-y` doesn't make a canvas draggable with a mouse;
  handle pointer drags (and pinch) yourself.
- `confirm()`, `alert()` and `prompt()` are blocked in many embedded
  browsers, including the one reviews are often made in: `confirm()` returns
  false at once, so the button "does nothing". Ask in the page instead (the
  `ask()` helper in `scoreboard.html` or `family-tree.html` is a drop-in).
- Chromium draws a styled select's native arrow against its border,
  ignoring padding. Every example's selects carry an "Own select arrow" rule;
  copy it into new ones (`test:examples` flags native arrows).
- A descendant selector such as `.facts div` also matches nested wrappers;
  use `>` when only direct children should become grid rows.
- WebKit sizes an implicit grid column from a centred item's `aspect-ratio`
  and height, pushing it off-centre on iPhones while Chromium looks fine;
  give such grids explicit tracks (`grid-template-columns: minmax(0, 1fr)`).
- Canvas emoji: draw them in screen pixels (not at a sub-pixel font under a
  scale transform) with an opaque fill, centred by `measureText` bounds;
  `textBaseline: middle` leaves them off-centre.
- Everything in `localStorage` syncs, so an id generated and saved there is
  shared by every paired phone. To tell people apart, ask who they are and
  keep the answer in `sessionStorage`.
- Three fixes are now in every example that needs them; copy them into new
  ones: an "iOS zooms into a focused field under 16px" rule for touch
  screens, the date and time field rule (`appearance: none`, laid out by
  hand, because iOS ignores `width: 100%` on them), and room below sideways
  scrollers (`test:examples` fails a scroller with under 8px below it).
  Desktop WebKit doesn't show the iOS date width, so check those on a phone.
- The review page scrolls for an emulated finger by setting `scrollLeft`;
  it turns scroll snapping off during the drag. Judge snapping on a device.

Recurring layout problems the maintainer flags (card spacing, text running
under corner buttons, squashed dots, clipped outlines, oversized sheets) are
listed in the jones-artifacts skill (`skills/jones-artifacts/SKILL.md`). Check new
and fixed examples against that list.

Fix neighbouring problems of the same kind in the same example while you are
there, but don't redesign what nobody complained about.

## 5. Verify and commit

1. `EXAMPLES=id1,id2 npm run test:examples` — both engines, all appearance
   setups, no errors, no leaked globals, no sideways scroll. Then
   `npm run fuzz:examples -- id1 id2`, which uses the page at random and
   reopens it with its saved data: a fix must not leave a new error there.
2. `npm run manifest` — bumps each changed example's version, which
   marks its review stale so the maintainer re-checks it.
3. Note what changed in each example you touched, so the review page can say
   what to look at: `npm run changed -- <id> "<note>"`. One short
   line: what is different and how to check it ("Odometer and gallons fields
   narrower so the date fits; check at 390px"). Noting the same example again
   before a commit adds a line. Notes go to `changes.json`.
4. `npm run validate` (every idea's format, blanks and caveats).
5. Check every item you handled now shows a newer version than its review
   (`npm run feedback` should no longer list it).
6. Commit only the example files, `examples.json`, `changes.json` and any
   changed `idea.json` files, grouping
   prompt changes clearly in the message; end it with the usual
   Co-Authored-By line. Push if the branch tracks a remote.

## 6. Report

Give the maintainer, briefly:

- a table of prompt changes: example, what the prompt now asks for;
- example-only fixes, one line each;
- anything unconfirmed (couldn't reproduce, needs ears or a real device) and
  what to check;
- anything deliberately not done, and why;
- for user emails, whether the feedback was about an older version that had
  already changed.

Never reply to the people who sent feedback, and don't copy their device
details or wording into commits or prompts.

## Idea suggestions ("Jones idea: …")

The website's "Suggest an idea" form sends emails with an `Idea:` title, a
`Region:` (or "not sure"), an optional `Source:` link, and "What it should
do". They are proposals, not bugs, so audit each one before writing anything:

- Skip it if an existing idea already covers it (search the `idea.json`
  titles and summaries), or if it can't work as a single offline file on a phone.
- Otherwise write it up as `ideas/<id>/idea.json`, in the style of the
  others in its region (see CONTRIBUTING.md for the format): a kebab-case id,
  a one-sentence summary, a prompt with `{{blanks}}` and good fallbacks, an
  honest `confidence` (with a `caveat` below 4), and `source` only when the
  sender gave a public link.
- Report which suggestions you added, merged into an existing idea, or
  skipped and why, and let the maintainer confirm before committing.

Suggestions that arrive as GitHub issues (the "Suggest an idea" form) are
turned into pull requests by a bot; review those like any other pull request.

## After merging

Changes on `main` reach the Jones website and app through a pull request the
Jones repository opens for itself once a day. Nothing else needs doing here.
