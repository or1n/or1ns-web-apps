#!/usr/bin/env node
// Diagram builder: turns a small JSON description (docs/diagrams/<name>.diagram.json) into <name>.svg, laid out and routed by rule so that
// nothing overlaps and no line runs through a box. Then it lints the result (scripts/diagram-lint.mjs) and fails on any error.
//   node scripts/diagram-build.mjs [files or folders]        default: every *.diagram.json in the workspace
// Spec (see shared/diagrams-web-apps-shared.md):
//   { "title": "...", "subtitle": "...", "alt": "...",
//     "columns": [ { "title": "Inputs", "nodes": [ { "id": "a", "title": "...", "lines": ["..."], "role": "source|process|store|output|reference|external", "row": 0 } ] } ],
//     "edges": [ { "from": "a", "to": "b", "label": "short" } ],
//     "notes": { "title": "...", "lines": ["..."] } }
// Flow is left to right (input -> process -> store -> output). A node's row defaults to its place in its column; give the same row to nodes that belong side by side.
// Lines leave a box on its right, run in the free lanes between columns and the free channels between rows, and enter on its left, so they never cross a box.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { CHAR_W, CHAR_W_BOLD, lintSvg } from "./diagram-lint.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["node_modules", "data", ".git", "archive", "bin", "obj", "dist"]);
export const ROLES = {   // one colour per role, same in every diagram; a legend names the ones used
  component: ["#58a6ff", "Part of the app"], source: ["#f778ba", "Input or source"], process: ["#a371f7", "Code that does the work"], store: ["#f0883e", "Stored data"],
  output: ["#3fb950", "Output or consumer"], reference: ["#2dd4bf", "Reference data"], external: ["#8b949e", "Outside system"],
};
export const STYLES = { flow: ["#9aa7b4", "", "Data flow"], optional: ["#8b949e", "8 5", "Read only or optional"], never: ["#f85149", "2 5", "Never or refused"] };
const FS = 12, FS_T = 13.5, LH = 16, PAD = 12, GUTTER = 36, LANE = 8, BAND_GAP = 30, CHANNEL = 8, MARGIN = 30, HEAD = 74;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tw = (s, fs, bold) => String(s).length * fs * (bold ? CHAR_W_BOLD : CHAR_W);

/** Cost of a layout: errors weigh most, then crossings, then label faults. */
export function layoutCost(svg) {
  const { errors, warnings } = lintSvg(svg);
  let c = errors.length * 1000;
  for (const w of warnings) c += w.rule === "crossing" ? Number(/^(\d+)/.exec(w.msg)?.[1] || 1) * 10 : w.rule === "transform-skipped" || w.rule === "curve-skipped" ? 0 : 5;
  return c;
}
/** Builds the SVG. Unless the spec has "fixedRows": true, rows inside a column are searched (swap hill-climb) for the fewest crossings and faults. */
export function buildSvg(spec) {
  let best = spec, svg = render(spec), cost = layoutCost(svg);
  if (spec.fixedRows || cost === 0) return svg;
  for (let pass = 0; pass < 4 && cost > 0; pass++) {
    let improved = false;
    for (let ci = 0; ci < best.columns.length; ci++) {
      const ns = best.columns[ci].nodes, rowOf = (n, i) => n.row ?? i;
      for (let a = 0; a < ns.length; a++) for (let b = a + 1; b < ns.length; b++) for (const mode of ["swap", "move"]) {
        if (cost === 0) break;
        const cand = JSON.parse(JSON.stringify(best)), cn = cand.columns[ci].nodes, ra = rowOf(cn[a], a), rb = rowOf(cn[b], b);
        if (mode === "swap") { if (ra === rb) continue; cn[a].row = rb; cn[b].row = ra; } else { cn[a].row = rb; if (ra === rb) continue; }
        let s2; try { s2 = render(cand); } catch { continue; }
        const c2 = layoutCost(s2);
        if (c2 < cost) { best = cand; svg = s2; cost = c2; improved = true; }
      }
    }
    if (!improved) break;
  }
  if (cost > 0) {   // small diagrams: try every row permutation of every column together
    const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    const per = best.columns.map((c) => perms(c.nodes.map((n, i) => n.row ?? i)));
    if (per.reduce((p, l) => p * l.length, 1) <= 1500) {
      const walk = (ci, chosen) => {
        if (cost === 0) return;
        if (ci === per.length) { const cand = JSON.parse(JSON.stringify(best)); cand.columns.forEach((c, k) => c.nodes.forEach((n, i) => { n.row = chosen[k][i]; })); let s2; try { s2 = render(cand); } catch { return; } const c2 = layoutCost(s2); if (c2 < cost) { best = cand; svg = s2; cost = c2; } return; }
        for (const p of per[ci]) walk(ci + 1, [...chosen, p]);
      };
      walk(0, []);
    }
  }
  return svg;
}

