#!/usr/bin/env node
/**
 * Static checks for the example pages, with no browser: valid HTML (the
 * html-validate "standard" rules, close to the W3C validator) and the parts
 * of the Jones artifact contract (skills/jones-artifacts/SKILL.md) that can be
 * read from the file itself. `npm run test:examples` covers what needs a
 * browser (errors, light and dark, phone width).
 *
 *   npm run check:examples                    # every example
 *   npm run check:examples -- <id> <id>       # only these
 *   npm run check:examples -- --changed main  # examples changed since a git ref
 *   npm run check:examples -- path/to/page.html  # any HTML file, in the library or not
 *   --warnings                                # also list warnings
 *   --strict-only-changed <ref>               # errors in examples changed since <ref>
 *                                             # fail; the rest are reported, not failed
 *   --list-changed <ref>                      # just print the changed ids, comma-separated
 * A change to only the icon or category line doesn't count as changed.
 *
 * Errors break the contract; warnings are worth a look but have reasons to exist.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { HtmlValidate } from 'html-validate';
import { IDEAS_DIR } from '../scripts/lib.mjs';
import { hashOf } from './manifest.mjs';

export const MAX_KB = 150;
const CDN = /^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\//;
const hv = new HtmlValidate({ extends: ['html-validate:standard'] });

const attr = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null; };
const metaNamed = (html, name) => { for (const t of html.match(/<meta\b[^>]*>/gi) ?? []) if ((attr(t, 'name') ?? '').toLowerCase() === name) return attr(t, 'content'); return null; };
const graphemes = (s) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map((g) => g.segment);
const isEmoji = (g) => /\p{Extended_Pictographic}|\p{Regional_Indicator}|^[0-9#*]\uFE0F?\u20E3$/u.test(g);

/** The page's script code and style text, without the markup around it. */
function parts(html) {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({ tag: m[1], code: m[2] }));
  const css = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  // Comments may name what they replace ("instead of confirm()"), so they're left out.
  const code = scripts.map((s) => s.code).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');
  return { scripts, code, css };
}

