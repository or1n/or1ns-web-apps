# Stack audit: web-apps, trays, hub, extension

Date: 2026-12-12, folder names updated 2026-12-13. Scope: every repo under `web-apps/`, the trays, BWatcher, the Chrome extension and the shared UI.
Method: read-only. Grep and excerpts of the source, the database schema (`hub/lib/db.mjs`), the guard and the check
baseline. No code was changed. Figures marked "approx." come from a quick grep; `node scripts/check.mjs` is the
authoritative count. Work that follows from this audit is tracked in [ROADMAP.md](ROADMAP.md).

**Status, end of 2026-12-12:** since the audit was written, these were done: raw HTML writes, type errors and lint warnings are all 0 and the check fails on any new one; Trusted Types is enforced; one port per suite (8770, 8780, 8790; every per-app port retired); API answers are gzip-compressed with ETag/304; big tables draw in chunks. Reiskas is now called Splitter. Everything else below is still a proposal for review.

**Short verdict.** The core follows good practice: one SQLite file with versioned migrations and bound parameters, one guard
(rate limits, robots, noindex, bot refusal), one CSP, loopback binding, a secret scan, and one shared UI layer. It is **not
"best practice everywhere" yet**. The largest gaps are: the hub has no authentication, and it accepts writes from third-party
origins; there is a stale second copy of the database; and several API routes return whole rows (`SELECT *`).
(Update 2026-12-12: type errors, lint warnings and raw HTML writes are all 0 now, and Trusted Types is enforced.)

---

## 1. Inventory

| Part | Path | Git repo | Suite | Port | Languages and libraries |
| --- | --- | --- | --- | --- | --- |
| Root tooling | `web-apps/` (`scripts/`, `biome.json`, `jsconfig.json`) | root | all | – | Node 26 ESM; dev only: TypeScript 7.0 (JSDoc check), Biome 2.6, lit-html 3.3 |
| Shared UI and server kit | `shared/` | `shared` | all | – | CSS (tokens, layers), ESM `js/*.mjs`, `node/*.mjs`, vendored lit-html (`vendor/`) |
| MSClassic Hub | `msclassic/apps/hub` | `hub` | msclassic | 8770 | Node 26 `node:http`, `node:sqlite` (Database), pure-ESM formulas with `*.test.mjs` |
| Wiki / Data pages | `hub/web` | `hub` | msclassic | 8770 `/hub/` | ESM + lit-html via `shared/js/view.mjs` |
| Sin Builder | `msclassic/apps/sin-builder` | `sin-funding` | msclassic | 8770 `/sin-builder/` | ESM, partly lit-html |
| Scroll Lab | `msclassic/apps/scroll-lab` | `scroll-lab` | msclassic | 8770 `/scroll-lab/` | ESM + lit-html |
| Market (Compass) | `msclassic/apps/market` | `market-compass` | msclassic | 8770 `/compass/` | ESM + lit-html |
| Potion Market | `msclassic/apps/potion-market` | root | msclassic | 8770 `/potions/` only (8765 retired) | ESM, `server.mjs` mounted by the hub |
| NX Portfolio | `msclassic/apps/nx-portfolio` | root | msclassic | 8770 `/nx-portfolio/` only (8766 retired) | ESM, `server.mjs` mounted by the hub |
| Chrome extension | `msclassic/apps/chrome-extensions/msclassic-market` | root | msclassic | – | MV3 plain JS (`content.js` 2130 lines, `background.js` 173) |
| BWatcher (buff overlay) | `msclassic/apps/buff-watch/BWatcher` | root | msclassic | – | C# WinUI 3 (.NET), MVVM (`ViewModels/`, `Services/`) |
| Tray program | `shared/tray` + `msclassic/apps/tray`, `personal/tray`, `monoframe/tray` (configs) | root | per suite | – | C# WinUI 3 (`TrayHost.cs`, `ServerRunner.cs`, `NativeMenu.cs`) |
| Planner | `personal/planner` | not in git | personal | 8780 | ESM, own server, PWA manifest |
| Resume, Invoices | `personal/resume`, `personal/invoices` | own repos | personal | 8780 `/resume/`, `/invoices/` | ESM |
| Splitter | `personal/splitter` | not in git | personal | 8780 `/splitter/` | ESM |
| Monoframe | `monoframe/` | root | monoframe | 8790 | ESM, own `server.mjs` |
| App Inventory | `personal/app-inventory` | own repo | personal | 8780 `/app-inventory/` | ESM + PowerShell collector |

**Naming.** Folders and files are kebab-case; modules are `.mjs` with tests next to them (`x.mjs` / `x.test.mjs`);
routes are named `routes-<area>.mjs`; each app has `VERSION`, `README.md` and `Start <App>.cmd`. Exceptions: `sin-funding`
is shown as "Sin Builder", `market-compass` as "Market", `cash-portfolio` as "NX Portfolio", and the potions folder starts
"Pot Checker". These four mismatches between ids, folders and titles cost lookups: an agent searching for "Sin Builder"
does not find the folder.

## 2. Migration status

Legend: ✅ done · ◐ partial · ✗ not started · – not applicable.

| Part | lit-html (`view.mjs`) | Served by hub 8770 | Central logging | `guard.mjs` shield |
| --- | --- | --- | --- | --- |
| Hub web (Wiki, Data) | ✅ | ✅ | ✅ (`logDir: data/logs`, `/api/ext-log`) | ✅ (hub server) |
| Scroll Lab | ✅ | ✅ | ✅ via hub | ✅ via hub |
| Market (Compass) | ✅ | ✅ | ✅ via hub | ✅ via hub |
| Sin Builder | ✅ | ✅ | ✅ via hub | ✅ via hub |
| NX Portfolio | ✅ | ✅ (`/nx-portfolio/` on 8770 only) | ◐ own log | ✅ |
| Potion Market | ✅ | ✅ (`/potions/` on 8770 only) | ◐ own log | ✅ |
| Planner, Resume, Invoices, Splitter | ✅ (0 raw writes) | – (personal suite, 8780) | ◐ tray log per server | ✅ |
| Monoframe | ✅ (0 raw writes, scanned) | – (8790) | ◐ | ✅ via suite server |
| App Inventory | ✅ | – | ◐ | ✅ |
| Extension | – (no page UI except an in-page panel) | – | ✅ (`/api/ext-log`) | – |
| Trays, BWatcher | – | – | ✅ `%LOCALAPPDATA%\<Suite>Tray\logs` | – |

The ratchet (`scripts/check-baseline.json`) now stands at **0 raw HTML writes** (lit-migration finished 2026-12-12), 0 type errors and 0 lint warnings (fixed 2026-12-12); any new one fails the check. The raw-HTML scan covers `shared`, `msclassic`, `personal`, `work`, `dev` and `monoframe`.

## 3. Best-practice check

Every control has an ID and one status word, the same words as `docs/ROADMAP.md`: `verified` (a named test, check or live probe
proves it), `done_unverified` (code exists, nothing proves it yet), `proposed` (not built; the roadmap step is named),
`accepted_risk`. Quote the ID (for example SEC-07) in commits, issues and reviews. Checked 2026-12-13.

### 3.1 Security

