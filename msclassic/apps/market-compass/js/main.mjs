// Market Compass: how fast prices drift (inflation), when crate items are cheapest, and which items beat drift.
// All numbers come from the hub (/api/inflation, built in hub/lib/market-inflation.mjs from formulas/inflation.mjs); this file only draws them.
import { initShell, loading } from "/shared/js/shell.mjs";
import { hub, getNewData } from "/shared/js/hub.mjs";
import { esc, fmt, meso, pct, tile, chip, table, bindSort } from "/shared/js/bento.mjs";
import { renderSeriesChart } from "/shared/js/chart.mjs";
import { mathLogicHtml } from "/shared/js/math-logic.mjs";

const $ = (s, r = document) => r.querySelector(s);
const status = (t) => { const el = $("#status"); if (el) el.textContent = t; };
let INF = null;
const F = { group: "", play: "", q: "", minSold: 0 };
const SORT = { items: { key: "net", dir: -1 }, crates: { key: "start", dir: 1 } };
const BASE = new Date(2026, 0, 1).getTime();                // x axis for "days since release" charts: day k sits k days after this date
const dayLabel = (t) => "day " + Math.round((t - BASE) / 864e5);
const signed = (v, d = 0) => (v == null ? "—" : (v >= 0 ? "+" : "") + pct(v, d));
const tone = (v) => (v == null ? "" : v >= 0 ? "pos" : "neg");

const PLAY = {
  hold: { label: "Hold", tone: "good", how: "Beats inflation, calm, and sells easily. Park mesos here while you are away." },
  grow: { label: "Grow", tone: "info", how: "Beats inflation but jumpy or thin. Keep the position small and sell into strength." },
  swing: { label: "Swing", tone: "warn", how: "Jumpy and liquid. Day trade it: buy dips, sell rises, in and out within days." },
  pace: { label: "Keeps pace", tone: "muted", how: "Moves with inflation: holding earns nothing extra." },
  avoid: { label: "Avoid", tone: "bad", how: "Loses to inflation: sell and hold something else." },
};