export async function checkExample(file) {
  const errors = [], warnings = [];
  const html = fs.readFileSync(file, 'utf8');
  const bytes = Buffer.byteLength(html);
  const { scripts, code, css } = parts(html);

  // Valid HTML.
  const report = await hv.validateString(html, file);
  for (const r of report.results) for (const m of r.messages) errors.push(`line ${m.line}: ${m.message} (${m.ruleId})`);

  // Document basics.
  if (bytes > MAX_KB * 1024) errors.push(`${(bytes / 1024).toFixed(0)} KB; keep it under ${MAX_KB} KB`);
  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0] ?? '';
  if (!attr(htmlTag, 'lang')) errors.push('<html> needs a lang attribute');
  const charsetAt = html.search(/<meta\b[^>]*charset/i);
  if (charsetAt < 0) errors.push('needs <meta charset="utf-8">');
  else if (charsetAt > 1024) errors.push('<meta charset> must be within the first 1024 bytes');
  const viewport = metaNamed(html, 'viewport');
  if (viewport == null) errors.push('needs <meta name="viewport" content="width=device-width, initial-scale=1">');
  else {
    if (!/width\s*=\s*device-width/i.test(viewport) || !/initial-scale\s*=\s*1(\.0)?\b/i.test(viewport)) errors.push('viewport needs width=device-width, initial-scale=1');
    if (/user-scalable\s*=\s*(no|0)|maximum-scale/i.test(viewport)) warnings.push('viewport turns off pinch zoom (user-scalable=no or maximum-scale): fine for a full-screen game or drawing surface, otherwise keep it so people can zoom');
  }
  if (!/<title>\s*\S[\s\S]*?<\/title>/i.test(html)) errors.push('needs a <title>');

  // Jones metadata.
  const description = metaNamed(html, 'description');
  if (!description?.trim()) errors.push('needs <meta name="description"> with one sentence on what it does (Jones shows it on the card)');
  else if (description.length > 140) errors.push(`description is ${description.length} characters; keep it under about 120`);
  else if (description.length > 120) warnings.push(`description is ${description.length} characters; aim for under 120`);
  const icon = metaNamed(html, 'jones:icon');
  if (icon == null) errors.push('needs <meta name="jones:icon" content="…"> with one emoji');
  else { const g = graphemes(icon.trim()); if (g.length !== 1 || !isEmoji(g[0])) errors.push(`jones:icon must be exactly one emoji, not "${icon}"`); }
  // The category Jones imports as a tag. A library example names its idea's region.
  const category = metaNamed(html, 'jones:category');
  const ideaFile = path.join(path.dirname(file), 'idea.json');
  const region = fs.existsSync(ideaFile) ? JSON.parse(fs.readFileSync(ideaFile, 'utf8')).region : null;
  if (category == null) errors.push(`needs <meta name="jones:category" content="${region ?? '…'}"> with one lowercase word for its kind`);
  else if (region && category !== region) errors.push(`jones:category should be its idea's region, "${region}", not "${category}"`);
  else if (!/^[a-z][a-z0-9-]{0,23}$/.test(category)) errors.push(`jones:category must be one lowercase word, not "${category}"`);

  // Offline and self-contained.
  for (const s of scripts) {
    const src = attr(s.tag, 'src');
    if (src != null && !CDN.test(src)) errors.push(`script from ${src}: load libraries only as classic scripts from cdnjs`);
    if (/type\s*=\s*["']?module/i.test(s.tag)) errors.push('no <script type="module">: use classic scripts');
  }
  for (const t of html.match(/<link\b[^>]*>/gi) ?? []) {
    const href = attr(t, 'href') ?? '';
    if (/stylesheet|preload|preconnect/i.test(attr(t, 'rel') ?? '') && /^(https?:)?\/\//i.test(href) && !CDN.test(href)) errors.push(`remote <link> to ${href}: inline the CSS and use system fonts so it works offline`);
  }
  if (/@import\s+(url\()?["']?(https?:)?\/\//i.test(css)) errors.push('remote @import in CSS: inline it so it works offline');
  if (/serviceWorker\s*\.\s*register/.test(code)) errors.push('no service workers');
  if (/\bimport\s*\(\s*["'`]https?:/.test(code)) errors.push('no remote import(): inline the code or load it from cdnjs');

  // Behaviour the contract rules out.
  const dialogs = [...code.matchAll(/(^|[^.\w$]|window\.)(alert|confirm|prompt)\s*\(/g)].map((m) => m[2]);
  if (dialogs.length) errors.push(`uses ${[...new Set(dialogs)].join(', ')}(): embedded viewers block them; ask in the page (a <dialog>) or act and offer Undo`);
  if (/localStorage\s*\.\s*clear\s*\(/.test(code)) errors.push('localStorage.clear() wipes more than this page owns: remove only its own keys');
  if (/window\.storage\b/.test(code)) errors.push('window.storage is a host API outside Jones saved data: use localStorage');
  if (/toISOString\(\)\s*\.\s*(slice|substr|substring)\(\s*0\s*,\s*10\s*\)|toISOString\(\)\s*\.\s*split\(\s*['"]T['"]\s*\)|Math\.floor\(\s*Date\.now\(\)\s*\/\s*(864e5|86400000)\s*\)/.test(code)) warnings.push('takes the day from UTC (toISOString() or Date.now() / 864e5): "today" changes at midnight UTC, not the person\'s; build it from getFullYear(), getMonth() and getDate()');

  // Appearance.
  if (!/data-relic-color-scheme/.test(html)) errors.push('must honour html[data-relic-color-scheme="light"|"dark"] (Jones sets it), with prefers-color-scheme as the fallback');
  if (!/prefers-color-scheme/.test(html)) warnings.push('no prefers-color-scheme fallback for use outside Jones');
  const moves = /@keyframes|transition\s*:|animation\s*:|requestAnimationFrame/.test(html);
  if (moves && !/prefers-reduced-motion/.test(html)) warnings.push('animates but never checks prefers-reduced-motion');
  if (!/touch-action/.test(css)) warnings.push('no touch-action (pan-x pan-y on html stops page zoom in app-like pages; manipulation only stops the double tap)');
  const smallInputs = [...css.matchAll(/(input|select|textarea)[^{}]*\{[^}]*font(-size)?\s*:[^;}]*?\b(1[0-5]|[0-9])px/gi)].length;
  const coarse16 = /pointer\s*:\s*coarse[^{]*\{[^}]*font-size\s*:\s*1[6-9]px/i.test(css);
  if (smallInputs && !coarse16) warnings.push('form fields under 16px make phones zoom in when focused');

  return { errors, warnings };
}

function changedSince(ref) {
  const out = execFileSync('git', ['diff', '--name-only', `${ref}...HEAD`, '--', 'ideas'], { encoding: 'utf8' });
  return [...new Set(out.split('\n').map((f) => f.match(/^ideas\/([^/]+)\/example\.html$/)?.[1]).filter(Boolean))];
}

/**
 * Examples whose content changed since `ref`: a change to only the icon or
 * category line leaves the version fingerprint alone, so it doesn't count.
 */
export function contentChangedSince(ref) {
  const base = execFileSync('git', ['merge-base', ref, 'HEAD'], { encoding: 'utf8' }).trim();
  return changedSince(ref).filter((id) => {
    const file = path.join(IDEAS_DIR, id, 'example.html');
    if (!fs.existsSync(file)) return false;
    let before;
    try { before = execFileSync('git', ['show', `${base}:ideas/${id}/example.html`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); }
    catch { return true; }
    return hashOf(before) !== hashOf(fs.readFileSync(file, 'utf8'));
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
  const valued = new Set(['--changed', '--strict-only-changed']);
  const named = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
  const strictRef = opt('--strict-only-changed');
  if (args.includes('--list-changed')) {
    // For CI: the examples whose content changed since the ref, comma-separated.
    console.log(contentChangedSince(opt('--list-changed')).join(','));
    process.exit(0);
  }
  const strict = strictRef ? new Set(contentChangedSince(strictRef)) : null;
  let ids = named.length ? named : opt('--changed') ? changedSince(opt('--changed')) : fs.readdirSync(IDEAS_DIR).sort();
  // An argument ending in .html is a file anywhere; anything else is an idea id.
  const fileOf = (id) => (id.endsWith('.html') ? path.resolve(id) : path.join(IDEAS_DIR, id, 'example.html'));
  ids = ids.filter((id) => fs.existsSync(fileOf(id)));
  let failed = 0, backlog = 0, warned = 0;
  for (const id of ids) {
    const { errors, warnings } = await checkExample(fileOf(id));
    const fails = errors.length && (!strict || strict.has(id));
    if (errors.length) { if (fails) failed++; else backlog++; }
    if (warnings.length) warned++;
    const showWarnings = args.includes('--warnings') && warnings.length;
    if (!errors.length && !showWarnings) continue;
    console.log(`${fails ? '✗' : errors.length ? '!' : '·'} ${id.endsWith('.html') ? id : `ideas/${id}/example.html`}${errors.length && !fails ? '  (not changed here: listed, not failed)' : ''}`);
    for (const e of errors) console.log(`    ${e}`);
    if (showWarnings) for (const w of warnings) console.log(`    warning: ${w}`);
  }
  console.log(`\n${ids.length} checked: ${failed} failing${backlog ? `, ${backlog} with older problems not changed here` : ''}, ${warned} with warnings${args.includes('--warnings') ? '' : ' (--warnings to list them)'}.`);
  process.exit(failed ? 1 : 0);
}
