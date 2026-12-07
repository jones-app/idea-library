/**
 * Edits an idea's `idea.json` in place, for the review page: today, the quick
 * picks (options) of one blank. The file keeps its key order and formatting
 * (two-space JSON, as the rest of the library).
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO } from './manifest.mjs';

export const MAX_OPTIONS = 12;
export const MAX_OPTION_LENGTH = 200;

/** Trimmed, non-empty, distinct, within the limits — or an error saying what is wrong. */
export function cleanOptions(options) {
  if (!Array.isArray(options) || options.some((o) => typeof o !== 'string')) throw new Error('Options must be a list of text.');
  const out = [];
  for (const raw of options) {
    const option = raw.replace(/\s+/g, ' ').trim();
    if (!option || out.includes(option)) continue;
    if (option.length > MAX_OPTION_LENGTH) throw new Error(`Options can be at most ${MAX_OPTION_LENGTH} characters.`);
    out.push(option);
  }
  if (out.length > MAX_OPTIONS) throw new Error(`A blank can offer at most ${MAX_OPTIONS} options.`);
  return out;
}

/** Replace the options of one blank; an empty list removes them. Returns the options as saved. */
export function setBlankOptions(id, key, options) {
  const next = cleanOptions(options);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error('Unknown idea.');
  const file = join(REPO, 'ideas', id, 'idea.json');
  if (!existsSync(file)) throw new Error(`Unknown idea: ${id}`);
  const idea = JSON.parse(readFileSync(file, 'utf8'));
  const at = (idea.blanks ?? []).findIndex((b) => b.key === key);
  if (at < 0) throw new Error(`Idea ${id} has no blank "${key}".`);
  // Options sit after the fallback, before anything else, as everywhere else in the library.
  const { options: _old, ...rest } = idea.blanks[at];
  const blank = {};
  for (const [k, v] of Object.entries(rest)) {
    blank[k] = v;
    if (k === 'fallback' && next.length) blank.options = next;
  }
  idea.blanks[at] = blank;
  writeFileSync(file, JSON.stringify(idea, null, 2) + '\n');
  return next;
}
