# Jones Idea Library

Prompts for small, interactive pages you can ask an AI to build, like a recipe
box, a habit tracker or a tiny game, and then keep and use offline in
[Jones](https://jones.expo.app/).

**Browse them in the [idea atlas](https://jones.expo.app/ideas) on the Jones
website.** Every idea opens straight in Claude with its prompt filled in, most
have an example page made from that prompt, and the **Approved** filter shows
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

```
ideas/<id>/idea.json     one idea: title, summary, prompt with {{blanks}}, blanks
ideas/<id>/example.html  an example page made from the prompt (optional)
regions.json             the categories, the same ones the app uses
scripts/validate.mjs     checks every idea (runs on every pull request)
scripts/build.mjs        builds ideas.json, the examples and the redirect into site/
scripts/from-issue.mjs   turns an issue form into an idea (run by a workflow)
```

`idea.json` uses the same format as the Idea Atlas in the Jones app, and the
full set is published as
[`ideas.json`](https://library.artifacts.locker/ideas.json). Merged ideas and
prompt changes are brought into the atlas on the website, and into the app
with its regular releases. The app doesn't download them live.

Everything runs on Node 20 or later with no dependencies:

```sh
node scripts/validate.mjs
node scripts/build.mjs   # then open site/index.html
```

## License

The ideas, prompts and example pages (everything under `ideas/`, and
`regions.json`) are dedicated to the public domain under
[CC0 1.0](LICENSE). Anyone can use, change and share them, in apps or
anywhere else, with no attribution required. The build and workflow code
(`scripts/` and `.github/`) is under the [MIT License](LICENSE-CODE).
