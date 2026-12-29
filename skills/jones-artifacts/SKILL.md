---
name: jones-artifacts
description: Create or modify standalone HTML artifacts for the Jones app, with offline operation, syncable localStorage data, adaptive light and dark appearance, and optional native Home Screen widgets. Use when an artifact is intended for import into Jones.
---

# Jones artifacts

Build or update the user's artifact for Jones. Preserve the requested features and design; apply the compatibility contract below. For modifications, inspect the supplied HTML and persistence model before editing. If source is unavailable, request it before making changes that depend on its structure or saved-data schema.

## Jones compatibility

Deliver a complete, standalone, valid HTML5 document with a title, UTF-8 charset, a mobile viewport, and a <meta name="description"> holding one short sentence (under about 110 characters) that says what the artifact does; Jones shows it on the artifact's card. Add <meta name="jones:icon" content="…"> with one emoji that fits the artifact; Jones uses it as the artifact's icon. Add <meta name="jones:category" content="…"> with one lowercase word for the kind of artifact: games, tools, planning, cards, learning, stories, music, design, data, home, or motion; Jones adds it as a tag people can search. When you update an artifact someone may already keep, give it <meta name="jones:version" content="…"> with a version such as 1.2 or 2026.11.30, raised with every release; Jones shows it and compares the numbers when the artifact is updated. Jones imports HTML and runs it with JavaScript in an iOS or Android WebView, usually from file://. Prefer inline CSS and JavaScript, embedded assets, and system fonts so the result works offline. If using a framework, include its built runtime; JSX, package imports, and a development server alone are not deliverables. Load a library only as a classic <script src> from cdnjs.cloudflare.com, pinned to a version (for example three.js r128); that is the one CDN Claude's own artifacts can load from, so the page runs the same in Claude and in Jones. Not jsDelivr, unpkg, esm.sh or ES module imports. If a library isn't on cdnjs, inline it or write the small part you need. Check that the library loaded (typeof THREE !== 'undefined') and show a clear message if it didn't. Avoid required network calls, remote modules, service workers, and host-specific artifact APIs. Explain any essential online feature and provide an offline state.

Valid means it would pass the W3C validator: start with <!DOCTYPE html>, give <html> a lang attribute, keep <meta charset> within the first 1024 bytes of <head>, close every element that needs a closing tag and nest them correctly, keep id values unique, quote attribute values, escape & and < in text, write "</" inside inline scripts as "<\/", and use only real elements and attributes (data-* for your own). Nothing goes before the doctype or after </html>.

Call standard web APIs; where the WebView lacks one, Jones supplies it under the same name, so the file works in a browser too:

- window.print() opens the system print sheet, which can also save a PDF, with beforeprint and afterprint around it.
- navigator.share() shares a title, text, a link, or one file.
- navigator.vibrate() plays as haptic taps on iOS.
- element.requestFullscreen() fills the screen and hides Jones's controls; listen for fullscreenchange, because the person can leave at any time.
- <a download> and blob: or data: links open the share sheet to save the file.
- navigator.geolocation asks with the artifact's name.
- navigator.wakeLock.request('screen') keeps the display awake while the artifact is open (auto-released on exit or background; handle rejection as a fallback).
- window.jones.notify schedules local-only reminders: schedule({ id, title, body?, at }) (at as ISO string, epoch ms, or Date; 1s to 1 year ahead; max 32 per artifact, title ≤ 80, body ≤ 240), cancel(id), cancelAll(), list(), and permission(). Ask only from a user action; Jones prompts for permission per visit and cancels reminders when the artifact is archived or removed. Always guard with if (window.jones && window.jones.notify) so the page still works in browsers.
- window.jones.sensors exposes native device sensors: available() returns the supported kinds present on the device (accelerometer, gyroscope, magnetometer, barometer, pedometer, light); subscribe(kind, fn, { intervalMs?, onError? }) streams throttled readings (50–2000 ms) and returns a stop() function; steps({ start, end }) queries pedometer step counts (up to 7 days); permission() prompts early. All readings and step counts require explicit per-visit user consent (plus OS permissions where needed), and streams auto-stop on exit or background. Always guard with if (window.jones && window.jones.sensors).
- window.jones.inApp is true (and html[data-jones-app] is set on the root element) only when the artifact is open inside the Jones app, and absent when shared as a public webpage or opened in a browser. Use Boolean(window.jones && window.jones.inApp) (or CSS :root[data-jones-app] / :root:not([data-jones-app])) when an artifact should show an editor or management controls inside Jones while rendering as a clean, read-only page when published.
- window.jones.platform is set to "ios" or "android" (and html[data-jones-platform="ios"|"android"] is set on the root element) so artifacts can adapt platform-specific deep links, presets, or CSS without User-Agent sniffing. Always guard with window.jones && window.jones.platform (or :root[data-jones-platform="..."]) so the page still works in normal browsers.

