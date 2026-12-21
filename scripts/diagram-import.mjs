#!/usr/bin/env node
// Imports an older hand-made or generated SVG schematic into the diagram spec (<name>.diagram.json), so that scripts/diagram-build.mjs can lay it out again
// without overlaps. It reads boxes (a stroked rect with text inside), arrows (paths with a marker), line styles (dashed = optional, dotted = never), labels and the title.
//   node scripts/diagram-import.mjs <file.svg> [more.svg]     writes <file>.diagram.json next to each; then run node scripts/diagram-build.mjs
// Groups (a big box around other boxes) are flattened, and the legend is dropped (the builder draws its own). Check the result by eye once.
import { readFileSync, writeFileSync } from "node:fs";

const attr = (tag, name) => { const m = new RegExp(`\\b${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
const unesc = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const ROLE = { "#58a6ff": "component", "#bc8cff": "process", "#a371f7": "process", "#f0883e": "store", "#3fb950": "output", "#2ea043": "output", "#d29922": "reference", "#e3b341": "reference" };

export function importSvg(svg) {
  const vb = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number) || [0, 0, 934, 400];
  const W = vb[2];
  /** @type {any[]} */
  const rects = [...svg.matchAll(/<rect\b[^>]*>/g)].map((m) => m[0]).map((t) => ({ x: num(attr(t, "x")), y: num(attr(t, "y")), w: num(attr(t, "width")), h: num(attr(t, "height")), stroke: attr(t, "stroke"), fo: attr(t, "fill-opacity") }));
  const texts = [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((m) => ({ x: num(attr(m[1], "x")), y: num(attr(m[1], "y")), fs: num(attr(m[1], "font-size"), 12), anchor: attr(m[1], "text-anchor"), text: unesc(m[2].replace(/<[^>]*>/g, "")).trim() })).filter((t) => t.text);
  const labelRects = rects.filter((r) => r.fo);
  const boxes = rects.filter((r) => r.stroke && r.stroke !== "none" && !r.fo && r.w >= 80 && r.h >= 30 && !(r.w >= W - 2));
  const holds = (a, b) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h && a !== b;
  const groups = boxes.filter((a) => boxes.some((b) => holds(a, b)));
  /** @type {any[]} */
  const nodes = boxes.filter((b) => !groups.includes(b));
  const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y - 2 && y <= r.y + r.h;
  const maxBottom = Math.max(...nodes.map((n) => n.y + n.h));
  const used = new Set();
  nodes.forEach((n, i) => { n.id = "n" + i; n.texts = texts.filter((t) => { const hit = inRect(n, t.anchor === "middle" ? t.x : t.x + 1, t.y - t.fs * 0.3); if (hit) used.add(t); return hit; }).sort((a, b) => a.y - b.y || a.x - b.x); });
  const head = texts.filter((t) => !used.has(t) && t.y < 70);
  const title = head.find((t) => t.fs >= 17)?.text || "Diagram", subtitle = head.find((t) => t !== head.find((u) => u.fs >= 17) && t.fs >= 12)?.text || "";
  // columns and rows from the box positions
  const cluster = (vals, tol) => { const s = [...new Set(vals)].sort((a, b) => a - b), out = []; for (const v of s) { if (out.length && v - out[out.length - 1].at(-1) <= tol) out[out.length - 1].push(v); else out.push([v]); } return out; };
  const colOf = cluster(nodes.map((n) => n.x), 24), rowOf = cluster(nodes.map((n) => n.y), 24);
  for (const n of nodes) { n.ci = colOf.findIndex((g) => g.includes(n.x)); n.row = rowOf.findIndex((g) => g.includes(n.y)); }
  const dist = (n, x, y) => { const dx = Math.max(n.x - x, 0, x - (n.x + n.w)), dy = Math.max(n.y - y, 0, y - (n.y + n.h)); return Math.hypot(dx, dy); };
  /** @returns {[number, any]} */
  const near = (x, y) => nodes.map((n) => /** @type {[number, any]} */ ([dist(n, x, y), n])).sort((a, b) => a[0] - b[0])[0];
  /** @type {any[]} */
  const edges = [];
  /** @type {any[]} */
  const polylines = [];
  for (const m of svg.matchAll(/<path\b[^>]*>/g)) {
    const tag = m[0], d = attr(tag, "d"); if (!d || !/marker/.test(tag) || /[CcQqAaSsTt]/.test(d)) continue;
    const pts = []; let x = 0, y = 0;
    for (const [, c, args] of d.matchAll(/([MLHVhvlm])([^MLHVhvlm]*)/g)) { const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number); if (c === "M" || c === "L") { x = n[0]; y = n[1]; } else if (c === "H") x = n[0]; else if (c === "V") y = n[0]; else if (c === "h") x += n[0]; else if (c === "v") y += n[0]; pts.push([x, y]); }
    if (pts.length < 2 || pts[0][1] > maxBottom + 6) continue;   // below every box: the legend
    const [d0, a] = near(...pts[0]), [d1, b] = near(...pts.at(-1)); if (d0 > 10 || d1 > 10 || a === b) continue;
    const dash = attr(tag, "stroke-dasharray") || "", style = /^2/.test(dash) ? "never" : dash ? "optional" : "flow";
    edges.push({ a, b, style }); polylines.push(pts);
  }
  const labels = labelRects.map((r) => { const t = texts.filter((q) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h + 4).sort((p, q) => Math.abs(p.x - (r.x + 6)) - Math.abs(q.x - (r.x + 6)))[0]; return t ? { text: t.text, cx: r.x + r.w / 2, cy: r.y + r.h / 2 } : null; }).filter(Boolean);
  const seg = (p) => { const out = []; for (let i = 0; i + 1 < p.length; i++) out.push([(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]); return out; };
  edges.forEach((e, i) => { e.i = i; });
  for (const l of labels) {
    let best = null; for (const e of edges) for (const [mx, my] of seg(polylines[e.i])) { const dd = Math.hypot(mx - l.cx, my - l.cy); if (!best || dd < best[0]) best = [dd, e]; }
    if (best && best[0] < 60 && !(best[1].label || "").split("; ").includes(l.text)) best[1].label = best[1].label ? `${best[1].label}; ${l.text}` : l.text;
  }
  const colsOut = colOf.map((_, ci) => ({ nodes: nodes.filter((n) => n.ci === ci).sort((a, b) => a.row - b.row).map((n) => ({ id: n.id, title: n.texts[0]?.text || n.id, role: ROLE[(n.stroke || "").toLowerCase()] || "process", row: n.row, lines: n.texts.slice(1).map((t) => t.text) })) }));
  const spec = { title, subtitle, alt: title, columns: colsOut, edges: [] };
  for (const e of edges) {
    const rev = e.a.ci > e.b.ci;
    const o = { from: e.a.id, to: e.b.id }; if (rev) o.reverse = true; if (e.style !== "flow") o.style = e.style; if (e.label) o.label = e.label;
    spec.edges.push(o);
  }
  spec.groupsFlattened = groups.length || undefined;
  return spec;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
  for (const f of process.argv.slice(2).filter((a) => !a.startsWith("--"))) {
    const spec = importSvg(readFileSync(f, "utf8")), out = f.replace(/\.svg$/, ".diagram.json");
    writeFileSync(out, JSON.stringify(spec, null, 2) + "\n");
    console.log(`${f}: ${spec.columns.reduce((s, c) => s + c.nodes.length, 0)} boxes, ${spec.edges.length} arrows${spec.groupsFlattened ? `, ${spec.groupsFlattened} group box(es) flattened` : ""} -> ${out}`);
  }
}
