# or1n's web hub

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

One shared design and code base (`shared/`) and a family of local web apps. Each app category has its own data and its own look settings on the shared UI.
Repos hold the methods (code, algorithms, parsers, tests). Game data and formulas live in the Wiki repo (`msclassic/apps/hub`). Personal data (profiles, holdings, databases, raw captures of other sites) stays on the PC and is never committed.

| Repo | What |
| --- | --- |
| `or1ns-web-hub-shared` | Shared UI and UX, design tokens (no game logic) |
| `or1ns-web-hub-msclassic-wiki` | The Wiki: database, API, wiki browser, MapleStory game data and formulas |
| `or1ns-web-hub-msclassic-sin-builder` | Sin Builder |
| `or1ns-web-hub-msclassic-scroll-lab` | Scroll Lab |
| `or1ns-web-hub-msclassic-nx-portfolio` | NX Portfolio |
| `or1ns-web-hub-msclassic-potions` | Potion Market |
| `or1ns-web-hub-msclassic-tray` | Windows tray launcher |
| `or1ns-web-hub-msclassic-market-extension` | Chrome extension that captures market data and pages |

This umbrella repo links them as submodules: `git clone --recurse-submodules`.

## Thanks and credits
Open source, and no credit is taken for any dataset. The apps only gather what players can already see, to help players and to learn. Data and art belong to their makers: [cozy.markets](https://cozy.markets/), [meso.watch](https://meso.watch/), [meowdb](https://meowdb.com/msclassic), [msclassicfashion.com](https://msclassicfashion.com/), [maplestory.io](https://maplestory.io/), [kerning.gg](https://kerning.gg/), [henesys.gg](https://henesys.gg/), [OSMLib](https://osmlib.com/), and MapleStory by Nexon. Thank you.

## Saving changes (mandatory)
`node scripts/sync.mjs "what changed"` syntax-checks only the changed files, runs each repo's tests, refuses private-looking files, commits, pushes every repo and then the umbrella pointers. `--check` only tests, `--no-push` only commits.
