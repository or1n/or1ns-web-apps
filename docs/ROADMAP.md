# Roadmap: security, data and quality work (2027)

Built from `docs/STACK-AUDIT.md`, `AGENTS.md`, the hub `TODO.md` and three outside reviews (13 Dec 2026), each checked
against the code before it went in. Small steps first, big projects last. Product features stay in
`msclassic/apps/hub/TODO.md`; this file is the release-gate and engineering list.

**Status words:** `proposed` · `in_progress` · `done_unverified` (code exists) · `verified` (a named test or check proves it)
· `blocked` · `accepted_risk`. An item is `verified` only when its "Done when" check passes; write the test name or commit next to it.

**Importance:** P0 = must be done before anything is served beyond this PC · P1 = data safety and reliability · P2 = quality and cost.

---

## What the outside reviews got right, wrong or unverified

Checked on 13 Dec 2026:

| Claim | Finding |
|---|---|
| Runtime is Node 22 | Wrong: it was Node **24.12** (now 26.15.0, see A1). Its bundled SQLite is **3.50.4**, inside the range with the WAL-reset bug (fixed in 3.51.3). **Real; step A1.** |
| `personal/`, `work/`, `dev/` are not in git | Wrong: each has its own repo and is in the secret scan and `test-all`. |
| Monoframe is not in the raw-HTML scan | Wrong: it is scanned (`scripts/test-all.mjs`); the audit text was stale (fixed). |
| Duplicate `msclassic/data/msclassic.db` | Done 2026-12-13: moved to `web-apps/archive/2026-12-13/msclassic/data`. |
| `SELECT *` in routes and libs | 16 left. Steps A11 and B3. |
| Table names interpolated in `lib/item-index.mjs` | True (they come from `sqlite_master`). Step A4. |
| Hard-coded `127.0.0.1:87xx` URLs | 31 left. Step B1. |
| PRAGMAs | Only WAL, foreign keys and `busy_timeout` are set. Step A2. |
| Specific CVE numbers, arXiv ids, browser and Node release dates | Not checked. Verify each one at its source before acting on it. |
| "Owner approval before every commit" | Not adopted: committing every finished change is the house rule. Approval stays for deploys, live-data migrations, firewall and block-list changes. |

---

## Phase A: quick wins (hours each, mostly one file)

### A1. SQLite without the WAL-reset bug · P0 · verified (2026-12-13, hub `lib/db-version.test.mjs`)
Why: SQLite 3.50.4 can corrupt the database in a rare pattern: WAL mode with two connections writing and checkpointing. The hub opens more than one connection.
- [x] Node 26.15.0 LTS bundles SQLite 3.54.1; installed with nvm and in use. `node:sqlite` now uses `Database` (the new name for `DatabaseSync`). Node 24 removed.
- [x] `test-all` passes on it (131 tests); all three suites and trays restarted on it.
- [x] `openDb()` logs the SQLite version and refuses anything below 3.51.3.
- Done when: the startup log shows SQLite 3.51.3 or newer, and a test fails on a lower version.

### A2. Database settings on every connection · P1 · verified (2026-12-13, hub `lib/db-version.test.mjs`)
Why: no `synchronous` setting means the last commit can be lost on a power cut; `trusted_schema` is on by default.
- [x] Open every connection through one `openDatabase()`. It sets WAL, `synchronous=FULL`, `busy_timeout`, `foreign_keys=ON`, `trusted_schema=OFF` and `temp_store=MEMORY`.
- [x] Run `PRAGMA optimize` daily and after migrations.
- Done when: a test reads the PRAGMAs back from a fresh connection.

### A3. One database only · P0 · verified (2026-12-13; old file in work-files/archive/msclassic-db-old-2026-12-04, hub `lib/db-stray.test.mjs`)
Why: a second copy can be opened by mistake (by a script or an agent) and then the data diverges.
- [x] Check that nothing references `msclassic/data/msclassic.db`. Archive it outside `web-apps/`; ask first, because it is data.
- [x] Make the hub refuse to start when another `msclassic.db` exists inside `web-apps/`.
- Done when: a test with a planted second copy fails the startup check.

### A4. Safe SQL identifiers · P1 · verified (2026-12-13, hub `lib/sql.test.mjs`)
- [x] Add `safeIdent(name, allowList)` in a shared DB helper. Use it in `lib/item-index.mjs` and anywhere else a name is built with `${}`.
- Done when: a test passes a bad table name and gets an error.

