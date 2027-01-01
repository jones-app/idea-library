#!/usr/bin/env node
/**
 * A small local page for trying and reviewing example artifacts, on this
 * computer or on a phone.
 *
 *   npm run review                 # http://127.0.0.1:6767
 *   npm run review -- --port 5000
 *   npm run review -- --phone      # also on this computer's Wi-Fi address
 *   npm run review:phone           # the same as --phone
 *   npm run review -- --phone --new-code   # replace the phone review code
 *
 * It opens on an overview of every example – preview, description, version,
 * review state and the capabilities that change how you try it (tilt, 3D,
 * sound…) – with the recently changed ones first, then the new ones, then each
 * region of the atlas. Search and filter by review state, region, capability
 * or tag. Opening an example shows it in a phone, tablet or desktop frame, in
 * light or dark, next to its idea, version, prompt and capabilities; on a
 * phone it fills the screen and the review opens as a sheet. Mark it good,
 * acceptable or needs work (with a note); the verdict is written to
 * `examples.json` for the example's current version, so it is an
 * ordinary diff to commit – and it shows as stale once the example changes.
 * What changed since the review comes from `npm run changed` notes
 * (changes.json), or else the last commit's subject; it shows
 * beside the verdict, on the example's card, and in the search.
 * The quick-pick options of each blank can be edited too; they are written
 * back into the idea's `idea.json` (see ideaSource.mjs).
 *
 * Examples in open pull requests are listed first, under "Proposed", read
 * from GitHub with the gh CLI (see proposals.mjs): try them the same way, and a
 * verdict is posted on the pull request as a comment.
 *
 * Every example gets its own storage, as it does in the app: the page is served
 * with Jones's localStorage shim (from vendor/jones.mjs), whose snapshots the review
 * page files under `review:storage:<id>` in this origin's real localStorage.
 * "Storage" (the database button on a phone) resets that, so the example starts
 * from scratch, or saves and restores named snapshots of it, kept in the same
 * browser under `review:snapshots:<id>`.
 *
 * "Copy HTML" (on a phone, in the bar at the bottom) copies the example's own
 * file, ready to add to Jones. Don't copy the source of the page shown at
 * /examples/<id>.html: it starts with that shim and stand-ins for the app.
 * The file itself is at /examples/<id>.txt.
 *
 * "Pick element" in the review lets you touch or click a part of the example
 * and writes a reference to it into the note ([el: <selector> “<text>”]), so
 * the feedback run knows what "this" is (see the example-feedback skill).
 *
 * Without --phone it listens on loopback only. With --phone it listens on every
 * network interface, so anyone on the same network can browse it while it runs
 * (the examples, previews and ideas, which the website publishes anyway).
 * Writing needs nothing from this computer, but from anywhere else it needs the
 * review code printed at start-up (typed once on the phone, or opened as the
 * printed link); after 20 wrong codes, other devices' writes are refused until
 * restart. The code is kept in node_modules/.cache so it survives restarts.
 * Whether a request is local is decided by the connection, not its headers.
 * Every write must also be a same-origin JSON request with a known Host.
 * On iPhones the page keeps sound playing with the ring/silent switch on silent
 * (a silent audio loop after the first tap; see review.html).
 * Pages are plain http, so phone browsers withhold what needs a secure origin:
 * on iPhones, tilt (DeviceOrientation) and the camera; examples fall back to
 * their touch controls.
 *
 * Reviews written here are the maintainer's: a "good" verdict on an example's
 * current version is what the website's idea atlas shows as Verified. Anyone
 * can run the page to try examples and leave notes in their own checkout, but
 * pull requests that change someone else's verdicts aren't merged.
 *
 * Needs `npm install` once (for the phone QR code); otherwise node's http
 * server and one static page (`review.html`).
 */