function overview() {
  const b = INF.best, w = INF.buyWindow;
  const chips = `<div class="stat-chips">
    <span class="stat-chip"><small>inflation a day</small>${(b.perDay * 100).toFixed(2)}%</span>
    <span class="stat-chip"><small>a week</small>${signed(b.perWeek, 1)}</span>
    <span class="stat-chip"><small>a month</small>${signed(b.perMonth, 0)}</span>
    <span class="stat-chip stat-chip--${b.confidence === "high" ? "good" : b.confidence === "medium" ? "info" : "warn"}"><small>confidence</small>${esc(b.confidence)}</span>
    ${w ? `<span class="stat-chip"><small>crate items cheapest around</small>day ${w.day} after release (${pct(w.ratio, 0)} of the opening price)</span>` : ""}
  </div>`;
  const basis = `<p class="small muted">Measured from ${esc(b.why)}: ${b.items} items over ${b.daysUsed} days.${b.contaminated ? " <strong>Careful:</strong> this is the best the hub has so far, and it includes the price recovery after a crate stops selling, so true inflation is lower. Capture the rest of the market (the Data tab) for a clean number." : ""}</p>`;
  const bk = INF.baskets, mk = (k, name, cls) => ({ key: k, name, cls, points: (bk[k]?.days || []).map((d) => ({ t: Date.parse(d.t + "T12:00:00Z"), y: d.index, note: `${d.n} items` })) });
  const series = [mk("market", "Items not in a crate"), mk("scrollSales", "Scroll sales"), mk("cratesSettled", "Crate items after their sale")].filter((s) => s.points.length);
  const colors = { market: "#4cc38a", scrollSales: "#5aa9ff", cratesSettled: "#ff9f43" };
  series.forEach((s) => { s.color = colors[s.key]; });
  const life = INF.life || [];
  const lifeSeries = [
    { key: "mid", name: "Typical item", color: "#4cc38a", points: life.map((x) => ({ t: BASE + x.k * 864e5, y: x.ratio, note: `${x.n} items` })) },
    { key: "lo", name: "Cheaper quarter", color: "#5aa9ff", cls: "is-dashed", points: life.map((x) => ({ t: BASE + x.k * 864e5, y: x.lo })) },
    { key: "hi", name: "Dearer quarter", color: "#ff7a7a", cls: "is-dashed", points: life.map((x) => ({ t: BASE + x.k * 864e5, y: x.hi })) },
  ];
  const cols = [
    { key: "crate", label: "Crate", cell: (c) => `<span class="strong">${esc(c.crate)}</span>${c.period ? ` <span class="muted small">period ${esc(c.period)}</span>` : ""}`, value: (c) => c.crate },
    { key: "start", label: "Released", cell: (c) => esc(c.start), value: (c) => c.start },
    { key: "items", label: "Items", num: true, cell: (c) => fmt(c.items), value: (c) => c.items },
    { key: "lowDay", label: "Cheapest day", num: true, title: "Median day after release when an item hit its lowest price", cell: (c) => (c.lowDay == null ? "—" : "day " + c.lowDay), value: (c) => c.lowDay },
    { key: "lowVsStart", label: "Low vs opening", num: true, title: "How far under its opening price the low was", cell: (c) => `<span class="${tone(c.lowVsStart)}">${signed(c.lowVsStart)}</span>`, value: (c) => c.lowVsStart },
    { key: "nowVsLow", label: "Now vs low", num: true, title: "Today's price against the low (median item)", cell: (c) => `<span class="${tone(c.nowVsLow)}">${signed(c.nowVsLow)}</span>`, value: (c) => c.nowVsLow },
  ];
  $("#view-overview").innerHTML = `<div class="stack-lg">
    ${tile("Inflation", chips + basis + `<div id="chart-infl"></div><p class="small muted">The index starts at 1 and multiplies by each day's typical price change across the basket (a chain, so items entering or leaving do not bend it). Green is the cleanest basket: items whose supply does not change.</p>`)}
    ${tile("When crate items are cheapest", `<div id="chart-life"></div><p class="small muted">Median across crate items of their price divided by their price in the first days, with inflation taken out. The lowest point is the best day to buy a new crate item; the dashed lines are the cheaper and dearer quarter of items. Items that were never cheaper than on day one (the Founder's crate) pull the line toward day 1.</p>`)}
    ${tile("Per crate", `<div id="crate-table"></div>`)}
  </div>`;
  renderSeriesChart($("#chart-infl"), series, { dense: true, thin: true, unit: "x", digits: 3, empty: "No price history yet." });
  renderSeriesChart($("#chart-life"), lifeSeries, { dense: true, thin: true, unit: "x", digits: 2, xLabel: dayLabel, empty: "Not enough crate history yet." });
  const draw = () => { $("#crate-table").innerHTML = table({ columns: cols, rows: INF.crates, sort: SORT.crates, empty: "No crate history yet." }); };
  draw(); bindSort($("#crate-table"), SORT.crates, draw);
}

const filtered = () => INF.items.filter((r) => (!F.group || r.group === F.group) && (!F.play || r.play === F.play) && (!F.q || r.name.toLowerCase().includes(F.q.toLowerCase())) && (!F.minSold || (r.perDay ?? 0) >= F.minSold));

function items() {
  const groups = [...new Set(INF.items.map((r) => r.group))].sort();
  const counts = Object.fromEntries(Object.keys(PLAY).map((k) => [k, INF.items.filter((r) => r.play === k).length]));
  const top = (k, n = 4, by = (r) => r.net) => INF.items.filter((r) => r.play === k && (k === "swing" || r.net > 0 || k === "avoid")).sort((a, b) => by(b) - by(a)).slice(0, n);
  const liq = (r) => (r.perDay == null ? "" : ` · ${fmt(r.perDay, 0)}/day`);
  const card = (k, extra) => `<div class="play-card"><h3>${chip(PLAY[k].label, PLAY[k].tone)} ${counts[k]} items</h3><p class="small muted">${esc(PLAY[k].how)}</p>${extra}</div>`;
  const list = (rows, f) => `<ul class="small">${rows.map((r) => `<li>${esc(r.name)} <span class="muted">${f(r)}</span></li>`).join("") || "<li class=\"muted\">none yet</li>"}</ul>`;
  const plan = `<div class="plays">
    ${card("hold", "<p class=\"small\"><strong>Long term and parking:</strong></p>" + list(top("hold", 5, (r) => r.net * Math.min(1, (r.perDay ?? 5) / 10)), (r) => signed(r.net) + " real" + liq(r)))}
    ${card("grow", "<p class=\"small\"><strong>Slow profit:</strong></p>" + list(top("grow", 5), (r) => signed(r.net) + " real" + liq(r)))}
    ${card("swing", "<p class=\"small\"><strong>Day trading, the jumpiest and most liquid:</strong></p>" + list(top("swing", 5, (r) => r.vol * (r.perDay ?? 0)), (r) => "swings " + pct(r.vol, 0) + " a day" + liq(r)))}
    ${card("avoid", "<p class=\"small\"><strong>Worst against inflation:</strong></p>" + list(INF.items.filter((r) => r.play === "avoid").sort((a, b) => a.net - b.net).slice(0, 5), (r) => signed(r.net) + " real"))}
  </div>`;
  const cols = [
    { key: "name", label: "Item", cell: (r) => `<a class="item-link" href="/hub/#item-${r.id}">${esc(r.name)}</a>`, value: (r) => r.name },
    { key: "group", label: "Group", cell: (r) => esc(r.group), value: (r) => r.group },
    { key: "from", label: "Comes from", title: "Where new copies come from (crates, crafting, mob drops, NPC shops). Empty = not known yet", cell: (r) => esc((r.from || []).join(", ") || "—") + (r.craftUse ? ` <span class="muted small">used in ${r.craftUse} recipe(s)</span>` : ""), value: (r) => (r.from || []).join(",") },
    { key: "price", label: "Price", num: true, cell: (r) => meso(r.price), value: (r) => r.price },
    { key: "play", label: "Play", cell: (r) => chip(PLAY[r.play].label, PLAY[r.play].tone), value: (r) => r.play },
    { key: "net", label: "Real return", num: true, title: "Return since its first price, after taking inflation out and the 3% sale tax", cell: (r) => `<span class="${tone(r.net)}">${signed(r.net)}</span>`, value: (r) => r.net },
    { key: "share", label: "Days above start", num: true, title: "How often it stood above its starting level in real terms", cell: (r) => pct(r.share, 0), value: (r) => r.share },
    { key: "vol", label: "Daily swing", num: true, title: "Typical day-to-day move in real terms", cell: (r) => pct(r.vol, 1), value: (r) => r.vol },
    { key: "perDay", label: "Sold a day", num: true, cell: (r) => (r.perDay == null ? "—" : fmt(r.perDay, 0)), value: (r) => r.perDay },
    { key: "nominal", label: "Nominal", num: true, title: "Price change before taking inflation out", cell: (r) => signed(r.nominal), value: (r) => r.nominal },
  ];
  $("#view-items").innerHTML = `<div class="stack-lg">
    ${tile("Ways to play", plan + `<p class="small muted">Real return looks backward over the history the hub has. An item that began far below its later level (new crate items do) shows a big number that will not repeat: buy by the same rules (see the cheapest-day curve), do not expect the same multiple.</p>`)}
    ${tile("Every item", `<div class="filters">
      <label class="field"><span class="field__label">Group</span><select id="f-group"><option value="">All</option>${groups.map((g) => `<option${F.group === g ? " selected" : ""}>${esc(g)}</option>`).join("")}</select></label>
      <label class="field"><span class="field__label">Play</span><select id="f-play"><option value="">All</option>${Object.entries(PLAY).map(([k, v]) => `<option value="${k}"${F.play === k ? " selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
      <label class="field"><span class="field__label">Name</span><input id="f-q" type="search" value="${esc(F.q)}" placeholder="search"></label>
      <label class="field"><span class="field__label" title="Hide items that sell fewer than this many a day">Sold a day at least</span><input id="f-sold" type="number" min="0" step="1" value="${F.minSold}"></label>
    </div><div id="item-table"></div>`)}
  </div>`;
  const draw = () => { const rows = filtered(); $("#item-table").innerHTML = `<p class="small muted">${fmt(rows.length)} of ${fmt(INF.items.length)} items</p>` + table({ columns: cols, rows, sort: SORT.items, empty: "No item matches." }); };
  draw(); bindSort($("#item-table"), SORT.items, draw);
  $("#f-group").onchange = (e) => { F.group = e.target.value; draw(); };
  $("#f-play").onchange = (e) => { F.play = e.target.value; draw(); };
  $("#f-q").oninput = (e) => { F.q = e.target.value; draw(); };
  $("#f-sold").onchange = (e) => { F.minSold = Number(e.target.value) || 0; draw(); };
}

// ---------- scan builder: pick what to scan, see what the hub already has, start the extension ----------
const SB = { scope: "scrolls", subs: new Set(), stats: new Set(), tiers: new Set(), job: "all", lvMin: 30, lvMax: 60, plan: null, busy: false };
const SB_SLOTS = ["Claw", "Dagger", "Bow", "Crossbow", "Spear", "Polearm", "One-Handed Sword", "One-Handed Axe", "One-Handed Blunt Weapon", "Two-handed Sword", "Two-handed Axe", "Two-handed Blunt Weapon", "Wand", "Staff", "Shield", "Gloves", "Cape", "Earring", "Hat", "Topwear", "Bottomwear", "Overall", "Shoes", "Pet Equip"];
const SB_EQUIP = ["Claw", "Dagger", "Bow", "Crossbow", "Polearm", "Spear", "Wand", "Staff", "One-Handed Sword", "One-Handed Axe", "One-Handed Blunt Weapon", "Two-Handed Sword", "Two-Handed Axe", "Two-Handed Blunt Weapon", "Shield", "Hat", "Top", "Bottom", "Overall", "Shoes", "Gloves", "Cape", "Earring"];
const SB_STATS = [["watk", "Weapon attack"], ["matk", "Magic attack"], ["critRate", "Crit rate"], ["critDmg", "Crit damage"], ["luk", "LUK"], ["dex", "DEX"], ["str", "STR"], ["int", "INT"], ["acc", "Accuracy"], ["avoid", "Avoid"], ["speed", "Speed"], ["jump", "Jump"], ["hp", "HP"], ["mp", "MP"], ["wdef", "Defence"]];
const SB_TIERS = ["Lesser", "Intermediate", "Greater", "Chaos"];
const SB_PRESETS = [["All scrolls", { scope: "scrolls" }], ["Weapon scrolls", { scope: "scrolls", subs: ["Claw", "Dagger", "Bow", "Crossbow", "Spear", "Polearm", "One-Handed Sword", "One-Handed Axe", "One-Handed Blunt Weapon", "Two-handed Sword", "Two-handed Axe", "Two-handed Blunt Weapon", "Wand", "Staff"] }], ["Crit scrolls", { scope: "scrolls", stats: ["critRate", "critDmg"] }], ["Shoes, capes, gloves, earrings, hats", { scope: "scrolls", subs: ["Shoes", "Cape", "Gloves", "Earring", "Hat"] }], ["All equipment Lv 30 to 60", { scope: "equips" }]];
const sbQuery = () => { const q = new URLSearchParams({ scope: SB.scope }); if (SB.subs.size) q.set("subs", [...SB.subs].join(",")); if (SB.scope === "scrolls") { if (SB.stats.size) q.set("stats", [...SB.stats].join(",")); if (SB.tiers.size) q.set("tiers", [...SB.tiers].join(",")); } else { q.set("job", SB.job); if (SB.lvMin) q.set("lvMin", SB.lvMin); if (SB.lvMax) q.set("lvMax", SB.lvMax); } return q.toString(); };
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
async function sbRefresh() { try { SB.plan = await hub("/api/scan-plan?" + sbQuery(), { ttl: 0 }); } catch (e) { SB.plan = { error: e.message }; } sbDraw(); }
function sbDraw() {
  const host = $("#sb"); if (!host) return;
  const box = (name, vals, labelOf = (x) => x) => vals.map((v) => { const k = Array.isArray(v) ? v[0] : v, l = Array.isArray(v) ? v[1] : labelOf(v); return `<label class="chk"><input type="checkbox" data-sb="${name}" value="${esc(k)}"${SB[name].has(k) ? " checked" : ""}> ${esc(l)}</label>`; }).join(" ");
  const pl = SB.plan, no = pl && !pl.error;
  host.innerHTML = `<div class="filters">${SB_PRESETS.map(([n], i) => `<button class="btn btn--ghost btn--sm" type="button" data-preset="${i}">${esc(n)}</button>`).join("")}</div>
    <div class="filters"><label class="field"><span class="field__label">What</span><select id="sb-scope"><option value="scrolls"${SB.scope === "scrolls" ? " selected" : ""}>Scrolls</option><option value="equips"${SB.scope === "equips" ? " selected" : ""}>Equipment</option></select></label>
      ${SB.scope === "equips" ? `<label class="field"><span class="field__label">Class</span><select id="sb-job">${[["all", "All classes"], ["Warrior", "Warrior"], ["Mage", "Magician"], ["Bowman", "Bowman"], ["Thief", "Thief"], ["Pirate", "Pirate"]].map(([k, l]) => `<option value="${k}"${SB.job === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="field"><span class="field__label">Level from</span><input id="sb-lv1" type="number" min="0" max="200" value="${SB.lvMin || ""}"></label><label class="field"><span class="field__label">to</span><input id="sb-lv2" type="number" min="0" max="200" value="${SB.lvMax || ""}"></label>` : ""}</div>
    <p class="small"><strong>${SB.scope === "scrolls" ? "For which gear (empty = all)" : "Equipment type (empty = all)"}</strong><br>${box("subs", SB.scope === "scrolls" ? SB_SLOTS : SB_EQUIP)}</p>
    ${SB.scope === "scrolls" ? `<p class="small"><strong>Stat (empty = all)</strong><br>${box("stats", SB_STATS)}</p><p class="small"><strong>Scroll tier (empty = all)</strong><br>${box("tiers", SB_TIERS)}</p>` : ""}
    <div class="stat-chips">${no ? `<span class="stat-chip"><small>matches</small>${fmt(pl.total)}</span><span class="stat-chip ${pl.no_history ? "stat-chip--warn" : "stat-chip--good"}"><small>without meowdb history</small>${fmt(pl.no_history)}</span><span class="stat-chip"><small>listings older than a day or never scanned</small>${fmt(pl.scan_stale)}</span><span class="stat-chip"><small>no meowdb page known</small>${fmt(pl.no_meowdb_page)}</span>` : `<span class="muted small">${esc(pl?.error || "Counting…")}</span>`}</div>
    <div class="filters"><button class="btn" type="button" data-go="history"${no && pl.total ? "" : " disabled"}>1. History on meowdb (back to launch)</button><button class="btn" type="button" data-go="listings"${no && pl.total ? "" : " disabled"}>2. Listings and sales on cozy.markets</button><button class="btn" type="button" data-go="prices"${no && pl.total ? "" : " disabled"}>3. Price list on cozy.markets</button><a class="btn btn--ghost" href="https://meso.watch/items" target="_blank" rel="noopener">4. meso.watch: open its price table</a></div>
    <label class="chk small"><input type="checkbox" id="sb-all"> Also redo the ones that already have data</label>
    <p id="sb-msg" class="small muted" role="status"></p>
    <p class="small muted">The extension runs the job in the tab it opens: step 1 needs you signed in on meowdb (Windia), steps 2 and 3 run on cozy.markets. meowdb is used for the long history only; the current prices and listings come from cozy.markets and meso.watch. meso.watch forbids crawling, so its table is read from the page you open (everything loads at once; nothing else is requested).</p>`;
}
async function sbGo(kind) {
  const msg = $("#sb-msg"), say = (t) => { msg.textContent = t; };
  if (SB.busy) { say("A scan is already running."); return; } SB.busy = true;
  const redo = $("#sb-all")?.checked, items = SB.plan.items;
  try {
    if (kind === "history") {
      const ids = items.filter((i) => i.meowdb_id && (redo || !i.history_days)).map((i) => i.meowdb_id);
      if (!ids.length) { say("Nothing to do: every match already has history."); return; }
      let done = 0;
      for (const part of chunks(ids, 300)) { const j = await getNewData({ kind: "history-scan", params: { meowdb_ids: part } }, { onProgress: (t) => say(`History: ${t} (batch of ${part.length}, ${done} done)`) }); done += j.result?.count || 0; }
      say(`History filed for ${done} of ${ids.length} items.`);
    } else if (kind === "listings") {
      const day = Date.now() - 24 * 3600e3, ids = items.filter((i) => redo || !i.last_scan || Date.parse(i.last_scan) < day).map((i) => i.id);
      if (!ids.length) { say("Nothing to do: every match was scanned in the last day."); return; }
      let n = 0, listings = 0;
      for (const part of chunks(ids, 40)) { const j = await getNewData({ kind: "items-scan", params: { ids: part, window_seconds: 86400 } }, { onProgress: (t) => say(`Listings: ${t} (${n} of ${ids.length} done)`) }); n += j.result?.count || 0; listings += j.result?.listings || 0; }
      say(`Scanned ${n} items, ${fmt(listings)} listings saved.`);
    } else if (kind === "prices") {
      const urls = SB.scope === "scrolls" ? ["https://cozy.markets/items?cat=Use&sub=Scroll"] : (SB.subs.size ? [...SB.subs] : SB_EQUIP).map((sub) => `https://cozy.markets/items?cat=Equip&sub=${encodeURIComponent(sub)}${SB.job !== "all" ? "&job=" + SB.job : ""}${SB.lvMax ? "&lvl=" + SB.lvMax : ""}`);
      let n = 0;
      for (const u of urls) { const j = await getNewData({ kind: "list-prices", params: { url: u } }, { onProgress: (t) => say(`Prices: ${t} (${++n - 1} of ${urls.length} lists done)`) }); }
      say(`Price lists read: ${urls.length}.`);
    }
    await sbRefresh();
  } catch (e) { say(e.message); } finally { SB.busy = false; }
}
function sbBind() {
  const host = $("#sb"); if (!host) return;
  host.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.sb) { t.checked ? SB[t.dataset.sb].add(t.value) : SB[t.dataset.sb].delete(t.value); sbRefresh(); }
    else if (t.id === "sb-scope") { SB.scope = t.value; SB.subs.clear(); SB.stats.clear(); SB.tiers.clear(); sbRefresh(); }
    else if (t.id === "sb-job") { SB.job = t.value; sbRefresh(); } else if (t.id === "sb-lv1") { SB.lvMin = Number(t.value) || 0; sbRefresh(); } else if (t.id === "sb-lv2") { SB.lvMax = Number(t.value) || 0; sbRefresh(); }
  });
  host.addEventListener("click", (e) => {
    const p = e.target.closest("[data-preset]"); if (p) { const [, v] = SB_PRESETS[Number(p.dataset.preset)]; SB.scope = v.scope; SB.subs = new Set(v.subs || []); SB.stats = new Set(v.stats || []); SB.tiers = new Set(v.tiers || []); sbRefresh(); return; }
    const g = e.target.closest("[data-go]"); if (g) sbGo(g.dataset.go);
  });
  sbDraw(); sbRefresh();
}

