# or1n's web apps

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

One shared design and code base (`shared/`) and three suites of local web apps. Each suite is one server on one port with its apps mounted by path; each app keeps its own data. Nothing needs a build step or installed packages to run (dev tools for tests, types and lint are in the root `package.json` only).

Repos hold the methods (code, algorithms, parsers, tests). Game data and formulas live in the Wiki repo (`msclassic/apps/hub`). Personal data (profiles, holdings, databases, raw captures of other sites) stays on the PC and is never committed. `MAP.md` says where to change what; `docs/` holds the roadmap and API overview.

## What it looks like

Local web apps on one shared design system. Screenshots use public data only.

![Wiki: every item, price and sale](docs/screenshots/wiki-01-items.webp)

| App | Screenshot |
| --- | --- |
| Sin Builder: gear, damage, budget | ![Sin Builder](msclassic/apps/sin-builder/docs/screenshots/01-hero.webp) |
| Scroll Lab: buy, scroll, resell maths | ![Scroll Lab](msclassic/apps/scroll-lab/docs/screenshots/01-hero.webp) |
| Market: inflation and timing | ![Market](msclassic/apps/market/docs/screenshots/01-hero.webp) |
| NX Portfolio: cash items in meso and money (demo data) | ![NX Portfolio](msclassic/apps/nx-portfolio/docs/screenshots/01-hero.webp) |

### The Wiki and hub pages

**Game data**: every item, buff, cash shop entry and skill from the game extract.

![Wiki game page](docs/screenshots/wiki-02-game.webp)

**Nexon patch tracker**: patch notes and posts saved from the official site, filtered by change kind (buff, nerf, new, fix).

![Nexon patch tracker](docs/screenshots/wiki-03-nexon-patch-tracker.webp)

**Data health and scanning**: coverage per kind of item and how fresh each source is, with a click to see what is missing.

![Data health](docs/screenshots/wiki-04-data-health.webp)

**Algorithms**: the maths behind the numbers, with the hub as the single place for it.

![Algorithms](docs/screenshots/wiki-05-algorithms.webp)

### How it is built

- **Server**: the hub is a Node 26 server using built-ins only (`node:http`, `node:sqlite`, `node:crypto`); the database, API and all maths live there, apps only draw.
- **Front end**: vanilla JavaScript drawn with lit-html through one helper, a shared design system, Trusted Types enforced.
- **Speed and caching**: fingerprinted assets cached for a year, ETag and 304 on pages, gzip/brotli, memoised endpoints. Measured this session: Sin Builder DOM ready about 0.5 s, NX Portfolio about 120 ms, Wiki and Scroll Lab about 100 ms.
- **Security**: local-only, shared guard with rate limits and blocking, strict CSP, secret scan in the checks, no personal data in repos.
- **Quality gates**: `node scripts/check.mjs` (tests, types, lint, raw HTML, secrets, docs, ratchets).

```mermaid
flowchart LR
  X[Chrome extension] --> H[(Hub: node:sqlite)]
  G[Game extract] --> H
  H --> W[Wiki]
  H --> S[Sin Builder]
  H --> L[Scroll Lab]
  H --> M[Market]
  H --> N[NX Portfolio]
  D[shared/ design + guard] -.-> W & S & L & M & N
```

The extension panel, Maple Watch and the tray have their own repos and pages.

## How the repos relate
- **`shared`** is the base: design CSS, browser parts and the server parts (guard, suite server, caching). Every other repo imports it by path (`/shared/...` in pages, `../shared/node/...` in servers).
- **MSClassic suite (port 8770)**: the hub owns the database, the API and all game maths; Sin Builder, Scroll Lab, Market, NX Portfolio and the extension only draw hub answers and send data to it. The tray starts and watches the server.
- **Personal suite (port 8780)**: Planner, Resume, Invoices, Splitter and App Inventory are independent apps, each with its own JSON files in the user data folder, served by one tray-managed server.
- **Monoframe (port 8790)**: a static business card on the shared site kit.

| Repo | What |
| --- | --- |
| `or1ns-web-shared` | Shared UI and UX, design tokens, server helpers, tray program (no game logic) |
| `or1ns-web-msclassic-hub` | MSClassic Hub (the Wiki): database, API, wiki browser, MapleStory game data and formulas |
| `or1ns-web-msclassic-sin-builder` | Sin Builder |
| `or1ns-web-msclassic-scroll-lab` | Scroll Lab |
| `or1ns-web-msclassic-market` | Market (Compass) |
| `or1ns-web-msclassic-nx-portfolio` | NX Portfolio |
| `or1ns-web-msclassic-potion-market` | Potion Market (archived, discontinued December 2026) |
| `or1ns-web-msclassic-tray` | Windows tray launcher for MSClassic |
| `or1ns-web-msclassic-market-chromium-extension` | Chrome extension that captures market data and pages |
| `or1ns-web-personal-planner`, `-resume`, `-invoices`, `-splitter`, `-app-inventory` | Personal apps |
| `or1ns-web-personal-tray` | Windows tray launcher for the Personal suite |
| `or1ns-web-monoframe` | Monoframe front page |

This umbrella repo links `shared` and the MSClassic repos as submodules: `git clone --recurse-submodules`. The personal apps and Monoframe are their own repos checked out under `personal/` and `monoframe/` (ignored by the umbrella).

## Thanks and credits

MapleStory and all its art, sprites, icons and game data are by Nexon (originally Wizet). The game art and data used here were extracted from the MapleStory Classic client at `C:/Nexon/Library/maplestorycw` (client version 779, extracted 13 Dec 2026), with our own extractor, `msclassic/apps/hub/tools/wz` (a PKG1 `.wz` reader and an encrypted `.ms` pack reader; `ms-file.mjs` is ported from [WzComparerR2](https://github.com/Kagamia/WzComparerR2), MIT), by or1n. Used non-commercially; all rights belong to Nexon.

Open source, and no credit is taken for any dataset. Only what the game client does not hold comes from players' sites, which belong to their makers: prices, price history, sold lists, player-gathered drops and formulas from [cozy.markets](https://cozy.markets/), [meso.watch](https://meso.watch/), [meowdb](https://meowdb.com/msclassic), [ClassicRank](https://classicrank.com/), [g2g.com](https://www.g2g.com/) and [henesys.gg](https://henesys.gg/) (a guide used in the Sin workbook). Thank you.

## Checking and saving changes
- `node scripts/check.mjs`: tests, type check, lint, raw HTML count, secret scan and the ratchets in `scripts/check-baseline.json`.
- `node scripts/release.mjs <folder> "what changed"`: bumps that repo's `VERSION`, commits only the named files and pushes. `node scripts/install-hooks.mjs` installs the pre-commit guard after a fresh clone.
- `node scripts/sync.mjs "what changed"`: commits and pushes every repo, then the umbrella pointers (`--check` only tests, `--no-push` only commits).
