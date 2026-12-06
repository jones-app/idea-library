// Shared helpers for the library's scripts. No dependencies: Node 20+ only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const IDEAS_DIR = path.join(ROOT, 'ideas');
export const MAX_EXAMPLE_BYTES = 1024 * 1024;

export const regions = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'regions.json'), 'utf8'));

/** Every idea folder, sorted, with its parsed idea.json (or the parse error). */
export function loadIdeas() {
  if (!fs.existsSync(IDEAS_DIR)) return [];
  return fs
    .readdirSync(IDEAS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .map((folder) => {
      const dir = path.join(IDEAS_DIR, folder);
      const file = path.join(dir, 'idea.json');
      const example = path.join(dir, 'example.html');
      let idea = null;
      let error = null;
      try {
        idea = JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (e) {
        error = fs.existsSync(file) ? `idea.json is not valid JSON: ${e.message}` : 'missing idea.json';
      }
      return { folder, dir, idea, error, example: fs.existsSync(example) ? example : null };
    });
}

/** The prompt with every blank filled by its fallback, as the app first shows it. */
export function filledPrompt(idea) {
  const byKey = Object.fromEntries((idea.blanks ?? []).map((b) => [b.key, b.fallback]));
  return idea.prompt.replace(/\{\{(\w+)\}\}/g, (m, key) => byKey[key] ?? m);
}

export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
