# Stack audit: web-apps, trays, hub, extension

Date: 2026-12-12. Scope: every repo under `web-apps/`, the trays, BWatcher, the Chrome extension and the shared UI.
Method: read-only. Grep and excerpts of the source, the database schema (`hub/lib/db.mjs`), the guard and the check
baseline. No code was changed. Figures marked "approx." come from a quick grep; `node scripts/test-all.mjs` is the
authoritative count.

**Short verdict.** The core follows good practice: one SQLite file with versioned migrations and bound parameters, one guard
(rate limits, robots, noindex, bot refusal), one CSP, loopback binding, a secret scan, and one shared UI layer. It is **not
"best practice everywhere" yet**. The largest gaps are: the hub has no authentication, and it accepts writes from third-party
origins; there is a stale second copy of the database; several API routes return whole rows (`SELECT *`); 136 raw HTML
writes remain; and the baseline still carries 181 type errors and 50 lint warnings.

---

## 1. Inventory

| Part | Path | Git repo | Suite | Port | Languages and libraries |
| --- | --- | --- | --- | --- | --- |
| Root tooling | `web-apps/` (`scripts/`, `biome.json`, `jsconfig.json`) | root | all | – | Node 22 ESM; dev only: TypeScript 5.9 (JSDoc check), Biome 2.6, lit-html 3.3 |
| Shared UI and server kit | `shared/` | `shared` | all | – | CSS (tokens, layers), ESM `js/*.mjs`, `node/*.mjs`, vendored lit-html (`vendor/`) |
| MSClassic Hub | `msclassic/apps/hub` | `hub` | msclassic | 8770 | Node 22 `node:http`, `node:sqlite` (DatabaseSync), pure-ESM formulas with `*.test.mjs` |
| Wiki / Data pages | `hub/web` | `hub` | msclassic | 8770 `/hub/` | ESM + lit-html via `shared/js/view.mjs` |
| Sin Builder | `msclassic/apps/sin-funding` | `sin-funding` | msclassic | 8770 `/sin-builder/` | ESM, partly lit-html |
| Scroll Lab | `msclassic/apps/scroll-lab` | `scroll-lab` | msclassic | 8770 `/scroll-lab/` | ESM + lit-html |
| Market (Compass) | `msclassic/apps/market-compass` | `market-compass` | msclassic | 8770 `/compass/` | ESM + lit-html |
| Potion Market | `msclassic/apps/potions` | root | msclassic | 8765 (also `/potions/` on 8770) | ESM, own `server.mjs` |
| NX Portfolio | `msclassic/apps/cash-portfolio` | root | msclassic | 8766 (also `/nx-portfolio/`) | ESM, own `server.mjs` |
| Chrome extension | `msclassic/apps/chrome-extensions/msclassic-market` | root | msclassic | – | MV3 plain JS (`content.js` 2130 lines, `background.js` 173) |
| BWatcher (buff overlay) | `msclassic/apps/overlay/BWatcher` | root | msclassic | – | C# WPF (.NET), MVVM (`ViewModels/`, `Services/`) |
| Tray program | `shared/tray` + `msclassic/apps/tray`, `personal/tray`, `monoframe/tray` (configs) | root | per suite | – | C# WPF (`TrayHost.cs`, `ServerRunner.cs`, `NativeMenu.cs`) |
| Planner | `personal/planner` | not in git | personal | 8780 | ESM, own server, PWA manifest |
| Resume, Invoices | `work/cv`, `work/invoices` | not in git | personal | 8780 (8771, 8772) | ESM |
| Reiskas | `personal/reiskas` | not in git | personal | 8780 (8773) | ESM |
| Monoframe | `monoframe/` | root | monoframe | 8790 | ESM, own `server.mjs` |
| App Inventory | `dev/app-inventory` | not in git | dev | own | ESM + PowerShell collector |

**Naming.** Folders and files are kebab-case; modules are `.mjs` with tests next to them (`x.mjs` / `x.test.mjs`);
routes are named `routes-<area>.mjs`; each app has `VERSION`, `README.md` and `Start <App>.cmd`. Exceptions: `sin-funding`
is shown as "Sin Builder", `market-compass` as "Market", `cash-portfolio` as "NX Portfolio", and the potions folder starts
"Pot Checker". These four mismatches between ids, folders and titles cost lookups: an agent searching for "Sin Builder"
does not find the folder.

## 2. Migration status

Legend: ✅ done · ◐ partial · ✗ not started · – not applicable.

