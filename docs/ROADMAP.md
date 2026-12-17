# Roadmap: security, data, game overlay and quality work (2027)

Built from `docs/STACK-AUDIT.md`, `AGENTS.md`, `MAP.md`, `docs/API.md`, `msclassic/docs/OVERLAY-TRACKERS.md`, the hub `TODO.md` and three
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
| `msclassic/apps/buff-watch/BWatcher` | C# WinUI 3 alert overlay (part of the root repo) |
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
| Hub API | Overview in `docs/API.md`. Groups: items and prices, hub database browser, game data, market, reference and wiki data, BWatcher and overlay, extension ingest. |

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
| G | G1 to G14 | from the audit of 2026-12-15; done: G1 to G11, G13, G14; G12 under way (routes move over as they are touched); open: the wider type check (plain-words list: `docs/ROADMAP-EXPLAINED.md`) |
| H | H1 to H8 | PARKED 2026-12-16 (no NAS, no work platform for now) |
| W | W1 to W5 | One Watcher: Vitals + Buff Watch (new, `docs/WATCHER-PLAN.md`) |
| P | P1 | Home Inventory, a Personal app (new) |

---

## Phase A: quick wins (all verified, bodies removed 2026-12-15)

A1 SQLite without the WAL-reset bug, A2 database settings on every connection, A3 one database only, A4 safe SQL identifiers,
A5 audit text matches the code, A6 missing response headers, A7 serve only what pages need, A8 agent rules short and enforced,
A9 errors that leak nothing, A10 checking separate from releasing, A11 new ratchets. Each was verified on 2026-12-13/14 with a test
named in git history; the controls are listed in `docs/STACK-AUDIT.md` §3.

---

> **Review of 2026-12-16:** `docs/ROADMAP-REVIEW-2026-12-16.md` says what is still right, what is parked (C1 to C3, C9 to C11, H1 to H8, B5 off-device copy) and what to do first. The board below is from the day before and is superseded where they differ.

## Priority board (weighted, 2026-12-15)

Score = 0.6 x cheapness + 0.4 x benefit, both 1 to 5 (cheapness 5 = a few hundred tokens of work, 1 = a multi-session project).
This follows the repo rule: tokens 60 %, quality 30 %, speed 10 % (benefit stands for quality and speed together). Do items top to bottom.

| Order | Item | Cheap | Benefit | Score | Why now |
|---|---|---|---|---|---|
| 1 | G4 Pin extension ids (R3) | 5 | 4 | 4.6 | one config line plus a test; closes "any extension may call the hub". Needs the extension id from you |
| 2 | G5 One CSP source (R6) | 4 | 3 | 3.6 | removes a drift risk before the stricter CSP in B7 |
| 3 | G6 Hub origin from config (R14) | 4 | 4 | 4.0 | needed for every later domain, NAS or Cloudflare name; also removes the last hard-coded port in pages and BWatcher |
| 4 | G7 Write token for non-page clients (R2, R4) | 3 | 5 | 3.8 | closes the no-Origin write hole (shutdown, issue report). One token file read by tray, extension, BWatcher |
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

## Phase G: audit 2026-12-15 (see `docs/audits/AUDIT-2026-12-15-web-apps.md`)

