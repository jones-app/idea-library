---
name: build-example
description: >-
  Build the example page for library ideas that don't have one yet (ideas/<id>/ with idea.json but no example.html), on main or in an open idea pull request, test it, and push it to the idea's pull request. Use when asked to build, make or add examples for ideas, or when the weekly example task runs.
metadata:
  internal: true
---

# Build missing examples

An example is the page a capable AI makes from an idea's prompt with every
blank at its default. It shows people what the prompt gives them, so build it
the way the prompt asks, not a fancier version of it.

## 1. Find the work

1. Run `npm install` once (and `npx playwright install chromium webkit` for
   the browser checks).
2. List the open idea pull requests: the issue bot's, with head branches
   named `issue-<n>` (`gh api 'repos/{owner}/{repo}/pulls?state=open&per_page=100'`).
   For each, the idea is the `ideas/<id>/idea.json` its diff adds; it needs
   an example if the branch has no `ideas/<id>/example.html`. Skip pull
   requests that only improve an existing prompt.
3. List the ideas on the default branch without an example:
   `for d in ideas/*/; do [ -f "$d/example.html" ] || echo "$d"; done`
4. If there are none in either list, stop and say so. Push nothing.
5. Take at most 5 per run, open pull requests first, then the oldest first
   (`git log --diff-filter=A --format=%cs -- ideas/<id>/idea.json`). Leave
   the rest for the next run.

## 1b. Look for a near-twin first

Building from scratch is the expensive part, so check before each one:

1. `npm run similar -- <id>` lists the closest ideas in the library (word
   overlap, free and offline) with their scores and shared words. Only
   look further at a match scoring about 0.3 or more; below that it is a
   different idea.
2. For each such match, read both `idea.json` files and skim the
   match's `example.html`. It is a near-twin when the new idea is the old
   one plus one or two features that fit its design. Examples: a habit
   tracker that also keeps notes, or a timer with a different theme. It is
   not a twin when only the topic, the look, or the library is shared, or
   when the extension would rework most of the page.
3. For a near-twin, don't build a new page. Add the missing feature to
   the existing example and, when its prompt doesn't ask for it, add it
   to that idea's prompt (or a blank option). Run
   `npm run changed -- <existing-id> "Added <feature> (from <new-id>)"`.
   Leave the new idea without an example and don't delete it. In the pull
   request, say it looks like a twin of `<existing-id>` and suggest
   merging the ideas; that decision is the maintainer's.
4. Otherwise build it as below. If a match came close, name it in the
   pull request so the maintainer can judge.

## 2. Build each one

1. Read `ideas/<id>/idea.json` and fill every `{{blank}}` with its `fallback`.
   That filled prompt is the brief. Honour its `caveat`: it names what tends
   to go wrong, so get that part right.
2. Follow `skills/jones-artifacts/SKILL.md` for everything about the page:
   one self-contained HTML file under 150 KB, `<meta name="description">`
   (one specific sentence under 120 characters), `<meta name="jones:icon">`
   with one emoji, `<meta name="jones:category">` with the idea's `region`
   on the line after it, saved state in `localStorage`, light and dark, no
   sideways scrolling at 390px, tap targets about 40px, reduced motion.
   Libraries only as classic `<script src>` from cdnjs.
   Scale saved data to the kind of idea (see "Data people can shape" in
   that skill): a tool that keeps records gets editing, export and import;
   a one-off piece such as a greeting card or invitation shows what the
   prompt describes, with no editor or import; a game saves progress and
   settings.
3. Follow `design/` for the look, so the example belongs to the library:
   [`design/README.md`](../../design/README.md) for the kind of page
   (utility, expressive, full-screen) and the tokens,
   [`components.md`](../../design/components.md) for the parts, and
   [`motion.md`](../../design/motion.md) for transitions. Use its token
   names (`--bg`, `--surface`, `--fg`, `--muted`, `--border`, `--accent`,
   `--on-accent`, `--dur`, `--ease-out`); pick the accent to suit the
   subject.
