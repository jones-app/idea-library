# Jones Home Screen Widgets — Complete Reference

Jones lets any self-contained HTML artifact publish a **native Home Screen widget** rendered by **iOS WidgetKit** and **Android Jetpack Glance**.

Because neither WidgetKit nor Glance can host a WebView, artifacts do not render HTML inside the widget. Instead, the page publishes a small, typed JSON layout (`ArtifactWidgetSpec`) via `window.jones.widget.publish(spec)` (or embeds a static `<script type="application/jones-widget+json">` tag). Jones validates and bounds the payload, stores it beside the artifact, and syncs it to the native widget renderers.

---

## 1. Quick Start

```js
function publishWidget() {
  if (!window.jones?.widget?.publish) return;
  window.jones.widget.publish({
    version: 1,
    accent: '#2F9E44',
    state: { count: count },
    blocks: [
      { type: 'metrics', items: [{ label: 'Water', value: String(count), stateKey: 'count', suffix: '/8', icon: 'droplet', tone: 'accent' }] },
      { type: 'progress', value: count, max: 8, stateKey: 'count', style: 'bar', label: count + ' of 8 glasses' },
      {
        type: 'actions',
        items: [
          { id: 'add', label: '+1 glass', icon: 'plus', op: 'increment', stateKey: 'count', step: 1, min: 0, max: 16, style: 'primary' }
        ]
      }
    ],
    updatedAt: new Date().toISOString()
  });
}

// Reconcile taps made on the Home Screen when the artifact next opens
window.jones?.widget?.onAction?.((ev) => {
  if (ev.op === 'increment' && ev.actionId === 'add') {
    count = Math.min(16, count + 1);
    save();
    render();
  }
});
```

### Static / First-Paint Fallback (Optional)
You can also embed a static spec in `<head>` or `<body>` so Jones can read a widget immediately on import (before the user opens the artifact):

```html
<script type="application/jones-widget+json">
{
  "version": 1,
  "accent": "#2F9E44",
  "blocks": [
    { "type": "text", "text": "Water Log", "style": "title" },
    { "type": "text", "text": "Open to start tracking", "style": "caption", "tone": "muted" }
  ]
}
</script>
```

---

## 2. JavaScript API (`window.jones.widget`)

Injected by Jones before page scripts run (`injectedJavaScriptBeforeContentLoaded`). Always feature-detect (`window.jones?.widget?.publish`) so the artifact still works in ordinary browsers.

| Method | Signature | Behavior |
|---|---|---|
| `publish(spec)` | `(spec: ArtifactWidgetSpec) => void` | Validates, normalizes, and saves the widget spec (8 KB max), then reloads placed native widgets. Call on initial render and whenever displayed state changes. |
| `clear()` | `() => void` | Removes the custom widget layout and reverts the Home Screen widget to the artifact's default seal/icon tile. |
| `onAction(fn)` | `(fn: (ev: WidgetActionEvent) => void) => () => void` | Registers a listener for Home Screen widget interactions (and `op: "open"` deep-link actions). Queued events from while the app was closed are drained immediately on registration. Returns an unsubscribe function. |

### `WidgetActionEvent`
```ts
type WidgetActionEvent = {
  relicId: string;
  actionId: string;                     // id of the tapped action, checklist item, or grid cell
  op: 'increment' | 'toggle' | 'cycle' | 'set' | 'open';
  targetKey?: string;                   // stateKey mutated (if any)
  value?: string | number | boolean;    // resulting value after native mutation (or expanded "$now" ISO string)
  at: string;                           // ISO-8601 timestamp when the tap occurred
};
```

---

## 3. Top-Level Schema (`ArtifactWidgetSpec`)

```ts
type ArtifactWidgetSpec = {
  version: 1;
  accent?: string;                      // Optional "#RRGGBB" override (defaults to the relic's seal color)
  state?: Record<string, string | number | boolean>; // Up to 24 keys; live values bound via `stateKey`
  blocks: WidgetBlock[];                // 1 to 12 blocks (filtered by `sizes` before rendering)
  timeline?: WidgetTimelineEntry[];     // Optional, up to 24 future snapshots
  refresh?: WidgetRefreshSpec;          // Optional background HTTPS JSON refresh
  updatedAt?: string;                   // ISO-8601 timestamp
};
```

