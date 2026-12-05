# Market Compass

Served by the hub at `http://127.0.0.1:8770/compass/` (start the hub; the tray lists it).

It answers three questions from the hub's price history:

1. **How fast do prices drift (inflation)?** A chain-linked daily index: each day's typical price change across a basket of items. Three baskets are shown and the cleanest available one is the headline figure: items outside any crate (steady supply), scroll sale prices, and crate items after their sale ended (this one also contains the recovery once supply stopped, so it overstates drift; the app says so).
2. **When are crate items cheapest?** Median price path since release (inflation taken out), the day each item hit its low, and per crate: low day, low against opening price, price now against the low.
3. **What beats inflation?** Every item gets a real return (after drift and the 3% sale tax), the share of days it stood above its start, its daily swing, and how many sell a day, then one of five plays: Hold, Grow, Swing, Keeps pace, Avoid (see `hub/formulas/inflation.mjs`, `plays`).

Maths: `apps/hub/formulas/inflation.mjs` (tests: `inflation.test.mjs`). Report: `apps/hub/lib/market-inflation.mjs`, served at `/api/inflation`. The NX Portfolio shows the same drift as a line ("Paid, if it had only kept up with inflation") and a note above its chart.

## Getting a cleaner number

Only crate items have a long history today. The extension (v0.26+) lists `Market:` sets next to the crates on any meowdb item page (scrolls, stars and ammo, earrings and accessories, weapons, armour, potions): press **Scan all missing**. It skips what the hub already has. The Data tab shows what is done.

Real return looks backward. Items that began far below their later level show a large number that will not repeat; use the cheapest-day curve for timing.
