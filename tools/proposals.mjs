/**
 * Proposed examples: the ones in open pull requests, for the review page.
 *
 * Reads the open pull requests with the GitHub CLI (`gh`, signed in), and for
 * each one that adds or changes an example, the example and its idea as they
 * are on the pull request's branch. Nothing is checked out or written to disk.
 * A verdict on a proposal goes to its pull request as a comment, since the
 * example's version in examples.json only exists once it is merged; review it
 * again on the review page after merging to mark it Verified.
 *
 * Without gh, or offline, the review page simply shows no proposals.
 *
 * Reading them takes several requests to GitHub, so the review server never
 * waits for it: proposalsNow() answers with what is known and reads again in
 * the background, and the page asks once more when that is done. Only the
 * static build (build-review.mjs) reads them in one go, with proposals().
 */
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

import { detectCapabilities } from './capabilities.mjs';
import { descriptionOf, hashOf, REPO } from './manifest.mjs';

/** owner/name of the library, from the origin remote. */
function repoName() {
  try {
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const m = /github\.com[/:]([^/]+\/[^/.]+?)(?:\.git)?$/.exec(url);
    if (m) return m[1];
  } catch {}
  return 'jones-app/idea-library';
}

function gh(args, raw = false) {
  const out = execFileSync('gh', raw ? ['api', '-H', 'Accept: application/vnd.github.raw', ...args] : ['api', ...args], {
    cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 8 * 1024 * 1024, timeout: 20000,
  });
  return raw ? out : JSON.parse(out);
}

const REPO_NAME = repoName();
/** File contents by "<sha>:<path>"; a commit's files never change. */
const files = new Map();
function fileAt(sha, path) {
  const key = `${sha}:${path}`;
  if (!files.has(key)) files.set(key, gh([`repos/${REPO_NAME}/contents/${path}?ref=${sha}`], true));
  return files.get(key);
}

/** The id a proposal is listed and served under: pr<number>-<idea id>. */
export const proposalId = (number, id) => `pr${number}-${id}`;

let cache = { at: 0, list: [] };
let warned = false;

/** gh without blocking the server. */
function ghLater(args, raw = false) {
  return new Promise((resolve, reject) => {
    execFile('gh', raw ? ['api', '-H', 'Accept: application/vnd.github.raw', ...args] : ['api', ...args], { cwd: REPO, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 20000 }, (error, out) => {
      if (error) return reject(error);
      try { resolve(raw ? out : JSON.parse(out)); } catch (e) { reject(e); }
    });
  });
}
async function fileAtLater(sha, path) {
  const key = `${sha}:${path}`;
  if (!files.has(key)) files.set(key, await ghLater([`repos/${REPO_NAME}/contents/${path}?ref=${sha}`], true));
  return files.get(key);
}
/** One proposal as the page lists it. A verdict given here stays with it while the example is unchanged. */
function entry(pr, ideaId, html, idea) {
  const id = proposalId(pr.number, ideaId);
  const before = cache.list.find((p) => p.id === id && p.sha === pr.head.sha);
  return {
    id, ideaId, number: pr.number, url: pr.html_url, prTitle: pr.title, sha: pr.head.sha, html, idea,
    // A branch of this repository, so pushed by someone with write access (not a fork).
    fromRepo: pr.head.repo?.full_name === REPO_NAME,
    info: { version: 1, hash: hashOf(html), updated: pr.updated_at.slice(0, 10), description: descriptionOf(html), capabilities: detectCapabilities(html) },
    ...(before?.review ? { review: before.review } : {}),
  };
}
const exampleIds = (changed) => new Set(changed.map((f) => /^ideas\/([a-z0-9-]+)\/example\.html$/.exec(f.status === 'removed' ? '' : f.filename)?.[1]).filter(Boolean));