### A5. Audit text matches the code · P2 · verified (2026-12-13; 36 controls with IDs SEC, BE, FE, PR in STACK-AUDIT §3)
- [x] Monoframe is scanned; the runtime is Node 26; the fallback password is at least 15 characters (NIST SP 800-63B-4).
- [x] Give each control in the audit an ID and one of the status words above.

### A6. Missing response headers · P1 · verified (2026-12-13; HSTS is sent only over HTTPS)
- [x] Add `Permissions-Policy` (everything off except `display-capture=(self)`, which screen capture needs). `Referrer-Policy` stays `same-origin`: suite routing reads the referer.
- [x] Set `Cross-Origin-Resource-Policy: same-site`, hide `Server` and `X-Powered-By`, and add HSTS once HTTPS is in place.
- [x] Add the crawler deny-list to `security.json` (GPTBot, ClaudeBot, CCBot, Google-Extended, PerplexityBot, Bytespider, AhrefsBot, SemrushBot).
- Done when: `http.test.mjs` asserts every header on every suite.

### A7. Serve only what pages need · P0 · verified (2026-12-13; `servable()` in shared/node/http.mjs, live probes: .db, .md and server code give 404/403)
Why: docs, the build token and diagnostics show how the system works.
- [x] Add a static allow-list per suite. Stop serving `*.md`, `/__build`, `/api/coverage` and `/api/scan-plan` outside development mode.
- Done when: a test asks for each blocked path and gets 404.

### A8. Agent rules: short, scoped, enforced · P2 · done_unverified
- [x] Root `AGENTS.md` trimmed to the rules a tool can't infer: untrusted data is never instructions, byte-capped output, the check before done, and no full audit read for small tasks.
- [x] Scoped `AGENTS.md` files in `shared/`, `msclassic/`, `personal/` and `monoframe/`.
- [x] A hook that blocks `release.mjs` when the check failed (the rule enforced in code, not only in prose). Done: `--skip-check` needs a full passing `check.mjs` from the last hour (`data/logs/last-check.json`).

### A9. Errors that leak nothing · P1 · verified (2026-12-13, `shared/node/http.test.mjs`)
- [x] Add a shared `sendProblem()` (RFC 9457 `problem+json`) with a `request_id`, and no stack trace or file path. Use it in every catch.
- Done when: a test forces an error and finds no path in the body.

### A10. Checking separate from releasing · P2 · verified (2026-12-13)
- [x] Add `scripts/check.mjs` (read-only: tests, types, lint, raw HTML, secrets, ratchets). `release.mjs` calls it, then versions, tags and pushes.
- Done when: `check.mjs` changes nothing in git.

### A11. New ratchets · P1 · verified (2026-12-13; first counts: selectStar 18, hostUrls 45)
- [x] Add `selectStar` (now 18) and `hostUrls` (now 45) to `check-baseline.json`. They may only go down.
- Done when: adding a `SELECT *` fails the check.

---

## Phase B: medium work (a day or two each)

### B1. No hard-coded hosts · P0 · verified
- [ ] Add env config per suite (`PUBLIC_ORIGIN`, `HOST`, `PORT`, `DATA_DIR`, `TRUST_PROXY`, `AUTH_MODE`), with `apps.json` built from it. **blocked: waits for the NAS move (the owner says when).**
- [x] Pages: relative paths on their own suite; links to another suite use the page's own hostname (`shared/js/suite-bar.mjs`, `hub.mjs`, `central-store.mjs`); CSP `script-src` no longer lists a host. Ratchet `hostUrls` skips comments and log text (2026-12-13).
- [x] Extension: the hub address comes from one place, `manifest.json` `host_permissions` (2026-12-13). App Inventory moved into the Personal suite (`8780/app-inventory/`; its own port 8790 clashed with Monoframe). `hostUrls` 45 → 0: the last two (claw-report's default, App Inventory's opener) now come from `shared/apps.json` (`host`, `hostAliases`, `suites.<name>.port`) through `shared/node/suites.mjs` (test `suites.test.mjs`); `SUITE_HOST` overrides the host. The hub, doctor and claw-report read their addresses from it.
- [ ] `assertSafeConfig()` at startup. **blocked: waits for the NAS move.** It refuses `AUTH_MODE=none` with private data or a non-loopback host, and refuses a loopback exemption behind a proxy.
- Done when: the `hostUrls` ratchet is 0 and the startup tests cover the bad combinations.

