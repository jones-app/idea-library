/**
 * Monkey test for the example artifacts (ideas/<id>/example.html).
 *
 * `npm run test:examples` only loads a page; most defects show once somebody
 * uses it. This taps, double-taps, types, drags and presses keys at random
 * (from fixed seeds, so a run repeats), then looks at what was saved:
 *   npm run fuzz:examples                      # every example
 *   npm run fuzz:examples -- <id> <id>         # only these
 *   npm run fuzz:examples -- <id> --corrupt    # also reload with saved values of the wrong type
 *   npm run fuzz:examples -- <id> --trail      # print what the monkey did
 * FUZZ_SEEDS=7,1234 picks the seeds, FUZZ_CONCURRENCY the pages open at once.
 *
 * It reports:
 *   - uncaught errors and console errors while the page is used, and a native
 *     alert/confirm/prompt;
 *   - text typed into a field that ran as markup;
 *   - saved data growing towards Jones's budget (250 keys, 128 Ki characters
 *     a value, 512 KiB in all), which an unbounded key per item or per
 *     request reaches in normal use;
 *   - a widget spec outside the widget contract;
 *   - errors on reopening with what was saved, and with each saved key
 *     missing in turn: sync merges key by key and Jones may drop a write
 *     past the budget, so a page can meet its index without a record.
 * With --corrupt it also reloads with every value replaced by JSON of the
 * wrong shape. Nothing in Jones produces that by itself, so read those as
 * hardening, not as bugs people meet.
 *
 * Events are synthetic, so a finding is a lead, not a verdict: reproduce it
 * by hand before fixing. Not part of CI.
 */
import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'ideas');
const args = process.argv.slice(2);
const named = args.filter((a) => !a.startsWith('--'));
const CORRUPT = args.includes('--corrupt'), TRAIL = args.includes('--trail');
const SEEDS = (process.env.FUZZ_SEEDS ?? '7,1234').split(',').map(Number);
const CONCURRENCY = Number(process.env.FUZZ_CONCURRENCY ?? 5);
/** Keys removed one at a time on reload; more than this and they are sampled evenly. */
const MAX_MISSING = 12;
/** Saved data after a few hundred actions; well under Jones's limits, because real use goes on for months. */
const MAX_KEYS = 120,MAX_VALUE_CHARS = 100000, MAX_TOTAL_CHARS = 400000;
/**
 * Noise that is not a defect in the artifact: no audio or vibration without
 * a real gesture, no network, and no pointer capture for a synthetic pointer.
 */
const IGNORED = [/navigator\.vibrate/i, /AudioContext/i, /ERR_INTERNET|ERR_NAME|Failed to load resource|net::|Not allowed to load local resource/i,
  /play\(\) failed|NotAllowedError|user gesture|user activation/i, /(set|release)PointerCapture/];

/** Stand-ins for what Jones supplies, so widget and reminder code runs and widget specs can be inspected. */
const init = () => {
  window.__specs = []; window.__ran = 0;
  const ok = () => Promise.resolve('granted');
  window.jones = { inApp: true, platform: 'ios',
    widget: { publish(s) { try { window.__specs.push(JSON.stringify(s)); } catch (e) { window.__specs.push('UNSERIALISABLE ' + e.message); } }, onAction() {}, clear() {} },
    notify: { schedule: ok, cancel: ok, cancelAll: ok, list: () => Promise.resolve([]), permission: ok } };
  window.print = () => {};
  try { navigator.share = () => Promise.resolve(); } catch (e) {}
};