| Part | lit-html (`view.mjs`) | Served by hub 8770 | Central logging | `guard.mjs` shield |
| --- | --- | --- | --- | --- |
| Hub web (Wiki, Data) | ✅ (0 raw writes, approx.) | ✅ | ✅ (`logDir: data/logs`, `/api/ext-log`) | ✅ (hub server) |
| Scroll Lab | ✅ | ✅ | ✅ via hub | ✅ via hub |
| Market (Compass) | ✅ | ✅ | ✅ via hub | ✅ via hub |
| Sin Builder | ◐ (~26 raw writes, approx.) | ✅ | ✅ via hub | ✅ via hub |
| NX Portfolio | ✗ (~19 raw writes, approx.) | ◐ (mirror on 8770, own server 8766 too) | ◐ own log | ✅ |
| Potion Market | ✗ (no `view.mjs` import found) | ◐ (`/potions/` on 8770, own server 8765) | ◐ own log | ✅ |
| Planner, Resume, Invoices, Reiskas | ✗ | – (personal suite, 8780) | ◐ tray log per server | ✅ |
| Monoframe | ✗ | – (8790) | ◐ | ✗ not found |
| App Inventory | ✗ (~22 raw writes, approx.) | – | ◐ | ✅ |
| Extension | – (no page UI except an in-page panel) | – | ✅ (`/api/ext-log`) | – |
| Trays, BWatcher | – | – | ✅ `%LOCALAPPDATA%\<Suite>Tray\logs` | – |

The ratchet (`scripts/check-baseline.json`) allows 136 raw HTML writes, 181 type errors and 50 lint warnings; these may only go down.

## 3. Best-practice check

### 3.1 Security

| Control | State | Evidence |
| --- | --- | --- |
| Bind to loopback | ✅ | hub `HOST = "127.0.0.1"` |
| CSP | ✅ apps · ✅ extension pages | `shared/node/http.mjs:24` (`default-src 'self'`, `script-src 'self'`); manifest `script-src 'self'; object-src 'none'` |
| CSP weakness | ◐ | `style-src 'unsafe-inline'` is allowed |
| Parameterised SQL | ✅ | every value is bound with `?`. The `${}` in SQL strings are only placeholder lists, constant fragments, a clamped `LIMIT` (`Math.min(..., 20000)`), `PRAGMA user_version` with an integer, and table names read from `sqlite_master` (`lib/item-index.mjs:59-64`) |
| Rate limits | ✅ | token bucket in `shared/node/guard.mjs` (`page 80/240 min`, `api 40/90`, `writeApi 10/20`, block after 5 strikes for 30 min); the host (loopback) is never limited |
| Scraping protection | ✅ | `robots.txt` that disallows everything, `X-Robots-Tag: noindex, nofollow, noarchive…`, empty user agents refused |
| Outbound politeness (we scrape others) | ✅ | extension asks hub `/api/pace` per host and backs off on 429; table `rate_limits` records every 429 |
| No leaked secrets | ✅ | `scripts/secret-scan.mjs` (+ test) runs in `release.mjs`/`sync.mjs` |
| Write origin check | ◐ | `writeRefusal` blocks cross-site writes, **but** `allowedOrigin` (`hub/server.mjs:66`) accepts writes from `cozy.markets`, `meso.watch`, `meowdb.com`, `kerning.gg`, `msclassicfashion.com`, `henesys.gg`, `g2g.com`, **any** `chrome-extension://` and any `127.0.0.1:<port>`. Script on any of those sites (or any installed extension) can write to the hub |
| Authentication | ✗ | the hub has no token. Loopback binding is the only barrier |
| Extension message proxy | ◐ | `background.js:92` relays any `/api/*` path and method from its own content scripts. Pages cannot reach it directly, but content scripts forward page-posted data (`content.js:1842`, meowdb and meso.watch captures) unvalidated |
| DTOs / input validation | ◐ | JSON bodies are read through a shared helper with size limits, but there is no schema per route; most routes check fields inline |
| DTOs / output shaping | ✗ in places | `routes-api.mjs:32,38,42` and `lib/db.mjs:278,359` return `SELECT *` rows (every column of `items`, `scans`, `jobs`) |
| HTML injection | ◐ | lit-html escapes by default; 136 raw writes still exist (converted in a parallel session) |

