# or1n's web apps

**Local web apps on one shared design system: MapleStory Classic tools, personal tools and a studio site**

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

[![Open repo](https://img.shields.io/badge/Open%20repo-or1ns--web--apps-2ea043?style=for-the-badge&logo=github)](https://github.com/or1n/or1ns-web-apps)

One shared design and code base and three suites of local web apps. Each suite is one server on one port with its apps mounted by path; each app keeps its own data. Nothing needs a build step or installed packages to run (dev tools for tests, types and lint are in the root `package.json` only). Repos hold the methods (code, algorithms, parsers, tests); personal data stays on the PC and is never committed. `MAP.md` says where to change what.

**Theme.** The library has two styles: `maple-pixel` (only for the MapleStory Classic web apps, MWatch and the Chrome extension) and `standard` (flat, no pixel art, for Personal and Monoframe). Both show a loading screen.

![How the web apps fit together](docs/diagrams/architecture.svg)

## MSClassic: tools for the MapleStory Classic World MMORPG

Port 8770. Pixel-art style (only these apps, MWatch and the extension use it). Game data and formulas live in the hub.

| App | What it does | Screenshot |
| --- | --- | --- |
| [Hub (Wiki)](https://github.com/or1n/or1ns-web-msclassic-hub) | Database, API and the Wiki: every item, buff, cash entry and skill, prices and sales, data health, algorithms, Maple Watch | `docs/screenshots/01-items.png` (planned) |
| [Sin Builder](https://github.com/or1n/or1ns-web-msclassic-sin-builder) | Plans the cheapest gear for an assassin's damage target | `docs/screenshots/01-hero.png` (planned) |
| [Scroll Lab](https://github.com/or1n/or1ns-web-msclassic-scroll-lab) | Buy, scroll and resell maths | `docs/screenshots/01-hero.png` (planned) |
| [Market](https://github.com/or1n/or1ns-web-msclassic-market) | Reads the player market: inflation, timing, history | `docs/screenshots/01-hero.png` (planned) |
| [NX Portfolio](https://github.com/or1n/or1ns-web-msclassic-nx-portfolio) | Cash items in meso and money | `docs/screenshots/01-hero.png` (planned) |
| [Chrome extension](https://github.com/or1n/or1ns-web-msclassic-market-chromium-extension) | Chrome extension that reads public market pages into the hub | `docs/screenshots/01-panel.png` (planned) |
| [Tray](https://github.com/or1n/or1ns-web-msclassic-tray) | Windows tray that starts and stops the servers | ![Tray menu](msclassic/apps/tray/docs/screenshots/01-menu.png) |
| Potion Market (archived, [or1ns-web-msclassic-potion-market](https://github.com/or1n/or1ns-web-msclassic-potion-market)) | Potion prices per HP and MP, discontinued December 2026 | not planned |
| MWatch (in this repo, `msclassic/apps/buff-watch`) | Windows companion of Maple Watch: overlay, start key, recording | ![MWatch](docs/screenshots/mwatch-01.png) ![MWatch overlay in game](docs/screenshots/mwatch-overlay-ingame.png) ![Watched HP, MP and EXP strip](docs/screenshots/mwatch-watched-strip.png) |

Existing screenshots: [Wiki](docs/screenshots/wiki-01-items.webp), [Sin Builder](msclassic/apps/sin-builder/docs/screenshots/01-hero.webp), [Scroll Lab](msclassic/apps/scroll-lab/docs/screenshots/01-hero.webp), [Market](msclassic/apps/market/docs/screenshots/01-hero.webp), [NX Portfolio](msclassic/apps/nx-portfolio/docs/screenshots/01-hero.webp) (webp, to be replaced by the dark transparent PNG set).

## Personal: everyday tools

Port 8780. Flat non-pixel theme with its own loading screen. Each app has its own JSON files in the user data folder.

| App | What it does | Screenshot |
| --- | --- | --- |
| [Planner](https://github.com/or1n/or1ns-web-personal-planner) | Lists, a day plan and a week plan | `docs/screenshots/01-hero.png` (planned) |
| [Resume Builder](https://github.com/or1n/or1ns-web-personal-resume) | CV builder with A4 layout and ATS-readable output | `docs/screenshots/01-hero.png` (planned) |
| [Invoices](https://github.com/or1n/or1ns-web-personal-invoices) | Invoices and quotes with a live A4 preview and PDF | `docs/screenshots/01-hero.png` (planned) |
| [Expense Splitter](https://github.com/or1n/or1ns-web-personal-splitter) | Splits trip and event costs fairly, in any currency | `docs/screenshots/01-hero.png` (planned) |
| [App Inventory](https://github.com/or1n/or1ns-web-personal-app-inventory) | Inventory of the programs on a PC, with a reviewable clean-up script | `docs/screenshots/01-hero.png` (planned) |
| [Tray](https://github.com/or1n/or1ns-web-personal-tray) | Windows tray and one local server for the apps | `docs/screenshots/01-menu.png` (planned) |

## Monoframe: studio site

Port 8790. Flat non-pixel theme with a loading screen.

| App | What it does | Screenshot |
| --- | --- | --- |
| [Monoframe site](https://github.com/or1n/or1ns-web-monoframe) | Bilingual business card for a design and photography studio | `docs/screenshots/01-hero.png` (planned) |

Hub repos [or1ns-web-personal-hub](https://github.com/or1n/or1ns-web-personal-hub) and [or1ns-web-monoframe-hub](https://github.com/or1n/or1ns-web-monoframe-hub) hold the saved data of those suites. The shared base is [Shared UI/UX library](https://github.com/or1n/or1ns-web-shared).

## How it works

**Server holds, browser draws.** The database, API and all maths are on the server (plain Node: `node:http`, `node:sqlite`, `node:crypto`; pure modules in `formulas/` tested with `node:test`; no Python). Pages draw with lit-html under Trusted Types and keep only layout and theme caches.

![Server holds vs browser holds](docs/diagrams/server-vs-browser.svg)

**Ingest.** The extension asks the hub what it still needs, reads only declared fields politely, and the hub validates every write against a declared shape before storing.

![Ingest flow](docs/diagrams/ingest-flow.svg)

**Safety.** Loopback guard, CSP with Trusted Types, cross-site write check, write token, shape gate, secret-free exports.

![Safety measures](docs/diagrams/safety.svg)

**Backup, export, import.** Atomic writes, daily backups, exports without secrets.

![Backup, export and import](docs/diagrams/backup-export-import.svg)

![Three suites](docs/diagrams/suites.svg)

### How the maths is calculated
Everything numeric is computed on the server in pure modules under `msclassic/apps/hub/formulas/` (scroll engine, Sin damage and optimiser, inflation, market model, kill odds, countdown reading), each with a `node:test` file next to it. Routes return only declared fields, paged and capped, memoised with content-hash ETags. Apps only draw the answers. Details: hub README (public after history clean-up).

### Maple Watch
One Wiki page that merged the vitals overlay and the buff watch: it reads buff icons, countdown digits and HP, MP, EXP from the window you share, and applies recast rules. **MWatch** is its Windows companion (overlay, start key, recording). It reads pixels only and never touches the game process.

![Maple Watch](docs/diagrams/maple-watch.svg)

### Desktop apps (first version)
| App | What it does | How it works | How it is coded |
| --- | --- | --- | --- |
| MWatch | Overlay, start key, recording and status for Maple Watch | Listens to the hub's event stream, draws click-through alerts, gets your key through Raw Input | C# on .NET 10, WinUI 3, MVVM, source-generated JSON, `LibraryImport`; `msclassic/apps/buff-watch` |
| MSClassic tray | Starts, stops and watches the MSClassic server | Reads `config.json`, runs `node`, restarts on folder changes | One shared C# tray program (`shared/tray`), WinUI 3 |
| Personal tray | The same for the Personal suite on 8780 | Same program, other config | Same program |

![Desktop apps](docs/diagrams/desktop-apps.svg)

## Screenshots still needed
Dark theme, transparent PNG, one isolated element, rounded corners, tight crop, plus one light shot per repo. The planned file names are in the table above and in each repo README (`docs/screenshots/`).

## How the repos relate
- **Shared base** is imported by path by every other repo (`/shared/...` in pages, `../shared/node/...` in servers).
- **MSClassic:** the hub owns the database, API and maths; the apps and the extension draw hub answers and send data to it; the tray starts the server.
- **Personal:** independent apps with their own JSON files, served by one tray-managed server.
- **Monoframe:** a static site on the shared site kit.

This umbrella repo links the MSClassic repos as submodules (`git clone --recurse-submodules`); the personal apps and Monoframe are their own repos under `personal/` and `monoframe/` (ignored by the umbrella).

## Thanks and credits

MapleStory and all its art, sprites, icons and game data are by Nexon (originally Wizet). The game art and data used here were extracted from the MapleStory Classic client at `C:/Nexon/Library/maplestorycw` (client version 779, extracted 13 Dec 2026), with our own extractor, `msclassic/apps/hub/tools/wz` (a PKG1 `.wz` reader and an encrypted `.ms` pack reader; `ms-file.mjs` is ported from [WzComparerR2](https://github.com/Kagamia/WzComparerR2), MIT), by or1n. Used non-commercially; all rights belong to Nexon.

Open source, and no credit is taken for any dataset. Only what the game client does not hold comes from players' sites, which belong to their makers: prices, price history, sold lists, player-gathered drops and formulas from [cozy.markets](https://cozy.markets/), [meso.watch](https://meso.watch/), [meowdb](https://meowdb.com/msclassic), [ClassicRank](https://classicrank.com/), [g2g.com](https://www.g2g.com/) and [henesys.gg](https://henesys.gg/) (a guide used in the Sin workbook). Thank you.

## Checking and saving changes
- `node scripts/check.mjs`: tests, type check, lint, raw HTML count, secret scan and the ratchets in `scripts/check-baseline.json`.
- `node scripts/release.mjs <folder> "what changed"`: bumps that repo's `VERSION`, commits only the named files and pushes. `node scripts/install-hooks.mjs` installs the pre-commit guard after a fresh clone.
- `node scripts/sync.mjs "what changed"`: commits and pushes every repo, then the umbrella pointers (`--check` only tests, `--no-push` only commits).