import { timingSafeEqual } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isLocal, lanAddresses, phoneCode, terminalQR } from './phone.mjs';
import { fullPrompt, promptSegments, relicStorageScript } from './vendor/jones.mjs';
import { CAPABILITIES, describeCapability } from './capabilities.mjs';
import { MAX_OPTION_LENGTH, MAX_OPTIONS, setBlankOptions } from './ideaSource.mjs';
import { proposal, proposalLater, proposalsNow, reviewProposal } from './proposals.mjs';
import { buildManifest, buildPagesManifest, EXAMPLES_DIR, PAGES, PAGES_MANIFEST_PATH, readChanges, readManifest, REPO, reviewFile, REVIEW_STATUSES, setReview, writeManifest } from './manifest.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const portArg = process.argv.indexOf('--port');
const PORT = portArg > -1 ? Number(process.argv[portArg + 1]) : 6767;
const PHONE = process.argv.includes('--phone');
const HOST = PHONE ? '0.0.0.0' : '127.0.0.1';
const MAX_BODY = 16 * 1024, MAX_FAILURES = 20;
const PREVIEWS_PATH = join(REPO, 'previews.json');
const CODE_PATH = join(REPO, 'node_modules', '.cache', 'review-phone-code');

const CODE = PHONE ? phoneCode(CODE_PATH, { renew: process.argv.includes('--new-code') }) : null;
const BOOT_ID = String(Date.now());
const eventClients = new Set();
let failures = 0;

/** The idea catalogue: every ideas/<id>/idea.json, and the regions. */
async function loadIdeas() {
  const dir = join(REPO, 'ideas');
  const ideas = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'idea.json')))
    .map((e) => JSON.parse(readFileSync(join(dir, e.name, 'idea.json'), 'utf8')));
  const regions = JSON.parse(readFileSync(join(REPO, 'regions.json'), 'utf8'));
  return { ideas, regions, promptSegments, fullPrompt };
}

/**
 * What runs before an example's own scripts: a stand-in for the app's bridge
 * that keeps the shim's snapshots in the real localStorage and the Home Screen
 * widget the page publishes, then the shim itself seeded from the snapshots.
 * Built once from the app's shim.
 */
let storageShim = null;
async function storageScript(id) {
  if (!storageShim) {
    const shim = relicStorageScript({});
    const empty = 'var seed = JSON.parse("{}");';
    if (!shim.includes(empty)) throw new Error('The storage shim no longer seeds the way review.mjs expects.');
    storageShim = shim.replace(empty, 'var seed = window.__REVIEW_STORAGE_SEED__;');
  }
  const key = JSON.stringify(`review:storage:${id}`);
  const bridge = `(function () {
  var real = window.localStorage, key = ${key}, seed = {};
  try { seed = JSON.parse(real.getItem(key) || '{}') || {}; } catch (e) {}
  window.__REVIEW_STORAGE_SEED__ = seed;
  // Sound through the iPhone's silent switch, where Safari has the Audio Session API (see review.html).
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  window.ReactNativeWebView = { postMessage: function (message) {
    try { var m = JSON.parse(message); if (m.type === 'relic-storage') real.setItem(key, JSON.stringify(m.entries)); } catch (e) {}
  } };
  // A stand-in for the app's Home Screen widget bridge: it keeps the layout the page publishes and the page's
  // tap handlers, so the review page can draw the widget and pass taps on it back (see review.html).
  var widget = { spec: null, handlers: [] };
  function tell() { try { if (parent !== window) parent.postMessage({ type: 'review-widget' }, location.origin); } catch (e) {} }
  window.__REVIEW_WIDGET__ = widget;
  if (!window.jones) window.jones = {};
  if (!window.jones.widget) window.jones.widget = {
    publish: function (spec) { widget.spec = spec && typeof spec === 'object' ? spec : null; tell(); },
    clear: function () { widget.spec = null; tell(); },
    onAction: function (fn) {
      if (typeof fn === 'function') widget.handlers.push(fn);
      return function () { widget.handlers = widget.handlers.filter(function (h) { return h !== fn; }); };
    }
  };
})();`;
  // In the app, which brings its own bridge, a copy saved from here must leave it alone.
  // Escaped so a stored "</script>" cannot end the tag early.
  return `<script>if (!window.ReactNativeWebView) {\n${(bridge + storageShim).replace(/<\/(script)/gi, '<\\/$1')}\n}</script>`;
}

