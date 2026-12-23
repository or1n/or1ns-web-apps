# or1n's web apps

**Local web apps on one shared design system: MapleStory Classic tools, personal tools and a studio site**

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

[![Open repo](https://img.shields.io/badge/Open%20repo-or1ns--web--apps-2ea043?style=for-the-badge&logo=github)](https://github.com/or1n/or1ns-web-apps)

One shared design and code base and three suites of local web apps. Each suite is one server on one port with its apps mounted by path; each app keeps its own data. Nothing needs a build step or installed packages to run (dev tools for tests, types and lint are in the root `package.json` only). Repos hold the methods (code, algorithms, parsers, tests); personal data stays on the PC and is never committed. `MAP.md` says where to change what.

**Theme.** The library has two styles: `maple-pixel` (only for the MapleStory Classic web apps, MWatch and the Chrome extension) and `standard` (flat, no pixel art, for Personal and Monoframe). Both show a loading screen.

<p align="center"><img src="docs/diagrams/overview.svg" alt="How the three suites, the shared base, ingest, safety and backup fit together"></p>

### How the data is linked
![Hub data model](docs/diagrams/data-model.svg)
Every app reads from the hub; the hub holds one record per game item id. The game files lead, the Chrome extension adds what the sites know (prices, sales, listings, cards, wear) with each source's tag. An item knows where it comes from (NPC shops and prices, monster drops, quest rewards, crafting) and the same sale or listing seen on two sites is stored once. Rules: `shared/UI-RULES.md` section 11.


<table>
<tr>
<th align="left" width="40%">🍁 MSClassic<br><sub>pixel-art theme · port 8770</sub></th>
<th align="left" width="34%">🧰 Personal<br><sub>flat theme · port 8780</sub></th>
<th align="left" width="26%">🖼 Monoframe<br><sub>flat theme · port 8790</sub></th>
</tr>
<tr>
<td valign="top">

<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/wiki.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-hub">Hub (Wiki)</a></b><br>Database, API and the Wiki: every item, buff, price and skill<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/claw.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-sin-builder">Sin Builder</a></b><br>Cheapest gear for an assassin's damage target<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/scroll.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-scroll-lab">Scroll Lab</a></b><br>Buy, scroll and resell maths<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/compass.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-market">Market</a></b><br>Player market: inflation, timing, history<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/nx.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-nx-portfolio">NX Portfolio</a></b><br>Cash items in meso and money<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/market.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-market-chromium-extension">Chrome extension</a></b><br>Reads public market pages into the hub<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/buff.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-tray">Tray</a></b><br>Starts and stops the servers<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/haste.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-maple-watch">Maple Watch</a></b><br>Buff, HP, MP and EXP alerts and an overlay you design, from one shared screen<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/haste.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-msclassic-mwatch">MWatch</a></b><br>Windows companion of Maple Watch: draws the overlay, plays the sounds<br><br>

</td>
<td valign="top">

🗓 <b><a href="https://github.com/or1n/or1ns-web-personal-planner">Planner</a></b><br>Lists, day plan and week plan<br><br>
📄 <b><a href="https://github.com/or1n/or1ns-web-personal-resume">Resume Builder</a></b><br>CV with A4 layout and ATS-readable output<br><br>
🧾 <b><a href="https://github.com/or1n/or1ns-web-personal-invoices">Invoices</a></b><br>Invoices and quotes, live A4 preview and PDF<br><br>
➗ <b><a href="https://github.com/or1n/or1ns-web-personal-splitter">Expense Splitter</a></b><br>Fair trip and event cost splitting<br><br>
🗂 <b><a href="https://github.com/or1n/or1ns-web-personal-app-inventory">App Inventory</a></b><br>Installed programs and a reviewable clean-up script<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/buff.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-personal-tray">Tray</a></b><br>Windows tray and one local server<br><br>
🗄 <b><a href="https://github.com/or1n/or1ns-web-personal-hub">Hub</a></b><br>Saved data of this suite<br><br>

</td>
<td valign="top">

🖼 <b><a href="https://github.com/or1n/or1ns-web-monoframe">Monoframe site</a></b><br>Bilingual business card for a design and photography studio<br><br>
<img src="https://raw.githubusercontent.com/or1n/or1ns-web-shared/main/assets/app-icons/buff.png" width="20" height="20" alt=""> <b><a href="https://github.com/or1n/or1ns-web-monoframe#tray">Tray</a></b><br>Windows tray for the site on 8790 (same shared program)<br><br>
🗄 <b><a href="https://github.com/or1n/or1ns-web-monoframe-hub">Hub</a></b><br>Saved data of this suite<br><br>

</td>
</tr>
</table>

### How it works

- **Server holds, browser draws.** Data, API and all maths run on the server in plain Node (`node:http`, `node:sqlite`, `node:crypto`), in pure modules under `formulas/` with a `node:test` file next to each. No Python, no framework, no build step. Pages only sort, filter and draw.
- **Ingest.** The extension reads public pages and posts declared fields only. The hub checks size, origin and rate, matches each row on the game `item_id` through `resolveItem()`, and parks anything unmatched in an unresolved queue. SQL uses bound parameters, never `SELECT *`.
- **Safety.** Loopback only, strict CSP with Trusted Types, lit-html as the only way to draw, captured data treated as hostile, a blocking ladder (warning, 5 min, 10 min, 30 min, 24 h, 7 days), secret scan before every commit, and ratchets that keep type errors, lint, raw HTML and secrets at zero.
- **Backup and export.** `VACUUM INTO` in a worker thread, scrub and integrity check, a restore check that counts for 7 days, a one-file export, and per-app prefs documents where the newest copy wins.
- **Base and suites.** One shared library ([or1ns-web-shared](https://github.com/or1n/or1ns-web-shared)) gives all three suites the same tokens, components, suite server and guard. MSClassic uses the `maple-pixel` style (with MWatch and the extension); Personal and Monoframe use the flat `standard` style. Each has a loading ring with percent, time left and what is being read.

### How the maths is calculated
Everything numeric is computed on the server in pure modules under `msclassic/apps/hub/formulas/` (scroll engine, Sin damage and optimiser, inflation, market model, kill odds, countdown reading), each with a `node:test` file next to it. Routes return only declared fields, paged and capped, memoised with content-hash ETags. Apps only draw the answers. Details: hub README (public after history clean-up).

### Maple Watch
One page reads the game window you choose to share: buff icons and their countdowns, HP, MP, EXP and the map. It alerts before a buff runs out or a gauge runs low, and lets you design the panel drawn over the game (backgrounds and bar styles after the game's own windows, spacing, buff row), with named profiles. **[MWatch](https://github.com/or1n/or1ns-web-msclassic-mwatch)** draws it over the game and plays the sounds; without MWatch the browser does both. Pixels only, never the game process. Code: **[Maple Watch](https://github.com/or1n/or1ns-web-msclassic-maple-watch)**.

![Maple Watch](docs/diagrams/maple-watch.svg)

### Desktop apps (first version)
| App | What it does | How it works | How it is coded |
| --- | --- | --- | --- |
| MWatch | Draws the Maple Watch overlay and alerts, plays the sounds, hotkeys, tray | Listens to the hub's event stream, click-through window drawn with GDI+, the same layout maths as the web page checked against shared vectors | C# on .NET 10, WinUI 3, MVVM, source-generated JSON, `LibraryImport`; [own repository](https://github.com/or1n/or1ns-web-msclassic-mwatch) |
| MSClassic tray | Starts, stops and watches the MSClassic server | Reads `config.json`, runs `node`, restarts on folder changes | One shared C# tray program (`shared/tray`), WinUI 3 |
| Personal tray | The same for the Personal suite on 8780 | Same program, other config | Same program |
| Monoframe tray | The same for Monoframe on 8790 | Same program, other config | Same program |

![Desktop apps](docs/diagrams/desktop-apps.svg)

## How the repos relate
- **Shared base** is imported by path by every other repo (`/shared/...` in pages, `../shared/node/...` in servers).
- **MSClassic:** the hub owns the database, API and maths; the apps and the extension draw hub answers and send data to it; the tray starts the server.
- **Personal:** independent apps with their own JSON files, served by one tray-managed server.
- **Monoframe:** a static site on the shared site kit.

This umbrella repo links the MSClassic repos as submodules (`git clone --recurse-submodules`); the personal apps and Monoframe are their own repos under `personal/` and `monoframe/` (ignored by the umbrella).

## Thanks and credits

This umbrella repo holds no game art and gathers no data. Each app credits what it uses: the [hub](https://github.com/or1n/or1ns-web-msclassic-hub) lists its sources, and the other repos name the sites their data comes from. MapleStory is by Nexon (originally Wizet); all rights belong to them.

## Security review
The suite has an ASVS 5.0 level 2 self-assessment and an outside review pack: [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md) and [docs/SECURITY-REVIEW-SCOPE.md](docs/SECURITY-REVIEW-SCOPE.md). The Personal suite sits behind login.

## Screenshots
All screenshots are taken in dark mode with the suite menu on the left, at a 1366 x 768 page, with demo data (the built-in `jane-doe` profile on Personal). Each app repo shows its own under `docs/screenshots/`.

## Checking and saving changes
- `node scripts/check.mjs`: tests, type check, lint, raw HTML count, secret scan and the ratchets in `scripts/check-baseline.json`.
- `node scripts/release.mjs <folder> "what changed"`: bumps that repo's `VERSION`, commits only the named files and pushes. `node scripts/install-hooks.mjs` installs the guards in every repo after a fresh clone: a new version on every commit, and no keys, tokens, `.env` or database files at commit or push (`scripts/hooks/secret-guard.mjs`).
- `node scripts/sync.mjs "what changed"`: commits and pushes every repo, then the umbrella pointers (`--check` only tests, `--no-push` only commits).

## Rules for changes
All styling and UI behaviour come from the shared library (`shared/design`, `shared/js`; catalog in `shared/COMPONENTS.md`, layout in `shared/LAYOUT.md`), with one theme per suite (MSClassic, Personal, Monoframe). One rule page for every app, the hub, the extension, MWatch and the shared library: [`shared/UI-RULES.md`](shared/UI-RULES.md). Every folder that is worked on separately has a short `AGENTS.md` that points to it.
