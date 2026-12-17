# MSClassic Market extension: audit (Dec 2026)

Scope: `apps/chrome-extensions/msclassic-market` (MV3, 9 host sites, ~235 KB of content scripts).

## What it is for
A reader for the sites that show MapleStory Classic market data (cozy.markets, meso.watch, meowdb, kerning.gg, msclassicfashion, g2g, classicrank). It reads what the user opens, sends it to the local hub (127.0.0.1:8770) and offers two tools on cozy.markets: Lists/Items (scan prices of chosen items) and Hunt (find listings by stat). Everything else is reading in the background.

## Done in this change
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

## Findings still open (ordered by value)
1. **All scripts load on every matched page at `document_start`.** `panel.js` (85 KB), `jobs.js`, `fetch.js`, `passive.js` run on kerning, g2g and cdn pages that need only the readers. Split by site and load the panel after `document_idle`; expected cut: parse time on those pages roughly in half.
2. **Polling instead of events.** About 13 `setInterval` timers across the scripts (rail state 500 ms, request view 500 ms, drawer 1 s, clamp 4 s per surface, hub notice 10 min). Replace the 500 ms ones with an event from `ctl` and the log; pause all timers while `document.hidden`.
3. **Two shadow hosts for one UI** (panel and console). Moving the console inside the panel's shadow root removes the cross-root placement code and the frame lag at the source.
4. **`zoom` for the size setting** forces a full relayout on each change. A `rem`-based scale (one `font-size` on the root) is cheaper and scales scrollbars and borders cleanly.
5. **The hub-down path.** `getHub` is tried for 20 000 items at start. Page the list (`limit=500`, then on demand) and keep only the fields shown.
6. **Per-site feedback.** The log lines carry host and step, but the console shows one mixed list. Add a site filter and a level filter (info, warn, error) to the console bar; show the active site's name in the title.
7. **Permissions.** `storage` and `alarms` only, hosts limited to the nine sites and the hub: good. `kerning.gg` is listed as host permission and as content script; check whether the host permission is still needed once reads go through the content script.
8. **Tests.** The UI has no automated test. A Playwright check that loads the extension in a persistent context, opens cozy.markets (recorded page) and asserts tabs, drag, minimise and console placement would have caught the earlier flicker and loose-card bugs.

## Not changed on purpose
Permissions, hub origin, and what is captured: owner approval needed (see `msclassic/AGENTS.md`).
