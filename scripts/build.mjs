// Builds site/: the app-ready export (ideas.json), the examples, and a redirect
// from the front page to the idea atlas on the Jones website.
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

/** Where people browse the ideas: the idea atlas on the Jones website. */
const ATLAS = 'https://jones.expo.app/ideas';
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

// The style guide, as a page to try at /styleguide.
fs.copyFileSync(path.join(ROOT, 'design', 'style-guide.html'), path.join(OUT, 'styleguide.html'));

// The ideas are browsed on the Jones website's idea atlas, which shows the same
// ideas with fill-in-the-blank prompts, examples and an "Approved" filter. This
// domain only forwards there, so links already shared keep working (a #idea
// fragment survives the redirect), and keeps serving ideas.json, examples/ and /styleguide.
fs.writeFileSync(
  path.join(OUT, '_redirects'),
  [`/ ${ATLAS} 302`, `/index.html ${ATLAS} 302`].join('\n') + '\n'
);
console.log(`Built ideas.json with ${ideas.length} ideas (${ideas.filter((i) => i.hasExample).length} with examples) into site/.`);