async function data() {
  let q = null; try { q = await hub("/api/crate-queue", { ttl: 0 }); } catch { /* hub off */ }
  const rows = q?.crates || [];
  const cols = [
    { key: "crate", label: "Set", cell: (r) => esc(r.crate) + (r.start ? ` <span class="muted small">${esc(String(r.start).slice(0, 10))}</span>` : ""), value: (r) => r.i },
    { key: "items", label: "Items", num: true, value: (r) => r.items, cell: (r) => fmt(r.items) },
    { key: "done", label: "Have history", num: true, value: (r) => r.done, cell: (r) => fmt(r.done) },
    { key: "todo", label: "To capture", num: true, value: (r) => r.todo, cell: (r) => fmt(r.todo) },
    { key: "state", label: "State", value: (r) => (r.complete ? 1 : r.done ? 2 : 3), cell: (r) => chip(r.complete ? "DONE" : r.done ? "PARTLY" : "MISSING", r.complete ? "good" : r.done ? "info" : "warn") },
  ];
  const st = { key: "state", dir: -1 };
  $("#view-data").innerHTML = `<div class="stack-lg">${tile("Scan builder: scrolls and equipment", `<div id="sb"></div>`)}${tile("Price history on the hub", `<p>Inflation needs items whose supply does not change, so the more of the market has a price history back to launch, the cleaner the number. Open any meowdb item page with the extension (v0.26 or newer), pick a <strong>Market:</strong> set in the list, press <strong>Scan this crate</strong> or <strong>Scan all missing</strong>. It skips what is done.</p><div id="cap-table"></div>`)}</div>`;
  const draw = () => { $("#cap-table").innerHTML = table({ columns: cols, rows, sort: st, empty: "The hub has no list yet." }); };
  draw(); bindSort($("#cap-table"), st, draw); sbBind();
}