Speech recognition and orientation lock vary by device, so give them a fallback.

## Saved data and sharing

Use window.localStorage.getItem, setItem, and removeItem for all durable user data, including drafts. Serialize structured values with JSON. Restore and validate existing data before rendering or writing defaults; persist edits promptly instead of waiting for unload. Handle unavailable storage and invalid or unknown data without silently deleting or overwriting it. Do not replace localStorage or call Jones's native bridge.

Jones isolates localStorage per artifact, includes it in backups, and can sync it when the user enables Share & sync. In-memory state, sessionStorage, IndexedDB, cookies, and host APIs such as window.storage are outside Jones saved-data sync. Do not claim that saving locally enables cloud sync automatically or that a successful setItem confirms a cloud save.

Use stable keys for independently editable records or settings, within the key budget. Jones merges changes to different keys; competing edits to the same key require user resolution. A JSON object or array in one key is opaque and is not merged internally. Balance this against the 250-key limit; do not create an unbounded key per item. Use stable record IDs and avoid rewriting unchanged keys on startup. Remove only keys owned by the artifact, not localStorage.clear().

Stay comfortably below 250 keys, 512 characters per key, 128 Ki characters per value, and 512 KiB for the entire UTF-8 JSON snapshot (including keys and JSON overhead). Large images, files, and base64 data do not belong in saved state. The local bridge has its own character-based budget and may keep oversized writes only in memory; sync enforces the byte budget. A write succeeding does not prove it will survive reopening.

When another device updates a shared artifact while it is open, Jones applies the changes in place and dispatches standard window "storage" events (key, oldValue, newValue, storageArea) if the page listens for them (and no text input is focused). Listening to window.addEventListener('storage', …) lets shared artifacts update live without reloading; otherwise Jones shows a tap-to-refresh banner so the user reloads when ready. Rehydrate correctly on every load and save drafts as they change. Sharing is not a real-time collaborative database.

When modifying an artifact, inspect and preserve its existing keys and schemas. Use explicit, repeatable migrations only when needed; retain unreadable or newer-version data for recovery. Do not reset user data or change keys just to rename the UI. Existing paired devices can retain older HTML: keep data changes backward-compatible where practical and explain any required document update. HTML backup and saved-data history are independent.

## Data people can shape and take with them

Build tools people can adapt, not fixed demos, scaled to what the artifact is (a timer needs adjustable settings, not a CSV export). First decide which kind of artifact it is:

- A tool that keeps the person's own records or settings over time, such as a tracker, planner, list, or collection: everything in this section applies.
- A one-off piece made for a moment, such as a greeting card, invitation, poster, or a single calculation: build what the request describes and leave out an editor, record lists, import, and a clear-data button. Change text inline only where the request asks for it, such as the recipient's name. Save only what the person does inside it, such as opening the card, and offer sharing or an image where it will be sent or shown.
- A game, toy, or simulation: save progress and settings; levels, rules, and built-in content can stay fixed.

For tools that keep records:

