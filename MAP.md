# Code map: where things live and how to fix one thing without reading the rest

Run `node scripts/doctor.mjs` first (add `--fast` to skip tests). It lists every script, test, server and hub endpoint with ok or FAIL; read only the part a FAIL names.

## The rule
- **Algorithms and numbers live in the hub** (`msclassic/apps/hub`), apps only draw them: `formulas/` (pure maths with tests next to it), `lib/` (database to report), `routes-*.mjs` (HTTP). Browser apps import maths from `/formulas/...`.
- **UI lives in `shared/`**: `design/` (css), `js/` (parts), `node/` (server helpers). Change a part there and every app changes.
- **User data lives in AppData** (`shared/node/userdir.mjs`), optional copy to the server folder (`shared/storage.json`).

## Where to change what
| I want to change | Edit | Test / check |
| --- | --- | --- |
| scroll value, routes, merching, outlier fences, option table | `hub/formulas/scroll/engine.mjs` | `engine.test.mjs` |
| Hot ways, risk, steady vs outlier | `hub/formulas/scroll/hot.mjs`, `risk.mjs` | `hot.test.mjs`, `risk.test.mjs` |
| sold vs asked, sales a day, listing survival | `hub/formulas/market-model.mjs`, `hub/lib/market-calibration.mjs` | `market-model.test.mjs`, `/api/market-calibration` |
| Sin damage, upgrade ranking, best build | `hub/formulas/sin/{damage,build,optimize}.mjs` | `sin/*.test.mjs` |
| inflation, crate curve, buy and sell days, plays | `hub/formulas/inflation.mjs`, `hub/lib/market-inflation.mjs` | `inflation.test.mjs`, `/api/inflation` |
| which items a scan covers, scan queues | `hub/routes-data.mjs` (`/api/scan-plan`, `/api/crate-queue`) | doctor |
| extension jobs (history, listings, price lists) | `chrome-extensions/msclassic-market/jobs.js` (`runJob`; site code in `site-*.js`) | reload the extension, run from Compass > Data to capture |
| your settings (theme, header, Sin character) | `hub/lib/prefs-file.mjs` | `/api/prefs`, `/api/storage` |
| blocks you can arrange | `shared/js/bento-layout.mjs` (`autoBento` is called by `shared/js/shell.mjs`) | `bento-layout.test.mjs` |
| Math and logic panel | content: `hub/formulas/math/*.mjs`; mechanism: `shared/js/math-logic.mjs` | open the panel at the bottom of the app |
| tables, steppers, badges, charts, tree table | `shared/design/*.css`, `shared/js/{bento,chart,inputs,tree-table}.mjs` | `shared/UI-DATABASE.md` lists options |
| security, rate limits, robots | `shared/node/guard.mjs`, `shared/security.json` | `guard.test.mjs` |
| which apps exist and their suite | `shared/apps.json` | menu in any app |
| item links in the database (third-party ids, merges, orphans) | `hub/lib/db-audit.mjs`, run `node hub/scripts/db-audit.mjs` (`--fix` backs up first) | `db-audit.test.mjs`, log in `data/logs/` |
| the hub HTTP API | `hub/routes-*.mjs`, overview in `docs/API.md` | `/ready`, doctor |
| countdown numbers on a buff icon (seconds 59-5, minutes 1-9), reading them | `hub/formulas/countdown.mjs`, templates `hub/data/game/countdown-digits.json`, built by `hub/tools/countdown/build-countdown.mjs` | `countdown.test.mjs`, report `hub/data/logs/countdown-check.json` |
| which buff an icon is and its shade (game frame, picture, shade 0-15) | `hub/formulas/buff-icons.mjs`, catalog `hub/lib/buff-catalog.mjs` (`/api/buffs/catalog`), page side `hub/web/js/game-looks.mjs` | `buff-icons.test.mjs`, `buff-catalog.test.mjs`, `hub/tools/countdown/check-icons.mjs` |
| the {key} pictures (red and blue game keys, 1x to 16x) | `hub/tools/keycaps/make-keycaps.mjs` -> `hub/data/sprites/keycaps/`; drawn by `hub/web/overlay-render.mjs` and MWatch `Services/KeyCaps.cs` | `node hub/tools/keycaps/make-keycaps.mjs` |
| trays | `shared/tray` (C# program) with settings in `msclassic/apps/tray` and `personal/tray` | `publish.ps1`, logs in `%LOCALAPPDATA%\<Suite>Tray\logs` |

## Apps and ports
| Maple Watch (buffs, HP/MP/EXP, rules, map clock; old Maple Watch and Vitals) | `msclassic/apps/hub/web/maple-watch.html` + `js/maple-watch.mjs`, `formulas/watch-*.mjs`, `routes-trackers.mjs`; Windows side `msclassic/apps/buff-watch/MWatch` |

msclassic (`msclassic/apps`): hub 8770 (`hub`, wiki `/hub/`), `sin-builder` `/sin-builder/`, `scroll-lab` `/scroll-lab/`, `market` `/compass/`, `potion-market` (archived, no longer served), `nx-portfolio` `/nx-portfolio/` (no own ports); `buff-watch` (MWatch, C# WinUI 3); `tray`; `chrome-extensions/msclassic-market`. personal: suite 8780 (`/planner/`, `/resume/`, `/invoices/`, `/splitter/`, `/app-inventory/`; no own ports). monoframe: 8790. Archived items: `archive/<date>/` (ignored by git).

## When something breaks
1. `node scripts/doctor.mjs --fast`: syntax and servers.
2. A FAIL on a server: open its log (`%LOCALAPPDATA%\MSClassicTray\logs\<id>.log` or `PersonalTray`).
3. A wrong number: find the row above, open only that formula file and its test, add a failing case, fix it.
4. A page that does not load: browser console; every app takes its maths from `/formulas/...` and its look from `/shared/...`.
5. Save: `node scripts/check.mjs`, then `node scripts/release.mjs <folder> "what changed" --skip-check <files relative to web-apps>` (version bump, commit, push).

## Data page and scanning
Wiki Data page: `hub/web/data.html`, `hub/web/js/data.mjs` (coverage from `/api/coverage`), scan builder `shared/js/scan-builder.mjs` (plans from `/api/scan-plan`, jobs run by the extension).

## GitHub repos (account or1n)
| State | Repos |
|---|---|
| Public | or1ns-web-apps, or1ns-web-monoframe, or1ns-web-msclassic-{market, scroll-lab, sin-builder, tray, market-chromium-extension}, or1ns-web-personal-{app-inventory, invoices, planner, splitter, tray}, or1n (profile) |
| Private until history is cleaned | or1ns-web-shared, or1ns-web-msclassic-hub, or1ns-web-msclassic-nx-portfolio, or1ns-web-msclassic-potion-market (archived), or1ns-web-personal-resume |
| Private data hubs | or1ns-web-personal-hub (was personal-data), or1ns-web-monoframe-hub (was monoframe-data); code stays in the app repos, data stays local and git-ignored |
| Archived, replaced | monoframe-app (now or1ns-web-monoframe), or1n-visual-monitor-template (now Maple Watch and MWatch), or1ns-web-hub-msclassic-data, invoice-builder |

Other old repos (userscripts, YouTube buttons, Artale calculator) stay private and are not cloned; a code map folder under `C:\code\repos` is not needed yet.
