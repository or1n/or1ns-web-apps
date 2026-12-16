# or1n's web apps

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

One shared design and code base (`shared/`) and a family of local web apps. Each app category has its own data and its own look settings on the shared UI.
Repos hold the methods (code, algorithms, parsers, tests). Game data and formulas live in the Wiki repo (`msclassic/apps/hub`). Personal data (profiles, holdings, databases, raw captures of other sites) stays on the PC and is never committed.

| Repo | What |
| --- | --- |
| `or1ns-web-shared` | Shared UI and UX, design tokens (no game logic) |
| `or1ns-web-msclassic-hub` | MSClassic Hub (the Wiki): database, API, wiki browser, MapleStory game data and formulas |
| `or1ns-web-msclassic-sin-builder` | Sin Builder |
| `or1ns-web-msclassic-scroll-lab` | Scroll Lab |
| `or1ns-web-msclassic-nx-portfolio` | NX Portfolio |
| `or1ns-web-msclassic-potion-market` | Potion Market (archived, discontinued December 2026) |
| `or1ns-web-msclassic-tray` | Windows tray launcher |
| `or1ns-web-msclassic-market-chromium-extension` | Chrome extension that captures market data and pages |

This umbrella repo links them as submodules: `git clone --recurse-submodules`.

## Thanks and credits

MapleStory and all its art, sprites, icons and game data are by Nexon (originally Wizet). The game art and data used here were extracted from the MapleStory Classic client at `C:/Nexon/Library/maplestorycw` (client version 779, extracted 13 Dec 2026), with our own extractor, `msclassic/apps/hub/tools/wz` (a PKG1 `.wz` reader and an encrypted `.ms` pack reader; `ms-file.mjs` is ported from [WzComparerR2](https://github.com/Kagamia/WzComparerR2), MIT), by or1n. Used non-commercially; all rights belong to Nexon.

Open source, and no credit is taken for any dataset. Only what the game client does not hold comes from players' sites, which belong to their makers: prices, price history, sold lists, player-gathered drops and formulas from [cozy.markets](https://cozy.markets/), [meso.watch](https://meso.watch/), [meowdb](https://meowdb.com/msclassic), [ClassicRank](https://classicrank.com/), [g2g.com](https://www.g2g.com/) and [henesys.gg](https://henesys.gg/) (a guide used in the Sin workbook). Thank you.

## Saving changes (mandatory)
`node scripts/sync.mjs "what changed"` syntax-checks only the changed files, runs each repo's tests, refuses private-looking files, commits, pushes every repo and then the umbrella pointers. `--check` only tests, `--no-push` only commits.
