# How the repositories fit together (2026-12-16)

Goal you set: every repository stands on its own, and they all lean on shared parts so the same things (look, saving data, safety, speed) are solved once.

## The picture

```
shared/            one repo: the UI/UX library, the server kernel, security rules, tray, docs
   js/ design/ vendor/ node/ ...      every web app of every suite takes parts from here
        |
        +-- MSClassic suite  (hub, port 8770)   apps: sin-builder, scroll-lab, market, nx-portfolio, [potion-market archived], buff-watch
        |       the hub owns the ONE database (msclassic.db) and the API; apps ask it for data
        +-- Personal suite   (port 8780)        apps: planner, invoices, resume, splitter, app-inventory   (each its own repo)
        |       data = JSON files per app in your user folder (versioned, atomic writes), no shared database
        +-- Monoframe suite  (port 8790)        its own repo
```

## What is shared (the same for everything)

| Concern | Where it lives | Rule |
|---|---|---|
| Look and feel, layout parts, tables, filters | `shared/js`, `shared/design`, `shared/UI-DATABASE.md` | An app takes parts and passes options. It never copies a part. New parts go in `shared/` with a test and an entry in `UI-DATABASE.md`. |
| Where an app's own layout and settings are saved | `shared/js/central-store.mjs` | The page saves in localStorage as usual; the store copies those keys to the suite's server (`/api/appstate`). Suite-wide keys (theme, header, cursor, arrangement) are shared by every app of the suite; other keys belong to the app named by the first part of the path. So an app has its own layout, kept by the suite's hub, and survives cleared browser data. |
| Server kernel: security headers, Host check, rate limits, request ids, logs, health, metrics, route table, paging | `shared/node` | Every suite server is `createSuite(...)` and apps are mounted as `{ prefix, handler }`; no app opens its own port. |
| Safety | `shared/security.json`, `shared/node/guard.mjs` | One CSP, one Host check, pinned extension id, write token for sensitive writes, login core ready but off. |
| Saving data | MSClassic: SQLite in the hub (named migrations, WAL, daily snapshot with a restore check). Personal and Monoframe: versioned JSON with atomic writes (`shared/node/versioned-json.mjs`). | The browser never holds the only copy. |
| Tests and checks | `scripts/check.mjs`, `scripts/e2e.mjs`, `scripts/live-check.mjs` | Same gate for every repo. |

## What stays independent

- Each app is its own repository with its own version, README, tests and release (`node scripts/release.mjs <folder> "message"`). The umbrella repo `or1ns-web-apps` only pins which version of each is checked out together.
- An app talks to the world only through its suite's API and the shared parts. It does not read another app's files or database tables.
- `personal/`, `monoframe/` and `tools/` are separate repos the umbrella does not track.

## Rules that keep it lean

1. **One owner per fact.** A fact lives in one place: prices and items in the hub database, an app's settings in the central store, pictures in the game extract. If two places hold it, one is a cache and says so.
2. **Ask for what you need.** List routes take `fields=` and are paged (`limit`, `cursor`); an app asks for the columns and rows it draws, not whole tables.
3. **Maths on the server, drawing in the page.** Prices, scoring and the like are computed by tested modules; pages only show.
4. **Heavy work once.** Passes that scan everything run after a burst of events, not per event.
5. **No double data on disk.** Page captures share identical scripts and style files through a hash store (`research/blobs`).
6. **An app that is not used any more is archived,** not left half-alive (Potion Market, December 2026).

## Measured on 2026-12-16 (what these rules are worth)

| Where | Number | Verdict |
|---|---|---|
| Page captures `hub/data/research` | 68.5 GB in 13 days, 664,000 files; 38 GB of it `.js`, 12.5 GB `.css` | The one big waste: the same site scripts saved on every visit. New captures now share them; a tool (`scripts/dedupe-captures.mjs`) measures and fixes the old ones. |
| `cozy-markets/` JSON scans | 115 MB, 2,282 files, also in the database (`scans`, `listings`) | Double data; the database is the truth, the JSON could be pruned after a backup (not done). |
| Database | 159 MB + 132 MB WAL; backups 1.2 GB for 7 days | Healthy. |
| `buffwatch/` frames | 377 MB, 4,004 files | A recording folder; needs a retention rule (keep the last N sessions). |
| Event loop | p99 7.3 s before, 0.04 s after the capture fix | Fixed. |