| ID | Control | Status | Evidence |
| --- | --- | --- | --- |
| SEC-01 | Bind to loopback | verified | hub and suites bind `host` from `shared/apps.json` (127.0.0.1) via `shared/node/suites.mjs` |
| SEC-02 | Content Security Policy | verified | `shared/node/guard.mjs` `csp` (`default-src 'self'`, `script-src 'self'`); extension manifest `script-src 'self'; object-src 'none'` |
| SEC-03 | Trusted Types | verified | `require-trusted-types-for 'script'` with only the `lit-html` policy; `check.mjs` ratchet `rawHtmlWrites` = 0 |
| SEC-04 | No inline styles in the CSP | proposed | `style-src 'unsafe-inline'` is still allowed (roadmap B7) |
| SEC-05 | Parameterised SQL values | verified | every value is bound with `?`; remaining `${}` in SQL are placeholder lists, constant fragments and a clamped `LIMIT` |
| SEC-06 | Safe SQL identifiers | verified | `hub/lib/sql.mjs` `safeIdent()` with an allow-list from the schema; test `lib/sql.test.mjs` (A4) |
| SEC-07 | Rate limits | done_unverified | token bucket in `shared/node/guard.mjs` (page 80/240 a minute, api 40/90, writeApi 10/20, 5 strikes = 30 min block); loopback is never limited. No test covers the buckets yet |
| SEC-08 | Scraper and AI-crawler block | verified | `robots.txt` disallows all, `X-Robots-Tag`, empty user agents refused, 41 blocked agents incl. GPTBot, ClaudeBot, CCBot, Google-Extended, PerplexityBot, Bytespider (A6) |
| SEC-09 | Outbound politeness | done_unverified | extension asks `/api/pace` per host and backs off on 429; table `rate_limits` records each 429 |
| SEC-10 | No secrets in git | verified | `scripts/secret-scan.mjs` (+ test) in `check.mjs` and in every release, `--skip-check` included |
| SEC-11 | Response headers | verified | `Permissions-Policy` all off except `display-capture=(self)`, `Referrer-Policy: same-origin`, `CORP: same-site`, `COOP`, `nosniff`, no `Server`/`X-Powered-By`, HSTS over HTTPS only; live probe 2026-12-13 (A6) |
| SEC-12 | Serve only page files | verified | `servable()` allow-list in `shared/node/http.mjs`, used by the hub, Potions, Monoframe and the shared file server; live probe: `/data/msclassic.db`, `*.md` and `server.mjs` give 404/403 (A7) |
| SEC-13 | Development tools local only | verified | `/__build`, `/api/coverage`, `/api/coverage-of`, `/api/scan-plan` answer only on this PC or with `MSC_DEV=1` (A7) |
| SEC-14 | Errors leak nothing | verified | every 4xx/5xx is RFC 9457 `problem+json` with `request_id` and no stack or path (`shared/node/http.mjs` `problem()`, test `http.test.mjs`, A9) |
| SEC-15 | Write origin check | verified | `writeRefusal` blocks cross-site writes; hub `allowedOrigin` takes the extension's sites, the three suite origins only (not any local port) and extensions (pinned by `MSC_EXTENSION_IDS` when set); a foreign local origin's POST gets 403 (checked 2026-12-13) |
| SEC-16 | Authentication | proposed | the hub has no token; loopback binding is the only barrier. Needed before the NAS move (B1 `AUTH_MODE`, B2 ingest token) |
| SEC-17 | Extension message proxy | done_unverified | `background.js` relays only this extension's messages, known GET/POST/DELETE paths, bodies up to 8 MB; per-path body schemas and the ingest token still open (B2) |
| SEC-18 | Input validation | done_unverified | bodies go through `shared/node/schema.mjs` with size limits; not every route has a schema yet |
| SEC-19 | Output DTOs | proposed | 18 `SELECT *` left (ratchet `selectStar`, may only go down); replaced by field groups in B3 |
| SEC-20 | HTML injection | verified | lit-html escapes by default; ratchet `rawHtmlWrites` = 0 in every folder |
| SEC-21 | Hard-coded hosts | verified | ratchet `hostUrls` 0; every address comes from `shared/apps.json` (B1) |

### 3.2 Back end

| ID | Control | Status | Evidence |
| --- | --- | --- | --- |
| BE-01 | Runtime | verified | Node 26.15.0 (`.nvmrc`, `engines >=26.15.0`); no npm runtime dependencies (`node:http`, `node:sqlite`) |
| BE-02 | SQLite without the WAL-reset bug | verified | SQLite 3.54.1; the hub refuses anything below 3.51.3 (test `lib/db-version.test.mjs`, A1) |
| BE-03 | Settings on every connection | verified | `applyPragmas()`: WAL, `synchronous=FULL`, `busy_timeout=5000`, `foreign_keys`, `trusted_schema=OFF`, `temp_store=MEMORY`; `PRAGMA optimize` after migrations and daily (A2) |
| BE-04 | One database only | verified | the hub refuses to start when a second `msclassic.db` is inside web-apps (test `lib/db-stray.test.mjs`, A3) |
| BE-05 | Transactional migrations | verified | `PRAGMA user_version`, each step in a transaction (`lib/db.mjs` `openDb`) |
| BE-06 | Maths is pure and tested | verified | `formulas/**/*.test.mjs` in `check.mjs` |
| BE-07 | One server per suite | verified | 8770 MSClassic (Potions and NX mounted, 8765/8766 retired), 8780 Personal, 8790 Monoframe |
| BE-11 | Logs, health and doctor | done_unverified | JSON log lines with service, version, request_id, route, status, duration, redacted; hub `/health` and `/ready`; `doctor.mjs --json` with ids and `unknown` (B4) |
| BE-08 | Small route files | proposed | `routes-data.mjs` 526 lines, `routes-market.mjs` 500, with long lines mixing SQL and logic |
| BE-09 | Backups proven by a restore test | proposed | roadmap B5 |
| BE-10 | Health and readiness | done_unverified | `/health` answers `{ ok }` without paths; `/ready` and the doctor JSON come in B4 |

### 3.3 Front end and process

| ID | Control | Status | Evidence |
| --- | --- | --- | --- |
| FE-01 | One design system and shell | done_unverified | `shared/design/ui.css` bundle, tokens, themes; `shared/js/shell.mjs` |
| FE-02 | One register of UI parts | done_unverified | `shared/UI-DATABASE.md` |
| FE-03 | Every app on the shell parts | proposed | not all apps use them yet (see §2) |
| PR-01 | Checks before every release | verified | `scripts/check.mjs` (tests, types, lint, raw HTML, `selectStar`, `hostUrls`, secrets); `--skip-check` needs a full pass from the last hour (A8, A10) |
| PR-02 | Ratchets only go down | verified | `scripts/check-baseline.json`: type errors 0, lint warnings 0, raw HTML writes 0, `selectStar` 18, `hostUrls` 45 (A11) |

## 4. Page speed and efficiency

| Part | Notes |
| --- | --- |
| Hub apps | No bundler and no framework runtime; lit-html is about 7 kB gzip. Pages share one CSS bundle and the browser caches it across apps on the same origin (8770). The live-reload build token (`/__build`) costs one small request per poll |
| Heavy endpoints | `/api/items?limit=20000` with `SELECT *` sends every column for thousands of items. It is the largest payload and is not paged. The DB is 134 MB; the indexes cover item+time and item+price lookups |
| Extension | `content.js` (2130 lines) is injected at `document_start` on 7 sites and on all of `127.0.0.1/*` and `localhost/*`, so it is parsed on every local app page |
| Separate servers (8780, 8790; 8765 and 8766 retired 2026-12-12) | Each one is its own cache origin, so the shared CSS and JS download again per port |
| Trays, BWatcher | Native WinUI 3; small footprint |

## 5. Token cost to change, push, audit and debug

Rough estimates for an LLM agent. **L** = low (under 10k tokens), **M** = medium (10–40k), **H** = high (over 40k).