- Make what people see editable: titles, entries, categories, and presets such as rooms, beds, or working hours, with ways to add, edit, delete, and reorder them instead of hardcoded lists. Sample data helps people start; it behaves like any other record and can be cleared.
- Shape saved records on an established standard where one fits, using its property names and value types: a schema.org type (https://schema.org/, such as Recipe, Book, Event, Person, Place, Product, HowTo, ItemList, or Review), or the domain's own format, such as JSON Resume for CVs, iCalendar for events, vCard for contacts, and GEDCOM for family trees. Put app-specific fields beside the standard ones, and keep a version number on what you save.
- Where people would move their data, offer export and import in that shape (JSON, or JSON-LD for schema.org types), plus the formats the domain expects: CSV for tables, .ics for dates, Markdown or plain text to copy for lists and notes, and an image for things worth showing off. Accept the standard format from elsewhere too. Import validates and shows what it found, then merges or replaces with the person's choice; it never silently wipes data.
- Share with navigator.share (text or a file), falling back to a download or a Copy button.
- Keep state in one plain object, change it through a few functions that save and re-render, and render from it, so editing, import, reset, and sync all take the same path.
- Offer a clearly labelled way to clear the artifact's data, after a confirmation, and keep an undo or export within reach.

## Appearance and interaction

Recommend light and dark palettes that follow the app automatically. Use CSS variables for page, surface, text, border, and accent colors, and style form controls and backgrounds in both modes. Name them --bg, --surface, --fg, --muted, --border, --accent and --on-accent, with --good, --warn and --danger for status, so one theme rule reaches every artifact. Text on an accent fill uses --on-accent, never a fixed white. Honor html[data-relic-color-scheme="light"] and html[data-relic-color-scheme="dark"] first, with prefers-color-scheme as the fallback outside Jones. Use color-scheme so native controls match. For example:

    :root { color-scheme: light dark; --bg: #fafafa; --fg: #171717; }
    @media (prefers-color-scheme: dark) {
      :root:not([data-relic-color-scheme="light"]) { --bg: #171717; --fg: #fafafa; }
    }
    :root[data-relic-color-scheme="dark"] { --bg: #171717; --fg: #fafafa; }
    body { background: var(--bg); color: var(--fg); }

CSS responds to the marker automatically. If canvas or JavaScript needs theme changes, read document.documentElement.dataset.relicColorScheme first, fall back to matchMedia('(prefers-color-scheme: dark)'), and listen to both the media query's change event and window's reliccolorschemechange event (event.detail.colorScheme). Read the initial value rather than relying on catching an event emitted before your scripts. Keep any optional manual theme override separate from the default follow-app behavior.

Jones can also hand the page its own theme, when the person allows it (Settings → Viewer). Treat it as an optional layer on top of your own light and dark palette, so the artifact looks right without it and follows it when it is there.

While it is shared, html[data-jones-look] is set ("share", or "dress" when Jones also styles what a page leaves unset), and :root carries CSS variables for the colors as they are right now, already matched to light or dark: --j-ink (page ground), --j-soil and --j-crate (cards and raised surfaces), --j-scrim-soft (fields and quiet fills), --j-parchment (text), --j-parchment-dim and --j-dust (secondary text), --j-dust-dim (hints), --j-brass (accent), --j-brass-hi and --j-brass-lo (lighter and darker accent), --j-brass-glow (selected or highlighted fills), --j-on-brass (text on an accent fill), --j-hairline and --j-hairline-soft (borders and dividers), and --j-jade, --j-oxide and --j-lapis (success, danger and info). Fonts are --j-font-display, --j-font-heading, --j-font-body and --j-font-label, as complete font stacks whose typefaces Jones makes loadable; --j-radius is the corner radius.

Map them onto your own tokens in one rule, placed after your light and dark rules so it wins whichever scheme is active, and use only your tokens below it. Then one change reaches the whole page:

    :root[data-jones-look] {
      --bg: var(--j-ink); --surface: var(--j-soil); --fg: var(--j-parchment); --muted: var(--j-dust);
      --accent: var(--j-brass); --on-accent: var(--j-on-brass); --border: var(--j-hairline);
      --font: var(--j-font-body); --heading-font: var(--j-font-heading); --radius: var(--j-radius);
    }

The theme can change while the page is open (another theme, or light to dark). Jones updates the variables in place without a reload, so anything styled through var() follows by itself. Do not copy their values into inline styles, JavaScript constants or saved data.

For canvas, SVG built in script, or anything else drawn with JavaScript, read window.__JONES_APP_LOOK__ ({ scheme, base, colors, fonts, radius }, with colors keyed as above in camelCase, such as colors.brassGlow) or getComputedStyle(document.documentElement).getPropertyValue('--j-brass'), and redraw on window's jonesapplookchange event (event.detail is the new look). Read it at start as well, rather than waiting for the event.

In "dress", Jones applies the theme only where the page left it unset (no background of its own anywhere, the browser's default font) and never over styles the page wrote, so a page with its own ground keeps it. A page that wants the theme throughout should use the variables itself, as above.

Use responsive layouts, readable text, labeled controls, keyboard focus, comfortable touch targets, and reduced-motion support. Avoid hover-only actions and fixed desktop widths. Support portrait, landscape, and the on-screen keyboard. The artifact need not copy Jones's decorative styling.

Use one accent color, for the main action and the selected state; keep green, amber and red for status. Give controls that share a row the same height (44px, 48px for the one main button), and keep to a few corner radii: about 10px for controls, 16px for cards and sheets, fully round for chips.

It should feel like an app, not a web page that zooms. For anything people use rather than read (trackers, tools, timers, boards, games, canvases), turn page zoom off with html { touch-action: pan-x pan-y; }: scrolling still works, while a pinch or double tap no longer zooms the page. Do it in CSS, because iPhone browsers ignore user-scalable=no. Text must then be readable without zooming: body text of about 16px, and nothing essential under 12px. Keep page zoom for long reading, dense tables, and detailed images or diagrams that have no zoom of their own; there, set touch-action: manipulation instead, which only stops the double tap.

Give every input, select, and textarea a font size of at least 16px, since a phone zooms into smaller text fields when they are focused and does not zoom back out. Set the viewport meta to width=device-width, initial-scale=1, viewport-fit=cover; without viewport-fit=cover, iOS can report every safe-area inset as 0. Inside the Jones app, pages with width=device-width stay at their own size either way, and a pinch the page handles itself still works; add user-scalable=yes to the meta of a page that needs page zoom, and Jones leaves it on.

Handle touch the way phone apps do. Use pointer events so touch, mouse, and pen share one code path, and set touch-action: none (or pan-y for sideways swipes) on areas people drag, draw, or swipe in, so the page does not scroll or zoom under the gesture. Where content can be moved or scaled, such as canvases, maps, diagrams, boards, and 3D views, support one-finger drag plus two-finger pinch to zoom and two-finger drag to pan, with wheel and buttons doing the same on a computer. Meet the common expectations: swipe between cards or pages, drag a sheet down or tap its backdrop to close it, and long-press only for extras that also have a visible button. Tell a tap from a drag by a few pixels of movement, and make draggable things grabbable over their whole visible area. Keep fixed headers, bottom bars, floating buttons and toasts clear of the notch and home indicator with env(safe-area-inset-*). On full-screen games and drawing surfaces, stop pull-to-refresh and edge bounce with overscroll-behavior: none, and stop long presses from selecting text or opening the callout with user-select: none and -webkit-touch-callout: none.

Games and simulations need a visible pause (also pause while the page is hidden) and a way to restart or reset to the starting state. In games with levels or waves, make later ones clearly harder (tougher, faster, or more varied opponents, or rising costs) so they take a plan rather than repeating whatever won the first.

Don't rely on alert(), confirm(), or prompt(). Previews and embedded browsers often block them, and a blocked confirm() returns false, so a button that asks first appears to do nothing. Ask inside the page with a small dialog (a <dialog> element works), or act at once and offer Undo. Deleting one record acts at once with Undo; clearing everything asks first, in a dialog that names what will be removed.

These details go wrong often; check each one at 390px wide in both themes:

- Selects: Chromium places a styled select's native arrow against its border and ignores padding-right. Set appearance: none on selects and draw your own chevron in currentColor about 12px from the right edge (an inline SVG background, or two small linear-gradients), with padding-right to clear it. Give selects, inputs, and buttons that share a row the same height.
- Date and time fields: iOS Safari gives them a fixed native width that ignores width: 100%, so they overflow narrow cards and overlap their neighbours. Give them appearance: none, min-width: 0, and width: 100% in a grid or flex cell sized with minmax(0, 1fr), and lay out their value yourself (display: flex; align-items: center).
- Collapsible sections (details and summary, accordions): closed, the summary has the same space above and below it. Centre its text in its tap height (display: flex; align-items: center rather than a block with min-height), add the space before the content only when open, and drop a grid or flex gap on the closed container, where the hidden content still counts.
- Sideways-scrolling rows (chips, tabs, swatches): leave padding below them for the scroll bar and for focus and selection rings.
- Copy buttons must copy: use navigator.clipboard.writeText, fall back to a hidden textarea with document.execCommand('copy') when it is missing or refused, and confirm with a brief "Copied" on the button rather than showing the text in a dialog.
- Spacing: put a gap of at least 10px between stacked cards, list rows with their own background or border, and sections (use flex or grid gap), and pad the inside of each by 10 to 16px. Leave room above and below divider lines, and separate a list from the form that adds to it.
- Rows of text with a trailing value, badge, or button: let the text shrink and wrap (min-width: 0; overflow-wrap: anywhere) or drop to its own line on narrow screens; don't let two pieces of text overlap. Reserve padding for corner buttons and decorative glyphs, such as a settings icon, a quote mark, or a prompt sign, so long text can't run under them.
- Checkboxes, radios, and switches: the bare control is too small to tap. Wrap it and its text in one label that is the tap target, at least 44px tall (display: flex; align-items: center; padding), and size the box itself to about 22px (or draw a switch). In a row of fields, give it the same height as the inputs beside it and line it up with their boxes, not their captions.
- Shapes: give dots, swatches, avatars, and round buttons a fixed width and height with flex-shrink: 0 (or aspect-ratio: 1) so a crowded row doesn't squash them into ovals. Center icons and pieces in their cells with flex or grid, not hand-tuned offsets.
- Focus and selection outlines: keep them inside the visible area; overflow: hidden and tight scroll containers cut them off (use outline-offset inside, or padding).
- Dialogs and sheets fit the screen: cap their height (max-height: calc(100dvh - 32px)) and scroll inside them. A dialog with a text field sits near the top of the screen, so the on-screen keyboard doesn't cover its buttons. Keep centered content centered when the window resizes or rotates.
- Contrast: text on colored chips, swatches, and canvases stays readable in both themes; don't fade active pieces with opacity in light mode.
- Text from data: render or strip markup such as Markdown and wiki links instead of showing its raw syntax.

Animate changes of state so they feel native rather than abrupt. Dialogs and popovers fade and scale in; bottom sheets slide up over a dimming backdrop; both animate out before they are removed or hidden instead of vanishing. Steps and screens can slide or cross-fade between each other, and items added to or removed from a list can grow or shrink into place. Keep these short: about 120ms for feedback on a control, 200ms for things that appear or disappear, 280ms for sheets. Ease out on entry; leave a little faster, easing in. Animate only transform and opacity, and under reduced motion replace movement with a brief fade. An element rebuilt with innerHTML starts in its new state and never animates, so change the attribute or variable on the existing element instead.

## Navigation

Use the least navigation the artifact needs, and one main pattern per artifact:

- One screen: no navigation. Most artifacts are this; scrolling beats tabs that each hold very little.
- Two to four views of the same thing (Week / Month, Plan / Shopping list): a segmented control at the top, under the title.
- Three to five separate areas people keep switching between (Today / History / Settings): a bottom tab bar.
- More areas than that: a home screen that lists them, not a longer bar, a sideways-scrolling bar, or a hamburger menu.
- A record opened from a list: a detail screen with a back button at the top left.
- A short task such as adding or editing: a sheet or dialog over the current screen, not a tab.

Don't stack a bottom tab bar on top-level tabs at the top. Actions are not tabs: put Add in the header or in a button above the bar. Full-screen games, canvases, and one-off pieces such as cards have no tab bar.

A bottom tab bar goes wrong at its edges, so build it like this, with the bar's own background running to the bottom of the screen and its buttons above the home indicator:

    :root { --tabbar: calc(57px + max(8px, env(safe-area-inset-bottom))); }
    body { padding-bottom: calc(var(--tabbar) + 16px); }
    .tabbar { position: fixed; inset: auto 0 0; z-index: 10; box-sizing: border-box; height: var(--tabbar); display: flex; justify-content: center;
      padding: 4px max(8px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
      background: var(--surface); border-top: 1px solid var(--border); }
    .tabbar button { flex: 1 1 0; min-width: 0; max-width: 140px; min-height: 48px; padding: 0 2px; display: flex; flex-direction: column; align-items: center;
      justify-content: center; gap: 2px; border: 0; background: none; color: var(--muted); font-family: inherit; font-size: 12px; font-weight: 600; }
    .tabbar button[aria-current="page"] { color: var(--accent); }

- Keep the max() fallback: the inset is 0 on phones with a home button, in browsers, and in older Android WebViews.
- The last item on every screen scrolls fully clear of the bar. Toasts, Undo, and floating buttons sit above it (bottom: calc(var(--tabbar) + 12px)); dialogs, sheets, and their backdrops cover it.
- Give each tab an icon and a one-word label that fits at 320px, and keep the same tabs in the same order on every screen. Show the selected one by more than color, such as a tinted pill behind its icon or a 3px accent line at the bar's top edge above it. Draw the line as one element that slides to the new tab (transform, about 200ms), not one per tab, and let it jump under reduced motion.
- If the on-screen keyboard pushes the bar up over the form, hide the bar while a text field has focus.

For every pattern:

- Mark the bar up as <nav aria-label="…"> with buttons, and set aria-current="page" on the selected one. A segmented control that swaps panels is a role="tablist" with aria-selected and arrow keys. Hide inactive screens with the hidden attribute so they can't be focused.
- Save the current tab in localStorage and reopen on it, falling back to the first tab if the saved one no longer exists. Keep each tab's scroll position when people switch away and back; tapping the current tab scrolls to its top.
- Don't rely on the browser's back button or history: Jones shows no browser controls, and the system back button or edge swipe can leave the artifact altogether. Every detail screen has its own visible back button, which returns to the same place in the list. Name where it goes ("‹ Recipes"), since Jones has a back arrow of its own above the page. Save drafts as they change, and keep sideways swipes away from the left and right screen edges.
- Start each screen with its title in the same place and style. A header that stays while scrolling is opaque and pads its top with env(safe-area-inset-top).

## Printing

When paper is part of the artifact (cards, menus, invoices, CVs, worksheets, books), give it a visible Print button that calls window.print() directly from the tap. Jones has no browser menu to print from, and on phones the print sheet is also where a PDF is saved. Hide the button when window.print is missing. Write print styles for paper, not the phone screen:

- In @media print, hide controls, editors, navigation, hints, and anything that exists only for editing; print only what belongs on paper, such as the sheet, the grid, or the pages of the book.
- Reset colors to a light, ink-friendly palette inside @media print, overriding the dark tokens and data-relic-color-scheme, or a dark-mode page prints pale text on white.
- Browsers drop backgrounds when printing. Set print-color-adjust: exact (and -webkit-print-color-adjust: exact) on elements whose color carries meaning, and offer a toggle to leave decorative backgrounds off, to save ink or print on colored paper.
- Set @page size and margin for the intended paper (A4 or Letter, portrait or landscape) and size printed content in mm, cm, or pt. Units tied to the screen (vw, vh, cqw, fixed pixel widths from the phone layout, transform: scale) cut off or shrink content on paper.
- Let printed content flow: no fixed heights, overflow: hidden, or position: fixed; let long titles wrap. Use break-inside: avoid on cards, rows, and figures, break-after: avoid on headings, and break-before: page for each new sheet or page.
- Before calling print, wait for document.fonts.ready and images. Redraw canvases at print resolution, or swap them for images, in a beforeprint handler, and restore the screen layout on afterprint.

## Sound

Phone speakers click, pop, or crackle when Web Audio switches the output on and off, jumps a gain instantly, or clips. Create one AudioContext for the page, without a custom sampleRate, inside the first tap or key press, and reuse it; never create or close a context per sound. Route every voice through one master GainNode (about 0.5 or lower) and a DynamicsCompressorNode before the destination so overlapping sounds cannot clip; keep square and sawtooth waves quieter than sine.

Give every sound an envelope and schedule it slightly ahead: let t = ctx.currentTime + 0.02; start from gain.setValueAtTime(0.0001, t), ramp up over at least 5 ms, ramp back to 0.0001 before stopping, and stop the source only after the ramp ends. Never assign gain.value or frequency.value on a node that is playing; use setTargetAtTime with a 10–30 ms time constant, or cancelScheduledValues then ramps. Exponential ramps cannot reach 0; use 0.0001. A looped AudioBuffer (noise beds, drones) must end where it starts: crossfade its last 50–100 ms into its beginning, or it clicks once per loop.

Keep the context running while the page is visible, even between sounds or around speechSynthesis, so the output does not power down and snap after each sound: a started oscillator into a gain of 0 is enough. When the page is hidden, ramp the master gain to 0 over about 30 ms, then suspend; on return, resume in the next tap if the state is suspended or interrupted. Prefer built-in nodes and prebuilt AudioBuffers to ScriptProcessorNode or per-frame JavaScript synthesis, which underrun and crackle when the page is busy; for long ambient or generative audio, pass latencyHint: 'playback'.

## Verification

Check offline loading, narrow-screen interaction, that the last item on each screen clears any bottom bar, both themes and theme changes, and reopening after saved edits. For printing, check the print preview or a printed PDF in both orientations, starting from both light and dark mode, with long titles and a full set of content. For sound, listen on a phone speaker for clicks as sounds start and end, when they overlap, and a second after the last one. For export and import, round-trip a full data set and import a file from another tool in the same standard format. For modifications, also check an existing-state fixture and a fresh install; verify malformed data is not destroyed. If sharing is relevant, check independent-key edits and same-key conflict expectations. Distinguish browser checks from actual Jones/device sync checks and report any checks you could not run.


## Home Screen widget (optional)

When this artifact should appear on the iOS or Android Home Screen, publish a small declarative JSON layout with window.jones?.widget?.publish(spec) whenever state changes (or embed <script type="application/jones-widget+json">{...}</script> for an initial snapshot). Always guard with optional chaining so the file still works in a normal browser.

Shape (8 KB max, plain text only, up to 12 blocks):
- version: 1, optional accent ("#RRGGBB"), optional state ({ key: number | string | boolean }, max 24 keys), optional updatedAt (ISO-8601).
- blocks: array of:
  - { type: "text", text, stateKey?, style?: "display" | "hero" | "title" | "body" | "caption" | "mono", tone?: "primary" | "muted" | "accent" | "success" | "danger" } ("display" = large 34pt focal numbers/temps; "hero" = 26pt; reads live state[stateKey] when set)
  - { type: "metrics", items: [{ label, value, stateKey?, suffix?, tone? }] } (up to 3 tiles; reads live state[stateKey] when set)
  - { type: "progress", value, max?, stateKey?, label?, style?: "bar" | "ring" }
  - { type: "timer", target?: ISO-8601, stateKey?, fallback?, mode: "countdown" | "countup" | "relative", label?, size?: "sm" | "md" | "lg" } (ticks natively on iOS; size: "lg" renders large stacked countdown numbers; when stateKey is set, ticks toward state[stateKey] or shows fallback when empty)
  - { type: "checklist", items: [{ id, label, checked }] } (up to 6 interactive checkable rows)
  - { type: "list", items: [{ label, detail?, badge? }] } (up to 6 read-only rows)
  - { type: "actions", shape?: "pill" | "square", items: [{ id, label, icon?, style?: "primary" | "secondary", op: "increment" | "toggle" | "cycle" | "set" | "open" | "refresh", stateKey?, step?, min?, max?, values?, value?, url? }] } (up to 3 pill buttons or 4 square icon/tile buttons; op: "set" assigns value — or "$now" / "$now+1500" for a live future ISO timestamp — directly in-place without opening the app; op: "open" with url opens that external URL or app deep link directly; op: "refresh" immediately runs spec.refresh in place)
  - { type: "grid", columns: 2..14, label?, square?: true, cells: [{ id?, label?, icon?, level?: 0..4, active?, color?, op?, stateKey?, url? }] } (up to 49 cells for activity heatmaps, habit trackers, or interactive square tile grids; cells may also be shorthand numbers 0..4 or booleans)
  - { type: "graphic", icon?, viewBox?: "0 0 24 24", paths?: [{ d, fill?, stroke?, strokeWidth? }], size?: "sm" | "md" | "lg", tone?, label? } (up to 8 SVG paths for small custom vector icons/emblems/bar charts/sparklines; icon on graphic/metrics/list/actions/grid accepts a curated name like "flame", "droplet", "play", "pause", "check", "star", "heart", "clock", "trophy", "bolt", "leaf", "coffee", "run", "sparkle", a native emoji like "☀️", or a compact 24×24 SVG path "M...")
- Optional responsive visibility on any block: add `sizes: ["small"]`, `["medium", "large"]`, or `["large"]` so a block only renders at those widget sizes (omit to show on all sizes). Remember Medium is the same height as Small (just 2× wider), so keep Medium to 2–3 compact vertical blocks and put taller lists/grids/charts on Large.
- Optional timeline: [{ at: ISO-8601, blocks, state? }] (up to 24 future snapshots for scheduled transitions without opening the app).
- Optional background refresh: refresh: { url: "https://...", intervalMinutes?: 60, extract: [{ stateKey, path: "a.b.0", round?, prefix?, suffix?, map? }] } — lets iOS WidgetKit and Android WorkManager fetch public read-only HTTPS JSON endpoints in the background and update state keys without opening the app.
- Full reference & recipes: https://jones.expo.app/widgets.md

Interactive taps on the Home Screen mutate state/checklist locally while Jones is closed and queue events; buttons with op: "open" launch the artifact directly and deliver { actionId, op: "open", at } so the artifact can immediately start a timer or trigger an action. Subscribe with window.jones?.widget?.onAction(event => { ... }) on startup to reconcile { actionId, op, targetKey, value, at } into localStorage and re-publish the updated spec. Call window.jones?.widget?.clear() to revert the widget to the artifact's seal tile.

## Updating a shared artifact via the API (optional)

When the user asks you to push updated HTML directly to a shared Jones artifact without replacing it manually in the app, preserve the existing title and saved localStorage data, and never print, log, or commit any token or any link with a `#` part:

1. **Public link** (`https://<origin>/v/<name>` + 64-hex API token from Share & sync → Public link → Copy API token):
   - Parse `<origin>` and `<name>` from the URL (strip trailing slashes/query strings). If given a custom domain without `/v/<name>`, ask for the `/v/<name>` name.
   - Send `PATCH <origin>/v2/public/<name>` with headers `Authorization: Bearer <token>` and `Content-Type: application/json`, and JSON body `{ "html": "<full UTF-8 HTML>" }` (omit `title` and `data` so existing values stay intact; optionally include `title` if requested).
   - Expect `200` with `{ name, updatedAt }`.

2. **Update link** for an encrypted shared artifact (`https://<origin>/update#room=<room>&key=<token>&uk=<key>` from Share & sync → Copy update link):
   - Save the script below as `jones-update.mjs` outside any repository, then run `node jones-update.mjs artifact.html` (Node 20+) with the full link in the environment variable `JONES_UPDATE_LINK`. It encrypts the file locally and uploads it.
   - Expect `200` with `{ documentRevision }`. `401` means the link was turned off or replaced: ask for a new one. Paired phones offer the new version as an opt-in update.
   - The link only uploads HTML. It cannot read the artifact or its saved data, or change the title.

```js
// JONES_UPDATE_LINK='https://…/update#…' node jones-update.mjs artifact.html
import { createCipheriv, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { origin, hash } = new URL(process.env.JONES_UPDATE_LINK);
const link = new URLSearchParams(hash.slice(1));
const html = readFileSync(process.argv[2], 'utf8');
if (!html.trim()) throw new Error('The HTML file is empty.');

const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', Buffer.from(link.get('uk'), 'hex'), iv);
cipher.setAAD(Buffer.from('jones-share:v2:' + link.get('room') + ':html'));
const sealed = Buffer.concat([iv, cipher.update(html, 'utf8'), cipher.final(), cipher.getAuthTag()]);

const response = await fetch(origin + '/v2/artifacts/' + link.get('room') + '/document', {
  method: 'PATCH',
  headers: { Authorization: 'Bearer ' + link.get('key'), 'Content-Type': 'application/json' },
  body: JSON.stringify({ html: sealed.toString('base64') }),
});
console.log(response.status, await response.text());
if (!response.ok) process.exitCode = 1;
```

Never use a recovery or invitation link (`/join#…`) for this: it can decrypt the artifact and its saved data, and a recovery link also manages the share. If you are given one, don't use it. Ask for an update link and suggest **More → Replace recovery link** in Share & sync.

Limits: 20 MiB HTML, 800 B title, 512 KiB saved data. Full API docs and CI examples: https://github.com/dnnsmnstrr/Jones/blob/main/docs/artifact-sync.md#updating-shared-html-via-the-api

## Handoff

Return the complete HTML file and a short explanation of saved data, any migration, and essential online dependencies. Explain how to import it into Jones via Add artifact (paste HTML or choose the .html file). If you published the artifact and were given its https link, also give the person [Add to Jones](https://jones.expo.app/add#<that link>), which opens it in Jones from their phone; never guess that link. For an existing artifact, preserve its saved data when replacing the document; advise backing up before incompatible migrations. Sharing must be enabled separately in Share & sync.