/** The example's HTML exactly as its file has it: what "Copy HTML" copies. */
export async function exampleSource(id) {
  // A proposal opened straight after the server started may still be on its way from GitHub.
  const proposed = await proposalLater(id);
  return proposed ? proposed.html : readFileSync(reviewFile(id), 'utf8');
}

/** The example's HTML with the storage script ahead of everything else. */
export async function examplePage(id) {
  const html = await exampleSource(id);
  const script = await storageScript(id);
  const head = /<head[^>]*>/i.exec(html);
  if (head) return html.slice(0, head.index + head[0].length) + script + html.slice(head.index + head[0].length);
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html);
  return doctype ? doctype[0] + script + html.slice(doctype[0].length) : script + html;
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 });
  } catch {
    return '';
  }
}

/**
 * When each example or page last changed, in ms: its last commit, or the
 * file's own modification time while it has uncommitted edits. (The manifest
 * only keeps the day.) `subjects` has the last commit's subject, for examples
 * with no change note; none while the file has uncommitted edits (the commit
 * isn't what changed) or when that commit touched many examples at once.
 * Commits are read once per HEAD.
 */
let commitTimes = { head: null, times: {}, subjects: {} };
const MAX_SUBJECT_FILES = 5;
function changedTimes(ids) {
  const files = new Map(ids.map((id) => [relative(REPO, reviewFile(id)), id]));
  const head = git(['rev-parse', 'HEAD']).trim();
  if (head !== commitTimes.head) {
    const times = {}, subjects = {}, commits = [];
    for (const line of git(['log', '--format=@@%ct %s', '--name-only', '--', 'ideas/', ...Object.values(PAGES).map((p) => relative(REPO, p.file))]).split('\n')) {
      const commit = /^@@(\d+) (.*)$/.exec(line);
      if (commit) commits.push({ t: Number(commit[1]) * 1000, subject: commit[2], ids: [] });
      else if (files.has(line) && commits.length) commits[commits.length - 1].ids.push(files.get(line));
    }
    for (const { t, subject, ids } of commits) {
      for (const id of ids) {
        if (id in times) continue;
        times[id] = t;
        // A commit that swept through many examples says little about any one of them.
        subjects[id] = ids.length <= MAX_SUBJECT_FILES ? subject : null;
      }
    }
    commitTimes = { head, times, subjects };
  }
  const times = { ...commitTimes.times }, subjects = { ...commitTimes.subjects };
  for (const line of git(['status', '--porcelain', '--', 'ideas/']).split('\n')) {
    const id = files.get(line.slice(3));
    if (id && existsSync(reviewFile(id))) [times[id], subjects[id]] = [statSync(reviewFile(id)).mtimeMs, null];
  }
  return { times, subjects };
}

/** The full prompt of each idea, kept from the last state() so /api/prompt need not rebuild the catalogue. */
let fullPrompts = {};
export const prompts = () => fullPrompts;

