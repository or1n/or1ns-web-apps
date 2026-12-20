import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { decodePng, diffRatio } from "./png.mjs";

const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let r = 0xffffffff; for (const x of b) r = t[(r ^ x) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
const chunk = (name, body) => { const h = Buffer.alloc(8); h.writeUInt32BE(body.length, 0); h.write(name, 4, "latin1"); const t = Buffer.concat([h.subarray(4), body]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(t)); return Buffer.concat([h.subarray(0, 4), t, c]); };
/** 2x2 RGBA PNG whose rows use filter 0 and 1 (sub), to exercise the unfilter step */
function make(px) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 6;
  const r0 = [0, ...px.slice(0, 8)], r1 = [1, ...px.slice(8, 12), ...px.slice(12, 16).map((v, i) => (v - px[8 + i] + 256) & 255)];
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.from([...r0, ...r1]))), chunk("IEND", Buffer.alloc(0))]);
}

test("decodePng reads filtered rows", () => {
  const px = [1, 2, 3, 255, 9, 8, 7, 255, 50, 60, 70, 255, 52, 61, 90, 255];
  assert.deepEqual([...decodePng(make(px)).data], px);
});
test("diffRatio counts only pixels above the channel tolerance", () => {
  const a = decodePng(make([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]));
  const b = decodePng(make([10, 0, 0, 255, 0, 0, 0, 255, 0, 90, 0, 255, 0, 0, 0, 255]));
  assert.equal(diffRatio(a, b, 24), 0.25);
  assert.equal(diffRatio(a, { ...b, width: 3 }), 1);
});
