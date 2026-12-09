// 앱 아이콘 PNG 생성 (외부 도구 없이): 남색 바탕 + 흰 원 + 초록 체크
// 실행: node scripts/make-icons.mjs  → public/icons/*.png
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const NAVY = [0x1f, 0x2a, 0x44];
const WHITE = [0xff, 0xff, 0xff];
const GREEN = [0x2e, 0x7d, 0x32];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x, y);
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** scale: 그림 크기 비율 (maskable 은 안전 영역 안으로 줄인다) */
function draw(size, scale) {
  const SS = 4; // 4x4 슈퍼샘플링으로 가장자리를 부드럽게
  const check = [
    [0.355, 0.515],
    [0.455, 0.615],
    [0.655, 0.405],
  ];
  const colorAt = (u, v) => {
    // 중심 기준 좌표를 scale 로 줄인다
    const x = 0.5 + (u - 0.5) / scale;
    const y = 0.5 + (v - 0.5) / scale;
    const d1 = distToSeg(x, y, ...check[0], ...check[1]);
    const d2 = distToSeg(x, y, ...check[1], ...check[2]);
    if (Math.min(d1, d2) < 0.05) return GREEN;
    if (Math.hypot(x - 0.5, y - 0.5) < 0.3) return WHITE;
    return NAVY;
  };
  return png(size, (px, py) => {
    const acc = [0, 0, 0];
    for (let i = 0; i < SS; i++)
      for (let j = 0; j < SS; j++) {
        const c = colorAt((px + (i + 0.5) / SS) / size, (py + (j + 0.5) / SS) / size);
        acc[0] += c[0];
        acc[1] += c[1];
        acc[2] += c[2];
      }
    return acc.map((v) => Math.round(v / (SS * SS)));
  });
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", draw(192, 1.25));
writeFileSync("public/icons/icon-512.png", draw(512, 1.25));
writeFileSync("public/icons/maskable-512.png", draw(512, 1)); // 안전 영역(가운데 80%) 안
writeFileSync("public/icons/apple-touch-icon.png", draw(180, 1.15));
console.log("public/icons 에 아이콘 4개를 만들었습니다.");
