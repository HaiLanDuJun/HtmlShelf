import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = resolve(__dirname, '../public/icons');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = deflateSync(raw);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawShelfIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size;

  const setPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= s || y < 0 || y >= s) return;
    const idx = (y * s + x) * 4;
    rgba[idx] = r;
    rgba[idx + 1] = g;
    rgba[idx + 2] = b;
    rgba[idx + 3] = a;
  };

  const radius = Math.max(2, Math.round(s * 0.22));
  const fillRoundedRect = (x0, y0, w, h, rad, colorFn) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        let dx = 0;
        let dy = 0;
        if (x < x0 + rad) dx = x0 + rad - x;
        else if (x >= x0 + w - rad) dx = x - (x0 + w - rad - 1);
        if (y < y0 + rad) dy = y0 + rad - y;
        else if (y >= y0 + h - rad) dy = y - (y0 + h - rad - 1);
        if (dx * dx + dy * dy <= rad * rad) {
          const [r, g, b, a] = colorFn(x, y);
          setPixel(x, y, r, g, b, a);
        }
      }
    }
  };

  // Indigo-slate gradient background rounded square
  fillRoundedRect(0, 0, s, s, radius, (x, y) => {
    const t = (x + y) / (2 * s);
    const r = Math.round(59 + (79 - 59) * t);
    const g = Math.round(130 + (70 - 130) * t);
    const b = Math.round(246 + (229 - 246) * t);
    return [r, g, b, 255];
  });

  // White document / shelf card inside
  const padX = Math.max(2, Math.round(s * 0.2));
  const padY = Math.max(2, Math.round(s * 0.16));
  const cardW = s - padX * 2;
  const cardH = s - padY * 2;
  const cardRad = Math.max(1, Math.round(s * 0.08));

  fillRoundedRect(padX, padY, cardW, cardH, cardRad, () => [255, 255, 255, 248]);

  // Three horizontal outline bars representing HTML heading hierarchy
  const barX = padX + Math.max(1, Math.round(cardW * 0.16));
  const barH = Math.max(1, Math.round(s * 0.08));
  const bars = [
    { y: padY + Math.round(cardH * 0.22), w: Math.round(cardW * 0.68), color: [67, 56, 202, 255] },
    { y: padY + Math.round(cardH * 0.46), w: Math.round(cardW * 0.52), color: [99, 102, 241, 255] },
    { y: padY + Math.round(cardH * 0.70), w: Math.round(cardW * 0.60), color: [148, 163, 184, 255] },
  ];

  for (const bar of bars) {
    for (let y = bar.y; y < bar.y + barH; y++) {
      for (let x = barX; x < Math.min(padX + cardW - 1, barX + bar.w); x++) {
        setPixel(x, y, bar.color[0], bar.color[1], bar.color[2], bar.color[3]);
      }
    }
  }

  return encodePng(s, s, rgba);
}

mkdirSync(iconsDir, { recursive: true });
for (const size of [16, 48, 128]) {
  const png = drawShelfIcon(size);
  writeFileSync(resolve(iconsDir, `icon${size}.png`), png);
}

console.log('Generated icons: icon16.png, icon48.png, icon128.png');
