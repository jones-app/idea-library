#!/usr/bin/env node
/**
 * Notes what changed in an example, so the review page can say what to look at.
 *
 *   npm run changed -- <id> "what changed, and what to check"
 *   npm run changed -- <id> --replace "…"   # replace this version's note
 *   npm run changed -- <id>                  # that example's notes
 *   npm run changed                          # the latest notes
 *
 * The note is for the example's current version (the one the files on disk
 * call for, so before or after `npm run manifest` both work) and is
 * kept in changes.json, not in examples.json, which the app
 * bundles. Noting the same version again adds a line. The review page shows
 * the notes since the last review on that example, on its card in the
 * overview, and in the search.
 */

import { CHANGES_PATH, noteChange, readChanges } from './manifest.mjs';

const args = process.argv.slice(2);
const replace = args.includes('--replace');
const [id, ...rest] = args.filter((a) => a !== '--replace');
const note = rest.join(' ');

function show(id, change) {
  const [first, ...more] = change.note.split('\n');
  console.log(`  ${id} v${change.version} (${change.at}): ${first}`);
  for (const line of more) console.log(`  ${' '.repeat(id.length)}   ${line}`);
}

try {
  if (id && note) {
    const change = noteChange(id, note, replace);
    show(id, change);
    console.log(`Noted in ${CHANGES_PATH.replace(process.cwd() + '/', '')}.`);
  } else if (id) {
    const changes = readChanges()[id] ?? [];
    if (!changes.length) console.log(`No change notes for ${id}.`);
    for (const change of changes) show(id, change);
  } else {
    const latest = Object.entries(readChanges())
      .map(([id, list]) => [id, list[0]])
      .sort(([, a], [, b]) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
      .slice(0, 20);
    if (!latest.length) console.log('No change notes yet.');
    for (const [id, change] of latest) show(id, change);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
