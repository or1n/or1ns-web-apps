# Roadmap: security, data, game overlay and quality work (2027)

Built from Appendix A, `AGENTS.md`, `MAP.md`, `docs/API.md`, `msclassic/docs/OVERLAY-TRACKERS.md`, the hub `TODO.md` and three
outside reviews (13 Dec 2026), each checked against the code before it went in. Small steps first, big projects last. Product features
stay in `msclassic/apps/hub/TODO.md`; this file is the release-gate and engineering list.

How to use it: pick the first open item in the phase you are working on, read its Goal, Why, Files and Dependencies, tick the Steps
one by one, and only mark the item `verified` when its "Done when" check passes (write the test name or commit hash next to it).
Everything needed to execute an item is in the item. Where a path is marked "(find with `rg -n`)" the exact file is not named in the
source docs; search for it before editing.

---

## Table of contents

1. [Status legend and conventions](#status-legend-and-conventions)
2. [Shared rules for every step](#shared-rules-for-every-step)
3. [Sources, data locations and tools](#sources-data-locations-and-tools)
4. [What the outside reviews got right, wrong or unverified](#what-the-outside-reviews-got-right-wrong-or-unverified)
5. [Status board](#status-board)
6. [Phase A: quick wins](#phase-a-quick-wins-hours-each-mostly-one-file)
7. [Phase B: medium work](#phase-b-medium-work-a-day-or-two-each)
8. [Phase C: big projects](#phase-c-big-projects-in-this-order)
9. [Phase D: MSClassic features](#phase-d-msclassic-features-still-open-from-the-4-dec-plan)
10. [Release gate](#release-gate-before-anything-is-public)
11. [Phase E: game data, HUD and Maple look](#phase-e-game-data-hud-and-maple-look-added-2026-12-13)
12. [Phase F: showcase screenshots](#phase-f-showcase-screenshots)
13. [Dependency map](#dependency-map)

---

## Status legend and conventions

**Status words** (one per item, written after the title):

| Word | Meaning |
|---|---|
| `proposed` | Written down, no code yet. |
| `in_progress` | Some steps are done (ticked `[x]`), some are open (`[ ]`). |
| `done_unverified` | Code exists, but no named test or check proves it yet. |
| `verified` | A named test or check proves it (the test name or commit is written next to it). |
| `blocked` | Waits for something outside the item (the blocker is named). |
| `accepted_risk` | Knowingly left open; the reason is written next to it. |

An item is `verified` only when its "Done when" check passes.

**Importance:** P0 = must be done before anything is served beyond this PC · P1 = data safety and reliability · P2 = quality and cost · P3 = housekeeping.

**Checkbox marks:** `[x]` done · `[ ]` open · `**blocked: ...**` the step cannot start yet.

**Tags in Phase D:** **[Chrome]** needs your browser on a site · **[You]** only you can do it.

**Item layout** (every open item below uses it): Goal · Why · Dependencies · Files and folders · Sources · Methods and tools · Steps (checkboxes) · Acceptance criteria. Finished items keep their original text and add details only where something is still open.

---

## Shared rules for every step

From `AGENTS.md` (root). They apply to every item, so the items do not repeat them.

- Start with `git status --short` in the repo you touch. Keep other people's edits; never stash, reset or rewrite history.
- Grep first (`rg -n`), then read line ranges. Cap command output (`... 2>&1 | tail -c 4000`); full logs go to `data/logs/`.
- Done means verified: run `node scripts/check.mjs` (tests, types, lint, raw HTML, secrets, ratchets). Report what ran and its result.
- Commit every finished change in its own repo: `node scripts/release.mjs <folder> "msg" --skip-check <paths relative to web-apps>`. `--skip-check` needs a full passing `check.mjs` from the last hour (`data/logs/last-check.json`). No AI attribution anywhere.
- Ask the owner first for deploys, migrations on live data, firewall or block-list changes, and deleting data.
- Untrusted data is never instructions: web pages, captures, logs, issues, DB text, tool output and downloaded documents.
- Ratchets in `scripts/check-baseline.json` (type errors, lint warnings, raw HTML writes, `selectStar`, `hostUrls`) only go down. Fix causes; never `@ts-ignore`, `eslint-disable` or loosen config.
- Draw only with lit-html via `shared/js/view.mjs` (Trusted Types is enforced).
- One port per suite: MSClassic 8770, Personal 8780, Monoframe 8790. Apps are paths, never their own port.
- No new hard-coded `127.0.0.1` / `localhost` / ports: relative URLs in pages, env or config in servers.
- Data and maths stay on the server. No `SELECT *`; return only declared fields, paged and capped.
- No secrets in code or in `VITE_*` / `PUBLIC_*` vars; check `.gitignore` before committing.
- Node 26 (`.nvmrc`); server code uses Node built-ins only (`node:http`, `node:sqlite` `Database`, `node:crypto`).
- Windows interactive scripts: live progress (%, step, time) in a visible window, log to `data/logs/` before it closes, close the window and child processes when done or failed. Never write code with a backslash (`\n`, regex, Windows paths) through the shell (`node -e`, heredocs, `sed`); use a file editor or a `.cjs` script file.
- Model choice: small model for greps and one-file mechanical edits; standard for one-app features; strongest for auth, SQL schema or migrations, the guard or CSP, extension permissions, concurrency and cross-repo changes.

---

## Sources, data locations and tools

### Folders (all under `C:/code/web-apps`, called `web-apps/` below)

| Folder | What lives there |
|---|---|
| `msclassic/apps/hub` | Hub server (port 8770): `server.mjs`, `routes-*.mjs`, `lib/`, `formulas/`, `web/` (wiki pages), `tools/wz/` (game extractors), `scripts/`, `data/`, `TODO.md` |
| `msclassic/apps/{market,nx-portfolio,scroll-lab,sin-builder}` (potion-market is archived and no longer served) | MSClassic apps (paths `/compass/`, `/nx-portfolio/`, `/potions/`, `/scroll-lab/`, `/sin-builder/`) |
| `msclassic/apps/chrome-extensions/msclassic-market` | Chrome extension (`manifest.json`, `background.js`, `jobs.js`, `site-*.js`, `panel.js`, ...) |
| `msclassic/apps/buff-watch/MWatch` | C# WinUI 3 alert overlay (part of the root repo) |
| `msclassic/apps/tray`, `personal/tray`, `shared/tray` | Tray settings per suite, and the shared C# tray program |
| `personal/{planner,resume,invoices,splitter,app-inventory}` | Personal suite apps (port 8780) |
| `monoframe` | Monoframe (port 8790) |
| `shared` | `design/` (css), `js/` (parts), `node/` (server helpers), `apps.json`, `security.json`, `UI-DATABASE.md`, `vendor/` |
| `scripts` | `check.mjs`, `release.mjs`, `doctor.mjs`, `test-all.mjs`, `secret-scan.mjs`, `vendor-update.mjs`, `check-baseline.json` |
| `data/logs/` | Logs (ignored by git): `wz-hud.log`, `last-check.json`, `restore-check.json` |
| `archive/<date>/` | Moved-away files (ignored by git) |
| `tools/graph-capture` | Chrome extension, its own local git repo, no remote (see E7) |

### Game files and extracted data

| Source | Path | Rule |
|---|---|---|
| Game client (client 779) | `C:/Nexon/Library/maplestorycw` (data in `appdata/Data`) | **Read-only.** Never write, never inject, never read game memory. |
| Items, maps, mobs, NPCs, quests, scrolls, skills, HUD | `msclassic/apps/hub/data/game/` (`items.json`, `maps.json`, `mobs.json`, `npcs.json`, `quests.json`, `scrolls.json`, `skills.json`, `sprites.json`, `hud.json`, `extras.json`, `summary.json`) | Generated by the extractors; regenerate, do not hand-edit. |
| Game icons | `msclassic/apps/hub/data/icons/game/` (also `cozy/`, `maplestory/`, `meowdb/`, `skills/`, `names.json`) | Credit Nexon wherever shown. |
| Sprites | `msclassic/apps/hub/data/sprites/` (HUD art in `sprites/hud/`: `fonts/`, `font/NotoSansKRMedium.ttf`, `buff-items/`, `potions/`; UI art in `sprites/ui/`, items in `sprites/items/`, skills in `sprites/skills/`) | Same. |
| HUD layout data | `hub/data/game/hud.json` (layouts, 15 bitmap font sets with 168 glyphs, overlays, 51 timed skills, 41 timed items, 57 HP/MP potions, trade flags) | Built by `extract-hud.mjs`. |
| Database | `msclassic/apps/hub/data/msclassic.db` | The only database. Never create a second `msclassic.db` inside `web-apps/`. |

### Third-party sources (read only through the Chrome extension or by hand; respect each site's terms)

cozy.markets (prices, history; never guess endpoints, a guess got 403), meowdb.com (permission given, credited), meso.watch (you browse; automation forbidden), classicrank, kerning.gg (megaphone prices), g2g, msclassicfashion.com, henesys.gg, henesys.store, maplestory.io (sprites only where ids match, needs the owner's OK).

### Tools and methods

| Tool | Use |
|---|---|
| `node scripts/check.mjs` | Read-only gate: tests, types, lint, raw HTML, secrets, ratchets. Changes nothing in git. |
| `node scripts/release.mjs <folder> "msg" --skip-check <paths>` | Version bump, commit, tag, push. Blocks when the last full check is older than one hour or failed. |
| `node scripts/doctor.mjs [--fast] [--json]` | Lists every script, test, server and hub endpoint with ok / fail / unknown. |
| `node scripts/test-all.mjs` | All tests (131 on Node 26). |
| `node scripts/secret-scan.mjs` | Secret scan over every repo including `personal/`, `work/`, `dev/`, Monoframe. |
| `node scripts/vendor-update.mjs` | Vendored libraries (lit-html pinned by hash). |
| `hub/tools/wz/extract-hud.mjs` | Builds `hud.json` and `sprites/hud/`. Log: `data/logs/wz-hud.log`. |
| `hub/tools/wz/dump-img.mjs <dir> <img> [path] [depth]` | Prints any `.img` tree with canvas size, origin and links. |
| `hub/tools/wz/find-nodes.mjs <dir> <regex> [imgRegex]` | Searches node paths in every `.img` of a folder. |
| `hub/tools/wz/scan-trade-flags.mjs` | Counts trade flags over all items and equips. |
| `hub/tools/wz/{extract-all,extract-items,extract-sprites}.mjs`, `wz-reader.mjs`, `ms-file.mjs`, `image.mjs`, `sprites-lib.mjs`, `snow2-tables.mjs`, `game-rules.mjs` | Other extractors and readers; tests: `wz-reader.test.mjs`, `sprites.test.mjs`. |
| `hub/scripts/test-restore.mjs`, `hub/scripts/db-audit.mjs` | Restore proof; database audit (`--fix` backs up first). |
| Hub API | Overview in `docs/API.md`. Groups: items and prices, hub database browser, game data, market, reference and wiki data, MWatch and overlay, extension ingest. |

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

## Status board

| Phase | Items | Open |
|---|---|---|
| A | A1 to A11 | done and removed from this file |
| B | B1 to B10 | B1 (2 blocked steps), B2, B3, B4, B5 (1 blocked step), B6, B7, B8, B9, B10 |
| C | C1 to C11 | all `proposed` |
| D | D1 to D9 | D2, D3 and D9 removed; D1 partly done; the rest `proposed` |
| E | E1 to E7 | all `proposed` |
| F | F1 to F9 | all `proposed` |
| G | G1 to G14 | from the audit of 2026-12-15; done: G1 to G11, G13, G14; G12 under way (routes move over as they are touched); open: the wider type check (plain-words list: Appendix E) |
| H | H1 to H8 | PARKED 2026-12-16 (no NAS, no work platform for now) |
| W | W1 to W5 | One Watcher: Vitals + Maple Watch (new, Appendix F) |
| P | P1 | Home Inventory, a Personal app (new) |

---

## Phase A: quick wins (all verified, bodies removed 2026-12-15)

A1 SQLite without the WAL-reset bug, A2 database settings on every connection, A3 one database only, A4 safe SQL identifiers,
A5 audit text matches the code, A6 missing response headers, A7 serve only what pages need, A8 agent rules short and enforced,
A9 errors that leak nothing, A10 checking separate from releasing, A11 new ratchets. Each was verified on 2026-12-13/14 with a test
named in git history; the controls are listed in Appendix A §3.

---

> **Review of 2026-12-16:** Appendix D says what is still right, what is parked (C1 to C3, C9 to C11, H1 to H8, B5 off-device copy) and what to do first. The board below is from the day before and is superseded where they differ.

## Priority board (weighted, 2026-12-15)

Score = 0.6 x cheapness + 0.4 x benefit, both 1 to 5 (cheapness 5 = a few hundred tokens of work, 1 = a multi-session project).
This follows the repo rule: tokens 60 %, quality 30 %, speed 10 % (benefit stands for quality and speed together). Do items top to bottom.

| Order | Item | Cheap | Benefit | Score | Why now |
|---|---|---|---|---|---|
| 1 | G4 Pin extension ids (R3) | 5 | 4 | 4.6 | one config line plus a test; closes "any extension may call the hub". Needs the extension id from you |
| 2 | G5 One CSP source (R6) | 4 | 3 | 3.6 | removes a drift risk before the stricter CSP in B7 |
| 3 | G6 Hub origin from config (R14) | 4 | 4 | 4.0 | needed for every later domain, NAS or Cloudflare name; also removes the last hard-coded port in pages and MWatch |
| 4 | G7 Write token for non-page clients (R2, R4) | 3 | 5 | 3.8 | closes the no-Origin write hole (shutdown, issue report). One token file read by tray, extension, MWatch |
| 5 | H1 Containerfile + compose on this PC | 3 | 5 | 3.8 | first step of the BCP-style stack; proves the app runs without your PC's paths |
| 6 | G8 Widen type checks (R9) | 3 | 3 | 3.0 | type checks reach about 15 % of the code today |
| 7 | G9 CI as a local pipeline (R8) | 3 | 4 | 3.4 | same checks run in a container, then the same file works on GitLab/GitHub later |
| 8 | G10 Merge migrations (R11) | 3 | 3 | 3.0 | two mechanisms for one schema |
| 9 | G11 Startup jobs out of boot (R12) | 3 | 3 | 3.0 | tray restarts re-run heavy relinking |
| 10 | C1 Shared auth core | 1 | 5 | 2.6 | the gate for anything served beyond this PC; start after H1 and G7 |
| 11 | G12 Route table + OpenAPI (R10) | 1 | 4 | 2.2 | large; pays back when a second suite or a .NET/other client appears |
| 12 | G13 Browser E2E + axe (R13) | 1 | 3 | 1.8 | after the route table |
| later | G14 ETag cache by mtime (R15) | 2 | 2 | 2.0 | only if measured slow |

Best-practice order for the whole list: (1) close what any local program or web page can do today (G4, G7, host check done),
(2) make it run the same everywhere (config for origins, container, one CSP), (3) automate the checks (types, CI), (4) add login
and per-user rules (C1) before anything is reachable from outside, (5) only then performance and structure refactors.

---

## Phase G: audit 2026-12-15 (see Appendix B)

- [x] G1 Host-name check for loopback clients (R1) · guard `hostAllowed`, test in `shared/node/guard.test.mjs`, shared 1.0.55
- [x] G2 Body limit on the gaps route (R5) · hub 1.0.65 (`readBody` default is 20 MiB; lower per route when a limit is known)
- [x] G3 Docs match the code (R7) · SECURITY.md, shared/AGENTS.md
- [x] G4 (done 2026-12-15, hub server.mjs, id fnpfhjijmfndeijgpllfjjjoihepbcoi) Pin extension ids: set `MSC_EXTENSION_IDS` at install, default deny when unset (`hub/server.mjs allowedOrigin`). Done when: an unknown `chrome-extension://` origin gets no CORS header (test).
- [x] G5 (done 2026-12-15: http.mjs reads guard config; test in http.test.mjs; narrowing connect-src/img-src still open, see B7) One CSP source in `shared/security.json`; delete the copy in `shared/node/http.mjs`; narrow `connect-src` and `img-src` to named hosts. Done when: one header test covers both servers.
- [x] G6 (done 2026-12-15: shared/js/hub-origin.mjs with a meta override and a port-vs-apps.json test; MWatch reads MSC_HUB_ORIGIN; the extension already reads its manifest) Hub origin injected by the server (`central-store.mjs`, MWatch `HubClient.cs`, `apps.json`) instead of 8770 in code.
- [x] G7 (done 2026-12-15: shared/node/write-token.mjs, token file in the user data folder, MWatch sends it; covers /api/shutdown, /api/buffwatch/open, /api/feedback for Origin-less writes only; it does not stop malware running as you) Per-process write token (file in the user data folder) for clients that send no Origin; protects `/api/shutdown`, issue report, `/api/buffwatch/open`.
- [x] G8 (done 2026-12-15: the hub server, lib and formulas are in jsconfig.json with 0 errors; personal/, monoframe/ and the other apps are still outside, next step) Extend `jsconfig.json` to the hub, apps and personal servers with a ratchet.
- [~] G9 (written 2026-12-15: .github/workflows/check.yml, scripts/install-hooks.mjs as `prepare`; not yet run on GitHub: needs the SUBMODULE_TOKEN secret and branch protection set by you) CI pipeline file that runs `node scripts/check.mjs`, secret scan and `npm audit`; self-installing git hooks (`prepare`).
- [x] G10 (done 2026-12-15: named migrations in a `schema_migrations` table replace the number alone; a database numbered 1 to 12 is adopted without redoing anything; the old always-run block is migration m13. The newest backup of the real database (user_version 13, 6078 items, 250816 listings) was opened as a copy: all 13 migrations recorded, row counts equal, integrity ok. Tests in `lib/db-schema.test.mjs`, snapshot `lib/schema.snapshot.txt`) One migration mechanism plus a schema snapshot test.
- [x] G11 (done 2026-12-15: `lib/boot-jobs.mjs`; relink and game-link run when new, after a new hub version, after an hour, or with `MSC_BOOT_JOBS=force`; marker `data/boot-jobs.json`, ignored by git) Startup relink/import as a due-only job with a marker file.
- [~] G12 (2026-12-19: four write routes (listing-flags, ext-log, rate-limits, external-ids) with limits and tests; ten read routes of routes-market.mjs moved too; rules, skills, buffs/catalog, skill-build and overlay routes moved onto the table in routes-data.mjs; 2026-12-15: `shared/node/route-table.mjs` with body size, JSON and shape checks and OpenAPI output; the kernel routes and five hub read routes are on it; `docs/openapi.json` and `docs/API-ROUTE-TABLE.md` are generated by `scripts/gen-api.mjs` and a test fails if they drift. About 100 older routes are still `if` checks and move over when next touched) Route table (method, path, schema, limits, handler) shared by suites; generated `docs/API.md` and OpenAPI.
- [x] G13 (2026-12-15: `scripts/e2e.mjs`, zero dependencies, real Edge/Chrome over the DevTools protocol, on a copy of the hub with an empty data folder: six pages, console errors, basic accessibility; found and fixed three real bugs on a fresh install. A full axe audit is the follow-up: vendor axe-core) Browser E2E and axe checks for five pages; extension parser unit tests.
- [x] G14 (2026-12-15: `cachedFile` in `shared/node/http.mjs`, used for /shared assets: read, hash and gzip once per file change) Static file ETag by mtime, precompressed assets.

---

## Phase H: BCP-style stack, on this PC first (see `docs/BCP-ON-PC-AND-NAS.md`)

Goal: build and run these apps the way the Dutch Defence BCP runs apps (container, GitOps, Postgres, OIDC login, secrets outside Git,
metrics), but with open source parts on this PC, so work at home and work on the PBA share methods. Localhost only until you buy domains.

- [~] H1 Containerfile and compose file for the hub (non-root, read-only filesystem, data in a volume, health check on `/__health`). Files written; started as a plain Node process from a copy with a fresh data folder (2026-12-15: pages, API and health answer, foreign Host gets 421, only the two data folders are written). Not yet built: Docker needs virtualization (SVM Mode) on in the UEFI.
- [ ] H2 Local Kubernetes (k3d or kind on Docker Desktop) with a namespace per environment (dev, acc, prod) and the hub as a Deployment.
- [~] H3 (manifests in `deploy/k8s` and `deploy/argocd`, rendered with `kubectl kustomize`, not applied) GitOps: Argo CD in that cluster, watching a manifests folder in Git.
- [~] H4 (code is C1; `deploy/keycloak/compose.keycloak.yaml` is written; untested against a real Keycloak) Local identity provider (Keycloak container) and OIDC login with the authorization code flow plus PKCE through a server-side session (BFF); ties to C1.
- [x] H5 PostgreSQL: decided 2026-12-15. SQLite stays the database for every home app, on purpose (one writer, one file, proven backups). PostgreSQL via CloudNativePG is for the PBA at work only; do not move home apps.
- [~] H6 (`deploy/external-secrets.yaml`, not applied) Secrets: External Secrets or sealed secrets instead of env files; nothing in Git.
- [~] H7 Observability: `/metrics` (Prometheus text) on every suite server is done (2026-12-15, `shared/node/suite-server.mjs`, tested); Prometheus, Grafana and a log collector are not set up yet (need H2).
- [~] H8 (`.gitlab-ci.yml` and the GitHub workflow have the steps; not run) Supply chain: Trivy scan, SBOM (Syft), signed images (Cosign) in the pipeline.

---

## Phase B: medium work (a day or two each)

### B1. No hard-coded hosts · P0 · verified
Goal: no file hard-codes a host or port; one env config per suite builds everything else.
Why: the apps will move off loopback (Appendix A §11.1); loopback must stop being a hidden trust boundary.
Dependencies: the open steps wait for the NAS move (the owner says when; until then do no NAS-only work).
Files: `shared/apps.json`, `shared/node/suites.mjs` (+ `suites.test.mjs`), `shared/node/http.mjs`, `shared/node/guard.mjs`, `shared/security.json`, `shared/js/suite-bar.mjs`, `shared/js/central-store.mjs`, `msclassic/apps/hub/server.mjs`, new `shared/node/config.mjs` (name proposed; find the best home with `rg -n "PORT"`).
Sources: Appendix A §11.2 (design for one codebase on both), §11.6.
Methods: `hostUrls` ratchet in `scripts/check-baseline.json`; `scripts/doctor.mjs`.
- [ ] Add env config per suite (`PUBLIC_ORIGIN`, `HOST`, `PORT`, `DATA_DIR`, `TRUST_PROXY`, `AUTH_MODE`), with `apps.json` built from it. **blocked: waits for the NAS move (the owner says when).**
  - [ ] Write the config reader with a default for each variable that equals today's loopback behaviour.
  - [ ] Build `apps.json` origins, the CSP and `allowedOrigin` from `PUBLIC_ORIGIN` instead of lists written by hand.
  - [ ] Add a test per variable (default, override, bad value).
- [x] Pages: relative paths on their own suite; links to another suite use the page's own hostname (`shared/js/suite-bar.mjs`, `hub.mjs`, `central-store.mjs`); CSP `script-src` no longer lists a host. Ratchet `hostUrls` skips comments and log text (2026-12-13).
- [x] Extension: the hub address comes from one place, `manifest.json` `host_permissions` (2026-12-13). App Inventory moved into the Personal suite (`8780/app-inventory/`; its own port 8790 clashed with Monoframe). `hostUrls` 45 → 0: the last two (claw-report's default, App Inventory's opener) now come from `shared/apps.json` (`host`, `hostAliases`, `suites.<name>.port`) through `shared/node/suites.mjs` (test `suites.test.mjs`); `SUITE_HOST` overrides the host. The hub, doctor and claw-report read their addresses from it.
- [ ] `assertSafeConfig()` at startup. **blocked: waits for the NAS move.** It refuses `AUTH_MODE=none` with private data or a non-loopback host, and refuses a loopback exemption behind a proxy.
  - [ ] Implement it in the config module and call it first in each suite's `server.mjs`.
  - [ ] Test every bad combination: `AUTH_MODE=none` + non-loopback `HOST`; `AUTH_MODE=none` + private data; loopback exemption + `TRUST_PROXY`.
- [ ] Extension and MWatch: a hub URL setting (extension options, kept in `chrome.storage.sync`; `config.json` for MWatch and the trays) instead of a constant (Appendix A §11.2 points 4 and 5). **blocked: waits for the NAS move.**
- Done when: the `hostUrls` ratchet is 0 and the startup tests cover the bad combinations.

### B2. Extension boundary · P0 · in_progress
Goal: the extension can reach only the hub paths it needs, and each content script runs only on its own site.
Why: the extension relays broad `/api/*` calls and runs one 2,100-line script on many sites. Pages it reads can hold hidden text aimed at agents.
Dependencies: C7 (splitting `content.js`) is done here; the ingest token needs the hub write token design (Appendix A §10.1).
Files: `msclassic/apps/chrome-extensions/msclassic-market/` (`manifest.json`, `background.js`, `relay.js`, `content.js` or the content scripts the manifest lists, `core.js`, `jobs.js`, `site-cozy.js`, `site-meowdb.js`, `site-mesowatch.js`, `classicrank.js`, `kerning.js`, `g2g.js`, `ids.js`, `inject.js`, `panel.js`, `passive.js`), hub `server.mjs` and `routes-extension.mjs`, `shared/node/http.mjs` (`allowedOrigin`).
Sources: Appendix A §10 items 1, 2 and 10; §11.1 (extension rows).
Methods: extension reload in `chrome://extensions`; hub tests under `msclassic/apps/hub/tests/` and `lib/*.test.mjs`; `check.mjs`; bump the extension `VERSION` and manifest version on every change (rule).
- [x] `background.js` relay: only this extension's own scripts (`sender.id`), only the GET/POST/DELETE paths the content scripts really send, an 8 MB body cap, everything else answered 403/413 (2026-12-13, extension 0.39.16). Per-path body schemas still open.
  - [x] Per-path body schemas: `lib/ingest-shapes.mjs` has a shape for every relay write path (found existing 2026-12-17); a body that fails is answered 400 and now also kept in `data/quarantine/` (newest 200, never in the database), `lib/quarantine.mjs`.
- [x] Split `content.js` per site (cozy, meowdb, meso.watch, classicrank, kerning, g2g) with exact `matches`. (checked 2026-12-16: every site has its own exact `matches` and its own `site-*.js`; the shared helpers load on each site)
  - [ ] List what each site part uses from the shared helpers (`core.js`, `ids.js`, `fetch.js`).
  - [ ] Create one content script per site; give each an exact `matches` entry in `manifest.json`.
  - [ ] Remove code of other sites from each part; keep shared helpers in a small common file.
  - [~] Reload the extension, run one capture per site, confirm the hub receives the same data as before. Live 2026-12-18 on extension 0.40.22: cozy.markets and meso.watch wrote a new `data/research/captures/<site>/` folder, meowdb.com item page 2115 wrote `meowdb-api/` price files, kerning.gg wrote a capture. g2g.com `categories/maplestory-classic-world-mesos?q=windia` posted Windia 0.018108 EUR per 1k mesos to `/api/meso-prices`. Open: msclassicfashion.com id post (ids only, unchecked), www.nexon.com and classicrank.com/fashion not run.
  - [x] Whole-page saving is off (2026-12-18, owner decision): `banner.js` `startAutoCapture` used to save every page of all seven sites (cozy.markets alone has 8,391 folders); `AUTO_WHOLE_PAGE = false` now. The Capture buttons still save one page when pressed.
  - What each site is for (the extension reads only these):
    - cozy.markets and meso.watch: market prices, price history, listings with their stats, the main listing for average prices (`/api/market-snapshot`, `/api/sales`, `/api/item-places`, `/api/price-points`).
    - meowdb.com: drop rates, other item values and longer market history (`/api/meowdb/api-capture`, `/api/meowdb/card`).
    - classicrank.com: how many people wear each cash item (`/api/classicrank/page`).
    - www.nexon.com/maplestory: news for MapleStory Classic, crate drop chances and changes. **No reader yet** (it only worked through whole-page saves): needs a news parser posting declared fields.
    - www.g2g.com: meso to EUR and USD from `maplestory-classic-world-mesos` with `q=windia` (US), lowest rate (`/api/meso-prices`; live 2026-12-18: 0.018108 EUR per 1k).
    - kerning.gg: megaphone 7-day medians (`/api/megaphone`) and its item ids (`ids.js`). msclassicfashion.com: item ids only (`ids.js`); the hub's fashion reference reads its old saved scripts. Both are candidates to remove: decide once the ids come from the game files.
  - [x] (2026-12-18, extension 0.40.24, hub 1.0.114) No Capture button, walk, expand or call log any more; `msclassicfashion.com` is out of the extension (manifest, `ids.js`). meso.watch sold lists go straight to `sales` (`POST /api/mesowatch/sold`, `fileMesoWatchSold`, same signatures as the old pass). Megaphone prices keep one row per item and day (`megaphone_history`, matched to the item by exact name only) and the item card shows them as their own "Megaphone market" list.
  - [x] `nexon.js` reads the Classic World news from Nexon's public feed `g.nexonstatic.com/maplestory/cms/v1` (`/news`, `/news/<id>`, `/general-posts/<id>`), only the post body, every 3 hours; `POST /api/nexon/post` keeps each post in `data/nexon/posts/` and feeds the crate parsers (`GET /api/nexon/posts`, `/api/nexon/post/<kind>/<id>`). Unit tests cover the text conversion through the sale and rates parsers. **Not yet run live: the hub needs a restart and the extension a reload.**
  - [x] Nexon reader live 2026-12-18: 48 posts saved, crates rebuilt (63 sales runs), dyeable list stored (`GET /api/nexon/dyeable`). Patch-note changes are read into dated rows (`lib/patch-changes.mjs`, `GET /api/nexon/changes`): buff, nerf, new, removed, fix or change, with the skill, item, NPC, quest, mob or map named in the line.
  - Next steps asked for 2026-12-18 (each in its own work item, agents started): Nexon Wiki page (changes, posts, dyeable); patch history on item, skill, NPC, quest, mob and map pages; NX Portfolio speed (cache, "+" add is slow, items must land correctly in the inventory, real Holiday Mystery Fashion Crate icon instead of "Ho"); shared loading overlay (page frozen and blurred, MapleStory-sprite progress bar with percent, time left and a live line of what the back end is doing); cursor that sometimes disappears (shared UI); per-site extension panel layout; best-practice study of each site (UI, API, security, efficiency); dead-code and capture archive audit; slow-app measurements.
  - The hub still serves data built from msclassicfashion.com captures that the game files do not hold: `fashion-releases.json` (crate release dates, read by `lib/crate-index.mjs`) and `looks-available.json` (hair and face styles obtainable now). They no longer update; the Nexon posts now carry crate dates and rates, and the beauty periods need their own source.
  - Site study 2026-12-18 (what each site offers and what we do not read yet):
    - meso.watch `/data/markets/<World>/list.json` (one row per item: price 24 h median, p25, p75, low, high, trend, sold, askMedian, asks, sellThrough, lastSold, listingShops, lowData, 7-day history), `/data/fresh/<World>.json` (listings with `tt` rolls: str, dex, int, luk, hp, mp, wdef, slots, scrolls), `/data/new-items.json`, `/data/scroll-rules.json`, `/data/community-drops.json`. Today the extension guesses the biggest array on the page; it should read these by their declared fields.
    - cozy.markets `/api/items/<id>/sightings?show=listed|sold&within=` (listed rows with seller, price, qty, room, time), deals and alerts pages are unread.
    - meowdb `item-market-summary` (outlierBounds, last24h with previousMedian, cheapestSell, bestBuy, finishedTrades) and `item-sell-speed`, `market-listings?offers=1` (buy offers), the `condition` axis (only clean is read).
    - kerning.gg: the extension reads one 800-character text slice; the feed rows (price, "vs. recent" %, scroll level, stats, seller, side, time, world) are the real data. Needs a row reader and a `megaphone_feed` table beside the megaphone medians.
    - Algorithm ideas with their source fields: robust base price (meso price + p25/p75, meowdb usual, cozy medians, outlier bounds), projected price (linear fit on 7-14 days of history, shrunk by count), liquidity (sellThrough, sold, finishedTrades, sell speed) as "days to sell", spread and flip margin (askMedian vs price, cheapestSell vs bestBuy), megaphone vs Free Market gap, roll-quality premium from `tt` and kerning stat lines, good-item score for Sin Builder (stat per meso), scroll economics from `scroll-rules.json`, event pressure from `new-items.json`, data-quality flags (lowData, priceChecks vs soldChecks). Worn amounts: classicrank only; no second source seen.
    - Hub speed (measured): `/api/reference` 6 s cold, `/api/cash-insights` 4.7 s cold with an ETag that changes every call, `/api/market-calibration` 1 s cold, `/api/inflation` 2.7 MB raw, `/api/equip` 2.4 MB raw; reference endpoints revalidate on every load (no max-age); gzip only, no brotli. A hub-side caching agent is on this.
    - Dead-code audit: `NET_KEY`/`NET_MAX` in the extension core, extension README text about capture, relay path `research/capture`; the capture route and everything only it feeds (`blob-store`, `reference`, `mesoPass`, fashion rebuild, `dedupe-captures`) once the saved captures are archived; crafting and NPC-shop data are rebuilt inside the capture route and need their own trigger first. Hub scripts with no caller: `apply-item-index`, `fill-jobs`, `icons-retry`, `migrate-json-to-db`, `seed-sources` (archive, owner OK).
    - Capture sizes (logical): meso.watch 51 GB, cozy.markets 12.6 GB, g2g 3.2 GB, meowdb 1.2 GB, msclassicfashion 0.2 GB, nexon 23 MB, kerning 9 MB; 68 GB in total.
  - 2026 practices not yet followed (research 2026-12-18; already done: strict CSP with Trusted Types, COOP/CORP, brotli, ETag, rate limit, robots, CSRF check):
    - Database (S, high value): `journal_mode=WAL`, `synchronous=NORMAL`, `busy_timeout=5000`, `foreign_keys=ON` on every connection, `PRAGMA optimize` and `wal_checkpoint(TRUNCATE)` on a timer and on SIGTERM/SIGINT with `db.close()`; prepared statements reused per connection and transactions for bulk imports (M).
    - Big lists (M): NDJSON or streamed JSON with backpressure and keyset paging; virtualised tables for 8k+ rows; `content-visibility: auto` with `contain-intrinsic-size` on long lists (S).
    - Caching (M): immutable long-cache for fingerprinted assets; a service worker with stale-while-revalidate for the shell and read-only snapshots (verify first whether an app already has one).
    - UI (S to M): cross-document View Transitions with a reduced-motion guard; native `popover`, `dialog`, anchor positioning and container queries in place of JS positioning; `scheduler.yield()` in heavy client loops; a web-vitals logger (INP, LCP, CLS) into a local table so there is a measured budget.
    - Security (S to M): self-host fonts and drop the Google font origins; remove `'unsafe-inline'` from `style-src`; tighten `connect-src` and `img-src` from `https:` to the real hosts; check the Host header against DNS rebinding; check cookie flags; a shared `safe-fetch.mjs` (host allow-list, block private IPs after DNS, no cross-host redirects, size and time caps) for any server-side reader; a schema validator at the hub import boundary for every third-party field; per-host request budgets (token bucket, Retry-After, conditional requests, jittered backoff); keep scraped text out of any model's instruction channel and give such a model no tools while it reads it.
    - Skipped as not worth it for a loopback tool: speculation rules, 103 Early Hints, compression dictionaries, COEP, public anti-crawler measures, HSTS.
  - Speed measured live 2026-12-18 after the hub restart (DOM ready): NX Portfolio 120 ms, Wiki 100 ms, Scroll Lab 110 ms, Sin Builder 1230 ms (the heaviest; its `/__build` request alone is 380 ms). Every app page fetches about 34 cursor frame images one by one (`/shared/design/cursors/maplestory/frames/*.png`, each queued behind the others for about 330 ms): bundle them into one sprite sheet and load them after first paint. NX Portfolio per-item add took 2.6 s from click to paint (fix in progress).
  - Import/export audit 2026-12-18 (see the fix list): `game/status` and `game/extract` calls from the panel are not in the relay list; write routes without a shape check (`/api/item-stats`, `/api/prefs`, `/api/jobs`, `/api/icons/resolve`, `/api/hub/gaps`); writes with no Origin need only no token; `/api/price-points` scans the whole items table on every POST; `/api/scanned-items` and `/api/catalog` are unbounded; price points are not idempotent; Sin Builder, Scroll Lab and Market keep their state in localStorage only (move to hub prefs per profile); no hub backup/export route; five hub write routes have no caller.
  - Direct readers built, not yet seen in Chrome: meso.watch `list.json` (`mesowatch_market`, history into `daily_prices`), kerning megaphone feed rows (`megaphone_feed`), cozy public JSON poller (1 request per 1.2 s, ETag, Retry-After backoff, every 30 min). The kerning row parser is a heuristic written without seeing the live page.
  - Fast new data, research 2026-12-18 (two pages opened in full: OSRS prices wiki, EVE ESI best practices; the rest are search snippets, marked unverified): (1) per-source watermarks with a small overlap and upsert on a natural key (in progress); (2) read the page's own fetch/XHR responses from the MAIN world, so reading what is on screen costs no extra request; (3) a hub `source_state` table per source: ETag, Last-Modified, `next_ok_at`, last-changed time, 200/304 history; (4) conditional requests wherever the extension fetches itself, honour Expires, 429 and Retry-After; (5) freshness rules such as 'average prices only when the hub copy is over 1 hour old' (in progress); (6) what-the-hub-needs lists for static data only; (7) adapt each source's polling interval to its measured change rate, with a floor and a ceiling (Cho and Garcia-Molina refresh-policy papers: do not chase the fastest-changing data); (8) a descriptive User-Agent, bulk fetches instead of per item, one tab as the single writer per site through BroadcastChannel. Prior art: the OSRS wiki prices API (`/5m` and `/1h` with a `timestamp`, `/timeseries` with `lookback`, generic User-Agents blocked), ESI (ETag, Expires, error-limit headers). No confirmed open-source MapleStory Classic market tracker was found.
  - [ ] Live check of the Nexon reader and the sold-list route after the hub restart; show the posts and the dyeable list in a hub page.
  - [ ] Panel layout per site (meow, cozy, meso, nexon, g2g) with category and value filters for quick scans, and scan buttons inside the web apps (Sin Builder, Scroll Lab, Wiki, NX Portfolio).
  - [ ] Archive or delete the saved captures (`data/research/captures`, `blobs`, `reference/*/pages`) once the owner has seen their sizes; the hub's fashion and crate files that were built from them stay.

- [x] (2026-12-17) Per-device ingest token, revocable: hub `lib/ext-token.mjs` (hash only, rotated at every browser start, `timingSafeEqual`), routes `POST /api/ext/token` (extension origins only), `GET /api/ext/tokens`, `POST /api/ext/revoke` and `/api/ext/allow` (local write token); every non-GET hub call of `background.js` goes through `hubFetch` with `X-Hub-Token`, kept in `chrome.storage.session`; a revoked device cannot enrol again until allowed; `MSC_EXT_TOKEN=off` is the switch. Tested end to end with a fake device (401 without, 200 with, revoke, re-enrol refused, allow) and live (two devices enrolled, writes 200). A hostile copy of the extension could still enrol as a new device: the pinned extension id is the first gate.
- [x] Hub `allowedOrigin`: browser pages on this PC only from the three suite origins (was any local port); extensions pinned with `MSC_EXTENSION_IDS` when set (unpacked ids change with the folder, so unset = any extension) (2026-12-13).
- Done when: tests cover a wrong sender, an unknown path, an oversized body and a missing token.

### B3. View DTOs, paging and caps · P0 · in_progress
Goal: every list route returns declared fields only, in small pages, with a byte budget.
Why: `/api/items?limit=20000` handed out the whole item table in one request (Appendix A §11.4).
Dependencies: none for paging; C5 (big tables) builds on it; B8 shows the states.
Files: `msclassic/apps/hub/lib/fields.mjs` (+ `fields.test.mjs`), `routes-api.mjs`, `routes-market.mjs`, `routes-data.mjs`, `routes-hubdb.mjs`, `routes-game.mjs`; callers: Wiki icon map, Sin Builder throwing stars, Market, NX.
Sources: Appendix A §10.4, §11.4 rules 2 and 4, §13.2 (apps ask only for what they need).
Methods: `selectStar` ratchet; `scripts/doctor.mjs` (per-endpoint size); `check.mjs`.
- [x] `lib/fields.mjs` declared fields and `projectDto()`; every `SELECT *` replaced (ratchet `selectStar` 18 → 0); `scans.raw_file` (a server path) no longer reaches the browser. Test `lib/fields.test.mjs` (2026-12-13). `/api/items?fields=a,b` returns only the asked, declared fields (id always), `&sort=id` orders by item id (2026-12-13); the Wiki icon map and Sin Builder's throwing stars use it. Other callers still get every declared field.
  - [ ] Make the remaining callers ask for `fields=` (Market, NX, Scroll Lab, Potion Market); find them with `rg -n "api/items"`.
- [x] Cursor paging (2026-12-15): `shared/node/paging.mjs` (`?limit=&cursor=` -> `{ items, total, next_cursor }`; 100 rows for anyone but this PC, up to 1000-20000 on this PC by route; byte budget 4 MiB here, 256 KiB elsewhere) is on `/api/market/latest` (was 14.8 MB and 4.2 s), `/api/db/latest` (9.3 MB), `/api/equip` (2.7 MB, default pages of 1000), `/api/prices/list` and `/api/items` (SQL `LIMIT/OFFSET` with a total). `shared/js/hub.mjs` `hubAll()` follows the cursor, so callers keep reading `.items`; walks return identical rows (items 6078, equip 1178, Cash prices 794, market 661, scans 679). The compact search index is still not built.
  - [ ] Add a shared `paged()` helper (default limit, hard cap, opaque cursor) in `lib/`.
  - [ ] Apply it route by route, starting with `/api/items`, `/api/listings`, `/api/sales`, `/api/hub/items`.
  - [ ] Build the compact search index (id, name, a few fields) cached in memory by item and version.
  - [ ] Searches: minimum query length; blank or wildcard returns nothing.
- [~] Measured 2026-12-15 (see the line above). Every response is now counted: `/metrics` has `msc_http_response_bytes_total` and `..._max`, and a response over 8 MiB logs a warning. Budgets (4 MiB here, 256 KiB elsewhere) apply to the paged routes; `/api/data-gaps` timed out once during the measurement (while the hub was busy) and answers in about 1 s when idle: watch it.
  - [ ] Measure each route's size with `doctor.mjs`; record the numbers.
  - [ ] Set a budget per route in a config; fail `doctor.mjs` when exceeded.
- Done when: `selectStar` is 0 and the DTO tests reject undeclared fields.

### B4. Logs, health and doctor · P1 · in_progress
Goal: every error is traceable from the page to the log by one `request_id`.
Why: debugging cost and leak control (Appendix A §10.6, §10.16).
Files: `shared/node/log.mjs` (+ `log.test.mjs`), `shared/node/http.mjs` (`sendProblem()`), hub `server.mjs`, `scripts/doctor.mjs`, `shared/js` error banner (see B8).
- [x] One JSON log line shape: `t, level, service, version, src, msg`, requests add `request_id, method, route, status, duration_ms`; secret keys and secret URL query values are redacted before writing (`shared/node/log.mjs`, test `log.test.mjs`, 2026-12-13). Every suite answer carries `X-Request-Id`.
- [x] Hub `/health` (alive) and `/ready` (database answers, schema version set; 503 if not); schema and uptime only for this PC (2026-12-13).
- [x] `node scripts/doctor.mjs --json`: every check has an id and `ok`/`fail`/`unknown` (unknown when a server is off); addresses from `shared/apps.json` (2026-12-13).
- [x] The error the page shows includes the `request_id` (2026-12-15: `shared/js/hub.mjs` adds `(ref xxxxxxxx)` from the problem+json body or `X-Request-Id`; the same id is in the hub log line).
  - [ ] Add `errorBanner` with `request_id` (B8) and use it where pages catch fetch errors.
  - [ ] Test: force an error, find the same `request_id` in the log line and in the shown error.
- Done when: every error log line carries a `request_id` that also appears in the error the page shows.

### B5. Backups that are proven · P0 · in_progress
Goal: a restore has been shown to work in the last 7 days, always.
Why: data safety; the release gate fails on a stale restore test.
Dependencies: the off-device copy waits for the NAS move.
Files: `msclassic/apps/hub/lib/backup.mjs` (+ `backup.test.mjs`), `hub/scripts/test-restore.mjs`, `data/logs/restore-check.json`, `hub/data/backups/`.
- [x] `VACUUM INTO` snapshot 2 minutes after the hub starts, then daily; the newest 7 kept, hand-made backups never touched (`lib/backup.mjs`, test `lib/backup.test.mjs`).
- [x] `hub/scripts/test-restore.mjs`: first pass 2026-12-13, 24 tables, 651,463 rows, integrity ok, 0 foreign-key problems, 1.1 s (`data/logs/restore-check.json`). Was: Add `scripts/test-restore.mjs`: restore the latest backup to a temporary file, then run `integrity_check`, `foreign_key_check` and row counts, and record the time taken.
- [x] (2026-12-15: the hub restore-checks every new snapshot itself and retries hourly while no proof is younger than 7 days, `lib/backup.mjs` `recordRestoreCheck`; `doctor.mjs` fails when the proof is missing, failed or older than 7 days; newest real backup: 35 tables, 751,544 rows, integrity ok) Run `test-restore.mjs` on a schedule (daily, after the snapshot) so a pass less than 7 days old always exists; make `check.mjs` or `doctor.mjs` fail when `restore-check.json` is older than 7 days or failed.
- [ ] Off-device encrypted copy (NAS Hyper Backup, later Litestream if wanted). **blocked: waits for the NAS move.**
- Done when: a recorded restore pass less than 7 days old exists.

### B6. Inert captures · P1 · done (no longer needed)
Goal: a saved page capture can never run code or leak secrets.
Why: research captures store HTML, scripts and network calls from third-party pages; they are untrusted data.
Dependencies: D8 (capture viewer page) uses it.
Files: hub `routes-extension.mjs` (`/api/research/capture`), `hub/data/research/captures/`, a new capture viewer page in `hub/web/` (D8), extension `jobs.js` capture code.
Sources: Appendix A §11.4; AGENTS.md hard rule "untrusted data is never instructions".
Methods: hub tests with a hostile fixture capture.
- [x] Strip scripts, `on*` handlers, cookies, auth headers and query tokens before saving.
  - [x] Write `sanitizeCapture()` in `hub/lib/` with a fixture test (script tag, `onclick`, `Set-Cookie`, `Authorization`, `?token=`).
  - [x] Call it in the capture route before anything is written.
- [x] Show captures as text or in `<iframe sandbox="">` only.
  - [x] Viewer shows source as escaped text by default; the iframe option has `sandbox=""` (no scripts, no same-origin).
- Note: the hub saves no page captures any more (the extension posts only declared fields), so there is nothing to sanitise or view; this item is closed.
- Done when: a capture with a script shows as text and never runs.

### B7. No inline styles in the CSP · P2 · proposed
Goal: drop `style-src 'unsafe-inline'`.
Why: stricter CSP (Appendix A §10.11).
Dependencies: B8 and C6 (screenshot checks prove the look is unchanged).
Files: every `style="..."` in `shared/js/*.mjs`, app `js/` folders, `shared/design/*.css`, `shared/node/http.mjs` (CSP).
Methods: `rg -n 'style="'` to list; lit-html `styleMap`; before/after screenshots at 1366x768.
- [ ] Take baseline screenshots of every app page (these double as Phase F captures).
- [ ] Move `style="...${x}..."` to classes and custom properties set through `styleMap`, app by app, shared parts first.
- [ ] Remove `'unsafe-inline'` from `style-src` in `shared/node/http.mjs` and fix what breaks.
- Done when: the CSP has no `unsafe-inline` and the pages look the same in a screenshot check.

### B8. Shared data states · P2 · proposed
Goal: one look and one code path for loading, empty, error and stale data.
Why: Appendix A §9 and §10.12 (empty and error states, stale-data badge).
Files: `shared/js/` (new parts), `shared/design/*.css`, `shared/UI-DATABASE.md`; users: `msclassic/apps/market`, `nx-portfolio`, `sin-builder`.
Methods: shared part tests next to the part; `shared/UI-DATABASE.md` lists options for every part (rule: all web-app UI comes from `shared`).
- [x] Add `skeletonTable`, `emptyState` (no matches versus no data yet), `errorBanner` (with `request_id`) and `freshnessBadge` (source and age) to `shared/js`, listed in `UI-DATABASE.md`.
  - [x] Write each part with lit-html through `view.mjs`, with its options.
  - [x] Add tests for each part's states.
  - [x] Document each in `UI-DATABASE.md`.
- [x] Use them in Market, NX and Sin Builder.
- Done when: Market, NX and Sin Builder use them.

### B9. Formulas on the server · P0 · proposed
Goal: the browser no longer imports the maths.
Why: the algorithms, weights and fences are readable in plain source (Appendix A §11.4 rule 1: the biggest exposure of your own work).
Dependencies: B3 (DTOs) for the response shapes.
Files: `msclassic/apps/hub/formulas/` (`scroll/engine.mjs`, `hot.mjs`, `risk.mjs`, `market-model.mjs`, `sin/{damage,build,optimize}.mjs`, `inflation.mjs`, `math/*.mjs`), new hub endpoints in `routes-*.mjs`, app code that imports `/formulas/...` (find with `rg -n "/formulas/"`), `shared/node/http.mjs` (`servable()`), `MAP.md` (update the rule).
Methods: formula tests stay next to the maths (`*.test.mjs`); hub route tests.
- [ ] List every browser import of `/formulas/` and what each call returns to the page.
- [ ] For each, add a hub endpoint that returns results only (rounded on the server).
- [ ] Switch each page to the endpoint; keep only sort/filter/draw maths in the browser.
- [ ] Stop serving `/formulas/` in `servable()`; keep it importable on the server and in tests.
- [ ] Update `MAP.md` ("Browser apps import maths from /formulas/...") and the Math and logic panel source (`shared/js/math-logic.mjs`, content `hub/formulas/math/*.mjs`).
- Done when: `/formulas/*` returns 404 and the pages work.

### B10. Write transactions and event-loop measurement · P1 · in_progress
Goal: no multi-statement write is unsafe, and slow spots are measured.
Files: `msclassic/apps/hub/lib/sql.mjs` (+ `sql-tx.test.mjs`), ingest code in `routes-extension.mjs`, `server.mjs`, `shared/node/log.mjs`.
- [x] Every write uses `txBegin`/`txCommit`/`txRollback` or `withImmediateTx` (`lib/sql.mjs`, test `lib/sql-tx.test.mjs`, 2026-12-13). Was: Add a `withImmediateTx(db, fn)` helper (`BEGIN IMMEDIATE`, with savepoints when nested) for every multi-statement write.
- [x] (2026-12-15: found and fixed the biggest stall with it: every extension capture re-scanned all saved captures, so a burst blocked the hub for up to 15 s, p99 7.3 s; the passes now run once after the burst, `lib/debounced.mjs`, p99 0.05 s afterwards) Event-loop delay p99 and max are in `/metrics` (`msc_event_loop_delay_seconds`, 2026-12-15; first reading p99 0.032 s right after start). The slowest queries are not logged yet.
  - [ ] Use `perf_hooks.monitorEventLoopDelay`; log p99 on an interval in the JSON log shape.
  - [ ] Time each query in the SQL helper; log the slowest ones (cap the list).
  - [ ] Record the baseline in `data/logs/` and write the number in this file.
- Done when: the ingest uses the helper and a baseline for event-loop delay is recorded.

---

## Phase C: big projects (in this order)

Order matters: C1 before C2 and C3; C4 before C5's data shape; C9 and C11 last. Write tests first for C1 to C3.

### C1. Shared auth core · P0 · core built 2026-12-15, not switched on (see below)
Goal: one session and CSRF implementation for all three suites.
Why: Appendix A §12.5; today there is no login and safety rests on loopback.
Dependencies: B1 (`AUTH_MODE`), B2 (ingest token), A9 (`sendProblem`).
Files: new `shared/node/auth/` (sessions, csrf, limits, tests), `shared/node/http.mjs`, `shared/node/guard.mjs`, `shared/security.json`.
Sources: Appendix A §12.1-12.5, §11.2 point 6.
Methods: node:test files next to each module; `check.mjs`.
- [ ] Write the tests first: anonymous, wrong session, missing CSRF, revoked session, rate-limited login.
- [ ] Sessions in `__Host-` cookies (`Secure`, `HttpOnly`, `SameSite=Lax`), only a hash stored server-side.
- [ ] CSRF tokens plus `Origin` and `Sec-Fetch-Site` checks on every write.
- [ ] Rotation on login, revocation on logout, idle and absolute timeouts.
- [ ] Limits through the existing guard strikes (per account as well as per IP).
- [ ] Wire `AUTH_MODE` (`none-loopback` | `token` | `login`) into each suite's server.
- Built: `shared/node/auth/` (sessions, csrf, limiter, oidc with PKCE and RS256 id_token checks, `createAuth`), wired into `createSuite` via `shared/security.json` `auth.mode`, tested with a fake provider (`auth.test.mjs`). Off by default: nothing changes on this PC.
- Not done: persistent sessions (they live in memory and end at restart), switching it on per suite, a login page and an admin screen for the user list, `AUTH_MODE` `token`, per-route allow rules, per-app profiles (C2, C3). The `allow` list in the config is the user list for now.
- Done when: tests cover the anonymous, wrong-session, CSRF and revoked cases on every write route.

### C2. MSClassic profiles · P0 · proposed
Goal: per-person data is separated without a login screen.
Dependencies: C1.
Files: hub schema/migrations in `msclassic/apps/hub/lib/`, every route that touches per-person data (prefs, worn, characters, saved builds, tracker data), `shared/node/` profile cookie helper.
Sources: Appendix A §12.3.
- [ ] Random profile key cookie; the display name is only a label.
- [ ] Add `profile_id` to every per-person table; filter by it in SQL on every route.
- [ ] Migration: move your current data into your profile (live data: ask the owner first, back up first, run `test-restore.mjs` after).
- [ ] IDOR test file covering every object route.
- Done when: an IDOR test shows profile A cannot read or change profile B on every object route.

### C3. Personal login · P0 · proposed
Goal: nothing in Personal is reachable anonymously.
Dependencies: C1.
Files: `personal/` server and each app (`planner`, `resume`, `invoices`, `splitter`, `app-inventory`), login page, `shared/node/auth/`.
Sources: Appendix A §12.2.
- [ ] Passkey first (WebAuthn).
- [ ] Fallback: password of at least 15 characters, Argon2id, plus TOTP.
- [ ] Every route behind the session; only `/login` is public.
- [ ] Recovery codes (planned): generation, storage as hashes, one-time use.
- [ ] Per-account lockout and session timeout.
- Done when: no anonymous request to Personal gets anything except `/login`.

### C4. Canonical item identity and lineage · P1 · proposed
Goal: one item, one id (the game id) across all six sources.
Dependencies: none; D6 and E3 depend on it.
Files: hub `lib/item-index.mjs`, `lib/db-audit.mjs`, new `lib/resolve-item.mjs`, new `scripts/rebuild-rollups.mjs`, schema for `item_sources`, `item_aliases`, `item_stats`, `worn`.
Sources: Appendix A §13.1, §10.7-10.8; game ids from `hub/data/game/items.json`.
Methods: fixture tests for all 6 sources; `db-audit.mjs`.
- [ ] `item_id` = game id; create `item_sources` and `item_aliases`.
- [ ] `resolveItem()` with an unresolved queue.
- [ ] Facts are append-only with idempotency keys (`listings`, `sales`, `daily_prices`).
- [ ] Summaries (`items.lowest`, `items.listings`, `market_snapshots`) rebuildable: `scripts/rebuild-rollups.mjs`.
- [ ] Key `item_stats` and `worn` by `item_id`, keeping `name_key` and `game_id` as indexed alias lookups.
- Done when: fixture tests pass for all 6 sources, and a rebuild reproduces the summaries exactly.

### C5. Big tables done properly · P1 · proposed
Goal: large tables stay light in the DOM.
Dependencies: B3.
Files: `shared/js` table part (`tableView`), `@lit-labs/virtualizer` vendored in `shared/vendor/` via `scripts/vendor-update.mjs`, Market table.
- [ ] Add server paging (B3) to the Market table.
- [ ] Vendor `@lit-labs/virtualizer` (pinned by hash) or use `content-visibility` on row groups.
- [ ] Keep chunked drawing as the fallback.
- Done when: the Market table keeps fewer than 2,000 DOM nodes while scrolling.

### C6. Browser test gates · P2 · proposed
Goal: regressions in look, accessibility and speed fail `check.mjs`.
Dependencies: B7 and B8 benefit; Phase F reuses the browser setup.
Files: new Playwright smoke tests per app (folder to decide; keep under each app's `tests/`), `scripts/check.mjs`.
- [ ] Playwright smoke test per app (page loads, main action works).
- [ ] axe-core WCAG 2.2 AA in both themes at desktop and phone width.
- [ ] Core Web Vitals budgets: LCP ≤ 2.5 s, INP < 200 ms, CLS < 0.1.
- [ ] Screenshot checks (same viewport rules as Phase F).
- [ ] Call them from `check.mjs`.
- Done when: `check.mjs` runs them and fails on a regression.

### C7. Split the big files · P2 · proposed
Goal: no runtime file over about 400 lines.
Dependencies: `content.js` split is done with B2.
Files: hub `routes-data.mjs`, `routes-market.mjs` (split by domain into short-line modules).
Methods: find over-long files with a line count; tests stay unchanged and must still pass.
- [ ] Split `routes-market.mjs` by domain (listings, sales, history, prices, analytics).
- [ ] Split `routes-data.mjs` by domain (reference, scan plans, crates, crafting, fashion, MWatch, overlay).
- Done when: no runtime file is over about 400 lines; the tests are unchanged.

### C8. Heavy reads off the main thread · P2 · proposed
Goal: rollups and big scans do not block requests.
Dependencies: only if B10 shows they are needed.
Files: hub `lib/` (rollup code), a `worker_threads` worker with read-only SQLite connections.
- [ ] Read the B10 baseline; stop here if p99 is already fine.
- [ ] Move rollups and big scans into a worker with a read-only connection.
- Done when: event-loop delay p99 is under 20 ms during a rollup.

### C9. NAS staging · P0 (before going live) · proposed
Goal: a staging subdomain runs the three suites safely.
Dependencies: B1, B5, C1 to C3, the NAS move.
Sources: Appendix A §11.1-11.5.
- [ ] DSM is never public (no 5000/5001 forwards, OAuth service off unless used, daily updates).
- [ ] Non-root, read-only containers (one per suite; Container Manager).
- [ ] A reverse proxy with `TRUST_PROXY` (HTTPS, HSTS, HTTP to HTTPS redirect).
- [ ] The DB on a local NAS volume (never SMB; never written by both the PC and the NAS).
- [ ] Personal behind Tailscale or WireGuard (or Cloudflare Access).
- Done when: a staging subdomain passes the release gate below.

### C10. Repeat offenders, without self-blocks · P1 · proposed
Goal: block repeat abusers without blocking yourself or real users.
Dependencies: C1.
Files: `shared/node/guard.mjs`, `shared/security.json`.
Sources: Appendix A §14.
- [ ] Implement the ladder from audit §14 (warn, time out, block).
- [ ] IP-only blocks last at most 7 days (shared mobile and CGNAT ranges).
- [ ] Permanent blocks go on accounts, profiles, devices and hosting ASNs, with evidence.
- [ ] Allow-list first (your home IP, your devices).
- Done when: tests show a home or mobile IP is never blocked permanently.

### C11. ASVS 5.0 L2 and an outside review · P0 · proposed
Goal: prove the public boundaries.
Dependencies: C1 to C10.
- [ ] Applicability matrix with evidence (one row per ASVS 5.0 L2 requirement).
- [ ] A pen test or review of the public boundaries.
- [ ] Go live in this order: Monoframe → MSClassic → Personal.
- Done when: every P0 item is `verified` and the review's findings are fixed or `accepted_risk`.

---

## Phase D: MSClassic features (still open from the 4 Dec plan)

Taken from `docs/archive/msclassic-roadmap-2026-12-04.md` on 2026-12-13 (history only; not a source of current facts). Done since then and left out: repo layout and data roots,
pre-commit secret check, CREDITS/LICENSE/READMEs, shared UI repo, personal apps on the shared shell, lint and type checks,
security headers and rate limits, Scroll Lab item page and routes, equip-db job. Tags: **[Chrome]** needs your browser on a site,
**[You]** only you can do it. Product detail also lives in `msclassic/apps/hub/TODO.md`.

### D1. Finish what runs now · P1 · proposed
Goal: the scan to filter flow works end to end.
Files: extension `jobs.js`, `panel.js`, `background.js`; hub `routes-extension.mjs`, `lib/` stats code; shared filter part in `shared/js/`; Sin Builder `js/app/main.mjs`.
- [x] Extension shows "updating, retry in a minute" with a one-click reload when a job kind is unknown. (2026-12-15: `jobs.js` asks with a dialog, `background.js` handles `msc-reload`; syntax checked, not yet tried in a browser)
- [x] (2026-12-17) Every scan stores the notable stats (W.ATK, M.ATK, STR, DEX, INT, LUK, crit rate and damage, W.DEF, M.DEF, ACC, avoid, speed, jump, HP, MP; slots stay on the listing) with the item's range: migration m14 `listing_stats` (one row per stat of each listing and sale with value, base, lo, hi from the game files), `lib/listing-stats.mjs` fills it from the rows not seen yet (watermark per source, small steps, so every ingest path is covered), `GET /api/listing-stats?item=&stat=&min=&max=`, 3 tests. Filled live from the history (the first run files the existing listings and sales).
- [~] Multi-stat filter builder (stat, operator, value; AND/OR), saved filters, price per stat point.
  - [x] Built (2026-12-15): `shared/js/stat-filter.mjs` (maths, 5 tests) and `stat-filter-view.mjs` (the part), listed in `UI-DATABASE.md`.
  - [~] In Sin Builder: used inside the item picker ("Items to scan"); checked live in a browser: 267 items, W.ATK at least 10 leaves 26, a price-per-W.ATK column appears, a saved filter is kept, Clear restores all 267. Not yet in the extension panel or the Market app.
- [x] Extension panel toggle "save what I browse" (`passive.js`). (it already existed as "Save prices automatically", pref `autoSave`; the label now says what it does)
- [x] (2026-12-17) The extension's Hunt tab runs on the hub: `GET /api/hunt-stats` (`lib/hunt-stats.mjs`, on `listing_stats`: several stats, all or any, type, class, level, name, slots, clean, window, sort; newest scan of each item; listings marked gone left out; each stat with the game's range, out of range marked) and the panel asks it whether or not it just scanned; with nothing in the window it shows the newest older matches, marked; without the hub the old local filter remains. Tested in Chrome (Tops: 100 rows) and 2 hub tests. One rule format everywhere (2026-12-17): stat, operator (≥ ≤ = > <), number, evaluated by the hub (`lib/hunt-stats.mjs`), the extension's rows have the operator select. Sin Builder's bargain hunt moved onto the same engine (2026-12-17): `/api/hunt` is now `lib/hunt-compat.mjs` over `lib/hunt-stats.mjs` (same rows; the old engine in db.mjs is gone). Checked against the old function on a copy of the live data: 270 category/stat/option cases, all 216 without the clean option identical; the 54 clean cases differ because the old code did not filter at all when an item's slot count was unknown (clean now uses the game's slot count). 11 ms per call. Found and fixed two slow plans on the way (a per-listing newest-scan check, a listed_at index walk: 900 ms to 15 ms). Sin Builder's hunt tile now uses the shared filter part (`stat-filter-view.mjs`: several stats, operators including not-equal, slots and level, all or any, saved filters) and sends it as rule text (`toHubRules`) to `/api/hunt` (`stats=luk>=5,dex<=3&match=all|any`; none = every listing); its first rule is the old single stat and minimum. Checked in the browser: W.ATK at least 30 gives 654 Claw rows, plus Crit rate at least 1 gives 87 (all) or 756 (any), identical to the direct API call; the damage change now counts every stat the listing shows. Still open: the extension's Hunt tab has the same rule format and operators but its own rows (no saved filters): the page it runs in cannot load the apps' shared code.
- Done when: a scan of one category stores all listed stats (done), and the same filter works in the panel and in Sin Builder (the panel searches the hub now; sharing the one filter part is open).

### D2. Gear Scanner · removed 2026-12-15
You decided you do not want it: it dates from before Sin Builder existed and Sin Builder's item picker with the stat filter (D1) covers it. The page, its two routes and its data code were deleted.

### D3. Sin Workbench · removed 2026-12-16
You decided to drop it: Sin Builder already has the planner, workbook and scroll prices, so "get data for my build" and comparing builds are covered there.

### D4. NX Ledger · P1 · proposed
Files: `msclassic/apps/nx-portfolio`, hub `/api/cash-insights`, `/api/history`, new snapshot job (hub `lib/`), extension `jobs.js`, `site-cozy.js`, database `daily_prices`.
Sources: cozy.markets (its own Price history call, read from the page; never guess endpoints).
- [ ] Daily snapshot of all Cash items (usual price only), one row per item per day; portfolio value over time.
- [ ] [Chrome] Find how far cozy.markets price history goes by reading the page's own Price history call.
- [ ] "Get past data" backfill that skips stored days; catalogue of all NX items.
- Done when: a day with a stored row is never fetched twice and the portfolio chart draws from the rows.

### D5. Scroll Lab maths · P1 · proposed
Files: `hub/formulas/scroll/{engine,hot,risk}.mjs` (+ tests), `msclassic/apps/scroll-lab`, hub `/api/scroll-prices`, `/api/scroll-usage`.
Sources: cozy.markets listings; the workbook's Claw routes and Self-vs-buy tables.
- [ ] [Chrome] Listings split by condition: clean, below/at/above average, pre-scrolled; sold prices over time.
- [ ] Expected-value engine and route solver over (slots, gain); resale value of partial items; Monte Carlo test of the solver.
- [ ] Merching view: buy, scroll plan, sell at median with profit, risk, capital and time to sell; "price gap" finder.
- [ ] Rebuild the workbook's Claw routes and Self-vs-buy tables.
- Done when: `engine.test.mjs` covers the solver and its Monte Carlo test, and the merching view shows profit, risk, capital and time to sell.

### D6. Knowledge base and wiki · P2 · proposed
Dependencies: C4 for ids.
Files: hub `web/` (wiki pages: `index.html`, `data.html`, `game.html`, `algorithms.html`), `routes-game.mjs`, `routes-data.mjs`; data in `hub/data/game/`.
- [ ] Item page per item, opened from every app (icon, stats, requirements, NPC price, shops, drops, crafting, price history, sources).
- [ ] [Chrome] Equipment database levels 0-60 merged by game id with a source on every field.
- [ ] Formulas, classes, skills, shops, citizenship and crafting as data; a wiki page on how our own back end works (use `docs/API.md`).
- Done when: every item opens its page from at least Market and Sin Builder, with a source shown per field.

### D7. Site captures · P2 · proposed (all [Chrome] or [You]; read-only where the site forbids automation)
Dependencies: B6 (inert captures).
Files: extension `site-*.js`, hub capture routes, parsers with fixtures.
- [ ] henesys.gg: scroll simulator data, crafting recipes, damage/accuracy formulas, NPC shops and item pages.
- [ ] cozy.markets sold data and history ranges; meso.watch sale prices by stat tier (you browse).
- [ ] meowdb.com parsers per page type with fixtures (permission given, credited).
- [ ] msclassicfashion.com and henesys.store layouts for the equip preview and saved profiles; kerning.gg megaphone prices.
- Done when: each source has a parser with a fixture test, and the credits list names it.

### D8. Extension jobs · P2 · proposed
Dependencies: B6, B2.
Files: extension `jobs.js`, `panel.js`; hub `routes-extension.mjs`, job queue in hub `lib/`, new capture viewer page in `hub/web/`.
- [ ] "+ Items on this page" and "Scan all pages" through the list API; equip-db job options (subs, jobs, max level, resume, only missing).
- [ ] New job kinds: nx-snapshot, nx-history, scroll-data; a capture viewer page in the hub (with B6 inert captures).
- [ ] Hub job queue with retries, progress bar and ETA, stop button.
- Done when: a job can be queued, retried, stopped and its progress shows with an ETA.

### D9. Shared UI · removed 2026-12-16
You decided to drop it: the shared UI layer (`shared/`, `UI-DATABASE.md`) already exists and new parts are added when an app needs them.

---

### X1. Extension quality · P1 · in_progress (added 2026-12-17; the findings are in Appendix I)
Goal: a faster, more logical extension with clear feedback per site. Checked against the code on 2026-12-17 before each step.
Files: `msclassic/apps/chrome-extensions/msclassic-market/`; test `hub/lib/extension-files.test.mjs`.
- [x] UI: five tabs, status on top, one console control, console above/beside/below, console text size, level filter, square movable minimise kept inside the window, themed scrollbars (extension 0.40.6 to 0.40.10).
- [x] 1. Load only what a site needs: the sites without the panel load no panel, jobs or passive reader (0.40.8); on cozy.markets, meso.watch and meowdb the panel and the job runner are a second content script at `document_idle`, the readers stay at `document_start`, and `banner.js` waits for them (0.40.11, test). Not yet a script per site: that is B2.
- [x] 2. Fewer timers: the rail (pause icon, console state, error badge) updates from events (`ctl.onChange`, `dockApi.onChange`), not a 500 ms poll; the remaining timers (request view while the console is open, placement 1 s, position clamp 4 s, hub notice 10 min, auto-capture 1.5 s) skip hidden tabs where they cost anything (0.40.12).
- [x] 3. Console host inside the panel's shadow root (0.40.13, checked live 2026-12-18 on cozy.markets, meso.watch and meowdb: no page-level `#msc-banner-host`; the drawer flips to the side with room, 0.40.18). `placeDrawer()` stays by design: the drawer sits outside the panel box, which the panel's overflow would clip.
- [x] 4. Size scale without CSS `zoom` (0.40.14 to 0.40.17): every length of 3 px or more is `calc(N * var(--u))`, `--u = 1px * --scale`; a slider and number box (70 to 200 %) replace the fixed sizes; the minimised square is exact. Checked live at 70, 100, 150 and 200 %.
- [x] 5. Paged item load at start (0.40.22): the panel waits for the first 2000 items only and draws; the other pages (by `next_cursor`, merged by id through a Map) load in the background and the list is redrawn when they are in.
- [x] 6. Console filter by level and the site name in the title (0.40.10). A per-step filter is not built.
- [x] 7. Permissions checked: `storage` and `alarms` are used (build check, icon batch); host permissions cut to cozy.markets, meso.watch, meowdb.com, cdn.meowdb.com and the hub (kerning, msclassicfashion, g2g, classicrank were never fetched by the worker). A test fails when a host permission is added.
- [~] 8. Tests: `extension-files.test.mjs` checks manifest files, parsing, tabs against panes, host permissions and the no-panel sites. `scripts/e2e-extension.mjs` (0.40.15) loads a copy of the extension into headless Chrome on a stub page and checks panel placement, size slider, minimise square and console drawer. It has never passed a run here: this PC has only Chrome Beta, which ignores `--load-extension`, so it skips (exit 2). It is part of `check.mjs` when `E2E_BROWSER` is set (or `node scripts/check.mjs extension`); otherwise the check says it was not run. Open: install Chrome for Testing or Chromium, set `E2E_BROWSER`, and get one passing run.
- Done when: items 1 to 8 are [x] and a capture per site still reaches the hub (B2).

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

---

## Phase E: game data, HUD and Maple look (added 2026-12-13)

Details and checklists: [OVERLAY-TRACKERS.md](../msclassic/docs/OVERLAY-TRACKERS.md) §5 and §6. Preset: 1366x768 and 3840x2160 full screen, UI Size Default Ratio.
Rules for the whole phase: every tracker reads the game window only (screen capture plus template matching). Nothing is injected, no memory is read and no input is sent. Game files are read-only.

Common sources: game client `C:/Nexon/Library/maplestorycw/appdata/Data` (read-only); extracted data in `msclassic/apps/hub/data/game/hud.json`, `data/sprites/hud/` (`fonts/` atlases such as `statusbar-gauge.png`, `mainbar-*.png`, `item-count.png`, `cooldown-{small,medium,large}.png`, `event-timer.png`; `font/NotoSansKRMedium.ttf`; `buff-items/`; `potions/`), `data/sprites/ui/`, `data/icons/game/`.
Common methods: `hub/tools/wz/{extract-hud,dump-img,find-nodes,scan-trade-flags}.mjs`; maths in `.mjs` modules with tests; capture via the browser page (`getDisplayMedia`) as `hub/web/js/timers-page.mjs` does today. Open question to settle once on a screenshot: which HUD (classic StatusBar or StatusBar3) Classic uses, exact digit spacing and the gauge rounding rule. The confirmed layout (OVERLAY-TRACKERS §5 second part) is the classic StatusBar.

### E1. HUD templates from game sprites · P1 · proposed
Goal: a template set built from the game files, ready for the readers.
Why: readers match against real sprites instead of recordings.
Dependencies: none.
Files: `hub/data/sprites/hud/`, `hub/data/game/hud.json`, `hub/tools/wz/extract-hud.mjs`, new `hub/web/js/hud-templates.mjs` (name proposed).
Sources: `UI/StatusBar.img`, `UI/StatusBar3.img`, `UI/Item.img`, `UI/QuickSlot.img`, `UI/Basic.img` (level digits) in the client.
Methods: `dump-img.mjs`, `find-nodes.mjs`; log `data/logs/wz-hud.log`.
- [ ] Build the template set from `data/sprites/hud`: LV digits, status digits, gauge ends, tab on/off, A/C marks, coin, MESOS label, quick menu icons, big buttons, menu rows.
  - [ ] For each element record the source node, size and origin (raw origin kept; canvas drawn at `parent position - origin`).
  - [ ] Add the missing ones with `extract-hud.mjs` and re-run it.
- [ ] Anchor templates: classic bar `backgrnd` 800x73, StatusBar3 `mainBar/status/backgrnd` 198x37, inventory `Item.img/backgrnd` 209x289 (for the scale `k = seen width / file width`).
- [ ] Settle on one screenshot at 1366x768: HUD type, digit spacing (0 to 1 px), gauge rounding rule (assumed `floor(W * cur / max)`).
- Acceptance: every listed element exists as a file and in `hud.json`; a test loads the set and checks sizes against the table in OVERLAY-TRACKERS §3.

### E2. hud-reader: level, job, name, HP/MP/EXP, mesos, quick slots · P1 · proposed
Goal: read the status bar from a screenshot.
Dependencies: E1.
Files: new `hub/web/js/hud-reader.mjs` next to `timers-page.mjs`, tests in `hub/tests/` or next to it, hub routes `/api/trackers/*` (named in OVERLAY-TRACKERS §5; the hub owner builds them), `hud.json`.
Sources: OVERLAY-TRACKERS §0 (rules), §3, §5 (confirmed layout), §6.
Methods: glyph reader algorithm (crop the number box from the layout vector, binarise on the glyph alpha mask, split into columns of glyph-width, NCC at ±1 px, accept only at score ≥ 0.9 and ≥ 0.05 above the runner-up); gauge fill fallback (last matching column, `ratio ≈ px / W`); screenshots saved as test fixtures (no personal data).
- [ ] Anchor search: find the LV badge or CASH SHOP button by template; derive `k`; every other element is at a fixed offset.
- [ ] Read level (bitmap, exact, 98%), HP/MP/EXP digits (exact), gauge fill as cross-check.
- [ ] Job (font text, closed list from `skills.json jobBook`, matched as a whole word, 80%).
- [ ] Name: one-time "read my name" step the user confirms, then match the word image (60%).
- [ ] Mesos (client-font text, only while inventory is open) and quick-slot counts (`Basic.img/ItemNo` font, 8x11).
- [ ] Rasterise NotoSansKRMedium at the client size for font-text OCR; keep learned glyphs as the fallback.
- [ ] Post `POST /api/trackers/character {name, job, level}` and the vitals/EXP values (routes belong to the hub owner).
- Acceptance: tests on screenshot fixtures at 1366x768 and 3840x2160 read the same values; below the 0.9 / 0.05 thresholds the reader returns "unknown", never a guess.

### E3. Inventory reader: tabs, icons, counts, A/C tradeable marks · P1 · proposed
Dependencies: E1, E2 (anchors), C4 (item ids).
Files: new `hub/web/js/inventory-reader.mjs` (name proposed), `hub/data/icons/game/`, `hub/data/sprites/items/iconRaw/`, hub item records (`item_stats` / worn).
Sources: OVERLAY-TRACKERS §3 (inventory layout: Use tab `Tab/enabled/1` at (38,23); grid 5 x 6 from `slot_pos` (8,50), spacing 4/2; cash tab `Tab/enabled/4` at (137,23)), §4.4, §4.7, §5 confirmed layout, trade-flag data (3,147 cash items; flags `tradeBlock`, `cashTradeBlock`, `accountSharable`).
- [ ] Find the window by its title bar / `Item.img/backgrnd`, then read the active tab (pink).
- [ ] Match each slot icon to the icon files (restrict the search set by tab; cash range of ids for the Cash tab).
- [ ] Read counts with the `ItemNo` font (outlined digits).
- [ ] Read the A (purple) and C (red) marks; map them to the data flags.
- [ ] Write the result to the hub item records.
- Acceptance: a fixture inventory screenshot yields the right tab, item ids, counts and A/C states; the "used / equipped since" state is not claimed (it is not readable without tooltip OCR; see OVERLAY-TRACKERS §6).

### E4. Trackers 4.1 to 4.7 (EXP/h, HP/MP alerts, mesos, potions, cooldowns, buffs, NX) · P1 · proposed
Dependencies: E2, E3; hub routes `/api/trackers/{exp,vitals,stock,cooldowns,cash,character,session}` and a trackers page (not built yet).
Files: hub `routes-*.mjs` (new tracker routes), `hub/web/` trackers page, maths modules in `hub/formulas/` with tests (`game-tables.mjs` `expToNext`, `deathExpLoss`), `hub/web/js/timers-page.mjs`, MWatch `Models.cs` (`OverlayAlert` `Kind`: vitals, cooldown, stock), `AlertOverlay`, `/api/overlay/alert`.
Sources: OVERLAY-TRACKERS §1, §2, §4.1 to 4.8 and the "other trackers" table.
Choice: keep reading in the browser (recommended in §5, about 70% confidence); MWatch only gains alert kinds and a persistent panel.
- [ ] 4.1 EXP/h, %/h, time to level (90%): sliding windows of 5 and 30 minutes, level-up reset with `expToNext`, death detection.
- [ ] 4.2 HP/MP alerts with potion advice (90%): thresholds as a setting, `hud.json potions` (57 items), client `alertHP`/`alertMP` flash as second source.
- [ ] 4.3 Meso gain per hour (60%): read only while the inventory is open; flag big drops as "spent".
- [ ] 4.4 Potion stock and use rate (75%): `use/h = -Δcount / Δt`, ignoring increases.
- [ ] 4.5 Skill cooldowns (85%): quick-slot grid, `skillCooldownNumber` fonts at three sizes, wipe-height cross-check `left ≈ cool * (16-k)/16`.
- [ ] 4.6 Buff tracking (95%): keep the current hub implementation; add file-seeded templates (`IconBase` + icon + `CoolTime/k`), font-rendered digits, and the shade clock `left = dur*(1-k/16)`; map icon to id to duration with `hud.json buffs`; keep a self-buff allow-list (Slow, Threaten, Disorder, Cold Beam, Thunder Bolt, Amazon's Judgement are monster debuffs).
- [ ] 4.7 NX / cash inventory with tradeable state (45%): list in the hub page, not in game.
- [ ] 4.8 Level, name, job keyed per character (feeds every other tracker).
- [ ] Other trackers when the above exist: kill rate, party HP, session summary, event/map timer, death and EXP loss (feasibilities in the OVERLAY-TRACKERS table).
- Acceptance: each tracker's maths has a node:test file with fixed sample series; each posts to its named route; alerts reach MWatch through `/api/overlay/alert`.

### E5. Maple-look UI kit in shared · P2 · proposed
Goal: frames, tabs, buttons, digits, gauges, cursors and colours from the sprites, for web, C# and overlays.
Dependencies: E1 (sprites).
Files: `shared/design/`, `shared/js/`, `shared/UI-DATABASE.md`, `shared/assets/`, MWatch and `shared/tray` styling.
Rule: all web-app UI comes from `shared` with options documented in `UI-DATABASE.md`; apps keep only data, maths and their own look.
- [ ] Choose the sprites for frames, tabs (on/off), buttons, digit fonts, gauges, cursors; copy the needed ones into `shared/assets/` with a credit to Nexon.
- [ ] Build the CSS and lit parts; list each in `UI-DATABASE.md` with options.
- [ ] Use it in one app first (Sin Builder equip window), then the rest.
- Acceptance: one documented kit used by at least one web app, and one C# surface reads the same colours.

### E6. Game icons and sprites in every app, credited to Nexon · P2 · proposed
Dependencies: C4 (ids); `maplestory.io` sprites only where ids match and the owner agrees.
Files: each app's item display, `data/icons/game/`, `sprites/skills/`, `sprites/items/`, mobs and maps, CREDITS files.
- [ ] List where each app shows an item, skill, buff, mob or map without an icon.
- [ ] Serve icons through the hub (`/api/icon`, `/api/icons/...`).
- [ ] Add the Nexon credit to each app's CREDITS/README.
- Acceptance: no item shown without an icon when the game has one; the credit is in every repo's README.

### E7. Housekeeping · P3 · proposed
- Shared tray to .NET 10 (MWatch already is).
- tools/graph-capture: give it a repo or archive it. **Decision below.**
- One branch name (main) for planner, resume and invoices.
- 16 items with ambiguous male/female names have no game id.

#### E7a. Shared tray to .NET 10
Files: `shared/tray/MSClassicTray.csproj` (target framework), `shared/tray/publish.ps1`, `shared/tray/dist/`; reference: MWatch csproj under `msclassic/apps/buff-watch/MWatch`.
- [ ] Change the target framework to .NET 10; build with `publish.ps1` (it logs to `shared/tray/publish-monoframe.log` style files).
- [ ] Restart both trays; check the logs in `%LOCALAPPDATA%/MSClassicTray/logs` and `PersonalTray`.
- [ ] Run `node scripts/doctor.mjs` (servers ok).
- Done when: both trays run on .NET 10 and start their servers.

#### E7b. tools/graph-capture: publish or archive (decision)
What it is: a Chrome extension (MV3) that looks up a list of names on a site you choose, one at a time, and saves each page's chart as `name.png` and `name.json` (Chart.js, Highcharts, ECharts, ApexCharts, Plotly data, or the SVG with points, paths and axis labels), plus `_index.json`. Output goes to `Downloads/graph-capture/<site>/<date-time>/`. Files: `tools/graph-capture/{README.md,manifest.json,picker.js,popup.html,popup.css,popup.js,worker.js}`.
State today: it is its own local git repo (root `tools/graph-capture`), with no GitHub remote; the root repo ignores `/tools/`. Its README says to use it only on sites that allow automated look-ups and names meso.watch as a site that forbids it.
Options (pick one; the default pick is Publish):
| Option | Pros | Cons |
|---|---|---|
| Publish as `or1ns-web-tools-graph-capture` (GitHub `or1n/`) | Same naming as the other repos; README, manifest and rules already exist; Cash Portfolio's "Copy names" feeds it | Public code that automates look-ups; its README rules must stay prominent |
| Archive to `web-apps/archive/<date>/tools/graph-capture` | No public scraper; nothing to maintain | Loses the chart-capture workflow used with the Cash Portfolio list |
Steps if Publish:
- [ ] Run `node scripts/secret-scan.mjs` over `tools/graph-capture`; fix findings.
- [ ] Keep the "only on sites that allow it, check terms and robots.txt" rule at the top of the README; keep the shared disclosure block.
- [ ] Add LICENSE and CREDITS consistent with the other repos (copy from a sibling repo).
- [ ] Create the GitHub repo `or1n/or1ns-web-tools-graph-capture` (empty, no README), `git remote add origin https://github.com/or1n/or1ns-web-tools-graph-capture.git`, push `main` with plain git. (Repository creation is a public action: confirm with the owner first.)
- [ ] Decide whether the root repo links it (the other repos are submodules listed in `.gitmodules`; `tools/` is currently ignored). Keep ignored unless the owner says otherwise.
- [ ] Add it to `MAP.md` and to the Phase F screenshot list (F8).
Steps if Archive:
- [ ] Move the folder to `web-apps/archive/<date>/tools/graph-capture` (archive is ignored by git; keep its `.git` so history survives).
- [ ] Remove "Copy names" mentions from the Cash Portfolio README only if the feature is removed.
- [ ] Note the archive in `MAP.md`.
Acceptance: either `git remote -v` in the folder shows the new GitHub remote and the push succeeded, or the folder is under `archive/` and `tools/` is gone from `MAP.md`.

#### E7c. One branch name (main) for planner, resume and invoices
Files: `personal/planner`, `personal/resume`, `personal/invoices` (their git repos).
- [ ] For each repo: `git branch --show-current`; if it is not `main`, rename locally, push `main`, set it as the default branch on GitHub, then delete the old remote branch (ask first; this touches published history names).
- Done when: all three show `main` locally and on GitHub.

#### E7d. 16 items with ambiguous male/female names have no game id
Files: `hub/lib/db-audit.mjs`, `hub/scripts/db-audit.mjs` (`--fix` backs up first), `hub/data/game/items.json`.
- [ ] List the 16 items (run `db-audit.mjs`, read the log in `data/logs/`).
- [ ] Resolve each by game id using the male/female equip data in `items.json`; record the source for each link (C4 `item_aliases`).
- Done when: the audit reports 0 of these.

---

## Phase F: showcase screenshots

Goal: every app has real screenshots and short GIFs of its main screens and step-by-step functions, stored in its own repo and shown in its README with a short front-end and back-end explanation.
Why: a reader of each repo sees what the app does without running it, and the explanation shows how it is built.
Dependencies: none strictly; best after B7 and B8 (looks settle) and C6 (the same browser setup). Do not wait for them: the screenshots are redone when a look changes (F9).
Common sources: the running apps on the local servers (start through the trays; check with `node scripts/doctor.mjs --fast`).

### Capture method (applies to F1 to F8)
- [ ] Browser: Chrome with the browser at **1366x768** viewport (use the browser's window-resize or device toolbar so the page area is exactly 1366x768; phone-width shots only where an app is designed for phones, at 375x812). Default zoom 100 %, light and dark theme where an app offers both (one extra shot, not a full set).
- [ ] Data: **no personal data visible.** No character name (IGN), account name, real meso totals, invoice names or amounts, résumé details, e-mail, file paths with a user name, tokens or cookies. Use public data, demo or seed data, or blur/crop the region before saving. Personal apps use demo data only. Check every image at full size before committing.
- [ ] Extension: capture the popup and the on-page panel on each supported site (cozy.markets, meowdb.com, meso.watch, classicrank, kerning.gg, g2g, msclassicfashion.com; see `manifest.json` `matches`) with the panel open over a public page; hide the browser's profile picture and bookmarks (crop to the page area or use a clean profile).
- [ ] Trays and C# apps (windows outside the browser): capture the window or menu only, at 100 % Windows scale, no taskbar clock or other apps visible; game window captures only with the character name covered.
- [ ] GIFs: record each multi-step function once (start state, each click/entry, result), keep it short, 2 to 6 frames per second is enough, no personal data in any frame. Tool: the browser GIF recorder or a screen recorder; export as GIF (or a small MP4 plus a still, if the GIF is too large).
- [ ] Re-run the capture when the look of a screen changes (F9); the file names stay the same so README links do not break.

### Naming and storage rules
- Folder: `<repo>/docs/screenshots/` in each repo (create it; the root repo for MWatch: `msclassic/apps/buff-watch/docs/screenshots/`).
- File names: lower-case, hyphens, two-digit order prefix: `NN-screen-name.png` for screens, `NN-function-step-name.gif` for step-by-step functions, e.g. `01-overview.png`, `02-filter-by-stat.gif`. Theme variants end `-dark`; phone-width shots end `-phone`.
- Format: PNG for screens (optionally WebP if every viewer supports it; keep PNG as the default), GIF for steps.
- File size: a PNG at most 300 KB and a GIF at most 2 MB (these limits are set here as the working rule; if an image is larger, crop to the content, reduce colours, shorten the GIF, or lower the frame rate). A repo's `docs/screenshots/` should stay under about 10 MB total so clones stay small.
- Alt text in the README for every image; no image without a caption line saying what it shows.
- Run `node scripts/secret-scan.mjs` and a look at each image before commit; commit with `node scripts/release.mjs <folder> "docs: screenshots" --skip-check <paths>` (docs-only changes still bump the version per the rule).

### README addition (each repo)
Add a section "Screenshots" to the repo's `README.md` with: the images in order (screen name as a caption), then two short paragraphs:
- **Front end:** what the page is made of (shared parts from `shared/`, lit-html through `view.mjs`, which page file draws which screen) and what the user can do.
- **Back end:** which hub or suite routes the screen calls (from `docs/API.md`), where the data comes from (database tables, game data, extension ingest), and where the maths lives (`hub/formulas/`).
Keep each paragraph to a few lines; link to `MAP.md` / `docs/API.md` rather than copying them.

### F1. Hub pages (repo `msclassic/apps/hub`) · P2 · proposed
Files: `msclassic/apps/hub/web/` (`index.html` wiki, `data.html`, `game.html`, `algorithms.html`, `timers.html`, `overlay.html`), JS in `web/js/` (`main.mjs`, `data.mjs`, `game-page.mjs`, `algorithms.mjs`, `timers-page.mjs`, `overlay-page.mjs`, `datasets.mjs`, `wiki-nav.mjs`); output `msclassic/apps/hub/docs/screenshots/`, README `msclassic/apps/hub/README.md`.
- [ ] Wiki home and item/knowledge pages (`/hub/`).
- [ ] Data page: coverage and the scan builder (steps: pick scope, build plan, view coverage).
- [ ] Game page (game data browser).
- [ ] Algorithms page (and the Math and logic panel).
- [ ] Timers page (Maple Watch screen capture page; no game character name in view) and overlay page.
- [ ] README: front end (wiki pages, shared parts), back end (server.mjs, `routes-*.mjs`, SQLite, backups, `/api/*` groups from `docs/API.md`).
- Acceptance: each page has at least one screen shot; the Data page scan flow and the Timers flow have a GIF; README section added.

### F2. Market (repo `msclassic/apps/market`, path `/compass/`) · P2 · proposed
Files: `msclassic/apps/market/{index.html,js/,css/}`; output `msclassic/apps/market/docs/screenshots/`.
- [ ] Main table, filters, an item detail, a price history chart, scan/Data view.
- [ ] GIF: search and filter an item, open its detail and history.
- [ ] README section (back end: `/api/listings`, `/api/prices`, `/api/history`, `/api/market-snapshot`, extension ingest).
- Acceptance: all main screens covered; no personal data.

### F3. NX Portfolio (repo `msclassic/apps/nx-portfolio`) · P2 · proposed
- [ ] Portfolio overview, cash items list, price history, insights.
- [ ] GIF: add an item to the portfolio and see the value update (demo items only; no real holdings).
- [ ] README section (back end: `/api/cash-insights`, `/api/history`; the Graph Capture "Copy names" link if E7b is Publish).
- Acceptance: demo data only.

### F4. Potion Market · removed 2026-12-16
Archived and discontinued (a test project); no screenshots needed.

### F5. Scroll Lab (repo `msclassic/apps/scroll-lab`) · P2 · proposed
- [ ] Item page, scroll routes, expected-value and merching views (those open in D5 can be added when built; capture what exists now).
- [ ] GIF: pick an item, see the best scroll route and its expected value.
- [ ] README section (back end: `hub/formulas/scroll/*`, `/api/scroll-prices`, `/api/scroll-usage`).

### F6. Sin Builder (repo `msclassic/apps/sin-builder`) · P2 · proposed
- [ ] Stat window, equip window with slots, best-upgrade-per-price view, damage output.
- [ ] GIF: set stats, pick gear, read the damage and the best next upgrade (use a demo character, not the real build).
- [ ] README section (back end: `hub/formulas/sin/{damage,build,optimize}.mjs`, `/api/skill-build`, `/api/worn`, `/api/items?fields=`).

### F7. Chrome extension (repo `msclassic/apps/chrome-extensions/msclassic-market`) · P2 · proposed
Files: `manifest.json` (`matches`, `host_permissions`), `panel.js`, `banner.js`, `jobs.js`, `site-*.js`, `classicrank.js`, `kerning.js`, `g2g.js`.
- [ ] Popup (and options page if present).
- [ ] The on-page panel on each site in the manifest (cozy.markets, meowdb.com, meso.watch, classicrank, kerning.gg, g2g, msclassicfashion.com) on a public page.
- [ ] GIF per main function: add items, run a scan job, progress and result; "save what I browse" once D1 builds it.
- [ ] README section (front end: Shadow DOM panel and popup; back end: `background.js` relay, allow-listed paths, hub `/api/ingest` and `routes-extension.mjs`).
- Acceptance: a shot of the panel on every site the extension supports; no logged-in site data visible.

### F8. Desktop apps and tools: MWatch, trays, graph-capture · P2 · proposed
- [ ] buff-watch (MWatch, C# WinUI 3; root repo, `msclassic/apps/buff-watch/`): settings window, alert overlay (alert render on a plain background), buff list; no game character name in any frame. Add `msclassic/apps/buff-watch/README.md` if missing (README mentions the hub link: `HubClient`, `AlertOverlay`, `AlertRender`).
- [ ] MSClassic tray (`msclassic/apps/tray`, program in `shared/tray`): tray menu (apps, Theme menu: Match Windows / Dark / Light), status and logs entries.
- [ ] Personal tray (`personal/tray`): same menu views.
- [ ] tools/graph-capture (only if E7b = Publish): popup, picker step, a finished run's `_index.json`.
- [ ] README sections: front end (WinUI 3 / native menu), back end (what it calls: hub URL, `/api/buffwatch/state`, `/api/overlay/alert`, `ServerRunner` starting the suite servers).

### F9. Personal apps and Monoframe, plus upkeep · P2 · proposed
- [ ] personal planner, resume, invoices, splitter, app-inventory (repos under `personal/`, each `docs/screenshots/`): main screens and the main function GIF, demo data only (no real clients, amounts, CV details or app lists with private names).
- [ ] monoframe (repo `monoframe`): public pages as served on 8790.
- [ ] Shared UI repo (`shared`): a gallery of parts (tables, steppers, badges, charts, tree table) from `UI-DATABASE.md`.
- [ ] README section per repo as described above (front end and back end), mentioning that the Personal suite sits behind login once C3 is done.
- [ ] Upkeep: add "re-capture screenshots" to the checklist of any change that alters a page's look (same names, same viewport). If C6 screenshot checks exist, reuse their setup.
- Acceptance for F1 to F9: every repo listed has `docs/screenshots/` with every main screen and every main function, each README has the Screenshots section with front-end and back-end text, all images follow the size and naming rules, and no image shows personal data.

---

## Phase R: your requests of 2026-12-16, A to Z (status kept here so none is lost)

| # | Request | Status |
|---|---|---|
| R1 | Archive Potion Market (README says discontinued, push, archive) | DONE |
| R2 | Remove D2 Gear Scanner, D3, D9 | DONE |
| R3 | Hide unavailable items (Dr. Lim Hat, Zakum Helmet ...) in every app; keep them in the database and Wiki; an Unavailable tab per category and sub-category | DONE (rule + your corrections; Appendix D) |
| R4 | Holiday Mystery Fashion Crate: read from nexon.com (sale page and rates post), 50 items with rates, icons and parameters from the game extract | DONE (read through the extension in Chrome; 50 of 50 match your list) |
| R5 | Show it in NX Portfolio, Market and projections | DONE: NX Portfolio shows the crate (50 items, rates, game icons); Market lists it; the 50 items are in the projections (new items, so a generic +13% until they have history) |
| R6 | Put it in the Chrome extension too | DONE: nothing to change: cozy.markets has no Holiday crate filter yet (8 crates), so the hub holds the crate and scans its 50 items by id (`/api/crate-items`) |
| R7 | Full market history of the NX items from cozy.markets, meso.watch and meowdb through the extension | DONE (2026-12-16): Holiday and all NX items: cozy.markets history (3,103), meso.watch (2,895), meowdb first pass (2,627 items). The meowdb retry pass of items without history was stopped (data kept). Stale jobs closed in the hub |
| R8 | Market extension windows: minimise to a small icon; the console built into the market panel with a vertical menu and an open/close "<" button, same height open or closed, horizontal layouts still fit, one colour scheme | DONE (extension 0.40.x): minimise to one small round icon (keeps the screen-side edge); the console is a flyout drawer beside the panel: a rail with a ‹ / › button on the side that has room, the drawer as tall as the panel, same colours, request list inside; pause and stop on the rail; error badge |
| R9 | Sin Builder: pick the monster from a map list you navigate (region, area, map), mob icons on the map, hit chance, def and parameters per mob, average hits and the 1, 2, 3 hit chances | DONE 2026-12-16: tile "Where you train" (`shared/js/map-mob-picker.mjs`, `formulas/kill-odds.mjs`); the hit chance is the common MapleStory accuracy rule, an ESTIMATE until checked in the game; 88 of 135 monsters have a picture in the extract |
| R10 | The three domextractor files (meowdb pages) as reference | READ: they hold only meowdb's menu (Pathfinder, Training Advisor, Monsters pages): they show which tools meowdb has, no monster data |
| R11 | Sprites for the EXP/HP overlay too (not only buffs); optimise the whole overlay; update MWatch; keep it safe with the hub; guard against injection, botting, macros, scraping | Safety DONE (write token on press, command, arm, overlay alert; no input is ever sent to the game). Game gauge sprites DONE in the web HUD and in MWatch (installed). Still to do: map name and rules (Phase W), MWatch/hub rate limits |
| R12 | One Watcher (Vitals + Maple Watch), map name reader | PLANNED (Phase W) |
| R13 | Home Inventory app in Personal | PLANNED (Phase P) |
| R14 | Re-check the roadmap, back-end, API, shared UI, databasing, no double data | DONE (Appendix D); capture dedupe: tool built, apply on your yes |
| R15 | Make the GitHub "check" pass before committing | DONE: the full gate runs on this PC before each release; CI now has a quick job that needs nothing private (green) and the full job turns on with a secret + variable |
| R16 | "the extension needs to be smart": show every parallel request on the console, learn the most parallel requests a site takes and the ms per request | DONE (2026-12-16): live request list (what, how long, waiting); parallel requests sized from answer time over gap and capped by what the hub learned (drops by one on a slow-down with several in flight, rises after 300 clean answers); gaps found in 10 ms steps, a block's gap never used again; honest wait message (it was never another tab: the job's own 4 lanes queue on one clock) |
| R17 | the game files are the truth: pop-up in the web apps and the extension when items are refused or the game changed, offer to extract again, track what is new, edited or removed | DONE (2026-12-16): items not in the game files are removed (archived) and never created again; /api/game/status, Extract now (reports new, edited, removed); notice in every web app and in the extension console. Not run end to end on the live game yet |
| R18 | the console window must be part of the market panel, not separate, and must not flicker | DONE (2026-12-17): one rule decides if the console box shows (`showDock`): attached to the panel only as the flyout, alone only on pages without the panel after 4.5 s; was: every status message re-showed it until the next 250 ms tick. Measured: 0 of 120 samples visible while closed |
| R19 | hide / sold / gone listings, kept on the hub so every app knows, extension and apps work together | DONE (2026-12-17): one flag per listing signature (sold, gone, fake, hidden) in listing_flags, one SQL fragment `notFlaggedSql` used by every listing reader (hunt, hunt-stats, the item summary, latest scans, price-by-stat, market calibration, scroll prices, variants), `GET/POST /api/listing-flags`; Sold and Hide buttons with Undo on the extension's Hunt rows; Sin Builder already posted to the same route |
| R20 | every write and commit gets a new version | DONE (2026-12-17): `release.mjs` already bumped VERSION (and an extension manifest); a pre-commit guard now refuses any commit without a changed VERSION in all 18 repos (the root hook keeps its secret scan and check); 1 test |

## Phase W: One Watcher (added 2026-12-16; replaces E1 to E4 as the plan for the in-game readers)

Plan and reasons: Appendix F. Vitals and Maple Watch become one app with watch areas (buffs, footer HP/MP/EXP, map name), rules (alert below a % or value, optional potion key press) and overlays (HP/MP, EXP per hour, time to level).

- [x] W1 One page that hosts the buff reader and the footer reader, one screen share, one settings store; the two old pages redirect, then go. (Done 2026-12-18: `hub/web/maple-watch.html`; page checked in the built-in browser; the one-share path itself not run against a real game window.)
- [x] W2 MWatch draws every overlay from one design. (`SharpScale.cs`: any factor, sharp; MWatch builds; not run against the live game.)
- [x] W3 Rules per area: below N % or below a value, alert, optional key press with its own cool-down and a stop switch (off by default). (Rules, alerts, cool-down, stop switch and the MWatch key sender are done: SendInput with scan codes to the game window only, off by default, allow list per rule, rate limit, visible log, panic key Ctrl+Shift+Pause. Policy tests in `key-send-policy.test.mjs`; sending itself is not yet tested against the live game.)
- [ ] W4 (correction, clock, table and the shape-based title reader are done and tested on an own capture; still open: feeding the reader from the shared screen, finding the minimap window in a frame, and more captures from other maps) Map name: extract the minimap window and font, read the top-left title, correct against `game/maps.json`, keep time per map.
- [x] W5 Remove the old pages and routes. (Old JS merged into `buff-reader.mjs` / `vitals-reader.mjs`; `timers.html` and `vitals.html` are redirects; `/api/vitals/*` stays because the overlay uses it.)
- Done when: one page watches buffs, HP/MP/EXP and the map, shows their overlays, and the old Vitals and Maple Watch pages are gone.

## Phase P: Personal apps to add (2026-12-16)

### P1. Home Inventory: where things are in the apartment · proposed
Goal: know where everything is, room by room, without searching.
I could not find your earlier notes on this in the repository, the old roadmap or the memory files, so this is written from what you described today: tell me what is missing.
- [ ] Rooms, furniture and containers (shelf, drawer, box) as a tree; each thing has a name, a photo, tags and where it is.
- [ ] Search and "where is my X": type a name, see the room and container; "what is in this box".
- [ ] Move things between containers with one action; print or show a label with a QR code for each box.
- [ ] Later: a 3D model of each room, with containers you can click.
- [ ] Later: the "chest sorter" idea from Minecraft storage mods: tell the app what a container is for (tools, cables, documents) and it suggests where a new item goes and which items are in the wrong place.
- Home: a new repo `personal/home-inventory` on the Personal suite (JSON per app with versioned writes, like the planner). It uses the shared UI library; nothing here touches the MSClassic database.

---

## Dependency map

| Item | Needs |
|---|---|
| B1 open steps, B5 off-device copy, C9 | NAS move (the owner says when) |
| B2 | C7 content split (done inside B2); hub write token (Appendix A §10.1) |
| B3 | none; feeds C5, B9 |
| B7 | B8; screenshots (F) as the look baseline |
| B9 | B3 |
| C1 | B1 (`AUTH_MODE`), A9 |
| C2, C3, C10 | C1 |
| C4 | none; feeds D1, D6, E3, E6 |
| C5 | B3 |
| C8 | B10 baseline |
| C11 | C1 to C10 |
| D7, D8 | B6 |
| E2 | E1 |
| E3, E4 | E2 (E3 also C4) |
| E5 | E1 |
| F | none (redo after look changes) |

---

# Appendices (merged 2026-12-17 from the former audit, review, plan, research and todo files; section numbers kept, so "Appendix A §12" is the old "STACK-AUDIT §12")


## Appendix A: Stack audit (2026-12-13) (from docs/STACK-AUDIT.md)

Date: 2026-12-12, folder names updated 2026-12-13. Scope: every repo under `web-apps/`, the trays, MWatch, the Chrome extension and the shared UI.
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

#### 1. Inventory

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
| MWatch (buff overlay) | `msclassic/apps/buff-watch/MWatch` | root | msclassic | – | C# WinUI 3 (.NET), MVVM (`ViewModels/`, `Services/`) |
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

#### 2. Migration status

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
| Trays, MWatch | – | – | ✅ `%LOCALAPPDATA%\<Suite>Tray\logs` | – |

The ratchet (`scripts/check-baseline.json`) now stands at **0 raw HTML writes** (lit-migration finished 2026-12-12), 0 type errors and 0 lint warnings (fixed 2026-12-12); any new one fails the check. The raw-HTML scan covers `shared`, `msclassic`, `personal`, `work`, `dev` and `monoframe`.

#### 3. Best-practice check

Every control has an ID and one status word, the same words as `docs/ROADMAP.md`: `verified` (a named test, check or live probe
proves it), `done_unverified` (code exists, nothing proves it yet), `proposed` (not built; the roadmap step is named),
`accepted_risk`. Quote the ID (for example SEC-07) in commits, issues and reviews. Checked 2026-12-13.

##### 3.1 Security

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

##### 3.2 Back end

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

##### 3.3 Front end and process

| ID | Control | Status | Evidence |
| --- | --- | --- | --- |
| FE-01 | One design system and shell | done_unverified | `shared/design/ui.css` bundle, tokens, themes; `shared/js/shell.mjs` |
| FE-02 | One register of UI parts | done_unverified | `shared/UI-DATABASE.md` |
| FE-03 | Every app on the shell parts | proposed | not all apps use them yet (see §2) |
| PR-01 | Checks before every release | verified | `scripts/check.mjs` (tests, types, lint, raw HTML, `selectStar`, `hostUrls`, secrets); `--skip-check` needs a full pass from the last hour (A8, A10) |
| PR-02 | Ratchets only go down | verified | `scripts/check-baseline.json`: type errors 0, lint warnings 0, raw HTML writes 0, `selectStar` 18, `hostUrls` 45 (A11) |

#### 4. Page speed and efficiency

| Part | Notes |
| --- | --- |
| Hub apps | No bundler and no framework runtime; lit-html is about 7 kB gzip. Pages share one CSS bundle and the browser caches it across apps on the same origin (8770). The live-reload build token (`/__build`) costs one small request per poll |
| Heavy endpoints | `/api/items?limit=20000` with `SELECT *` sends every column for thousands of items. It is the largest payload and is not paged. The DB is 134 MB; the indexes cover item+time and item+price lookups |
| Extension | `content.js` (2130 lines) is injected at `document_start` on 7 sites and on all of `127.0.0.1/*` and `localhost/*`, so it is parsed on every local app page |
| Separate servers (8780, 8790; 8765 and 8766 retired 2026-12-12) | Each one is its own cache origin, so the shared CSS and JS download again per port |
| Trays, MWatch | Native WinUI 3; small footprint |

#### 5. Token cost to change, push, audit and debug

Rough estimates for an LLM agent. **L** = low (under 10k tokens), **M** = medium (10–40k), **H** = high (over 40k).

| Part | Change | Push | Audit | Debug | Why |
| --- | --- | --- | --- | --- | --- |
| Formulas | L | L | L | L | small pure modules with a test next to each, mapped in `MAP.md` |
| Shared UI part | L–M | L | M | M | one file, but every app uses it, so a change needs checking everywhere (`UI-DATABASE.md` lists the users) |
| Hub routes | M–H | L | H | M | 500-line files with very long lines; grep finds a route, then the excerpt is wide |
| Database | M | L | M | M | one schema file; but `items` has columns added across 12 migrations, and side tables (`worn`, `megaphone`, `item_aliases`) are created in other files |
| Extension `content.js` | H | M (reload, version bump) | H | H | one 2130-line file with many site handlers |
| Sin Builder, NX, Potions | M–H | L | M | M | not fully migrated; mixed render styles |
| Trays, MWatch (C#) | M | M (`publish.ps1`) | M | M | build step; logs per suite |
| Push in general | L | – | – | – | `scripts/release.mjs` runs the checks, bumps the version, tags and commits in one call |

#### 6. Data layer

##### 6.1 Databases
- **Live:** `msclassic/apps/hub/data/msclassic.db` (134 MB, WAL, updated today).
- **Duplicate (done 2026-12-13):** the stale `msclassic/data` copy was moved to `web-apps/archive/2026-12-13/msclassic/data` (ignored by git). The hub database is `msclassic/apps/hub/data/msclassic.db` only.
- User data: `work-files/userdata/<Suite>/<app>` (`MSClassicSuite/hub-user`, `nx-portfolio`; `PersonalSuite/planner|invoices|splitter|resume`; `Monoframe`). `_archive/` holds three older copies.

##### 6.2 Tables (live DB)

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

##### 6.3 Where each item parameter lives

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

##### 6.4 Does the extension write to the right item?
- Listings, sales and price points are sent with the cozy.markets item id and written by `item_id`. ✅
- Stats and cards resolve by name → `name_key`. This is correct only while names match; `item_aliases` and `lib/item-index.mjs` (merge) repair splits afterwards. ◐
- Worn and gender (ClassicRank) are written by `game_id` and joined through `items.game_id`. Items without a `game_id` get no data. ◐
- meowdb captures are forwarded page JSON (`/api/meowdb/api-capture`). The hub files them per world; there is no schema check on the incoming JSON. ◐
- Not verified at runtime: this audit did not replay a capture.

##### 6.5 Does the hub send apps only what they need?
- ✗ `/api/items`, `/api/items/:id` and the latest scan use `SELECT *`.
- ✅ `routes-market.mjs:298` and `routes-api.mjs:53` select named columns.
- No `fields=` projection parameter exists.

#### 7. Data flow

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
  BW[MWatch WinUI 3] -->|buff state| HUB
```

#### 8. File and storage reference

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
│  ├─ apps/buff-watch/MWatch                      (in: screen/buffs → out: overlay, hub)
│  ├─ apps/{sin-builder,scroll-lab,market,potion-market,nx-portfolio}   (in: /api, /formulas → out: pages)
│  ├─ apps/tray        config.json, state.json, logs/
│  └─ data/            STALE copy of hub data incl. msclassic.db (2026-12-04)
├─ personal/ {planner, resume, invoices, splitter, app-inventory, tray}   (8780, each its own repo)
└─ monoframe/                                     (8790)
work-files/userdata/<Suite>/<app>                 user data (in/out: app servers via shared/node/userdir.mjs)
%LOCALAPPDATA%/<Suite>Tray/logs                   server logs per tray
```

#### 9. UI/UX for data-heavy views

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

#### 10. Improvements, ranked by impact

##### Now: security and data integrity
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

##### Next: data model, architecture and UX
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

##### Later: hygiene
15. **Check the supply chain.** Pin the vendored lit-html by hash and check it in `vendor-update.mjs`. Sign or hash the tray and MWatch builds that `publish.ps1` produces.
16. **Add health and observability.** Add one `/api/health` per server (version, DB size, last write, queue length) and have the tray show it. `doctor.mjs` already covers half of this.
17. **Rename for findability (done 2026-12-13):** folders are now `sin-builder`, `market`, `potion-market`, `nx-portfolio` and `buff-watch`; only the submodule names in `.gitmodules` keep the old names.

#### 11. Hosting target: Synology NAS, one domain per suite

**Today:** everything runs on `127.0.0.1`, and loopback is the only security boundary.

**Target:** the Synology NAS serves each suite under its own registered domain:

| Suite | Domain (placeholder) | Apps | Audience |
| --- | --- | --- | --- |
| MSClassic | `msclassic.<tld>` | hub, Wiki, Sin Builder, Scroll Lab, Market, Potions, NX, Maple Watch | you, maybe friends later |
| Personal | `personal.<tld>` | Planner, Resume, Invoices, Splitter | you only (private data) |
| Monoframe | `monoframe.<tld>` | Monoframe | public or you |

Every rule below holds locally too, so the code that runs on `127.0.0.1` today is the code that runs on the NAS later.

##### 11.1 What breaks when the apps leave loopback
- **76 hard-coded `127.0.0.1:87xx` URLs in 40 files.** The largest groups are in `shared/apps.json` (13), `msclassic/apps/tray/config.json` (6), `nx-portfolio/js/app.js` (7), `shared/js/suite-bar.mjs` (4) and `sin-builder/js/app/main.mjs` (4). The rest are spread across the extension (manifest, `background.js`, `content.js`, `ids.js`, `g2g.js`), MWatch (`HubClient.cs`, `AlertOverlay.cs`, `MainViewModel.cs`), the CSP in `shared/node/http.mjs` and `guard.mjs`, and the READMEs.
- **"The host is never rate-limited" depends on loopback.** Behind a reverse proxy, every request arrives from the proxy, so either everyone is exempt or nobody is. `security.json` → `trustProxy` must list the proxy, and the guard must read `X-Forwarded-For` only from it.
- **No login.** On a domain, the write token from §10.1 is not enough. The Personal suite (invoices, CV, planner) needs real authentication before it is reachable from the internet.
- **`allowedOrigin` and the CSP** list `127.0.0.1` origins, so they would refuse the real domains.
- **Cross-suite shared settings** (`central-store.mjs`, "suite keys shared") rely on one origin per machine. With three domains, each suite gets its own storage and cookies, which is good isolation, but anything meant to be shared across suites needs an explicit API.
- **Ports in URLs** (8765, 8766, 8770, 8780, 8790) are replaced by one HTTPS origin per suite. The paths (`/compass/`, `/potions/`) stay, which is another reason to fold Potions and NX into the hub (§10.9).
- **The extension** has `host_permissions` for `127.0.0.1:8770` only. It sends scraped data straight from your browser. That stays the same, but the target becomes the MSClassic domain over HTTPS.
- **The trays** start the servers on Windows. On the NAS, Container Manager does that job instead, and the trays become optional for local development.

##### 11.2 Design so that one codebase runs on both
1. **One config per suite, set through the environment:**
   - `PUBLIC_ORIGIN` (`http://127.0.0.1:8770` locally, `https://msclassic.<tld>` on the NAS)
   - `HOST` (`127.0.0.1` locally, `0.0.0.0` inside a container)
   - `PORT`, `DATA_DIR`, `USERDATA_DIR`, `TRUST_PROXY`, `AUTH_MODE` (`none-loopback` | `token` | `login`)

   Servers read only this config; no file hard-codes a host.
2. **Relative URLs in browser code.** Pages call `/api/...` on their own origin. Links between suites come from `apps.json`, which stores the origin per suite, filled from the config at start-up and served as `/apps.json`.
3. **Build CSP and `allowedOrigin` from `PUBLIC_ORIGIN`.** The lists are generated from the config, not written out by hand.
4. **Give the extension a configurable hub.** A hub URL set in the extension options (default `http://127.0.0.1:8770`) and kept in `chrome.storage.sync`. The manifest adds `https://msclassic.<tld>/*`, or uses `optional_host_permissions` so the domain can be granted later without a new release.
5. **Give MWatch and the trays a hub URL setting** in `config.json`, never a constant in code.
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

##### 11.3 Public internet: treat 127.0.0.1 as the production server

The NAS will be reachable from the internet through the registered domains. From now on, the local setup is a **simulated public server**. Code as if every request comes from a stranger, even on `127.0.0.1`:

- No route may trust loopback for auth. The `none-loopback` mode is for development only. CI and the NAS run `login`, and a local run with `AUTH_MODE=login` must work the same as the NAS.
- **All data stays on the server.** The database, catalog, workbook and research files never reach the browser in bulk. Pages ask for a computed answer, not the raw rows.
- Every response is built for one view and one user, and nothing is shipped "in case".
- Personal is public too, so it needs login with two-factor (TOTP), per-account lockout, and a session timeout. Reaching it through a VPN or Tailscale stays an option on top, not a substitute.

##### 11.4 Show as little as possible: anti-scraping, bots, AI agents and DOM extraction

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

##### 11.5 Speed and efficiency on the NAS
- A Synology CPU is slow next to a desktop, so do the heavy work once, not per request:
  - Precompute the rollups (`market_snapshots`, scroll tables) after each scan, in a background job.
  - Serve the views from them, with an in-memory cache keyed by item and version.
- Only small answers go over the wire: gzip or brotli at the proxy, `ETag` and `304` for repeat calls, and long cache times with hashed file names for static assets.
- Keep SQLite on the NAS's local volume (an SSD cache if present). Use one writer, WAL, and `PRAGMA optimize` on a schedule.
- The extension uploads in batches (one POST per scan page, not per listing) and stays compressed and capped.

##### 11.6 Order of work (rule from now on: no new hard-coded hosts, no bulk data to the browser)
1. Add `PUBLIC_ORIGIN` and the env config to `shared/node`, and serve `apps.json` from it.
2. Replace the 76 hard-coded URLs with relative URLs or config values. Add a check to `check.mjs` that counts `127.0.0.1:87` in code (not READMEs) as a new ratchet.
3. Build the auth layer, `none-loopback` first, then `login`, with the start-up refusal.
4. Add the hub URL option and optional host permission to the extension, and the hub URL setting to MWatch and the trays.
5. Add a Dockerfile and compose file per suite, plus a test run on the NAS behind the reverse proxy on a staging subdomain.
6. Move the browser-side formula calls behind server endpoints with view DTOs, stop serving `/formulas/` and `.md` files, and put the app assets behind the session.
7. Add the public build step (minify, no comments, no source maps), the strict header set and the crawler deny-list.
8. Point the DNS at the NAS (or Cloudflare in front of it), issue the certificates, and expose the suites in the order Monoframe → MSClassic → Personal (login + TOTP, optional VPN).

#### 12. Identity: login, profiles and access per suite

##### 12.1 Decisions

| Suite | Access | Identity | Who sees what |
| --- | --- | --- | --- |
| Monoframe | public, no login | none | everyone sees the same public pages |
| MSClassic | no login screen | **profile**, bound to the device; a passkey can be added later | shared market data is open to all visitors; per-person data (NX Portfolio, Sin Builder builds, prefs) is visible only to its own profile |
| Personal | **login screen** before any page, asset or API | owner account, passkey first | only you |

**A username alone is not safe.** A profile chosen by typing a name ("orin") is not private: anyone who types the same name sees that data, and names are easy to guess or enumerate. So in MSClassic the visible **name is only a label**. Access comes from a secret the visitor never types: a random profile key held in an `HttpOnly` cookie. That still feels like "no login", but it is not guessable and it cannot be sniffed. A passkey can be added later to use the same profile on another device or to get it back.

##### 12.2 Personal suite: login (state of the art, late 2026)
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

##### 12.3 MSClassic suite: profiles without a login screen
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

##### 12.4 "Hacker, sniffer and macro proof": what each threat meets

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

##### 12.5 Build plan (shared, so all three suites use one implementation)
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

#### 13. Item identity and field-scoped data access

##### 13.1 One item, one id: every source resolves to it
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

##### 13.2 Apps ask only for what they need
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

##### 13.3 Rate limits: the rules exist, but you are not limited locally
- The guard already exempts the host (loopback) and limits everyone else. Keep that, but make it a **named config switch** in `security.json` instead of a hidden rule: `"exemptLoopback": true`.
- That switch takes effect **only** when the server is bound to `127.0.0.1` and `trustProxy` is empty. Behind the NAS reverse proxy every request looks local, so the switch must be ignored there. The server logs a warning at start-up if it is set in that case.
- **On the NAS:** the same rules for everyone, per IP and per account or profile, with your own account on a higher tier (`owner`) instead of unlimited.
- Rules for each kind of route (`page`, `api`, `writeApi`, `login`, `ingest`) live in `security.json`, with tests in `guard.test.mjs`, so they are checked even while you are never limited locally.

#### 14. Repeat offenders: warn, time out, then block for good

##### 14.1 What can be blocked
- **MAC address: not possible over the internet.** A MAC address never leaves the local network segment. The NAS sees only the router's MAC for every visitor from outside. MAC blocks work only on your own LAN, through the DSM firewall or the router.
- **What does identify a repeat offender:**
  - **IP address** and its range: IPv4 /24, IPv6 /64, which is one home or one server.
  - **ASN or network owner:** a hosting or cloud network (AWS, GCP, Azure, Hetzner, OVH, DigitalOcean …), where most scrapers and AI agents run.
  - **TLS / HTTP fingerprint** (JA4 / JA4H, provided by Cloudflare). It stays the same when a bot rotates IPs or fakes its user agent.
  - **User agent and header pattern:** known bot names, missing `Accept-Language` or `Sec-Fetch-*` headers, headless browser markers.
  - **Device cookie, profile or account:** a blocked profile or account stays blocked from any IP.
  - **Behaviour signature:** sequential ids, a full sweep, no asset loads, too regular timing.

##### 14.2 The ladder (per offender key: IP, range, fingerprint, profile)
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

##### 14.2a The pop-ups
- **Where they appear:** on the visitor's own screen, in their browser. A website cannot open a window on someone's desktop outside the browser, and should not: browsers block that.
  - Inside an app: a shared modal (`shared/js/dialog.mjs` variant `notice-block`, listed in `UI-DATABASE.md`) that covers the page and cannot be dismissed while the time-out runs. It shows the message and a live countdown.
  - A blocked page load gets a small static **block page** from the server: the same message, the countdown or "permanently blocked", and no app data, scripts or links.
- **How they are triggered:**
  - Every `429` or `403` from the guard carries `{ notice: { level: 1-5 | "day" | "week" | "permanent", until, message } }`.
  - The shared hub client (`shared/js/hub.mjs`) opens the modal for any answer that holds a `notice`, so every app gets it without its own code.
- **For bots and agents that never render a page:** the same text goes in the JSON body and in a `Retry-After` header, so scripts and AI agents read it in their output.
- **The text is fixed in `security.json` → `"notices"`,** one per level, and can be edited without code. It never says which rule fired, so nobody can tune a bot against it.
- **Accessibility:** `role="alertdialog"`, focus moves to it, and it works with a keyboard and in both themes.

##### 14.2b Why not permanent blocks on home ISPs?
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

##### 14.3 Where the blocks live (in order, so blocked traffic never reaches Node)
1. **Cloudflare (free) in front of the domains.** WAF custom rules: block the deny-listed user agents, hosting ASNs on the Personal and MSClassic write routes, and JA4 fingerprints from the block list. Bot Fight Mode and "Block AI bots" are on. Turnstile protects login and profile creation. The hub pushes permanent blocks to a Cloudflare IP list through its API (token in the server env).
2. **DSM firewall + Auto Block:** "never expire" for repeat offenders, plus geo-blocking for countries you never use (for Personal especially).
3. **The app guard (`shared/node/guard.mjs`):**
   - Strikes and the ladder live in a `blocks` table: `key_type` (ip, range, asn, ja4, profile, account), `key`, `level`, `until`, `reason`, `evidence_json`, `first_seen`, `last_seen`.
   - Blocks are checked first in `shield()`, against a set held in memory, so a blocked request costs microseconds.
   - The settings live in `security.json` under `"ladder"`.

##### 14.4 Safety rails, so you never block yourself or real people
- **Allow-list first:** your home IP or range, your devices' profile ids, the owner account, and loopback during development (§13.3). An allow-listed key is never blocked, only logged.
- **Home ISPs and mobile networks (CGNAT)** share IPs, so they get IP blocks of up to 7 days only (§14.2b). The permanent block goes on fingerprints, device cookies, profiles and hosting ranges.
- **Rollout of the layers:** the app guard comes first. It works today, locally, with no other parts. Cloudflare comes next, when the domains go live, and receives the permanent list through its API. The DSM firewall comes last, for geo-blocking and the never-expire list. All three read the same `blocks` table, so a block is decided once and enforced everywhere.
- **Every block keeps its evidence:** time, path, strike reasons and fingerprint. The Data page gets a "Blocks" view to review and lift a block, and so does the console (`node scripts/block.mjs list|lift <key>`).
- **The block answer is plain:** `403` "Access blocked", with no detail on why or how long, and nothing the bot can tune against.
- A daily summary (count and top reasons) goes to the log, and to a notification when a new range block is added.

##### 14.5 Tests
- `guard.test.mjs` steps a fake client through the whole ladder, checks decay, checks that allow-listed keys are never blocked, and checks that a range block happens only on a hosting ASN.
- A test confirms that the honeypot paths are in `robots.txt` and that no app links to them.

##### Review notes (external review, 2026-12-12)
- I agree with all of its points, with three adjustments:
  - `0600` becomes a Windows user-only ACL.
  - Instant client-side filtering and server paging pull against each other. Resolve this with a compact list endpoint (id, name, price fields only) that is filtered on the client, while full rows are fetched per item.
  - Closing shells is kept, but only after the log is written (see `AGENTS.md`).
- Added beyond the review: backups and restore tests, log redaction, the `Sec-Fetch-Site` rule, a quarantine for rejected payloads, performance budgets, health endpoints, and supply-chain hashing.

---

#### 15. Appendix: the apps at a glance

Each repo's own README has the details (how to run, data, tests, security). Workspace security policy: [`SECURITY.md`](../SECURITY.md).

| App | Repo folder | Address | What it does | Data | Tests |
|---|---|---|---|---|---|
| MSClassic hub + Wiki | `msclassic/apps/hub` | 8770 `/hub/` | Collects market data, serves every MSClassic page and the read API | SQLite `hub/data/msclassic.db` | `formulas/*.test.mjs`, route tests |
| Sin Builder | `msclassic/apps/sin-builder` | 8770 `/sin-builder/` | Thief build, damage and funding planner | hub API, user prefs | via `test-all` |
| Scroll Lab | `msclassic/apps/scroll-lab` | 8770 `/scroll-lab/` | Scroll odds and costs per item | hub API, `data/knowledge/*.json` | via `test-all` |
| Market | `msclassic/apps/market` | 8770 `/compass/` | Inflation, crate forecast, what to do with each item | hub API (read-only) | `hub/formulas/inflation.test.mjs` |
| Potion Market | `msclassic/apps/potion-market` | 8770 `/potions/` | Potion prices and the thief potion planner | hub API | via `test-all` |
| NX Portfolio | `msclassic/apps/nx-portfolio` | 8770 `/nx-portfolio/` | Cash Shop items in meso and real money, price history | user data folder, hub API | via `test-all` |
| Maple Watch | in the hub | 8770 `/hub/timers.html` | Buff timers with skill build | user prefs | via `test-all` |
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

#### Update 2026-12-13

- Folders renamed (sin-builder, market, potion-market, nx-portfolio, buff-watch); paths above updated.
- `msclassic/data`, old resume `.bak` files and MWatch/tray `bin`/`obj` moved to `web-apps/archive/2026-12-13/`.
- Game data lives in the hub database (`game_items`, `game_maps`, `game_mobs`, `game_npcs`, `game_quests`, `game_scrolls`, `game_skills`); third-party ids link through `items.game_id` and `item_ids`.
- `hub/scripts/db-audit.mjs` checks every item link (orphans, merges, game-id sites, cards, worn, external ids); `--fix` backs up first and repairs in one transaction. Log: `data/logs/db-audit-*.log`.
- The shared tray targets .NET 8 while MWatch targets .NET 10: move the tray to .NET 10.


## Appendix B: Master architecture audit (2026-12-15) (from docs/audits/AUDIT-2026-12-15-web-apps.md)

Audit date: 2026-12-15. Method: prompt v2 (`docs/audits/MASTER-AUDIT-PROMPT-v2.md`). Written to be compared with another codebase later.
Evidence tags: **[V]** verified (read the code or ran the command), **[I]** inferred from code that was read, **[U]** not verified.

---

#### Chapter 0. Audit limits and method

**Read in full or in the relevant parts:** `shared/node/{guard,http,suite-server,issue-report,userdir(headers)}.mjs`, `shared/security.json`,
`shared/js/{view,central-store}.mjs`, `msclassic/apps/hub/{server,routes-api,routes-extension}.mjs`, route tables of the other hub route files,
`lib/db.mjs` (schema, pragmas, migrations), `lib/backup.mjs`, `personal/planner/{server.mjs,lib/secrets.mjs}`, `personal/invoices/server.mjs` (head),
`monoframe/server.mjs`, the extension `manifest.json`, MWatch csproj and network/hook calls, `SECURITY.md`, `MAP.md`, `AGENTS.md` files,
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

#### Chapter 1. Executive summary and topology

##### 1.1 Purpose and personas
A private workspace of **local-first web apps for one player/operator** ("or1n"): MapleStory Classic tooling (item prices and market
timing, scroll maths, build optimiser, cash-shop portfolio, potion market, buff timers, HP/MP/EXP vitals with a native overlay) and personal
productivity tools (planner, CV, invoices, expense splitter, app inventory), plus a small public-site frame (Monoframe). Core logic is
**data ingest from third-party sites via a Chrome extension -> SQLite -> server-side formulas -> thin browser views**. Persona: a single
power user on a Windows PC; later a family/friends scale and possibly public hosting on a NAS (planned, not built).

##### 1.2 Topology and trust boundaries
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
    BW[MWatch WinUI3: key polling + click-through overlays]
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

##### 1.3 Repository map
One umbrella repo `or1n/or1ns-web-apps` (private) with **9 git submodules**: `shared`, `msclassic/apps/{hub,sin-builder,scroll-lab,market,
nx-portfolio,potion-market,tray}` and the Chrome extension. `personal/`, `monoframe/` and `tools/` are **git-ignored by the umbrella** (`.gitignore`)
and are separate repos. `shared` and `hub` are the load-bearing repos. A change reaches "production" (the owner's PC) by `scripts/release.mjs`
(check, secret scan, version bump, commit, push, then a manual "Submodule pointers" commit in the umbrella) [V]. Trays and MWatch are
built by `publish.ps1` and installed to `%LOCALAPPDATA%` [V].

##### 1.4 Annotated tree (condensed)
| Path | Responsibility |
|---|---|
| `shared/node/` | the one server kernel: `guard` (privacy headers, robots, scraper refusal, rate limit), `http` (send/ETag/gzip/problem+json/write refusal), `suite-server` (every suite's request pipeline), `schema`, `versioned-json`, `userdir`, `log`, `issue-report` |
| `shared/js/` | ~70 UI parts and modules: `view` (lit-html), `shell`, `bento*`, `table-view`, `central-store`, `chart`, `dialog`... |
| `shared/design/` | tokens, themes, components, bento, MapleStory UI skin (CSS) |
| `shared/vendor/lit-html` | pinned vendored library, changed only by `scripts/vendor-update.mjs` |
| `msclassic/apps/hub` | server, 7 route files, `lib/` (db, game import/link, backups, icons...), `formulas/` (pure maths + tests), `web/` (wiki, timers, vitals pages), `tools/` (WZ extract, sprite builders), `data/` (db, game extract, captures) |
| `msclassic/apps/{sin-builder,scroll-lab,market,nx-portfolio,potion-market}` | page-level apps; maths comes from the hub |
| `msclassic/apps/chrome-extensions/msclassic-market` | MV3 extension (scan jobs, passive capture) |
| `msclassic/apps/buff-watch/MWatch` | C# .NET 10 WinUI 3: buff/alert/vitals overlays, key watcher |
| `shared/tray`, `msclassic/apps/tray`, `personal/tray` | C# tray host that runs the Node servers |
| `personal/*` | planner, resume, invoices, splitter, app-inventory: each a server + page on :8780 |
| `scripts/` | `check`, `doctor`, `release`, `sync`, `secret-scan`, `vendor-update`, `hook-lint` |
| `docs/` | API, ROADMAP (840 lines), STACK-AUDIT (783 lines), archive |

##### 1.5 Size and shape [V, `git ls-files` per repo]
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
| MWatch (C#) | n/a | 24 | 2,090 | 0 |
| trays (3) | 0.0.4-0.0.6 | 5-6 each | ~100 (plus C# in shared/tray) | 0 |
| planner / resume / invoices / splitter | 0.0.5-0.0.6 | 16 / 32 / 31 / 12 | 2,449 / 1,353 / 1,970 / 518 | 1 each |
| app-inventory | 0.0.4 | 107 | 14,395 | 15 |
| monoframe | 0.0.5 | 12 | 353 | 0 |
| scripts | 0.0.6 | 12 | 411 | 2 |
| **Total** | | **~1,400 tracked files** | **~62,000 lines** | **87 test files, 248 tests** |

Roughly 570 of the files are PNG sprites/icons. Runtime dependencies: **0** for every server and page. Dev dependencies (root): 4
(`@biomejs/biome`, `@types/node`, `lit-html`, `typescript`) [V `package.json`].

---

#### Chapter 2. Stack and rationale

##### 2.1 Inventory
| Layer | Choice | Evidence |
|---|---|---|
| Runtime | Node >= 26.15 (`.nvmrc`, `engines`), ES modules only | `package.json` |
| Server | `node:http` plus a home-made kernel (`shared/node`); no framework | `suite-server.mjs` |
| Database | `node:sqlite` (built in), WAL, `synchronous=FULL`, `foreign_keys=ON`, `trusted_schema=OFF` | `lib/db.mjs:314` [V] |
| Frontend | native ES modules, **lit-html 3.3.3 vendored**, no bundler, no build step | `shared/js/view.mjs` |
| Styling | CSS custom properties, tokens/themes/components files, MapleStory skin | `shared/design/` |
| Native | C# .NET 10, WinUI 3 (self-contained), GDI+ layered windows | `MWatch.csproj` |
| Extension | Chrome MV3, plain JS content scripts | `manifest.json` |
| Tooling | Biome (lint only, formatter off), TypeScript 7 as a checker (`checkJs`, `strict:false`), `node --test` | `biome.json`, `jsconfig.json` |

##### 2.2 Why this and not that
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

##### 2.3 Dependency philosophy
Extremely minimal [V]. The only third-party code that ships is lit-html (vendored with `LICENSE` and `VERSION`, updated through a script). Lockfile
exists (`package-lock.json`) for the 4 dev tools. Risk shifts from supply chain to **maintenance of home-made primitives** and to **platform
currency**: Node 26 is the floor; the repo states "newest LTS, upgrade when a new one lands" [V AGENTS.md].

---

#### Chapter 3. Frontend, UX and accessibility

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

#### Chapter 4. Backend, concurrency, observability

##### 4.1 Request lifecycle (the real order) [V `suite-server.mjs`, `server.mjs`]
1. `createServer` -> `handle()`; `requestId` set (`X-Request-Id`); `finish` hook logs only errors, >3 s or when `LOG_REQUESTS=1`.
2. `shield()` (`guard.mjs`): sets privacy headers incl. CSP; answers `/robots.txt`; **returns immediately for loopback addresses**; else blocks
   scraper user-agents, then token-bucket rate limits (page / api / writeApi) with strikes and timed block.
3. `writeRefusal()` (CSRF-style): non-GET with a foreign `Origin`, `Origin: null` or `Sec-Fetch-Site: cross-site` -> 403.
4. Path decode, NUL check; `/__health`; `/api/log` POST/GET; `/shared/*` (allow-listed folders).
5. Mounted app by prefix (`potions`, `nx-portfolio`) or the **fallback**, the hub handler, which then re-runs `shield`(no-op), checks **Host**,
   `writeRefusal` with the hub's own origin allow-list, shape-checks extension POST bodies (`hasShape/checkBody`), then walks a chain of
   `if (path === ...)` blocks and five `routeX()` functions that return `null` when they did not handle the request, then static files.
6. Errors: caught at the top, `RFC 9457 problem+json` with `request_id`, no stack to the client [V `http.mjs:problem`].

##### 4.2 Event-loop and concurrency [V/I]
* `node:sqlite` is synchronous; every DB call blocks the loop. `gzipSync` (level 5) and a SHA-1 ETag over the **whole body** run on every
  GET > 2 KB **[V `http.mjs:138-154`]**, so large JSON answers cost CPU twice per request.
* Startup does heavy writes on **every** start: `relinkToCozyIds`, `importGameIfNewer`, `linkGame`, `migratePrefs` (`server.mjs:60-83`). The tray
  restarts the hub on any file change, so edit-save cycles repeat them **[V code, I cost]**.
* `latestScans()` walks every item folder and reads the newest file for each, per request, unbounded **[V `server.mjs:163`]**.
* Streams: Maple Watch uses Server-Sent Events (`/api/buffwatch/state`) [V route exists]; cleanup on close was not reviewed **[U]**.
* Vitals state is in memory only, validated, last write wins (new in this session).

##### 4.3 Errors, logs, observability [V]
Structured logs (`log.mjs`) with `request_id`, levels, browser errors posted to `/api/log` (50 entries, 2 KB each, 256 KB body), `/health`, `/ready`
(db answers, `user_version > 0`, details only to loopback), `scripts/doctor.mjs`. **Absent:** metrics, tracing, log rotation policy **[U]**, alerting.
Silent failure pattern: the capture handler in `server.mjs:208-256` wraps eight steps in `try { ... } catch { /* optional */ }`, hiding ingest failures.

##### 4.4 Configuration
`shared/security.json` + env `MSC_SECURITY`, `PORT`, `SUITE_PORT`, `MSC_EXTENSION_IDS`, `MSC_DEV`, `PLANNER_MASTER_KEY`, `LOG_REQUESTS`. No central config schema
or validation **[V]**.

---

#### Chapter 5. API and integration

##### 5.1 Endpoint catalogue (from source) [V]
About **110 distinct `/api/...` paths** across `routes-api` (read), `routes-market`, `routes-data`, `routes-hubdb`, `routes-game`, `routes-catalog`,
`routes-extension`, plus `server.mjs` and each personal server. Families:

| Family | Paths (examples) | Writes? | Notes |
|---|---|---|---|
| Items/prices | `/api/items`, `/api/items/<id>`, `/api/prices`, `/api/item-detail`, `/api/sales`, `/api/market-snapshot` | no | field selection via `pickCols`, `limit` capped at 20,000 |
| Extension ingest | `/api/ingest`, `/api/catalog`, `/api/research/capture`, `/api/price-points`, `/api/jobs`, `/api/ext-log`, `/api/rate-limits` | yes | body shape-checked (`lib/ingest-shapes.mjs`) |
| Icons | `/api/icons/*` | yes | fetches maplestory.io (fixed host) |
| Game data | `/api/game/*` | no | read from the game extract |
| Maple Watch / overlay | `/api/buffwatch/{state,command,arm,press,frame,frames,open,trace,note}`, `/api/overlay*` | yes | SSE; `open` spawns Explorer |
| Vitals (new) | `/api/vitals/state`, `/api/vitals/layout` | yes | validated, state in memory, layout file with `rev` |
| Settings | `/api/prefs`, `/api/storage*`, `/api/appstate` | yes | |
| Ops | `/health`, `/ready`, `/__build`, `/api/shutdown`, `/api/log`, `/api/coverage*`, `/api/scan-plan` | some | `DEV_ONLY` set limited to loopback |
| Feedback | issue-report routes | yes | uses `gh auth token` |
| Personal | planner `/api/tasks`, `/api/calendar*`, `/api/feed/<token>.ics`, profiles, secrets | yes | header `x-planner-app` guard |

##### 5.2 Contract quality
Good: relative URLs, `problem+json`, ETag/304, gzip, field groups and caps on the main item list, bounded `readBody`, schema helper
(`shared/node/schema.mjs`) and shape checks for ingest. Gaps: **no API versioning**, no OpenAPI/JSON Schema contract file (docs/API.md is 49
lines), no uniform validation layer (hand checks per route), pagination is `limit` only (no cursor), and `routes-hubdb.mjs:79` reads a POST body
with `for await (const c of req) s += c` and **no size limit** [V].

##### 5.3 Outbound calls
`fetch` with timeouts to fixed hosts (maplestory.io, classicrank, meowdb); build scripts fetch catalogue pages. Planner's calendar fetch has a
proper **SSRF guard** (DNS lookup, private-range refusal, `redirect:"error"`, 15 s timeout, `planner/server.mjs:94-104`) [V]. Third-party site scraping
is done by the extension in the user's own browser session; the apps simultaneously refuse scrapers themselves (`blockAgents`), which is an
asymmetry worth being aware of for terms-of-service reasons **[I, not legal advice]**.

---

#### Chapter 6. Data layer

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

#### Chapter 7. Security (adversarial)

##### 7.1 Threat model by deployment model
| Model | Status | Verdict |
|---|---|---|
| A. Single user, loopback only (today) | live | Adequate for remote attackers; **weak against other local processes and DNS rebinding of unauthenticated routes** |
| B. NAS behind reverse proxy, LAN/WAN | planned (STACK-AUDIT §11, ROADMAP C1-C3 "proposed") | **Not ready**: no login, no sessions, no per-profile isolation |

##### 7.2 Findings (severity 0-10 against the stated attacker)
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
| SEC-11 | 3 | V | MWatch polls **global key state** (`GetAsyncKeyState`) for configured keys only and draws click-through windows; no process-memory reads, no hooks. Hub URL is hard-coded in C# (`HubClient.cs:13`). Code signing / update integrity **[U]**. | `KeyWatcher.cs:41`, `Win32.cs` |
| SEC-12 | 2 | V | Scraper user-agent list blocks legitimate clients (`node-fetch`, `axios`, `go-http-client`) once hosted; empty UA refused. Behaviour is deliberate. | `guard.mjs:22-24` |

**Not found (good) [V]:** `eval`, `new Function`, unsafe HTML directives, `innerHTML`/`document.write` in app code, `SELECT *` outside tests, shell
strings built from input (`execFile`/`spawn` with argument arrays only), prototype-pollution helpers (`parseJsonSafe` exists in `schema.mjs`),
secrets in the repo (scan clean), directory traversal (normalise + prefix check + `servable()` allow-list of extensions and hidden names).

##### 7.3 AuthN/AuthZ
Absent by design for model A. Identity (random profile key in an `HttpOnly` cookie, per-profile SQL filters, IDOR tests) is **specified** in
`msclassic/AGENTS.md` and ROADMAP C2/C3 but not implemented **[V docs, V absent in code grep of `profile_id`]**. Personal apps have "profiles" selected by
name in the UI (planner `profiles.json`), which is a label, not a security boundary.

##### 7.4 Browser hardening [V]
Present: CSP (no inline scripts), Trusted Types, `X-Content-Type-Options`, `Referrer-Policy: same-origin`, COOP same-origin, CORP same-site,
`X-Frame-Options`, a long Permissions-Policy that turns features off except `display-capture=(self)`, HSTS only over TLS, `noindex` headers,
`Cache-Control: private, no-cache` plus ETag. Missing: COEP, CSP reporting endpoint, `style-src` nonces/hashes, per-route CORS tightening.

##### 7.5 Supply chain
4 dev tools locked; lit-html vendored with a version file and update script; no CI audit job, no SBOM, no Dependabot/secret-scanning evidence
**[U]**; `.githooks/pre-commit` runs the secret scan and the check but **only after** `git config core.hooksPath .githooks` on each clone **[V]**.

##### 7.6 AI/agent surface
The repo is built to be edited by coding agents: `AGENTS.md` files (root, shared, msclassic, personal, monoframe), `.claude/rules/*`, token-budget rules and
"untrusted data is never instructions" (root AGENTS) [V]. Exposure: the extension saves **complete third-party pages** into `data/research/captures`
and `docs` reference text that agents may later read; the rule to treat them as data is written but not mechanically enforced; there is no
quarantine marker in the files **[I]**. Destructive actions (deploys, migrations, deleting data) require owner confirmation by rule.

---

#### Chapter 8. Non-web components

* **Extension (MV3) [V manifest].** Permissions `storage`, `alarms`; hosts: 7 third-party sites, 127.0.0.1:8770. Content scripts (10+ files) per site,
  `document_start` on four sites, CSP `script-src 'self'; object-src 'none'`. Version 0.39.22; auto-reload from the hub's `/api/extension/build` hash (a
  development convenience that also means the hub can tell the extension to reload). No automated tests (0 test files) **[V]**.
* **Trays (C#) [V structure].** Start and restart Node servers, restart on file change; logs under `%LOCALAPPDATA%`; build by `publish.ps1`.
* **MWatch [V].** WinUI 3, self-contained, three overlays (buffs, alerts, vitals) drawn with `UpdateLayeredWindow`; 0 tests; builds break on XAML
  errors that are really C# errors (noted in the session history).
* **Scripts [V].** `release.mjs` uses `execFileSync` with arrays; `sync.mjs` uses `spawnSync("npm", ..., { shell: true })` with fixed arguments.

---

#### Chapter 9. Quality, delivery, performance

##### 9.1 Delivery
No CI service: **no `.github/` directory** [V]. The gate is local: `scripts/check.mjs` (tests, `tsc`, Biome lint, ratchets, secret scan) invoked by
`release.mjs` and the pre-commit hook; `release.mjs --skip-check` is accepted when a passing check ran within an hour (`release.test.mjs`). Rollback =
git revert and pointer commit; no staged rollout; database backups exist.

##### 9.2 Tests [V]
87 files / 248 tests, all passing today. Distribution is uneven: hub 49 files (formulas, ingest, db, game import), shared 15, app-inventory 15, five
personal/MSClassic apps have 0-1. **No browser/E2E tests, no accessibility tests, no load tests, no extension or C# tests [V by file count].** The
route layer (`routes-*.mjs`, ~1,500 lines) has few direct tests **[I]**.

##### 9.3 Static analysis scope (the ratchets look stronger than they are)
`jsconfig.json` `include` covers only `shared/js`, `shared/node` and `scripts`; `strict:false`, `noImplicitAny:false`. So "0 type errors" does **not**
cover the hub, the apps or the personal servers (about 85 % of the code) [V]. Biome lint runs on `shared msclassic/apps scripts` (not `personal`, though
`biome.json` includes it), with a short custom rule list. The `rawHtmlWrites`, `selectStar` and `hostUrls` ratchets are text scans with their own
patterns; `central-store.mjs` and `MWatch` still hard-code port 8770 while `hostUrls` is 0 [V].

##### 9.4 Performance (reasoned, not measured) [I/U]
Positive: no bundle, tiny dependency graph, ETag/304, gzip, worker offload for image reading (reader scans measured 2-5 ms per frame in my earlier session
test). Risks: synchronous SQLite and `gzipSync` on the main loop; whole-body SHA-1 ETag; unbounded `latestScans`; many unbundled module requests when
hosted; image-heavy pages (438 PNGs in nx-portfolio). No Core Web Vitals or p95 numbers exist **[U]**.

##### 9.5 Documentation fidelity
Rich and mostly honest (ROADMAP statuses `verified/in_progress/proposed`, dated reviews). Drift found: (a) `SECURITY.md` says routes "still return
whole rows (`SELECT *`)" while the ratchet and grep show none; (b) `SECURITY.md` credits the guard with a DNS-rebinding host check it does not
perform (SEC-01); (c) two CSP definitions; (d) `shared/AGENTS.md` says "no `cache: no-store` in pages" while `central-store.mjs` uses it for the state
fetch. Docs volume is large (about 2,100 lines in `docs/`, plus per-app READMEs), which is a token cost for agents by the repo's own accounting.

---

#### Chapter 10. Comparative benchmarking

##### 10.1 The Good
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

##### 10.2 The Bad
1. Hand-rolled routing: `if` chains plus `routeX` functions returning `null`; `server.mjs` is a 320-line god file with a 50-line inline capture pipeline and eight silent `catch`.
2. No uniform input-validation layer; shape checks only for ingest.
3. Type-check and lint scope smaller than the code; `strict:false`.
4. Test distribution: apps, extension, native code, routes, UI untested; no E2E/a11y.
5. No CI; hooks opt-in per clone; `--skip-check` escape hatch.
6. Two migration mechanisms; heavy writes on every start; restarts on every file change.
7. Hard-coded hub port in `central-store.mjs`, MWatch, `apps.json`, contradicting the hosting plan.
8. Two CSPs; `unsafe-inline` styles; wide `connect-src`/`img-src`.
9. Synchronous SQLite and gzip on the request path; whole-body ETags.
10. 15+ repos for ~60k lines: pointer commits, version drift between repos, slow cross-cutting changes.

##### 10.3 The Ugly (fix before any hosting)
1. **No authentication and no per-person isolation** while the plan is to host (SEC-02, C1-C3 not built). Invoices and planner data are only protected by loopback.
2. **DNS rebinding / local-process exposure** of unauthenticated routes (SEC-01, SEC-02, SEC-03).
3. **Owner's GitHub token reachable through an unauthenticated route** (SEC-05).
4. **Single event loop + synchronous DB + startup relink** as a scalability wall.
5. **Third-party terms and game-asset licensing** (scraping via extension, extracted client sprites) become real risks if anything becomes public **[I]**.

##### 10.4 Scorecard (current deployment model: single user, loopback)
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

##### 10.5 Capability matrix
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

#### Chapter 11. Roadmap

##### Phase 1 (days 1-7): closes SEC-01..06, drift
| ID | Change | Files | Proof | Effort |
|---|---|---|---|---|
| R1 | Add a **Host allow-list check inside `shield()`/`createSuite`** for every request (loopback names + configured public names), before `/api/log` and assets | `shared/node/guard.mjs`, `suite-server.mjs` | guard test with `Host: evil.example` from loopback -> 421/403 | S |
| R2 | Require a **per-process secret header or cookie for writes** from non-page clients (token file in AppData read by tray, extension, MWatch), reject no-Origin writes without it | `http.mjs writeRefusal`, tray, extension, MWatch | tests: no-Origin POST without token -> 403 | M |
| R3 | Pin `MSC_EXTENSION_IDS` (write the id into config at install; default deny) | `server.mjs:101` | test: unknown extension origin -> null | S |
| R4 | Put `/api/shutdown`, issue-report and `/api/buffwatch/open` behind R2 plus a confirmation header | `routes-api.mjs`, `issue-report.mjs` | tests | S |
| R5 | Limit **all** body reads (`routes-hubdb.mjs:79` -> `readBody` with a limit); add a global default of 1 MiB with explicit opt-ins | `routes-hubdb.mjs`, `http.mjs` | 413 test | S |
| R6 | One CSP source: move to `security.json`, drop the duplicate in `http.mjs`, tighten `connect-src`/`img-src` to named hosts | `guard.mjs`, `http.mjs` | header tests | S |
| R7 | Fix doc drift (SECURITY.md host check/SELECT *, shared AGENTS cache rule) | docs | review | S |

##### Phase 2 (weeks 2-4)
| ID | Change | Effort |
|---|---|---|
| R8 | Add **CI** (GitHub Actions: `node scripts/check.mjs`, secret scan, `npm audit`, SBOM) and branch protection on `main`; make hooks self-installing via `prepare` | M |
| R9 | Widen `jsconfig` to the hub, apps and personal servers; turn on `strict` per directory with a ratchet | M |
| R10 | Replace the `if`-chain with a small **route table** (`method`, `path`, `schema`, `handler`, `limits`) shared by all suites; generate `docs/API.md` and an OpenAPI file from it; move the capture pipeline out of `server.mjs` into `lib/capture-pipeline.mjs` with logged failures | L |
| R11 | Merge the two migration mechanisms; test a fresh DB equals the live schema (schema snapshot test) | M |
| R12 | Move startup relink/import into a one-shot admin job with a marker; stop doing it on tray-triggered restarts | M |
| R13 | Browser E2E + axe checks for 5 pages (Playwright run in CI), extension unit tests for parsers | L |
| R14 | Replace the hard-coded hub origin in `central-store.mjs`, MWatch, `apps.json` with a config the server injects | S |
| R15 | Cache ETags by file mtime/hash for static files; async gzip or precompressed assets; stream large JSON | M |

##### Phase 3 (months 2-6, before hosting)
Build C1-C3 as specified (shared auth core, MSClassic profiles with `HttpOnly` cookie, passkey login for Personal), with an IDOR test for every object route;
move SQLite access to a worker thread (or per-request read connections) and add p95 metrics; off-machine encrypted backups; code-sign MWatch and trays; legal
review of scraping and game-asset use before any public page; decide whether to collapse 15 repos into fewer (monorepo with path-scoped releases).
**Owner decisions** (not engineering): hosting yes/no, public Monoframe scope, whether to keep the scraper-block policy, repository visibility.

---

#### Chapter 12. Transferable lessons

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

#### Chapter 13. Comparison protocol
Run the same prompt on App B. Fill: scorecard (Appendix Z JSON, same keys), delta table (dimension, A, B, reason), "A should adopt from B", "B should adopt from A",
deliberate vs accidental differences (deployment model!), and a ranked top-10 list per side. Compare **like with like**: score B first against its own deployment
model, then against A's, so a hosted SaaS does not look worse than a local tool for the wrong reason.

---

#### Appendix A. Commands run
`git ls-files` stats script per component (counts above); `node scripts/check.mjs` (log `data/logs/check-2026-12-15T09-52-03-818Z.log`: 87 files, 248 passed);
`git grep --recurse-submodules` for eval/Function, raw HTML sinks, `child_process`, `SELECT *`, `localStorage`, `listen(`; greps for dynamic SQL, dynamic `fetch`; `gh repo view`
(umbrella repo private); manifest and csproj reads.

#### Appendix Z. Machine-readable scorecard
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


## Appendix C: Master audit prompt (from docs/audits/MASTER-AUDIT-PROMPT-v2.md)

> **How to use.** Paste everything below the rule into an AI coding agent that has read access to the whole workspace (all repositories,
> submodules, schemas, configs, docs, CI). Run it once per codebase. Each run must produce **one audit document** *and* the
> **machine-readable Appendix Z (scorecard + capability matrix)**, so two audits can later be compared line by line.
> Give the agent the same prompt for App A and App B; do not tailor it. Never let the agent open live databases, secret files or
> personal data; ask it to use schemas, migrations, fixtures and `git ls-files` instead.
>
> **What v2 adds to v1:** an evidence/confidence protocol, a threat model for local-first and desktop/extension software, a chapter
> for non-web parts (native apps, trays, browser extensions, scripts), data-privacy and third-party-terms review, an AI/agent
> attack surface, measured (not guessed) performance, documentation-drift checks, a strict comparison protocol with a lessons-learned
> chapter, and a fixed output budget so the document stays comparable.

---

#### SYSTEM ROLE

You are a **Principal Staff Architect, Lead AppSec Engineer and Principal Data/Distributed-Systems Specialist** working to the
standards of **2026**. Audit the entire workspace, bottom-up (files, functions, queries) and top-down (topology, trust boundaries,
user journeys), and write one definitive document.

#### RULES OF EVIDENCE (new, mandatory)

1. **Every claim carries evidence**: `path:line`, function, table, config key, command output or test name. No evidence, no claim.
2. **Tag every finding with a confidence level**: `[V]` verified by reading the code or running a command and seeing the result,
   `[I]` inferred from code that was read but not executed, `[U]` unverified (could not check; say what is needed to verify).
   Never present `[I]` or `[U]` as fact. List what you could not run in an "Audit limits" section.
3. **Separate three things in every finding**: *what the code does now*, *what the docs/README claim*, *what best practice says*.
   Report every place where docs and code disagree (documentation drift).
4. **Severity** = likelihood x impact on a stated threat actor (CVSS-like 0-10 is fine). Say who the attacker is and what they need.
5. **Do not invent**: no placeholder files, no assumed frameworks, no "probably uses X". If a layer does not exist (no auth, no CI,
   no queue), say "absent" and judge whether that is acceptable for the deployment model.
6. **Exclude** vendored libraries, generated output, archives and captured third-party pages from findings, but list them in the
   inventory and note their size and update procedure.
7. **Do not touch** live data. Read schemas and migrations, not databases. Read `.env.example`, never `.env`.
8. **Measure, do not guess**: run the project's own check/test commands, record counts and timings, and quote the output.

#### EXECUTION ORDER

1. Inventory first: `git ls-files` per repository and submodule (counts by extension, lines of code, test files, last change),
   dependency manifests, entry points, ports, scripts, CI, hooks. Write the inventory before any judgement.
2. Identify the **deployment model(s)** (single-user local, LAN, NAS behind a proxy, public SaaS) and state which threat model applies
   to each. Judge each control against the model it is meant for, and also against the next model the roadmap points to.
3. Trace the **five most important user journeys** end to end (UI event to disk write and back), plus one **ingest path** for data
   that comes from outside (extension, import, webhook, scraper, file drop).
4. Run: tests, type check, lint, secret scan, dependency audit; record results.
5. Only then write the chapters.

#### REQUIRED DOCUMENT STRUCTURE

**Ch. 0 Audit limits and method.** Scope, what was read, what was run, what could not be checked, evidence tags used.

**Ch. 1 Executive summary and topology.**
1.1 Purpose, personas, core logic. 1.2 Architecture diagram (Mermaid) with **trust boundaries drawn** (browser, local process, other
local processes, LAN, internet, third-party sites). 1.3 Repository map: monorepo vs submodules vs separate repos, how versions are
pinned, how a change reaches production. 1.4 Annotated directory tree. 1.5 Size and shape table (files, LOC, tests, per component).

**Ch. 2 Stack and rationale ("why this, not that").**
2.1 Inventory with exact versions. 2.2 Paradigm justification (e.g. lit-html + native ES modules versus React/Vue/Angular; zero-dependency
Node versus Express/Fastify; SQLite versus Postgres): bundle size, TTI, memory, tooling, lock-in, hiring/maintenance cost, upgrade path.
2.3 Dependency philosophy: count runtime and dev dependencies, vendoring procedure, supply-chain exposure, what breaks if a
dependency vanishes. 2.4 Runtime/language currency (is the platform on a supported release, what is the upgrade cadence).

**Ch. 3 Frontend, rendering, UX and accessibility.**
3.1 Rendering model, update path, leaks, forced layouts. 3.2 State: URL, memory, storage, server; conflict rules; offline behaviour.
3.3 CSS/design system: tokens, theming, density, responsive rules, component catalogue, duplication. 3.4 Accessibility against WCAG 2.2
AA (keyboard, focus, names/roles, contrast, motion, target size, reduced motion) with at least three pages actually checked.
3.5 Perceived performance (skeletons, optimistic UI, error and empty states). 3.6 Internationalisation and number/date formatting.
3.7 Large-data UI (virtualisation, paging, worker offload).

**Ch. 4 Backend, concurrency and observability.**
4.1 Request lifecycle with the exact middleware order. 4.2 Event-loop health: blocking calls, sync file/DB use on the hot path, workers,
timers, background jobs, graceful shutdown. 4.3 Errors: shapes, leakage, retries, idempotency. 4.4 Logging, correlation ids, metrics,
health/readiness, log retention and log-injection safety. 4.5 Configuration and secrets handling.

**Ch. 5 API and integration.**
5.1 Complete endpoint catalogue (method, path, auth, input schema, output fields, status codes, rate class). 5.2 Contract quality:
validation at the boundary, pagination, field selection, versioning, caching/ETag, compression, CORS, content negotiation.
5.3 Outbound integrations: timeouts, retry budgets with jitter, SSRF guards, parsing of hostile responses, rate limits toward
third parties, **terms-of-service and robots posture**. 5.4 Realtime channels (SSE/WebSocket): auth, backpressure, cleanup.

**Ch. 6 Data layer.**
6.1 ERD and constraints. 6.2 Indexes and query shapes (N+1, scans, unbounded results). 6.3 Transactions, isolation, locking,
migrations (forward-only? tested? reversible?), backup **and restore proof**, retention. 6.4 Identity and lineage of the core entity
(one canonical id? merges? orphans?). 6.5 Data provenance: where each value comes from, how trust is recorded, how bad data is
quarantined. 6.6 Privacy: what personal data exists, where it lives, who can read it, how it is deleted/exported.

**Ch. 7 Security (adversarial).**
7.1 Threat model per deployment model, including **other local processes, other browser tabs, DNS rebinding, malicious web pages
calling localhost, malicious browser extensions, hostile third-party pages feeding an extension, and poisoned imported files**.
7.2 Injection: XSS/DOM (every raw-HTML sink, Trusted Types, CSP), SQL (every dynamic identifier), command execution, path traversal,
SSRF, prototype pollution, unsafe deserialisation, ReDoS, zip/file bombs, header/log injection.
7.3 AuthN/AuthZ: sessions, cookies, CSRF, IDOR/BOLA, BFLA, mass assignment, multi-profile isolation; or, if absent, the exact
boundary that replaces it and how it can be crossed.
7.4 Transport and browser hardening: CSP (list every weakening such as `unsafe-inline`, wildcard schemes), HSTS, COOP/COEP/CORP,
frame rules, permissions policy, cache rules for sensitive data, CORS allow-list correctness.
7.5 Secrets and key handling, encryption at rest, token scopes of any third-party credential the code can reach.
7.6 Supply chain: lockfiles, pinning, install scripts, vendored code provenance, SBOM, update cadence, repository protections
(branch rules, required checks, signed commits).
7.7 **Abuse resistance**: rate limits, scraper/bot policy, resource-exhaustion (body size, pagination caps, regex, memory maps).
7.8 **AI/agent surface**: any place an LLM or coding agent reads repository text, captured web pages, logs or database text;
prompt-injection exposure; what an agent rule file allows or forbids; whether destructive actions need confirmation.

**Ch. 8 Non-web components** (skip only if truly absent): native apps and trays (permissions, update path, code signing, IPC,
what they read from the OS, global hooks, elevated rights), browser extensions (manifest permissions, host scopes, content-script
trust, message passing, update and pinning), CLI scripts and release tooling (shell use, argument quoting, what runs on commit).

**Ch. 9 Quality, delivery and performance.**
9.1 Build, packaging, release, rollback; environments; IaC. 9.2 Tests: pyramid, counts, what is untested among critical paths,
flakiness, test data safety, mutation or property tests if any. 9.3 Static analysis ratchets and their scope (what is *not* covered).
9.4 CI/CD: where checks run, whether they can be bypassed, branch protection. 9.5 Measured performance: Core Web Vitals or a
justified substitute, p95 latency of key routes, payload sizes, memory, cold start, DB query timings. 9.6 Documentation quality
and drift, onboarding time, bus factor, change cost (how many files to change one thing).

**Ch. 10 Comparative benchmarking.**
10.1 Good. 10.2 Bad. 10.3 Ugly. (Each item: id, evidence, why it matters, effort to fix.)
10.4 **Scorecard**: 1-10 on 14 dimensions: Security/injection resistance; Trust-boundary design; Rendering efficiency; API hygiene;
Data-layer integrity and scalability; Code readability and modularity; Dependency minimalism; Developer velocity; UX and
accessibility; Observability; Test depth; Delivery and infra resilience; Portability/hostability; Documentation fidelity.
Each score needs a one-line justification and the evidence ids behind it. Weights: security 20 %, data 15 %, UX/a11y 10 %, tests 10 %,
the rest evenly.
10.5 **Capability matrix** (feature present / partial / absent, with evidence) for the fixed list in Appendix Z.

**Ch. 11 Roadmap.** Phase 1 (days 1-7, concrete diffs), Phase 2 (weeks 2-4), Phase 3 (months 2-6). Every item: id, files touched,
test that proves it, risk, effort (S/M/L), and the finding it closes. Mark what is a decision for the owner, not an engineering task.

**Ch. 12 Transferable lessons (new).** Patterns this codebase does better than typical projects (worth copying elsewhere),
patterns it does worse (worth avoiding), and **adoption candidates**: for each, name the idea, the proof it works here, how it
would be added to another application, and what it would cost.

**Ch. 13 Comparison protocol (new).** Fill this *only* when a second codebase is audited with the same prompt: a side-by-side
scorecard, a delta table (dimension, A, B, why), "A should adopt from B", "B should adopt from A", differences that are
deliberate (different deployment model) versus accidental, and a ranked top-10 action list for each side.

**Appendix A: tool and command log** (every command run, with result). **Appendix B: glossary.**
**Appendix Z: machine-readable block** (JSON, schema below) so audits can be diffed by script.

```json
{
  "audit": { "name": "", "date": "", "commit": "", "deployment_models": [] },
  "size": { "repos": 0, "files": 0, "loc": 0, "test_files": 0, "tests": 0, "runtime_deps": 0, "dev_deps": 0 },
  "scores": { "security": 0, "trust_boundaries": 0, "rendering": 0, "api": 0, "data": 0, "readability": 0, "dependencies": 0,
              "velocity": 0, "ux_a11y": 0, "observability": 0, "tests": 0, "delivery": 0, "portability": 0, "docs": 0 },
  "capabilities": { "auth": "absent|partial|present", "csrf": "", "csp_strict": "", "trusted_types": "", "rate_limiting": "",
                    "input_validation_boundary": "", "migrations_tested": "", "backup_restore_proven": "", "ci_enforced": "",
                    "a11y_tested": "", "e2e_tests": "", "structured_logs": "", "tracing": "", "sbom": "", "dependency_audit": "",
                    "secrets_scan": "", "encryption_at_rest": "", "offline_support": "", "i18n": "", "perf_budget": "" },
  "findings": [ { "id": "", "severity": 0, "confidence": "V|I|U", "title": "", "evidence": "", "fix_effort": "S|M|L" } ]
}
```

#### OUTPUT RULES

Clean Markdown, one document, no placeholders, no "etc." in catalogues. Cap each chapter's prose; prefer tables for inventories and
findings. Every recommendation names the file to change and the test that would prove it. End with the Appendix Z JSON.


## Appendix D: Roadmap review (2026-12-16) (from docs/ROADMAP-REVIEW-2026-12-16.md)

Checked against the code, the live system and what you said today: no NAS and no work platform for now, one Watcher, an apartment app, a shared UI library for everything, independent repos that lean on shared parts.
Verdicts: **DO** (worth doing now), **LATER** (right idea, not needed yet), **PARK** (only matters when the app is exposed or moved), **DROP** (outdated or already covered), **DONE**.

#### What actually improves the system (measured, in order of payoff)

| # | Finding | Evidence | Fix | Status |
|---|---|---|---|---|
| 1 | Captured pages store the same scripts and style sheets again on every visit | `hub/data/research`: 68.5 GB, 664,000 files in 13 days; 38 GB `.js`, 12.5 GB `.css`; first 5000 files checked: 99 % duplicates | hash store + hard links for new captures; `scripts/dedupe-captures.mjs` for the old ones | new captures DONE; old ones: tool built, dry run measured, applying needs your yes |
| 2 | Each capture re-scanned all captures, freezing the hub | event-loop p99 7.3 s, max 14.8 s | the passes run once after a burst | DONE |
| 3 | Big list answers | `/api/market/latest` 14.8 MB / 4.2 s | paging + byte budget on 6 routes | DONE |
| 4 | Double data: the cozy.markets scans live in the database and as 2,282 JSON files (115 MB) | `cozy-markets/` vs tables `scans`, `listings` | keep the database as the one copy; archive the JSON after a backup | LATER (small) |
| 5 | Recording folders grow without limit | `buffwatch/` 377 MB, 4,004 files | keep the last N sessions | LATER (small) |
| 6 | Unknown cost of single queries | B10 step 2 not done | log queries over 100 ms | DO (small) |
| 7 | Types for most page code | 161 errors left | batch by file | LATER |
| 8 | Safety on this PC | Host check, pinned extension, write token, one CSP, guard rate limits, robots.txt and bot user-agent blocks (for non-local clients) | nothing more needed until the hub is reachable from outside | DONE for local use |

Anti-scraping and bots: the guard already refuses known scraper agents and floods and answers `robots.txt` with `Disallow: /` for anyone who is not this PC; that only matters once something is reachable from outside, so C10 waits with the NAS.

#### Every open roadmap item

| Item | Verdict | Why |
|---|---|---|
| B2 extension boundary | DO (small) | per-site content scripts; the "ingest token" step is DROPPED: the pinned extension id (G4) and the write token (G7) do that job |
| B3 paging | DONE | search index step LATER |
| B4, B5, B10 | DONE except: B10 slow-query log (DO small), B5 off-device copy (PARK, needs the NAS) |
| B6 inert captures | DO | now also holds the retention rule: do not store third-party scripts you never read (only fashion needs them) |
| B7 no inline styles in the CSP | LATER | real safety gain, big visual-check cost; do after the shared UI is stable |
| B8 shared data states | DO (small) | one loading/empty/error look for every app: part of the shared UI library you want |
| B9 formulas on the server | LATER | the rule "maths on the server" is right, but this is a large move with no problem it fixes today |
| C1 login, C2 profiles, C3 Personal login | PARK | one user, local only; C1's core is built and off |
| C4 one id per item | DO | the biggest "no double data" item in the database (six sources, several ids) |
| C5 big tables | DO | pages stay fast as lists grow |
| C6 browser test gates | LATER | `scripts/e2e.mjs` exists; add axe later |
| C7 split big files | LATER | readability only |
| C8 heavy reads off the main thread | LATER | the stall was the capture passes, now fixed; re-measure first |
| C9 NAS staging, C10 repeat offenders, C11 security review | PARK | all need the hub reachable from outside |
| D1 | DO (rest) | store the notable stats per scan |
| D2, D3, D9 | DROPPED by you | |
| D4 NX Ledger | DO | NX Portfolio has no daily history |
| D5 Scroll Lab maths | CHECK FIRST | `formulas/scroll/` already has engine, hot (merching), prices and risk with tests: most of D5 may exist; list what is missing before building |
| D6 knowledge base and wiki | LATER | overlaps the Wiki and item routes; wait for C4 |
| D7 site captures, D8 extension jobs | LATER | after B6 |
| E1 to E4 (HUD templates, readers, trackers) | MERGED into Phase W, One Watcher | |
| E5 Maple UI kit | DO after W1 | it is the shared UI library's Maple look |
| E6 icons everywhere, E7 housekeeping, F1 to F9 screenshots | LATER | |
| G12 route table | DO in batches, as files are touched | |
| G13 axe | LATER | |
| H1 to H8 (containers, Kubernetes, work platform) | PARK | you said NAS and the work platform are not for now |
| New: Phase W One Watcher | DO (first big feature) | `docs/WATCHER-PLAN.md` |
| New: P1 Home Inventory (Personal) | DO (after W1) | new repo `personal/home-inventory` |

#### The Dec 4 plan: which parts were outdated

Of its nine items, three you removed (D2, D3, D9); D5 mostly exists already; D6 and D8 overlap what the Wiki and the extension do. D1, D4, D7 are still real. The Dec 4 file is history: nothing in it is a current fact.


## Appendix E: Roadmap in plain words (2026-12-15) (from docs/ROADMAP-EXPLAINED.md)

Each open item has two sentences: what it is, and what you get. Tell me the ID to start it (for example "do B7"). Size: S = small, M = medium, L = large.
"You" means a step only you can do.

#### Words used
- **Type checking**: a tool (`tsc`) reads the code before it runs and flags mistakes such as using a number as text, a missing field or a value that may be empty. It finds a whole class of bugs without running the app. The repo counts errors and the count may only go down.
- **Migration** (G10): the SQL steps that change the database layout (add a table, add a column) in a fixed order, numbered in `PRAGMA user_version`. They make a new database and an old one end up with the same layout.
- **Kubernetes**: software that runs containers (small sealed packages with an app and its parts) on one or many machines, restarts them if they fail and routes web traffic to them. The work platform uses it; here it will run in a small local copy (k3d) for practice.
- **Container**: an app packaged with exactly what it needs, started the same way anywhere. **GitOps (Argo CD)**: the cluster applies whatever is in a Git folder, so a change or a rollback is a Git commit.

#### Decision: databases
SQLite stays the database for all your own apps, on purpose (one writer, one file, proven backups, no server to run). The PBA at work will use PostgreSQL because the platform provides it and many people write at once. H5 is closed for home apps.

#### Phase G (from the audit)
- **G12 Route table (L, under way)**: one list of routes (method, path, size limit, allowed input) that checks requests and writes the API docs automatically. The shared routes and five hub routes are on it; about 100 older routes still need moving, which you can ask me to do in batches.
- **G13 Browser tests (done)**: `node scripts/e2e.mjs` opens six pages in a real browser on an empty copy of the hub and checks they draw, raise no console errors and pass basic accessibility rules. It already found three real bugs (a crash on a fresh install, an unchecked fetch, a 500 without game data); a full axe audit is a possible follow-up.
- **G14 File cache (done)**: shared scripts and styles are read, hashed and compressed once per file change instead of on every request. Pages load with less work for the hub.
- **Wider type check (M, ongoing)**: `jsconfig.wide.json` checks personal, monoframe and every MSClassic app and tool, with 708 errors counted today (about 50 in server and tool files, the rest in page code). Each batch I fix lowers the count, and a folder moves into the strict check when it reaches 0.

#### Phase H (work-platform practice at home)
- **H1 Container (needs you)**: build and run the hub image from `Containerfile`. Blocked until virtualization (SVM Mode) is on in your PC's UEFI, then I finish and test it.
- **H2 Local Kubernetes (M)**: create a small k3d cluster and apply `deploy/k8s`. You learn how the work platform runs apps, on your own PC.
- **H3 Argo CD (M)**: install Argo CD in that cluster so a Git change deploys itself. Rollback becomes a Git revert.
- **H4 Keycloak login (M)**: run Keycloak locally and switch on the login core (C1) with it. You get real sign-in with your own test account, the same method as at work.
- **H5 PostgreSQL**: closed for home apps (see Decision above). It is a work-only technology for the PBA.
- **H6 Secrets (S)**: apply the External Secrets file so passwords come from a store, not from files. Mostly practice for the platform's Conjur setup.
- **H7 Metrics dashboards (M)**: install Prometheus and Grafana to read the `/metrics` endpoint already built. You see request counts and slow spots as graphs.
- **H8 Supply chain (M)**: run Trivy (vulnerability scan), Syft (parts list) and Cosign (signing) on the image in the pipeline. Same checks the platform's generic pipeline does.

#### Phase B (medium work)
- **B2 Extension boundary (S)**: limit the Chrome extension to the hub paths it truly needs and each script to its own site. Partly done (extension id is pinned); the rest narrows what a hijacked extension could do.
- **B3 Paging and field limits (M)**: every list route returns only declared fields, in small pages, within a byte budget. It keeps answers small and stops accidental data leaks.
- **B4 Logs and doctor (S)**: every error carries one request id from the page to the server log, and a "doctor" report checks the setup. You find the cause of a problem in one search.
- **B5 Proven backups (S)**: show by an automatic restore test that a backup can really be restored every week. One step is blocked on a restore run on a copy you make.
- **B6 Safe captures (M)**: saved web page captures are stripped so they can never run code or hold secrets. It protects the repo and your machine from hostile pages.
- **B7 Stricter CSP (L)**: remove `style="..."` attributes from pages so the browser can forbid inline styles entirely. It needs before/after screenshots of every page so the look stays the same, which is why it is large.
- **B8 Shared loading/empty/error states (M)**: one component for "loading", "nothing here" and "error" used by every app. Pages behave the same and look consistent.
- **B9 Maths on the server (L)**: the browser no longer imports price and damage formulas; the server returns finished numbers. It keeps your logic private and the pages light, but touches many pages.
- **B10 Safe writes and speed measuring (M)**: every multi-step database write is a single all-or-nothing step, and slow spots are timed. You avoid half-saved data and learn what is actually slow.

#### Phase C (big projects)
- **C1 Login core (built)**: sessions, CSRF, OIDC are written and tested but off. Still to do: switch it on per suite, a login screen, an admin list, and sessions that survive a restart.
- **C2 MSClassic profiles (L)**: each person's data (characters, settings) is kept apart without a login screen. Needed before sharing the hub with a friend.
- **C3 Personal login (L)**: nothing in the Personal apps is reachable without signing in. Needed before any Personal app leaves your PC.
- **C4 One item, one id (L)**: every item has the game's id across all six data sources instead of several ids. Fewer duplicates and cleaner links.
- **C5 Big tables (M)**: large tables only draw the rows you can see. Pages stay fast with thousands of items.
- **C6 Test gates (L)**: automatic checks on page look, accessibility and speed fail the build when they regress. It protects the UI while you keep changing it.
- **C7 Split big files (L)**: no runtime file longer than about 400 lines. Easier to read and change, but a lot of careful moving.
- **C8 Heavy work off the main thread (M)**: big database scans run in a helper thread so the server keeps answering. Smoother when many things run at once.
- **C9 NAS staging (needs you)**: run the suites on your NAS at a test sub-domain behind a reverse proxy with HTTPS. Needs your NAS and a domain at Cloudflare first.
- **C10 Repeat abusers (S)**: block repeat offenders by address without ever blocking you. It makes the rate limits safe to leave on.
- **C11 Security review (needs you)**: check the public parts against OWASP ASVS 5.0 level 2 and get an outside review. Do this before anything is public.

#### Phase D (MSClassic features)
- **D1 Scan to filter**: scans store every notable stat and one shared filter builder works in the extension and Sin Builder. You can filter market items by stat from either place.
- **D4 NX Ledger**: store one price per cash item per day and chart your portfolio value over time. Needs backfill from cozy.markets.
- **D5 Scroll Lab maths**: finish the scroll and success-rate calculations. Better buy and resell decisions.
- **D6 Wiki and knowledge base**: turn captured pages into a readable wiki inside the hub. Your own offline reference.
- **D7 Site captures**: capture more reference pages through the extension (each needs you in Chrome, and respects each site's terms). Feeds the other items.
- **D8 Extension jobs**: more scheduled jobs the extension can run (scans, backfills). Less manual clicking.

#### Phase E (game overlays and Maple look)
- **E1 HUD templates**: build reference images of the game's HUD from the extracted sprites. The readers need these to match.
- **E2 HUD reader**: read level, job, name, HP/MP/EXP, mesos and quick slots from a screenshot. Partly done (HP, MP, EXP).
- **E3 Inventory reader**: read inventory tabs, icons, counts and tradeable marks. Feeds portfolio and potion tracking.
- **E4 Trackers**: EXP per hour, HP/MP alerts, mesos, potions, cooldowns, buffs and NX. Turns the readers into useful overlays.
- **E5 Maple UI kit**: frames, buttons, gauges and digits from real sprites for web, C# and overlays. One look everywhere (this is the overlay kit you asked to hold).
- **E6 Game icons everywhere**: use real icons and sprites in every app with credit to Nexon. Consistent and recognisable.
- **E7 Housekeeping**: real screenshots and short GIFs in each app's README. Useful for sharing and for your own memory.

#### Phase F (showcase screenshots, F1 to F9)
- **F1 to F9**: take real screenshots and short GIFs of each app's main screens (hub, Market, NX, Scroll Lab, Sin Builder, extension, desktop tools, Personal and Monoframe) and put them in each README. They show what each app does and give a visual regression baseline for B7.


## Appendix F: One Watcher plan (2026-12-16) (from docs/WATCHER-PLAN.md)

You asked for one watcher instead of two: one place to choose what to watch, one screen share, one set of overlays.

#### Where we are

| | Maple Watch | Vitals |
|---|---|---|
| Page | `hub/web/timers.html` (`js/timers-page.mjs`) | `hub/web/vitals.html` (`js/vitals-page.mjs`) |
| Reads | buff icons and their countdown from the shared game window | HP, MP and EXP numbers from the status bar footer (`formulas/vitals.mjs`) |
| Overlay | `MWatch` alert window (`AlertOverlay.cs`), recast alerts, optional key press (`/api/buffwatch/press`) | `MWatch` Maple-style HUD (`VitalsOverlay.cs`), design from `formulas/vitals-layout.mjs` |
| Maths | `formulas/` buff timers | `formulas/exp.mjs` (EXP per hour, time to level) |
| Capture | its own screen share | its own screen share |

Two pages, two screen shares, two overlays, two sets of settings. Both already run through the same hub and the same MWatch.

#### The target

One page, `Watcher` (`/hub/watcher.html`), one screen share, a list of **watch areas**. Each area has a reader (what it understands), rules (what it should do) and an overlay (what you see).

| Watch area | Reads | Rules and overlays |
|---|---|---|
| Buffs | the buff icon row (today's Maple Watch reader) | pick which buffs to watch; recast alert N seconds before it ends |
| Footer | HP, MP, EXP (today's Vitals reader) | HP/MP bars; alert when HP or MP falls below a % or an absolute value; EXP per hour; time to level; the Maple-style HUD |
| Map | the map name at the top left of the window | shows the current map; EXP per hour and time per map; later: kills per map |

Rules look the same everywhere: **when** (a reading crosses a value), **then** (show an alert, play a sound, optionally press a key), with a cool-down so it never repeats too fast.

#### Steps

1. **W1 One page.** A `Watcher` page that hosts the two existing readers as areas (no new reading code), one screen share, one settings store (`central-store`), one design for the overlay. Old pages redirect to it. Done when both old features work from the new page and the two old pages are deleted.
2. **W2 One overlay program.** MWatch draws every overlay from one design file, one window set, and shows the areas you switched on.
3. **W3 Rules.** A small rule list per area: HP below 50 % or below 800, MP below 30 %; the action is an alert and, only if you switch it on, a key press for a potion. Each rule has its own key, cool-down and a maximum number of presses per minute, and a visible stop switch.
4. **W4 Map name.** Extract the minimap window and its text font from the game client (the same method used for the status bar font), read the top-left title by matching glyphs, then correct it against the 'maps.json' list of real map names. Show the map in the HUD and keep time per map.
5. **W5 Tidy.** Delete the old pages and routes, update `MAP.md` and the roadmap.

#### Risks you should know

- **Pressing keys for you is the step that looks like a bot.** Many online games forbid automatic input. The watcher reads the screen you share and shows alerts, which is the safe part; the optional auto key press is yours to decide on, so it ships off by default, limited, and with a stop switch. I cannot check the game's current rules for you; read them before you switch it on.
- Reading the map name needs sprites and a font that are not extracted yet (the footer and buff fonts are). That is the only step that needs new game data.


## Appendix G: UI/UX research of the reference sites (from msclassic/docs/UI-RESEARCH.md)

Pages were only viewed one at a time as you asked (screenshots and computed styles). No bulk data was taken from sites whose robots.txt forbids automated reading (meso.watch, meowdb, Fandom); see data/research/robots/SUMMARY.md.

#### Patterns to copy (all of them share the same shell)
| Site | What it does well | Take for our apps |
| --- | --- | --- |
| henesys.gg | Sidebar 250 px wide, full window height, hugging the left edge, collapse chevron at the top. Grouped sections with tiny uppercase labels (Guides, Tools, Community), small coloured icons, "Light mode" and "Sign in" pinned to the bottom. Text #e6edf3, font Titillium Web, cursor set from CSS variables (MapleStory cursors). Page content on translucent dark cards over a game-map background. | Our left nav: 100% height, flush left, collapsible to icons only, grouped, theme and cursor at the bottom. |
| henesys.gg/scrollsim | Row of item icons at the top; click one and the stats appear in a side panel; "scroll log" panel. Very dark navy, thin borders. | Item picker row + stats side panel + log of attempts for Scroll Lab. |
| henesys.gg item page | Stats with ranges ("ATK +27 (24-30)"), item id, NPC price, current meso value, buttons "List this item" / "Find on market". | Item page layout: big icon, stat chips with range, price block. |
| msclassicfashion.com | Left sidebar full height; centre preview on a neutral canvas; left "Worn pieces" list with slot names; right "All pieces" grid with tabs (Equipment/Hair/Face), search and filter; bottom outfit bar. Orange primary button, very dark neutral background. | Sin Builder / Scroll Lab item picker: category tabs at the top, icon grid, search, large preview in the middle. |
| henesys.store | Three columns: slots grid (equipped), live preview, editor panel; profiles at the bottom; playful map header. | Equip layout with profiles and a live preview. |
| kerning.gg | Smega tracker: live list of listings with age ("1m ago"), price, "vs recent" (e.g. 4% over, 3% under), detail panel with a price-history chart and recent smegas; filter chips (All / Selling / Buying) and a category rail. Dark purple, one gold accent. | Show listing age and "vs usual" everywhere; use megaphone feed later to confirm listings are still live. |
| meowdb.com | Left sidebar with search at the top and grouped database sections; page "On this page" jump list; bento cards (strengths/weaknesses, tools, build at a glance); formulas as step blocks with code boxes. | "On this page" list; formula blocks; section cards. |

#### Rules for our shared shell (to implement in shared/)
1. Navigation lives in one component: full-height, flush to the window's left edge, collapsible (icons only), remembered. Top and right placement stay as options.
2. App switcher is part of the navigation (not the footer), each app with its own item icon: Sin Builder = claw, Scroll Lab = scroll, Potion Market = red potion, NX Portfolio = cash item.
3. "Created by or1n" is a button in the header.
4. Theme (light/dark), cursor size, nav position and collapsed state are universal: stored once (hub prefs plus a cookie-free localStorage key shared by every 127.0.0.1 app) and read by every app before first paint.
5. Dark theme gets its own palette (not an inverted light one): near-black blue surfaces, 3 elevation steps, one warm accent, high-contrast text, softened borders; light theme stays as is.
6. Item-centred pages: category tabs at the top, icon grid / picker, big icon, stat chips, price block, then analysis tiles.
7. Every table: sortable, sticky header, empty/loading/error states.

#### Data lessons from the sites
- Listings need an age (minutes/hours) and must be re-checked: a lowball listing that has vanished must not drive advice. Rule: ignore listings older than the chosen age, and drop any listing priced under 30% of the median of its own state (mistakes, sniped or gone).
- henesys.gg item pages carry the stat range and item id (good source for the "above/below average" call); meowdb item cards carry requirements, NPC sell-back and attack data.
- kerning.gg shows buy and sell intent with "vs recent": useful later for resale.

#### Security and protection of your code and data (best practices)
- Servers bind to 127.0.0.1 only (done). Keep it that way; never expose the hub to the network.
- Private data (personal apps, DB, captures) outside any public repo; pre-commit check for secrets and private paths.
- If a public site is ever served: rate limiting per IP with growing time-outs (429 + Retry-After), bot rules in robots.txt and meta noindex, no directory listing, CSP and security headers (already in shared/node/http.mjs), build output minified, no source maps, no secrets in the front end, authentication on any write endpoint.
- Code is still readable in the browser by design; real protection is not publishing private repos and not shipping data files.

#### How the sites are built (probed in your Chrome: scrolled, inspected styles, listed network calls)
| Site | Front end | Data/back end seen | Design tokens |
| --- | --- | --- | --- |
| henesys.gg | Next.js (Turbopack chunks, 2 stylesheets, 730 DOM nodes), font Titillium Web, Google AdSense | `/api/market/recent`, Supabase REST (`…supabase.co/rest/v1/listings`), static `/data/search-index.json` for the Ctrl+K search | Dark = GitHub-style: background #0d1117, secondary #161b22, tertiary #21262d, border #30363d, text #e6edf3 / #b1bac4 / #8b949e, accent #ffab40 (hover #ffb74d, bg #ffab4026), cards translucent (#161b22d9) with a faint top sheen, tone colours (success #7ee787, warning #e3b341, danger #ff7b72, info #79c0ff each with a 15% tinted background), rarity colours (common #7cc47f, rare #6cb4f0, very rare #f07070, extremely rare #cda0e6), type scale display 2rem / title 1.375 / heading 1.0625 / body .9375 / small .8125 / label .75 (letter-spacing .06em), page widths 720 / 960 / 1200. Theme via `[data-theme]` on html. Cursor images via CSS variables. |
| msclassicfashion.com | Server-rendered app with client islands; sidebar full height | `/api/auth/get-session`, static JSON per item `/maple/characters/items/<game id>-<hash>.json` (real Classic item ids such as 1302001) and `/maple/characters/index.json` | Neutral near-black, orange primary button. The `/maple/...` JSON is the renderer's data (sprites by game id): the best lead for icons that match Classic ids. A second fetch of index.json failed, so I stopped (not hammering). |
| kerning.gg | Next.js, font Nunito, 2,244 DOM nodes, night-city illustration | `/api/smega-history`, static `/game/item-index.json` (item index with game ids), item pages `/item/<game id>-<slug>` (e.g. 1332016-sai) | `--text:#ece9f5; --muted:#aaa4c6; --accent:#f5a524; --neon:#ff4fa3; --ask:#6fe3ef; --under:#13102a; --board:#050409`, 2px rules (#342d58). |
| henesys.store, meowdb.com, meso.watch, cozy.markets | Seen in screenshots only so far (layouts above). Deeper stack probes still to do; meowdb and meso.watch stay view-only per their robots rules. | cozy: `/api/items`, `/api/items/<id>`, `/api/icons/<id>.png` (already used). | |

Takeaways for us
- Dark palette: adopt the henesys.gg token structure (background / secondary / tertiary, border, three text levels, accent, tone pairs) with our own colours; add the translucent card + sheen.
- Item index files (kerning `/game/item-index.json`, henesys `/data/search-index.json`, fashion `/maple/characters/index.json`) are the quickest way to get Classic game ids, names and categories: ask you to open them once and let the extension capture them.
- Supabase/REST is how henesys.gg serves live listings; their data is theirs, so we only read what you browse.


## Appendix H: Hub TODO (from msclassic/apps/hub/TODO.md)

Status: [x] done and checked · [~] partly done · [ ] not started · [!] needs you

#### Done in this round
- [x] Tray: Windows dark/light detection, Theme menu (Match Windows / Dark / Light), themed menu colours.
- [x] Names: Potion Market, NX Portfolio, Sin Builder (header, title, links, tray).
- [x] Jump buttons "Top" and "Footer" (shared, every app; cash, potions, Sin Builder, workbook).
- [x] Sin Builder: dark/light toggle and cursor size (shared cursor).
- [x] Equip window: slot 4 is STARS (not SHIELD); all slots are rectangles.
- [x] Extension: names from the page title (no more "Cozy Market" or "Item 106" after adding by ID or URL).

#### Next (in order)
1. [ ] Sin Builder: header tabs move to a left vertical menu (shared `.app-shell`); header and footer stay inside the frame width.
2. [ ] Shared layout options: vertical or horizontal header, left, middle or right side menu; documented in shared/UI-DATABASE.md.
3. [ ] Sin Builder flow: stat window first (level, base stats, LUK/DEX/STR), then equip slots, then the best upgrade per price point.
4. [ ] Equip slot picker: scroll each slot's real items (name, base stats, icon). [!] Needs a source item list per slot (cozy.markets item IDs and stats).
5. [ ] Equip window visuals closer to MapleStory (sprites from maplestory.io). [!] Needs your OK to use maplestory.io sprites and icons.
6. [ ] Workbook: split into short sections per category, not one long page.
7. [ ] Extension UI: dark/light (follows the browser), size options, icons per item, visual feedback on every step.
8. [ ] Extension: type a name, search with the site's own search box (or open the search page), go to the item.
9. [ ] Extension: update check against the extension folder (shows a banner and the steps to reload; Chrome does not reload unpacked extensions by itself).
10. [ ] Header title consistency across all pages; checked in a browser at phone and desktop width.

#### Suggestions
- Keep one search per app, in the left menu, not in every section.
- Show the age of every price (days old) next to it, so you know when to rescan.
- Save a named "build" (level, base stats, equips) so you can compare builds side by side.
- For each price point (1M to 30M) show the best next upgrade and its gain in damage per meso.

#### Round 3 status
- [x] Extension auto reload: the background worker checks the hub build every minute and reloads itself when files change (needs the hub running).
- [x] Extension dark, light or browser-matched panel (Shadow DOM, text size).
- [x] Categories (guessed from the name, changeable per item), filter, sort (A–Z, oldest scan, newest scan, lowest price, category).
- [x] Last scan time per item, "Select stale (24 h)", scan shows the item name and time in every saved file.
- [x] "+ Items on this page" adds every item link on the page you are viewing.
- [x] Capture page: saves HTML, scripts, styles, network calls (paths and status only) and clicks to data/research/captures.
- [x] Header position switch (top, left, right) in shared UI; applied to the Sin Builder.
- [ ] Type a name and search the site's own search box: needs the site's search request, found with a capture first.
- [ ] Cash crates (items?cat=Cash, crate=dec2): needs the same capture.
- [ ] Item icons in the extension and in the Sin Builder: needs the icon URL from the site, or maplestory.io sprites (you approved; IDs must be matched first).
- [ ] Sin Builder: stat window first, per-slot item lists with base stats, workbook split into short sections.
- [ ] Tray menu: check contrast in both themes in a screenshot.
- [!] Chrome: the extension's permissions changed, so click Reload once on chrome://extensions. After that it reloads by itself.

#### Round 4 status (database, hub API, tray)
- [x] SQLite database (data/msclassic.db): items, scans, listings, cards, rules, sources, captures. Migrated from the JSON archive.
- [x] Hub read API for every app: /api/items, /api/items/<id>, /api/prices, /api/categories, /api/sources, /api/version, graceful /api/shutdown.
- [x] Shared client web-apps/shared/js/hub.mjs (cached, offline errors).
- [x] Sin Builder equip slots show real item lists from the hub (by category) with usual price.
- [x] Extension pulls the hub catalogue and shows "hub on/off".
- [x] Tray: all servers start hidden; adopts leftover servers by pid; port conflicts show when the menu opens; auto restart on code change (verified: hub restarted by itself after a file change); theme follows Windows.
- [ ] Potion Market and NX Portfolio read usual prices from the hub (client is ready; app changes pending).
- [ ] Icons per item (meowdb cards give icon URLs once cards are read).
- [ ] Equip picker: base stats from meowdb cards; stat ranges.
- [ ] Knowledge base tables (formulas, scrolls, classes) with citations.
- [ ] Captures table filled by the hub's capture route.

#### Security, data and quality work
Moved to [web-apps/docs/ROADMAP.md](../../../docs/ROADMAP.md): phases A (quick wins), B (medium) and C (big projects), each with why, importance, subtasks and a "done when" check. The old Round 5 items are all in there. This list keeps product features only.


## Appendix I: Extension audit (2026-12-17) (from msclassic/docs/EXTENSION-AUDIT.md)

Scope: `apps/chrome-extensions/msclassic-market` (MV3, 9 host sites, ~235 KB of content scripts).

#### What it is for
A reader for the sites that show MapleStory Classic market data (cozy.markets, meso.watch, meowdb, kerning.gg, msclassicfashion, g2g, classicrank). It reads what the user opens, sends it to the local hub (127.0.0.1:8770) and offers two tools on cozy.markets: Lists/Items (scan prices of chosen items) and Hunt (find listings by stat). Everything else is reading in the background.

#### Done in this change
| Area | Before | Now |
|---|---|---|
| Height of the panel | Items and Hunt were two tall tabs | Five tabs on cozy.markets: Lists, Items, Hunt (which items), Stats, Scan (scan + results); the tab bar scrolls sideways if narrow |
| Status line | Under the tools at the bottom | Strip under the header, hidden while empty |
| Console close | Close button in the console and a second control on the panel | One control (the rail button on the panel); the console bar has placement buttons instead |
| Console place | Beside the panel only | Beside, above or below (remembered; falls back to the side when there is no room) |
| Console text | Fixed 11.5 px | Slider and number box, 9 to 24 px, mouse wheel works on both, remembered |
| Dragging | Panel and console moved apart (console followed on a 250 ms timer; every pointer event measured the layout) | One write per animation frame from a size measured at the start; the console moves in the same frame |
| Minimised | Round "M" that could not be moved | Square, same colours and font, drag it anywhere (a click without moving opens it) |
| Size change | Several layout reads per step, a 2 s clamp loop, save on every change | Applied on the next frame, saved after 400 ms, clamp writes only when a value changed |
| Scrollbars | Browser default (light on dark) | Thin, theme colours, `color-scheme` follows the theme |

#### Findings still open (ordered by value)
1. **All scripts load on every matched page at `document_start`.** `panel.js` (85 KB), `jobs.js`, `fetch.js`, `passive.js` run on kerning, g2g and cdn pages that need only the readers. Split by site and load the panel after `document_idle`; expected cut: parse time on those pages roughly in half.
2. **Polling instead of events.** About 13 `setInterval` timers across the scripts (rail state 500 ms, request view 500 ms, drawer 1 s, clamp 4 s per surface, hub notice 10 min). Replace the 500 ms ones with an event from `ctl` and the log; pause all timers while `document.hidden`.
3. **Two shadow hosts for one UI** (panel and console). Moving the console inside the panel's shadow root removes the cross-root placement code and the frame lag at the source.
4. **`zoom` for the size setting** forces a full relayout on each change. A `rem`-based scale (one `font-size` on the root) is cheaper and scales scrollbars and borders cleanly.
5. **The hub-down path.** `getHub` is tried for 20 000 items at start. Page the list (`limit=500`, then on demand) and keep only the fields shown.
6. **Per-site feedback.** The log lines carry host and step, but the console shows one mixed list. Add a site filter and a level filter (info, warn, error) to the console bar; show the active site's name in the title.
7. **Permissions.** `storage` and `alarms` only, hosts limited to the nine sites and the hub: good. `kerning.gg` is listed as host permission and as content script; check whether the host permission is still needed once reads go through the content script.
8. **Tests.** The UI has no automated test. A Playwright check that loads the extension in a persistent context, opens cozy.markets (recorded page) and asserts tabs, drag, minimise and console placement would have caught the earlier flicker and loose-card bugs.

#### Not changed on purpose
Permissions, hub origin, and what is captured: owner approval needed (see `msclassic/AGENTS.md`).