/** Runs in the page: 90 random actions, inside the open dialog when there is one. Returns what it did. */
const monkey = async (seed) => {
  let s = seed; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled && !e.closest('[hidden],[inert]') && getComputedStyle(e).visibility !== 'hidden'; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const TEXT = 'A<img src=x onerror="window.__ran=(window.__ran||0)+1">&amp;"\'';
  const log = [];
  for (let i = 0; i < 90; i++) {
    const scope = document.querySelector('dialog[open]') || document;
    if (i % 5 === 3) {
      const keys = ['Enter', 'Escape', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Backspace', 'a', 'z', 'p', 'r', 'Tab', 'Home', 'End', '1'];
      const k = keys[Math.floor(rnd() * keys.length)], tgt = rnd() < 0.5 && document.activeElement ? document.activeElement : document.body, mod = rnd() < 0.15;
      try { tgt.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k.length === 1 ? 'Key' + k.toUpperCase() : k, bubbles: true, cancelable: true, ctrlKey: mod, metaKey: mod })); tgt.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); log.push('key:' + k); } catch (e) {}
      await sleep(40); continue;
    }
    if (i % 5 === 4) {
      const ds = Array.from(scope.querySelectorAll('canvas, svg, [draggable="true"], li, .card, .row, .item, .cell, .tile, input[type="range"]')).filter(vis);
      if (ds.length) {
        const e = ds[Math.floor(rnd() * ds.length)], r = e.getBoundingClientRect(); let x = r.left + r.width * rnd(), y = r.top + r.height * rnd();
        const at = (tx, ty) => document.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, tx)), Math.max(0, Math.min(innerHeight - 1, ty))) || e;
        const o = () => ({ bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 5, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, pressure: 0.5 });
        try {
          const t0 = at(x, y); t0.dispatchEvent(new PointerEvent('pointerdown', o())); t0.dispatchEvent(new MouseEvent('mousedown', o()));
          for (let j = 0; j < 6; j++) { x += (rnd() - 0.5) * 120; y += (rnd() - 0.5) * 120; const t = rnd() < 0.5 ? t0 : at(x, y); t.dispatchEvent(new PointerEvent('pointermove', o())); t.dispatchEvent(new MouseEvent('mousemove', o())); await sleep(12); }
          const t1 = rnd() < 0.5 ? t0 : at(x, y), up = rnd() < 0.85 ? 'pointerup' : 'pointercancel'; t1.dispatchEvent(new PointerEvent(up, { ...o(), buttons: 0 })); t1.dispatchEvent(new MouseEvent('mouseup', o()));
          if (rnd() < 0.3) t0.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: (rnd() - 0.5) * 300 }));
          log.push('drag:' + e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''));
        } catch (err) {}
        await sleep(50); continue;
      }
    }
    if (i % 4 === 1) {
      scope.querySelectorAll('input, textarea, select').forEach((f) => {
        if (!vis(f) || f.readOnly) return;
        const t = (f.type || '').toLowerCase();
        try {
          if (f.tagName === 'SELECT') { if (f.options.length) f.selectedIndex = Math.floor(rnd() * f.options.length); }
          else if (t === 'file' || t === 'checkbox' || t === 'radio' || t === 'button' || t === 'submit' || t === 'color') return;
          else if (t === 'number' || t === 'range') f.value = String(f.min !== '' && rnd() < 0.3 ? f.min : f.max !== '' && rnd() < 0.3 ? f.max : Math.floor(rnd() * 40));
          else if (t === 'date') f.value = '2027-01-0' + (1 + Math.floor(rnd() * 8));
          else if (t === 'time') f.value = '0' + Math.floor(rnd() * 9) + ':30';
          else if (t === 'month') f.value = '2027-01';
          else if (t === 'datetime-local') f.value = '2027-01-05T10:30';
          else if (t === 'url') f.value = 'https://example.com/a?b=1&c=<x>';
          else if (t === 'email') f.value = 'a@example.com';
          else f.value = rnd() < 0.15 ? '' : TEXT;
          f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (e) {}
      });
      const form = scope.querySelector('form'); if (form && vis(form) && rnd() < 0.7) { try { form.requestSubmit ? form.requestSubmit() : form.submit(); log.push('submit'); } catch (e) {} await sleep(60); continue; }
    }
    const els = Array.from(scope.querySelectorAll('button, [role="button"], [role="tab"], [role="switch"], [role="option"], [role="checkbox"], [role="radio"], [role="menuitem"], summary, input[type="checkbox"], input[type="radio"], [data-act], [data-action], [tabindex="0"]'))
      .filter((e) => vis(e) && !(e.tagName === 'A' && /^https?:/.test(e.getAttribute('href') || '')));
    if (!els.length) { await sleep(80); continue; }
    const e = els[Math.floor(rnd() * els.length)];
    const name = e.id ? '#' + e.id : e.tagName.toLowerCase() + ':' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 18);
    const tap = () => {
      const r = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 };
      e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })); e.click();
    };
    try {
      tap(); log.push(name);
      // A second tap while the first is still taking effect, as long as the control is still there to be tapped
      // (a row fading out, a dialog closing).
      if (rnd() < 0.3) { await sleep(25); if (e.isConnected && vis(e)) { tap(); log.push(name + ' again'); } }
    } catch (x) {}
    await sleep(70);
  }
  return log;
};

