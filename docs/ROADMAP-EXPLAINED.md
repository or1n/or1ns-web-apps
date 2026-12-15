# Roadmap explained in plain words (2026-12-15)

Each open item has two sentences: what it is, and what you get. Tell me the ID to start it (for example "do B7"). Size: S = small, M = medium, L = large.
"You" means a step only you can do.

## Words used
- **Type checking**: a tool (`tsc`) reads the code before it runs and flags mistakes such as using a number as text, a missing field or a value that may be empty. It finds a whole class of bugs without running the app. The repo counts errors and the count may only go down.
- **Migration** (G10): the SQL steps that change the database layout (add a table, add a column) in a fixed order, numbered in `PRAGMA user_version`. They make a new database and an old one end up with the same layout.
- **Kubernetes**: software that runs containers (small sealed packages with an app and its parts) on one or many machines, restarts them if they fail and routes web traffic to them. The work platform uses it; here it will run in a small local copy (k3d) for practice.
- **Container**: an app packaged with exactly what it needs, started the same way anywhere. **GitOps (Argo CD)**: the cluster applies whatever is in a Git folder, so a change or a rollback is a Git commit.

## Decision: databases
SQLite stays the database for all your own apps, on purpose (one writer, one file, proven backups, no server to run). The PBA at work will use PostgreSQL because the platform provides it and many people write at once. H5 is closed for home apps.

## Phase G (from the audit)
- **G12 Route table (L, under way)**: one list of routes (method, path, size limit, allowed input) that checks requests and writes the API docs automatically. The shared routes and five hub routes are on it; about 100 older routes still need moving, which you can ask me to do in batches.
- **G13 Browser tests (done)**: `node scripts/e2e.mjs` opens six pages in a real browser on an empty copy of the hub and checks they draw, raise no console errors and pass basic accessibility rules. It already found three real bugs (a crash on a fresh install, an unchecked fetch, a 500 without game data); a full axe audit is a possible follow-up.
- **G14 File cache (done)**: shared scripts and styles are read, hashed and compressed once per file change instead of on every request. Pages load with less work for the hub.
- **Wider type check (M, ongoing)**: `jsconfig.wide.json` checks personal, monoframe and every MSClassic app and tool, with 708 errors counted today (about 50 in server and tool files, the rest in page code). Each batch I fix lowers the count, and a folder moves into the strict check when it reaches 0.

## Phase H (work-platform practice at home)
- **H1 Container (needs you)**: build and run the hub image from `Containerfile`. Blocked until virtualization (SVM Mode) is on in your PC's UEFI, then I finish and test it.
- **H2 Local Kubernetes (M)**: create a small k3d cluster and apply `deploy/k8s`. You learn how the work platform runs apps, on your own PC.
- **H3 Argo CD (M)**: install Argo CD in that cluster so a Git change deploys itself. Rollback becomes a Git revert.
- **H4 Keycloak login (M)**: run Keycloak locally and switch on the login core (C1) with it. You get real sign-in with your own test account, the same method as at work.
- **H5 PostgreSQL**: closed for home apps (see Decision above). It is a work-only technology for the PBA.
- **H6 Secrets (S)**: apply the External Secrets file so passwords come from a store, not from files. Mostly practice for the platform's Conjur setup.
- **H7 Metrics dashboards (M)**: install Prometheus and Grafana to read the `/metrics` endpoint already built. You see request counts and slow spots as graphs.
- **H8 Supply chain (M)**: run Trivy (vulnerability scan), Syft (parts list) and Cosign (signing) on the image in the pipeline. Same checks the platform's generic pipeline does.

## Phase B (medium work)
- **B2 Extension boundary (S)**: limit the Chrome extension to the hub paths it truly needs and each script to its own site. Partly done (extension id is pinned); the rest narrows what a hijacked extension could do.
- **B3 Paging and field limits (M)**: every list route returns only declared fields, in small pages, within a byte budget. It keeps answers small and stops accidental data leaks.
- **B4 Logs and doctor (S)**: every error carries one request id from the page to the server log, and a "doctor" report checks the setup. You find the cause of a problem in one search.
- **B5 Proven backups (S)**: show by an automatic restore test that a backup can really be restored every week. One step is blocked on a restore run on a copy you make.
- **B6 Safe captures (M)**: saved web page captures are stripped so they can never run code or hold secrets. It protects the repo and your machine from hostile pages.
- **B7 Stricter CSP (L)**: remove `style="..."` attributes from pages so the browser can forbid inline styles entirely. It needs before/after screenshots of every page so the look stays the same, which is why it is large.
- **B8 Shared loading/empty/error states (M)**: one component for "loading", "nothing here" and "error" used by every app. Pages behave the same and look consistent.
- **B9 Maths on the server (L)**: the browser no longer imports price and damage formulas; the server returns finished numbers. It keeps your logic private and the pages light, but touches many pages.
- **B10 Safe writes and speed measuring (M)**: every multi-step database write is a single all-or-nothing step, and slow spots are timed. You avoid half-saved data and learn what is actually slow.

## Phase C (big projects)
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

## Phase D (MSClassic features)
- **D1 Scan to filter**: scans store every notable stat and one shared filter builder works in the extension and Sin Builder. You can filter market items by stat from either place.
- **D2 Gear Scanner**: scan a whole category once, then filter offline by level, price, job and age. Cheap-item alerts follow.
- **D3 Sin Workbench**: pick a build and the app fetches prices for exactly those items, then compares two saved builds. Replaces manual price lookups.
- **D4 NX Ledger**: store one price per cash item per day and chart your portfolio value over time. Needs backfill from cozy.markets.
- **D5 Scroll Lab maths**: finish the scroll and success-rate calculations. Better buy and resell decisions.
- **D6 Wiki and knowledge base**: turn captured pages into a readable wiki inside the hub. Your own offline reference.
- **D7 Site captures**: capture more reference pages through the extension (each needs you in Chrome, and respects each site's terms). Feeds the other items.
- **D8 Extension jobs**: more scheduled jobs the extension can run (scans, backfills). Less manual clicking.
- **D9 Shared UI parts**: move repeated screen parts into `shared/` with options. Fewer copies to maintain.

## Phase E (game overlays and Maple look)
- **E1 HUD templates**: build reference images of the game's HUD from the extracted sprites. The readers need these to match.
- **E2 HUD reader**: read level, job, name, HP/MP/EXP, mesos and quick slots from a screenshot. Partly done (HP, MP, EXP).
- **E3 Inventory reader**: read inventory tabs, icons, counts and tradeable marks. Feeds portfolio and potion tracking.
- **E4 Trackers**: EXP per hour, HP/MP alerts, mesos, potions, cooldowns, buffs and NX. Turns the readers into useful overlays.
- **E5 Maple UI kit**: frames, buttons, gauges and digits from real sprites for web, C# and overlays. One look everywhere (this is the overlay kit you asked to hold).
- **E6 Game icons everywhere**: use real icons and sprites in every app with credit to Nexon. Consistent and recognisable.
- **E7 Housekeeping**: real screenshots and short GIFs in each app's README. Useful for sharing and for your own memory.

## Phase F (showcase screenshots, F1 to F9)
- **F1 to F9**: take real screenshots and short GIFs of each app's main screens (hub, Market, NX, Potion Market, Scroll Lab, Sin Builder, extension, desktop tools, Personal and Monoframe) and put them in each README. They show what each app does and give a visual regression baseline for B7.
