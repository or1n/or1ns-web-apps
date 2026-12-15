# MASTER ARCHITECTURE & AUDIT: `web-apps` (MSClassic, Personal, Monoframe suites)

Audit date: 2026-12-15. Method: prompt v2 (`docs/audits/MASTER-AUDIT-PROMPT-v2.md`). Written to be compared with another codebase later.
Evidence tags: **[V]** verified (read the code or ran the command), **[I]** inferred from code that was read, **[U]** not verified.

---

## Chapter 0. Audit limits and method

**Read in full or in the relevant parts:** `shared/node/{guard,http,suite-server,issue-report,userdir(headers)}.mjs`, `shared/security.json`,
`shared/js/{view,central-store}.mjs`, `msclassic/apps/hub/{server,routes-api,routes-extension}.mjs`, route tables of the other hub route files,
`lib/db.mjs` (schema, pragmas, migrations), `lib/backup.mjs`, `personal/planner/{server.mjs,lib/secrets.mjs}`, `personal/invoices/server.mjs` (head),
`monoframe/server.mjs`, the extension `manifest.json`, BWatcher csproj and network/hook calls, `SECURITY.md`, `MAP.md`, `AGENTS.md` files,
`scripts/check-baseline.json`, `biome.json`, `jsconfig.json`, `package.json`, `.gitignore`, `.githooks/pre-commit`, the table of contents of
`docs/STACK-AUDIT.md` and `docs/ROADMAP.md`.

**Run:** `node scripts/check.mjs` today: 87 test files, **248 passed, 0 failed**; type errors 0; lint warnings 0; raw HTML writes 0; `SELECT *` 0;
hard-coded host URLs 0; secret scan "none" [V]. Repository-wide `git grep` for `eval`, `new Function`, `unsafeHTML`, `innerHTML`, `insertAdjacentHTML`,
`document.write`, `child_process`, `SELECT *`, `listen(` [V].

**Not done / not possible:** the live database was never opened (repo rule), so row counts, query timings and `EXPLAIN` plans are **[U]**; no
load test; no browser accessibility tooling (axe/Lighthouse) was run; only the Vitals page was inspected visually; the C# apps were read, not
audited line by line; `personal/app-inventory` (14k lines) was sized, not reviewed; GitHub-side settings (branch protection, Dependabot, secret
scanning) cannot be seen from the checkout **[U]**. Chapter 5.1 lists route paths from source, not from a running server.

---

## Chapter 1. Executive summary and topology

### 1.1 Purpose and personas
A private workspace of **local-first web apps for one player/operator** ("or1n"): MapleStory Classic tooling (item prices and market
timing, scroll maths, build optimiser, cash-shop portfolio, potion market, buff timers, HP/MP/EXP vitals with a native overlay) and personal
productivity tools (planner, CV, invoices, expense splitter, app inventory), plus a small public-site frame (Monoframe). Core logic is
**data ingest from third-party sites via a Chrome extension -> SQLite -> server-side formulas -> thin browser views**. Persona: a single
power user on a Windows PC; later a family/friends scale and possibly public hosting on a NAS (planned, not built).

### 1.2 Topology and trust boundaries
```mermaid
graph TD
  subgraph Browser["Browser (user's Chrome / Claude pane)"]
    P[Pages: lit-html, ES modules, CSP + Trusted Types]
    X[MV3 extension: content scripts on 9 third-party sites]
  end
  subgraph PC["This PC, loopback only"]
    T[Tray (C#) starts/restarts servers]
    H[Hub server :8770 node:http]
    PS[Personal suite :8780]
    MF[Monoframe :8790]
    DB[(SQLite msclassic.db WAL)]
    F[(JSON/JSONL files in AppData and data/)]
    BW[BWatcher WinUI3: key polling + click-through overlays]
  end
  subgraph Ext["Internet"]
    S1[cozy.markets / meso.watch / meowdb / kerning.gg / g2g / classicrank]
    GH[GitHub API via gh CLI token]
    MS[maplestory.io icons]
  end
  P -->|relative /api| H
  X -->|POST scans, captures| H
  X --> S1
  BW -->|poll 127.0.0.1:8770| H
  H --> DB
  H --> F
  H -->|issue reports| GH
  H --> MS
  PS --> F
  T --> H
  T --> PS
  T --> MF
```
Trust boundaries that matter: (1) **web page elsewhere -> localhost** (DNS rebinding, cross-site POST); (2) **any other local process -> loopback
port** (no authentication); (3) **third-party page -> extension -> hub** (hostile data); (4) **hub -> GitHub with the owner's token**.

