#!/usr/bin/env node
/**
 * One round of reviewing, from start to finish:
 *
 *   npm run round                 # on this computer
 *   npm run round -- --phone      # also on a phone on the same Wi-Fi
 *
 * 1. Brings main up to date (git pull), so you review what's there now.
 * 2. Starts the review page and opens it. Review as usual: proposals from open
 *    pull requests are listed first.
 * 3. When you're done, press "Finish round" on the page (or Ctrl+C here). Then:
 *    - your verdicts are committed and pushed to main (or, if that's refused,
 *      to a branch with a pull request), so the "good" ones show as Verified;
 *    - for each proposal you marked good, it asks whether to merge its pull
 *      request, and marks the merged example good, so it's Verified too;
 *    - if notes are open, it offers to start Claude Code on them (the
 *      example-feedback skill), which fixes the examples and opens a pull
 *      request.
 *
 * Needs git with push access, and the GitHub CLI (gh, signed in) for the
 * proposals and pull requests. Claude Code (`claude`) is optional.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

import { REPO, setReview } from './manifest.mjs';

const REVIEW_FILES = ['examples.json', 'changes.json', 'ideas'];
const LOG = join(REPO, 'node_modules', '.cache', 'review-round.jsonl');
const today = () => new Date().toISOString().slice(0, 10);

function git(...args) {
  return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}
function tryGit(...args) {
  try {
    return { ok: true, out: git(...args) };
  } catch (error) {
    return { ok: false, out: String(error.stderr || error.message).trim() };
  }
}
function gh(...args) {
  return JSON.parse(execFileSync('gh', ['api', ...args], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) || 'null');
}
const has = (cmd) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' }).status === 0;
const tty = process.stdin.isTTY;
async function ask(question, yes = false) {
  if (!tty) return false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`${question} ${yes ? '[Y/n]' : '[y/N]'} `)).trim().toLowerCase();
  rl.close();
  return answer ? answer.startsWith('y') : yes;
}
function repoName() {
  const m = /github\.com[/:]([^/]+\/[^/.]+?)(?:\.git)?$/.exec(tryGit('remote', 'get-url', 'origin').out);
  return m ? m[1] : 'jones-app/library';
}

// ---------- 1. Up to date ----------
const dirty = git('status', '--porcelain').split('\n').filter(Boolean);
if (dirty.length) {
  console.log('Commit or stash these first, so the round starts clean:\n' + dirty.map((l) => '  ' + l).join('\n'));
  process.exit(1);
}
if (git('rev-parse', '--abbrev-ref', 'HEAD') !== 'main') git('switch', 'main');
const pulled = tryGit('pull', '--ff-only', 'origin', 'main');
console.log(pulled.ok ? 'main is up to date.' : `Couldn't update main (${pulled.out}); reviewing it as it is.`);
if (!existsSync(join(REPO, 'node_modules'))) execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: REPO, stdio: 'inherit', shell: process.platform === 'win32' });
if (!has('gh')) console.log('The GitHub CLI (gh) isn’t installed, so proposals won’t be listed: https://cli.github.com');

// ---------- 2. Review ----------
mkdirSync(join(REPO, 'node_modules', '.cache'), { recursive: true });
rmSync(LOG, { force: true });
const port = process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port') + 1] : '6767';
const server = spawn(process.execPath, [join(REPO, 'tools', 'review.mjs'), ...process.argv.slice(2)], {
  cwd: REPO, stdio: 'inherit', env: { ...process.env, REVIEW_ROUND_LOG: LOG },
});
// Ctrl+C reaches the server too; this process stays to finish the round.
process.on('SIGINT', () => {});
setTimeout(() => {
  const url = `http://127.0.0.1:${port}`;
  const opener = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(opener[0], opener[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  console.log('When you’re done, press “Finish round” on the page, or Ctrl+C here.\n');
}, 1200);
await new Promise((resolve) => server.on('exit', resolve));

// ---------- 3. Finish ----------
console.log('\nFinishing the round…');
const verdicts = new Map();
if (existsSync(LOG)) {
  for (const line of readFileSync(LOG, 'utf8').split('\n').filter(Boolean)) {
    const v = JSON.parse(line);
    verdicts.set(v.proposal ? `pr${v.proposal.number}-${v.id}` : v.id, v);
  }
}
const list = [...verdicts.values()];
const count = (status) => list.filter((v) => v.status === status).length;
console.log(`${list.length} verdict${list.length === 1 ? '' : 's'}: ${count('good')} good, ${count('acceptable')} acceptable, ${count('needs-work')} needs work.`);

// Proposals marked good: merge them on request, then mark the merged example good, so it's Verified.
const REPO_NAME = repoName();
const merged = [];
for (const v of list.filter((v) => v.proposal && v.status === 'good')) {
  const pr = v.proposal;
  if (!(await ask(`Merge #${pr.number} (${pr.title}, ${pr.url})?`))) continue;
  try {
    gh('-X', 'PUT', `repos/${REPO_NAME}/pulls/${pr.number}/merge`, '-f', 'merge_method=squash');
    merged.push(v);
    console.log(`  Merged #${pr.number}.`);
  } catch (error) {
    console.log(`  Couldn't merge #${pr.number}: ${String(error.stderr || error.message).trim()}`);
  }
}
if (merged.length) {
  // The verdicts so far are committed first, so the merges can come in underneath them.
  const stash = git('status', '--porcelain', '--', ...REVIEW_FILES) ? tryGit('stash', 'push', '--', ...REVIEW_FILES).ok : false;
  const update = tryGit('pull', '--ff-only', 'origin', 'main');
  if (stash) {
    const popped = tryGit('stash', 'pop');
    if (!popped.ok) console.log(`Your verdicts conflict with the merged pull requests; they're kept in git stash. (${popped.out})`);
  }
  if (update.ok) for (const v of merged) {
    try {
      setReview(v.id, 'good', v.note);
    } catch (error) {
      console.log(`  ${v.id} isn't in examples.json after merging, so mark it on the review page next round.`);
    }
  }
}

// Commit the verdicts and push them to main, or to a branch with a pull request.
if (git('status', '--porcelain', '--', ...REVIEW_FILES)) {
  git('add', '--', ...REVIEW_FILES);
  const verified = list.filter((v) => v.status === 'good').length;
  const subject = `Review round ${today()}: ${verified} good, ${count('acceptable')} acceptable, ${count('needs-work')} needs work`;
  git('commit', '-m', subject);
  const pushed = tryGit('push', 'origin', 'HEAD:main');
  if (pushed.ok) console.log('Verdicts pushed to main. The good ones show as Verified after the next sync.');
  else {
    const branch = `reviews/${today()}-${Date.now().toString(36)}`;
    git('push', 'origin', `HEAD:refs/heads/${branch}`);
    git('reset', '--hard', 'origin/main');
    try {
      const pr = gh(`repos/${REPO_NAME}/pulls`, '-f', `title=${subject}`, '-f', `head=${branch}`, '-f', 'base=main', '-f', 'body=Verdicts from `npm run round`.');
      console.log(`main refused the push, so the verdicts are in a pull request: ${pr.html_url}`);
    } catch {
      console.log(`main refused the push, so the verdicts are on the branch ${branch}. Open a pull request for it.`);
    }
  }
} else console.log('No verdicts changed, so there is nothing to commit.');

// Open notes: offer Claude Code.
let open = [];
try {
  open = JSON.parse(execFileSync(process.execPath, [join(REPO, 'tools', 'feedback.mjs'), '--json'], { cwd: REPO, encoding: 'utf8' }));
} catch {}
if (open.length) {
  const prompt = 'Work through the open review notes with the example-feedback skill, then open one pull request with the fixes.';
  if (has('claude') && (await ask(`${open.length} review note${open.length === 1 ? ' is' : 's are'} open. Start Claude Code on them now?`, true))) {
    spawnSync('claude', [prompt], { cwd: REPO, stdio: 'inherit', shell: process.platform === 'win32' });
  } else console.log(`${open.length} review note${open.length === 1 ? ' is' : 's are'} open. In Claude Code here, say: “${prompt}”`);
}
console.log('Round done.');
