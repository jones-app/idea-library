/**
 * Browser checks for the example artifacts (ideas/<id>/example.html).
 *
 * Separate from the app's tests (`npm test`) because it needs real browsers:
 *   npm run test:examples
 * Browsers come from Playwright's cache (`npx playwright install chromium webkit`).
 * Limit the run with EXAMPLES=id,id or EXAMPLES_BROWSERS=webkit. CHROMIUM_PATH
 * points at another Chromium build when Playwright's own isn't installed.
 *
 * Every example is loaded, reloaded (to exercise restoring saved data), and
 * rendered in four appearance setups, in Chromium and in WebKit — the engine
 * behind Jones's iOS viewer. It must not throw or log errors, and it must
 * follow light and dark automatically: from prefers-color-scheme, and from
 * the html[data-relic-color-scheme] marker Jones sets, which wins over it.
 * It must also not leak globals onto window beyond its CDN libraries' own,
 * and must fit a 390px-wide phone screen without scrolling sideways.
 * Checkboxes and radios on screen need a tap target of at least 40px.
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { chromium, webkit } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'ideas');
const only = process.env.EXAMPLES?.split(',').filter(Boolean);
const browsers = (process.env.EXAMPLES_BROWSERS ?? 'chromium,webkit').split(',').filter(Boolean);
const CONCURRENCY = Number(process.env.EXAMPLES_CONCURRENCY ?? 4);
/**
 * Sideways overflow allowed before it counts, in CSS pixels. System fonts
 * differ between machines (Linux WebKit has no SF Pro, so text runs a few
 * pixels wider), and that must not fail an example; real layout bugs spill
 * much further.
 */
const OVERFLOW_SLACK = 12;
/** How much brighter light mode must render than dark, on a 0–1 scale. */
const MIN_CONTRAST = 0.12;
/** Noise that is not a defect in the artifact. */
const IGNORED = [/navigator\.vibrate/i, /AudioContext was not allowed to start/i, /The AudioContext was not allowed/i];
/** Globals the allowed CDN libraries define; anything else leaking onto window is a bug (usually a missing `var`). */
const LIBRARY_GLOBALS = new Set(['THREE', '__THREE__', 'p5', '__core-js_shared__', 'regeneratorRuntime', 'Papa', 'jsyaml', 'Chart', 'qrcode', 'CANNON',
  // Installed by Playwright's fake clock, not by the artifact.
  '__pwClock', 'requestIdleCallback', 'cancelIdleCallback']);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  // Browsers ask for one on their own; the website serves it, the library has none.
  if (path === '/favicon.ico') { res.writeHead(204); return res.end(); }
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

/** Mean luminance (0–1) of a PNG screenshot; handles Playwright's 8-bit RGB(A) output. */
function meanLuminance(png) {
  let pos = 8, width = 0, height = 0, channels = 4;
  const idat = [];
  while (pos < png.length) {
    const len = png.readUInt32BE(pos), type = png.toString('ascii', pos + 4, pos + 8), data = png.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); channels = data[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = width * channels;
  const prev = Buffer.alloc(stride), row = Buffer.alloc(stride);
  let sum = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x], a = x >= channels ? row[x - channels] : 0, b = prev[x], c = x >= channels ? prev[x - channels] : 0;
      let out = v;
      if (filter === 1) out = v + a;
      else if (filter === 2) out = v + b;
      else if (filter === 3) out = v + ((a + b) >> 1);
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); out = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      row[x] = out & 255;
    }
    for (let x = 0; x < width; x++) {
      const i = x * channels;
      sum += 0.2126 * row[i] + 0.7152 * row[i + 1] + 0.0722 * row[i + 2];
    }
    row.copy(prev);
  }
  return sum / (width * height * 255);
}

const SCENARIOS = [
  { name: 'light', media: 'light', marker: null },
  { name: 'dark', media: 'dark', marker: null },
  { name: 'marker dark over light system', media: 'light', marker: 'dark' },
  { name: 'marker light over dark system', media: 'dark', marker: 'light' },
];