| Part | Change | Push | Audit | Debug | Why |
| --- | --- | --- | --- | --- | --- |
| Formulas | L | L | L | L | small pure modules with a test next to each, mapped in `MAP.md` |
| Shared UI part | L–M | L | M | M | one file, but every app uses it, so a change needs checking everywhere (`UI-DATABASE.md` lists the users) |
| Hub routes | M–H | L | H | M | 500-line files with very long lines; grep finds a route, then the excerpt is wide |
| Database | M | L | M | M | one schema file; but `items` has columns added across 12 migrations, and side tables (`worn`, `megaphone`, `item_aliases`) are created in other files |
| Extension `content.js` | H | M (reload, version bump) | H | H | one 2130-line file with many site handlers |
| Sin Builder, NX, Potions | M–H | L | M | M | not fully migrated; mixed render styles |
| Trays, BWatcher (C#) | M | M (`publish.ps1`) | M | M | build step; logs per suite |
| Push in general | L | – | – | – | `scripts/release.mjs` runs the checks, bumps the version, tags and commits in one call |

## 6. Data layer

### 6.1 Databases
- **Live:** `msclassic/apps/hub/data/msclassic.db` (134 MB, WAL, updated today).
- **Duplicate (done 2026-12-13):** the stale `msclassic/data` copy was moved to `web-apps/archive/2026-12-13/msclassic/data` (ignored by git). The hub database is `msclassic/apps/hub/data/msclassic.db` only.
- User data: `work-files/userdata/<Suite>/<app>` (`MSClassicSuite/hub-user`, `nx-portfolio`; `PersonalSuite/planner|invoices|splitter|resume`; `Monoframe`). `_archive/` holds three older copies.

### 6.2 Tables (live DB)

| Table | Key | Holds |
| --- | --- | --- |
| `items` | `id` | name, category, subtype, crate, usual, favorite, source, last_scanned, lowest, listings, site_category, site_sub, icon_url, icon_source, **level**, game_id, meowdb_id, **job** (class) |
| `item_facts` | (item_id, key) | free key/value facts per item (requirements such as `req_level`, notes) |
| `item_stats` | (**name_key**, stat, source) | stats and clean ranges per stat and source (card, workbook) |
| `scans` → `listings` | scan id → listing id | one scan of an item; each listing: price, qty, slots, max_slots, stats_json, sold, confirmed, listed_at, stock, vs_fm, channel, room, shop, shop_title, map_name, was |
| `sales` | UNIQUE(item_id, sig) | each sale seen: price, qty, shop, channel, room, map, stats_json, sold_at |
| `market_snapshots` | id, index item+time | daily listed/low/p25/median/high/sold/volume per item |
| `price_points` | id | list-page prices per source (usual, listed, sold, trend) with context_json |
| `sold_points` | UNIQUE(item_id, source, day) | sold history per day |
| `daily_prices` | (item_id, day, source) | meowdb price-over-time median/low/high/n |
| `worn` (in `lib/classicrank.mjs`) | (game_id, world, win, day) | wearers, rank, female_pct, change |
| `megaphone`, `item_aliases` (in other libs) | – | megaphone posts, name aliases |
| `external_ids` | (source, ext_id) | ids from other sites |
| `cards` | item_id | raw item card JSON |
| `jobs` | id | extension job queue |
| `prefs`, `rules`, `sources`, `captures`, `rate_limits`, `meso_prices`, `market_notes`, `listing_flags` | – | settings, rules, source terms/robots, capture log, 429 log, meso price, notes, flagged listings |

### 6.3 Where each item parameter lives

| Parameter | Stored in | Keyed by | Note |
| --- | --- | --- | --- |
| level | `items.level` | item id | ✅ |
| requirements | `item_facts` (`req_level`, …) and `cards.json` | item id | ◐ two places; `cards.json` holds the raw card |
| stats | `item_stats`; per listing in `listings.stats_json`, per sale in `sales.stats_json` | **name_key**, not item id | ◐ joins by name: renames and aliases can split one item |
| clean stat ranges | `item_stats` (per stat, per source) | name_key | ◐ same as above |
| usable scrolls | derived (`lib/scroll-usage.mjs`, `formulas/scroll`) from catalog and category | – | ✅ not stored twice |
| listings | `scans` + `listings`, summarised into `items.lowest` / `items.listings` and `market_snapshots` | item id | ◐ the summary columns copy the data and can drift |
| history | `sales`, `sold_points`, `daily_prices`, `market_snapshots`, `price_points` | item id | ◐ five overlapping series, each with a different source |
| class | `items.job` | item id | ✅ (backfilled from `price_points.context_json`) |
| gender | `worn.female_pct` | **game_id** | ◐ keyed by game id, not item id |
| worn count | `worn.wearers` | game_id | ◐ |
| sold count | `sales` rows, `market_snapshots.sold`, `listings.sold` | item id | ◐ three places |
| listed count | `items.listings`, `scans.listing_count`, `market_snapshots.listed` | item id | ◐ three places |
| market cap | not stored; computed in the formulas | – | ✅ |
| potential | not stored; computed | – | ✅ |

**Duplicates to note:** listed/sold counts in three places; history in five series; and stats keyed by name while everything else is keyed by item id (worn data by game id).

### 6.4 Does the extension write to the right item?
- Listings, sales and price points are sent with the cozy.markets item id and written by `item_id`. ✅
- Stats and cards resolve by name → `name_key`. This is correct only while names match; `item_aliases` and `lib/item-index.mjs` (merge) repair splits afterwards. ◐
- Worn and gender (ClassicRank) are written by `game_id` and joined through `items.game_id`. Items without a `game_id` get no data. ◐
- meowdb captures are forwarded page JSON (`/api/meowdb/api-capture`). The hub files them per world; there is no schema check on the incoming JSON. ◐
- Not verified at runtime: this audit did not replay a capture.

### 6.5 Does the hub send apps only what they need?
- ✗ `/api/items`, `/api/items/:id` and the latest scan use `SELECT *`.
- ✅ `routes-market.mjs:298` and `routes-api.mjs:53` select named columns.
- No `fields=` projection parameter exists.

## 7. Data flow

```mermaid
flowchart LR
  subgraph Sites
    CZ[cozy.markets] ; MW[meowdb.com] ; MSW[meso.watch] ; CR[classicrank.com] ; KG[kerning.gg / msclassicfashion] ; G2[g2g.com]
  end
  subgraph Extension[Chrome extension MV3]
    CS[content.js + site scripts] --> BG[background.js proxy /api/*]
  end
  Sites --> CS
  BG -->|JSON POST, pace| HUB[Hub 127.0.0.1:8770 guard + routes-*]
  HUB --> DB[(hub/data/msclassic.db SQLite WAL)]
  HUB --> FS[hub/data/* json, icons, logs]
  DB --> LIB[lib/ reports] --> F[formulas/ maths]
  F --> API[/api/* JSON]
  API --> APPS[Wiki · Sin Builder · Scroll Lab · Market · Potions · NX]
  APPS -->|jobs: getNewData| HUB -->|jobs table| BG
```

```mermaid
flowchart LR
  APP[any app page] -->|localStorage| CSJS[shared/js/central-store.mjs]
  CSJS -->|/api/prefs| HUB[Hub] --> UD[(userdata/MSClassicSuite/hub-user)]
  TRAY[Tray per suite] -->|starts, restarts| SRV[suite servers 8770 8780 8790]
  SRV --> LOGS[%LOCALAPPDATA%/SuiteTray/logs]
  BW[BWatcher WinUI 3] -->|buff state| HUB
```

## 8. File and storage reference

```text
web-apps/
├─ scripts/            check.mjs (in: repo → out: ok/FAIL, ratchet) · release.mjs (checks → version, tag, commit, push)
│                      secret-scan.mjs · doctor.mjs · sync.mjs · check-baseline.json
├─ shared/             design/*.css · js/*.mjs (view.mjs = lit-html) · node/{guard,http,userdir,versioned-json}.mjs
│                      apps.json (in: app list → out: menus) · security.json (in: limits → guard) · tray/ (C#)
├─ msclassic/
│  ├─ apps/hub/        server.mjs · routes-*.mjs (in: HTTP/JSON → out: JSON) · lib/ (db → reports) · formulas/ (pure maths)
│  │  └─ data/         msclassic.db (live) · logs/ · icons/ · catalog/ · knowledge/ · backups/
│  ├─ apps/chrome-extensions/msclassic-market   (in: site pages → out: POST hub /api/*)
│  ├─ apps/buff-watch/BWatcher                      (in: screen/buffs → out: overlay, hub)
│  ├─ apps/{sin-builder,scroll-lab,market,potion-market,nx-portfolio}   (in: /api, /formulas → out: pages)
│  ├─ apps/tray        config.json, state.json, logs/
│  └─ data/            STALE copy of hub data incl. msclassic.db (2026-12-04)
├─ personal/ {planner, resume, invoices, splitter, app-inventory, tray}   (8780, each its own repo)
└─ monoframe/                                     (8790)
work-files/userdata/<Suite>/<app>                 user data (in/out: app servers via shared/node/userdir.mjs)
%LOCALAPPDATA%/<Suite>Tray/logs                   server logs per tray
```

## 9. UI/UX for data-heavy views

Dense tools (market scanner, portfolio, labs, trackers) need the following. Each item should be a shared part in `UI-DATABASE.md`, not something each app builds for itself.

| Need | State | Gap |
| --- | --- | --- |
| Fast first paint, progressive loading | ◐ `skeleton.mjs`, `loading.mjs` exist | not used on every page |
| Large tables: paging or virtual scroll | ✗ | `sort-table` renders every row; with the 20,000-item call this is the slowest path |
| Instant client filter and sort | ✅ `table-math.mjs` | works only on the rows already fetched |
| Loading, empty and error states | ◐ | no shared empty or error part; each app writes its own text |
| Non-blocking feedback | ✅ toasts, `feedback.mjs` | – |
| Stale-data indicator (last scan and sync time) | ◐ `source-bar.mjs` | not on every price view |
| Keyboard navigation and shortcuts | ◐ | focus order not checked; no shortcut list |
| Contrast and focus rings | ◐ tokens have both themes | no automated contrast or a11y check in `check.mjs` |
| Saved preferences | ✅ `central-store.mjs` → `/api/prefs` | – |

## 10. Improvements, ranked by impact

### Now: security and data integrity
1. **Give the hub a write token.**
   - Generate a random token per install and store it in AppData with a user-only ACL. On Windows that means `icacls`; `chmod 0600` has no effect there.
   - Require an `X-Hub-Token` header on every POST, PUT, PATCH and DELETE, and refuse writes without it even from `127.0.0.1`.
   - The extension gets the token once and keeps it in `chrome.storage.session`, because MV3 workers do not keep memory. Hub pages get it from a same-origin bootstrap.
   - A custom header also forces a CORS preflight, which closes simple cross-site form POSTs.
2. **Narrow the hub's attack surface.**
   - Allow only this extension's own id (not every `chrome-extension://`) and only the suite ports. Drop `henesys.gg`, which has no matching host permission.
   - Refuse writes whose `Sec-Fetch-Site` is not `same-origin` or `none`, unless they come from the extension.
   - Give `background.js` an allow-list of path and method pairs instead of passing any `/api/*`.
3. **Keep one database.**
   - Archive `msclassic/data/msclassic.db` and its stale folders.
   - Set the DB path in one config.
   - Make the hub fail loudly at start-up if a second `msclassic.db` exists under `web-apps/`.
4. **Validate input and shape output.**
   - Give every write route a small schema with type, range, enum and maximum size, including the forwarded meowdb and meso.watch JSON.
   - Put rejected payloads in a quarantine file instead of the DB.
   - Replace `SELECT *` with named columns per consumer, or a `fields=` allow-list.
   - Page every list: a default limit, a hard cap and a cursor.
5. **Back up and test restores.**
   - Take a scheduled `VACUUM INTO` copy of the 134 MB DB with rotation in `data/backups/`.
   - Add a test that restores the newest copy and runs `PRAGMA integrity_check`.
   - Prune or roll up old `listings`, `price_points` and `captures` rows on a fixed retention.
6. **Redact logs.** `/api/ext-log` and server logs take page data. Strip tokens, cookies and query strings before writing, and cap the size per line and per file.

### Next: data model, architecture and UX
7. **Use canonical ids and record lineage.**
   - Key `item_stats` and `worn` by `item_id`, keeping `name_key` and `game_id` as indexed alias lookups.
   - Keep raw observations (`listings`, `sales`, `daily_prices`) as append-only logs.
   - Mark every summary (`items.lowest`, `items.listings`, `market_snapshots`) as a derived cache that can be rebuilt by one function.
   - Add a "source of truth" column to §6.3 for each metric.
8. **Pick one source per count.** Derive the listed and sold counts from the rollup, and let all apps read only that.
9. **Use one origin.** Done for MSClassic (2026-12-12): Potions and NX are served only through the hub; 8765 and 8766 are retired. Consider putting the personal suite behind one server as well.
10. **Split large files.**
    - Split `content.js` per site, and inject each part only on its own site and only at `127.0.0.1:8770`.
    - Split `routes-data.mjs` and `routes-market.mjs` into short-line modules.
11. **Finish lit-html and the ratchet.**
    - Raw HTML writes are 0 (done), and `monoframe` is in the scan (done).
    - Then move dynamic styles to classes and custom properties and remove `style-src 'unsafe-inline'`.
    - Type errors and lint warnings are 0 (done 2026-12-12).
12. **UX for data-heavy views (§9).**
    - Add a shared paged or virtual table (partly done: `tableView` draws big tables in chunks), shared empty and error states, a stale-data badge on every price view, and a keyboard shortcut sheet.
    - Add an a11y and contrast check to `check.mjs`.
13. **Set performance budgets.** Set a maximum JSON size per endpoint and a maximum time to first paint per page, and check both in `doctor.mjs` so regressions fail the check.
14. **Put every suite in git.** Track `personal/`, `work/` and `dev/` with `.gitignore` rules that keep user data and invoices out, and run `secret-scan.mjs` on all of them.

### Later: hygiene
15. **Check the supply chain.** Pin the vendored lit-html by hash and check it in `vendor-update.mjs`. Sign or hash the tray and BWatcher builds that `publish.ps1` produces.
16. **Add health and observability.** Add one `/api/health` per server (version, DB size, last write, queue length) and have the tray show it. `doctor.mjs` already covers half of this.
17. **Rename for findability (done 2026-12-13):** folders are now `sin-builder`, `market`, `potion-market`, `nx-portfolio` and `buff-watch`; only the submodule names in `.gitmodules` keep the old names.

## 11. Hosting target: Synology NAS, one domain per suite

**Today:** everything runs on `127.0.0.1`, and loopback is the only security boundary.

**Target:** the Synology NAS serves each suite under its own registered domain:

| Suite | Domain (placeholder) | Apps | Audience |
| --- | --- | --- | --- |
| MSClassic | `msclassic.<tld>` | hub, Wiki, Sin Builder, Scroll Lab, Market, Potions, NX, Buff Watch | you, maybe friends later |
| Personal | `personal.<tld>` | Planner, Resume, Invoices, Splitter | you only (private data) |
| Monoframe | `monoframe.<tld>` | Monoframe | public or you |

Every rule below holds locally too, so the code that runs on `127.0.0.1` today is the code that runs on the NAS later.

### 11.1 What breaks when the apps leave loopback
- **76 hard-coded `127.0.0.1:87xx` URLs in 40 files.** The largest groups are in `shared/apps.json` (13), `msclassic/apps/tray/config.json` (6), `nx-portfolio/js/app.js` (7), `shared/js/suite-bar.mjs` (4) and `sin-builder/js/app/main.mjs` (4). The rest are spread across the extension (manifest, `background.js`, `content.js`, `ids.js`, `g2g.js`), BWatcher (`HubClient.cs`, `AlertOverlay.cs`, `MainViewModel.cs`), the CSP in `shared/node/http.mjs` and `guard.mjs`, and the READMEs.
- **"The host is never rate-limited" depends on loopback.** Behind a reverse proxy, every request arrives from the proxy, so either everyone is exempt or nobody is. `security.json` → `trustProxy` must list the proxy, and the guard must read `X-Forwarded-For` only from it.
- **No login.** On a domain, the write token from §10.1 is not enough. The Personal suite (invoices, CV, planner) needs real authentication before it is reachable from the internet.
- **`allowedOrigin` and the CSP** list `127.0.0.1` origins, so they would refuse the real domains.
- **Cross-suite shared settings** (`central-store.mjs`, "suite keys shared") rely on one origin per machine. With three domains, each suite gets its own storage and cookies, which is good isolation, but anything meant to be shared across suites needs an explicit API.
- **Ports in URLs** (8765, 8766, 8770, 8780, 8790) are replaced by one HTTPS origin per suite. The paths (`/compass/`, `/potions/`) stay, which is another reason to fold Potions and NX into the hub (§10.9).
- **The extension** has `host_permissions` for `127.0.0.1:8770` only. It sends scraped data straight from your browser. That stays the same, but the target becomes the MSClassic domain over HTTPS.
- **The trays** start the servers on Windows. On the NAS, Container Manager does that job instead, and the trays become optional for local development.

### 11.2 Design so that one codebase runs on both
1. **One config per suite, set through the environment:**
   - `PUBLIC_ORIGIN` (`http://127.0.0.1:8770` locally, `https://msclassic.<tld>` on the NAS)
   - `HOST` (`127.0.0.1` locally, `0.0.0.0` inside a container)
   - `PORT`, `DATA_DIR`, `USERDATA_DIR`, `TRUST_PROXY`, `AUTH_MODE` (`none-loopback` | `token` | `login`)

   Servers read only this config; no file hard-codes a host.
2. **Relative URLs in browser code.** Pages call `/api/...` on their own origin. Links between suites come from `apps.json`, which stores the origin per suite, filled from the config at start-up and served as `/apps.json`.
3. **Build CSP and `allowedOrigin` from `PUBLIC_ORIGIN`.** The lists are generated from the config, not written out by hand.
4. **Give the extension a configurable hub.** A hub URL set in the extension options (default `http://127.0.0.1:8770`) and kept in `chrome.storage.sync`. The manifest adds `https://msclassic.<tld>/*`, or uses `optional_host_permissions` so the domain can be granted later without a new release.
5. **Give BWatcher and the trays a hub URL setting** in `config.json`, never a constant in code.
6. **Make auth a layer in `shared/node/`:**
   - `none-loopback` locally (today's behaviour, refused if the server is not bound to loopback).
   - `login` on the NAS: a session cookie with `Secure`, `HttpOnly`, `SameSite=Lax` and a cookie scoped to one suite's domain, password hashes with scrypt or argon2, and lockout through the existing guard strikes.
   - The extension uses a long random API token per device, which can be revoked.
   - A server that is bound to a non-loopback address with `AUTH_MODE=none-loopback` must refuse to start.
7. **TLS and the proxy live at the edge:**
   - The DSM reverse proxy, or Traefik or Caddy in Container Manager, terminates HTTPS with Let's Encrypt.
   - Add HSTS, and redirect HTTP to HTTPS.
   - The apps stay plain HTTP inside the NAS network only.
8. **Container layout:** one container per suite, each running `node:22-alpine` as a non-root user with a read-only code mount. The NAS shares mount as `/data` (DB, catalog) and `/userdata` (`<Suite>/<app>`). There are no npm runtime dependencies, so the images stay small.
9. **Backups:** Hyper Backup of `/data` and `/userdata`, plus the `VACUUM INTO` copies from §10.5. SQLite WAL needs the DB on a local NAS volume, not an SMB share opened from Windows. Never let the Windows PC and the NAS write the same `msclassic.db`.
10. **Exposure per suite:**
    - Monoframe can be public.
    - MSClassic should sit behind a login, with public read-only pages only if you want them.
    - Personal will be public on its domain: login with TOTP, lockout and DSM firewall rules by country and IP. A VPN or Tailscale is an extra layer on top.
    - Turn on DSM auto-block and two-factor sign-in for DSM itself.
11. **Scraping politeness and robots** stay as they are. Monoframe may want to be indexed, so the "disallow all" `robots.txt` and the `noindex` header become a per-suite setting.
12. **Logs:** write to stdout as well as to files, so Container Manager shows them. The tray log paths stay the local fallback.

### 11.3 Public internet: treat 127.0.0.1 as the production server

The NAS will be reachable from the internet through the registered domains. From now on, the local setup is a **simulated public server**. Code as if every request comes from a stranger, even on `127.0.0.1`:

- No route may trust loopback for auth. The `none-loopback` mode is for development only. CI and the NAS run `login`, and a local run with `AUTH_MODE=login` must work the same as the NAS.
- **All data stays on the server.** The database, catalog, workbook and research files never reach the browser in bulk. Pages ask for a computed answer, not the raw rows.
- Every response is built for one view and one user, and nothing is shipped "in case".
- Personal is public too, so it needs login with two-factor (TOTP), per-account lockout, and a session timeout. Reaching it through a VPN or Tailscale stays an option on top, not a substitute.

### 11.4 Show as little as possible: anti-scraping, bots, AI agents and DOM extraction

**The honest limit:** whatever a page displays, a logged-in user (or their browser agent) can read. You can therefore protect neither what the user sees nor what an authorised user scrapes slowly. What you can do is:
- make sure nothing beyond the visible view reaches the browser,
- make sure nothing at all reaches anyone who is not logged in,
- make bulk extraction slow, visible and costly.

**Currently exposed (findings):**
- **The browser imports the maths from `/formulas/...`** (MAP.md, "Browser apps import maths from /formulas"). Anyone can read the algorithms, weights and fences in plain source. This is the single biggest exposure of your own work.
- `/api/items?limit=20000` with `SELECT *` hands out the whole item table in one request.
- `/data/icons/...`, `/shared/...` and the app folders are static and readable without a login.
- The source is readable and full of comments: there are no source maps, but none are needed, because the shipped files *are* the source.
- `README.md` and `.md` files are served (`.md` has a MIME type in `server.mjs`).
- `/__build`, `/api/coverage`, `/api/scan-plan` and the log endpoints reveal the inner structure.

**Rules (server-side first):**
1. **Compute on the server, send the result.**
   - Move the formula calls behind `/api/...` endpoints that return only the numbers shown on the page.
   - The browser keeps only drawing code and small UI maths (sort, filter).
   - `/formulas/` is not served publicly. It may stay importable on the server and in tests.
2. **Use view DTOs only.**
   - Each endpoint has a fixed output shape with only the fields the view draws, with rounding done on the server.
   - No ids that are not needed. Hide internal ids (`meowdb_id`, `game_id`, `scan_id`), or swap them for opaque per-session handles where a link needs one.
3. **Auth before anything.**
   - Every `/api/*` and every app page except the login page and Monoframe's public pages requires a session.
   - Static assets for logged-in apps are served behind the session too: CSS, JS and icons.
4. **Page and cap.**
   - Use small pages, a hard cap per request and a per-account daily quota.
   - Searches need a minimum query length, and wildcard or blank queries return nothing.
5. **Make extraction expensive and visible.**
   - Rate limits per account as well as per IP, with the existing guard strikes.
   - Log unusual walks: sequential ids, many distinct items per minute, or a full alphabet sweep. Return 429, then block.
   - Optionally use signed, expiring query tokens on list endpoints, so harvested URLs cannot be replayed.
6. **Keep the DOM lean.**
   - Render only the visible rows (paging or virtual table, §9).
   - No hidden or `display:none` data: no full data in `data-*` attributes, no JSON blobs in `<script type="application/json">`, and no comments in HTML.
   - Tooltips and details are fetched when they open, not embedded up front.
7. **Ship lean assets.**
   - Build step for public deploys: minify JS and CSS, strip comments, and remove `console.debug`.
   - No source maps in production, and no `README.md` or `.md` served publicly.
   - Directory listings are off.
   - Generic error messages; stack traces stay in the server logs only.
8. **Turn bots and AI agents away at the edge.**
   - Keep `robots.txt` disallowing all, `X-Robots-Tag: noindex` and refusal of empty user agents.
   - Add a deny-list of known AI and SEO crawler user agents in `security.json`: GPTBot, ClaudeBot, CCBot, Google-Extended, PerplexityBot, Bytespider, AhrefsBot, SemrushBot, and the like.
   - Behind the domain, use Cloudflare (free plan) in front of the NAS, or the DSM firewall with geo-blocking, plus bot-fight mode or Turnstile on the login page. Never serve the login page without its own rate limit.
   - The user agent is easy to fake, so the real protection is points 1–5.
9. **Use strict headers on every response.**
   - Today's CSP plus `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-site`, and a `Permissions-Policy` that turns everything off.
   - API answers: `private, no-cache` with an `ETag` (304 when unchanged) and gzip, done 2026-12-12; Trusted Types (`require-trusted-types-for 'script'`, policy `lit-html` only) is enforced.
   - Hide the `Server` and `X-Powered-By` headers.
10. **Monoframe is the exception.** It is public by design, so it uses static pages with no API data, and indexing is a per-suite setting.

**What not to rely on:** obfuscation, blocking the right-click menu or DevTools, CSS tricks that hide text, or "encrypted" data that the browser decrypts. All of these are cosmetic. They cost speed and accessibility and stop no one.

### 11.5 Speed and efficiency on the NAS
- A Synology CPU is slow next to a desktop, so do the heavy work once, not per request:
  - Precompute the rollups (`market_snapshots`, scroll tables) after each scan, in a background job.
  - Serve the views from them, with an in-memory cache keyed by item and version.
- Only small answers go over the wire: gzip or brotli at the proxy, `ETag` and `304` for repeat calls, and long cache times with hashed file names for static assets.
- Keep SQLite on the NAS's local volume (an SSD cache if present). Use one writer, WAL, and `PRAGMA optimize` on a schedule.
- The extension uploads in batches (one POST per scan page, not per listing) and stays compressed and capped.

### 11.6 Order of work (rule from now on: no new hard-coded hosts, no bulk data to the browser)
1. Add `PUBLIC_ORIGIN` and the env config to `shared/node`, and serve `apps.json` from it.
2. Replace the 76 hard-coded URLs with relative URLs or config values. Add a check to `check.mjs` that counts `127.0.0.1:87` in code (not READMEs) as a new ratchet.
3. Build the auth layer, `none-loopback` first, then `login`, with the start-up refusal.
4. Add the hub URL option and optional host permission to the extension, and the hub URL setting to BWatcher and the trays.
5. Add a Dockerfile and compose file per suite, plus a test run on the NAS behind the reverse proxy on a staging subdomain.
6. Move the browser-side formula calls behind server endpoints with view DTOs, stop serving `/formulas/` and `.md` files, and put the app assets behind the session.
7. Add the public build step (minify, no comments, no source maps), the strict header set and the crawler deny-list.
8. Point the DNS at the NAS (or Cloudflare in front of it), issue the certificates, and expose the suites in the order Monoframe → MSClassic → Personal (login + TOTP, optional VPN).

## 12. Identity: login, profiles and access per suite

### 12.1 Decisions

| Suite | Access | Identity | Who sees what |
| --- | --- | --- | --- |
| Monoframe | public, no login | none | everyone sees the same public pages |
| MSClassic | no login screen | **profile**, bound to the device; a passkey can be added later | shared market data is open to all visitors; per-person data (NX Portfolio, Sin Builder builds, prefs) is visible only to its own profile |
| Personal | **login screen** before any page, asset or API | owner account, passkey first | only you |

**A username alone is not safe.** A profile chosen by typing a name ("orin") is not private: anyone who types the same name sees that data, and names are easy to guess or enumerate. So in MSClassic the visible **name is only a label**. Access comes from a secret the visitor never types: a random profile key held in an `HttpOnly` cookie. That still feels like "no login", but it is not guessable and it cannot be sniffed. A passkey can be added later to use the same profile on another device or to get it back.

### 12.2 Personal suite: login (state of the art, late 2026)
1. **Passkeys (WebAuthn / FIDO2) as the main sign-in.**
   - Use Windows Hello, Touch ID, a phone or a security key.
   - Passkeys cannot be phished, because they are bound to the domain; they cannot be replayed or sniffed, because each sign-in signs a fresh challenge; and no password is stored that could leak.
   - Register at least two passkeys (PC and phone), plus one hardware key as a backup.
2. **Fallback: password + TOTP.**
   - Only if a passkey is not available. Password at least 15 characters (NIST SP 800-63B-4), checked against the Have I Been Pwned k-anonymity range API on the server, and no composition rules (NIST SP 800-63B rev 4).
   - Hash with Argon2id (`m=19 MiB, t=2, p=1` or stronger), or scrypt from `node:crypto` if you want to avoid a dependency.
   - TOTP (RFC 6238) is required, with a ±1 step window, and a code cannot be used twice.
   - Ten one-time recovery codes, stored hashed.
3. **No sign-up page.** There is one owner. Accounts are created from the server console (`node scripts/user-add.mjs`). The login page never tells you whether a user exists, and always takes the same time and gives the same message.
4. **Sessions.**
   - A random 256-bit id, stored only as its SHA-256 on the server (table `sessions`: hash, user, created, last_seen, ip_prefix, ua_hash).
   - Cookie `__Host-sid`: `Secure; HttpOnly; SameSite=Strict; Path=/`, with no `Domain` attribute, so it is locked to `personal.<tld>`.
   - Idle timeout 30 min, absolute limit 12 h. A new id is issued at login and at privilege change.
   - Signing out removes the session on the server.
   - A "Sessions" page lists the devices and can revoke each one.
5. **CSRF.**
   - `SameSite=Strict`, plus `Origin` and `Sec-Fetch-Site` checks on every write, plus a synchroniser token (a per-session secret sent in an `X-CSRF` header).
   - The login form carries its own pre-session token.
6. **Brute force and macros.**
   - Limits per IP *and* per account: 5 wrong tries → exponential delay (1 s, 2 s, 4 s … up to 15 min), and 20 a day → lock until unlocked by email or the console.
   - A Cloudflare Turnstile (privacy-friendly, no image puzzles) appears after 3 failures or on a suspicious client.
   - Keystroke timing is not used.
   - Every login, failure, lock and new device is written to an audit log, with a notification (email or Synology push) on each new device.
7. **Transport.**
   - HTTPS only, TLS 1.3 (1.2 minimum), with HSTS `max-age=63072000; includeSubDomains; preload`.
   - Enable OCSP stapling at the proxy.
   - Never put a secret in a URL or a log.
8. **Everything is behind the session.** Unauthenticated requests get only `/login`, its CSS and JS, and `/robots.txt`. Everything else returns 401, or a redirect to `/login` with no detail. That covers the apps, assets, icons, `apps.json` and `/api/*`.
9. **Data at rest.**
   - The Personal userdata sits on an encrypted Synology shared folder (AES-256).
   - Backups are encrypted (Hyper Backup client-side encryption).
   - Secrets (session pepper, TOTP keys) live in a file outside the web root with a user-only ACL, or in an env var on the container, never in git.

### 12.3 MSClassic suite: profiles without a login screen
1. **First visit.**
   - The server creates a profile: a random 128-bit `profile_id`, plus a random 256-bit key stored only as a hash.
   - The browser gets the cookie `__Host-msc-profile` (`Secure; HttpOnly; SameSite=Lax`, 400 days, the browser maximum).
   - The visitor picks a display name. It is a label only, it does not have to be unique, and it is never used to look anything up.
2. **Optional "Protect this profile" adds a passkey.** You then get the same profile on a phone or a new PC, it survives cleared cookies, and later it can be required for NX Portfolio and Sin Builder.
3. **Optional "Move to another device"** without a passkey: a one-time pairing code, 8 characters, valid for 5 minutes and usable once, that works only while the first device is signed in. Show it as a QR code.
4. **Who sees what.**
   - Shared market data (prices, items, Wiki) is open to everyone, read-only, paged and rate-limited (§11.4).
   - Per-profile data is keyed by `profile_id` in every table and filtered on the server in every query (`WHERE profile_id = ?`), never on the client: NX inventory, Sin builds, prefs, watch lists and buff settings.
   - Tests prove that profile A cannot read profile B (an IDOR test for each route).
5. **No profile picker or profile list** on the page. A list of names would hand out targets.
6. **Writes need the profile cookie plus the CSRF header.** Anonymous visitors can read shared data but cannot write anything.
7. **Abuse limits.**
   - Creating profiles is rate-limited per IP: 3 per hour.
   - Profiles left unused for 180 days are pruned.
   - Each profile has a storage quota.
8. **The extension acts for one profile.** Shared market uploads use a separate **ingest token** (owner only, revocable), so visitors cannot write market data.

### 12.4 "Hacker, sniffer and macro proof": what each threat meets

| Threat | Countered by |
| --- | --- |
| Sniffing on Wi-Fi or ISP | TLS 1.3 + HSTS preload; `Secure` cookies; no secrets in URLs |
| Phishing look-alike site | passkeys are bound to the domain; `__Host-` cookies |
| Stolen password database | passkeys store no secret; passwords hashed with Argon2id plus a pepper; HIBP check |
| Credential stuffing, brute force, login macros | per-IP and per-account backoff, lockout, Turnstile after failures, the same answer for unknown users |
| Session theft (XSS) | `HttpOnly`; strict CSP with no inline scripts; lit-html escaping; raw HTML writes driven to 0 |
| CSRF | `SameSite`, Origin and Sec-Fetch-Site checks, CSRF header |
| Clickjacking | `frame-ancestors 'none'` |
| IDOR (reading another profile) | `profile_id` comes from the session only, never from the request; IDOR tests per route |
| Guessing or listing profiles | random 128/256-bit keys; no name lookup; no profile list |
| Scraping and bulk extraction | §11.4 |
| Replay of a captured request | session-bound CSRF token; short session; passkey challenges used once |
| Server compromise | non-root container, read-only code, secrets outside git, encrypted data and backups, audit log |

**What nothing fully stops:** a compromised PC or browser of yours, or a malicious extension running in your own session. Keep the OS and browser updated and keep few extensions installed.

### 12.5 Build plan (shared, so all three suites use one implementation)
- **`shared/node/auth/` with one module per concern:**
  - `sessions.mjs` (create, verify, rotate, revoke)
  - `csrf.mjs`
  - `passkey.mjs` (WebAuthn registration and assertion; verify with `node:crypto` and a small CBOR/COSE parser, or vendor `@simplewebauthn/server` pinned by hash)
  - `password.mjs` (Argon2id or scrypt, HIBP range check)
  - `totp.mjs`
  - `limits.mjs` (built on the guard's token bucket)
  - `profiles.mjs` (anonymous profiles)

  Each module gets a `*.test.mjs`.
- **Tables** (in each suite's DB, created through a versioned migration): `users`, `passkeys`, `sessions`, `profiles`, `profile_keys`, `auth_events`. Every per-user table gets `profile_id` or `user_id`.
- **Shared views** in `shared/js/` with lit-html: `login.mjs` (passkey button, password + TOTP fallback, generic errors), `profile-menu.mjs` (name, protect with a passkey, pair a device, sign out), `sessions.mjs` (device list). These go in `UI-DATABASE.md`.
- **Config:** `AUTH_MODE` = `none` (Monoframe), `profile` (MSClassic), `login` (Personal). A server refuses to start if `AUTH_MODE` is `none` on a suite that holds personal data.
- **Order:**
  1. Sessions, CSRF and limits.
  2. MSClassic profiles, moving the current single-user data into a first profile that belongs to you.
  3. The Personal login with passkey plus TOTP fallback.
  4. Optional passkeys on MSClassic profiles.
  5. A penetration checklist (OWASP ASVS 5.0 level 2) before the domains go live.
- **Not done yet:** this is a design. No code is written, because the lit-migration session is still editing the apps.

## 13. Item identity and field-scoped data access

### 13.1 One item, one id: every source resolves to it
**Today:** `items.id` is the cozy.markets id. `game_id` and `meowdb_id` are extra columns. `item_stats` joins by `name_key` and `worn` by `game_id`, so data from meowdb or ClassicRank lands by name or game id, and an item can split (§6.3).

**Target:**
- **Canonical key: `item_id` = the MapleStory game item id** (for example `1472030`). meowdb, ClassicRank, kerning.gg and the game itself all use it, and it never changes.
- cozy.markets and meso.watch ids become **source ids** mapped to it.
- Items that have no game id yet (rare) get a temporary negative id until they are resolved.

**Tables:**
- `items(item_id PK, name, name_key, category, sub, level, job, gender, …)`: one row per item, with name and parameters.
- `item_sources(source, source_id, item_id, name_seen, first_seen, last_seen, PRIMARY KEY(source, source_id))`: every site's id → `item_id`. It replaces `external_ids`, `items.meowdb_id` and `items.game_id`.
- `item_aliases(name_key, item_id)`: old names and spellings → `item_id`, used only when a source gives no id.
- Every data table (`item_stats`, `item_facts`, `listings`, `sales`, `price_points`, `sold_points`, `daily_prices`, `market_snapshots`, `worn`, `cards`) has `item_id NOT NULL REFERENCES items(item_id)`. The name is never a join key.

**Ingest rule (one function, `lib/resolve.mjs` → `resolveItem({ source, sourceId, gameId, name })`), in this order:**
1. game id given → use it;
2. `(source, sourceId)` known in `item_sources` → its item;
3. exact `name_key` in `item_aliases` → its item, flagged `matched_by='name'`;
4. none of these → put the payload in the **unresolved queue** (`ingest_unresolved`), shown on the Data page. It is never guessed and never creates a duplicate item.

Every row written records `source`, `source_id`, `captured_at` and `matched_by`, so each value can be traced back to the item id, its name and the page it came from. The extension sends the ids it sees (game id from meowdb and ClassicRank, cozy id from cozy.markets); it sends names only as a fallback.

**Checks:**
- A test feeds one fixture capture per source (meowdb card, meowdb price history, meso.watch, cozy listing page, ClassicRank, kerning) and asserts that each lands on the expected `item_id`.
- A nightly `doctor` query reports orphans, a `name_key` that maps to two items, and the size of the unresolved queue.

### 13.2 Apps ask only for what they need
**One read API per item, with named field groups:**

```
GET /api/item/:item_id?fields=core,stats            → { item_id, name, core:{…}, stats:{…} }
GET /api/item/:item_id/listings?limit=20&cursor=…   → only live listings, paged
GET /api/item/:item_id/history?series=daily&from=…  → one series, date-bounded
GET /api/items?q=…&fields=core&limit=50             → list view, core only
```

**Field groups** are fixed sets that the server defines in `lib/fields.mjs`:

| Group | Holds |
| --- | --- |
| `core` | item_id, name, category, level, icon |
| `reqs` | level, job, gender, stat requirements |
| `stats` | base stats and clean ranges |
| `scrolls` | usable scrolls |
| `market` | price now, cap, potential, sold and listed counts |
| `wear` | worn count, gender share |
| `listings` | separate route |
| `history` | separate route |

Each group maps to named columns, never to `SELECT *`.
- `item_id` and `name` are always included, so every answer can be traced back to its item.
- Unknown field names give a `400`. No `fields` gives `core` only.
- Every list route has a default limit, a hard cap and a cursor. Without a session, the caps are smaller (§11.4, §12.3).

**The check (new ratchets in `check.mjs`):**
1. **`selectStar` ratchet:** counts `SELECT *` in `routes-*.mjs` and `lib/`. The target is 0, and the count may only go down.
2. **Response-shape test:** for each route in a registry (`lib/fields.mjs`), call it with fixture data and assert that the response keys are a subset of the declared fields. Any extra key fails, so nothing leaks by accident.
3. **Over-fetch check per app:** a test reads each app's `hub.mjs` calls and fails when an app asks for a group it never draws. Each app lists its groups in one place, and the test greps that the drawing code uses them.
4. **Size budget:** each route has a maximum response size (bytes) on a fixture DB, checked in `doctor.mjs`.

This makes every answer small, which helps on three fronts:
- **Speed:** less JSON, less DB work, better caching (`ETag` per item and group).
- **Exposure:** a scraper or sniffer gets one group of one item per call, not the table.
- **Detection:** bulk walks stand out in the logs (§11.4).

### 13.3 Rate limits: the rules exist, but you are not limited locally
- The guard already exempts the host (loopback) and limits everyone else. Keep that, but make it a **named config switch** in `security.json` instead of a hidden rule: `"exemptLoopback": true`.
- That switch takes effect **only** when the server is bound to `127.0.0.1` and `trustProxy` is empty. Behind the NAS reverse proxy every request looks local, so the switch must be ignored there. The server logs a warning at start-up if it is set in that case.
- **On the NAS:** the same rules for everyone, per IP and per account or profile, with your own account on a higher tier (`owner`) instead of unlimited.
- Rules for each kind of route (`page`, `api`, `writeApi`, `login`, `ingest`) live in `security.json`, with tests in `guard.test.mjs`, so they are checked even while you are never limited locally.

## 14. Repeat offenders: warn, time out, then block for good

### 14.1 What can be blocked
- **MAC address: not possible over the internet.** A MAC address never leaves the local network segment. The NAS sees only the router's MAC for every visitor from outside. MAC blocks work only on your own LAN, through the DSM firewall or the router.
- **What does identify a repeat offender:**
  - **IP address** and its range: IPv4 /24, IPv6 /64, which is one home or one server.
  - **ASN or network owner:** a hosting or cloud network (AWS, GCP, Azure, Hetzner, OVH, DigitalOcean …), where most scrapers and AI agents run.
  - **TLS / HTTP fingerprint** (JA4 / JA4H, provided by Cloudflare). It stays the same when a bot rotates IPs or fakes its user agent.
  - **User agent and header pattern:** known bot names, missing `Accept-Language` or `Sec-Fetch-*` headers, headless browser markers.
  - **Device cookie, profile or account:** a blocked profile or account stays blocked from any IP.
  - **Behaviour signature:** sequential ids, a full sweep, no asset loads, too regular timing.

### 14.2 The ladder (per offender key: IP, range, fingerprint, profile)
**Strikes** come from:
- a 429;
- a blocked or honeypot path;
- a bot user agent;
- a failed login;
- an unknown `fields` value;
- a sweep pattern;
- a request for `/formulas/`, `.md`, `.git`, `.env`, `wp-admin` and similar probe paths.

An **offense** is a burst of strikes: 5 strikes within 1 minute, or one certain sign (below). Every offense shows a pop-up, and each pop-up is stricter than the one before.

**Round 1 (first cycle):**

| Offense | Action | Pop-up tone |
| --- | --- | --- |
| 1st | **warning** only, the request still answers | friendly: "Whoa, slow down. This is a free hobby project on a home network. Please browse like a human." |
| 2nd | time-out **5 min** | firm: "Second warning. You are paused for 5 minutes. Automated scraping, bots and AI agents are not welcome here." |
| 3rd | time-out **10 min** | stricter: "Third offense: 10 minute pause. Keep this up and you will be blocked." |
| 4th | time-out **30 min** | severe: "Fourth offense: 30 minutes. One more and you are blocked for a day." |
| 5th | block **24 h** | final: "Blocked for 24 hours. We build and host this for free, in our own time, on our own network. Please respect that." |

**Coming back for more (the cycle repeats within 30 days):**

| When | Action |
| --- | --- |
| 5th offense again (2nd cycle) | block **24 h** |
| 3rd cycle | block **7 days** |
| 4th cycle | **permanent block** of all keys: IP, fingerprint (JA4), profile or account, device cookie, and the range or ASN on hosting networks |

**Certain signs** skip straight to a 24 h block on the first hit, and to a permanent block on the second:
- a honeypot hit;
- a known AI or SEO crawler;
- login brute force;
- a probe path (`.env`, `.git`, `wp-admin`, `/formulas/`).

**3 or more permanently blocked IPs with the same fingerprint** → block the whole range or ASN, on hosting networks only.

**Decay:** the offense count resets after 30 clean days, so a one-off burst never ends in a permanent block.

### 14.2a The pop-ups
- **Where they appear:** on the visitor's own screen, in their browser. A website cannot open a window on someone's desktop outside the browser, and should not: browsers block that.
  - Inside an app: a shared modal (`shared/js/dialog.mjs` variant `notice-block`, listed in `UI-DATABASE.md`) that covers the page and cannot be dismissed while the time-out runs. It shows the message and a live countdown.
  - A blocked page load gets a small static **block page** from the server: the same message, the countdown or "permanently blocked", and no app data, scripts or links.
- **How they are triggered:**
  - Every `429` or `403` from the guard carries `{ notice: { level: 1-5 | "day" | "week" | "permanent", until, message } }`.
  - The shared hub client (`shared/js/hub.mjs`) opens the modal for any answer that holds a `notice`, so every app gets it without its own code.
- **For bots and agents that never render a page:** the same text goes in the JSON body and in a `Retry-After` header, so scripts and AI agents read it in their output.
- **The text is fixed in `security.json` → `"notices"`,** one per level, and can be edited without code. It never says which rule fired, so nobody can tune a bot against it.
- **Accessibility:** `role="alertdialog"`, focus moves to it, and it works with a keyboard and in both themes.

### 14.2b Why not permanent blocks on home ISPs?
- **IPs are shared and change.** Home and mobile providers hand out dynamic IPs, and many use **CGNAT**, where hundreds of households share one public IP.
  - A permanent block on such an IP blocks the neighbours and the next customer who gets that address, and it can even block **you**, on 4G or at a friend's place.
  - The offender gets a new IP by restarting the router, so the block stops no one.
- **Hosting networks are different.** Their IPs belong to servers, and a real person almost never browses from AWS or Hetzner. That is where bots run, so blocking there is safe and effective.
- **So the permanent part on home networks goes on keys that follow the offender, not the address:** the fingerprint (JA4), the device cookie, the profile or account, and the behaviour signature. A home IP gets the time-outs, up to 7 days, and the permanent block lands on the person's setup instead.
- If you still want permanent home-IP blocks, add them as a switch in `security.json` (`"permanentHomeIp": false`), off by default.

**Honeypots, which are certain signs:**
- links hidden from people but present for crawlers (`/catalog-all`, `/api/export`), listed as `Disallow` in `robots.txt`; a polite bot never visits them, and a scraper does;
- fake fields in the login form.

Anything that touches a honeypot is a bot and is blocked at once.

### 14.3 Where the blocks live (in order, so blocked traffic never reaches Node)
1. **Cloudflare (free) in front of the domains.** WAF custom rules: block the deny-listed user agents, hosting ASNs on the Personal and MSClassic write routes, and JA4 fingerprints from the block list. Bot Fight Mode and "Block AI bots" are on. Turnstile protects login and profile creation. The hub pushes permanent blocks to a Cloudflare IP list through its API (token in the server env).
2. **DSM firewall + Auto Block:** "never expire" for repeat offenders, plus geo-blocking for countries you never use (for Personal especially).
3. **The app guard (`shared/node/guard.mjs`):**
   - Strikes and the ladder live in a `blocks` table: `key_type` (ip, range, asn, ja4, profile, account), `key`, `level`, `until`, `reason`, `evidence_json`, `first_seen`, `last_seen`.
   - Blocks are checked first in `shield()`, against a set held in memory, so a blocked request costs microseconds.
   - The settings live in `security.json` under `"ladder"`.

### 14.4 Safety rails, so you never block yourself or real people
- **Allow-list first:** your home IP or range, your devices' profile ids, the owner account, and loopback during development (§13.3). An allow-listed key is never blocked, only logged.
- **Home ISPs and mobile networks (CGNAT)** share IPs, so they get IP blocks of up to 7 days only (§14.2b). The permanent block goes on fingerprints, device cookies, profiles and hosting ranges.
- **Rollout of the layers:** the app guard comes first. It works today, locally, with no other parts. Cloudflare comes next, when the domains go live, and receives the permanent list through its API. The DSM firewall comes last, for geo-blocking and the never-expire list. All three read the same `blocks` table, so a block is decided once and enforced everywhere.
- **Every block keeps its evidence:** time, path, strike reasons and fingerprint. The Data page gets a "Blocks" view to review and lift a block, and so does the console (`node scripts/block.mjs list|lift <key>`).
- **The block answer is plain:** `403` "Access blocked", with no detail on why or how long, and nothing the bot can tune against.
- A daily summary (count and top reasons) goes to the log, and to a notification when a new range block is added.

### 14.5 Tests
- `guard.test.mjs` steps a fake client through the whole ladder, checks decay, checks that allow-listed keys are never blocked, and checks that a range block happens only on a hosting ASN.
- A test confirms that the honeypot paths are in `robots.txt` and that no app links to them.

### Review notes (external review, 2026-12-12)
- I agree with all of its points, with three adjustments:
  - `0600` becomes a Windows user-only ACL.
  - Instant client-side filtering and server paging pull against each other. Resolve this with a compact list endpoint (id, name, price fields only) that is filtered on the client, while full rows are fetched per item.
  - Closing shells is kept, but only after the log is written (see `AGENTS.md`).
- Added beyond the review: backups and restore tests, log redaction, the `Sec-Fetch-Site` rule, a quarantine for rejected payloads, performance budgets, health endpoints, and supply-chain hashing.

---

## 15. Appendix: the apps at a glance

Each repo's own README has the details (how to run, data, tests, security). Workspace security policy: [`SECURITY.md`](../SECURITY.md).

| App | Repo folder | Address | What it does | Data | Tests |
|---|---|---|---|---|---|
| MSClassic hub + Wiki | `msclassic/apps/hub` | 8770 `/hub/` | Collects market data, serves every MSClassic page and the read API | SQLite `hub/data/msclassic.db` | `formulas/*.test.mjs`, route tests |
| Sin Builder | `msclassic/apps/sin-builder` | 8770 `/sin-builder/` | Thief build, damage and funding planner | hub API, user prefs | via `test-all` |
| Scroll Lab | `msclassic/apps/scroll-lab` | 8770 `/scroll-lab/` | Scroll odds and costs per item | hub API, `data/knowledge/*.json` | via `test-all` |
| Market | `msclassic/apps/market` | 8770 `/compass/` | Inflation, crate forecast, what to do with each item | hub API (read-only) | `hub/formulas/inflation.test.mjs` |
| Potion Market | `msclassic/apps/potion-market` | 8770 `/potions/` | Potion prices and the thief potion planner | hub API | via `test-all` |
| NX Portfolio | `msclassic/apps/nx-portfolio` | 8770 `/nx-portfolio/` | Cash Shop items in meso and real money, price history | user data folder, hub API | via `test-all` |
| Buff Watch | in the hub | 8770 `/hub/timers.html` | Buff timers with skill build | user prefs | via `test-all` |
| MSClassic tray | `msclassic/apps/tray` | – | Starts and watches the 8770 server | – | – |
| Chrome extension | `msclassic/apps/chrome-extensions/msclassic-market` | – | Reads market pages you open and sends them to the hub | sends to the hub only | – |
| Game data | `msclassic/apps/hub/data` (game_* tables in msclassic.db, `data/game/`) | – | Client game data, third-party prices and ids | SQLite + JSON | `hub/scripts/db-audit.mjs` |
| Planner | `personal/planner` | 8780 `/planner/` | Tasks, lists and calendar (ICS export) | user data folder | `test-all` |
| Resume Builder | `personal/resume` | 8780 `/resume/` | CV in one or more pages | user data folder | `test-all` |
| Invoices and Quotes | `personal/invoices` | 8780 `/invoices/` | Invoices and quotes | user data folder | `test-all` |
| Splitter | `personal/splitter` | 8780 `/splitter/` | Trip and event costs split fairly | user data folder | `tests/calc.test.mjs` |
| Personal tray | `personal/tray` | 8780 | One server for the Personal apps | – | `suite-server.test.mjs` |
| Monoframe | `monoframe` | 8790 | Public portfolio site | static | `test-all` |
| Shared UI | `shared` | every suite | Design, lit-html views, server helpers, guard, trays | – | `*.test.mjs` |
| App Inventory | `personal/app-inventory` | 8780 `/app-inventory/` | Installed programs, sizes and updates (Windows) | local | – |
| Graph Capture | `tools/graph-capture` | Chrome extension | Saves a chart per name from a chosen site | local downloads | – |

## Update 2026-12-13

- Folders renamed (sin-builder, market, potion-market, nx-portfolio, buff-watch); paths above updated.
- `msclassic/data`, old resume `.bak` files and BWatcher/tray `bin`/`obj` moved to `web-apps/archive/2026-12-13/`.
- Game data lives in the hub database (`game_items`, `game_maps`, `game_mobs`, `game_npcs`, `game_quests`, `game_scrolls`, `game_skills`); third-party ids link through `items.game_id` and `item_ids`.
- `hub/scripts/db-audit.mjs` checks every item link (orphans, merges, game-id sites, cards, worn, external ids); `--fix` backs up first and repairs in one transaction. Log: `data/logs/db-audit-*.log`.
- The shared tray targets .NET 8 while BWatcher targets .NET 10: move the tray to .NET 10.
