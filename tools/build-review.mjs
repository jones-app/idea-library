#!/usr/bin/env node
/**
 * A read-only copy of the review page for the library site, at
 * https://library.artifacts.locker/review/: every example, its review state and
 * its prompt, and the examples proposed in open pull requests, each with a link
 * to its pull request, where it is approved or sent back. Nothing on the page
 * writes, so it needs no sign-in; verdicts on merged examples are still written
 * with `npm run review` in a checkout.
 *
 *   node tools/build-review.mjs     # after scripts/build.mjs; writes site/review/
 *
 * Proposals are read with the GitHub CLI (GH_TOKEN in CI). Only pull requests
 * from branches of this repository are included, never forks, because their
 * examples are served from the library's own domain.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { examplePage, exampleSource, prompts, state } from './review.mjs';
import { proposals } from './proposals.mjs';
import { REPO } from './manifest.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(REPO, 'site', 'review');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'examples'), { recursive: true });

// state() reads as the computer running the server does; the page is read-only anyway.
const local = { socket: { remoteAddress: '127.0.0.1' } };
const forks = new Set(proposals().filter((p) => !p.fromRepo).map((p) => p.id));
const s = await state(local);
s.examples = s.examples.filter((e) => !forks.has(e.id) && !e.page).map((e) => (e.proposal ? { ...e, changes: [{ version: 1, at: e.updated, note: `Proposed in #${e.proposal.number}. Approve it or leave a comment on the pull request.` }] } : e));
s.regions = s.regions.filter((r) => r.id !== 'pages' && (r.id !== 'proposed' || s.examples.some((e) => e.regionId === 'proposed')));
s.needsCode = true;
s.reviewsOpen = false;
writeFileSync(join(OUT, 'state.json'), JSON.stringify(s));

const ids = new Set(s.examples.map((e) => e.id));
writeFileSync(join(OUT, 'prompts.json'), JSON.stringify(Object.fromEntries(Object.entries(prompts()).filter(([id]) => ids.has(id)))));
for (const id of ids) {
  writeFileSync(join(OUT, 'examples', `${id}.html`), await examplePage(id));
  writeFileSync(join(OUT, 'examples', `${id}.txt`), await exampleSource(id)); // for Copy HTML
}

const html = readFileSync(join(here, 'review.html'), 'utf8')
  .replace('<title>Example review</title>', '<title>Jones examples · review</title>\n<meta name="robots" content="noindex">')
  .replace(/<script>/, '<script>window.REVIEW_STATIC = true;</script>\n<script>');
writeFileSync(join(OUT, 'index.html'), html);
const proposed = s.examples.filter((e) => e.proposal).length;
console.log(`Built the read-only review page with ${ids.size - proposed} examples and ${proposed} proposed into site/review/.`);