async function check(browser, id) {
  const problems = [];
  const lum = {};
  for (const scenario of SCENARIOS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const before = problems.length;
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scenario.media, deviceScaleFactor: 1 });
      if (scenario.marker) {
        // The same marker Jones's viewer sets before an artifact's scripts run.
        // <html> doesn't exist yet when this runs, so set it the moment the
        // parser creates it (before any inline script), and announce it the
        // way Jones does. Waiting for readystatechange came after the page's
        // scripts and raced their first requestAnimationFrame on slow runners.
        await context.addInitScript((value) => {
          const apply = () => {
            const root = document.documentElement;
            if (!root || root.getAttribute('data-relic-color-scheme') === value) return;
            root.setAttribute('data-relic-color-scheme', value);
            window.dispatchEvent(new CustomEvent('reliccolorschemechange', { detail: { colorScheme: value } }));
          };
          apply();
          if (!document.documentElement) {
            const watch = new MutationObserver(() => { if (document.documentElement) { watch.disconnect(); apply(); } });
            watch.observe(document, { childList: true });
          }
          document.addEventListener('readystatechange', apply);
        }, scenario.marker);
      }
      // Remember window's own properties before any artifact script runs.
      await context.addInitScript(() => { Object.defineProperty(window, '__baselineGlobals', { value: Object.getOwnPropertyNames(window) }); });
      const page = await context.newPage();
      // A fixed midday clock keeps time-of-day features (night modes, streaks)
      // from making results depend on when the tests run. Timers still run.
      const noon = new Date(); noon.setHours(12, 0, 0, 0);
      await page.clock.setFixedTime(noon);
      const report = (kind) => (text) => { if (!IGNORED.some((re) => re.test(text))) problems.push(`${scenario.name}: ${kind}: ${text}`); };
      page.on('pageerror', (error) => report('uncaught')(error.message));
      page.on('console', (message) => { if (message.type() === 'error') report('console.error')(message.text()); });
      try {
        await page.goto(`${base}/${id}/example.html`, { waitUntil: 'load', timeout: 15000 });
        await page.waitForTimeout(900);
        if (scenario.name === 'light') { await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(900); }
        if (scenario.name === 'light') {
          // A display rule can silently override the hidden attribute.
          const shown = await page.evaluate(() => Array.from(document.querySelectorAll('[hidden]'))
            .filter((el) => el.getClientRects().length > 0)
            .map((el) => el.outerHTML.slice(0, 70)));
          for (const html of shown) problems.push(`hidden element is visible: ${html}`);
          const leaked = await page.evaluate(() => { const before = new Set(window.__baselineGlobals); return Object.getOwnPropertyNames(window).filter((k) => !before.has(k) && k !== '__baselineGlobals' && !/^\d+$/.test(k)); }); // numeric names are iframes
          for (const name of leaked.filter((k) => !LIBRARY_GLOBALS.has(k))) problems.push(`leaks a global variable: ${name}`);
          // Chromium draws a styled select's native arrow against its border, whatever its padding: selects need their own.
          const nativeArrows = await page.evaluate(() => Array.from(document.querySelectorAll('select'))
            .filter((s) => !s.multiple && s.size <= 1 && getComputedStyle(s).appearance !== 'none').length);
          // A row that scrolls sideways (chips, tabs, strips; not a pannable canvas) needs room below for its scroll bar.
          const cramped = await page.evaluate(() => Array.from(document.querySelectorAll('body *'))
            .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 2 && el.getBoundingClientRect().height < 300 && parseFloat(getComputedStyle(el).paddingBottom) < 8)
            .map((el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '')));
          // A closed collapsible section has as much space below its summary as above it.
          const lopsided = await page.evaluate(() => Array.from(document.querySelectorAll('details:not([open])')).filter((d) => d.getClientRects().length).map((d) => {
            const sm = d.querySelector(':scope > summary'); if (!sm) return null;
            const range = document.createRange(); range.selectNodeContents(sm); const t = range.getBoundingClientRect(), r = d.getBoundingClientRect(), s = getComputedStyle(d);
            const above = t.top - r.top - parseFloat(s.borderTopWidth), below = r.bottom - t.bottom - parseFloat(s.borderBottomWidth);
            return Math.abs(above - below) > 3 ? 'details' + (d.id ? '#' + d.id : '') + ` (${Math.round(above)}px above, ${Math.round(below)}px below)` : null;
          }).filter(Boolean));
          // A checkbox or radio is tapped through its label (or itself, with none): that target needs room for a finger.
          const smallTicks = await page.evaluate(() => Array.from(document.querySelectorAll('input[type=checkbox], input[type=radio]')).map((input) => {
            const label = input.closest('label') || (input.id && document.querySelector(`label[for="${CSS.escape(input.id)}"]`));
            const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
            const target = label && shown(label) ? label : shown(input) ? input : null;
            if (!target) return null;
            const r = target.getBoundingClientRect();
            if (r.width >= 40 && r.height >= 40) return null;
            return `${input.type} ${(label?.textContent || input.getAttribute('aria-label') || input.id || '').trim().replace(/\s+/g, ' ').slice(0, 30) || '(unlabelled)'} (${Math.round(r.width)}×${Math.round(r.height)})`;
          }).filter(Boolean));
          for (const tick of new Set(smallTicks)) problems.push(`${tick}: tap target under 40px (wrap it and its text in a label at least 44px tall)`);
          for (const sel of lopsided) problems.push(`closed ${sel}: summary is not centred`);
          for (const sel of cramped) problems.push(`${sel} scrolls sideways with no room below for the scroll bar (padding-bottom under 8px)`);
          if (nativeArrows) problems.push(`${nativeArrows} select(s) keep the native arrow (set appearance: none and draw one with room on the right)`);
          // Phone width: nothing may push the page into sideways scrolling.
          const [scrollWidth, width] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
          if (scrollWidth > width + OVERFLOW_SLACK) problems.push(`scrolls sideways at ${width}px wide (content is ${scrollWidth}px)`);
        }
        lum[scenario.name] = meanLuminance(await page.screenshot());
      } catch (error) {
        const message = error.message.split('\n')[0];
        await context.close();
        // A busy runner can time out once; try the setup again before calling it a failure.
        if (attempt === 1 && /Timeout \d+ms exceeded/.test(message)) { problems.length = before; continue; }
        problems.push(`${scenario.name}: ${message}`);
        break;
      }
      await context.close();
      break;
    }
  }
  const L = lum;
  if (L.light != null && L.dark != null && !(L.light - L.dark >= MIN_CONTRAST)) problems.push(`does not follow prefers-color-scheme (light ${L.light.toFixed(2)}, dark ${L.dark.toFixed(2)})`);
  if (L.light != null && L['marker dark over light system'] != null && !(L.light - L['marker dark over light system'] >= MIN_CONTRAST)) problems.push(`ignores data-relic-color-scheme="dark" (${L['marker dark over light system'].toFixed(2)} vs light ${L.light.toFixed(2)})`);
  if (L.dark != null && L['marker light over dark system'] != null && !(L['marker light over dark system'] - L.dark >= MIN_CONTRAST)) problems.push(`ignores data-relic-color-scheme="light" (${L['marker light over dark system'].toFixed(2)} vs dark ${L.dark.toFixed(2)})`);
  return problems;
}

const ids = (await readdir(root, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).filter((id) => existsSync(join(root, id, 'example.html'))).filter((id) => !only || only.includes(id)).sort();
let failed = 0, passed = 0;
for (const name of browsers) {
  const type = { chromium, webkit }[name];
  if (!type) throw new Error(`Unknown browser ${name}`);
  let browser;
  try { browser = await type.launch(type === chromium && process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}); } catch (error) {
    console.log(`\n✗ ${name}: could not launch (${error.message.split('\n')[0]}). Run: npx playwright install ${name}`);
    failed++; continue;
  }
  console.log(`\n${name}`);
  const queue = ids.slice();
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const id = queue.shift();
      const problems = await check(browser, id);
      if (problems.length) { failed++; console.log(`  ✗ ${id}\n${problems.map((p) => '      ' + p).join('\n')}`); }
      else { passed++; console.log(`  ✓ ${id}`); }
    }
  }));
  await browser.close();
}
server.close();
console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
