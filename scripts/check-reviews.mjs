// Fails when a pull request changes example reviews and its author isn't a
// maintainer. A "good" review is what the Jones website shows as Verified, so
// only the maintainers' own reviews may change them.
// Usage (in CI): node scripts/check-reviews.mjs <base-ref>
// Maintainers: REVIEWERS (comma-separated GitHub logins); author: PR_AUTHOR.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const base = process.argv[2];
const author = process.env.PR_AUTHOR ?? '';
const reviewers = (process.env.REVIEWERS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (!base) {
  console.error('Usage: node scripts/check-reviews.mjs <base-ref>');
  process.exit(2);
}
if (reviewers.includes(author)) {
  console.log(`${author} is a maintainer; review changes are allowed.`);
  process.exit(0);
}

const read = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
};
let before = {};
try {
  before = read(execFileSync('git', ['show', `${base}:examples.json`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
} catch {
  // No examples.json on the base yet: anything added now is a change.
}
const file = path.join(ROOT, 'examples.json');
const after = fs.existsSync(file) ? read(fs.readFileSync(file, 'utf8')) : {};
const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
  (id) => JSON.stringify(before[id]?.review ?? null) !== JSON.stringify(after[id]?.review ?? null)
);
if (changed.length) {
  console.error(`Reviews are the maintainers' to set (they decide what shows as Verified), but this pull request changes them for: ${changed.join(', ')}.`);
  console.error('Leave the "review" entries in examples.json as they are. Put your notes in the pull request instead.');
  process.exit(1);
}
console.log('No review changes.');
