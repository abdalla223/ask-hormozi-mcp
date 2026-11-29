// Generate assets/icon.png - a 512x512 flat icon: black bg, white "H", red bar.
// No dependencies: writes a PNG via raw zlib + manual chunks.
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const S = 512;
const px = new Uint8Array(S * S * 4);

function rect(x0, y0, x1, y1, [r, g, b]) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * S + x) * 4;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    }
  }
}

const BLACK = [10, 10, 12];
const WHITE = [245, 245, 245];
const RED = [214, 40, 40];

rect(0, 0, S, S, BLACK);
// Bold "H": two uprights + crossbar, centered, occupying middle ~60%.
const w = 62;            // stroke width
const lx = 128, rx = S - 128 - w; // upright x positions
const ty = 118, by = S - 118;     // upright y span
rect(lx, ty, lx + w, by, WHITE);
rect(rx, ty, rx + w, by, WHITE);
rect(lx, ty + (by - ty) / 2 - w / 2, rx + w, ty + (by - ty) / 2 + w / 2, WHITE);
// Red accent bar under the H.
rect(lx, by + 26, rx + w, by + 26 + 34, RED);

// PNG encode: RGBA rows each prefixed with filter byte 0.
const raw = new Uint8Array(S * (S * 4 + 1));
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0;
  raw.set(px.subarray(y * S * 4, (y + 1) * S * 4), y * (S * 4 + 1) + 1);
}
const idat = deflateSync(raw, { level: 9 });

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}
function crc32(buf) {
  let c, table = crc32.t;
  if (!table) {
    table = crc32.t = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  c = -1;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c;
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit, RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", idat),
  chunk("IEND", Buffer.alloc(0)),
]);

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "icon.png");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log(`wrote ${out} (${png.length} bytes)`);
