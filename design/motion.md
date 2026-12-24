# Motion

How the examples move between states. The aim is that the same change looks
the same on every page: a dialog always arrives the same way, a deleted row
always leaves the same way. Tokens and components are in
[README.md](README.md) and [components.md](components.md).

## Principles

1. **Motion explains a change.** It shows where something came from, where it
   went, or what just changed. If an animation explains nothing, leave it out.
2. **Fast, and never in the way.** Interface transitions finish within 300ms.
   A tap acts at once; nothing waits for an animation to end before it
   responds.
3. **Leave the way you came, a little faster.** A sheet that slid up slides
   down; a dialog that scaled in scales out. Leaving takes about three
   quarters of the time arriving did.
4. **One thing moves at a time.** The thing that changed moves; the rest of
   the page holds still. No staggered cascades when a list re-renders.
5. **Movement is `transform` and `opacity` only.** They stay smooth on a
   phone. Animating width, height, top or margin makes the page stutter.
   Colour (`background-color`, `color`, `border-color`) may transition for
   the state fill of a chip, switch, checkbox or segment.
6. **Reduced motion keeps the change, drops the travel.** Under
   `prefers-reduced-motion`, slides and scales become a short fade. Nothing
   becomes instant and nothing keeps looping.

## Tokens

Three durations and three curves cover everything.

| Token | Value | Use |
| --- | --- | --- |
| `--dur-fast` | 120ms | Feedback on the control itself: press, toggle, chip, hover |
| `--dur` | 200ms | Things that appear or disappear: dialog, toast, list row, view change |
| `--dur-slow` | 280ms | Large surfaces that travel: sheet, screen change, progress bar |
| `--ease-out` | `cubic-bezier(.2, .8, .2, 1)` | Entering: starts fast, settles |
| `--ease-in` | `cubic-bezier(.4, 0, 1, 1)` | Leaving: starts gently, gets out of the way |
| `--ease-move` | `cubic-bezier(.4, 0, .2, 1)` | Moving from one place to another and staying on screen |

Declare them in a `:root, ::backdrop` rule, together with `--scrim`: older
WebViews do not let `::backdrop` inherit from `:root`.

Leaving uses `--ease-in` and the next shorter duration (a dialog leaves in
about 150ms, a sheet in 200ms). Never use `linear` for interface movement, and
never `transition: all`: name the properties.

## Transitions between states

| Change | Transition | Duration | Curve |
| --- | --- | --- | --- |
| Button pressed | Scales to 0.97, back on release | `--dur-fast` | `--ease-out` |
| Full-width row pressed | Dims; it does not scale | `--dur-fast` | `--ease-out` |
| Segment selected | The selected pill slides to the new segment | `--dur` | `--ease-move` |
| Tab selected | The accent line slides to the new tab, or the pill fades in behind the new icon | `--dur` | `--ease-move` |
| Switch toggled | The thumb slides across and the track changes colour | `--dur-fast` | `--ease-out` |
| Checkbox ticked, chip selected | The fill cross-fades; the tick scales in | `--dur-fast` | `--ease-out` |
| Dialog opens | Fades in and scales from 0.96; the backdrop fades in | `--dur` | `--ease-out` |
| Dialog closes | Fades out and scales to 0.97; the backdrop fades out | 150ms | `--ease-in` |
| Sheet opens | Slides up from the bottom edge; the backdrop fades in | `--dur-slow` | `--ease-out` |
| Sheet closes | Slides back down; the backdrop fades out | `--dur` | `--ease-in` |
| Toast appears | Rises 10px and fades in | `--dur` | `--ease-out` |
| Toast leaves | Sinks 8px and fades out | 150ms | `--ease-in` |
| Row added | Fades in and settles from 8px above | `--dur` | `--ease-out` |
| Row removed | Fades out, then the list closes up | 150ms | `--ease-in` |
| Collapsible opens or closes | The chevron turns; the content fades in | `--dur` | `--ease-out` |
| Tab, segment or filter changes the view | The new content cross-fades in; no slide | `--dur` | `--ease-out` |
| Step forward or back in a flow | The new step slides in 16px from the side it comes from, with a fade | `--dur` | `--ease-out` |
| Progress bar or chart value changes | The bar grows or shrinks to its new size (`transform: scaleX`) | `--dur-slow` | `--ease-move` |
| Something is dragged and dropped | It follows the finger with no delay, then settles into place | `--dur` | `--ease-move` |
| Theme changes (light, dark, Jones look) | Nothing animates; the colours switch | none | none |

### What does not animate

- **Numbers.** A total changes to its new value. Only the one key number of a
  page may count up, in under 400ms, and never on every keystroke.
- **Loading.** Everything is local, so there are no spinners. Work that takes
  longer than 300ms (an import, an export) shows its state in the button that
  started it.
- **Errors.** No shaking. The message appears under the field.
- **First load.** The page is complete when it appears. A chart may draw in
  once, in under 400ms; lists and cards do not cascade in.

## By kind of page

- **Utility pages** use the table above and nothing else.
- **Expressive pages** may have one opening animation that is the point of
  the piece (a card opening, confetti). It runs for at most about two
  seconds, a tap skips it, the first frame is never blank, and under reduced
  motion the piece appears in its final state. Their controls follow the
  table. A decorative loop simply stops under reduced motion. Motion that is
  the content (a breathing exercise) runs at its own pace and gets a
  reduced-motion alternative.
- **Full-screen pages** run their own game loop. The start, pause and
  game-over overlay uses the dialog transition; the HUD does not animate
  except for the number that changed. The loop pauses while an overlay shows
  and while the page is hidden.
- **Ambient loops** (a lava lamp, a starfield, drifting clouds) move slowly,
  pause when the page is hidden, and stop under reduced motion, with a
  visible control to start them.

## Getting it right in code

- **Animate out before removing.** Add a closing class, remove the element
  when the animation ends, and keep a timeout as a fallback in case
  `animationend` never fires.
- **Keep input live.** Do not disable buttons or ignore taps while something
  animates. A second tap during a closing animation should simply work.
- **The sliding pill.** Draw the segmented control's pill as one
  pseudo-element behind the buttons and move it with
  `transform: translateX(calc(var(--i) * 100%))`, setting `--i` to the
  selected index. Don't give each button its own background: that can only
  cross-fade.
- **Re-rendering kills transitions.** An element rebuilt with `innerHTML`
  starts in its new state and never animates. Update the changed attribute
  or variable on the existing element, or render the old state first and set
  the new one after a forced reflow.
- **Height.** To open or close a block smoothly, animate
  `grid-template-rows` between `0fr` and `1fr` on a wrapper, or fade the
  content and let the layout jump. Do not animate `height` or `max-height`.
- **Reduced motion.** One block at the end of the stylesheet swaps every
  moving keyframe for a fade and removes the press scale:

  ```css
  @media (prefers-reduced-motion: reduce) {
    dialog, .sheet, .toast, .row { animation-name: fade !important; }
    .btn:active { transform: none; }
  }
  ```

- **Haptics.** `navigator.vibrate(10)` may accompany a confirmation that
  matters (a task ticked off, a game point). It never replaces the visual
  change.
