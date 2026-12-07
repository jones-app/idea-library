#!/usr/bin/env node
/**
 * The worklist for the example-feedback skill.
 *
 *   npm run feedback                     # open review notes, as a worklist
 *   npm run feedback -- mail.txt         # parse pasted feedback emails
 *   pbpaste | npm run feedback -- -      # …or from stdin
 *   add --json for machine-readable output
 *
 * Reviews come from examples.json. A review is open while
 * it is for the page's current version and is "needs work" or carries a note;
 * fixing the page bumps its version, which closes it.
 *
 * Emails are the ones the Jones app's and website's feedback buttons write. Several can be pasted at once; quoting ("> ") and CRLFs are
 * tolerated. Each is matched to its example and compared with today's version,
 * so feedback about an older version can be checked against the current one.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { buildPagesManifest, PAGES, readManifest } from './manifest.mjs';

/** Examples and app pages together; app pages are versioned from their file as it is now. */
function reviewManifest() {
  return { ...readManifest(), ...buildPagesManifest() };
}

/** Text the email is prefilled with, which is not the person's own words. */
const PREFILLED = [
  /^Is this about the prompt, the example, or both\? What worked, and what didn’t\?\s*$/i,
  /^What happened with the example\? What did you expect instead\?\s*$/i,
  /^What did the prompt produce\? What worked, and what didn’t\?\s*$/i,
];
const DETAILS = /^—\s*Please keep the details below/i;
const IDEA = /^Idea:\s*(.+?)\s*\(([a-z0-9-]+)\)\s*$/i;
// "About:" only appears in emails from before prompt and example feedback were merged.
const FIELDS = { about: /^About:\s*the\s+(prompt|example)\b/i, example: /^Example:\s*v(\d+)(?:,\s*(\S+))?/i, blanks: /^Blanks:\s*(.+)$/i, app: /^App:\s*(.+)$/i, system: /^System:\s*(.+)$/i, screen: /^Screen:\s*(.+)$/i, language: /^Language:\s*(.+)$/i, appearance: /^Appearance:\s*(.+)$/i };
const HEADER = /^(From|To|Date|Sent|Cc|Subject):/i;

/**
 * Every feedback email in `text`, in order: { id, title, topic, version,
 * blanks, device, message }. `version` is the example version the person saw
 * (null if the idea had no example then).
 */
export function parseFeedbackEmails(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/^(\s*>)+\s?/, ''));
  const found = [];
  let messageStart = 0;
  for (let i = 0; i < lines.length; i++) {
    const idea = IDEA.exec(lines[i].trim());
    if (!idea) continue;
    // The person's words sit above the "keep the details" line, after any mail headers.
    let marker = i;
    while (marker > messageStart && !DETAILS.test(lines[marker].trim())) marker--;
    const message = lines
      .slice(messageStart, marker > messageStart ? marker : i)
      .filter((l) => !HEADER.test(l.trim()) && !PREFILLED.some((p) => p.test(l.trim())))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const item = { id: idea[2], title: idea[1], topic: null, version: null, blanks: null, device: {}, message };
    let j = i + 1;
    for (; j < lines.length; j++) {
      const line = lines[j].trim();
      if (!line) continue;
      const key = Object.keys(FIELDS).find((k) => FIELDS[k].test(line));
      if (!key) break;
      const m = FIELDS[key].exec(line);
      if (key === 'about') item.topic = m[1].toLowerCase();
      else if (key === 'example') item.version = Number(m[1]);
      else if (key === 'blanks') item.blanks = m[1];
      else item.device[key] = m[1];
    }
    found.push(item);
    messageStart = j;
  }
  return found;
}

/** Review notes that still need acting on, most urgent first. */
export function openReviews(manifest = reviewManifest()) {
  const rank = { 'needs-work': 0, acceptable: 1, good: 2 };
  return Object.entries(manifest)
    .filter(([, e]) => e.review && e.review.version === e.version && (e.review.status === 'needs-work' || e.review.note))
    .map(([id, e]) => ({ id, version: e.version, status: e.review.status, note: e.review.note ?? '', updatePrompt: !!e.review.updatePrompt, at: e.review.at, ...(PAGES[id] ? { page: true, edit: PAGES[id].source } : {}) }))
    .sort((a, b) => rank[a.status] - rank[b.status] || a.id.localeCompare(b.id));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const source = args.find((a) => a !== '--json');
  const manifest = readManifest();
  if (source) {
    const text = readFileSync(source === '-' ? 0 : source, 'utf8');
    const items = parseFeedbackEmails(text).map((f) => ({ ...f, currentVersion: manifest[f.id]?.version ?? null, known: !!manifest[f.id] }));
    if (json) console.log(JSON.stringify(items, null, 2));
    else if (!items.length) console.log('No feedback emails found (looking for an "Idea: Title (id)" line).');
    else for (const f of items) {
      const seen = f.version == null ? 'no example version' : `saw v${f.version}, now v${f.currentVersion}${f.currentVersion > f.version ? ' — changed since, check whether it still applies' : ''}`;
      console.log(`\n## ${f.id} — ${f.topic ?? '?'} (${f.known ? seen : 'no example in the manifest'})`);
      console.log(f.message ? f.message.split('\n').map((l) => `   ${l}`).join('\n') : '   (no message)');
      const dev = Object.entries(f.device).map(([k, v]) => `${k}: ${v}`).join(' · ');
      if (dev || f.blanks) console.log(`   [${[f.blanks && `blanks ${f.blanks}`, dev].filter(Boolean).join(' · ')}]`);
    }
  } else {
    const open = openReviews();
    if (json) console.log(JSON.stringify(open, null, 2));
    else if (!open.length) console.log('No open review notes. (Reviews close when their example changes.)');
    else for (const r of open) console.log(`[${r.status}] ${r.id} v${r.version}${r.page ? ` — app page: edit ${r.edit}` : ''}${r.updatePrompt ? ' — update the prompt too' : ''}${r.note ? `\n    ${r.note.replace(/\n/g, '\n    ')}` : ''}`);
  }
}