const DAYMS = 864e5, dayText = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
function forecast() {
  const F = INF.forecast, host = $("#view-forecast");
  if (!F) { host.innerHTML = tile("Crate forecast", "<p class=\"empty\">No forecast yet.</p>"); return; }
  const t = F.timing.all, curve = F.curves.all || [];
  const lead = t ? `<div class="stat-chips">
    <span class="stat-chip"><small>cheapest</small>${pct(t.buy.p, 0)} through the sale (price about ${pct(t.buy.ratio, 0)} of the opening price)</span>
    ${t.sell ? `<span class="stat-chip"><small>best to sell</small>${pct(t.sell.p - 1, 0)} of a sale length after it ends</span><span class="stat-chip stat-chip--good"><small>buy low, sell high, after the 3% tax</small>${signed(t.edge, 0)}</span>` : ""}
    <span class="stat-chip"><small>grace window</small>${F.graceDays} days after the sale: crates bought on the last day can still be opened</span>
    <span class="stat-chip"><small>learned from</small>${F.learnedFrom.length} finished crates</span></div>` : "<p class=\"small muted\">Not enough finished crates to learn from yet.</p>";
  const x = (p) => BASE + p * 100 * DAYMS;
  const ser = [{ key: "mid", name: "Typical item", color: "#4cc38a", points: curve.map((c) => ({ t: x(c.p), y: c.ratio, note: c.runs + " crates, " + c.n + " items" })) }, { key: "lo", name: "Lowest crate", color: "#5aa9ff", cls: "is-dashed", points: curve.map((c) => ({ t: x(c.p), y: c.lo })) }, { key: "hi", name: "Highest crate", color: "#ff7a7a", cls: "is-dashed", points: curve.map((c) => ({ t: x(c.p), y: c.hi })) }];
  const runCard = (r) => {
    const rows = r.items.slice(0, 12);
    const now = r.status === "on sale" ? "on sale" : r.status;
    return tile(`${r.crate}${r.period ? " · period " + r.period : ""} ${chip(now, r.status === "on sale" ? "good" : r.status === "grace window" ? "warn" : "muted")}`,
      `<p class="small">Sale ${esc(dayText(r.start))} to ${esc(dayText(r.end))} (${r.lengthDays} days), grace window until ${esc(dayText(r.graceEnds))}. ${pct(Math.min(1, r.progress), 0)} of the sale has passed${r.progress > 1 ? ", " + Math.max(0, Math.round((r.progress - 1) * r.lengthDays)) + " day(s) into the grace window" : ""}.</p>` +
      (!r.learnable ? `<p class="small muted">This crate runs far longer than any finished one, so there is nothing like it to learn timing from. Its prices so far only rose or held; watch the Per crate table.</p>` : rows.length ? table({ columns: [
        { key: "name", label: "Item", cell: (i) => esc(i.name), value: (i) => i.name },
        { key: "price", label: "Price now", num: true, cell: (i) => meso(i.price), value: (i) => i.price },
        { key: "buyOn", label: "Cheapest around", cell: (i) => esc(dayText(i.buyOn)) + (i.buyNow ? " " + chip("now", "good") : ""), value: (i) => i.buyOn },
        { key: "low", label: "Low expected", num: true, cell: (i) => meso(i.expectedLow) + ' <span class="muted small">' + signed(i.lowVsNow, 0) + "</span>", value: (i) => i.expectedLow },
        { key: "sellOn", label: "Sell around", cell: (i) => (i.sellOn ? esc(dayText(i.sellOn)) : "—"), value: (i) => i.sellOn },
        { key: "peak", label: "Peak expected", num: true, cell: (i) => (i.expectedPeak ? meso(i.expectedPeak) : "—"), value: (i) => i.expectedPeak },
        { key: "edge", label: "Gain after tax", num: true, cell: (i) => `<span class="${tone(i.edge)}">${signed(i.edge, 0)}</span>`, value: (i) => i.edge },
      ], rows, sort: { key: "edge", dir: -1 }, empty: "No prices for this crate's items yet." }) + (r.items.length > 12 ? `<p class="small muted">${r.items.length - 12} more items.</p>` : "") : '<p class="small muted">No prices captured for this crate yet: scan its items with the extension.</p>'));
  };
  host.innerHTML = `<div class="stack-lg">${tile("How a crate's price moves", lead + '<div id="chart-phase"></div><p class="small muted">Median price of the crate items against how far through the sale they are (0% = first day, 100% = last sale day), with inflation taken out. Each crate counts once per step, so one crate cannot decide a point. Dotted lines are the lowest and highest crate. Every finished crate that ran 30 days or less teaches this curve, the Founder’s crate included. This is an estimate from ${F.learnedFrom.length} crates: use it for timing, not for exact prices.</p>')}${F.live.map(runCard).join("")}</div>`;
  renderSeriesChart($("#chart-phase"), ser, { dense: true, thin: true, unit: "x", digits: 2, xLabel: (tt) => pct((tt - BASE) / DAYMS / 100, 0), empty: "Not enough finished crates yet." });
}