/** Bring versions and capabilities up to date with the files, then describe everything. */
export async function state(req) {
  const current = readManifest();
  const next = buildManifest(current);
  if (JSON.stringify(current) !== JSON.stringify(next)) writeManifest(next);
  // The app's own pages are listed too, so their feedback rounds happen here.
  const currentPages = readManifest(PAGES_MANIFEST_PATH);
  const pages = buildPagesManifest(currentPages);
  if (JSON.stringify(currentPages) !== JSON.stringify(pages)) writeManifest(pages, PAGES_MANIFEST_PATH);
  const { ideas, regions, promptSegments, fullPrompt } = await loadIdeas();
  const region = Object.fromEntries(regions.map((r) => [r.id, r.title]));
  const byId = Object.fromEntries(ideas.map((i) => [i.id, i]));
  const caps = new Set(Object.values(next).flatMap((e) => e.capabilities));
  const { times: changed, subjects } = changedTimes([...Object.keys(next), ...Object.keys(pages)]);
  const notes = readChanges();
  const previews = existsSync(PREVIEWS_PATH) ? JSON.parse(readFileSync(PREVIEWS_PATH, 'utf8')) : {};
  const newest = Object.values(next).reduce((d, e) => (e.updated > d ? e.updated : d), '');
  fullPrompts = Object.fromEntries(ideas.filter((idea) => next[idea.id]).map((idea) => [idea.id, fullPrompt(idea)]));
  // Examples in open pull requests, listed first under "Proposed"; their verdicts go to the pull request.
  // Answered with the ones known now; GitHub is read in the background and the page asks again (see proposals.mjs).
  // When an open PR's example is already present locally, prefer the local version instead of listing it twice.
  const live = proposalsNow();
  const proposed = live.list.filter((p) => !(p.ideaId in next));
  for (const p of proposed) if (p.idea) fullPrompts[p.id] = fullPrompt(p.idea);
  return {
    proposalsLoading: live.loading,
    statuses: REVIEW_STATUSES,
    optionLimits: { count: MAX_OPTIONS, length: MAX_OPTION_LENGTH },
    // Another device writes only with the review code; this computer never needs it.
    needsCode: !isLocal(req),
    reviewsOpen: isLocal(req) || failures < MAX_FAILURES,
    now: Date.now(),
    regions: (proposed.length ? [{ id: 'proposed', title: 'Proposed (open pull requests)' }] : []).concat(regions.map((r) => ({ id: r.id, title: r.title })), Object.keys(pages).length ? [{ id: 'pages', title: 'App pages' }] : []),
    capabilities: [...Object.keys(CAPABILITIES), ...[...caps].filter((c) => c.startsWith('lib:')).sort()]
      .filter((c) => caps.has(c))
      .map((id) => ({ id, label: describeCapability(id) })),
    examples: Object.entries(next).map(([id, info]) => {
      const idea = byId[id];
      return { id, ...info, title: idea?.title ?? id, summary: idea?.summary ?? '', region: region[idea?.region] ?? '', regionId: idea?.region ?? null, confidence: idea?.confidence ?? null, caveat: idea?.caveat ?? '',
        // The request as the example was built: every blank at its default. The full prompt comes from /api/prompt.
        prompt: idea ? promptSegments(idea).map((seg) => (seg.kind === 'blank' ? { text: seg.text, blank: idea.blanks.find((b) => b.key === seg.key)?.label ?? seg.key } : { text: seg.text })) : [],
        tags: idea?.tags ?? [],
        source: idea?.source ?? null,
        blanks: (idea?.blanks ?? []).map((b) => ({ key: b.key, label: b.label, fallback: b.fallback, options: b.options ?? [], multiline: !!b.multiline })),
        isNew: info.version === 1 && info.updated === newest,
        changedAt: changed[id] ?? null, changes: notes[id] ?? [], lastCommit: subjects[id] ?? null,
        preview: previews[id] && existsSync(join(EXAMPLES_DIR, 'previews', `${id}.webp`)) ? `examples/previews/${id}.webp` : null,
        ...fileFacts(id) };
    }).concat(Object.entries(pages).map(([id, info]) => ({
      id, ...info, title: PAGES[id].title, summary: info.description ?? '', region: 'App pages', regionId: 'pages', confidence: null, caveat: '',
      page: true, editFile: PAGES[id].source, prompt: [], tags: [], blanks: [], isNew: false, changedAt: changed[id] ?? null, changes: notes[id] ?? [], lastCommit: subjects[id] ?? null, preview: null, ...fileFacts(id),
    })), proposed.map((p) => {
      const idea = p.idea;
      return { id: p.id, ...p.info, review: p.review, title: `${idea?.title ?? p.ideaId} · #${p.number}`, summary: idea?.summary ?? '', region: 'Proposed', regionId: 'proposed', confidence: idea?.confidence ?? null, caveat: idea?.caveat ?? '',
        prompt: idea ? promptSegments(idea).map((seg) => (seg.kind === 'blank' ? { text: seg.text, blank: idea.blanks.find((b) => b.key === seg.key)?.label ?? seg.key } : { text: seg.text })) : [],
        tags: idea?.tags ?? [], source: idea?.source ?? null, blanks: [], isNew: true, proposal: { number: p.number, url: p.url },
        changedAt: Date.parse(p.info.updated), changes: [{ version: 1, at: p.info.updated, note: `Proposed in #${p.number}: ${p.prTitle}. A verdict here is posted on the pull request (${p.url}).` }], lastCommit: null,
        preview: null, bytes: Buffer.byteLength(p.html), pageTitle: /<title>([^<]*)<\/title>/i.exec(p.html)?.[1]?.trim() ?? '' };
    })).sort((a, b) => a.title.localeCompare(b.title)),
  };
}