### 3.2 Back end
- ✅ One Node process serves the MSClassic apps; no npm runtime dependencies (`node:http`, `node:sqlite`).
- ✅ SQLite in WAL mode with `foreign_keys = ON`, `busy_timeout = 5000` and transactional migrations (`PRAGMA user_version`, 12 steps).
- ✅ Maths is pure and tested (`formulas/**/*.test.mjs`), apart from the HTTP layer.
- ◐ Route files are large (`routes-data.mjs` 526 lines, `routes-market.mjs` 500) and have long lines that mix SQL and logic. This is hard for type checks and costly to read.
- ◐ Potions and NX still run their own servers next to the hub mirror, so there are two code paths.

### 3.3 Front end
- ✅ One design system (`shared/design/ui.css` bundle, tokens, themes) and one shell (`shared/js/shell.mjs`).
- ✅ `UI-DATABASE.md` is the single register of parts and options.
- ◐ Not every app has moved onto the shell parts yet (see §2).

## 4. Page speed and efficiency

| Part | Notes |
| --- | --- |
| Hub apps | No bundler and no framework runtime; lit-html is about 7 kB gzip. Pages share one CSS bundle and the browser caches it across apps on the same origin (8770). The live-reload build token (`/__build`) costs one small request per poll |
| Heavy endpoints | `/api/items?limit=20000` with `SELECT *` sends every column for thousands of items. It is the largest payload and is not paged. The DB is 134 MB; the indexes cover item+time and item+price lookups |
| Extension | `content.js` (2130 lines) is injected at `document_start` on 7 sites and on all of `127.0.0.1/*` and `localhost/*`, so it is parsed on every local app page |
| Separate servers (8765, 8766, 8780, 8790) | Each one is its own cache origin, so the shared CSS and JS download again per port |
| Trays, BWatcher | Native WPF; small footprint |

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
- **Duplicate:** `msclassic/data/msclassic.db` (18.7 MB, last written 2026-12-04), with its own `catalog/`, `cozy-markets/` and `meso-watch/`. This is a stale copy of the hub data folder and a second source of truth that agents and tools can open by mistake.
- User data: `work-files/userdata/<Suite>/<app>` (`MSClassicSuite/hub-user`, `nx-portfolio`; `PersonalSuite/planner|invoices|reiskas|resume`; `Monoframe`). `_archive/` holds three older copies.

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
  TRAY[Tray per suite] -->|starts, restarts| SRV[app servers 8765 8766 8770 8780 8790]
  SRV --> LOGS[%LOCALAPPDATA%/SuiteTray/logs]
  BW[BWatcher WPF] -->|buff state| HUB