function math() {
  const b = INF.best, F = INF.forecast, t = F?.timing?.all;
  $("#view-math").innerHTML = tile("Math and logic", mathLogicHtml({
    intro: "Every number on these pages comes from the hub's real price history (meowdb daily prices and sales). Nothing here is a guess typed in by hand: the formulas below are the code in hub/formulas/inflation.mjs, and the live values come from your data right now.",
    sections: [
      { title: "Inflation (drift)", open: true, items: [
        { name: "Daily return of one item", formula: "r(i,t) = ln( P(i,t) / P(i,t-1) )      only for two consecutive days; |r| > 1.2 is dropped as a data error", note: "A gap in the data is never smeared into one big move." },
        { name: "Basket return", formula: "R(t) = trimmed mean of r(i,t) over all items i that have both days (20% cut from each tail)\nneeds at least 5 items that day", note: "Trimming keeps one wild item from moving the index." },
        { name: "Index and rate", formula: "Index(t) = exp( sum of R up to t )\ndrift per day = exp( (mean(R) + median(R)) / 2 ) - 1\nper week = (1 + d)^7 - 1,  per month = (1 + d)^30 - 1", live: [["now", (b.perDay * 100).toFixed(2) + "% a day"], ["basis", b.basket], ["days", b.daysUsed], ["items", b.items], ["confidence", b.confidence]] },
        { name: "Which basket", formula: "1. items outside any crate (supply steady)   2. scroll sale prices   3. crate items 7+ days after their sale ended\nOnly the first two are clean; the third includes the recovery after supply stopped.", note: "The best available basket is used and its confidence is shown." },
      ] },
      { title: "Real return and the plays", items: [
        { name: "Real (inflation-adjusted) price", formula: "real(t) = P(t) / ( Index(t) / Index(t0) )" },
        { name: "Net real return", formula: "net = (1 - 0.03) * (real(end) / real(start)) - 1      (3% Free Market store tax on the sale)" },
        { name: "Share of days above start", formula: "share = days with real(t) >= real(start) / all days" },
        { name: "Daily swing", formula: "vol = standard deviation of ln( real(t) / real(t-1) )" },
        { name: "Play (if / else)", formula: "if net > 5% and share >= 60%  ->  Hold (calm and liquid) or Grow (jumpy or thin)\nelse if net > 0 and share >= 45%  ->  Keeps pace\nelse if vol in the top third and sold per day >= 3  ->  Swing\nelse  ->  Avoid", note: "Calm / jumpy are relative: top and bottom third of all items by vol." },
      ] },
      { title: "Crate lifecycle", items: [
        { name: "Progress through the sale", formula: "p = ( day - T0 ) / ( Tend - T0 )          p = 1 is the last sale day\ngrace window = Tend .. Tend + 7 days (crates bought on the last day can still be opened)", note: "A 7-day and a 14-day crate line up on one axis." },
        { name: "Price curve", formula: "ratio(i,p) = real price of item i at progress p / its own real price in the first 2 days\ncurve(p) = median over crates of ( median over that crate's items )   needs >= 2 crates per step", note: "Each crate counts once per step. Crates longer than 30 days (Aurora) cannot be compared yet." },
        { name: "Best day to buy and sell", formula: "buy p* = argmin of curve(p) while the crate is on sale or in its grace window\nsell p+ = argmax of curve(p) after p*, where >= 3 crates agree and p <= grace end + 0.5\nedge = curve(p+) * (1 - 0.03) / curve(p*) - 1", live: t ? [["buy at", pct(t.buy.p, 0) + " of the sale"], ["price then", pct(t.buy.ratio, 0) + " of opening"], ["edge", t.edge == null ? "n/a" : signed(t.edge, 0)]] : [] },
        { name: "Forecast for one item", formula: "expected low = price now * curve(p*) / curve(p now)\nexpected peak = price now * curve(p+) / curve(p now)\nbuy date = T0 + p* * length,  sell date = T0 + p+ * length", note: "Items are grouped by drop rate (1%, up to 2%, above) when each group has enough crates." },
      ] },
      { title: "Where items come from", items: [
        { name: "Faucets and sinks", formula: "faucets: crates, crafting recipes (meowdb), mob drops and NPC shops (item cards)\nsinks: recipes that use the item up, the 3% sale tax, slots used by scrolls", note: "Items with no known source say so; more captured item cards fill this in." },
      ] },
    ] }));
}