/** What a published widget spec gets wrong (skills/jones-artifacts/references/widgets.md). */
function widgetProblems(raw) {
  if (raw.startsWith('UNSERIALISABLE')) return [raw];
  const errs = [], bytes = Buffer.byteLength(raw);
  if (bytes > 8192) errs.push(`spec is ${bytes} bytes (8 KB max)`);
  let s; try { s = JSON.parse(raw); } catch { return errs; }
  if (!s || typeof s !== 'object') return errs;
  const lists = [['top', s.blocks]].concat((s.timeline || []).map((t, i) => [`timeline[${i}]`, t.blocks]));
  if ((s.timeline || []).length > 24) errs.push(`timeline has ${s.timeline.length} entries (24 max)`);
  if (s.state && Object.keys(s.state).length > 24) errs.push(`state has ${Object.keys(s.state).length} keys (24 max)`);
  if (s.accent && !/^#[0-9a-f]{6}$/i.test(s.accent)) errs.push(`accent ${s.accent}`);
  for (const [where, blocks] of lists) {
    if (!Array.isArray(blocks)) { errs.push(`${where}: no blocks`); continue; }
    if (blocks.length > 12) errs.push(`${where}: ${blocks.length} blocks (12 max)`);
    for (const size of ['small', 'medium', 'large']) if (!blocks.some((b) => !b.sizes || b.sizes.includes(size))) errs.push(`${where}: nothing to show at ${size}`);
    for (const b of blocks) {
      const n = (b.items || b.cells || b.paths || []).length;
      if (b.type === 'metrics' && (n > 3 || !n)) errs.push(`${where}: metrics with ${n} items`);
      if ((b.type === 'list' || b.type === 'checklist') && (n > 6 || !n)) errs.push(`${where}: ${b.type} with ${n} items`);
      if (b.type === 'actions' && (n > (b.shape === 'square' ? 4 : 3) || !n)) errs.push(`${where}: actions with ${n} items`);
      if (b.type === 'grid' && (n > 49 || b.columns < 2 || b.columns > 14)) errs.push(`${where}: grid with ${n} cells in ${b.columns} columns`);
      if (b.type === 'graphic' && n > 8) errs.push(`${where}: graphic with ${n} paths`);
      if (b.type === 'text' && (typeof b.text !== 'string' || (!b.text && !b.stateKey))) errs.push(`${where}: text block with text ${JSON.stringify(b.text)}`);
      if (b.type === 'timer' && !b.stateKey && (!b.target || isNaN(Date.parse(b.target)))) errs.push(`${where}: timer target ${JSON.stringify(b.target)}`);
      if (b.type === 'progress' && !b.stateKey && !(typeof b.value === 'number' && isFinite(b.value))) errs.push(`${where}: progress value ${JSON.stringify(b.value)}`);
      if (!['text', 'metrics', 'progress', 'timer', 'checklist', 'list', 'actions', 'grid', 'graphic'].includes(b.type)) errs.push(`${where}: unknown block ${b.type}`);
      if (/undefined|NaN|\[object|Infinity/.test(JSON.stringify(b))) errs.push(`${where}: suspicious text in block ${JSON.stringify(b).slice(0, 160)}`);
    }
  }
  return errs;
}

async function check(browser, id) {
  const problems = [];
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await context.addInitScript(init);
  const page = await context.newPage();
  let phase = 'load';
  const report = (kind) => (text) => { if (!IGNORED.some((re) => re.test(text))) problems.push(`${phase}: ${kind}: ${String(text).slice(0, 300)}`); };
  page.on('pageerror', (e) => report('uncaught')(e.message + ' @' + String(e.stack || '').split('\n').slice(1, 3).join(' |').replace(/file:\/\/\S+example\.html/g, '')));
  page.on('console', (m) => { if (m.type() === 'error') report('console.error')(m.text()); });
  page.on('dialog', (d) => { problems.push(`${phase}: native ${d.type()}: ${d.message().slice(0, 80)}`); d.dismiss().catch(() => {}); });
  // file://, as Jones opens an artifact.
  const url = pathToFileURL(join(root, id, 'example.html')).href;
  const reopen = async (store) => {
    if (store) await page.evaluate((entries) => { for (const k of Object.keys(localStorage)) localStorage.removeItem(k); for (const [k, v] of entries) localStorage.setItem(k, v); }, Object.entries(store));
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(350);
  };
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 15000 }); await page.waitForTimeout(600);
    for (const seed of SEEDS) {
      phase = `monkey ${seed}`;
      const before = problems.length;
      const log = await Promise.race([page.evaluate(monkey, seed), new Promise((r) => setTimeout(() => r(['TIMEOUT']), 40000))]).catch((e) => ['EVAL FAILED ' + e.message.slice(0, 120)]);
      await page.waitForTimeout(300);
      if (TRAIL || problems.length > before) problems.push('    trail: ' + log.slice(TRAIL ? 0 : -45).join(' > '));
      if (!page.url().startsWith(url)) { problems.push(`${phase}: navigated away to ${page.url().slice(0, 100)}`); await page.goto(url, { waitUntil: 'load' }); }
    }
    const info = await page.evaluate(() => ({ ran: window.__ran, specs: window.__specs, store: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])) }));
    if (info.ran) problems.push(`text typed into a field ran as markup (${info.ran} times): build it with textContent, or escape it`);
    for (const e of new Set(info.specs.flatMap(widgetProblems))) problems.push(`widget: ${e}`);

    const keys = Object.keys(info.store), total = keys.reduce((n, k) => n + k.length + info.store[k].length, 0);
    if (keys.length > MAX_KEYS) problems.push(`storage: ${keys.length} keys after ${SEEDS.length * 90} actions (Jones keeps 250): cap them, e.g. ${keys.slice(-3).join(', ')}`);
    for (const k of keys) if (info.store[k].length > MAX_VALUE_CHARS) problems.push(`storage: ${k} holds ${info.store[k].length} characters (128 Ki max a value)`);
    if (total > MAX_TOTAL_CHARS) problems.push(`storage: ${total} characters saved in all (512 KiB max)`);

    phase = 'reopen'; await reopen();
    const step = Math.max(1, Math.ceil(keys.length / MAX_MISSING));
    for (let i = 0; i < keys.length; i += step) {
      phase = `reopen without ${keys[i]}`;
      const rest = { ...info.store }; delete rest[keys[i]];
      await reopen(rest);
    }
    if (CORRUPT) {
      for (const v of ['oops{', '[]', '{}', 'null', '7', '"text"', '[null,{"a":1},"x",3]', '{"v":99,"items":"x","list":{},"days":[1],"name":5}']) {
        phase = `reopen with every value ${v}`;
        await reopen(Object.fromEntries(keys.map((k) => [k, v])));
      }
      // Keep each value's shape, but null out or retype its leaves.
      phase = 'reopen with leaves nulled and retyped';
      let n = 0;
      const mess = (x) => { n++; if (Array.isArray(x)) return x.map(mess).concat([null]); if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, mess(v)])); return n % 3 === 0 ? null : n % 3 === 1 ? (typeof x === 'string' ? 12 : 'zz') : x; };
      await reopen(Object.fromEntries(keys.map((k) => { try { return [k, JSON.stringify(mess(JSON.parse(info.store[k])))]; } catch { return [k, info.store[k]]; } })));
    }
  } catch (e) { problems.push(`${phase}: ${e.message.split('\n')[0].slice(0, 200)}`); }
  await context.close();
  return [...new Set(problems)];
}

const ids = (await readdir(root, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).filter((id) => existsSync(join(root, id, 'example.html'))).filter((id) => !named.length || named.includes(id)).sort();
let browser;
try { browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); } catch (error) {
  console.log(`✗ chromium: could not launch (${error.message.split('\n')[0]}). Run: npx playwright install chromium`);
  process.exit(1);
}
let failed = 0, passed = 0;
const queue = ids.slice();
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (queue.length) {
    const id = queue.shift();
    const problems = await check(browser, id);
    if (problems.some((p) => !p.startsWith('    trail:'))) { failed++; console.log(`  ✗ ${id}\n${problems.map((p) => '      ' + p).join('\n')}`); }
    else { passed++; console.log(`  ✓ ${id}${problems.map((p) => '\n  ' + p).join('')}`); }
  }
}));
await browser.close();
console.log(`\n${passed} clean, ${failed} with findings\n`);
process.exit(failed ? 1 : 0);
