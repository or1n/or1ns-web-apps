/* Layout audit (shared/layout-web-apps-shared.md). Paste into the browser console or javascript_tool on an app page, after
   setting the viewport (390, 768, 1280, 1920, 2560). auditLayout("left"|"top"|"right") returns one result row.
   Pass: noHScroll, overlaps 0, maxChars <= 90 (prose), used >= 0.9 of the page cap or the free width. */
window.auditLayout = (nav) => {
  const frame = document.querySelector(".frame"); if (nav && frame) frame.dataset.nav = nav;
  const content = document.querySelector(".app-content") || document.querySelector("main") || document.body;
  const r = content.getBoundingClientRect(), vw = document.documentElement.clientWidth;
  const c = document.createElement("canvas").getContext("2d"); let maxChars = 0;
  for (const p of content.querySelectorAll("p, .hint, li")) {
    const t = (p.textContent || "").trim(); if (t.length < 60 || !p.offsetParent) continue; if (p.tagName === "LI" && p.children.length > 1) continue; /* a data row (several cells), not running prose */
    const cs = getComputedStyle(p); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const w = p.getBoundingClientRect().width, aw = c.measureText(t.slice(0, 120)).width / Math.min(120, t.length);
    maxChars = Math.max(maxChars, Math.min(t.length, Math.round(w / aw)));
  }
  const tiles = [...content.querySelectorAll(".tile-surface")].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
  let overlaps = 0;
  for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) { const a = tiles[i], b = tiles[j]; const nest = (x, y) => x.left <= y.left + 1 && x.right >= y.right - 1 && x.top <= y.top + 1 && x.bottom >= y.bottom - 1; if (nest(a, b) || nest(b, a)) continue; if (a.left + 2 < b.right && b.left + 2 < a.right && a.top + 2 < b.bottom && b.top + 2 < a.bottom && !(a.width === b.width && a.height === b.height && a.top === b.top)) { const inter = Math.min(a.right, b.right) - Math.max(a.left, b.left); if (inter > 4) overlaps++; } }
  const widths = [...new Set(tiles.map((t) => Math.round(t.width)))];
  return JSON.stringify({ nav: frame?.dataset.nav, vw, content: Math.round(r.width), contentX: Math.round(r.left), noHScroll: document.documentElement.scrollWidth <= vw + 1, maxChars, tiles: tiles.length, tileW: widths.slice(0, 4), overlaps });
};

/* all three menu positions at the current viewport; each switch gets 700 ms to settle (bento packing re-flows) */
window.auditAll = async () => { const o = []; for (const n of ["left", "top", "right"]) { window.auditLayout(n); await new Promise((r) => setTimeout(r, 700)); o.push(window.auditLayout(n)); } return JSON.stringify(o); };