/** Size and <title> of the example's HTML, as served. */
function fileFacts(id) {
  const file = reviewFile(id);
  const html = readFileSync(file, 'utf8');
  const title = /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? '';
  return { bytes: statSync(file).size, pageTitle: title };
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}

/** A known Host for this server, the same Origin (or none), and a JSON body – or no write. */
function sameOrigin(req) {
  const names = isLocal(req) ? ['127.0.0.1', 'localhost'] : PHONE ? lanAddresses() : [];
  const hostOk = names.map((h) => `${h}:${PORT}`).includes(req.headers.host);
  const origin = req.headers.origin;
  const originOk = !origin || origin === `http://${req.headers.host}`;
  const jsonOk = (req.headers['content-type'] ?? '').startsWith('application/json');
  return hostOk && originOk && jsonOk;
}

/** Compares a code in constant time and counts misses; too many close writes from other devices. */
function codeOk(given) {
  if (!CODE || failures >= MAX_FAILURES) return false;
  const a = Buffer.from(String(given ?? '').trim().toLowerCase()), b = Buffer.from(CODE);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (!ok && ++failures === MAX_FAILURES) console.log('  Too many wrong review codes – other devices can’t write until restart.');
  return ok;
}

/** Why a write is refused, or null when it may go ahead. */
function refuseWrite(req) {
  if (!sameOrigin(req)) return 'Refused: not a same-origin JSON request.';
  if (isLocal(req)) return null;
  if (failures >= MAX_FAILURES) return 'Too many wrong codes. Restart the server to try again.';
  return codeOk(req.headers['x-review-code']) ? null : 'Review code missing or wrong.';
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('Request too large.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Request body is not JSON.'));
      }
    });
    req.on('error', reject);
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const from = isLocal(req) ? '' : '📱 ';
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      return send(res, 200, readFileSync(join(here, 'review.html'), 'utf8'), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(`event: boot\ndata: ${BOOT_ID}\n\n`);
      eventClients.add(res);
      req.on('close', () => eventClients.delete(res));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/state') return send(res, 200, await state(req));
    if (req.method === 'GET' && url.pathname === '/api/prompt') {
      const id = url.searchParams.get('id') ?? '';
      return id in fullPrompts ? send(res, 200, { prompt: fullPrompts[id] }) : send(res, 404, { error: 'No prompt for that example.' });
    }
    const page = /^\/examples\/([a-z0-9-]+)\.(html|txt)$/.exec(url.pathname);
    if (req.method === 'GET' && page) {
      let html;
      try {
        html = await (page[2] === 'txt' ? exampleSource : examplePage)(page[1]);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return send(res, 404, { error: 'No such example.' });
      }
      return send(res, 200, html, page[2] === 'txt' ? 'text/plain; charset=utf-8' : 'text/html; charset=utf-8');
    }
    const preview = /^\/examples\/previews\/([a-z0-9-]+)\.webp$/.exec(url.pathname);
    if (req.method === 'GET' && preview) {
      const file = join(EXAMPLES_DIR, 'previews', `${preview[1]}.webp`);
      return existsSync(file) ? send(res, 200, readFileSync(file), 'image/webp') : send(res, 404, { error: 'No such preview.' });
    }
    if (req.method === 'POST' && url.pathname === '/api/unlock') {
      if (!sameOrigin(req)) return send(res, 403, { error: 'Refused: not a same-origin JSON request.' });
      const body = await readJson(req);
      if (!isLocal(req) && !codeOk(body.code)) return send(res, 403, { error: failures >= MAX_FAILURES ? 'Too many wrong codes. Restart the server to try again.' : 'That code doesn’t match the one in the terminal.' });
      return send(res, 200, { ok: true });
    }
    if (req.method === 'PUT' && url.pathname === '/api/review') {
      const refused = refuseWrite(req);
      if (refused) return send(res, 403, { error: refused });
      const body = await readJson(req);
      if (typeof body.id !== 'string') throw new Error('Missing example id.');
      if (body.status !== null && !REVIEW_STATUSES.includes(body.status)) throw new Error('Unknown review status.');
      const proposed = proposal(body.id);
      if (proposed) {
        if (body.status === null) throw new Error('A verdict on a proposal is a comment on its pull request; delete it there.');
        const review = reviewProposal(proposed, body.status, body.note);
        console.log(`  ${from}#${proposed.number} ${proposed.ideaId}: ${review.status}${review.note ? ` — ${review.note}` : ''} (posted on the pull request)`);
        return send(res, 200, { ok: true, entry: { ...proposed.info, review } });
      }
      const entry = setReview(body.id, body.status, body.note, body.updatePrompt === true);
      console.log(`  ${from}${body.id} v${entry.version}: ${entry.review?.status ?? 'review cleared'}${entry.review?.updatePrompt ? ' (prompt too)' : ''}${entry.review?.note ? ` — ${entry.review.note}` : ''}`);
      return send(res, 200, { ok: true, entry });
    }
    if (req.method === 'PUT' && url.pathname === '/api/options') {
      const refused = refuseWrite(req);
      if (refused) return send(res, 403, { error: refused });
      const body = await readJson(req);
      if (typeof body.id !== 'string' || typeof body.key !== 'string') throw new Error('Missing idea id or blank key.');
      if (proposal(body.id)) throw new Error('A proposal’s options are changed on its pull request.');
      const options = setBlankOptions(body.id, body.key, body.options);
      console.log(`  ${from}${body.id} · ${body.key}: ${options.length ? options.join(' | ') : 'no options'}`);
      return send(res, 200, { ok: true, options });
    }
    send(res, 404, { error: 'Not found.' });
  } catch (error) {
    send(res, 400, { error: error.message });
  }
});