### Compact Shorthand
For very simple widgets, `publish()` also accepts a shorthand object and converts it into `blocks`:
```json
{ "headline": "4 / 7", "caption": "Habits today", "progress": 0.57, "items": ["Walk", "Read"] }
```

---

## 4. Responsive Sizing (`sizes`)

Every block supports an optional `sizes` filter:
```json
"sizes": ["small"]
"sizes": ["medium", "large"]
"sizes": ["large"]
```
- Omit `sizes` (or list all three) to show the block on all sizes.
- Native renderers filter `blocks` by widget size **first**, then apply per-size display limits.
- **Recommended pattern (remember: Medium is the same height as Small, just 2× wider!):**
  - `small` (2×2): 1–2 focal blocks — use `style: "display"` for large headline numbers/temps or `timer` with `size: "lg"` for big countdowns, plus 1 compact caption, progress bar, or 1–2 pill actions.
  - `medium` (4×2): **2–3 compact vertical blocks max** (never stack `timer` + `metrics` + `square` actions or >2–3 list/checklist rows on Medium, or the bottom will clip). Great fits: `metrics` + `progress`, `timer` + pill `actions`, or 4 `square` action tiles alone.
  - `large` (4×4): full detail — longer lists/checklists (4–6 rows), 14/28-day `grid` heatmaps, custom SVG bar/sparkline `graphic` charts, extra `metrics`, and `square` action pads.

---

## 5. Block Types

All 9 block types share the optional `sizes?: ('small' | 'medium' | 'large')[]` field.

### 5.1 `text`
```ts
{
  type: 'text';
  text: string;                         // Fallback text (max 120 chars)
  stateKey?: string;                    // Reads live string/number from `state[stateKey]` if present
  style?: 'display' | 'hero' | 'title' | 'body' | 'caption' | 'mono'; // 'display' = 34-38pt, 'hero' = 26-28pt, default 'body'
  tone?: 'primary' | 'muted' | 'accent' | 'success' | 'danger';
  sizes?: WidgetSize[];
}
```

### 5.2 `metrics`
Horizontal row of 1–3 key/value KPIs.
```ts
{
  type: 'metrics';
  items: Array<{
    label: string;                      // Short label (max 32 chars)
    value: string;                      // Fallback formatted value (max 32 chars)
    icon?: string;                      // Curated icon name or 24×24 SVG `d` path
    stateKey?: string;                  // Reads live value from `state[stateKey]`
    suffix?: string;                    // Appended to value (e.g. "/8", "%", "/s")
    tone?: 'primary' | 'muted' | 'accent' | 'success' | 'danger';
  }>;                                   // 1 to 3 items
  sizes?: WidgetSize[];
}
```

### 5.3 `progress`
Progress bar or circular ring.
```ts
{
  type: 'progress';
  value: number;                        // Current value (0..1 if `max` omitted, or 0..max)
  max?: number;                         // Optional denominator (e.g. 8, 100)
  stateKey?: string;                    // Reads live numeric `value` from `state[stateKey]`
  label?: string;                       // Optional caption beside/above bar (max 48 chars)
  style?: 'bar' | 'ring';               // default 'bar'
  sizes?: WidgetSize[];
}
```

### 5.4 `timer`
Live OS-ticked countdown, countup, or relative time display (no polling needed).
```ts
{
  type: 'timer';
  target?: string;                      // Static ISO-8601 timestamp
  stateKey?: string;                    // Reads live ISO-8601 timestamp from `state[stateKey]`
  fallback?: string;                    // Shown when `state[stateKey]` is empty/cleared (e.g. "25:00" or "Ready")
  mode: 'countdown' | 'countup' | 'relative';
  label?: string;                       // Optional caption (max 48 chars)
  size?: 'sm' | 'md' | 'lg';            // 'lg' = 28-30pt stacked above label (great for Small/countdowns); default 'md'
  sizes?: WidgetSize[];
}
```
> **Tip:** Combine `timer` (`stateKey: "endsAt"`, `fallback: "25:00"`) with `op: "set"` actions (`value: "$now+1500"` to start, `value: ""` to stop) to build interactive Pomodoro, stopwatch, baby feed, or time-tracker widgets that run directly on the Home Screen without opening the app.

