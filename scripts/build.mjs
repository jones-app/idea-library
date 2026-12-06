// Builds the gallery site into site/ and the app-ready export into site/ideas.json.
// Usage: node scripts/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, filledPrompt, loadIdeas, regions } from './lib.mjs';
import { validateAll } from './validate.mjs';

const report = validateAll();
if (report.length) {
  console.error('Fix these first (run node scripts/validate.mjs for the list).');
  process.exit(1);
}

const OUT = path.join(ROOT, 'site');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'examples'), { recursive: true });

const repo = process.env.GITHUB_REPOSITORY ?? 'jones-app/library';
const ideas = loadIdeas().map(({ idea, example }) => {
  if (example) fs.copyFileSync(example, path.join(OUT, 'examples', `${idea.id}.html`));
  return { ...idea, hasExample: Boolean(example) };
});

// The export the Jones app imports at release time: same shape as its Idea type.
const exported = {
  generated: new Date().toISOString().slice(0, 10),
  regions: regions(),
  ideas: ideas.map(({ hasExample, ...idea }) => idea),
};
fs.writeFileSync(path.join(OUT, 'ideas.json'), JSON.stringify(exported, null, 2) + '\n');

const cards = ideas.map((idea) => ({
  id: idea.id,
  region: idea.region,
  title: idea.title,
  summary: idea.summary,
  confidence: idea.confidence,
  caveat: idea.caveat ?? '',
  tags: idea.tags ?? [],
  prompt: filledPrompt(idea),
  example: idea.hasExample,
}));

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const data = JSON.stringify({ regions: regions(), cards }).replace(/</g, '\\u003c');
const template = fs.readFileSync(path.join(ROOT, 'scripts', 'gallery.html'), 'utf8');
const html = template
  .replace('__DATA__', data)
  .replaceAll('__REPO__', esc(repo))
  .replace('__COUNT__', String(cards.length));
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`Built ${cards.length} ideas (${cards.filter((c) => c.example).length} with examples) into site/.`);
