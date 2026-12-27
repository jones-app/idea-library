---
name: convert-artifact
description: >-
  Make an existing HTML artifact work well in Jones (made in Claude, ChatGPT, another tool or by hand, or an example in this library) without changing what it does: metadata and emoji icon, light and dark, offline loading, saved data, no blocked dialogs, phone layout. Use when asked to convert, port, adapt, fix up or make an artifact Jones-compatible or Jones-ready, or to clear the check:examples backlog.
---

# Make an artifact Jones-ready

The person already has a page they like. Keep what it does, how it looks and
the data people saved in it; change only what Jones needs. The full contract
is the jones-artifacts skill (`skills/jones-artifacts/SKILL.md` in
jones-app/idea-library; install both with `npx skills add jones-app/idea-library`).
This skill is the order to apply it in for a page that already exists.

## 1. Read it first

1. Get the complete HTML. If you only have a description or a screenshot, ask
   for the file. Guessing its structure loses features.
2. Note what it stores: every `localStorage` key and the shape of its values.
   People may already have data under those keys. Never rename them or
   change their shape without a migration that reads the old form.
3. Run the checker when you are in the library repository:
   `npm run check:examples -- path/to/page.html --warnings` (or the idea id
   for a library example). Outside the repository, work through the list in
   step 2 by hand.

## 2. Fix, in this order

Each one is small; do them all, then check again.

1. **Document.** `<!DOCTYPE html>`, `<html lang="…">`, `<meta charset="utf-8">`
   first in `<head>`, a `<title>`, and
   `<meta name="viewport" content="width=device-width, initial-scale=1">`.
   Keep pinch zoom unless the page is a full-screen game or drawing surface.
2. **Jones metadata.** `<meta name="description">`: one specific sentence,
   under 120 characters, on what it does (Jones shows it on the card).
   `<meta name="jones:icon" content="…">`: exactly one emoji that fits.
   `<meta name="jones:category" content="…">`: one lowercase word for its
   kind (games, tools, planning, cards, learning, stories, music, design,
   data, home or motion; a library example uses its idea's `region`), which
   Jones imports as a searchable tag. When
   updating a page someone may already keep, add or raise
   `<meta name="jones:version">`.
3. **Offline.** Scripts only as classic `<script src>` from
   cdnjs.cloudflare.com at a pinned version. Swap jsDelivr, unpkg or esm.sh
   for the same library on cdnjs, or inline it. Turn ES module imports into
   classic scripts. Inline remote CSS and use system fonts instead of web
   fonts. Remove service workers. Keep essential online features, such as a
   public API without a key, and give them an offline state.
4. **Built output.** JSX, TypeScript or a React component on its own is not a
   page. Compile it to plain JavaScript, or load React and ReactDOM from
   cdnjs and replace JSX with `React.createElement`. Replace host APIs such as
   `window.storage` with `localStorage`, and keep the same data.
5. **Saved data.** Load and validate saved data before rendering. Write
   changes as they happen, not on unload. Keep unreadable data under a
   backup key instead of overwriting it. Remove only the page's own keys,
   never `localStorage.clear()`.
6. **Dialogs.** Replace `alert`, `confirm` and `prompt`, which Jones's viewer
   blocks so the button seems to do nothing. Use a small in-page `<dialog>`,
   or act at once and offer Undo. A `confirm()` before deleting becomes
   delete plus an Undo toast, or a dialog with the same choice.
7. **Light and dark.** Put colours in CSS variables. Follow
   `html[data-relic-color-scheme="light"|"dark"]` first and
   `prefers-color-scheme` as the fallback, using the CSS pattern in the
   jones-artifacts skill. Canvas and script-drawn colours read the same
   marker and redraw on `reliccolorschemechange`. If the page had only one
   theme, design the other one to match it. Don't simply invert it.
8. **Phone.** No sideways scrolling at 390px. Tap targets about 44px.
   Inputs at 16px or more. `touch-action: pan-x pan-y` on `html` for anything
   people use rather than read, so the page doesn't zoom; `manipulation` for
   long reading, dense tables and detailed images. `none` on areas people drag.
   `viewport-fit=cover` in the viewport meta and safe-area insets on fixed
   bars, with the last content clear of a bottom bar (see Navigation in the
   jones-artifacts skill). A `prefers-reduced-motion` path for animation.
9. **Valid HTML.** Fix what the checker reports, such as block elements inside
   `<button>` or `<label>`, one control per `<label>`, and `aria-label` only
   on elements that take it (give the element a `role`, or label the control
   instead).

Leave alone what works: the layout, the copy, the features and the visual
style. This is a port, not a redesign. For a library example, what you add
(a dialog in place of `confirm()`, an Undo toast, a second theme) follows the
library's design guidelines in `design/`: its components, its token names
and its transitions.

## 3. Check

1. `npm run check:examples -- <file or id> --warnings`: no errors. Fix the
   warnings unless there's a reason to keep one, and say what it is.
2. For a library example, also run `EXAMPLES=<id> npm run test:examples`,
   then `npm run manifest` and
   `npm run changed -- <id> "Made Jones-ready: <what changed that a reviewer would notice>"`.
   Never touch its `review`.
3. Open it at 390px in light and dark mode, reload it with saved data in
   place, and try each changed control, such as a former `confirm()`.

## 4. Hand back

Return the complete file. Say in a few lines what changed, which saved keys
it keeps or migrates, and anything that still needs a connection. Explain how
to add it in Jones: Add artifact, then paste the HTML or choose the file. If
someone already keeps the old version in Jones, replacing the document keeps
their saved data.
