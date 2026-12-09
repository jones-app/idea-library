# Contributing

The easiest way is through the issue forms. They need no git and no setup:
[suggest an idea](../../issues/new?template=idea.yml) or
[improve a prompt](../../issues/new?template=improve.yml). A bot turns each one
into a pull request, and a maintainer reviews and merges it. A new idea's pull request
also lists the library's closest ideas: if one already does most of what you
have in mind, improving its prompt is often the better change.

By contributing an idea, a prompt change or an example page, you agree to
release it under [CC0 1.0](LICENSE): into the public domain, so anyone can
use it, including in the Jones app, without asking or crediting you. Only
submit what you wrote yourself or what is already free to use. Code changes
to `scripts/`, `tools/`, `skills/` and `.github/` are under the [MIT License](LICENSE-CODE).

## What makes a good idea

- **One request, one useful page.** A capable model should be able to build it
  in one go as a single HTML file that works on a phone and offline.
- **Blanks make it personal.** Put what people will want to change in double
  braces, like `{{cuisine}}`, and give each a sensible default so the prompt
  reads well before anything is changed.
- **Say what goes wrong.** If you tried the prompt and the AI often gets
  something wrong, say what in the caveat. You don't need to rate the idea:
  a maintainer sets its `confidence` (how often one request gives a good
  result, from 1 to 5) when reviewing it.
- **No external services.** Pages run offline, so avoid prompts that need API
  keys, logins or live data.

## The format

`ideas/<id>/idea.json`:

```json
{
  "id": "recipe-box",
  "region": "home",
  "title": "Recipe box",
  "summary": "Your recipes with scaling, a cooking mode, and a shopping list.",
  "confidence": 4,
  "caveat": "Optional: what tends to go wrong.",
  "prompt": "Make a recipe box pre-filled with {{count}} {{cuisine}} recipes…",
  "blanks": [
    { "key": "count", "label": "Starter recipes", "fallback": "five" },
    { "key": "cuisine", "label": "Cuisine", "fallback": "weeknight vegetarian", "options": ["Italian", "baking"] }
  ],
  "tags": ["cooking", "food"],
  "source": { "label": "Optional credit", "url": "https://…" }
}
```

- `id` is lowercase words joined by hyphens, and matches the folder name.
- `region` is one of the ids in `regions.json`.
- `title` stays under 40 characters, and `summary` under 120.
- `"featured": true` (optional, set by a maintainer) lists the idea first in
  its region in Jones, ahead of the confidence order. Keep it for a few
  standout examples.
- Every `{{key}}` in the prompt has a blank, and every blank is used.

`ideas/<id>/example.html` is optional: a page an AI made from the prompt, as one
self-contained HTML file under 1 MB. Maintainers review examples before
merging, because they run as ordinary web pages on library.artifacts.locker.
The [jones-artifacts skill](skills/jones-artifacts/SKILL.md) says what makes a
page work well in Jones. After adding or changing an example, run
`npm install` once and then `npm run manifest`, which updates `examples.json`.
Try it with `npm run review` and check it with `npm run test:examples`.

That skill and the prompt in `tools/vendor/jones.mjs` are copied from the
Jones app, where the prompt ships, so change them there
(`src/lib/artifactAuthoring.ts`, then `npm run library:vendor -- <this
checkout>`). An edit made only here is undone by the next copy.

Leave the `review` entries in `examples.json` alone: they are the
maintainers' verdicts, and a check fails pull requests from anyone else that
change them.

## With git

```sh
node scripts/validate.mjs   # lists anything that needs fixing
node scripts/build.mjs      # builds ideas.json and the examples into site/
npm run manifest            # after changing an example (needs npm install)
```

Open a pull request against `main`. The same checks run on it automatically.