### 5.5 `checklist`
Interactive rows toggled directly on the Home Screen (iOS 17+ App Intents / Android Glance ActionCallback).
```ts
{
  type: 'checklist';
  items: Array<{
    id: string;                         // Passed as `ev.actionId` on toggle
    label: string;                      // Row label (max 48 chars)
    checked: boolean;
  }>;                                   // 1 to 6 items
  sizes?: WidgetSize[];
}
```

### 5.6 `list`
Read-only structured rows with optional leading icon, secondary detail, and trailing badge.
```ts
{
  type: 'list';
  items: Array<{
    label: string;                      // Main text (max 48 chars)
    icon?: string;                      // Curated icon name or 24×24 SVG `d` path
    detail?: string;                    // Secondary text (max 48 chars)
    badge?: string;                     // Trailing pill/value (max 24 chars, e.g. "14:00", "3d", "€24")
  }>;                                   // 1 to 6 items
  sizes?: WidgetSize[];
}
```

### 5.7 `actions`
Interactive buttons in pill or square-tile layout.
```ts
{
  type: 'actions';
  shape?: 'pill' | 'square';            // default 'pill' (up to 3 pills, or up to 4 square tiles)
  items: Array<{
    id: string;                         // Passed as `ev.actionId`
    label: string;                      // Button label (max 24 chars)
    icon?: string;                      // Curated icon name or 24×24 SVG `d` path
    style?: 'primary' | 'secondary';    // default 'secondary'
    op: 'increment' | 'toggle' | 'cycle' | 'set' | 'open' | 'refresh';
    stateKey?: string;                  // Required for increment/toggle/cycle/set
    step?: number;                      // For increment (default 1; negative allowed)
    min?: number;                       // Optional lower clamp for increment
    max?: number;                       // Optional upper clamp for increment
    values?: string[];                  // Required for cycle (2..12 strings)
    value?: string | number | boolean;  // Required for set; supports "$now", "$now+900", "$now-60"
    url?: string;                       // Optional for `op: "open"`: external URL or app deep link
  }>;
  sizes?: WidgetSize[];
}
```

#### Action Operations (`op`)
- **`increment`**: Adds `step` to `state[stateKey]`, clamped to `[min, max]`. Runs in place on the Home Screen.
- **`toggle`**: Flips boolean `state[stateKey]` (or checklist/grid cell). Runs in place.
- **`cycle`**: Advances `state[stateKey]` to the next item in `values` (wrapping around). Runs in place.
- **`set`**: Sets `state[stateKey]` to `value`. Special `$now` tokens expand at tap time on the native side:
  - `"$now"` → current ISO-8601 timestamp
  - `"$now+1500"` → ISO-8601 timestamp 1500 seconds in the future
  - `"$now-300"` → ISO-8601 timestamp 300 seconds in the past
  - `""` → clears a `timer` back to its `fallback` text
