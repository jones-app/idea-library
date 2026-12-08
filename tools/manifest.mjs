#!/usr/bin/env node
/**
 * Keeps `examples.json` in step with `ideas/<id>/example.html`.
 *
 *   npm run manifest            # update versions and capabilities
 *   npm run manifest -- --check # fail if the manifest is stale
 *
 * For each example it records:
 * - `version`: bumped when the file's content changes. Compared with the
 *   manifest at git HEAD, so editing and re-running before a commit bumps
 *   once, not once per run. New files start at the number of commits that
 *   have touched them, so existing history counts.
 * - `hash`: the first 16 hex digits of the content's SHA-256.
 * - `updated`: the date the version last changed.
 * - `description`: the page's <meta name="description">, shown with the
 *   example in the app (the import reads the same tag for the card).
 * - `capabilities`: APIs and libraries it relies on (see capabilities.mjs).
 * - `review`: the maintainer's verdict from the review page, kept as it is; it
 *   names the version it was given for, so a later change shows it as stale.
 *   A "good" review of the current version is what the website shows as
 *   Verified.
 *
 * The Jones app copies examples.json with the examples, and computes versions
 * the same way, so both agree.
 */

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { decode } from 'html-entities';

import { detectCapabilities } from './capabilities.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const REPO = join(here, '..');
export const IDEAS_DIR = join(REPO, 'ideas');
/** Where previews would live; the library has none, the app makes its own. */
export const EXAMPLES_DIR = join(REPO, 'previews');
export const MANIFEST_PATH = join(REPO, 'examples.json');
/** Unused in the library: it has no app pages. Kept so the tools match the app's. */
export const PAGES_MANIFEST_PATH = join(REPO, 'pages.json');
export const REVIEW_STATUSES = ['good', 'acceptable', 'needs-work'];

/** Pages that are not an idea's example. The app has some; the library has none. */
export const PAGES = {};

/** The HTML file behind an example or app page id. */
export function reviewFile(id) {
  return PAGES[id]?.file ?? join(IDEAS_DIR, id, 'example.html');
}

export function readManifest(path = MANIFEST_PATH) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

/** The manifest as committed, so versions bump once per commit. */
function committedManifest(path = MANIFEST_PATH) {
  const text = git(['show', `HEAD:${relative(REPO, path)}`]);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

function commitsTouching(file) {
  const out = git(['log', '--follow', '--format=%H', '--', relative(REPO, file)]);
  return out ? out.split('\n').filter(Boolean).length : 0;
}

/** The page's <meta name="description">, as the Jones app's extractMeta (src/lib/html.ts) reads it. */
export function descriptionOf(html) {
  const head = html.match(/<head[\s>][\s\S]*?<\/head>/i)?.[0] ?? html;
  for (const [tag] of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const attrs = new Map();
    for (const [, name, double, single, bare] of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs.set(name.toLowerCase(), double ?? single ?? bare);
    }
    if ((attrs.get('name') ?? '').toLowerCase() !== 'description') continue;
    const value = decode(attrs.get('content') ?? '', { level: 'html5', scope: 'body' }).replace(/\s+/g, ' ').trim();
    if (value) return value;
  }
  return '';
}

/**
 * The icon line (`<meta name="jones:icon">`) is left out of the fingerprint: it only matters when an example is
 * first added, so changing it shouldn't count as a new version, offer everyone an update or close reviews.
 * Keep in step with exampleHash in the Jones app (src/lib/exampleVersions.ts).
 */
export const ICON_LINE = /<meta name="jones:icon" content="[^"]*">\n?/;
// The category line is left out the same way, so adding one is not a new version.
export const CATEGORY_LINE = /<meta name="jones:category" content="[^"]*">\n?/;
export function hashOf(html) {
  return createHash('sha256').update(html.replace(/\r\n/g, '\n').replace(ICON_LINE, '').replace(CATEGORY_LINE, '')).digest('hex').slice(0, 16);
}

const today = () => new Date().toISOString().slice(0, 10);

/** The manifest the files on disk call for, given the current and committed ones. */
export function buildManifest(current = readManifest(), committed = committedManifest()) {
  const files = readdirSync(IDEAS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(IDEAS_DIR, e.name, 'example.html')))
    .map((e) => [e.name, join(IDEAS_DIR, e.name, 'example.html')])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return buildEntries(files, current, committed);
}

/** The same for the app's own pages, in pages.json. */
export function buildPagesManifest(current = readManifest(PAGES_MANIFEST_PATH), committed = committedManifest(PAGES_MANIFEST_PATH)) {
  return buildEntries(Object.entries(PAGES).map(([id, page]) => [id, page.file]), current, committed);
}

