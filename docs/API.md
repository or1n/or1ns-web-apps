# The hub API

## What it is
The MSClassic hub (`msclassic/apps/hub/server.mjs`) is a small local web server on `http://127.0.0.1:8770`. Besides the pages
(`/hub/`, `/sin-builder/`, `/scroll-lab/`, `/compass/`, `/nx-portfolio/`) it answers JSON under `/api/...`.
This is a REST-style HTTP API: a GET reads, a POST writes, every answer is JSON. It listens on 127.0.0.1 only, so only
this PC can reach it. `GET /ready` and `GET /health` say whether it is up.

## Routes, grouped (file in brackets)
| Group | Routes |
| --- | --- |
| Items and prices (`routes-api.mjs`) | `/api/items`, `/api/items/:id`, `/api/prices`, `/api/categories`, `/api/sources`, `/api/version`, `/api/shutdown` |
| Hub database browser (`routes-hubdb.mjs`) | `/api/hub/items`, `/api/hub/tree`, `/api/hub/gaps`, `/api/hub/...` |
| Game data from the client (`routes-game.mjs`) | `/api/game/...` (items, maps, mobs, NPCs, quests, scrolls, skills, health) |
| Market (`routes-market.mjs`) | `/api/listings`, `/api/sales`, `/api/history`, `/api/history-batch`, `/api/price-points`, `/api/prices/list`, `/api/market-snapshot`, `/api/market-by-type`, `/api/market-calibration`, `/api/inflation`, `/api/forecast`, `/api/overview`, `/api/cash-insights`, `/api/scroll-prices`, `/api/scroll-usage`, `/api/price-by-stat`, `/api/variants`, `/api/item-detail`, `/api/item-places`, `/api/item-stats`, `/api/items/lookup`, `/api/items/relink`, `/api/listing-flags`, `/api/hunt`, `/api/equip`, `/api/worn`, `/api/meso-prices`, `/api/megaphone`, `/api/external-ids`, `/api/classicrank/...`, `/api/icons/...`, `/api/icon`, `/api/jobs`, `/api/pace`, `/api/rate-limits`, `/api/prefs`, `/api/prefs/doc/:app` (per-app, per-profile settings document: GET with ETag, PUT with newest-wins and a 512 KB cap; `routes-prefs.mjs`), `/api/export`, `/api/export/status`, `/api/export/verify` (backup file with manifest, this PC only; `routes-export.mjs`), `/api/appstate`, `/api/scanned-items`, `/api/ext-log` |
| Reference and wiki data (`routes-data.mjs`) | `/api/reference`, `/api/coverage`, `/api/coverage-of`, `/api/data-gaps`, `/api/gap-ids`, `/api/scan-plan`, `/api/crate-index`, `/api/crate-queue`, `/api/crates`, `/api/crafting`, `/api/npc-shops`, `/api/skills`, `/api/skill-build`, `/api/fashion`, `/api/fashion-items`, `/api/looks-catalog`, `/api/looks-available`, `/api/aliases`, `/api/rules`, `/api/alerts`, `/api/meowdb/card`, `/api/meowdb/api-capture`, `/api/mesowatch/item` |
| BWatcher and overlay (`routes-data.mjs`) | `/api/buffs`, `/api/buffwatch/...` (state, events, sessions, frames, commands), `/api/overlay`, `/api/overlay/live`, `/api/overlay/alert` |
| Extension ingest (`server.mjs`, `routes-extension.mjs`) | `/api/ingest`, `/api/catalog`, `/api/research/capture`, `/api/extension/build`, `/api/db/summary`, `/api/db/latest`, `/api/market/latest`, `/api/storage` |

`node scripts/doctor.mjs` lists every endpoint with ok or FAIL.

## Why the suite uses it
One database (`hub/data/msclassic.db`) serves every app. The Chrome extension posts what it reads on cozy.markets, meowdb,
meso.watch, ClassicRank, kerning.gg and msclassicfashion; BWatcher posts buff state; the wiki and the apps read prices,
items and game data. Because they all go through the same routes, the server does the checks (validation, item-id
resolution, merges, parameterized SQL, DTOs instead of raw rows) once, and no app opens the database file itself.

## Pros and cons
Pros
- One source of truth; no copies drifting apart.
- Every client speaks plain HTTP and JSON: JavaScript, C# and the extension all work the same way.
- Rules live in one place on the server (validation, rate limits, CSP, logging to `data/logs`).
- Local only: fast, works offline, nothing exposed to the internet.

Cons
- Every app needs the hub running; if it is down, apps show no data (the tray restarts it).
- Many routes in a few large files; the contract is only described here and in the code (no OpenAPI file yet).
- No login: safety rests on binding to 127.0.0.1 and the origin checks, so it must never be opened to the network as is.
- One process: a slow request or a long import can hold up others.

## How others use APIs
- Public web services (GitHub, Stripe, weather services) offer REST or GraphQL APIs over HTTPS with API keys or OAuth
  tokens, versioned URLs (`/v1/...`), rate limits and an OpenAPI description that generates client code.
- Apps with a backend usually do what this hub does: the browser or mobile app never touches the database, it calls the
  backend's API.
- Desktop and local tools (Docker, VS Code language servers, game overlays) often run a local server on `localhost`,
  like this hub, because every language can speak HTTP.
- Larger systems add an API gateway in front of several services, and use message queues or WebSockets when updates
  should be pushed instead of polled.
