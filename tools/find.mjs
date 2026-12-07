#!/usr/bin/env node
/**
 * Find example artifacts by what they rely on, or by review state.
 *
 *   npm run find                      # every capability, with counts
 *   npm run find -- camera            # examples using the camera
 *   npm run find -- lib:three.js      # any version of a CDN library
 *   npm run find -- audio vibration   # using all of them
 *   npm run find -- --status stale    # unreviewed | stale | good | acceptable | needs-work
 */

import { describeCapability } from './capabilities.mjs';
import { readManifest } from './manifest.mjs';

const manifest = readManifest();
const args = process.argv.slice(2);
const statusAt = args.indexOf('--status');
const status = statusAt > -1 ? args[statusAt + 1] : null;
const wanted = args.filter((a, i) => !a.startsWith('--') && !(statusAt > -1 && i === statusAt + 1));

function state(info) {
  if (!info.review) return 'unreviewed';
  return info.review.version === info.version ? info.review.status : 'stale';
}

function uses(info, cap) {
  return info.capabilities.some((c) => c === cap || (cap.startsWith('lib:') && !cap.includes('@') && c.startsWith(`${cap}@`)));
}

if (!wanted.length && !status) {
  const counts = {};
  for (const info of Object.values(manifest)) for (const c of info.capabilities) counts[c] = (counts[c] ?? 0) + 1;
  for (const [c, n] of Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    console.log(`${String(n).padStart(4)}  ${c.padEnd(28)} ${describeCapability(c)}`);
  }
  const states = {};
  for (const info of Object.values(manifest)) states[state(info)] = (states[state(info)] ?? 0) + 1;
  console.log(`\nReviews: ${Object.entries(states).map(([s, n]) => `${n} ${s}`).join(', ')}`);
} else {
  const hits = Object.entries(manifest).filter(([, info]) => wanted.every((c) => uses(info, c)) && (!status || state(info) === status));
  for (const [id, info] of hits) console.log(`${id.padEnd(28)} v${String(info.version).padEnd(3)} ${state(info).padEnd(11)} ${info.review?.note ?? ''}`);
  console.log(`\n${hits.length} example${hits.length === 1 ? '' : 's'}${wanted.length ? ` using ${wanted.join(' + ')}` : ''}${status ? ` (${status})` : ''}.`);
}