### B2. Extension boundary · P0 · in_progress
Why: the extension relays broad `/api/*` calls and runs one 2,100-line script on many sites. Pages it reads can hold hidden text aimed at agents.
- [x] `background.js` relay: only this extension's own scripts (`sender.id`), only the GET/POST/DELETE paths the content scripts really send, an 8 MB body cap, everything else answered 403/413 (2026-12-13, extension 0.39.16). Per-path body schemas still open.
- [ ] Split `content.js` per site (cozy, meowdb, meso.watch, classicrank, kerning, g2g) with exact `matches`.
- [ ] Add a per-device ingest token that is revocable and kept in the service worker only.
- [x] Hub `allowedOrigin`: browser pages on this PC only from the three suite origins (was any local port); extensions pinned with `MSC_EXTENSION_IDS` when set (unpacked ids change with the folder, so unset = any extension) (2026-12-13).
- Done when: tests cover a wrong sender, an unknown path, an oversized body and a missing token.

### B3. View DTOs, paging and caps · P0 · in_progress
- [x] `lib/fields.mjs` declared fields and `projectDto()`; every `SELECT *` replaced (ratchet `selectStar` 18 → 0); `scans.raw_file` (a server path) no longer reaches the browser. Test `lib/fields.test.mjs` (2026-12-13). `/api/items?fields=a,b` returns only the asked, declared fields (id always), `&sort=id` orders by item id (2026-12-13); the Wiki icon map and Sin Builder's throwing stars use it. Other callers still get every declared field.
- [ ] Add cursor paging with `limit` ≤ 100 (more on loopback), plus a compact cached search index for instant filtering.
- [ ] Add response byte budgets per route, measured first.
- Done when: `selectStar` is 0 and the DTO tests reject undeclared fields.

### B4. Logs, health and doctor · P1 · in_progress
- [x] One JSON log line shape: `t, level, service, version, src, msg`, requests add `request_id, method, route, status, duration_ms`; secret keys and secret URL query values are redacted before writing (`shared/node/log.mjs`, test `log.test.mjs`, 2026-12-13). Every suite answer carries `X-Request-Id`.
- [x] Hub `/health` (alive) and `/ready` (database answers, schema version set; 503 if not); schema and uptime only for this PC (2026-12-13).
- [x] `node scripts/doctor.mjs --json`: every check has an id and `ok`/`fail`/`unknown` (unknown when a server is off); addresses from `shared/apps.json` (2026-12-13).
- Done when: every error log line carries a `request_id` that also appears in the error the page shows.

### B5. Backups that are proven · P0 · in_progress
- [x] `VACUUM INTO` snapshot 2 minutes after the hub starts, then daily; the newest 7 kept, hand-made backups never touched (`lib/backup.mjs`, test `lib/backup.test.mjs`).
- [x] `hub/scripts/test-restore.mjs`: first pass 2026-12-13, 24 tables, 651,463 rows, integrity ok, 0 foreign-key problems, 1.1 s (`data/logs/restore-check.json`). Was: Add `scripts/test-restore.mjs`: restore the latest backup to a temporary file, then run `integrity_check`, `foreign_key_check` and row counts, and record the time taken.
- [ ] Off-device encrypted copy (NAS Hyper Backup, later Litestream if wanted). **blocked: waits for the NAS move.**
- Done when: a recorded restore pass less than 7 days old exists.

### B6. Inert captures · P1 · proposed
- [ ] Strip scripts, `on*` handlers, cookies, auth headers and query tokens before saving.
- [ ] Show captures as text or in `<iframe sandbox="">` only.
- Done when: a capture with a script shows as text and never runs.

### B7. No inline styles in the CSP · P2 · proposed
- [ ] Move `style="…${x}…"` to classes and custom properties set through `styleMap`, then drop `style-src 'unsafe-inline'`.
- Done when: the CSP has no `unsafe-inline` and the pages look the same in a screenshot check.

### B8. Shared data states · P2 · proposed
- [ ] Add `skeletonTable`, `emptyState` (no matches versus no data yet), `errorBanner` (with `request_id`) and `freshnessBadge` (source and age) to `shared/js`, listed in `UI-DATABASE.md`.
- Done when: Market, NX and Sin Builder use them.

### B9. Formulas on the server · P0 · proposed
- [ ] Move the browser `/formulas/` imports to hub endpoints that return results only, then stop serving `/formulas/`.
- Done when: `/formulas/*` returns 404 and the pages work.

