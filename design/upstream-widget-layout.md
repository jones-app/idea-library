# Proposed additions to the widget layout: `align` and `layout`

The Home Screen widget is drawn natively by the Jones app (WidgetKit and
Glance) from the JSON a page publishes, and the schema, its validator and its
documentation live there (`src/lib/relicWidget.ts`, `widgets.md`, the widget
section of `src/lib/artifactAuthoring.ts`). So these two fields have to be
added in the app and vendored back (`npm run library:vendor -- <this
checkout>`). Until then:

- the review page (`tools/review.html`) and the style guide
  (`design/style-guide.html`) already draw them, so the examples can be
  judged with them;
- the examples already publish them; the app's validator drops fields it does
  not know, so today's app draws those widgets as before (everything from the
  top, buttons side by side);
- `tools/vendor/jones.mjs` and `skills/jones-artifacts/` are untouched: they
  are copies, and an edit made only here is undone by the next copy.

Both came out of the first review round of the widgets (December 2026): on
Small, two pill buttons side by side were too tight most of the time, and on
Medium the content often sat at the top with the lower half empty.

## 1. `align: "bottom"` on any block

```ts
{ type: 'text', text: 'Tomorrow: Homemade pizza', style: 'caption', align: 'bottom' }
```

- Optional, on every block type. The only value is `"bottom"`; anything else
  is dropped.
- **Meaning:** the free height of the widget goes above this block, so it and
  every block after it sit at the bottom edge, and the blocks before it stay
  at the top. One lead at the top and one row at the bottom is the common
  use: a key number above, its caption, bar, metrics or buttons below.
- Only the first block that asks for it at a given size takes the space;
  `align` on later blocks is ignored (they follow the first one anyway).
  `sizes` is applied first, so a block that is pinned on Medium and not on
  Large is two blocks with different `sizes`.
- When the content is taller than the widget there is no free height and the
  field does nothing: it never reorders, shrinks or hides a block.
- **Native:** in SwiftUI a `Spacer(minLength: 0)` before the first aligned
  block in the `VStack`; in Glance a `Spacer(GlanceModifier.defaultWeight())`
  at that place in the `Column`.
- **Today's implicit rule stays:** a pill `actions` block that comes last
  already sits at the bottom (the review page has always drawn it so). With an
  aligned block earlier in the layout, that one decides.

## 2. `layout: "column"` on an `actions` block

```ts
{ type: 'actions', layout: 'column', sizes: ['small'], items: [
  { id: 'start-focus', label: 'Start', op: 'set', stateKey: 'endsAt', value: '$now+1500', style: 'primary' },
  { id: 'stop', label: 'Stop', op: 'set', stateKey: 'endsAt', value: '' } ] }
```

- Optional, on `actions` with `shape: "pill"` (the default shape). Values
  `"row"` (default) and `"column"`; ignored for `shape: "square"`.
- **Meaning:** the pills stack, one per line, each the full width of the
  widget, in the order given. Up to 3, as today; on Small two is the most
  that fits beside anything else.
- It applies at every size the block shows at, so the usual pattern is one
  block for Small with `layout: "column"` and one for Medium and Large
  without.
- **Native:** a `VStack(spacing: 6)` / `Column` of the same pill buttons, each
  `frame(maxWidth: .infinity)` / `fillMaxWidth()`; 32pt high as in a row.

## Validator

`parseBlocks` keeps `align` when it is `"bottom"` and `layout` when it is
`"row"` or `"column"` on an `actions` block; both count towards the 8 KB like
any other field. Timeline entries carry blocks of their own, so the same
fields are kept there.

## Documentation

For `widgets.md`, after "All 9 block types share the optional `sizes` field":

> Every block also takes `align?: "bottom"`: the widget's free height goes
> above the first block that has it at a size, so that block and the ones
> after it sit at the bottom edge. Use it for the row under a key number (a
> caption, a bar, metrics, buttons) so Medium and Large don't leave their
> lower half empty.

In 5.7 `actions`, add to the type and the notes:

> `layout?: 'row' | 'column'` (pills only, default `'row'`): `'column'`
> stacks the pills, each the full width. On Small, two buttons side by side
> only fit very short labels ("+1", "−1"); give Small its own `actions` block
> with `layout: "column"`.

For the compact widget line in the skill, add after the block list:
`align: "bottom"` on a block pins it and what follows to the bottom edge;
`layout: "column"` on pill actions stacks them (use it on Small).

In "Recommended pattern" (section 4): Small, "1–2 pill actions, stacked
(`layout: "column"`) unless the labels are a character or two"; Medium, "pin
the last row with `align: "bottom"` when the blocks don't fill the height".