- **`open`**:
  - Without `url`: launches Jones directly into the artifact (skipping the vault list) and delivers `{ op: 'open', actionId: item.id }` to `window.jones.widget.onAction` so the page can start a run, focus an input, or trigger an action immediately.
  - With `url`: opens that external URL or app deep link directly (`https://`, `http://`, `mailto:`, `tel:`, `sms:`, `geo:`, `jones://`, or custom app schemes like `shortcuts://...`, `spotify://...`; dangerous schemes like `javascript:`, `data:`, `file:`, `blob:` are rejected). Also supported on interactive `grid` cells. *(Note: on iOS Small widgets, WidgetKit routes taps to the widget's top-level link; per-button `Link`s work individually on iOS Medium/Large and all Android sizes.)*
- **`refresh`**: Immediately triggers the widget's `refresh` spec (`spec.refresh.url`) directly from the Home Screen without opening the app, bypassing the `intervalMinutes` cooldown and updating `spec.state` + `updatedAt` in place.

### 5.8 `grid`
Compact matrix of 2–14 columns (up to 49 cells) for habit heatmaps, activity calendars, mood pixels, or interactive square buttons.
```ts
{
  type: 'grid';
  columns: number;                      // 2 to 14 (e.g. 7 for week rows)
  label?: string;                       // Optional header caption (max 48 chars)
  square?: boolean;                     // Force 1:1 aspect ratio cells
  cells: Array<{
    id?: string;                        // Makes cell interactive when paired with `op`
    label?: string;                     // Short 1–4 char label inside cell (e.g. "M", "14")
    icon?: string;                      // Curated icon name or 24×24 SVG `d` path
    level?: number;                     // Heatmap intensity 0..4 (0 = empty, 4 = full accent)
    active?: boolean;                   // Highlighted state
    color?: string;                     // Optional "#RRGGBB" override for this cell
    op?: WidgetActionOp;                // Optional tap action (toggle/increment/cycle/set/open)
    stateKey?: string;
    step?: number;
    min?: number;
    max?: number;
    values?: string[];
    value?: string | number | boolean;
  }>;                                   // 1 to 49 cells
  sizes?: WidgetSize[];
}
```

### 5.9 `graphic`
Standalone vector emblem, status icon, or custom multi-path SVG graphic (e.g. sparkline, pixel pet face, weather symbol).
```ts
{
  type: 'graphic';
  icon?: string;                        // Curated icon name (or custom 24×24 SVG path)
  viewBox?: string;                     // "minX minY width height" (default "0 0 24 24")
  paths?: Array<{                       // Up to 8 SVG paths (max 600 chars per `d`)
    d: string;                          // Must start with M/m; standard SVG path commands
    fill?: string;                      // "accent" | "primary" | "muted" | "success" | "danger" | "none" | "#RRGGBB"
    stroke?: string;                    // Same paint keywords or "#RRGGBB"
    strokeWidth?: number;               // 0.5..8
  }>;
  size?: 'sm' | 'md' | 'lg';            // default 'md'
  tone?: 'primary' | 'muted' | 'accent' | 'success' | 'danger';
  label?: string;                       // Optional caption beside the graphic
  sizes?: WidgetSize[];
}
```

---

## 6. Curated Vector Icons & Emoji

Any `icon` property (`graphic`, `metrics`, `list`, `actions`, `grid`) accepts:
1. Any **curated vector icon name** below (rendered via SF Symbols on iOS and vector `PathParser` bitmaps on Android),
2. A **native emoji** (e.g. `"☀️"`, `"📰"`, `"🗺️"`, `"🎵"` — rendered as crisp platform color emoji), or
3. A compact 24×24 SVG `d` path string starting with `M`:

| Category | Names |
|---|---|
| Activity & Streaks | `flame`, `bolt`, `run`, `trophy`, `target`, `flag`, `star`, `sparkle` |
| Controls | `play`, `pause`, `refresh`, `plus`, `minus`, `check` |
| Time & Weather | `clock`, `calendar`, `bell`, `sun`, `moon`, `droplet` |
| Life & Objects | `heart`, `leaf`, `book`, `music`, `pill`, `coin`, `home`, `coffee`, `pin`, `lock`, `tag`, `grid` |

---

## 7. Scheduled Updates (`timeline`)

For predictable future states (world clocks, hourly weather forecasts, idle game coin accrual), include up to **24 future entries**:
```json
"timeline": [
  { "at": "2026-12-15T23:00:00.000Z", "blocks": [ ... ], "state": { ... } },
  { "at": "2026-12-16T00:00:00.000Z", "blocks": [ ... ] }
]
```
- Entries are sorted chronologically by `at`.
- iOS WidgetKit schedules each entry natively in `Timeline<ArtifactEntry>`.
- Android Glance resolves the latest entry with `at <= now` on each update.

---

## 8. Background Network Refresh (`refresh`)

Widgets that display live external data (weather, exchange rates, public APIs) can declare a read-only HTTPS JSON refresh spec:

```json
"refresh": {
  "url": "https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=temperature_2m,weather_code&daily=temperature_2m_max&timezone=auto&forecast_days=1",
  "intervalMinutes": 60,
  "extract": [
    { "stateKey": "temp", "path": "current.temperature_2m", "round": 0, "suffix": "°" },
    { "stateKey": "cond", "path": "current.weather_code", "map": { "0": "Clear", "61": "Rain", "*": "Cloudy" } },
    { "stateKey": "hi", "path": "daily.temperature_2m_max.0", "round": 0, "suffix": "°" }
  ]
}
```

### How It Runs
- **iOS:** Inside `ArtifactProvider.timeline(for:in:)`, WidgetKit fetches the URL when `intervalMinutes` has elapsed since `updatedAt`, updates `spec.state` + `updatedAt` in the shared App Group `widgets.json`, and schedules `.after(now + intervalMinutes)`.
- **Android:** `WidgetRefreshScheduler` registers a single network-constrained `WorkManager` periodic job (`PeriodicWorkRequest`) whenever at least one widget declares `refresh` (and cancels it when none do). `WidgetRefreshWorker` fetches due URLs, updates `widgets.json`, and redraws placed Glance widgets.
- **Offline fallback:** Combine `refresh` with `timeline` (as in `weather-now.html`) so the widget still advances smoothly if the device is offline.

### Extraction Mapping (`extract[]`)
- `stateKey`: Key in `spec.state` to update (referenced by `stateKey` on `text`, `metrics`, `progress`, or `timer` blocks).
- `path`: Dotted path into the JSON object/array (e.g. `"rates.USD"`, `"daily.temperature_2m_max.0"`).
- `round`: Optional decimal places (`0..4`) for numeric values.
- `prefix` / `suffix`: Optional strings (max 16 chars each) prepended/appended when formatting as text.
- `map`: Optional lookup table (up to 48 entries) mapping stringified/rounded values to display labels; `"*"` acts as the default fallback.

### Security & Resource Constraints
- **HTTPS only** (`https://`), max 500 chars, no embedded username/password.
- Rejects `localhost`, `.local`, `.internal`, `.localhost`, IPv6 literals, and private/loopback/link-local IPv4 ranges (`10.*`, `127.*`, `169.254.*`, `172.16–31.*`, `192.168.*`, `100.64–127.*`).
- Read-only `GET`, no cookies, no custom auth headers, no redirects on Android, 8-second timeout, 256 KB max response body.
- `intervalMinutes` is clamped to **`15`–`1440`** (default `60`). Actual refresh cadence is subject to OS battery and WidgetKit/WorkManager budgets.

---

## 9. Limits & Budgets

| Limit | Value |
|---|---|
| Total serialized spec size | **8 KB** (UTF-8; `parseArtifactWidgetSpec` trims tail `timeline` entries first, then tail `blocks`) |
| `blocks` | 12 max |
| `state` keys | 24 max |
| `timeline` entries | 24 max |
| `metrics.items` | 3 max |
| `checklist.items` / `list.items` | 6 max |
| `actions.items` | 3 max (`pill`) / 4 max (`square`) |
| `grid.cells` | 49 max (`columns`: 2–14) |
| `graphic.paths` | 8 max (600 chars per `d`) |
| `refresh.extract` | 12 mappings max |

---

### Lock Screen Families (iOS)

`ArtifactWidget` supports `accessoryCircular`, `accessoryRectangular`, and `accessoryInline` (showing the artifact's glyph + primary headline, metric, or title above the clock) automatically from the same spec.

### Summary widgets

An artifact without a widget of its own can still have one: **Publish summary widget** in Field Notes builds it from the artifact's saved `localStorage` data (`src/lib/storageWidget.ts`). It recognises lists and one-key-per-record data (`app:task:1`), `done` flags, `due` and other dates, `every` + `last` routines, `target` goals, habits kept by day, and numbers such as `best`, `score` and `streak`. Note text and anything that looks like a credential is left out. The widget is marked `auto` and is rewritten as the data changes, until the artifact publishes its own or someone saves an edit. With nothing recognised it shows the title and description.

## 10. Testing Widgets Locally

1. **Browser Widget Emulator:** Run `npm run examples:review -- --examples` (or `npm run examples:review` for the current review queue) and press **`w`** (or click **Widget**) to inspect any artifact's live widget across **Small / Medium / Large** sizes, test interactive taps & `onAction` round-trips, and edit the JSON live.
2. **In-App Preview:** Open any artifact's **Field Notes** (dossier) or **Inspect the code & data → Widget** tab in Jones to preview Small/Medium/Large layouts and inspect stored `localStorage` keys & schema.
3. **Reference Examples:** Browse `public/examples/` for real implementations:
   - Responsive heatmap + checklist: `habit-grid.html`
   - Live `$now` countdown + square buttons: `pomodoro-timer.html`, `baby-tracker.html`, `time-tracker.html`
   - Background HTTPS `refresh` + `timeline`: `weather-now.html`, `currency-rates.html`
   - Custom SVG `graphic`: `net-worth.html` (sparkline), `pixel-pet.html` (pet face)
   - `op: "open"` deep-link & URL buttons: `widget-links.html`, `tunnel-runner.html`, `workout-timer.html`, `running-log.html`
