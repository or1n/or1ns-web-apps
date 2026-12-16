# Is the roadmap still right? (review of 2026-12-16)

Checked against the code, the live system and what you said today: no NAS and no work platform for now, one Watcher, an apartment app, a shared UI library for everything, independent repos that lean on shared parts.
Verdicts: **DO** (worth doing now), **LATER** (right idea, not needed yet), **PARK** (only matters when the app is exposed or moved), **DROP** (outdated or already covered), **DONE**.

## What actually improves the system (measured, in order of payoff)

| # | Finding | Evidence | Fix | Status |
|---|---|---|---|---|
| 1 | Captured pages store the same scripts and style sheets again on every visit | `hub/data/research`: 68.5 GB, 664,000 files in 13 days; 38 GB `.js`, 12.5 GB `.css`; first 5000 files checked: 99 % duplicates | hash store + hard links for new captures; `scripts/dedupe-captures.mjs` for the old ones | new captures DONE; old ones: tool built, dry run measured, applying needs your yes |
| 2 | Each capture re-scanned all captures, freezing the hub | event-loop p99 7.3 s, max 14.8 s | the passes run once after a burst | DONE |
| 3 | Big list answers | `/api/market/latest` 14.8 MB / 4.2 s | paging + byte budget on 6 routes | DONE |
| 4 | Double data: the cozy.markets scans live in the database and as 2,282 JSON files (115 MB) | `cozy-markets/` vs tables `scans`, `listings` | keep the database as the one copy; archive the JSON after a backup | LATER (small) |
| 5 | Recording folders grow without limit | `buffwatch/` 377 MB, 4,004 files | keep the last N sessions | LATER (small) |
| 6 | Unknown cost of single queries | B10 step 2 not done | log queries over 100 ms | DO (small) |
| 7 | Types for most page code | 161 errors left | batch by file | LATER |
| 8 | Safety on this PC | Host check, pinned extension, write token, one CSP, guard rate limits, robots.txt and bot user-agent blocks (for non-local clients) | nothing more needed until the hub is reachable from outside | DONE for local use |

Anti-scraping and bots: the guard already refuses known scraper agents and floods and answers `robots.txt` with `Disallow: /` for anyone who is not this PC; that only matters once something is reachable from outside, so C10 waits with the NAS.

## Every open roadmap item

| Item | Verdict | Why |
|---|---|---|
| B2 extension boundary | DO (small) | per-site content scripts; the "ingest token" step is DROPPED: the pinned extension id (G4) and the write token (G7) do that job |
| B3 paging | DONE | search index step LATER |
| B4, B5, B10 | DONE except: B10 slow-query log (DO small), B5 off-device copy (PARK, needs the NAS) |
| B6 inert captures | DO | now also holds the retention rule: do not store third-party scripts you never read (only fashion needs them) |
| B7 no inline styles in the CSP | LATER | real safety gain, big visual-check cost; do after the shared UI is stable |
| B8 shared data states | DO (small) | one loading/empty/error look for every app: part of the shared UI library you want |
| B9 formulas on the server | LATER | the rule "maths on the server" is right, but this is a large move with no problem it fixes today |
| C1 login, C2 profiles, C3 Personal login | PARK | one user, local only; C1's core is built and off |
| C4 one id per item | DO | the biggest "no double data" item in the database (six sources, several ids) |
| C5 big tables | DO | pages stay fast as lists grow |
| C6 browser test gates | LATER | `scripts/e2e.mjs` exists; add axe later |
| C7 split big files | LATER | readability only |
| C8 heavy reads off the main thread | LATER | the stall was the capture passes, now fixed; re-measure first |
| C9 NAS staging, C10 repeat offenders, C11 security review | PARK | all need the hub reachable from outside |
| D1 | DO (rest) | store the notable stats per scan |
| D2, D3, D9 | DROPPED by you | |
| D4 NX Ledger | DO | NX Portfolio has no daily history |
| D5 Scroll Lab maths | CHECK FIRST | `formulas/scroll/` already has engine, hot (merching), prices and risk with tests: most of D5 may exist; list what is missing before building |
| D6 knowledge base and wiki | LATER | overlaps the Wiki and item routes; wait for C4 |
| D7 site captures, D8 extension jobs | LATER | after B6 |
| E1 to E4 (HUD templates, readers, trackers) | MERGED into Phase W, One Watcher | |
| E5 Maple UI kit | DO after W1 | it is the shared UI library's Maple look |
| E6 icons everywhere, E7 housekeeping, F1 to F9 screenshots | LATER | |
| G12 route table | DO in batches, as files are touched | |
| G13 axe | LATER | |
| H1 to H8 (containers, Kubernetes, work platform) | PARK | you said NAS and the work platform are not for now |
| New: Phase W One Watcher | DO (first big feature) | `docs/WATCHER-PLAN.md` |
| New: P1 Home Inventory (Personal) | DO (after W1) | new repo `personal/home-inventory` |

## The Dec 4 plan: which parts were outdated

Of its nine items, three you removed (D2, D3, D9); D5 mostly exists already; D6 and D8 overlap what the Wiki and the extension do. D1, D4, D7 are still real. The Dec 4 file is history: nothing in it is a current fact.