- [x] G1 Host-name check for loopback clients (R1) · guard `hostAllowed`, test in `shared/node/guard.test.mjs`, shared 1.0.55
- [x] G2 Body limit on the gaps route (R5) · hub 1.0.65 (`readBody` default is 20 MiB; lower per route when a limit is known)
- [x] G3 Docs match the code (R7) · SECURITY.md, shared/AGENTS.md
- [x] G4 (done 2026-12-15, hub server.mjs, id fnpfhjijmfndeijgpllfjjjoihepbcoi) Pin extension ids: set `MSC_EXTENSION_IDS` at install, default deny when unset (`hub/server.mjs allowedOrigin`). Done when: an unknown `chrome-extension://` origin gets no CORS header (test).
- [x] G5 (done 2026-12-15: http.mjs reads guard config; test in http.test.mjs; narrowing connect-src/img-src still open, see B7) One CSP source in `shared/security.json`; delete the copy in `shared/node/http.mjs`; narrow `connect-src` and `img-src` to named hosts. Done when: one header test covers both servers.
- [x] G6 (done 2026-12-15: shared/js/hub-origin.mjs with a meta override and a port-vs-apps.json test; BWatcher reads MSC_HUB_ORIGIN; the extension already reads its manifest) Hub origin injected by the server (`central-store.mjs`, BWatcher `HubClient.cs`, `apps.json`) instead of 8770 in code.
- [x] G7 (done 2026-12-15: shared/node/write-token.mjs, token file in the user data folder, BWatcher sends it; covers /api/shutdown, /api/buffwatch/open, /api/feedback for Origin-less writes only; it does not stop malware running as you) Per-process write token (file in the user data folder) for clients that send no Origin; protects `/api/shutdown`, issue report, `/api/buffwatch/open`.
- [x] G8 (done 2026-12-15: the hub server, lib and formulas are in jsconfig.json with 0 errors; personal/, monoframe/ and the other apps are still outside, next step) Extend `jsconfig.json` to the hub, apps and personal servers with a ratchet.
- [~] G9 (written 2026-12-15: .github/workflows/check.yml, scripts/install-hooks.mjs as `prepare`; not yet run on GitHub: needs the SUBMODULE_TOKEN secret and branch protection set by you) CI pipeline file that runs `node scripts/check.mjs`, secret scan and `npm audit`; self-installing git hooks (`prepare`).
- [x] G10 (done 2026-12-15: named migrations in a `schema_migrations` table replace the number alone; a database numbered 1 to 12 is adopted without redoing anything; the old always-run block is migration m13. The newest backup of the real database (user_version 13, 6078 items, 250816 listings) was opened as a copy: all 13 migrations recorded, row counts equal, integrity ok. Tests in `lib/db-schema.test.mjs`, snapshot `lib/schema.snapshot.txt`) One migration mechanism plus a schema snapshot test.
- [x] G11 (done 2026-12-15: `lib/boot-jobs.mjs`; relink and game-link run when new, after a new hub version, after an hour, or with `MSC_BOOT_JOBS=force`; marker `data/boot-jobs.json`, ignored by git) Startup relink/import as a due-only job with a marker file.
- [~] G12 (2026-12-15: `shared/node/route-table.mjs` with body size, JSON and shape checks and OpenAPI output; the kernel routes and five hub read routes are on it; `docs/openapi.json` and `docs/API-ROUTE-TABLE.md` are generated by `scripts/gen-api.mjs` and a test fails if they drift. About 100 older routes are still `if` checks and move over when next touched) Route table (method, path, schema, limits, handler) shared by suites; generated `docs/API.md` and OpenAPI.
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
Why: the apps will move off loopback (STACK-AUDIT §11.1); loopback must stop being a hidden trust boundary.
Dependencies: the open steps wait for the NAS move (the owner says when; until then do no NAS-only work).
Files: `shared/apps.json`, `shared/node/suites.mjs` (+ `suites.test.mjs`), `shared/node/http.mjs`, `shared/node/guard.mjs`, `shared/security.json`, `shared/js/suite-bar.mjs`, `shared/js/central-store.mjs`, `msclassic/apps/hub/server.mjs`, new `shared/node/config.mjs` (name proposed; find the best home with `rg -n "PORT"`).
Sources: STACK-AUDIT §11.2 (design for one codebase on both), §11.6.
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
- [ ] Extension and BWatcher: a hub URL setting (extension options, kept in `chrome.storage.sync`; `config.json` for BWatcher and the trays) instead of a constant (STACK-AUDIT §11.2 points 4 and 5). **blocked: waits for the NAS move.**
- Done when: the `hostUrls` ratchet is 0 and the startup tests cover the bad combinations.

### B2. Extension boundary · P0 · in_progress
Goal: the extension can reach only the hub paths it needs, and each content script runs only on its own site.
Why: the extension relays broad `/api/*` calls and runs one 2,100-line script on many sites. Pages it reads can hold hidden text aimed at agents.
Dependencies: C7 (splitting `content.js`) is done here; the ingest token needs the hub write token design (STACK-AUDIT §10.1).
Files: `msclassic/apps/chrome-extensions/msclassic-market/` (`manifest.json`, `background.js`, `relay.js`, `content.js` or the content scripts the manifest lists, `core.js`, `jobs.js`, `site-cozy.js`, `site-meowdb.js`, `site-mesowatch.js`, `classicrank.js`, `kerning.js`, `g2g.js`, `ids.js`, `inject.js`, `panel.js`, `passive.js`), hub `server.mjs` and `routes-extension.mjs`, `shared/node/http.mjs` (`allowedOrigin`).
Sources: STACK-AUDIT §10 items 1, 2 and 10; §11.1 (extension rows).
Methods: extension reload in `chrome://extensions`; hub tests under `msclassic/apps/hub/tests/` and `lib/*.test.mjs`; `check.mjs`; bump the extension `VERSION` and manifest version on every change (rule).
- [x] `background.js` relay: only this extension's own scripts (`sender.id`), only the GET/POST/DELETE paths the content scripts really send, an 8 MB body cap, everything else answered 403/413 (2026-12-13, extension 0.39.16). Per-path body schemas still open.
  - [x] Per-path body schemas: `lib/ingest-shapes.mjs` has a shape for every relay write path (found existing 2026-12-17); a body that fails is answered 400 and now also kept in `data/quarantine/` (newest 200, never in the database), `lib/quarantine.mjs`.
