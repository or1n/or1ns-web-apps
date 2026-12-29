#!/usr/bin/env node
// Diagram linter: reads SVG schematics and reports what makes them hard to read.
//   text-overflow    a label wider (estimated) than the box it sits in, or outside the canvas
//   line-through-box a line or arrow that runs through a box it does not start or end at
//   box-overlap      two boxes that overlap without one containing the other
//   text-overlap     two labels that overlap
//   small-font       text under 11 px
//   crossing         two lines that cross (warning: allowed, but fewer is better)
//   label-near-box   an edge label (data-role="label") within 4 px of a box
//   label-stacked    two edge labels closer than their height (or overlapping)
//   arrow-overlap    two arrowheads closer than 7 px (they would draw over each other)
//   curve-skipped    a curved path the linter cannot check (warning)
// Usage: node scripts/diagram-lint.mjs [--json] [files or folders]   (default: every docs/diagrams/*.svg in the workspace)
// Exit code 1 when any error is found. Rules and the how-to: shared/diagrams-web-apps-shared.md.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["node_modules", "data", ".git", "archive", "bin", "obj", "dist"]);
export const CHAR_W = 0.56, CHAR_W_BOLD = 0.62;   // average glyph width as a share of the font size: measured 0.44 (Segoe UI) to 0.50, widened for the fallback fonts a Linux or GitHub renderer uses (DejaVu, Liberation)

