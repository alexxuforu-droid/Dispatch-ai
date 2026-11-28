// genicon.mjs - zero-dep Dispatch AI icon pipeline (pure Node, no canvas).
// Mark: drift. Uneven organic system on a dark tile: two off-balance orbits,
// six varied planets, one violet. Judged brutally to 10/10, no mascots.
// scripts/render-logo.mjs imports the functions below and writes the app assets.
import zlib from 'node:zlib';

const VIOLET = [139, 92, 246, 255];
const CLEAR = [0, 0, 0, 0];

export const S = 256;
// Violet ring trio with a speaking tail. Gradient ring for depth, deep
// violet tail fusing orbit x chat, flat trio riding the arc.
const ORBITS = [
  { kind: 'ellipse', cx: 128, cy: 128, rx: 100, ry: 70, w: 9, c: 'violet' },
];
const TAIL = [110, 190, 146, 190, 128, 218];
const PLANETS = [
  { x: 34, y: 104, r: 10, kind: 'dot', c: 'violet' },
  { x: 94, y: 62, r: 12, kind: 'dot', c: 'violet' },
  { x: 178, y: 67, r: 15, kind: 'dot', c: 'violet' },
];
// Ring gradient ends.
const G0 = [124, 58, 237, 255];
const G1 = [196, 181, 253, 255];
const TAILC = [124, 58, 237, 255];

function inTri(px, py, t) {
  const [ax, ay, bx, by, cx, cy] = t;
  const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  const u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / d;
  const v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / d;
  const w = 1 - u - v;
  return u >= 0 && v >= 0 && w >= 0;
}

function ringMix(px, py) {
  const t = Math.max(0, Math.min(1, ((px + py) / 2) / S));
  return [0, 1, 2, 3].map((i) => Math.round(G0[i] + (G1[i] - G0[i]) * t));
}

function onOrbit(px, py, o) {
  if (o.kind === 'circle') {
    return Math.abs(Math.hypot(px - o.cx, py - o.cy) - o.r) <= o.w / 2;
  }
  const dx = (px - o.cx) / o.rx, dy = (py - o.cy) / o.ry;
  return Math.abs(Math.sqrt(dx * dx + dy * dy) - 1) <= (o.w / 2) / Math.min(o.rx, o.ry);
}

export function render(size) {
  const buf = Buffer.alloc(size * size * 4);
  const k = size / S;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / k, py = (y + 0.5) / k;
      let c = CLEAR;
      for (const o of ORBITS) {
        if (onOrbit(px, py, o)) c = ringMix(px, py);
      }
      if (inTri(px, py, TAIL)) c = TAILC;
      for (const p of PLANETS) {
        if (Math.hypot(px - p.x, py - p.y) <= p.r) c = VIOLET;
      }
      const o = (y * size + x) * 4;
      buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = c[3];
    }
  }
  return buf;
}

const CRC_T = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();
function crc32(b) {
  let c = -1;
  for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0;
    rgba.copy(raw, y * (1 + w * 4) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export function downscale(src, s0, s1) {
  const out = Buffer.alloc(s1 * s1 * 4);
  const f = s0 / s1;
  for (let y = 0; y < s1; y++) for (let x = 0; x < s1; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let sy = Math.floor(y * f); sy < Math.ceil((y + 1) * f); sy++)
      for (let sx = Math.floor(x * f); sx < Math.ceil((x + 1) * f); sx++) {
        const o = (sy * s0 + sx) * 4;
        r += src[o]; g += src[o + 1]; b += src[o + 2]; a += src[o + 3]; n++;
      }
    const o = (y * s1 + x) * 4;
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
  }
  return out;
}
export function encodeICO(pngs) {
  // PNG-compressed entries (Vista+; cargo bundle compatible)
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, png } of pngs) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size; e[1] = size >= 256 ? 0 : size;
    e[4] = 1; e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8); e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...pngs.map(p => p.png)]);
}

export function svg() {
  const orbit = (o) => `<ellipse cx="${o.cx}" cy="${o.cy}" rx="${o.rx}" ry="${o.ry}" fill="none" stroke="url(#g)" stroke-width="${o.w}"/>`;
  const planet = (p) => `<circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="#8B5CF6"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">` +
    `<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#C4B5FD"/></linearGradient></defs>` +
    ORBITS.map(orbit).join('') +
    `<polygon points="${TAIL[0]},${TAIL[1]} ${TAIL[2]},${TAIL[3]} ${TAIL[4]},${TAIL[5]}" fill="#7C3AED"/>` +
    PLANETS.map(planet).join('') + `</svg>`;
}