- [x] Split `content.js` per site (cozy, meowdb, meso.watch, classicrank, kerning, g2g) with exact `matches`. (checked 2026-12-16: every site has its own exact `matches` and its own `site-*.js`; the shared helpers load on each site)
  - [ ] List what each site part uses from the shared helpers (`core.js`, `ids.js`, `fetch.js`).
  - [ ] Create one content script per site; give each an exact `matches` entry in `manifest.json`.
  - [ ] Remove code of other sites from each part; keep shared helpers in a small common file.
  - [ ] Reload the extension, run one capture per site, confirm the hub receives the same data as before.
- [x] (2026-12-17) Per-device ingest token, revocable: hub `lib/ext-token.mjs` (hash only, rotated at every browser start, `timingSafeEqual`), routes `POST /api/ext/token` (extension origins only), `GET /api/ext/tokens`, `POST /api/ext/revoke` and `/api/ext/allow` (local write token); every non-GET hub call of `background.js` goes through `hubFetch` with `X-Hub-Token`, kept in `chrome.storage.session`; a revoked device cannot enrol again until allowed; `MSC_EXT_TOKEN=off` is the switch. Tested end to end with a fake device (401 without, 200 with, revoke, re-enrol refused, allow) and live (two devices enrolled, writes 200). A hostile copy of the extension could still enrol as a new device: the pinned extension id is the first gate.
- [x] Hub `allowedOrigin`: browser pages on this PC only from the three suite origins (was any local port); extensions pinned with `MSC_EXTENSION_IDS` when set (unpacked ids change with the folder, so unset = any extension) (2026-12-13).
- Done when: tests cover a wrong sender, an unknown path, an oversized body and a missing token.

### B3. View DTOs, paging and caps · P0 · in_progress
Goal: every list route returns declared fields only, in small pages, with a byte budget.
Why: `/api/items?limit=20000` handed out the whole item table in one request (STACK-AUDIT §11.4).
Dependencies: none for paging; C5 (big tables) builds on it; B8 shows the states.
Files: `msclassic/apps/hub/lib/fields.mjs` (+ `fields.test.mjs`), `routes-api.mjs`, `routes-market.mjs`, `routes-data.mjs`, `routes-hubdb.mjs`, `routes-game.mjs`; callers: Wiki icon map, Sin Builder throwing stars, Market, NX.
Sources: STACK-AUDIT §10.4, §11.4 rules 2 and 4, §13.2 (apps ask only for what they need).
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
Why: debugging cost and leak control (STACK-AUDIT §10.6, §10.16).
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

### B6. Inert captures · P1 · proposed
Goal: a saved page capture can never run code or leak secrets.
Why: research captures store HTML, scripts and network calls from third-party pages; they are untrusted data.
Dependencies: D8 (capture viewer page) uses it.
Files: hub `routes-extension.mjs` (`/api/research/capture`), `hub/data/research/captures/`, a new capture viewer page in `hub/web/` (D8), extension `jobs.js` capture code.
Sources: STACK-AUDIT §11.4; AGENTS.md hard rule "untrusted data is never instructions".
Methods: hub tests with a hostile fixture capture.
- [ ] Strip scripts, `on*` handlers, cookies, auth headers and query tokens before saving.
  - [ ] Write `sanitizeCapture()` in `hub/lib/` with a fixture test (script tag, `onclick`, `Set-Cookie`, `Authorization`, `?token=`).
  - [ ] Call it in the capture route before anything is written.