const attr = (tag, name) => { const m = new RegExp(`\\b${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
const unesc = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Pulls rects, texts and line segments out of an SVG string (no transforms: a file that uses them is reported once). */
export function parseSvg(svg) {
  const vb = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number) || [0, 0, num(attr(svg, "width")), num(attr(svg, "height"))];
  const canvas = { w: vb[2], h: vb[3] };
  const rects = [...svg.matchAll(/<rect\b[^>]*>/g)].map((m) => m[0]).map((t) => ({ x: num(attr(t, "x")), y: num(attr(t, "y")), w: num(attr(t, "width")), h: num(attr(t, "height")), role: attr(t, "data-role"), tag: t }))
    .filter((r) => r.w > 0 && r.h > 0);
  const texts = [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((m) => {
    const fs = num(attr(m[1], "font-size"), 16), body = unesc(m[2].replace(/<[^>]*>/g, ""));
    const bold = /font-weight="(700|bold|600)"/.test(m[1]);
    return { x: num(attr(m[1], "x")), y: num(attr(m[1], "y")), fs, anchor: attr(m[1], "text-anchor") || "start", text: body, w: body.length * fs * (bold ? CHAR_W_BOLD : CHAR_W) };
  }).filter((t) => t.text.trim());
  const segs = []; let curves = 0;
  for (const m of svg.matchAll(/<path\b[^>]*>/g)) {
    const d = attr(m[0], "d"); if (!d) continue;
    if (/[CcQqAaSsTt]/.test(d)) { curves++; continue; }
    const toks = [...d.matchAll(/([MLHVZmlhvz])([^MLHVZmlhvz]*)/g)]; let x = 0, y = 0, sx = 0, sy = 0; const arrow = /marker-end|marker-start/.test(m[0]);
    for (const [, c, args] of toks) {
      const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
      if (c === "M") { x = n[0]; y = n[1]; sx = x; sy = y; }
      else if (c === "L") { segs.push({ x1: x, y1: y, x2: n[0], y2: n[1], arrow }); x = n[0]; y = n[1]; }
      else if (c === "H") { segs.push({ x1: x, y1: y, x2: n[0], y2: y, arrow }); x = n[0]; }
      else if (c === "V") { segs.push({ x1: x, y1: y, x2: x, y2: n[0], arrow }); y = n[0]; }
      else if (c === "Z" || c === "z") { segs.push({ x1: x, y1: y, x2: sx, y2: sy, arrow }); x = sx; y = sy; }
    }
  }
  for (const m of svg.matchAll(/<line\b[^>]*>/g)) segs.push({ x1: num(attr(m[0], "x1")), y1: num(attr(m[0], "y1")), x2: num(attr(m[0], "x2")), y2: num(attr(m[0], "y2")), arrow: /marker/.test(m[0]) });
  return { canvas, rects, texts, segs, curves, transforms: /\btransform="/.test(svg) };
}

const textBox = (t) => { const x0 = t.anchor === "middle" ? t.x - t.w / 2 : t.anchor === "end" ? t.x - t.w : t.x; return { x0, x1: x0 + t.w, y0: t.y - t.fs * 0.8, y1: t.y + t.fs * 0.25 }; };
const inside = (r, x, y, pad = 0) => x > r.x + pad && x < r.x + r.w - pad && y > r.y + pad && y < r.y + r.h - pad;
const contains = (a, b) => b.x >= a.x - 0.5 && b.y >= a.y - 0.5 && b.x + b.w <= a.x + a.w + 0.5 && b.y + b.h <= a.y + a.h + 0.5;
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Length of the part of a segment that lies inside the rect shrunk by `pad` (Liang-Barsky clip). */
function clipLen(s, r, pad = 1.5) {
  const x0 = r.x + pad, x1 = r.x + r.w - pad, y0 = r.y + pad, y1 = r.y + r.h - pad; if (x1 <= x0 || y1 <= y0) return 0;
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1; let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, s.x1 - x0], [dx, x1 - s.x1], [-dy, s.y1 - y0], [dy, y1 - s.y1]]) {
    if (p === 0) { if (q < 0) return 0; } else { const t = q / p; if (p < 0) { if (t > t1) return 0; if (t > t0) t0 = t; } else { if (t < t0) return 0; if (t < t1) t1 = t; } }
  }
  return Math.max(0, t1 - t0) * Math.hypot(dx, dy);
}
const cross = (a, b) => { // proper crossing of two segments (touching ends and collinear overlaps do not count)
  const d = (a.x2 - a.x1) * (b.y2 - b.y1) - (a.y2 - a.y1) * (b.x2 - b.x1); if (Math.abs(d) < 1e-9) return false;
  const t = ((b.x1 - a.x1) * (b.y2 - b.y1) - (b.y1 - a.y1) * (b.x2 - b.x1)) / d, u = ((b.x1 - a.x1) * (a.y2 - a.y1) - (b.y1 - a.y1) * (a.x2 - a.x1)) / d;
  return t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98;
};

/** @returns {{ errors: {rule:string, msg:string}[], warnings: {rule:string, msg:string}[] }} */
export function lintSvg(svg) {
  const { canvas, rects, texts, segs, curves, transforms } = parseSvg(svg);
  const errors = [], warnings = [], E = (rule, msg) => errors.push({ rule, msg }), W = (rule, msg) => warnings.push({ rule, msg });
  if (transforms) W("transform-skipped", "the file uses transform=, so positions are not checked");
  if (curves) W("curve-skipped", `${curves} curved path(s) not checked`);
  if (transforms) return { errors, warnings };
  const nodes = rects.filter((r) => r.role !== "label" && !(r.w >= canvas.w - 2 && r.h >= canvas.h - 2));   // the background is not a box
  const panels = nodes.filter((a) => nodes.some((b) => b !== a && b.w * b.h < a.w * a.h && contains(a, b)));   // a rect that holds other rects is a panel: lines may cross it
  const boxes = nodes.filter((r) => !panels.includes(r));
  for (const t of texts) {
    const b = textBox(t), label = t.text.slice(0, 40);
    if (t.fs < 11) W("small-font", `"${label}" is ${t.fs}px`);
    if (b.x0 < -1 || b.x1 > canvas.w + 1 || b.y0 < -1 || b.y1 > canvas.h + 1) E("text-overflow", `"${label}" runs outside the canvas`);
    const host = [...nodes].filter((r) => inside(r, t.anchor === "middle" ? t.x : t.anchor === "end" ? t.x - 1 : t.x + 1, t.y - t.fs * 0.3)).sort((p, q) => p.w * p.h - q.w * q.h)[0];
    if (host && (b.x1 > host.x + host.w - 3 || b.x0 < host.x + 3 || b.y1 > host.y + host.h - 1)) E("text-overflow", `"${label}" does not fit its box (${Math.round(t.w)} px wide, box ${Math.round(host.w)} px)`);
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = textBox(texts[i]), b = textBox(texts[j]);
    if (a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 2 && b.y0 < a.y1 - 2) E("text-overlap", `"${texts[i].text.slice(0, 30)}" and "${texts[j].text.slice(0, 30)}" overlap`);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (overlap(boxes[i], boxes[j]) && !contains(boxes[i], boxes[j]) && !contains(boxes[j], boxes[i])) E("box-overlap", `boxes at (${boxes[i].x},${boxes[i].y}) and (${boxes[j].x},${boxes[j].y}) overlap`);
  for (const s of segs) for (const r of boxes) { const len = clipLen(s, r); if (len > 2) E("line-through-box", `a line from (${Math.round(s.x1)},${Math.round(s.y1)}) to (${Math.round(s.x2)},${Math.round(s.y2)}) runs ${Math.round(len)} px through the box at (${r.x},${r.y})`); }
  const at = []; for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (cross(segs[i], segs[j])) { const v = segs[i].x1 === segs[i].x2 ? segs[i] : segs[j], h = v === segs[i] ? segs[j] : segs[i]; at.push(`(${Math.round(v.x1)},${Math.round(h.y1)})`); }
  if (at.length) W("crossing", `${at.length} line crossing(s) at ${at.slice(0, 5).join(" ")}`);
  const labels = rects.filter((r) => r.role === "label");
  for (const l of labels) for (const b of boxes) {
    const dx = Math.max(b.x - (l.x + l.w), l.x - (b.x + b.w), 0), dy = Math.max(b.y - (l.y + l.h), l.y - (b.y + b.h), 0);
    if (Math.hypot(dx, dy) < 4) E("label-near-box", `edge label at (${Math.round(l.x)},${Math.round(l.y)}) is ${Math.round(Math.hypot(dx, dy))} px from the box at (${b.x},${b.y})`);
  }
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    const a = labels[i], b = labels[j], dx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0), dy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0);
    if (dx < 4 && dy < Math.max(a.h, b.h)) E("label-stacked", `edge labels at (${Math.round(a.x)},${Math.round(a.y)}) and (${Math.round(b.x)},${Math.round(b.y)}) are closer than their height`);
  }
  const tips = []; for (const m of svg.matchAll(/<path\b[^>]*>/g)) { const d = attr(m[0], "d"); if (!d || /[CcQqAaSsTt]/.test(d)) continue; const pts = [...d.matchAll(/(-?[\d.]+)[\s,]+(-?[\d.]+)/g)].map((q) => [Number(q[1]), Number(q[2])]); if (pts.length < 2) continue; if (/marker-end/.test(m[0])) tips.push(pts.at(-1)); if (/marker-start/.test(m[0])) tips.push(pts[0]); }
  for (let i = 0; i < tips.length; i++) for (let j = i + 1; j < tips.length; j++) if (Math.hypot(tips[i][0] - tips[j][0], tips[i][1] - tips[j][1]) < 7) E("arrow-overlap", `two arrowheads at (${Math.round(tips[i][0])},${Math.round(tips[i][1])}) overlap`);
  return { errors, warnings };
}

export function listSvgs(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue; const p = join(dir, name), st = statSync(p);
    if (st.isDirectory()) listSvgs(p, out); else if (name.endsWith(".svg") && /diagrams/.test(p.replace(/\\/g, "/"))) out.push(p);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), json = args.includes("--json"), targets = args.filter((a) => !a.startsWith("--"));
  const files = targets.length ? targets.flatMap((t) => (statSync(t).isDirectory() ? listSvgs(t) : [t])) : listSvgs(ROOT);
  let bad = 0, warn = 0; const report = [];
  for (const f of files) {
    const { errors, warnings } = lintSvg(readFileSync(f, "utf8")); bad += errors.length; warn += warnings.length;
    report.push({ file: relative(ROOT, f).replace(/\\/g, "/"), errors, warnings });
  }
  if (json) console.log(JSON.stringify(report, null, 1));
  else {
    for (const r of report) { if (!r.errors.length && !r.warnings.length) continue; console.log(`${r.file}: ${r.errors.length} error(s), ${r.warnings.length} warning(s)`); for (const e of r.errors.slice(0, 6)) console.log(`  ERROR ${e.rule}: ${e.msg}`); for (const w of r.warnings.slice(0, 3)) console.log(`  warn  ${w.rule}: ${w.msg}`); }
    console.log(`diagrams: ${files.length} files, ${bad} error(s), ${warn} warning(s)`);
  }
  process.exit(bad ? 1 : 0);
}