### B10. Write transactions and event-loop measurement · P1 · in_progress
- [x] Every write uses `txBegin`/`txCommit`/`txRollback` or `withImmediateTx` (`lib/sql.mjs`, test `lib/sql-tx.test.mjs`, 2026-12-13). Was: Add a `withImmediateTx(db, fn)` helper (`BEGIN IMMEDIATE`, with savepoints when nested) for every multi-statement write.
- [ ] Log event-loop delay p99 and the slowest queries.
- Done when: the ingest uses the helper and a baseline for event-loop delay is recorded.

---

## Phase C: big projects (in this order)

### C1. Shared auth core · P0
Sessions in `__Host-` cookies with only a hash stored, CSRF tokens plus `Origin` and `Sec-Fetch-Site` checks, rotation on login, revocation on logout, limits. Lives in `shared/node/auth/`, with tests first.
Done when: tests cover the anonymous, wrong-session, CSRF and revoked cases on every write route.

### C2. MSClassic profiles · P0
A random profile key cookie; the display name is only a label; all per-person data filtered by `profile_id` in SQL. Your current data moves into your profile.
Done when: an IDOR test shows profile A cannot read or change profile B on every object route.

### C3. Personal login · P0
Passkey first; the fallback is a password of at least 15 characters, Argon2id and TOTP. Every route is behind the session. Recovery codes are planned.
Done when: no anonymous request to Personal gets anything except `/login`.

### C4. Canonical item identity and lineage · P1
`item_id` = game id; `item_sources` and `item_aliases`; `resolveItem()` with an unresolved queue. Facts are append-only with idempotency keys. Summaries can be rebuilt (`scripts/rebuild-rollups.mjs`). `item_stats` and `worn` are keyed by `item_id`.
Done when: fixture tests pass for all 6 sources, and a rebuild reproduces the summaries exactly.

### C5. Big tables done properly · P1
Server paging (B3) plus real row virtualisation (`@lit-labs/virtualizer`, vendored, or `content-visibility` on row groups). Chunked drawing stays as the fallback.
Done when: the Market table keeps fewer than 2,000 DOM nodes while scrolling.

### C6. Browser test gates · P2
Playwright smoke tests per app, axe-core WCAG 2.2 AA in both themes at desktop and phone width, Core Web Vitals budgets (LCP ≤ 2.5 s, INP < 200 ms, CLS < 0.1), and screenshot checks.
Done when: `check.mjs` runs them and fails on a regression.

### C7. Split the big files · P2
`content.js` (done with B2), and `routes-data.mjs` and `routes-market.mjs` by domain, with shorter lines.
Done when: no runtime file is over about 400 lines; the tests are unchanged.

### C8. Heavy reads off the main thread · P2
Read-only SQLite connections in `worker_threads` for rollups and big scans, only if B10 shows they are needed.
Done when: event-loop delay p99 is under 20 ms during a rollup.

### C9. NAS staging · P0 (before going live)
- DSM is never public (no 5000/5001 forwards, OAuth service off unless used, daily updates).
- Non-root, read-only containers.
- A reverse proxy with `TRUST_PROXY`.
- The DB on a local NAS volume.
- Personal behind Tailscale or WireGuard (or Cloudflare Access).

Done when: a staging subdomain passes the release gate below.

### C10. Repeat offenders, without self-blocks · P1
The ladder from audit §14. IP-only blocks last at most 7 days (shared mobile and CGNAT ranges). Permanent blocks go on accounts, profiles, devices and hosting ASNs, with evidence. Allow-list first.
Done when: tests show a home or mobile IP is never blocked permanently.

### C11. ASVS 5.0 L2 and an outside review · P0
The applicability matrix with evidence, then a pen test or review of the public boundaries. Go live in this order: Monoframe → MSClassic → Personal.

---

## Phase D: MSClassic features (still open from the 4 Dec plan)

Taken from `docs/archive/msclassic-roadmap-2026-12-04.md` on 2026-12-13. Done since then and left out: repo layout and data roots,
pre-commit secret check, CREDITS/LICENSE/READMEs, shared UI repo, personal apps on the shared shell, lint and type checks,
security headers and rate limits, Scroll Lab item page and routes, equip-db job. Tags: **[Chrome]** needs your browser on a site,
**[You]** only you can do it.

### D1. Finish what runs now · P1 · proposed
- [ ] Extension shows "updating, retry in a minute" with a one-click reload when a job kind is unknown.
- [ ] Every scan stores the notable stats (W.ATK, LUK, DEX, STR, crit rate and damage, W.DEF, accuracy, avoid, slots) with the item's range.
- [ ] Multi-stat filter builder (stat, operator, value; AND/OR), saved filters, sort by price per stat point; one shared part for the extension panel and Sin Builder.
- [ ] Extension panel toggle "save what I browse".

