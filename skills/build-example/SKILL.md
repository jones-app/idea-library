---
name: build-example
description: Build the example page for library ideas that don't have one yet (ideas/<id>/ with idea.json but no example.html), test it, and open one pull request. Use when asked to build, make or add examples for ideas, or when the weekly example task runs.
---

# Build missing examples

An example is the page a capable AI makes from an idea's prompt with every
blank at its default. It shows people what the prompt gives them, so build it
the way the prompt asks, not a fancier version of it.

## 1. Find the work

1. Run `npm install` once (and `npx playwright install chromium webkit` for
   the browser checks).
2. List the ideas without an example:
   `for d in ideas/*/; do [ -f "$d/example.html" ] || echo "$d"; done`
3. If there are none, stop and say so. Open no pull request.
4. Take at most 5 per run, oldest first by `git log --diff-filter=A
   --format=%cs -- ideas/<id>/idea.json`. Leave the rest for the next run.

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
   with one emoji, saved state in `localStorage`, light and dark, no
   sideways scrolling at 390px, tap targets about 40px, reduced motion.
   Libraries only as classic `<script src>` from cdnjs.
3. If the idea needs the network (a public API, map tiles), make it work
   online and show a clear offline state with the last saved data. Never
   use an API that needs a key.
4. Write it to `ideas/<id>/example.html`.

## 3. Check

1. `EXAMPLES=<id>,<id> npm run test:examples`: both engines, no errors, light
   and dark, no leaked globals, no sideways scroll. Fix and re-run until it
   passes. If an example still fails after three tries, leave it out of the
   pull request and say why.
2. Look at it yourself: a Playwright screenshot at 390×760 in light and dark.
   Fix anything broken, overlapping or empty.
3. `npm run manifest` (adds each example to `examples.json`), then
   `npm run changed -- <id> "New example: <what to try first>"`.
4. `npm run validate`.

Never add or change a `review` in `examples.json`: only the maintainer
reviews, and a good review is what shows as Verified.

## 4. Pull request

Commit the new `example.html` files, any extended examples and prompts,
`examples.json` and `changes.json` on a new branch `examples/<date>`, and
open one pull request against the default branch titled "Add examples for …".
For each example, give one line on what it does and what to try when
reviewing it. For each near-twin, give the existing idea you extended and
what you added. List each idea's top `npm run similar` match with its score,
so the maintainer can see the check ran. Ask the maintainer to try them on
the review page (`npm run review`) and mark them.
