> **Archived 2026-12-13: history, not current.** Audits skip this file; see `docs/archive/README.md`.

# MSClassic roadmap

Estimates are working time for Claude in focused sessions (S = under 1 h, M = 1-3 h, L = 3-8 h, XL = more than a day).
Tags: **[Chrome]** needs your browser open on a site (I drive it, you stay signed in); **[You]** something only you can do; **[Ext]** extension code; **[BE]** back-end/hub; **[FE]** front end/shared UI; **[Math]** algorithms; **[Docs]** wiki/docs.
Rule for every task: one commit per change, small and readable, so the GitHub history shows the whole journey. Personal data never enters a public repo (see section 0).

## 0. Repository, privacy and structure (do first, it protects everything else)
- 0.1 Repo layout [BE] M
  - 0.1.1 One workspace repo or a group of repos (hub, extension, apps, shared) linked by a README map; decide and write down.
  - 0.1.2 Three data roots outside Git: `data/msclassic` (shared game data), `data/personal/planner`, `data/personal/resume`, `data/personal/invoices` (factuur/offerte). Each has its own SQLite file and folder.
  - 0.1.3 `.gitignore` rules per root: databases, exports, icons cache, captures, logs, anything with names/addresses/prices of clients.
  - 0.1.4 A "public data" folder for what may be published (formulas, item stats with source credit) vs "private data" (your character, budgets, captures).
- 0.2 Privacy check [BE] S: a script that fails the commit when a private path, email or token is staged (pre-commit hook).
- 0.3 History [Docs] M: tidy commit history, add CREDITS (meowdb credit, henesys.gg, cozy.markets, meso.watch, maplestory.io), LICENSE choice, README per repo.
- 0.4 Shared UI as its own repo/package [FE] M: `shared` (tokens, shell, components) versioned, consumed by every web app (MSClassic apps, planner/to-do, resume builder, factuur/offerte maker).
- 0.5 Personal apps adopt the shared shell and their own data root [FE][BE] L (per app M).

## 1. Fix and finish what is running now
- 1.1 Equipment-database job [Ext][Chrome] S: it now runs (327 items found for thief/any up to Lv 60). Verify rows, stats and icons in the hub, then commit the extension.
- 1.2 "Job stopped: does not know equip-db" [Ext] S: happens when the extension has not reloaded yet (it checks the hub every minute). Add a visible "extension is updating, retry in a minute" message and a one-click reload from the source bar.
- 1.3 Always collect the notable stats [Ext][BE] M: for every scan store W.ATK, LUK, DEX, STR, crit rate, crit damage, W.DEF, accuracy, avoid, slots with the item's usual/range (min-max); earrings must show crit damage. Show them in every result table.
- 1.4 Hunt filtering on several stats [FE][BE] M: filter builder (add row: stat, operator, value; AND/OR), saved filters, sort by price or by price per stat point, no rescanning. Same component in the extension panel and the Sin Builder.
- 1.5 Extension panel toggle "save what I browse" [Ext] S.
- 1.6 Tests for hub db and extension pure functions [BE][Ext] M.
- 1.7 README / TODO / CREDITS update [Docs] S.

## 2. App structure: three tabs you asked for
Working names: **Gear Scanner**, **Sin Workbench**, **NX Ledger**. Each reads the same hub database.
- 2.1 Gear Scanner (whole category by a set stat, e.g. earrings with +1 LUK, claws with 36 W.ATK) [FE][Ext][BE] L
  - 2.1.1 Scan a whole category once (all pages, 100 ms gate, parallel), then filter freely offline.
  - 2.1.2 Multi-stat filter (1.4), level cap, listing age window (last hour), job, price cap.
  - 2.1.3 Results: icon, stats with ranges, cheapest listing, price per stat point, link to item page and to cozy.
  - 2.1.4 Alerts: cheap item appears (rule per stat, e.g. +1 average crit damage); extension badge and app notice.
- 2.2 Sin Workbench (my thief: chosen equipment, scrolls, stars, stats) [FE][BE][Math] M (base exists; this adds data pulls)
  - 2.2.1 Button "Get data for my build": reads prices for exactly the selected items, scroll sellers' prices and star sets.
  - 2.2.2 Saved characters/profiles (like henesys.store), compare two builds.