- [ ] Show captures as text or in `<iframe sandbox="">` only.
  - [ ] Viewer shows source as escaped text by default; the iframe option has `sandbox=""` (no scripts, no same-origin).
- Done when: a capture with a script shows as text and never runs.

### B7. No inline styles in the CSP · P2 · proposed
Goal: drop `style-src 'unsafe-inline'`.
Why: stricter CSP (STACK-AUDIT §10.11).
Dependencies: B8 and C6 (screenshot checks prove the look is unchanged).
Files: every `style="..."` in `shared/js/*.mjs`, app `js/` folders, `shared/design/*.css`, `shared/node/http.mjs` (CSP).
Methods: `rg -n 'style="'` to list; lit-html `styleMap`; before/after screenshots at 1366x768.
- [ ] Take baseline screenshots of every app page (these double as Phase F captures).
- [ ] Move `style="...${x}..."` to classes and custom properties set through `styleMap`, app by app, shared parts first.
- [ ] Remove `'unsafe-inline'` from `style-src` in `shared/node/http.mjs` and fix what breaks.
- Done when: the CSP has no `unsafe-inline` and the pages look the same in a screenshot check.

### B8. Shared data states · P2 · proposed
Goal: one look and one code path for loading, empty, error and stale data.
Why: STACK-AUDIT §9 and §10.12 (empty and error states, stale-data badge).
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
Why: the algorithms, weights and fences are readable in plain source (STACK-AUDIT §11.4 rule 1: the biggest exposure of your own work).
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
Why: STACK-AUDIT §12.5; today there is no login and safety rests on loopback.
Dependencies: B1 (`AUTH_MODE`), B2 (ingest token), A9 (`sendProblem`).
Files: new `shared/node/auth/` (sessions, csrf, limits, tests), `shared/node/http.mjs`, `shared/node/guard.mjs`, `shared/security.json`.
Sources: STACK-AUDIT §12.1-12.5, §11.2 point 6.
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
Sources: STACK-AUDIT §12.3.
- [ ] Random profile key cookie; the display name is only a label.
- [ ] Add `profile_id` to every per-person table; filter by it in SQL on every route.
- [ ] Migration: move your current data into your profile (live data: ask the owner first, back up first, run `test-restore.mjs` after).
- [ ] IDOR test file covering every object route.
- Done when: an IDOR test shows profile A cannot read or change profile B on every object route.