function switchView(v) {
  document.querySelectorAll(".tab").forEach((t) => { const on = t.dataset.view === v; t.classList.toggle("is-active", on); t.setAttribute("aria-selected", String(on)); });
  document.querySelectorAll(".view").forEach((s) => s.classList.toggle("is-active", s.id === "view-" + v));
  try { history.replaceState(null, "", "#" + v); } catch { /* ignore */ }
}

async function main() {
  window.__appLoading = true;
  await initShell({ appId: "market-compass", defaultNav: "left", defaultShape: "soft", footer: { about: "Inflation per day, when crate items are cheapest and which items beat inflation. Your data stays on your computer.", sources: [{ name: "meowdb.com", url: "https://meowdb.com/msclassic/", used: "Price history" }, { name: "cozy.markets", url: "https://cozy.markets/", used: "Sales" }] } });
  loading.step("Reading the market", 0.4);
  try { INF = await hub("/api/inflation", { ttl: 0 }); } catch (e) { status("The hub is off: " + e.message); loading.done(); return; }
  if (!INF || INF.error) { status(INF?.error || "No data yet."); await data(); loading.done(); return; }
  status(`Prices up to ${INF.lastDay}; ${INF.items.length} items.`);
  overview(); forecast(); items(); math(); await data();
  $("#tabs")?.addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (b) switchView(b.dataset.view); });
  const hash = (location.hash || "").slice(1);
  if (["overview", "forecast", "items", "data", "math"].includes(hash)) switchView(hash);
  setTimeout(() => loading.done(), 80);
}
main().catch((e) => { loading.done(); console.error(e); status("Error: " + e.message); });