function render(spec) {
  const cols = spec.columns.map((c, ci) => ({ ...c, ci, nodes: c.nodes.map((n, i) => ({ ...n, ci, row: n.row ?? i })) }));
  const nodes = new Map(cols.flatMap((c) => c.nodes).map((n) => [n.id, n]));
  const edges = (spec.edges || []).map((e) => ({ ...e, s: nodes.get(e.reverse ? e.to : e.from), t: nodes.get(e.reverse ? e.from : e.to) }));   // reverse: the arrow head sits at the start; the line is routed from the earlier column
  for (const e of edges) { if (!e.s || !e.t) throw new Error(`edge ${e.from} -> ${e.to}: unknown node`); if (e.t.ci < e.s.ci) throw new Error(`edge ${e.from} -> ${e.to} runs backwards: put the target in a later column`); }
  // box sizes
  for (const n of nodes.values()) { n.w = Math.ceil(Math.max(tw(n.title, FS_T, true), ...(n.lines || []).map((l) => tw(l, FS))) + PAD * 2); n.h = PAD * 2 + 4 + (n.lines || []).length * LH + (n.lines?.length ? 6 : 0) + 10; }
  const rows = Math.max(...[...nodes.values()].map((n) => n.row)) + 1;
  const bandH = Array.from({ length: rows }, (_, r) => Math.max(0, ...[...nodes.values()].filter((n) => n.row === r).map((n) => n.h)));
  const colW = cols.map((c) => Math.max(tw(c.title || "", FS, true), ...c.nodes.map((n) => n.w)));
  // lanes: every edge that leaves column a takes a lane on its right, every edge that enters column b a lane on its left; same-column edges use the right side twice
  // a line between two boxes stacked in one column, nothing between them, and overlapping sideways: a straight vertical connector
  for (const e of edges) { if (e.s.ci !== e.t.ci) continue; const between = cols[e.s.ci].nodes.some((n) => n.row > Math.min(e.s.row, e.t.row) && n.row < Math.max(e.s.row, e.t.row)); if (!between && e.s.row !== e.t.row) e.vert = true; }
  const outs = cols.map(() => []), ins = cols.map(() => []);
  for (const e of edges) { e.same = e.s.ci === e.t.ci; if (e.vert) continue; outs[e.s.ci].push(e); (e.same ? outs : ins)[e.same ? e.s.ci : e.t.ci].push(e); }
  // fewer crossings: the farther an edge travels, the closer to the boxes its lane sits (so nearer edges never run across it)
  const span = (e) => Math.abs(e.t.row - e.s.row) + (e.t.ci - e.s.ci) * 0.01;
  const byFar = (a, b) => span(b) - span(a);
  outs.forEach((l) => l.sort(byFar).forEach((e, i) => { e.outLane ??= i; })); ins.forEach((l) => l.sort(byFar).forEach((e, i) => { e.inLane = i; }));
  const labelW = (ci) => Math.max(0, ...edges.filter((e) => e.label && e.s.ci === ci && e.t.ci === ci + 1).map((e) => tw(e.label, 11) + 24));   // a label on an edge between two columns needs a gutter at least as wide
  const gut = cols.map((_, ci) => Math.max(GUTTER + LANE * Math.max(outs[ci].length, ins[ci + 1]?.length || 0), labelW(ci) + 14 + LANE * 2));
  // channels between row bands
  const chanOf = (e) => (e.t.row > e.s.row ? e.s.row : e.t.row < e.s.row ? e.s.row - 1 : e.s.row);   // gap index: gap g sits below band g
  const chanCount = Array.from({ length: rows }, () => 0);
  for (const e of edges) { if (e.t.ci === e.s.ci + 1) { e.straight = true; continue; } e.ch = chanOf(e); }
  // channel lanes: below the source, the farther edge runs higher; above it, the farther edge runs lower, so no vertical meets another edge's horizontal
  const inChan = new Map(); for (const e of edges) if (!e.straight) (inChan.get(e.ch) ?? inChan.set(e.ch, []).get(e.ch)).push(e);
  for (const [ch, list] of inChan) { list.sort((a, b) => { const up = (a.t.row < a.s.row) ? 1 : -1; return up * (span(a) - span(b)); }); list.forEach((e, i) => { e.chLane = i; }); chanCount[Math.max(ch, 0)] = list.length; }
  const gapH = chanCount.map((n) => BAND_GAP + CHANNEL * n);
  const colX = []; let x = MARGIN; cols.forEach((_, ci) => { colX.push(x); x += colW[ci] + gut[ci]; });
  const left = (ci) => colX[ci], right = (ci) => colX[ci] + colW[ci];
  const bandY = []; let y = MARGIN + HEAD + 24; bandH.forEach((h, r) => { bandY.push(y); y += h + (r < rows - 1 ? gapH[r] : 0); });
  const bodyBottom = y;
  for (const n of nodes.values()) { n.w = colW[n.ci]; n.x = left(n.ci); n.y = bandY[n.row] + (bandH[n.row] - n.h) / 2; }
  // ports on a side are spread so two lines never share a point
  // next-column edges share one trunk per source (a tree: branches never cross); the trunk lane is the source's place among the sources of that gutter
  const trunk = new Map(); cols.forEach((_, ci) => [...new Set(edges.filter((e) => e.straight && e.s.ci === ci).sort((a, b) => a.s.row - b.s.row).map((e) => e.s.id))].forEach((id, i) => trunk.set(id, i)));
  const adjOut = new Map(), adjIn = new Map(); for (const e of edges) if (e.straight) { adjOut.set(e.s.id, (adjOut.get(e.s.id) || 0) + 1); adjIn.set(e.t.id, (adjIn.get(e.t.id) || 0) + 1); }
  const trunkIn = new Map(); cols.forEach((_, ci) => [...new Set(edges.filter((e) => e.straight && e.t.ci === ci && (adjIn.get(e.t.id) || 0) > 1 && (adjOut.get(e.s.id) || 0) === 1).map((e) => e.t.id))].forEach((id, i) => trunkIn.set(id, i)));
  const portsOut = new Map(), portsIn = new Map();
  const byTarget = [...edges].sort((a, b) => a.t.row - b.t.row || a.t.ci - b.t.ci), bySource = [...edges].sort((a, b) => a.s.row - b.s.row || a.s.ci - b.s.ci);
  for (const e of byTarget) (portsOut.get(e.s.id) ?? portsOut.set(e.s.id, []).get(e.s.id)).push(e);
  for (const e of bySource) (portsIn.get(e.t.id) ?? portsIn.set(e.t.id, []).get(e.t.id)).push(e);
  for (const e of []) { (portsOut.get(e.s.id) ?? portsOut.set(e.s.id, []).get(e.s.id)).push(e); (portsIn.get(e.t.id) ?? portsIn.set(e.t.id, []).get(e.t.id)).push(e); }
  const portY = (n, list, e) => { const k = list.indexOf(e), cnt = list.length, step = Math.min(10, (n.h - 24) / Math.max(1, cnt)); return n.y + n.h / 2 + (k - (cnt - 1) / 2) * step; };
  const paths = [], labels = [];
  for (const e of edges) {
    const sy = portY(e.s, portsOut.get(e.s.id), e), ty = portY(e.t, portsIn.get(e.t.id), e), sx = e.s.x + e.s.w, tx = e.t.x;
    let pts;
    if (e.straight) { const fanIn = (adjOut.get(e.s.id) || 0) === 1 && trunkIn.has(e.t.id); const trx = fanIn ? tx - 14 - LANE * trunkIn.get(e.t.id) : sx + 14 + LANE * trunk.get(e.s.id); pts = sy === ty ? [[sx, sy], [tx, ty]] : [[sx, sy], [trx, sy], [trx, ty], [tx, ty]]; }
    else if (e.vert) { const up = e.s.row < e.t.row ? e.s : e.t, lo = up === e.s ? e.t : e.s, lo0 = Math.max(up.x, lo.x), lo1 = Math.min(up.x + up.w, lo.x + lo.w), vx = (lo0 + lo1) / 2 + 0; pts = e.s === up ? [[vx, up.y + up.h], [vx, lo.y]] : [[vx, lo.y], [vx, up.y + up.h]]; }
    else if (e.same) { const lx = right(e.s.ci) + 16 + LANE * e.outLane; pts = [[e.s.x + e.s.w, sy], [lx, sy], [lx, ty], [e.t.x + e.t.w, ty]]; }
    else {
      const lx1 = right(e.s.ci) + 16 + LANE * e.outLane, lx2 = left(e.t.ci) - 16 - LANE * e.inLane;
      const cy = e.ch < 0 ? bandY[0] - 14 : bandY[e.ch] + bandH[e.ch] + 14 + CHANNEL * e.chLane;
      pts = [[sx, sy], [lx1, sy], [lx1, cy], [lx2, cy], [lx2, ty], [tx, ty]];
      e.mid = [(lx1 + lx2) / 2, cy];
    }
    const st = STYLES[e.style || "flow"], mk = e.reverse ? 'marker-start="url(#a)"' : 'marker-end="url(#a)"';
    paths.push(`<path d="M${pts.map((p) => `${Math.round(p[0] * 10) / 10} ${Math.round(p[1] * 10) / 10}`).join("L")}" fill="none" stroke="${st[0]}" stroke-width="1.6" stroke-linejoin="round"${st[1] ? ` stroke-dasharray="${st[1]}" stroke-linecap="round"` : ""} ${mk}/>`);
    if (e.label) labels.push({ pts, mid: e.mid, w: tw(e.label, 11) + 10, text: e.label });
  }
  // label placement: try the middle of every segment of the line (and a few offsets); take the first spot that keeps 6 px from every box and from other labels
  const placed = [];
  for (const l of labels) {
    const cands = [];
    if (l.mid) cands.push(l.mid);
    for (let i = l.pts.length - 2; i >= 0; i--) { const a = l.pts[i], b = l.pts[i + 1]; for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) cands.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    const fits = (c) => { const r = { x: c[0] - l.w / 2, y: c[1] - 9, w: l.w, h: 16 }; return !([...nodes.values()].some((n) => Math.hypot(Math.max(n.x - (r.x + r.w), r.x - (n.x + n.w), 0), Math.max(n.y - (r.y + r.h), r.y - (n.y + n.h), 0)) < 6) || placed.some((q) => Math.max(q.x - (r.x + r.w), r.x - (q.x + q.w), 0) < 6 && Math.max(q.y - (r.y + r.h), r.y - (q.y + q.h), 0) < 20)); };
    const c = cands.find(fits) || cands[0]; l.x = c[0]; l.y = c[1]; placed.push({ x: c[0] - l.w / 2, y: c[1] - 9, w: l.w, h: 16 });
  }
  const usedRoles = [...new Set([...nodes.values()].map((n) => n.role || "process"))];
  const notes = spec.notes?.lines || [];
  const noteW = Math.max(...notes.map((l) => tw(l, FS)), tw(spec.notes?.title || "", FS_T, true), 0) + PAD * 2;
  const bodyW = Math.max(...cols.map((_, ci) => right(ci))) + MARGIN;
  const legendW = usedRoles.reduce((s, r) => s + tw(ROLES[r][1], 11) + 40, 0) + MARGIN;
  const W = Math.ceil(Math.max(bodyW, noteW + MARGIN * 2, legendW, tw(spec.title, 19, true) + MARGIN * 2, tw(spec.subtitle || "", 13) + MARGIN * 2, 640));
  const notesY = bodyBottom + 28, notesH = notes.length ? 34 + notes.length * LH + 10 : 0;
  const legendY = notesY + notesH + (notes.length ? 22 : 0);
  const H = Math.ceil(legendY + 30 + ((new Set(edges.map((e) => e.style || "flow"))).size > 1 || edges.some((e) => e.style && e.style !== "flow") ? 24 : 0));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(spec.alt || spec.title)}" font-family="Segoe UI, system-ui, -apple-system, Arial, sans-serif">\n<title>${esc(spec.title)}</title>\n<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#9aa7b4"/></marker></defs>\n<rect width="${W}" height="${H}" rx="14" fill="#0d1117"/>\n`;
  s += `<text x="${MARGIN}" y="${MARGIN + 6}" fill="#f0f6fc" font-size="19" font-weight="700">${esc(spec.title)}</text>\n`;
  if (spec.subtitle) s += `<text x="${MARGIN}" y="${MARGIN + 28}" fill="#8b949e" font-size="13">${esc(spec.subtitle)}</text>\n`;
  cols.forEach((c, ci) => { if (c.title) s += `<text x="${left(ci)}" y="${MARGIN + HEAD + 10}" fill="#8b949e" font-size="12" font-weight="700">${esc(c.title.toUpperCase())}</text>\n`; });
  s += paths.join("\n") + "\n";
  for (const n of nodes.values()) {
    const col = ROLES[n.role || "process"][0];
    s += `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8" fill="#161b22" stroke="${col}" stroke-width="1.6"/>\n<text x="${n.x + PAD}" y="${n.y + PAD + 11}" fill="#f0f6fc" font-size="${FS_T}" font-weight="700">${esc(n.title)}</text>\n`;
    (n.lines || []).forEach((l, i) => { s += `<text x="${n.x + PAD}" y="${n.y + PAD + 11 + 8 + (i + 1) * LH - 2}" fill="#8b949e" font-size="${FS}">${esc(l)}</text>\n`; });
  }
  for (const l of labels) s += `<rect data-role="label" x="${Math.round(l.x - l.w / 2)}" y="${Math.round(l.y - 9)}" width="${Math.ceil(l.w)}" height="16" rx="4" fill="#0d1117"/><text x="${Math.round(l.x)}" y="${Math.round(l.y + 3)}" text-anchor="middle" fill="#c9d1d9" font-size="11">${esc(l.text)}</text>\n`;
  if (notes.length) {
    s += `<rect x="${MARGIN}" y="${notesY}" width="${W - MARGIN * 2}" height="${notesH}" rx="8" fill="#161b22" stroke="#30363d"/>\n<text x="${MARGIN + PAD}" y="${notesY + 22}" fill="#f0f6fc" font-size="${FS_T}" font-weight="700">${esc(spec.notes.title || "Notes")}</text>\n`;
    notes.forEach((l, i) => { s += `<text x="${MARGIN + PAD}" y="${notesY + 44 + i * LH}" fill="#8b949e" font-size="${FS}">${esc(l)}</text>\n`; });
  }
  const usedStyles = [...new Set(edges.map((e) => e.style || "flow"))];
  let lx = MARGIN; for (const r of usedRoles) { s += `<rect x="${lx}" y="${legendY - 9}" width="14" height="12" rx="3" fill="#161b22" stroke="${ROLES[r][0]}" stroke-width="1.6"/><text x="${lx + 20}" y="${legendY + 2}" fill="#8b949e" font-size="11">${esc(ROLES[r][1])}</text>\n`; lx += tw(ROLES[r][1], 11) + 40; }
  if (usedStyles.length > 1 || usedStyles[0] !== "flow") { lx = MARGIN; const ly = legendY + 24; for (const k of usedStyles) { const st = STYLES[k]; s += `<path d="M${lx} ${ly - 3}h30" stroke="${st[0]}" stroke-width="1.6"${st[1] ? ` stroke-dasharray="${st[1]}" stroke-linecap="round"` : ""} fill="none" marker-end="url(#a)"/><text x="${lx + 38}" y="${ly}" fill="#8b949e" font-size="11">${esc(st[2])}</text>\n`; lx += tw(st[2], 11) + 68; } }
  return s + "</svg>\n";
}

export function listSpecs(dir, out = []) {
  for (const name of readdirSync(dir)) { if (SKIP.has(name)) continue; const p = join(dir, name), st = statSync(p); if (st.isDirectory()) listSpecs(p, out); else if (name.endsWith(".diagram.json")) out.push(p); }
  return out;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const targets = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const files = targets.length ? targets.flatMap((t) => (statSync(t).isDirectory() ? listSpecs(t) : [t])) : listSpecs(ROOT);
  let bad = 0;
  for (const f of files) {
    const svg = buildSvg(JSON.parse(readFileSync(f, "utf8"))), out = f.replace(/\.diagram\.json$/, ".svg"), { errors, warnings } = lintSvg(svg);
    writeFileSync(out, svg); bad += errors.length;
    console.log(`${relative(ROOT, out).replace(/\\/g, "/")}: ${errors.length} error(s), ${warnings.length} warning(s)`);
    for (const e of errors.slice(0, 6)) console.log(`  ERROR ${e.rule}: ${e.msg}`);
    for (const w of warnings.slice(0, 3)) console.log(`  warn  ${w.rule}: ${w.msg}`);
  }
  console.log(`diagram specs: ${files.length} built, ${bad} error(s)`);
  process.exit(bad ? 1 : 0);
}