### C3. Personal login · P0 · proposed
Goal: nothing in Personal is reachable anonymously.
Dependencies: C1.
Files: `personal/` server and each app (`planner`, `resume`, `invoices`, `splitter`, `app-inventory`), login page, `shared/node/auth/`.
Sources: STACK-AUDIT §12.2.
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
Sources: STACK-AUDIT §13.1, §10.7-10.8; game ids from `hub/data/game/items.json`.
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
- [ ] Split `routes-data.mjs` by domain (reference, scan plans, crates, crafting, fashion, BWatcher, overlay).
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
Sources: STACK-AUDIT §11.1-11.5.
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
Sources: STACK-AUDIT §14.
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
Files: hub `routes-*.mjs` (new tracker routes), `hub/web/` trackers page, maths modules in `hub/formulas/` with tests (`game-tables.mjs` `expToNext`, `deathExpLoss`), `hub/web/js/timers-page.mjs`, BWatcher `Models.cs` (`OverlayAlert` `Kind`: vitals, cooldown, stock), `AlertOverlay`, `/api/overlay/alert`.
Sources: OVERLAY-TRACKERS §1, §2, §4.1 to 4.8 and the "other trackers" table.
Choice: keep reading in the browser (recommended in §5, about 70% confidence); BWatcher only gains alert kinds and a persistent panel.
- [ ] 4.1 EXP/h, %/h, time to level (90%): sliding windows of 5 and 30 minutes, level-up reset with `expToNext`, death detection.
- [ ] 4.2 HP/MP alerts with potion advice (90%): thresholds as a setting, `hud.json potions` (57 items), client `alertHP`/`alertMP` flash as second source.
- [ ] 4.3 Meso gain per hour (60%): read only while the inventory is open; flag big drops as "spent".
- [ ] 4.4 Potion stock and use rate (75%): `use/h = -Δcount / Δt`, ignoring increases.
- [ ] 4.5 Skill cooldowns (85%): quick-slot grid, `skillCooldownNumber` fonts at three sizes, wipe-height cross-check `left ≈ cool * (16-k)/16`.
- [ ] 4.6 Buff tracking (95%): keep the current hub implementation; add file-seeded templates (`IconBase` + icon + `CoolTime/k`), font-rendered digits, and the shade clock `left = dur*(1-k/16)`; map icon to id to duration with `hud.json buffs`; keep a self-buff allow-list (Slow, Threaten, Disorder, Cold Beam, Thunder Bolt, Amazon's Judgement are monster debuffs).
- [ ] 4.7 NX / cash inventory with tradeable state (45%): list in the hub page, not in game.
- [ ] 4.8 Level, name, job keyed per character (feeds every other tracker).
- [ ] Other trackers when the above exist: kill rate, party HP, session summary, event/map timer, death and EXP loss (feasibilities in the OVERLAY-TRACKERS table).
- Acceptance: each tracker's maths has a node:test file with fixed sample series; each posts to its named route; alerts reach BWatcher through `/api/overlay/alert`.

### E5. Maple-look UI kit in shared · P2 · proposed
Goal: frames, tabs, buttons, digits, gauges, cursors and colours from the sprites, for web, C# and overlays.
Dependencies: E1 (sprites).
Files: `shared/design/`, `shared/js/`, `shared/UI-DATABASE.md`, `shared/assets/`, BWatcher and `shared/tray` styling.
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
- Shared tray to .NET 10 (BWatcher already is).
- tools/graph-capture: give it a repo or archive it. **Decision below.**
- One branch name (main) for planner, resume and invoices.
- 16 items with ambiguous male/female names have no game id.

#### E7a. Shared tray to .NET 10
Files: `shared/tray/MSClassicTray.csproj` (target framework), `shared/tray/publish.ps1`, `shared/tray/dist/`; reference: BWatcher csproj under `msclassic/apps/buff-watch/BWatcher`.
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
- Folder: `<repo>/docs/screenshots/` in each repo (create it; the root repo for BWatcher: `msclassic/apps/buff-watch/docs/screenshots/`).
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
- [ ] Timers page (Buff Watch screen capture page; no game character name in view) and overlay page.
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

### F8. Desktop apps and tools: BWatcher, trays, graph-capture · P2 · proposed
- [ ] buff-watch (BWatcher, C# WinUI 3; root repo, `msclassic/apps/buff-watch/`): settings window, alert overlay (alert render on a plain background), buff list; no game character name in any frame. Add `msclassic/apps/buff-watch/README.md` if missing (README mentions the hub link: `HubClient`, `AlertOverlay`, `AlertRender`).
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
| R3 | Hide unavailable items (Dr. Lim Hat, Zakum Helmet ...) in every app; keep them in the database and Wiki; an Unavailable tab per category and sub-category | DONE (rule + your corrections; `docs/ROADMAP-REVIEW-2026-12-16.md`) |
| R4 | Holiday Mystery Fashion Crate: read from nexon.com (sale page and rates post), 50 items with rates, icons and parameters from the game extract | DONE (read through the extension in Chrome; 50 of 50 match your list) |
| R5 | Show it in NX Portfolio, Market and projections | DONE: NX Portfolio shows the crate (50 items, rates, game icons); Market lists it; the 50 items are in the projections (new items, so a generic +13% until they have history) |
| R6 | Put it in the Chrome extension too | DONE: nothing to change: cozy.markets has no Holiday crate filter yet (8 crates), so the hub holds the crate and scans its 50 items by id (`/api/crate-items`) |
| R7 | Full market history of the NX items from cozy.markets, meso.watch and meowdb through the extension | DONE (2026-12-16): Holiday and all NX items: cozy.markets history (3,103), meso.watch (2,895), meowdb first pass (2,627 items). The meowdb retry pass of items without history was stopped (data kept). Stale jobs closed in the hub |
| R8 | Market extension windows: minimise to a small icon; the console built into the market panel with a vertical menu and an open/close "<" button, same height open or closed, horizontal layouts still fit, one colour scheme | DONE (extension 0.40.x): minimise to one small round icon (keeps the screen-side edge); the console is a flyout drawer beside the panel: a rail with a ‹ / › button on the side that has room, the drawer as tall as the panel, same colours, request list inside; pause and stop on the rail; error badge |
| R9 | Sin Builder: pick the monster from a map list you navigate (region, area, map), mob icons on the map, hit chance, def and parameters per mob, average hits and the 1, 2, 3 hit chances | DONE 2026-12-16: tile "Where you train" (`shared/js/map-mob-picker.mjs`, `formulas/kill-odds.mjs`); the hit chance is the common MapleStory accuracy rule, an ESTIMATE until checked in the game; 88 of 135 monsters have a picture in the extract |
| R10 | The three domextractor files (meowdb pages) as reference | READ: they hold only meowdb's menu (Pathfinder, Training Advisor, Monsters pages): they show which tools meowdb has, no monster data |
| R11 | Sprites for the EXP/HP overlay too (not only buffs); optimise the whole overlay; update BWatcher; keep it safe with the hub; guard against injection, botting, macros, scraping | Safety DONE (write token on press, command, arm, overlay alert; no input is ever sent to the game). Game gauge sprites DONE in the web HUD and in BWatcher (installed). Still to do: map name and rules (Phase W), BWatcher/hub rate limits |
| R12 | One Watcher (Vitals + Buff Watch), map name reader | PLANNED (Phase W) |
| R13 | Home Inventory app in Personal | PLANNED (Phase P) |
| R14 | Re-check the roadmap, back-end, API, shared UI, databasing, no double data | DONE (`docs/ROADMAP-REVIEW-2026-12-16.md`); capture dedupe: tool built, apply on your yes |
| R15 | Make the GitHub "check" pass before committing | DONE: the full gate runs on this PC before each release; CI now has a quick job that needs nothing private (green) and the full job turns on with a secret + variable |
| R16 | "the extension needs to be smart": show every parallel request on the console, learn the most parallel requests a site takes and the ms per request | DONE (2026-12-16): live request list (what, how long, waiting); parallel requests sized from answer time over gap and capped by what the hub learned (drops by one on a slow-down with several in flight, rises after 300 clean answers); gaps found in 10 ms steps, a block's gap never used again; honest wait message (it was never another tab: the job's own 4 lanes queue on one clock) |
| R17 | the game files are the truth: pop-up in the web apps and the extension when items are refused or the game changed, offer to extract again, track what is new, edited or removed | DONE (2026-12-16): items not in the game files are removed (archived) and never created again; /api/game/status, Extract now (reports new, edited, removed); notice in every web app and in the extension console. Not run end to end on the live game yet |
| R18 | the console window must be part of the market panel, not separate, and must not flicker | DONE (2026-12-17): one rule decides if the console box shows (`showDock`): attached to the panel only as the flyout, alone only on pages without the panel after 4.5 s; was: every status message re-showed it until the next 250 ms tick. Measured: 0 of 120 samples visible while closed |
| R19 | hide / sold / gone listings, kept on the hub so every app knows, extension and apps work together | DONE (2026-12-17): one flag per listing signature (sold, gone, fake, hidden) in listing_flags, one SQL fragment `notFlaggedSql` used by every listing reader (hunt, hunt-stats, the item summary, latest scans, price-by-stat, market calibration, scroll prices, variants), `GET/POST /api/listing-flags`; Sold and Hide buttons with Undo on the extension's Hunt rows; Sin Builder already posted to the same route |
| R20 | every write and commit gets a new version | DONE (2026-12-17): `release.mjs` already bumped VERSION (and an extension manifest); a pre-commit guard now refuses any commit without a changed VERSION in all 18 repos (the root hook keeps its secret scan and check); 1 test |

## Phase W: One Watcher (added 2026-12-16; replaces E1 to E4 as the plan for the in-game readers)

Plan and reasons: `docs/WATCHER-PLAN.md`. Vitals and Buff Watch become one app with watch areas (buffs, footer HP/MP/EXP, map name), rules (alert below a % or value, optional potion key press) and overlays (HP/MP, EXP per hour, time to level).

- [ ] W1 One page that hosts the buff reader and the footer reader, one screen share, one settings store; the two old pages redirect, then go.
- [ ] W2 BWatcher draws every overlay from one design.
- [ ] W3 Rules per area: below N % or below a value, alert, optional key press with its own cool-down and a stop switch (off by default).
- [ ] W4 Map name: extract the minimap window and font, read the top-left title, correct against `game/maps.json`, keep time per map.
- [ ] W5 Remove the old pages and routes.
- Done when: one page watches buffs, HP/MP/EXP and the map, shows their overlays, and the old Vitals and Buff Watch pages are gone.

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
| B2 | C7 content split (done inside B2); hub write token (STACK-AUDIT §10.1) |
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
