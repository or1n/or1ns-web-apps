// Market Compass: how fast prices drift (inflation), when crate items are cheapest, and which items beat drift.
// All numbers come from the hub (/api/inflation, built in hub/lib/market-inflation.mjs from formulas/inflation.mjs); this file only draws them.
import { initShell, loading } from "/shared/js/shell.mjs";
import { hub } from "/shared/js/hub.mjs";
import { esc, fmt, meso, pct, tile, chip, table, bindSort } from "/shared/js/bento.mjs";
import { renderSeriesChart } from "/shared/js/chart.mjs";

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
  $("#view-data").innerHTML = `<div class="stack-lg">${tile("Price history on the hub", `<p>Inflation needs items whose supply does not change, so the more of the market has a price history back to launch, the cleaner the number. Open any meowdb item page with the extension (v0.26 or newer), pick a <strong>Market:</strong> set in the list, press <strong>Scan this crate</strong> or <strong>Scan all missing</strong>. It skips what is done.</p><div id="cap-table"></div>`)}</div>`;
  const draw = () => { $("#cap-table").innerHTML = table({ columns: cols, rows, sort: st, empty: "The hub has no list yet." }); };
  draw(); bindSort($("#cap-table"), st, draw);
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
  overview(); items(); await data();
  $("#tabs")?.addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (b) switchView(b.dataset.view); });
  const hash = (location.hash || "").slice(1);
  if (["overview", "items", "data"].includes(hash)) switchView(hash);
  setTimeout(() => loading.done(), 80);
}
main().catch((e) => { loading.done(); console.error(e); status("Error: " + e.message); });
