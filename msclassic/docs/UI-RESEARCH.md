# UI/UX research: what the reference sites do (viewed in your Chrome, 3 Dec 2026)

Pages were only viewed one at a time as you asked (screenshots and computed styles). No bulk data was taken from sites whose robots.txt forbids automated reading (meso.watch, meowdb, Fandom); see data/research/robots/SUMMARY.md.

## Patterns to copy (all of them share the same shell)
| Site | What it does well | Take for our apps |
| --- | --- | --- |
| henesys.gg | Sidebar 250 px wide, full window height, hugging the left edge, collapse chevron at the top. Grouped sections with tiny uppercase labels (Guides, Tools, Community), small coloured icons, "Light mode" and "Sign in" pinned to the bottom. Text #e6edf3, font Titillium Web, cursor set from CSS variables (MapleStory cursors). Page content on translucent dark cards over a game-map background. | Our left nav: 100% height, flush left, collapsible to icons only, grouped, theme and cursor at the bottom. |
| henesys.gg/scrollsim | Row of item icons at the top; click one and the stats appear in a side panel; "scroll log" panel. Very dark navy, thin borders. | Item picker row + stats side panel + log of attempts for Scroll Lab. |
| henesys.gg item page | Stats with ranges ("ATK +27 (24-30)"), item id, NPC price, current meso value, buttons "List this item" / "Find on market". | Item page layout: big icon, stat chips with range, price block. |
| msclassicfashion.com | Left sidebar full height; centre preview on a neutral canvas; left "Worn pieces" list with slot names; right "All pieces" grid with tabs (Equipment/Hair/Face), search and filter; bottom outfit bar. Orange primary button, very dark neutral background. | Sin Builder / Scroll Lab item picker: category tabs at the top, icon grid, search, large preview in the middle. |
| henesys.store | Three columns: slots grid (equipped), live preview, editor panel; profiles at the bottom; playful map header. | Equip layout with profiles and a live preview. |
| kerning.gg | Smega tracker: live list of listings with age ("1m ago"), price, "vs recent" (e.g. 4% over, 3% under), detail panel with a price-history chart and recent smegas; filter chips (All / Selling / Buying) and a category rail. Dark purple, one gold accent. | Show listing age and "vs usual" everywhere; use megaphone feed later to confirm listings are still live. |
| meowdb.com | Left sidebar with search at the top and grouped database sections; page "On this page" jump list; bento cards (strengths/weaknesses, tools, build at a glance); formulas as step blocks with code boxes. | "On this page" list; formula blocks; section cards. |

## Rules for our shared shell (to implement in shared/)
1. Navigation lives in one component: full-height, flush to the window's left edge, collapsible (icons only), remembered. Top and right placement stay as options.
2. App switcher is part of the navigation (not the footer), each app with its own item icon: Sin Builder = claw, Scroll Lab = scroll, Potion Market = red potion, NX Portfolio = cash item.
3. "Created by or1n" is a button in the header.
4. Theme (light/dark), cursor size, nav position and collapsed state are universal: stored once (hub prefs plus a cookie-free localStorage key shared by every 127.0.0.1 app) and read by every app before first paint.
5. Dark theme gets its own palette (not an inverted light one): near-black blue surfaces, 3 elevation steps, one warm accent, high-contrast text, softened borders; light theme stays as is.
6. Item-centred pages: category tabs at the top, icon grid / picker, big icon, stat chips, price block, then analysis tiles.
7. Every table: sortable, sticky header, empty/loading/error states.

## Data lessons from the sites
- Listings need an age (minutes/hours) and must be re-checked: a lowball listing that has vanished must not drive advice. Rule: ignore listings older than the chosen age, and drop any listing priced under 30% of the median of its own state (mistakes, sniped or gone).
- henesys.gg item pages carry the stat range and item id (good source for the "above/below average" call); meowdb item cards carry requirements, NPC sell-back and attack data.
- kerning.gg shows buy and sell intent with "vs recent": useful later for resale.

## Security and protection of your code and data (best practices)
- Servers bind to 127.0.0.1 only (done). Keep it that way; never expose the hub to the network.
- Private data (personal apps, DB, captures) outside any public repo; pre-commit check for secrets and private paths.
- If a public site is ever served: rate limiting per IP with growing time-outs (429 + Retry-After), bot rules in robots.txt and meta noindex, no directory listing, CSP and security headers (already in shared/node/http.mjs), build output minified, no source maps, no secrets in the front end, authentication on any write endpoint.
- Code is still readable in the browser by design; real protection is not publishing private repos and not shipping data files.

## How the sites are built (probed in your Chrome: scrolled, inspected styles, listed network calls)
| Site | Front end | Data/back end seen | Design tokens |
| --- | --- | --- | --- |
| henesys.gg | Next.js (Turbopack chunks, 2 stylesheets, 730 DOM nodes), font Titillium Web, Google AdSense | `/api/market/recent`, Supabase REST (`…supabase.co/rest/v1/listings`), static `/data/search-index.json` for the Ctrl+K search | Dark = GitHub-style: background #0d1117, secondary #161b22, tertiary #21262d, border #30363d, text #e6edf3 / #b1bac4 / #8b949e, accent #ffab40 (hover #ffb74d, bg #ffab4026), cards translucent (#161b22d9) with a faint top sheen, tone colours (success #7ee787, warning #e3b341, danger #ff7b72, info #79c0ff each with a 15% tinted background), rarity colours (common #7cc47f, rare #6cb4f0, very rare #f07070, extremely rare #cda0e6), type scale display 2rem / title 1.375 / heading 1.0625 / body .9375 / small .8125 / label .75 (letter-spacing .06em), page widths 720 / 960 / 1200. Theme via `[data-theme]` on html. Cursor images via CSS variables. |
| msclassicfashion.com | Server-rendered app with client islands; sidebar full height | `/api/auth/get-session`, static JSON per item `/maple/characters/items/<game id>-<hash>.json` (real Classic item ids such as 1302001) and `/maple/characters/index.json` | Neutral near-black, orange primary button. The `/maple/...` JSON is the renderer's data (sprites by game id): the best lead for icons that match Classic ids. A second fetch of index.json failed, so I stopped (not hammering). |
| kerning.gg | Next.js, font Nunito, 2,244 DOM nodes, night-city illustration | `/api/smega-history`, static `/game/item-index.json` (item index with game ids), item pages `/item/<game id>-<slug>` (e.g. 1332016-sai) | `--text:#ece9f5; --muted:#aaa4c6; --accent:#f5a524; --neon:#ff4fa3; --ask:#6fe3ef; --under:#13102a; --board:#050409`, 2px rules (#342d58). |
| henesys.store, meowdb.com, meso.watch, cozy.markets | Seen in screenshots only so far (layouts above). Deeper stack probes still to do; meowdb and meso.watch stay view-only per their robots rules. | cozy: `/api/items`, `/api/items/<id>`, `/api/icons/<id>.png` (already used). | |

Takeaways for us
- Dark palette: adopt the henesys.gg token structure (background / secondary / tertiary, border, three text levels, accent, tone pairs) with our own colours; add the translucent card + sheen.
- Item index files (kerning `/game/item-index.json`, henesys `/data/search-index.json`, fashion `/maple/characters/index.json`) are the quickest way to get Classic game ids, names and categories: ask you to open them once and let the extension capture them.
- Supabase/REST is how henesys.gg serves live listings; their data is theirs, so we only read what you browse.
