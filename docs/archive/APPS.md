> **Archived 2026-12-13: history, not current.** Audits skip this file; see `docs/archive/README.md`.

# Web apps: list and status

Shared rule: every app takes UI parts from `shared/UI-DATABASE.md`. Data, maths and each app's own look stay in
the app. Sources are cited in each app's `CREDITS.md`.

## MapleStory Classic (MSC)

| App | Folder | Start | What it does | Status |
| --- | --- | --- | --- | --- |
| Pot Checker | `msclassic/pots` | `npm start` (port 8765) | Meso per HP/MP from imported meso.watch and cozy.markets CSVs | Working; tests pass |
| Thief Planner | `msclassic/pots/planner.html` (linked from Pot Checker) | same server | Scroll cost simulator, damage builder (unverified formula), equip window, budgets and goals, star sets, market export import with cozy.markets links | Working on shared UI; data sections empty (no verified source yet); not yet checked in a browser |
| Market export extension | `msclassic/pots/extension` | load unpacked in Chrome | Exports listings from cozy.markets/meso.watch pages you open (no crawling) | Written; selectors not yet tested on the live site |
| Market | `msclassic/apps/market-compass` (hub, `/compass/`) | Start the hub | Inflation per day, cheapest day after release, what beats inflation (hold, grow, swing) | Working on crate data; cleaner with the market capture |
| Cash Portfolio | `msclassic/cash` (hub 8770, /nx-portfolio/) | `Start Cash Portfolio.cmd` | Track Cash Shop items in meso and real money, price history | Working |

Not started: equip database levels 0–60, all claws, all stars, buffs, monster defence and potion data.

## Personal and work

| App | Folder | Status |
| --- | --- | --- |
| Personal planner / to-do | `personal/planner` | Exists; not reviewed in this session |
| CV / resume maker | `work/cv` | Exists; not reviewed in this session |
| Offerte / factuur (quotes and invoices) | `work/invoices` | Exists; not reviewed in this session |

## Tools and dev

| App | Folder | Status |
| --- | --- | --- |
| App inventory | `dev/app-inventory` | Exists; start with `Start App Inventory.cmd` |
| Graph capture | `tools/graph-capture` | Exists; not reviewed in this session |

## Shared

| Part | Folder | Status |
| --- | --- | --- |
| Shared UI, UX and server helpers | `shared/` | Rules in `shared/UI-DATABASE.md`; forms, slots and editable rows added this session |

Focus for now: the MSC apps. Personal and work apps are listed so every one can be moved onto the shared system later.
