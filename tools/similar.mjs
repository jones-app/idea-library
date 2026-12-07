#!/usr/bin/env node
/**
 * Finds ideas in the library that are close to a given one, so a near-twin
 * can be extended instead of built again. Free and offline: it compares
 * words (title, summary, tags and the filled-in prompt) with TF-IDF cosine
 * similarity, no AI involved. A high score means "read both"; it does not
 * prove they are the same.
 *
 *   npm run similar -- <id>                 # the closest ideas to ideas/<id>
 *   npm run similar -- --file idea.json     # for an idea not in the library yet
 *   npm run similar -- --all                # every pair at or above the threshold
 *   npm run similar -- <id> --markdown      # a list for a pull request comment
 *   --min 0.3   lowest score to list (default 0.2; from about 0.35 it is worth reading both closely)
 *   --top 5     how many to list for one idea
 */

import fs from 'node:fs';
import path from 'node:path';
import { IDEAS_DIR, loadIdeas, filledPrompt } from '../scripts/lib.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i > -1 ? args[i + 1] : fallback; };
const flag = (name) => args.includes(name);
const MIN = Number(opt('--min', 0.2));
const TOP = Number(opt('--top', 5));
const valued = new Set(['--min', '--top', '--file']);
const positional = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));

const STOP = new Set(('a an and are as at be but by can each every for from give has have i if in into is it its let make me my of on one or so that the their them then there these this to up use with without you your yours it\'s ' +
  'per current when where which while who will would what how than also all any about after before more most other some such only own same just very lets show shows each look feel keep everything thing things way like using used').split(' '));
function stem(w) { return w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1'); }
/** Stem → the shortest word seen for it, to show readable words instead of stems. */
const surface = new Map();
function words(text) {
  return (text.toLowerCase().match(/[a-z][a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => {
    const s = stem(w); const seen = surface.get(s); if (!seen || w.length < seen.length) surface.set(s, w); return s;
  }).filter((w) => w.length > 2);
}
const readable = (list) => list.map((s) => surface.get(s) ?? s).join(', ');

/** Weighted bag of words: what the idea is matters more than how its prompt is phrased. */
function bag(idea) {
  const b = new Map();
  const add = (text, weight) => { for (const w of words(text)) b.set(w, (b.get(w) ?? 0) + weight); };
  add(idea.title ?? '', 3);
  add(idea.summary ?? '', 2);
  add((idea.tags ?? []).join(' '), 3);
  try { add(filledPrompt(idea), 1); } catch { add(idea.prompt ?? '', 1); }
  return b;
}

const library = loadIdeas().filter((e) => e.idea).map((e) => ({ id: e.idea.id ?? e.folder, idea: e.idea, example: !!e.example, bag: bag(e.idea) }));
const df = new Map();
for (const item of library) for (const w of item.bag.keys()) df.set(w, (df.get(w) ?? 0) + 1);
const N = library.length;
function vector(b) {
  const v = new Map(); let norm = 0;
  for (const [w, tf] of b) { const x = (1 + Math.log(tf)) * Math.log(1 + N / (1 + (df.get(w) ?? 0))); v.set(w, x); norm += x * x; }
  return { v, norm: Math.sqrt(norm) || 1 };
}
function cosine(a, b) { let dot = 0; for (const [w, x] of a.v) { const y = b.v.get(w); if (y) dot += x * y; } return dot / (a.norm * b.norm); }
for (const item of library) item.vec = vector(item.bag);

function neighbours(idea, skipId) {
  const me = vector(bag(idea));
  return library.filter((o) => o.id !== skipId).map((o) => {
    const shared = [...me.v.keys()].filter((w) => o.vec.v.has(w)).sort((x, y) => me.v.get(y) * o.vec.v.get(y) - me.v.get(x) * o.vec.v.get(x)).slice(0, 5);
    return { id: o.id, title: o.idea.title, example: o.example, score: cosine(me, o.vec), shared };
  }).filter((r) => r.score >= MIN).sort((a, b) => b.score - a.score).slice(0, TOP);
}

if (flag('--all')) {
  const pairs = [];
  for (let i = 0; i < library.length; i++) for (let j = i + 1; j < library.length; j++) {
    const s = cosine(library[i].vec, library[j].vec);
    if (s >= MIN) pairs.push([s, library[i].id, library[j].id]);
  }
  pairs.sort((a, b) => b[0] - a[0]);
  for (const [s, a, b] of pairs) console.log(`${s.toFixed(2)}  ${a}  ~  ${b}`);
  console.log(`\n${pairs.length} pairs at or above ${MIN}.`);
  process.exit(0);
}

let idea, selfId;
const file = opt('--file');
if (file) idea = JSON.parse(fs.readFileSync(file, 'utf8'));
else if (positional[0]) { selfId = positional[0]; idea = JSON.parse(fs.readFileSync(path.join(IDEAS_DIR, selfId, 'idea.json'), 'utf8')); }
else { console.error('Usage: npm run similar -- <id> | --file idea.json | --all'); process.exit(2); }
const hits = neighbours(idea, selfId ?? idea.id);

if (flag('--markdown')) {
  if (!hits.length) { console.log(''); process.exit(0); }
  console.log('### Similar ideas already in the library\n');
  for (const h of hits) console.log(`- **${h.title}** (\`${h.id}\`) · ${(h.score * 100).toFixed(0)}% similar${h.example ? '' : ' · no example yet'} · shares: ${readable(h.shared)}`);
  console.log('\nIf one of these already does most of it, consider adding the missing part to that idea instead of a new one.');
} else if (flag('--json')) {
  console.log(JSON.stringify(hits, null, 2));
} else {
  if (!hits.length) console.log(`Nothing at or above ${MIN}.`);
  for (const h of hits) console.log(`${h.score.toFixed(2)}  ${h.id.padEnd(28)} ${h.title}${h.example ? '' : '  (no example)'}\n      shares: ${readable(h.shared)}`);
}