```

## 8. File and storage reference

```text
web-apps/
├─ scripts/            test-all.mjs (in: repo → out: ok/FAIL, ratchet) · release.mjs (checks → version, tag, commit, push)
│                      secret-scan.mjs · doctor.mjs · sync.mjs · check-baseline.json
├─ shared/             design/*.css · js/*.mjs (view.mjs = lit-html) · node/{guard,http,userdir,versioned-json}.mjs
│                      apps.json (in: app list → out: menus) · security.json (in: limits → guard) · tray/ (C#)
├─ msclassic/
│  ├─ apps/hub/        server.mjs · routes-*.mjs (in: HTTP/JSON → out: JSON) · lib/ (db → reports) · formulas/ (pure maths)
│  │  └─ data/         msclassic.db (live) · logs/ · icons/ · catalog/ · knowledge/ · backups/
│  ├─ apps/chrome-extensions/msclassic-market   (in: site pages → out: POST hub /api/*)
│  ├─ apps/overlay/BWatcher                      (in: screen/buffs → out: overlay, hub)
│  ├─ apps/{sin-funding,scroll-lab,market-compass,potions,cash-portfolio}   (in: /api, /formulas → out: pages)
│  ├─ apps/tray        config.json, state.json, logs/
│  └─ data/            STALE copy of hub data incl. msclassic.db (2026-12-04)
├─ personal/ {planner, reiskas, tray}            (not in git)
├─ work/ {cv, invoices}                          (not in git)
├─ monoframe/                                     (8790)
└─ dev/app-inventory                              (not in git)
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
| Contrast and focus rings | ◐ tokens have both themes | no automated contrast or a11y check in `test-all.mjs` |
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
9. **Use one origin.** Serve Potions and NX only through the hub and retire 8765 and 8766. Consider putting the personal suite behind one server as well.
10. **Split large files.**
    - Split `content.js` per site, and inject each part only on its own site and only at `127.0.0.1:8770`.
    - Split `routes-data.mjs` and `routes-market.mjs` into short-line modules.
11. **Finish lit-html and the ratchet.**
    - Bring raw HTML writes to 0.
    - Then move dynamic styles to classes and custom properties and remove `style-src 'unsafe-inline'`.
    - Bring the 181 type errors and 50 lint warnings to 0.
12. **UX for data-heavy views (§9).**
    - Add a shared paged or virtual table, shared empty and error states, a stale-data badge on every price view, and a keyboard shortcut sheet.
    - Add an a11y and contrast check to `test-all.mjs`.
13. **Set performance budgets.** Set a maximum JSON size per endpoint and a maximum time to first paint per page, and check both in `doctor.mjs` so regressions fail the check.
14. **Put every suite in git.** Track `personal/`, `work/` and `dev/` with `.gitignore` rules that keep user data and invoices out, and run `secret-scan.mjs` on all of them.

### Later: hygiene
15. **Check the supply chain.** Pin the vendored lit-html by hash and check it in `vendor-update.mjs`. Sign or hash the tray and BWatcher builds that `publish.ps1` produces.
16. **Add health and observability.** Add one `/api/health` per server (version, DB size, last write, queue length) and have the tray show it. `doctor.mjs` already covers half of this.
17. **Rename for findability**, or add aliases in `MAP.md`: `sin-funding` ↔ Sin Builder, `market-compass` ↔ Market, `cash-portfolio` ↔ NX Portfolio.

## 11. Hosting target: Synology NAS, one domain per suite

**Today:** everything runs on `127.0.0.1`, and loopback is the only security boundary.

**Target:** the Synology NAS serves each suite under its own registered domain:

| Suite | Domain (placeholder) | Apps | Audience |
| --- | --- | --- | --- |
| MSClassic | `msclassic.<tld>` | hub, Wiki, Sin Builder, Scroll Lab, Market, Potions, NX, Buff Watch | you, maybe friends later |
| Personal | `personal.<tld>` | Planner, Resume, Invoices, Reiskas | you only (private data) |
| Monoframe | `monoframe.<tld>` | Monoframe | public or you |

Every rule below holds locally too, so the code that runs on `127.0.0.1` today is the code that runs on the NAS later.

### 11.1 What breaks when the apps leave loopback
- **76 hard-coded `127.0.0.1:87xx` URLs in 40 files.** The largest groups are in `shared/apps.json` (13), `msclassic/apps/tray/config.json` (6), `cash-portfolio/js/app.js` (7), `shared/js/suite-bar.mjs` (4) and `sin-funding/js/app/main.mjs` (4). The rest are spread across the extension (manifest, `background.js`, `content.js`, `ids.js`, `g2g.js`), BWatcher (`HubClient.cs`, `AlertOverlay.cs`, `MainViewModel.cs`), the CSP in `shared/node/http.mjs` and `guard.mjs`, and the READMEs.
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
    - Personal is best not exposed to the internet at all: reach it through Tailscale or the Synology VPN, or at least a login plus DSM firewall rules by country and IP.
    - Turn on DSM auto-block and two-factor sign-in for DSM itself.
11. **Scraping politeness and robots** stay as they are. Monoframe may want to be indexed, so the "disallow all" `robots.txt` and the `noindex` header become a per-suite setting.
12. **Logs:** write to stdout as well as to files, so Container Manager shows them. The tray log paths stay the local fallback.

### 11.3 Order of work (rule from now on: no new hard-coded hosts)
1. Add `PUBLIC_ORIGIN` and the env config to `shared/node`, and serve `apps.json` from it.
2. Replace the 76 hard-coded URLs with relative URLs or config values. Add a check to `test-all.mjs` that counts `127.0.0.1:87` in code (not READMEs) as a new ratchet.
3. Build the auth layer, `none-loopback` first, then `login`, with the start-up refusal.
4. Add the hub URL option and optional host permission to the extension, and the hub URL setting to BWatcher and the trays.
5. Add a Dockerfile and compose file per suite, plus a test run on the NAS behind the reverse proxy on a staging subdomain.
6. Point the DNS at the NAS, issue the certificates, and expose the suites in the order Monoframe → MSClassic → Personal (VPN).

### Review notes (external review, 2026-12-12)
- I agree with all of its points, with three adjustments:
  - `0600` becomes a Windows user-only ACL.
  - Instant client-side filtering and server paging pull against each other. Resolve this with a compact list endpoint (id, name, price fields only) that is filtered on the client, while full rows are fetched per item.
  - Closing shells is kept, but only after the log is written (see `AGENTS.md`).
- Added beyond the review: backups and restore tests, log redaction, the `Sec-Fetch-Site` rule, a quarantine for rejected payloads, performance budgets, health endpoints, and supply-chain hashing.
