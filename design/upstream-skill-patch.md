# Proposed additions to the jones-artifacts skill

`skills/jones-artifacts/SKILL.md` is copied from the Jones app
(`src/lib/artifactAuthoring.ts`), so these changes have to be made there and
vendored back (`npm run library:vendor -- <this checkout>`). An edit made
only in this repository is undone by the next copy.

The skill ships in the prompt people use for their own artifacts, so this is
deliberately small: shared names and a few defaults, not the library's house
style. The full guidelines stay in `design/` and apply to the examples.

Four additions, all in **Appearance and interaction**. About 190 words in
total.

## 1. Token names

After the sentence "Use CSS variables for page, surface, text, border, and
accent colors, and style form controls and backgrounds in both modes.", add:

> Name them `--bg`, `--surface`, `--fg`, `--muted`, `--border`, `--accent`
> and `--on-accent`, with `--good`, `--warn` and `--danger` for status, so
> one theme rule reaches every artifact. Text on an accent fill uses
> `--on-accent`, never a fixed white.

Why: the skill's own example already uses these names, but only says "CSS
variables". 149 of 220 library examples chose `--ink`, and three different
names for the surface.

## 2. One accent, consistent sizes

After the paragraph that ends "The artifact need not copy Jones's decorative
styling.", add:

> Use one accent color, for the main action and the selected state; keep
> green, amber and red for status. Give controls that share a row the same
> height (44px, 48px for the one main button), and keep to a few corner
> radii: about 10px for controls, 16px for cards and sheets, fully round for
> chips.

Why: the library has 72 distinct radii and 23 default button heights. Two
sentences prevent most of that without prescribing a look.

## 3. Durations and curves

Replace "Keep these short (about 150 to 250 ms, easing out on entry),
animate only transform and opacity, and under reduced motion replace movement
with a brief fade." with:

> Keep these short: about 120ms for feedback on a control, 200ms for things
> that appear or disappear, 280ms for sheets. Ease out on entry; leave a
> little faster, easing in. Animate only transform and opacity, and under
> reduced motion replace movement with a brief fade. An element rebuilt with
> innerHTML starts in its new state and never animates, so change the
> attribute or variable on the existing element instead.

Why: gives the three durations names to agree on, and the last sentence is
the reason most toggles in the examples cannot animate today.

## 4. Deleting

In the paragraph about `alert()`, `confirm()` and `prompt()`, after "or act
at once and offer Undo.", add:

> Deleting one record acts at once with Undo; clearing everything asks
> first, in a dialog that names what will be removed.

Why: makes the choice between the two options the skill already offers, so
every artifact behaves the same way.

## Not proposed

Left in `design/` on purpose, because they are house style for the library's
examples and would over-constrain other people's artifacts: the three kinds
of page, the type scale, the component catalogue, the data menu, and the
per-change transition table.

The collapsible-section rule (a closed section must not sit in a flex or
grid gap) is already in the skill's list of details that go wrong.

## Prompt for an agent working in the Jones app repository

Paste this as it is. It carries the four additions, so the agent does not
need this repository.

```text
Update the artifact authoring prompt in src/lib/artifactAuthoring.ts (the text
that is also vendored into the idea library as skills/jones-artifacts/SKILL.md).
Make four small additions to its "Appearance and interaction" section. Keep
every other sentence as it is, match the surrounding wording and formatting,
and do not add headings.

1. Token names. Directly after the sentence "Use CSS variables for page,
   surface, text, border, and accent colors, and style form controls and
   backgrounds in both modes.", add:

   Name them --bg, --surface, --fg, --muted, --border, --accent and
   --on-accent, with --good, --warn and --danger for status, so one theme rule
   reaches every artifact. Text on an accent fill uses --on-accent, never a
   fixed white.

2. One accent, consistent sizes. Directly after the paragraph that ends "The
   artifact need not copy Jones's decorative styling.", add as its own
   paragraph:

   Use one accent color, for the main action and the selected state; keep
   green, amber and red for status. Give controls that share a row the same
   height (44px, 48px for the one main button), and keep to a few corner
   radii: about 10px for controls, 16px for cards and sheets, fully round for
   chips.

3. Durations and curves. Replace the sentence "Keep these short (about 150 to
   250 ms, easing out on entry), animate only transform and opacity, and under
   reduced motion replace movement with a brief fade." with:

   Keep these short: about 120ms for feedback on a control, 200ms for things
   that appear or disappear, 280ms for sheets. Ease out on entry; leave a
   little faster, easing in. Animate only transform and opacity, and under
   reduced motion replace movement with a brief fade. An element rebuilt with
   innerHTML starts in its new state and never animates, so change the
   attribute or variable on the existing element instead.

4. Deleting. In the paragraph about alert(), confirm() and prompt(), directly
   after "or act at once and offer Undo.", add:

   Deleting one record acts at once with Undo; clearing everything asks first,
   in a dialog that names what will be removed.

Then:
- Check that the existing CSS examples in the prompt already use these token
  names (--bg, --fg, --surface, --muted, --accent, --on-accent, --border) and
  leave them unchanged.
- Update any test or snapshot that pins the prompt text.
- Run the project's tests and the vendor script (npm run library:vendor --
  <path to an idea-library checkout>) and confirm the only change it makes
  there is these four additions in skills/jones-artifacts/SKILL.md and
  tools/vendor/jones.mjs.
- Report the exact sentences you added and anything in the prompt that
  contradicts them.
```