// Imported (by build-review.mjs, for the read-only copy on the library site), it only lends state() and examplePage().
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let reloadTimer = null;
  try {
    watch(join(here, 'review.html'), () => {
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        for (const res of eventClients) res.write('event: reload\ndata: review.html\n\n');
      }, 80);
    });
  } catch {}
  setInterval(() => {
    for (const res of eventClients) res.write(':\n\n');
  }, 25000).unref();
  const shutdown = () => {
    for (const res of eventClients) res.end();
    eventClients.clear();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 200).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  server.listen(PORT, HOST, () => {
    console.log(`Example review on http://127.0.0.1:${PORT}  (Ctrl+C to stop)`);
    if (!PHONE) return;
    const lan = lanAddresses();
    if (!lan.length) return console.log('  No network found, so only this computer can open it.');
    console.log('On a phone on the same Wi-Fi:');
    for (const address of lan) console.log(`  http://${address}:${PORT}`);
    const signedIn = `http://${lan[0]}:${PORT}/#code=${CODE}`;
    console.log(`Review code: ${CODE}  (or open ${signedIn} once)`);
    if (process.stdout.isTTY) {
      console.log('Or scan this with the phone’s camera (it carries the code):');
      console.log(terminalQR(signedIn));
    }
    console.log('Anyone on this network can browse it while it runs; only the code can write reviews from another device.');
  });
}