4. If the idea needs the network (a public API, map tiles), make it work
   online and show a clear offline state with the last saved data. Never
   use an API that needs a key.
5. Guard against these defects, which don't show on a first load:
   - **Keys that grow without end.** Never save a key per API response,
     search, or page of results: Jones keeps 250 keys for an artifact. Cap a
     cache (keep an ordered list of its keys in one more key and drop the
     oldest) and leave what the person marked, such as favourites, out of
     the cap.
   - **Saved data that isn't what the code wrote.** Another device may run
     an older copy of the page, and a record can be missing while the index
     still lists it. Read every saved value through a function that checks
     its shape (`Array.isArray`, `typeof`, the fields it needs) and treats
     anything else as missing, skipping the entry without writing over it.
   - **Days taken from UTC.** "Today" comes from `getFullYear()`,
     `getMonth()` and `getDate()`, never from `toISOString().slice(0, 10)`
     or `Date.now() / 864e5`, which change day at midnight UTC: 4 pm in
     California. Count days between local midnights, not elapsed 24 hours,
     and give the page and the widget timeline the same day function.
   - **Work that finishes after the screen moved on.** A debounce, timeout
     or fetch callback first checks that the view or record it was started
     for is still the current one. A row fading out or a dialog closing can
     still be tapped: its handlers return early when the record is gone, so
     a double tap on Remove, Next or Close does nothing the second time.
   - **A `var` captured in a loop.** Callbacks created in a loop all see
     its last value; use `let`, or pass the value in as an argument.
6. Write it to `ideas/<id>/example.html`.

## 3. Check

1. `npm run check:examples -- <id> <id> --warnings`: valid HTML and the Jones
   contract (description, one-emoji `jones:icon`, `jones:category` matching
   the idea's region, viewport width, offline, no
   alert/confirm/prompt, theme marker). Fix every error; fix warnings unless
   there's a reason. CI fails a pull request on these errors.
2. `EXAMPLES=<id>,<id> npm run test:examples`: both engines, no errors, light
   and dark, no leaked globals, no sideways scroll. Fix and re-run until it
   passes. If an example still fails after three tries, leave it out of the
   pull request and say why.
3. `npm run fuzz:examples -- <id> <id>`: a monkey taps, double-taps, types
   and drags through the page, then reopens it with what was saved and with
   each saved key missing in turn. It reports errors, typed text that ran as
   markup, saved data heading for Jones's limits and widget specs outside
   the contract. Its events are synthetic, so reproduce a finding by hand
   (`--trail` prints what it did), then fix it.
4. Look at it yourself: a Playwright screenshot at 390×760 in light and dark.
   Fix anything broken, overlapping or empty.
5. `npm run manifest` (adds each example to `examples.json`), then
   `npm run changed -- <id> "New example: <what to try first>"`.
6. `npm run validate`.

Never add or change a `review` in `examples.json`: only the maintainer
reviews, and a good review is what shows as Verified.

## 4. Push

The example belongs with its idea, so the maintainer reviews both in one
place.

- **Idea in an open pull request:** work on that pull request's own branch
  (`issue-<n>`). Fetch it, and if it is behind the default branch, merge the
  default branch in (never rebase or force-push: the issue bot updates the
  same branch when the issue is edited, and keeps what you add). Build and
  check there, commit the `example.html` with `examples.json` and
  `changes.json`, and push to that branch. Then comment on the pull request:
  one line on what the example does and what to try, its top
  `npm run similar` match with the score, and a request to try it on the
  preview link and mark it on the review page.
- **Idea already on the default branch:** commit on a new branch
  `examples/<date>` and open one pull request for all of them, titled
  "Add examples for …", with the same lines for each example.
- **Near-twin:** the extension of the existing example goes where the new
  idea is (its pull request, or the `examples/<date>` one), with the existing
  idea you extended, what you added, and the suggestion to merge the ideas.

Open no separate pull request for an idea that already has one.