function buildEntries(files, current, committed) {
  const next = {};
  for (const [id, file] of files) {
    const html = readFileSync(file, 'utf8');
    const hash = hashOf(html);
    const was = current[id];
    const base = committed[id];
    let version, updated;
    if (base && base.hash === hash) ({ version, updated } = base);
    else if (was && was.hash === hash) ({ version, updated } = was);
    else if (base) [version, updated] = [base.version + 1, today()];
    else {
      // Not in the manifest yet: every commit so far counts, plus uncommitted edits.
      const edited = git(['diff', '--quiet', 'HEAD', '--', relative(REPO, file)]) === null;
      const last = git(['log', '-1', '--format=%cs', '--', relative(REPO, file)])?.trim();
      [version, updated] = [Math.max(1, commitsTouching(file) + (edited ? 1 : 0)), edited || !last ? today() : last];
    }
    const entry = { version, hash, updated, description: descriptionOf(html), capabilities: detectCapabilities(html) };
    if (was?.review) entry.review = was.review;
    next[id] = entry;
  }
  return next;
}

export function writeManifest(manifest, path = MANIFEST_PATH) {
  writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
}

/** Record a review for the example's current version. `status: null` clears it. */
/**
 * Record a verdict for the example's current version. `updatePrompt` marks the note as meant for the idea's
 * prompt too, so the next feedback run changes both (see skills/example-feedback).
 */
export function setReview(id, status, note, updatePrompt = false) {
  const path = PAGES[id] ? PAGES_MANIFEST_PATH : MANIFEST_PATH;
  const manifest = readManifest(path);
  if (!manifest[id]) throw new Error(`Unknown example: ${id}`);
  if (status === null) delete manifest[id].review;
  else {
    if (!REVIEW_STATUSES.includes(status)) throw new Error(`Unknown review status: ${status}`);
    const review = { status, version: manifest[id].version, at: today() };
    const clean = typeof note === 'string' ? note.trim().slice(0, 2000) : '';
    if (clean) review.note = clean;
    if (updatePrompt === true && clean && !PAGES[id]) review.updatePrompt = true;
    manifest[id].review = review;
  }
  writeManifest(manifest, path);
  return manifest[id];
}

/**
 * What changed in each version of an example or app page, for the review page:
 * `{ "<id>": [{ version, at, note }, …] }`, newest first. Kept apart from
 * examples.json, which the app bundles; these notes are only for reviewing.
 * Written with `npm run changed` (see changed.mjs).
 */
export const CHANGES_PATH = join(REPO, 'changes.json');
const MAX_CHANGES = 10;

export function readChanges() {
  return readManifest(CHANGES_PATH);
}

/**
 * Note what changed in the example's current version: the version the files on disk call for, so it can be noted
 * before or after `npm run manifest`. Several fixes before a commit share a version, so noting the same
 * version again adds a line to its note (`replace` swaps the note instead).
 */
export function noteChange(id, note, replace = false) {
  const entry = (PAGES[id] ? buildPagesManifest() : buildManifest())[id];
  if (!entry) throw new Error(`Unknown example: ${id}`);
  const clean = typeof note === 'string' ? note.replace(/\s+/g, ' ').trim().slice(0, 500) : '';
  if (!clean) throw new Error('The change note is empty.');
  const changes = readChanges();
  const same = (changes[id] ?? []).find((c) => c.version === entry.version);
  const lines = !replace && same ? same.note.split('\n').filter((l) => l !== clean) : [];
  const change = { version: entry.version, at: today(), note: [...lines, clean].join('\n') };
  changes[id] = [change, ...(changes[id] ?? []).filter((c) => c.version !== entry.version)].slice(0, MAX_CHANGES);
  const sorted = Object.fromEntries(Object.keys(changes).sort().map((k) => [k, changes[k]]));
  writeFileSync(CHANGES_PATH, JSON.stringify(sorted, null, 2) + '\n');
  return change;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const current = readManifest();
  const next = buildManifest(current);
  const stale = Object.keys({ ...current, ...next }).filter(
    (id) => JSON.stringify(current[id]) !== JSON.stringify(next[id])
  );
  if (process.argv.includes('--check')) {
    if (stale.length) {
      console.error(`examples.json is out of date for: ${stale.join(', ')}\nRun: npm run manifest`);
      process.exit(1);
    }
    console.log(`examples.json is up to date (${Object.keys(next).length} examples).`);
  } else {
    writeManifest(next);
    for (const id of stale) {
      const [a, b] = [current[id], next[id]];
      console.log(!b ? `  removed ${id}` : !a ? `  added ${id} v${b.version}` : a.version !== b.version ? `  ${id} v${a.version} → v${b.version}` : `  ${id} capabilities updated`);
    }
    console.log(`examples.json: ${Object.keys(next).length} examples${stale.length ? `, ${stale.length} changed` : ', no changes'}.`);
  }
}
