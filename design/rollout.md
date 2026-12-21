# Design rollout log

Progress of bringing every example in line with the guidelines in this folder,
after the six pilots (budget-tracker, pet-care, get-well-soon, daily-haiku,
snake-twist, fractal-explorer). One row per example, added batch by batch; a
run resumes from here and skips every example listed.

Sizes are KB before → after. "Unverified" is what neither the subagent nor the
orchestrator could check in a desktop browser.

Notes from the run:

- `design/style-guide.html` was not updated with the pilot rulings (only the
  three Markdown files were in scope); it may still show the older sizes.

| Example | Kind | Status | Size | What changed | New keys | Behaviour changes | Unverified | Follow-ups |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baby-tracker | utility | done | 12.4 → 26.3 | Guideline tokens and Jones look; pastel log buttons kept with dark text; rename dialog replaces prompt(); delete with Undo; samples labelled and removable; stat tiles, framed empty state | none | Delete no longer asks (Undo). Samples seed only on a fresh install (before: every empty day got five fake entries). Timer shows h:mm:ss past an hour. "Remove sample entries" button added | Light theme not seen by the orchestrator (screenshots fell in night hours; the subagent checked light, dark and night with a fixed clock). Touch, vibration, keyboard over the dialog, two-phone sync of a running timer | Edit sheet for an entry; data menu with clear all and export; UI for night hours (saved but not editable); overnight sleep is filed under its start day; add a past entry |
| business-card | expressive | done | 7.7 → 12.1 | Buttons are a block under the card (48px Save contact, three 44px); SVG icons; toast for confirmations; amber moved to an artwork token, navy primary in light | none | No write to storage on load. Share falls back to copy when the clipboard API is refused. Reduced motion fades between sides. Holding Enter no longer flips repeatedly | Share sheet, vCard hand-off in Jones, mailto/tel, scanning the QR | Tappable contact rows on the back; email is cut off at 320px; "QR needs a connection" line when the CDN library fails; share the .vcf as a file; prompt asks for a monogram, page shows a wordmark |
| camera-simulator | utility | done | 10.3 → 15.8 | Darker orange accent for contrast; photo readouts on dark pills; chips and 44px sliders to spec; 16px text; Jones look | none | New quiet "Reset settings" with Undo. Nothing written on load. Out-of-range saved values fall back per field instead of crashing. Chips keep keyboard focus | Touch dragging of sliders, reduced motion (CSS only), screen reader | Challenges and lessons (in the prompt, not on the page); sticky photo while scrolling; scene art per scene (dusk and indoors reuse the sunny park); custom slider track |
| carousel-post | mixed | done | 19.7 → 27.9 | Header is just the title; Add slide and Save all slides in a row under the strip; editor split into "Slide n of N" and "All slides" cards; SVG move buttons; darker light accent; toast replaces alert/confirm | none | Delete slide and Remove photo act at once with Undo. Slides are focusable buttons and scroll to centre when selected. Fixed: a focused text field kept the old slide's text after the selection changed and overwrote the new slide. Export shows progress. Page max-width 760 → 560 | Touch swiping and snap, ten consecutive downloads inside Jones, storage-full path for photos | Share all slides in one navigator.share call; start over / clear deck; brand colour and font (in the prompt); select the slide the strip snaps to; drag to reorder; per-slide export |