### 1.3 Repository map
One umbrella repo `or1n/or1ns-web-apps` (private) with **9 git submodules**: `shared`, `msclassic/apps/{hub,sin-builder,scroll-lab,market,
nx-portfolio,potion-market,tray}` and the Chrome extension. `personal/`, `monoframe/` and `tools/` are **git-ignored by the umbrella** (`.gitignore`)
and are separate repos. `shared` and `hub` are the load-bearing repos. A change reaches "production" (the owner's PC) by `scripts/release.mjs`
(check, secret scan, version bump, commit, push, then a manual "Submodule pointers" commit in the umbrella) [V]. Trays and BWatcher are
built by `publish.ps1` and installed to `%LOCALAPPDATA%` [V].

### 1.4 Annotated tree (condensed)
| Path | Responsibility |
|---|---|
| `shared/node/` | the one server kernel: `guard` (privacy headers, robots, scraper refusal, rate limit), `http` (send/ETag/gzip/problem+json/write refusal), `suite-server` (every suite's request pipeline), `schema`, `versioned-json`, `userdir`, `log`, `issue-report` |
| `shared/js/` | ~70 UI parts and modules: `view` (lit-html), `shell`, `bento*`, `table-view`, `central-store`, `chart`, `dialog`... |
| `shared/design/` | tokens, themes, components, bento, MapleStory UI skin (CSS) |
| `shared/vendor/lit-html` | pinned vendored library, changed only by `scripts/vendor-update.mjs` |
| `msclassic/apps/hub` | server, 7 route files, `lib/` (db, game import/link, backups, icons...), `formulas/` (pure maths + tests), `web/` (wiki, timers, vitals pages), `tools/` (WZ extract, sprite builders), `data/` (db, game extract, captures) |
| `msclassic/apps/{sin-builder,scroll-lab,market,nx-portfolio,potion-market}` | page-level apps; maths comes from the hub |
| `msclassic/apps/chrome-extensions/msclassic-market` | MV3 extension (scan jobs, passive capture) |
| `msclassic/apps/buff-watch/BWatcher` | C# .NET 10 WinUI 3: buff/alert/vitals overlays, key watcher |
| `shared/tray`, `msclassic/apps/tray`, `personal/tray` | C# tray host that runs the Node servers |
| `personal/*` | planner, resume, invoices, splitter, app-inventory: each a server + page on :8780 |
| `scripts/` | `check`, `doctor`, `release`, `sync`, `secret-scan`, `vendor-update`, `hook-lint` |
| `docs/` | API, ROADMAP (840 lines), STACK-AUDIT (783 lines), archive |

### 1.5 Size and shape [V, `git ls-files` per repo]
| Component | Version | Files | ~Lines (code, css, html, json, not vendor/data) | Test files |
|---|---|---|---|---|
| shared | 1.0.54 | 295 (134 PNG) | 10,052 | 15 |
| hub | 1.0.64 | 211 | 18,006 | 49 |
| sin-builder | 1.0.27 | 23 | 2,308 | 0 |
| scroll-lab | 1.0.12 | 7 | 1,130 | 0 |
| market | 0.0.7 | 5 | 293 | 0 |
| nx-portfolio | 1.0.12 | 456 (438 PNG) | 2,752 | 1 |
| potion-market | 0.0.11 | 63 | 1,490 | 1 |
| chrome extension | 0.39.22 | 20 | 2,940 | 0 |
| BWatcher (C#) | n/a | 24 | 2,090 | 0 |
| trays (3) | 0.0.4-0.0.6 | 5-6 each | ~100 (plus C# in shared/tray) | 0 |
| planner / resume / invoices / splitter | 0.0.5-0.0.6 | 16 / 32 / 31 / 12 | 2,449 / 1,353 / 1,970 / 518 | 1 each |
| app-inventory | 0.0.4 | 107 | 14,395 | 15 |
| monoframe | 0.0.5 | 12 | 353 | 0 |
| scripts | 0.0.6 | 12 | 411 | 2 |
| **Total** | | **~1,400 tracked files** | **~62,000 lines** | **87 test files, 248 tests** |

Roughly 570 of the files are PNG sprites/icons. Runtime dependencies: **0** for every server and page. Dev dependencies (root): 4
(`@biomejs/biome`, `@types/node`, `lit-html`, `typescript`) [V `package.json`].

---

## Chapter 2. Stack and rationale

### 2.1 Inventory
| Layer | Choice | Evidence |
|---|---|---|
| Runtime | Node >= 26.15 (`.nvmrc`, `engines`), ES modules only | `package.json` |
| Server | `node:http` plus a home-made kernel (`shared/node`); no framework | `suite-server.mjs` |
| Database | `node:sqlite` (built in), WAL, `synchronous=FULL`, `foreign_keys=ON`, `trusted_schema=OFF` | `lib/db.mjs:314` [V] |
| Frontend | native ES modules, **lit-html 3.3.3 vendored**, no bundler, no build step | `shared/js/view.mjs` |
| Styling | CSS custom properties, tokens/themes/components files, MapleStory skin | `shared/design/` |
| Native | C# .NET 10, WinUI 3 (self-contained), GDI+ layered windows | `BWatcher.csproj` |
| Extension | Chrome MV3, plain JS content scripts | `manifest.json` |
| Tooling | Biome (lint only, formatter off), TypeScript 7 as a checker (`checkJs`, `strict:false`), `node --test` | `biome.json`, `jsconfig.json` |

### 2.2 Why this and not that
* **lit-html, not React/Vue/Angular.** Wins: no virtual DOM, templates are plain tagged literals, values are always text so XSS by construction;
  small (~7 KB min) and vendored; works with native modules without a build. Costs: no component model or router (the repo built `shell`,
  `bento`, `parts`), no ecosystem of ready widgets, no dev tooling like hot reload (replaced by a build-token poll in `build-token.mjs`),
  hiring/handover is harder than for React. For a one-person local tool this trade is right; at team scale the missing conventions become the cost.
* **Zero runtime dependencies and a home-made server kernel.** Wins: no supply chain, nothing to patch, fast start, total control over headers,
  tiny footprint. Costs: every cross-cutting feature is hand-written and hand-tested (router, validation, session, CSRF, rate limits). The code
  has already grown ad-hoc routing (Chapter 4). A thin, well-known router/validator (or a small internal one) would remove most of the risk.
* **SQLite via `node:sqlite`.** Right for one writer and local data; also right for a NAS. Cost: the API is **synchronous**, so a slow query blocks
  every request on the single event loop (no worker for DB). Fine at the current scale **[I]**, a wall at multi-user.
* **Server-side maths, thin pages** (`formulas/` + tests next to it). A strong decision: one tested implementation, no divergent client copies.
* **No bundler.** Zero build-time attack surface and instant reload; many small module requests (fine on loopback, needs HTTP/2 or a bundle
  step on a NAS).

### 2.3 Dependency philosophy
Extremely minimal [V]. The only third-party code that ships is lit-html (vendored with `LICENSE` and `VERSION`, updated through a script). Lockfile
exists (`package-lock.json`) for the 4 dev tools. Risk shifts from supply chain to **maintenance of home-made primitives** and to **platform
currency**: Node 26 is the floor; the repo states "newest LTS, upgrade when a new one lands" [V AGENTS.md].

---

## Chapter 3. Frontend, UX and accessibility

* **Rendering [V].** `view.mjs` is the single drawing path: `render` (diffing), `draw` (clear once then diff), `fresh` (rebuild). No unsafe HTML
  directive is exported; the only repo-wide matches for raw HTML sinks are inside `view.mjs`'s own comments/guard, the vendored lit file and
  `scripts/check.mjs` (the ratchet). CSP has `require-trusted-types-for 'script'; trusted-types lit-html app-worker` [V `guard.mjs:25`].
* **Workers [V].** Heavy work in module workers loaded through `shared/js/worker-url.mjs` (Trusted Types policy `app-worker`), e.g. the vitals reader.
* **State [V/I].** `central-store.mjs` makes `localStorage` a **write-through cache of the hub** (`/api/appstate`), keyed by app/suite, with an
  `ownerOf()` rule and a deny regex for caches/debug. Pros: settings survive browser profile changes; one place. Cons: it monkey-patches
  `setItem`, the hub wins on load (a race with the 1.5 s abort), and it hard-codes the hub origin (`location.port === "8770"`, `:8770`), which breaks
  the "no hard-coded ports" rule and the NAS plan **[V central-store.mjs:10]**. About 20 files use `localStorage` directly; the shim syncs them
  automatically on hub pages, so that is functional, not a rule break (correction to my earlier note about the Vitals page).
* **Design system [V].** `shared/UI-DATABASE.md` lists parts and options; tokens, themes, bento layout (`bento-layout.mjs` with tests),
  collapsible sections, "arrange" mode. This is the most reusable asset in the repository.
* **Accessibility [I/U].** Rules require keyboard and ARIA on every control (`.claude/rules/ui.md`) but **no automated a11y test exists**
  **[I: none found in test names]**. Visual check of the Vitals page: the sidebar footer shows overlapping "Hub" and "Extension" labels
  and a stray slider (a shared-shell layout bug, visible in the 1500 px capture); sliders print the same value in two places; the preview box
  is mostly empty at 100 % scale. Contrast of small grey-on-dark text was not measured **[U]**.
* **UX patterns [V].** Skeletons and data states (`data-states.mjs`, tested), toasts, empty states, bug-report button, cursor skin, themes.
* **i18n [I].** There is an `i18n-dom.mjs`; coverage unknown **[U]**.

---

## Chapter 4. Backend, concurrency, observability

### 4.1 Request lifecycle (the real order) [V `suite-server.mjs`, `server.mjs`]
1. `createServer` -> `handle()`; `requestId` set (`X-Request-Id`); `finish` hook logs only errors, >3 s or when `LOG_REQUESTS=1`.
2. `shield()` (`guard.mjs`): sets privacy headers incl. CSP; answers `/robots.txt`; **returns immediately for loopback addresses**; else blocks
   scraper user-agents, then token-bucket rate limits (page / api / writeApi) with strikes and timed block.
3. `writeRefusal()` (CSRF-style): non-GET with a foreign `Origin`, `Origin: null` or `Sec-Fetch-Site: cross-site` -> 403.
4. Path decode, NUL check; `/__health`; `/api/log` POST/GET; `/shared/*` (allow-listed folders).
5. Mounted app by prefix (`potions`, `nx-portfolio`) or the **fallback**, the hub handler, which then re-runs `shield`(no-op), checks **Host**,
   `writeRefusal` with the hub's own origin allow-list, shape-checks extension POST bodies (`hasShape/checkBody`), then walks a chain of
   `if (path === ...)` blocks and five `routeX()` functions that return `null` when they did not handle the request, then static files.
6. Errors: caught at the top, `RFC 9457 problem+json` with `request_id`, no stack to the client [V `http.mjs:problem`].

### 4.2 Event-loop and concurrency [V/I]
* `node:sqlite` is synchronous; every DB call blocks the loop. `gzipSync` (level 5) and a SHA-1 ETag over the **whole body** run on every
  GET > 2 KB **[V `http.mjs:138-154`]**, so large JSON answers cost CPU twice per request.
* Startup does heavy writes on **every** start: `relinkToCozyIds`, `importGameIfNewer`, `linkGame`, `migratePrefs` (`server.mjs:60-83`). The tray
  restarts the hub on any file change, so edit-save cycles repeat them **[V code, I cost]**.
* `latestScans()` walks every item folder and reads the newest file for each, per request, unbounded **[V `server.mjs:163`]**.
* Streams: Buff Watch uses Server-Sent Events (`/api/buffwatch/state`) [V route exists]; cleanup on close was not reviewed **[U]**.
* Vitals state is in memory only, validated, last write wins (new in this session).

### 4.3 Errors, logs, observability [V]
Structured logs (`log.mjs`) with `request_id`, levels, browser errors posted to `/api/log` (50 entries, 2 KB each, 256 KB body), `/health`, `/ready`
(db answers, `user_version > 0`, details only to loopback), `scripts/doctor.mjs`. **Absent:** metrics, tracing, log rotation policy **[U]**, alerting.
Silent failure pattern: the capture handler in `server.mjs:208-256` wraps eight steps in `try { ... } catch { /* optional */ }`, hiding ingest failures.

### 4.4 Configuration
`shared/security.json` + env `MSC_SECURITY`, `PORT`, `SUITE_PORT`, `MSC_EXTENSION_IDS`, `MSC_DEV`, `PLANNER_MASTER_KEY`, `LOG_REQUESTS`. No central config schema
or validation **[V]**.

---

## Chapter 5. API and integration

### 5.1 Endpoint catalogue (from source) [V]
About **110 distinct `/api/...` paths** across `routes-api` (read), `routes-market`, `routes-data`, `routes-hubdb`, `routes-game`, `routes-catalog`,
`routes-extension`, plus `server.mjs` and each personal server. Families:

| Family | Paths (examples) | Writes? | Notes |
|---|---|---|---|
| Items/prices | `/api/items`, `/api/items/<id>`, `/api/prices`, `/api/item-detail`, `/api/sales`, `/api/market-snapshot` | no | field selection via `pickCols`, `limit` capped at 20,000 |
| Extension ingest | `/api/ingest`, `/api/catalog`, `/api/research/capture`, `/api/price-points`, `/api/jobs`, `/api/ext-log`, `/api/rate-limits` | yes | body shape-checked (`lib/ingest-shapes.mjs`) |
| Icons | `/api/icons/*` | yes | fetches maplestory.io (fixed host) |
| Game data | `/api/game/*` | no | read from the game extract |
| Buff Watch / overlay | `/api/buffwatch/{state,command,arm,press,frame,frames,open,trace,note}`, `/api/overlay*` | yes | SSE; `open` spawns Explorer |
| Vitals (new) | `/api/vitals/state`, `/api/vitals/layout` | yes | validated, state in memory, layout file with `rev` |
| Settings | `/api/prefs`, `/api/storage*`, `/api/appstate` | yes | |
| Ops | `/health`, `/ready`, `/__build`, `/api/shutdown`, `/api/log`, `/api/coverage*`, `/api/scan-plan` | some | `DEV_ONLY` set limited to loopback |
| Feedback | issue-report routes | yes | uses `gh auth token` |
| Personal | planner `/api/tasks`, `/api/calendar*`, `/api/feed/<token>.ics`, profiles, secrets | yes | header `x-planner-app` guard |

### 5.2 Contract quality
Good: relative URLs, `problem+json`, ETag/304, gzip, field groups and caps on the main item list, bounded `readBody`, schema helper
(`shared/node/schema.mjs`) and shape checks for ingest. Gaps: **no API versioning**, no OpenAPI/JSON Schema contract file (docs/API.md is 49
lines), no uniform validation layer (hand checks per route), pagination is `limit` only (no cursor), and `routes-hubdb.mjs:79` reads a POST body
with `for await (const c of req) s += c` and **no size limit** [V].

### 5.3 Outbound calls
`fetch` with timeouts to fixed hosts (maplestory.io, classicrank, meowdb); build scripts fetch catalogue pages. Planner's calendar fetch has a
proper **SSRF guard** (DNS lookup, private-range refusal, `redirect:"error"`, 15 s timeout, `planner/server.mjs:94-104`) [V]. Third-party site scraping
is done by the extension in the user's own browser session; the apps simultaneously refuse scrapers themselves (`blockAgents`), which is an
asymmetry worth being aware of for terms-of-service reasons **[I, not legal advice]**.

---

## Chapter 6. Data layer

* **Schema [V].** ~26 tables created across versioned migrations in `lib/db.mjs` (items, item_facts, scans, listings, cards, rules, sources, captures,
  price_points, jobs, item_stats, prefs, external_ids, sold_points, rate_limits, meso_prices, listing_flags, sales, market_snapshots, daily_prices,
  market_notes, item_merges, game_* tables...). Indexes exist for the hot keys (`scans(item_id,captured_at)`, `listings(item_id,price)`,
  `price_points(item_id,source,captured_at)`, `sales(item_id,sold_at)`, partial indexes on `meowdb_id`, `game_id`, `LOWER(name)`).
* **Migrations [V].** `PRAGMA user_version` with transactional steps, but **two mechanisms**: the `MIGRATIONS` list and a block "kept outside
  MIGRATIONS because the live database's user_version is already past the list's length" (`db.mjs:254-260`). That is a latent drift risk on a fresh
  database vs the live one.
* **Integrity [V].** `foreign_keys=ON`; triggers guard `item_id` existence on game tables (`game-link.mjs:151-153`); `db-audit.mjs` finds orphans; one-DB
  guard refuses start if a second `msclassic.db` exists (A3).
* **Backups [V].** Daily `VACUUM INTO` snapshot, keep 7, `checkRestore()` opens a copy and runs integrity and FK checks (`lib/backup.mjs`). Same disk
  as the database **[I]**; no off-machine copy seen **[U]**.
* **Identity [V/I].** The hardest part of the model: one item has a hub id, a game id, a meowdb id and cozy ids; merges and relinks run at start
  (`item_merges`). Powerful but fragile; the roadmap item C4 acknowledges it.
* **SQL safety [V/I].** Values are bound parameters everywhere seen. Dynamic identifiers exist (`game-ids.mjs`, `item-index.mjs`, `db-audit.mjs`,
  `game-import.mjs`, `db.mjs cols()`), derived from `PRAGMA table_info`/`sqlite_master` or fixed lists, plus `ORDER BY` allow-lists; roadmap A4 and
  `lib/sql.test.mjs` cover identifier quoting. No injectable path found.
* **Personal data [V].** Planner/invoices/CV data lives in AppData per suite, optional mirror to the server folder (`userdir.mjs`), JSON with
  atomic writes (`files.mjs`, `versioned-json.mjs`). Invoices hold real client/financial data **with no authentication beyond loopback**.
* **Privacy controls:** export/delete flows per person **[U]**.

---

## Chapter 7. Security (adversarial)

### 7.1 Threat model by deployment model
| Model | Status | Verdict |
|---|---|---|
| A. Single user, loopback only (today) | live | Adequate for remote attackers; **weak against other local processes and DNS rebinding of unauthenticated routes** |
| B. NAS behind reverse proxy, LAN/WAN | planned (STACK-AUDIT §11, ROADMAP C1-C3 "proposed") | **Not ready**: no login, no sessions, no per-profile isolation |

### 7.2 Findings (severity 0-10 against the stated attacker)
| ID | Sev | Conf | Finding | Evidence |
|---|---|---|---|---|
| SEC-01 | 6 | V/I | **No Host-header check before `/api/log` GET and shared assets.** `shield` exempts loopback sources entirely, so a DNS-rebinding page (attacker domain resolving to 127.0.0.1) is a loopback client with `Host: evil` and can read the **log tail** (paths, errors) and bypass every rate limit. `SECURITY.md` claims the guard does a "host-name check against DNS rebinding", but `guard.mjs` has none; the check exists in `http.mjs guard()` (personal apps) and `hubHandler`, not in the suite kernel. | `guard.mjs:90-107`, `suite-server.mjs:53-69`, `SECURITY.md` |
| SEC-02 | 6 | V | **No authentication; writes allowed with no Origin.** `writeRefusal` only blocks requests that *carry* a foreign Origin or `cross-site` marker; a local script/process (no Origin) can POST anywhere, including `/api/shutdown`, ingest and issue-report. | `http.mjs:164-171`, `routes-api.mjs:19` |
| SEC-03 | 5 | V | **Any Chrome extension is a trusted origin by default**: `MSC_EXTENSION_IDS` unset => `allowedOrigin` returns any `chrome-extension://` origin, with CORS and private-network headers. A malicious extension can read and write hub data. | `server.mjs:101-106` |
| SEC-04 | 5 | V | **CSP has weaknesses**: `style-src 'unsafe-inline'`; `connect-src https:` and `img-src https:` allow exfiltration to any HTTPS host if script injection ever happened; a second, different CSP lives in `http.mjs SECURITY_HEADERS` (different allowed hosts, `frame-ancestors 'none'`), so there are two sources of truth. Mitigation: `script-src 'self'` + Trusted Types make injection hard. | `guard.mjs:25`, `http.mjs:21-28` |
| SEC-05 | 5 | V | **Issue-report endpoint uses the owner's GitHub token** (`gh auth token`) to create issues and **commit screenshots into repositories**; reachable by SEC-02 style local clients. Blast radius = `or1n/*` repos the token can write. Rate limiting does not apply to loopback. | `issue-report.mjs:18-52,82-95` |
| SEC-06 | 4 | V | Unlimited POST body in `routes-hubdb.mjs:79`; default `readBody` limit is 20 MiB and the hub limit 16 MiB, buffered in memory; `/api/log` and other writes are not rate-limited for loopback. Local DoS only. | those lines |
| SEC-07 | 4 | I | **Capability URL in the path** (`/api/feed/<token>.ics`) can leak into request logs when `LOG_REQUESTS=1`; token is 24 random bytes (fine) but is long-lived with no expiry. | `planner/server.mjs:176-182` |
| SEC-08 | 4 | V | Planner master key stored in `data/.master-key` next to the encrypted file (the module comment says so); protects against casual file copies, not against someone who copies the folder. | `lib/secrets.mjs` |
| SEC-09 | 3 | V | Extension content script `core.js` runs on **all** `http://localhost/*` and `127.0.0.1/*` pages (every local dev server), extension id unpinned, `inject.js` is web-accessible to three sites (fingerprintable). | `manifest.json` |
| SEC-10 | 3 | V | `spawn("explorer.exe", [dir])` from `/api/buffwatch/open`; argument is built from a sanitised session id (`safeSession`) and a fixed root. No shell. Fine, but it is a local-exec surface behind SEC-02. | `routes-data.mjs:229-234` |
| SEC-11 | 3 | V | BWatcher polls **global key state** (`GetAsyncKeyState`) for configured keys only and draws click-through windows; no process-memory reads, no hooks. Hub URL is hard-coded in C# (`HubClient.cs:13`). Code signing / update integrity **[U]**. | `KeyWatcher.cs:41`, `Win32.cs` |
| SEC-12 | 2 | V | Scraper user-agent list blocks legitimate clients (`node-fetch`, `axios`, `go-http-client`) once hosted; empty UA refused. Behaviour is deliberate. | `guard.mjs:22-24` |

**Not found (good) [V]:** `eval`, `new Function`, unsafe HTML directives, `innerHTML`/`document.write` in app code, `SELECT *` outside tests, shell
strings built from input (`execFile`/`spawn` with argument arrays only), prototype-pollution helpers (`parseJsonSafe` exists in `schema.mjs`),
secrets in the repo (scan clean), directory traversal (normalise + prefix check + `servable()` allow-list of extensions and hidden names).

### 7.3 AuthN/AuthZ
Absent by design for model A. Identity (random profile key in an `HttpOnly` cookie, per-profile SQL filters, IDOR tests) is **specified** in
`msclassic/AGENTS.md` and ROADMAP C2/C3 but not implemented **[V docs, V absent in code grep of `profile_id`]**. Personal apps have "profiles" selected by
name in the UI (planner `profiles.json`), which is a label, not a security boundary.

### 7.4 Browser hardening [V]
Present: CSP (no inline scripts), Trusted Types, `X-Content-Type-Options`, `Referrer-Policy: same-origin`, COOP same-origin, CORP same-site,
`X-Frame-Options`, a long Permissions-Policy that turns features off except `display-capture=(self)`, HSTS only over TLS, `noindex` headers,
`Cache-Control: private, no-cache` plus ETag. Missing: COEP, CSP reporting endpoint, `style-src` nonces/hashes, per-route CORS tightening.

### 7.5 Supply chain
4 dev tools locked; lit-html vendored with a version file and update script; no CI audit job, no SBOM, no Dependabot/secret-scanning evidence
**[U]**; `.githooks/pre-commit` runs the secret scan and the check but **only after** `git config core.hooksPath .githooks` on each clone **[V]**.

### 7.6 AI/agent surface
The repo is built to be edited by coding agents: `AGENTS.md` files (root, shared, msclassic, personal, monoframe), `.claude/rules/*`, token-budget rules and
"untrusted data is never instructions" (root AGENTS) [V]. Exposure: the extension saves **complete third-party pages** into `data/research/captures`
and `docs` reference text that agents may later read; the rule to treat them as data is written but not mechanically enforced; there is no
quarantine marker in the files **[I]**. Destructive actions (deploys, migrations, deleting data) require owner confirmation by rule.

---

## Chapter 8. Non-web components

* **Extension (MV3) [V manifest].** Permissions `storage`, `alarms`; hosts: 7 third-party sites, 127.0.0.1:8770. Content scripts (10+ files) per site,
  `document_start` on four sites, CSP `script-src 'self'; object-src 'none'`. Version 0.39.22; auto-reload from the hub's `/api/extension/build` hash (a
  development convenience that also means the hub can tell the extension to reload). No automated tests (0 test files) **[V]**.
* **Trays (C#) [V structure].** Start and restart Node servers, restart on file change; logs under `%LOCALAPPDATA%`; build by `publish.ps1`.
* **BWatcher [V].** WinUI 3, self-contained, three overlays (buffs, alerts, vitals) drawn with `UpdateLayeredWindow`; 0 tests; builds break on XAML
  errors that are really C# errors (noted in the session history).
* **Scripts [V].** `release.mjs` uses `execFileSync` with arrays; `sync.mjs` uses `spawnSync("npm", ..., { shell: true })` with fixed arguments.

---

## Chapter 9. Quality, delivery, performance

### 9.1 Delivery
No CI service: **no `.github/` directory** [V]. The gate is local: `scripts/check.mjs` (tests, `tsc`, Biome lint, ratchets, secret scan) invoked by
`release.mjs` and the pre-commit hook; `release.mjs --skip-check` is accepted when a passing check ran within an hour (`release.test.mjs`). Rollback =
git revert and pointer commit; no staged rollout; database backups exist.

### 9.2 Tests [V]
87 files / 248 tests, all passing today. Distribution is uneven: hub 49 files (formulas, ingest, db, game import), shared 15, app-inventory 15, five
personal/MSClassic apps have 0-1. **No browser/E2E tests, no accessibility tests, no load tests, no extension or C# tests [V by file count].** The
route layer (`routes-*.mjs`, ~1,500 lines) has few direct tests **[I]**.

### 9.3 Static analysis scope (the ratchets look stronger than they are)
`jsconfig.json` `include` covers only `shared/js`, `shared/node` and `scripts`; `strict:false`, `noImplicitAny:false`. So "0 type errors" does **not**
cover the hub, the apps or the personal servers (about 85 % of the code) [V]. Biome lint runs on `shared msclassic/apps scripts` (not `personal`, though
`biome.json` includes it), with a short custom rule list. The `rawHtmlWrites`, `selectStar` and `hostUrls` ratchets are text scans with their own
patterns; `central-store.mjs` and `BWatcher` still hard-code port 8770 while `hostUrls` is 0 [V].

### 9.4 Performance (reasoned, not measured) [I/U]
Positive: no bundle, tiny dependency graph, ETag/304, gzip, worker offload for image reading (reader scans measured 2-5 ms per frame in my earlier session
test). Risks: synchronous SQLite and `gzipSync` on the main loop; whole-body SHA-1 ETag; unbounded `latestScans`; many unbundled module requests when
hosted; image-heavy pages (438 PNGs in nx-portfolio). No Core Web Vitals or p95 numbers exist **[U]**.

### 9.5 Documentation fidelity
Rich and mostly honest (ROADMAP statuses `verified/in_progress/proposed`, dated reviews). Drift found: (a) `SECURITY.md` says routes "still return
whole rows (`SELECT *`)" while the ratchet and grep show none; (b) `SECURITY.md` credits the guard with a DNS-rebinding host check it does not
perform (SEC-01); (c) two CSP definitions; (d) `shared/AGENTS.md` says "no `cache: no-store` in pages" while `central-store.mjs` uses it for the state
fetch. Docs volume is large (about 2,100 lines in `docs/`, plus per-app READMEs), which is a token cost for agents by the repo's own accounting.

---

## Chapter 10. Comparative benchmarking

### 10.1 The Good
1. **One server kernel for every suite** (`suite-server.mjs`): guard, write check, logging, shared assets once. Strongest structural decision.
2. **Injection-resistant UI by construction**: lit-html only, Trusted Types enforced, raw-HTML ratchet at 0, no `eval`.
3. **Ratchets and a one-command gate** (`check`, `doctor`, `release`), version-bumped releases, secret scan in hook and release.
4. **Server-side, tested maths** next to the code; browsers get results.
5. **Data safety basics**: WAL + FULL sync + FK on, single-DB guard, daily snapshot with proven restore check, atomic JSON writes with versions.
6. **Error contract**: RFC 9457 problem+json with request ids; no stacks to clients.
7. **Zero runtime dependencies**; vendored library with a controlled update path.
8. **A reusable design system and bento layout** with documented parts.
9. **Agent governance**: scoped AGENTS files, cost rules, "untrusted data" rule.
10. **Honest roadmap with status and verification dates.**

### 10.2 The Bad
1. Hand-rolled routing: `if` chains plus `routeX` functions returning `null`; `server.mjs` is a 320-line god file with a 50-line inline capture pipeline and eight silent `catch`.
2. No uniform input-validation layer; shape checks only for ingest.
3. Type-check and lint scope smaller than the code; `strict:false`.
4. Test distribution: apps, extension, native code, routes, UI untested; no E2E/a11y.
5. No CI; hooks opt-in per clone; `--skip-check` escape hatch.
6. Two migration mechanisms; heavy writes on every start; restarts on every file change.
7. Hard-coded hub port in `central-store.mjs`, BWatcher, `apps.json`, contradicting the hosting plan.
8. Two CSPs; `unsafe-inline` styles; wide `connect-src`/`img-src`.
9. Synchronous SQLite and gzip on the request path; whole-body ETags.
10. 15+ repos for ~60k lines: pointer commits, version drift between repos, slow cross-cutting changes.

### 10.3 The Ugly (fix before any hosting)
1. **No authentication and no per-person isolation** while the plan is to host (SEC-02, C1-C3 not built). Invoices and planner data are only protected by loopback.
2. **DNS rebinding / local-process exposure** of unauthenticated routes (SEC-01, SEC-02, SEC-03).
3. **Owner's GitHub token reachable through an unauthenticated route** (SEC-05).
4. **Single event loop + synchronous DB + startup relink** as a scalability wall.
5. **Third-party terms and game-asset licensing** (scraping via extension, extracted client sprites) become real risks if anything becomes public **[I]**.

### 10.4 Scorecard (current deployment model: single user, loopback)
| Dimension | Score | Why (evidence) |
|---|---|---|
| Security / injection resistance | 7 | Strong XSS/SQL/path controls; weak on local-process and rebinding (SEC-01..05) |
| Trust-boundary design | 5 | Boundaries named in docs, only partly enforced (no Host check in kernel, any extension allowed) |
| Rendering efficiency | 8 | lit-html, no bundle, workers; unmeasured |
| API hygiene | 6 | problem+json, ETag, caps; no contract file, no versioning, uneven validation |
| Data-layer integrity & scalability | 7 | WAL/FK/backups/restore check; two migration paths, sync DB, identity complexity |
| Code readability & modularity | 6 | clear `shared/` split; god `server.mjs`, long one-line functions |
| Dependency minimalism | 10 | zero runtime deps |
| Developer velocity | 8 | one-command gate, doctor, release script; multi-repo friction |
| UX & accessibility | 6 | rich design system; no a11y testing, visible shell glitches |
| Observability | 6 | request ids, health/ready, logs; no metrics/tracing |
| Test depth | 5 | 248 tests but concentrated in hub/shared; 0 E2E |
| Delivery & infra resilience | 5 | local gate only, no CI; backups good |
| Portability / hostability | 4 | hard-coded ports, Windows trays, no auth |
| Documentation fidelity | 7 | detailed and dated; a few drifts |

Weighted (security 20 %, data 15 %, UX 10 %, tests 10 %, the rest 5.7 % each): **about 6.4 / 10** for the current model; **about 4 / 10** if judged as
an internet-facing service.

### 10.5 Capability matrix
| Capability | State | Evidence |
|---|---|---|
| Authentication / sessions | absent | no `profile_id`, no login code |
| CSRF defence | partial | `writeRefusal` (Origin/Sec-Fetch-Site), custom header in personal apps |
| Strict CSP | partial | no inline scripts; `unsafe-inline` styles |
| Trusted Types | present | `guard.mjs:25` |
| Rate limiting | partial | exempts loopback |
| Input validation at boundary | partial | ingest shapes, ad hoc elsewhere |
| Migrations tested | partial | `db-version.test.mjs`; second path untested **[I]** |
| Backup restore proven | present (local) | `backup.mjs checkRestore` |
| CI enforced | absent | no `.github` |
| A11y tested | absent | |
| E2E tests | absent | |
| Structured logs | present | `log.mjs`, request ids |
| Tracing / metrics | absent | |
| SBOM / dependency audit | absent | |
| Secrets scan | present | `secret-scan.mjs`, hook, release |
| Encryption at rest | partial | planner secrets only |
| Offline support | partial | localStorage fallback in `central-store` |
| i18n | partial **[U]** | `i18n-dom.mjs` |
| Performance budget | absent | |

---

## Chapter 11. Roadmap

### Phase 1 (days 1-7): closes SEC-01..06, drift
| ID | Change | Files | Proof | Effort |
|---|---|---|---|---|
| R1 | Add a **Host allow-list check inside `shield()`/`createSuite`** for every request (loopback names + configured public names), before `/api/log` and assets | `shared/node/guard.mjs`, `suite-server.mjs` | guard test with `Host: evil.example` from loopback -> 421/403 | S |
| R2 | Require a **per-process secret header or cookie for writes** from non-page clients (token file in AppData read by tray, extension, BWatcher), reject no-Origin writes without it | `http.mjs writeRefusal`, tray, extension, BWatcher | tests: no-Origin POST without token -> 403 | M |
| R3 | Pin `MSC_EXTENSION_IDS` (write the id into config at install; default deny) | `server.mjs:101` | test: unknown extension origin -> null | S |
| R4 | Put `/api/shutdown`, issue-report and `/api/buffwatch/open` behind R2 plus a confirmation header | `routes-api.mjs`, `issue-report.mjs` | tests | S |
| R5 | Limit **all** body reads (`routes-hubdb.mjs:79` -> `readBody` with a limit); add a global default of 1 MiB with explicit opt-ins | `routes-hubdb.mjs`, `http.mjs` | 413 test | S |
| R6 | One CSP source: move to `security.json`, drop the duplicate in `http.mjs`, tighten `connect-src`/`img-src` to named hosts | `guard.mjs`, `http.mjs` | header tests | S |
| R7 | Fix doc drift (SECURITY.md host check/SELECT *, shared AGENTS cache rule) | docs | review | S |

### Phase 2 (weeks 2-4)
| ID | Change | Effort |
|---|---|---|
| R8 | Add **CI** (GitHub Actions: `node scripts/check.mjs`, secret scan, `npm audit`, SBOM) and branch protection on `main`; make hooks self-installing via `prepare` | M |
| R9 | Widen `jsconfig` to the hub, apps and personal servers; turn on `strict` per directory with a ratchet | M |
| R10 | Replace the `if`-chain with a small **route table** (`method`, `path`, `schema`, `handler`, `limits`) shared by all suites; generate `docs/API.md` and an OpenAPI file from it; move the capture pipeline out of `server.mjs` into `lib/capture-pipeline.mjs` with logged failures | L |
| R11 | Merge the two migration mechanisms; test a fresh DB equals the live schema (schema snapshot test) | M |
| R12 | Move startup relink/import into a one-shot admin job with a marker; stop doing it on tray-triggered restarts | M |
| R13 | Browser E2E + axe checks for 5 pages (Playwright run in CI), extension unit tests for parsers | L |
| R14 | Replace the hard-coded hub origin in `central-store.mjs`, BWatcher, `apps.json` with a config the server injects | S |
| R15 | Cache ETags by file mtime/hash for static files; async gzip or precompressed assets; stream large JSON | M |

### Phase 3 (months 2-6, before hosting)
Build C1-C3 as specified (shared auth core, MSClassic profiles with `HttpOnly` cookie, passkey login for Personal), with an IDOR test for every object route;
move SQLite access to a worker thread (or per-request read connections) and add p95 metrics; off-machine encrypted backups; code-sign BWatcher and trays; legal
review of scraping and game-asset use before any public page; decide whether to collapse 15 repos into fewer (monorepo with path-scoped releases).
**Owner decisions** (not engineering): hosting yes/no, public Monoframe scope, whether to keep the scraper-block policy, repository visibility.

---

## Chapter 12. Transferable lessons

**Copy these ideas elsewhere:** (1) *one server kernel with a fixed, documented request order*; (2) *lit-html + Trusted Types + a ratchet that counts raw HTML*;
(3) *ratchet file (`check-baseline.json`) that can only go down*; (4) *`doctor` script that lists every script, test and endpoint with ok/FAIL*;
(5) *`problem+json` with `request_id` echoed in logs and the UI bug-report*; (6) *backup that proves restore*; (7) *scoped agent rule files and a token budget*;
(8) *server-only maths with tests beside it*; (9) *vendoring with a version file and an update script*; (10) *design-system catalogue file (`UI-DATABASE.md`)
as the source of truth for parts*.

**Avoid:** a hand-rolled router without a schema layer; ratchets whose scan scope is narrower than the code; security claims in docs that the kernel does not
enforce; startup side-effects tied to a file-watch restarter; trusting "loopback = safe".

**Adoption candidates when comparing with another app:** auth/session design, CI and branch rules, OpenAPI contract generation, E2E and a11y suites, worker-threaded
DB access, observability (metrics/tracing), config injection for hosts, signed desktop builds. For each, check whether App B has it and how.

---

## Chapter 13. Comparison protocol
Run the same prompt on App B. Fill: scorecard (Appendix Z JSON, same keys), delta table (dimension, A, B, reason), "A should adopt from B", "B should adopt from A",
deliberate vs accidental differences (deployment model!), and a ranked top-10 list per side. Compare **like with like**: score B first against its own deployment
model, then against A's, so a hosted SaaS does not look worse than a local tool for the wrong reason.

---

## Appendix A. Commands run
`git ls-files` stats script per component (counts above); `node scripts/check.mjs` (log `data/logs/check-2026-12-15T09-52-03-818Z.log`: 87 files, 248 passed);
`git grep --recurse-submodules` for eval/Function, raw HTML sinks, `child_process`, `SELECT *`, `localStorage`, `listen(`; greps for dynamic SQL, dynamic `fetch`; `gh repo view`
(umbrella repo private); manifest and csproj reads.

## Appendix Z. Machine-readable scorecard
```json
{
  "audit": { "name": "web-apps (MSClassic, Personal, Monoframe)", "date": "2026-12-15", "commit": "umbrella main, hub 1.0.64, shared 1.0.54", "deployment_models": ["single-user loopback", "planned NAS behind proxy"] },
  "size": { "repos": 15, "files": 1400, "loc": 62000, "test_files": 87, "tests": 248, "runtime_deps": 0, "dev_deps": 4 },
  "scores": { "security": 7, "trust_boundaries": 5, "rendering": 8, "api": 6, "data": 7, "readability": 6, "dependencies": 10,
              "velocity": 8, "ux_a11y": 6, "observability": 6, "tests": 5, "delivery": 5, "portability": 4, "docs": 7 },
  "scores_if_hosted": { "overall": 4 },
  "capabilities": { "auth": "absent", "csrf": "partial", "csp_strict": "partial", "trusted_types": "present", "rate_limiting": "partial",
                    "input_validation_boundary": "partial", "migrations_tested": "partial", "backup_restore_proven": "present",
                    "ci_enforced": "absent", "a11y_tested": "absent", "e2e_tests": "absent", "structured_logs": "present", "tracing": "absent",
                    "sbom": "absent", "dependency_audit": "absent", "secrets_scan": "present", "encryption_at_rest": "partial",
                    "offline_support": "partial", "i18n": "partial", "perf_budget": "absent" },
  "findings": [
    { "id": "SEC-01", "severity": 6, "confidence": "V", "title": "No Host check before /api/log and assets; loopback exempt from guard", "evidence": "guard.mjs:90-107; suite-server.mjs:53-69", "fix_effort": "S" },
    { "id": "SEC-02", "severity": 6, "confidence": "V", "title": "No auth; no-Origin writes allowed incl. /api/shutdown", "evidence": "http.mjs:164-171; routes-api.mjs:19", "fix_effort": "M" },
    { "id": "SEC-03", "severity": 5, "confidence": "V", "title": "Any chrome-extension origin allowed by default", "evidence": "server.mjs:101-106", "fix_effort": "S" },
    { "id": "SEC-04", "severity": 5, "confidence": "V", "title": "CSP unsafe-inline styles, wide connect/img-src, two CSP sources", "evidence": "guard.mjs:25; http.mjs:21-28", "fix_effort": "S" },
    { "id": "SEC-05", "severity": 5, "confidence": "V", "title": "Issue-report route uses owner's GitHub token, unauthenticated", "evidence": "issue-report.mjs:18-95", "fix_effort": "S" },
    { "id": "SEC-06", "severity": 4, "confidence": "V", "title": "Unbounded POST body in routes-hubdb", "evidence": "routes-hubdb.mjs:79", "fix_effort": "S" },
    { "id": "ARCH-01", "severity": 4, "confidence": "V", "title": "Type/lint ratchets cover a minority of the code", "evidence": "jsconfig.json include; package.json lint script", "fix_effort": "M" },
    { "id": "OPS-01", "severity": 4, "confidence": "V", "title": "No CI; hooks opt-in; skip-check escape", "evidence": "no .github; .githooks/pre-commit", "fix_effort": "M" },
    { "id": "DATA-01", "severity": 3, "confidence": "V", "title": "Two migration mechanisms; startup relink on every restart", "evidence": "db.mjs:254-260; server.mjs:60-83", "fix_effort": "M" },
    { "id": "PERF-01", "severity": 3, "confidence": "I", "title": "Sync SQLite, gzipSync and whole-body ETag on the request path", "evidence": "http.mjs:138-154", "fix_effort": "M" }
  ]
}
```
