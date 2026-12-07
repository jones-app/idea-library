// Turns a "Suggest an idea" or "Improve a prompt" issue into files under ideas/.
// Reads ISSUE_NUMBER, ISSUE_TITLE and ISSUE_BODY from the environment (set by the
// workflow), writes the idea, and prints one JSON line describing what to do next:
//   {"ok":true,"id":"…","kind":"idea"|"improve","branch":"…","title":"…","body":"…"}
//   {"ok":false,"problems":["…"]}
import fs from 'node:fs';
import path from 'node:path';
import { IDEAS_DIR, ID_PATTERN, regions } from './lib.mjs';
import { validateIdea } from './validate.mjs';

/** Issue forms render each field as "### Label" followed by the answer. */
export function parseForm(body) {
  const fields = {};
  const parts = (body ?? '').replace(/\r\n/g, '\n').split(/^### /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const label = part.slice(0, nl === -1 ? undefined : nl).trim();
    let value = nl === -1 ? '' : part.slice(nl + 1).trim();
    if (value === '_No response_') value = '';
    fields[label] = value;
  }
  return fields;
}

/** "key | Label | default | a, b" lines into blank objects. */
export function parseBlanks(text) {
  const blanks = [];
  const problems = [];
  for (const raw of (text ?? '').split('\n')) {
    const line = raw.replace(/^[-*]\s*/, '').replace(/`/g, '').trim();
    if (!line) continue;
    const [key, label, fallback, options] = line.split('|').map((s) => s?.trim());
    if (!key || !label || !fallback) {
      problems.push(`Blank line "${line}" needs at least key | Label | default`);
      continue;
    }
    const blank = { key, label, fallback };
    const opts = (options ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (opts.length) blank.options = opts.includes(fallback) ? opts : [fallback, ...opts];
    blanks.push(blank);
  }
  return { blanks, problems };
}

const slug = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');

const unfence = (s) => s.replace(/^```\w*\n?/, '').replace(/\n?```$/, '').trim();

/** Written until the maintainer rates the idea; see the pull request's note. */
const PLACEHOLDER_CONFIDENCE = 4;

export function fromIssue({ number, title, body }) {
  const f = parseForm(body);
  const allRegions = regions();
  const write = (id, idea) => {
    const dir = path.join(IDEAS_DIR, id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'idea.json'), JSON.stringify(idea, null, 2) + '\n');
  };

  if ('New prompt' in f) {
    const id = (f['Idea'] ?? '').replace(/^.*#/, '').trim();
    const file = path.join(IDEAS_DIR, id, 'idea.json');
    if (!ID_PATTERN.test(id) || !fs.existsSync(file)) return { ok: false, problems: [`There is no idea called "${id}". Use the id shown after # in the idea's address on the library page.`] };
    const idea = JSON.parse(fs.readFileSync(file, 'utf8'));
    const updated = { ...idea, prompt: unfence(f['New prompt']) };
    const parsed = parseBlanks(f['Blanks (only if they change)']);
    if (parsed.blanks.length) updated.blanks = parsed.blanks;
    const problems = [...parsed.problems, ...validateIdea(updated, allRegions.map((r) => r.id))];
    if (problems.length) return { ok: false, problems };
    write(id, updated);
    return {
      ok: true, id, kind: 'improve', branch: `issue-${number}`,
      title: `Improve the ${idea.title} prompt`,
      body: `Closes #${number}\n\n**What gets better**\n\n${f['What gets better?'] ?? ''}\n\n**Before**\n\n\`\`\`text\n${idea.prompt}\n\`\`\`\n\n**After**\n\n\`\`\`text\n${updated.prompt}\n\`\`\``,
    };
  }

  if ('Prompt' in f) {
    const region = allRegions.find((r) => r.title === f['Category']);
    const id = slug(f['Name'] ?? '');
    const parsed = parseBlanks(f['Blanks']);
    const idea = {
      id,
      region: region?.id ?? '',
      title: (f['Name'] ?? '').trim(),
      summary: (f['One-line summary'] ?? '').trim(),
      // Contributors aren't asked to rate reliability; the maintainer sets it when reviewing.
      // 4 is a placeholder that passes every check (3 or lower would also need a caveat).
      // Issues made with the older form that asked for a rating keep it.
      confidence: Number.parseInt(f['How reliably does one request give a good result?'] ?? '', 10) || PLACEHOLDER_CONFIDENCE,
    };
    const rated = idea.confidence !== PLACEHOLDER_CONFIDENCE || 'How reliably does one request give a good result?' in f;
    if (f['What tends to go wrong (optional)']) idea.caveat = f['What tends to go wrong (optional)'].trim();
    idea.prompt = unfence(f['Prompt'] ?? '');
    idea.blanks = parsed.blanks;
    const tags = (f['Search words (optional)'] ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (tags.length) idea.tags = tags;
    const problems = [...parsed.problems, ...validateIdea(idea, allRegions.map((r) => r.id))];
    if (id && fs.existsSync(path.join(IDEAS_DIR, id))) problems.push(`An idea called "${id}" already exists. Pick another name, or use "Improve a prompt" to change it.`);
    if (problems.length) return { ok: false, problems };
    write(id, idea);
    const example = f['Link to an example (optional)'];
    return {
      ok: true, id, kind: 'idea', branch: `issue-${number}`,
      title: `Add the ${idea.title} idea`,
      body: `Closes #${number}\n\n> ${idea.summary}\n\n\`\`\`text\n${idea.prompt}\n\`\`\`` + (example ? `\n\nExample link from the contributor: ${example}` : '') +
        (rated ? '' : `\n\n**Before merging:** set \`confidence\` in \`ideas/${id}/idea.json\` (1 to 5, how reliably one request gives a good result; 3 or lower also needs a \`caveat\`). It is ${PLACEHOLDER_CONFIDENCE} for now, as a placeholder.`),
    };
  }

  return { ok: false, problems: ['This issue was not made with the "Suggest an idea" or "Improve a prompt" form, so there is nothing to turn into a pull request.'] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = fromIssue({ number: process.env.ISSUE_NUMBER, title: process.env.ISSUE_TITLE, body: process.env.ISSUE_BODY });
  console.log(JSON.stringify(result));
}
