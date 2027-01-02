# Jones Idea Library

Prompts for small, interactive pages you can ask an AI to build, like a recipe
box, a habit tracker or a tiny game, and then keep and use offline in
[Jones](https://jones.expo.app/).

**Browse them in the [idea atlas](https://jones.expo.app/ideas) on the Jones
website.** Every idea opens straight in Claude with its prompt filled in, most
have an example page made from that prompt, and the **Verified** filter shows
the ones whose example was tested by hand. (library.artifacts.locker forwards
there.)

## Contribute

You don't need to clone anything.

- **[Suggest an idea](../../issues/new?template=idea.yml).** Fill in the form.
  A bot checks it and opens a pull request for you.
- **[Improve a prompt](../../issues/new?template=improve.yml).** Paste a better
  version of an existing prompt and say what it fixes. A bot opens a pull
  request that shows the before and after.

If the bot finds a problem, it comments on your issue. Edit the issue and it
checks again. See [CONTRIBUTING.md](CONTRIBUTING.md) for the format and for
contributing with git.

## How it fits together

This repository is where the ideas live. The Jones website and app take them
from here.

```
ideas/<id>/idea.json     one idea: title, summary, prompt with {{blanks}}, blanks
ideas/<id>/example.html  an example page made from the prompt (optional)
examples.json            each example's version, capabilities and review
changes.json             what changed in each example version, for reviewing
regions.json             the categories, the same ones the app uses
scripts/                 validation, the published build, the issue-form bot
tools/                   the review page and example tools (see below)
skills/                  Claude skills for building and fixing examples
```

`idea.json` uses the same format as the Idea Atlas in the Jones app. Once a
day the Jones repository checks this one, and when anything changed it opens
a pull request that brings the ideas and examples into the
[atlas](https://jones.expo.app/ideas). Merging it updates the website, and
the app gets the changes with its next release (it doesn't download them
live). The full set is also published as
[`ideas.json`](https://library.artifacts.locker/ideas.json).

The [style guide](https://library.artifacts.locker/styleguide) for the examples is
published there too, from [`design/style-guide.html`](design/style-guide.html).

## Tools

The scripts run on Node 20 or later with no dependencies:

```sh
node scripts/validate.mjs   # checks every idea (runs on every pull request)
node scripts/build.mjs      # builds what library.artifacts.locker serves into site/
```

The example tools need `npm install` once:

```sh
npm run review          # a local page to try every example in a phone, tablet
                        # or desktop frame, light or dark, next to its prompt
npm run review:phone    # the same, also on your phone over Wi-Fi
npm run check:examples  # valid HTML and the Jones artifact contract, no browser
                        # (-- <id> for one, --warnings for the softer findings)
npm run test:examples   # loads every example in Chromium and WebKit and checks
                        # errors, light and dark, saved data and phone width
npm run fuzz:examples   # taps, types and drags through every example at random,
                        # then reopens it with what it saved (-- <id> for one)
npm run manifest        # updates examples.json after an example changes
npm run feedback        # open review notes as a worklist (or parse feedback emails)
npm run changed -- <id> "what changed"   # a note the review page shows
npm run find -- camera  # examples that use a capability
npm run similar -- <id> # the closest ideas in the library, to extend a near-twin
                        # instead of adding it again (--all for every close pair)
```

`test:examples` and `fuzz:examples` need Playwright's browsers: `npx playwright install chromium webkit`.

With the [GitHub CLI](https://cli.github.com) signed in (`gh auth login`), the
review page also lists the examples in open pull requests, under **Proposed**:
try them the same way, and your verdict is posted on the pull request.

A read-only copy of the review page is published at
[library.artifacts.locker/review](https://library.artifacts.locker/review/),
with the proposals of open pull requests from this repository's branches, each
linking to its pull request. Try them there on any device, then approve or
comment on GitHub. It is rebuilt on every merge and whenever such a pull
request opens, changes or closes.

**Copy HTML** on the review page copies an example's original file, ready to
add to Jones. (The page it shows has extra scripts for reviewing, so don't copy
its source.)

On the review page you can mark an example good, acceptable or needs work,
with a note. Those verdicts are written to `examples.json`. The maintainer's
"good" on an example's current version is what the website shows as
**Verified**, so pull requests that change reviews are only accepted from
maintainers. Use the page in your own checkout to try examples and take notes
anyway.

Pull requests that add or change examples get a comment with a link to try
each one, from a preview of the pull request's build on its own address
(`.github/workflows/preview.yml`). Production isn't touched until merge.

## Skills

`skills/` holds four [Claude skills](https://docs.claude.com/en/docs/claude-code/skills),
also available to Claude Code in this repository through `.claude/skills`:

- **jones-artifacts**: how to build a page that works in Jones (offline,
  saved data, light and dark). Use it to make or improve an example.
- **build-example**: how to build, test and propose the example page for
  ideas that don't have one yet. A weekly task runs it.
- **example-feedback**: how to work through review notes and feedback emails
  for the examples, fixing the example and, when needed, the prompt.
- **convert-artifact**: how to make an existing artifact (from Claude, another
  tool, or an older example here) Jones-ready without changing what it does,
  checked with `npm run check:examples -- page.html`.

To use the Jones skills in your own projects (Claude Code, Codex, Cursor and
[other agents](https://skills.sh)), install them with the
[skills CLI](https://github.com/vercel-labs/skills):

```sh
npx skills add jones-app/idea-library                 # pick from the list
npx skills add jones-app/idea-library --skill '*' -g  # all, for every project
```

That installs **jones-artifacts** and **convert-artifact**. The other two only
make sense inside this repository and are marked internal
(`INSTALL_INTERNAL_SKILLS=1` lists them anyway). You can also copy a skill's
folder into your own skills.

## License

The ideas, prompts and example pages (everything under `ideas/`, and
`regions.json`) are dedicated to the public domain under
[CC0 1.0](LICENSE). Anyone can use, change and share them, in apps or
anywhere else, with no attribution required. The tools, build and workflow code
(`scripts/`, `tools/`, `skills/` and `.github/`) is under the [MIT License](LICENSE-CODE).