### D2. Gear Scanner · P1 · proposed
- [ ] Scan a whole category once, then filter offline (level cap, listing age, job, price cap).
- [ ] Results: icon, stats with ranges, cheapest listing, price per stat point, links.
- [ ] Cheap-item alerts per stat rule (extension badge and app notice).

### D3. Sin Workbench · P2 · proposed
- [ ] "Get data for my build": prices for exactly the chosen items, scrolls and star sets.
- [ ] Saved characters and comparing two builds.

### D4. NX Ledger · P1 · proposed
- [ ] Daily snapshot of all Cash items (usual price only), one row per item per day; portfolio value over time.
- [ ] [Chrome] Find how far cozy.markets price history goes by reading the page's own Price history call (never guess endpoints: a guess got 403).
- [ ] "Get past data" backfill that skips stored days; catalogue of all NX items.

### D5. Scroll Lab maths · P1 · proposed
- [ ] [Chrome] Listings split by condition: clean, below/at/above average, pre-scrolled; sold prices over time.
- [ ] Expected-value engine and route solver over (slots, gain); resale value of partial items; Monte Carlo test of the solver.
- [ ] Merching view: buy, scroll plan, sell at median with profit, risk, capital and time to sell; "price gap" finder.
- [ ] Rebuild the workbook's Claw routes and Self-vs-buy tables.

### D6. Knowledge base and wiki · P2 · proposed
- [ ] Item page per item, opened from every app (icon, stats, requirements, NPC price, shops, drops, crafting, price history, sources).
- [ ] [Chrome] Equipment database levels 0-60 merged by game id with a source on every field.
- [ ] Formulas, classes, skills, shops, citizenship and crafting as data; a wiki page on how our own back end works.

### D7. Site captures · P2 · proposed (all [Chrome] or [You]; read-only where the site forbids automation)
- [ ] henesys.gg: scroll simulator data, crafting recipes, damage/accuracy formulas, NPC shops and item pages.
- [ ] cozy.markets sold data and history ranges; meso.watch sale prices by stat tier (you browse).
- [ ] meowdb.com parsers per page type with fixtures (permission given, credited).
- [ ] msclassicfashion.com and henesys.store layouts for the equip preview and saved profiles; kerning.gg megaphone prices.

### D8. Extension jobs · P2 · proposed
- [ ] "+ Items on this page" and "Scan all pages" through the list API; equip-db job options (subs, jobs, max level, resume, only missing).
- [ ] New job kinds: nx-snapshot, nx-history, scroll-data; a capture viewer page in the hub (with B6 inert captures).
- [ ] Hub job queue with retries, progress bar and ETA, stop button.

### D9. Shared UI · P2 · proposed
- [ ] Bento layout cells, "on this page" jump list, item picker with live preview, item page part (with B8 data states).
- [ ] Hair and face names; maplestory.io sprites only where ids match.

## Release gate (before anything is public)
Fail when any of these is true:
- a P0 item above is not `verified`;
- secrets are found;
- a test, type check or lint fails;
- a DTO has undeclared fields;
- a private route has no auth test;
- a list has no cap;
- a security header is missing;
- the last restore test is older than 7 days or failed;
- `AUTH_MODE=none` is set on a private suite;
- a container runs as root;
- the build can't be tied to a commit.

## Phase E: game data, HUD and Maple look (added 2026-12-13)

Details and checklists: [OVERLAY-TRACKERS.md](../msclassic/docs/OVERLAY-TRACKERS.md) §5 and §6. Preset: 1366x768 and 3840x2160 full screen, UI Size Default Ratio.

### E1. HUD templates from game sprites · P1 · proposed
### E2. hud-reader: level, job, name, HP/MP/EXP, mesos, quick slots · P1 · proposed
### E3. Inventory reader: tabs, icons, counts, A/C tradeable marks · P1 · proposed
### E4. Trackers 4.1 to 4.7 (EXP/h, HP/MP alerts, mesos, potions, cooldowns, buffs, NX) · P1 · proposed
### E5. Maple-look UI kit in shared (frames, tabs, buttons, digits, gauges, cursors, colours) for web, C# and overlays · P2 · proposed
### E6. Game icons and sprites in every app, credited to Nexon · P2 · proposed
### E7. Housekeeping · P3 · proposed
- Shared tray to .NET 10 (BWatcher already is).
- tools/graph-capture: give it a repo or archive it.
- One branch name (main) for planner, resume and invoices.
- 16 items with ambiguous male/female names have no game id.