- 2.3 NX Ledger (all Cash items) [Ext][BE][FE] L
  - 2.3.1 Daily snapshot of `items?cat=Cash` all pages, only the "usual price" per item (no per-item pages), store one row per item per day.
  - 2.3.2 Portfolio view: value over time, up/down per item and total (NX portfolio app reads this).
  - 2.3.3 "Get past data": open each item page, select Price history, Week, Sold, read the trend series; skip dates already stored. Needs the chart's data call: find it in the network (see 2.3.4).
  - 2.3.4 Find how far back the site goes [Chrome] M: click every range button (week, month, all), record the API requests, check for a release-date range; if the endpoint accepts a date range, request it directly in chunks. Estimate: 1 session to discover, 1 to build.
  - 2.3.5 Catalog of all NX items with name, ring/type, NPC price, times listed (e.g. White Label Ring) from item pages, once per item. XL for the full backfill (hundreds of items, rate limited at 100 ms): runs in the background.

## 3. The Scrolling app (separate app; working names: **Scroll Lab**, **Merch Desk**)
Goal: two routes. (A) Merching: find profitable buy-scroll-sell loops. (B) Build: cheapest way to a target stat on one item, including selling failures. Clicking an item in Sin Builder opens it here.
- 3.1 Data to collect [Ext][Chrome][BE] L
  - 3.1.1 All gloves (work glove, thief gloves...), earrings, capes, claws: every base item with level, slots, base stats, stat ranges.
  - 3.1.2 All scrolls: claw ATT, glove ATT, glove crit rate, DEX, etc. with success rate (10/60/100/chaos), gain, NPC price, market price.
  - 3.1.3 Listings by item split into: clean (no scroll used), below average / average / above average stats (by the item's stat range), pre-scrolled (used slots and gains), and sold prices over time.
  - 3.1.4 Classify each listing: slots left, scrolls applied, stat vs range percentile. Needs the listing's stats (already in the list API) and the item's ranges.
- 3.2 Maths [Math] XL
  - 3.2.1 Expected value engine: a state machine per item (slots left, current gain). Actions: buy listing, apply a scroll (10/60/100/chaos), sell now. Chance of success and failure (failed = slot used; chaos can destroy or change stats; confirm rules from the knowledge base).
  - 3.2.2 Route solver: dynamic programming over (slots, gain), for each starting listing pick the policy with highest expected profit or lowest expected cost to reach a target stat. Compare: finish with 100%s only; try 10% first then 100%s; 60% mix; stop and resell if a 10% fails.
  - 3.2.3 Resale value of partials: value of an item with fewer slots or lower gain from sold data (needs sold history by condition, see 3.1.3).
  - 3.2.4 Merching view: ranked list of (buy listing -> scroll plan -> sell at median) with expected profit, risk (variance, probability of loss), capital needed, time to sell (sold per day). Also the "price gap" finder: stat levels whose price jumps more than scroll cost.
  - 3.2.5 Own build: given budget and current gear, the best target per slot (feeds Sin Builder's "best next upgrade").
  - 3.2.6 Tests: closed-form checks against the workbook (Restart math, Retry flow, Self vs buy), simulations (Monte Carlo) to verify the DP.
- 3.3 UI [FE] L: bento layout, item icons, route cards with step list (buy, scroll, resell), profit bars, sortable tables, filter builder (1.4), "send to Sin Builder" button.
- 3.4 Rebuild the workbook's Claw routes and Self-vs-buy tables [Math][FE] M (first slice of 3.2).

## 4. Knowledge base and wiki (every item clickable everywhere)
- 4.1 Item page per item in our own app [FE][BE] L: icon, stats and ranges, requirements, NPC price, sold-by shops, drops, craft use, price history, links to sources. Opened from any shared app.
- 4.2 Equipment database levels 0-60 [Ext][Chrome][BE] L: from cozy (done for thief/any <= 60), henesys.gg items, meowdb item-db; merge by game id with source on every field.
- 4.3 Formulas, classes, skills, shops, citizenship, crafting as data [Docs][BE] XL, in parts below.
- 4.4 Wiki of our own back end (how data flows, schema, jobs, extension) [Docs] M.

## 5. Sites: capture plan per site (you browse, extension captures; I also read their UI/HTML/CSS/JS in your Chrome)
For each site: robots/terms check, capture front end (HTML/CSS/JS/network), list what is public API, then decide per dataset. Automated reading only where allowed; otherwise you browse with the extension on.
- 5.1 henesys.gg [Chrome][Ext][FE] L
  - Layout study: left collapsible header, rounded corners, transparency, outlines, bite-size boxes (apply to shared shell, XS-S).
  - /scrollsim: icons, click item shows stats, bento boxes; capture its scroll data and simulator maths (M).
  - /guides/crafting: capture every recipe and craft level up to 9 (M).
  - /damage, /accuracy, /calculator: capture formulas and how the page computes them (front end JS), store as our formulas with citation (M each).
  - /npcs?role=Shop and each NPC page (e.g. /npcs/river): what it sells; each item page (e.g. /items/long-sword): requirements, NPC price, current meso value, stats and range, item id (L for all; resumable crawl).
  - /market: megaphone-derived values, compare with cozy (S).
- 5.2 cozy.markets [Ext][Chrome] M
  - Item page: capture trends, price history ranges, sold data; used by 2.3 and 3.1.
  - Check the API for sold lists and history ranges beyond a week (2.3.4).
- 5.3 meso.watch [Chrome][You] M: capture by browsing (site blocks automation); typical sale prices per stat tier for scroll/claw models.
- 5.4 msclassicfashion.com [Chrome][FE] L: study UI (worn pieces left, centre preview, right picker by hat/top/bottom, left header, bento boxes, icons); copy the interaction into Sin Builder's equip window (preview + picker). Capture item/icon data with credit.
- 5.5 meowdb.com [Chrome][Ext][BE] XL (you browse, extension parses cards; permission emailed, credit in CREDITS)
  - item-db (e.g. 699 Steel Slain: req, W.ATK, slots, attack speed, multipliers, reach), equipment lists by subtype.
  - classes/thief (bento sections), formulas (stats, accuracy, targeting, damage dealt/taken; "on this page", step 1.., sub pages), npc-shops (by category, e.g. Scroll Seller), citizenship (ranks and unlocks such as Guardian of the Village: Gloves attack scroll Lesser 100k), crafting.
  - Parser per page type (S-M each), fixtures and tests.
- 5.6 henesys.store [Chrome][FE] M: study profile/equipped preview/live preview layout; implement saved profiles in Sin Builder.
- 5.7 kerning.gg [Chrome][Ext] M: study front end/back end/API; megaphone buy/sell prices; scan and keep notes for later (no data import yet).
- 5.8 Nexon pages and wikis (Fandom etc.) [Chrome][You] M: browse with the extension; Fandom blocks automation.
- 5.9 maplestory.io sprites [FE] S: approved; Classic ids differ from GMS, so only use where ids match, mark as unverified otherwise.

## 6. Extension
- 6.1 Panel: dark/light, icons in lists, type-to-search, update banner, categories, sort by last scan, export per category (partly done) [Ext] M to finish.
- 6.2 "+ Items on this page" and "Scan all pages" through the list API instead of DOM links [Ext] S.
- 6.3 Cheap-item alert rule editor (per stat, window, price) [Ext][FE] M.
- 6.4 Equip-db job options: subs, jobs, max level, resume, only missing [Ext] S.
- 6.5 New job kinds: nx-snapshot (2.3.1), nx-history (2.3.3), scroll-data (3.1), site-capture crawl with allow-list [Ext] L.
- 6.6 Network/HTML/CSS/JS capture store with size limits and a viewer page in the hub [Ext][BE] M.
- 6.7 Robustness: job queue in the hub with retries, visible progress bar and ETA, polite gate, stop button [Ext][BE] M.

## 7. Back end (hub)
- 7.1 Schema v5: item stats with ranges, listing condition (clean/pre-scrolled/percentile), price history by day, NX snapshots, scrolls, shops, recipes, citizenship, sources per field [BE] L.
- 7.2 API: `/api/scrolls`, `/api/listings`, `/api/history`, `/api/nx/portfolio`, `/api/shops`, `/api/recipes` [BE] L.
- 7.3 Data root separation (0.1), backups/export of the DB [BE] M.
- 7.4 Tests, migration tests on a copy of the DB (never the real one) [BE] M.

## 8. Shared UI / UX (best practices)
- 8.1 Bento layout system: grid cells spanning rows/columns, collapsible left header, "on this page" jump list, step blocks, rounded corners, transparency, outlines [FE] L.
- 8.2 Item picker + live preview component (msclassicfashion style) [FE] L.
- 8.3 Filter builder, sortable tables with sticky headers, empty/loading/error states, keyboard and screen-reader support, mobile widths [FE] M.
- 8.4 Item page component linked from every app (4.1) [FE] M.
- 8.5 Visual feedback and effects (hover, press, toasts, skeletons) per the sites you like, respecting reduced-motion [FE] M.

## 9. Personal apps (separate data roots, never public)
- 9.1 Planner/to-do, resume builder, factuur/offerte maker use the shared shell and their own `data/personal/*` store [FE][BE] L total.
- 9.2 Per-app backup/export and "nothing leaves this PC" note [BE] S.

## Suggested order
1. Section 0 + 1 (structure, finish current work), 2. Gear Scanner (2.1) and multi-stat filters, 3. NX Ledger snapshot (2.3.1-2) then discover how far history goes (2.3.4), 4. Scroll data + maths (3), 5. site studies and imports (5), 6. UI upgrades (8), 7. personal apps (9).
What I need from you: keep Chrome signed in on cozy.markets, browse meso.watch/meowdb/Fandom pages with the extension on when asked, and tell me which section to start.

## 10. UI/UX, full stack and protection (added after the site review, see UI-RESEARCH.md)
- 10.1 Shared shell v2 [FE] L: full-height collapsible left nav flush to the window edge, grouped sections, app switcher with item icons, "by or1n" header button, universal prefs (theme, cursor size, nav position/collapsed) read before first paint. Status: in progress.
- 10.2 Dark theme redesign [FE] M: own palette with 3 surface levels, warm accent, contrast checked (WCAG AA). Status: in progress.
- 10.3 Item-centred Scroll Lab [FE] L: category tabs, icon picker, big icon, stat chips, analysis tiles. Status: in progress.
- 10.4 Listing quality [BE][Math] M: age filter (minutes 0-59, hours 1-24), outlier removal (under 30% of the state's median), "gone" listings via re-scan; later sold history and kerning.gg megaphone check. Status: in progress.
- 10.5 Item page + formulas wiki in our own style [FE][Docs] L (meowdb/henesys layouts, "On this page").
- 10.6 Back end quality [BE] M: input validation on every route, rate limit and time-outs, request logging, SQLite indexes and migrations tests, backups; optional TypeScript JSDoc types for the shared libraries; lint + format; CI on GitHub.
- 10.7 Protection [BE] M: pre-commit secret/private-path check, .gitignore audit, private data roots, if ever hosted: auth, rate limits with growing time-outs, robots.txt, security headers.
- 10.8 Sprites from maplestory.io where ids match (Classic ids differ from GMS) [FE] S.

## Status (updated 4 Dec 2026, rough % of each section)
- 0 Repos/privacy: 40% (shared UI repo has its history; hub, extension, apps, tray committed; pre-commit private-data check not done)
- 1 Finish current work: 75% (equip-db done, stats ranges, multi-filter in pickers; save-what-I-browse toggle and extension panel filters open)
- 2 Three tabs: Gear Scanner 35% (scan buttons per item/category in Scroll Lab), Sin Workbench 70% (Character page), NX Ledger 5%
- 3 Scroll Lab: 65% (one item page, per-slot phases, chaos, fee, outliers; sold history, shop name, per-scroll gains still missing)
- 4 Knowledge/wiki: 15% (game ids from kerning.gg and msclassicfashion stored)
- 5 Site capture: 30% (viewed, stack probes; meowdb/meso.watch stay view-only)
- 6 Extension: 60% (429 back-off, ids, equip-db; g2g meso price, NX history jobs open)
- 7 Back end: 55% (migrations 5-7, external ids, rate limits)
- 8 Shared UI: 70% (sidebar, dark theme, piece picker, menus; top header tidy)
- 9 Personal apps on the shared shell: 0%
- 10 UI/UX research items: 60%

## Update 4 Dec 2026 (evening)
- Scroll facts from henesys.gg item pages: 139 scrolls with success rate, gain and destroy chance in `data/knowledge/scrolls.json` (Chaos = 10%, 50% destroyed on failure, not 90%); Scroll Lab reads them. ~70%
- Listings now keep shop name, shop title, channel, room, map and the price before (extension 0.8, hub migration 9); "Unavailable" removes a listing for good, with a Removed section to bring it back. Needs a re-scan to fill old items.
- Scroll Lab: route as bento cards, merching as cards, ★ Favourites tab, eye icons, clean roll range (±10%).
- Header sections and apps can be dragged to reorder (remembered per browser).
- Open: cozy sold/history capture (cozy answered 403 to a guessed history address: do not guess endpoints; read the real call from the page's own Price history click), NX "Get missing history", meowdb cross-check of scroll gains, hair/face names.
