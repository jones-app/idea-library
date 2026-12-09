// Checks every idea in ideas/ against the format the Jones app uses.
// Usage: node scripts/validate.mjs        (exits 1 and lists problems if any)
import fs from 'node:fs';
import { ID_PATTERN, MAX_EXAMPLE_BYTES, loadIdeas, regions } from './lib.mjs';

export function validateIdea(idea, regionIds) {
  const problems = [];
  const str = (key, max) => {
    if (typeof idea[key] !== 'string' || !idea[key].trim()) problems.push(`"${key}" is required`);
    else if (max && idea[key].length > max) problems.push(`"${key}" is ${idea[key].length} characters; keep it under ${max}`);
  };
  if (!ID_PATTERN.test(idea.id ?? '')) problems.push('"id" must be lowercase words joined by hyphens, like "recipe-box"');
  if (!regionIds.includes(idea.region)) problems.push(`"region" must be one of: ${regionIds.join(', ')}`);
  str('title', 40);
  str('summary', 120);
  str('prompt', 2000);
  if (idea.caveat !== undefined) str('caveat', 200);
  if (![1, 2, 3, 4, 5].includes(idea.confidence)) problems.push('"confidence" must be a whole number from 1 to 5');
  // The Jones app shows a caveat with every less dependable idea, and its tests require one.
  else if (idea.confidence <= 3 && !idea.caveat?.trim()) problems.push('ideas rated 3 or lower need a "caveat" saying what tends to go wrong');

  const blanks = Array.isArray(idea.blanks) ? idea.blanks : null;
  if (!blanks) problems.push('"blanks" must be a list (it can be empty)');
  const keys = new Set();
  for (const [i, b] of (blanks ?? []).entries()) {
    const where = `blank ${i + 1}`;
    if (!/^\w+$/.test(b?.key ?? '')) problems.push(`${where}: "key" must be letters, digits or _`);
    else if (keys.has(b.key)) problems.push(`${where}: key "${b.key}" is used twice`);
    else keys.add(b.key);
    if (typeof b?.label !== 'string' || !b.label.trim()) problems.push(`${where}: "label" is required`);
    if (typeof b?.fallback !== 'string' || !b.fallback.trim()) problems.push(`${where}: "fallback" is required`);
    if (b?.options !== undefined && !(Array.isArray(b.options) && b.options.every((o) => typeof o === 'string')))
      problems.push(`${where}: "options" must be a list of text`);
  }
  if (typeof idea.prompt === 'string') {
    const used = new Set([...idea.prompt.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]));
    for (const k of used) if (!keys.has(k)) problems.push(`the prompt uses {{${k}}} but no blank has that key`);
    for (const k of keys) if (!used.has(k)) problems.push(`blank "${k}" is never used in the prompt`);
  }
  if (idea.tags !== undefined && !(Array.isArray(idea.tags) && idea.tags.every((t) => typeof t === 'string')))
    problems.push('"tags" must be a list of text');
  if (idea.source !== undefined && !(typeof idea.source?.label === 'string' && /^https:\/\//.test(idea.source?.url ?? '')))
    problems.push('"source" needs a "label" and an https "url"');
  // Set by a maintainer: featured ideas come first in their region in Jones.
  if (idea.featured !== undefined && idea.featured !== true) problems.push('"featured" can only be true; leave it out otherwise');
  const known = ['id', 'region', 'title', 'summary', 'confidence', 'caveat', 'prompt', 'blanks', 'tags', 'source', 'featured'];
  for (const k of Object.keys(idea)) if (!known.includes(k)) problems.push(`unknown field "${k}"`);
  return problems;
}

export function validateExample(file) {
  const problems = [];
  const size = fs.statSync(file).size;
  if (size > MAX_EXAMPLE_BYTES) problems.push(`example.html is ${(size / 1024).toFixed(0)} KB; keep it under 1 MB`);
  const head = fs.readFileSync(file, 'utf8').slice(0, 512).trimStart().toLowerCase();
  if (!head.startsWith('<!doctype html') && !head.startsWith('<html')) problems.push('example.html must start with <!DOCTYPE html>');
  return problems;
}

export function validateAll() {
  const regionIds = regions().map((r) => r.id);
  const report = [];
  for (const { folder, idea, error, example } of loadIdeas()) {
    const problems = error ? [error] : validateIdea(idea, regionIds);
    if (idea && idea.id !== folder) problems.push(`"id" is "${idea.id}" but the folder is "${folder}"; they must match`);
    if (example) problems.push(...validateExample(example));
    if (problems.length) report.push({ folder, problems });
  }
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const report = validateAll();
  for (const { folder, problems } of report) {
    console.log(`ideas/${folder}`);
    for (const p of problems) console.log(`  - ${p}`);
  }
  if (report.length) {
    console.log(`\n${report.length} idea(s) need fixing.`);
    process.exit(1);
  }
  console.log('All ideas are valid.');
}