let reading = null;
/** Reads the open pull requests in the background, all of them at once. */
function readLater() {
  if (reading) return reading;
  reading = (async () => {
    try {
      const pulls = await ghLater([`repos/${REPO_NAME}/pulls?state=open&per_page=50`]);
      const lists = await Promise.all(pulls.map(async (pr) => {
        const ids = exampleIds(await ghLater([`repos/${REPO_NAME}/pulls/${pr.number}/files?per_page=100`]));
        return Promise.all([...ids].map(async (ideaId) => {
          const html = await fileAtLater(pr.head.sha, `ideas/${ideaId}/example.html`);
          let idea = null;
          try {
            idea = JSON.parse(await fileAtLater(pr.head.sha, `ideas/${ideaId}/idea.json`));
          } catch {}
          return entry(pr, ideaId, html, idea);
        }));
      }));
      cache = { at: Date.now(), list: lists.flat() };
    } catch (error) {
      if (!warned) console.log('  No proposals: the GitHub CLI (gh, signed in) is needed to read open pull requests.');
      warned = true;
      cache = { at: Date.now(), list: cache.list };
    } finally {
      reading = null;
    }
  })();
  return reading;
}
/**
 * The proposals known right now, without waiting: { list, loading }. When they are older than a minute they are
 * read again in the background; "loading" says the list may grow or change shortly, so the page asks again.
 */
export function proposalsNow() {
  if (!reading && Date.now() - cache.at >= 60_000) readLater();
  return { list: cache.list, loading: !!reading };
}

/**
 * Every proposed example: { id, ideaId, number, url, prTitle, sha, html, idea, info }.
 * Read at most once a minute; the overview refreshes often.
 */
export function proposals() {
  if (Date.now() - cache.at < 60_000) return cache.list;
  const list = [];
  try {
    const pulls = gh([`repos/${REPO_NAME}/pulls?state=open&per_page=50`]);
    for (const pr of pulls) {
      const changed = gh([`repos/${REPO_NAME}/pulls/${pr.number}/files?per_page=100`]);
      const ids = exampleIds(changed);
      for (const ideaId of ids) {
        const sha = pr.head.sha;
        const html = fileAt(sha, `ideas/${ideaId}/example.html`);
        let idea = null;
        try {
          idea = JSON.parse(fileAt(sha, `ideas/${ideaId}/idea.json`));
        } catch {}
        list.push(entry(pr, ideaId, html, idea));
      }
    }
  } catch (error) {
    if (!warned) console.log('  No proposals: the GitHub CLI (gh, signed in) is needed to read open pull requests.');
    warned = true;
    return (cache = { at: Date.now(), list: cache.list }).list;
  }
  cache = { at: Date.now(), list };
  return list;
}

export function proposal(id) {
  return cache.list.find((p) => p.id === id) ?? null;
}
/** The same, waiting for a read that is under way (or due) when the id is a proposal's and it isn't known yet. */
export async function proposalLater(id) {
  if (/^pr\d+-/.test(id) && !proposal(id)) await (reading ?? (Date.now() - cache.at >= 60_000 ? readLater() : null));
  return proposal(id);
}

const LABELS = { good: 'Good', acceptable: 'Acceptable', 'needs-work': 'Needs work' };
/** Posts a verdict on a proposal to its pull request. Returns the review as the page shows it. */
export function reviewProposal(p, status, note) {
  const clean = typeof note === 'string' ? note.trim().slice(0, 2000) : '';
  const title = p.idea?.title ?? p.ideaId;
  const body = `**${LABELS[status]}**: ${title} (\`${p.ideaId}\`, example ${createHash('sha256').update(p.html).digest('hex').slice(0, 7)})${clean ? `\n\n${clean}` : ''}\n\n<sub>From the review page (npm run review). Review it there again after merging to mark it Verified.</sub>`;
  execFileSync('gh', ['api', `repos/${REPO_NAME}/issues/${p.number}/comments`, '-F', 'body=@-'], { cwd: REPO, input: body, stdio: ['pipe', 'ignore', 'pipe'], timeout: 20000 });
  p.review = { status, version: 1, at: new Date().toISOString().slice(0, 10), ...(clean ? { note: clean } : {}) };
  return p.review;
}
