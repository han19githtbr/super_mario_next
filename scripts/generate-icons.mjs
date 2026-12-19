import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.join(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// Minimal PNG encoder (RGBA 8-bit)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function hex(h) {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255];
}

// 32x32 pixel-art emblem: vibrant Super Dino World icon
const PALETTE = {
  '.': null,
  'k': hex('#181425'), // dark outline
  'w': hex('#ffffff'),
  'y': hex('#ffd93d'), // star gold
  'o': hex('#ff9f1c'), // star shade
  'g': hex('#39c44b'), // dino bright green
  'd': hex('#1e8a38'), // dino shade
  'l': hex('#86ef7d'), // dino highlight
  'c': hex('#fff3d6'), // dino cream belly/cheek
  'r': hex('#ff3b3b'), // cap/saddle red
  'm': hex('#b81d2b'), // cap shade
  's': hex('#2ec4ff'), // bright sky
  'b': hex('#1d6fe8'), // deep sky
  'h': hex('#42d65e'), // hill
  'f': hex('#199b44'), // hill shade
};

// Draw 32x32 artwork procedurally for crisp rounded feel
function drawIconPixelGrid(maskable = false) {
  const G = 32;
  const grid = new Array(G * G).fill(null);

  const set = (x, y, c) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || xi >= G || yi < 0 || yi >= G) return;
    grid[yi * G + xi] = c;
  };

  // Gradient sunny sky backdrop
  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      const t = y / (G - 1);
      const r = Math.round(28 + (120 - 28) * t);
      const g = Math.round(115 + (225 - 115) * t);
      const b = Math.round(240 + (255 - 240) * t);
      set(x, y, [r, g, b, 255]);
    }
  }

  // Fluffy clouds
  const cloud = (cx, cy) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) === 3 && dy === -1) continue;
        if (Math.abs(dx) === 2 && dy === -1 && Math.abs(dy) === 1) {
          set(cx + dx, cy + dy, PALETTE.w);
        } else {
          set(cx + dx, cy + dy, dy === 1 ? [220, 244, 255, 255] : PALETTE.w);
        }
      }
    }
  };
  cloud(7, 7);
  cloud(25, 9);

  // Rolling green hills
  for (let x = 0; x < G; x++) {
    const hill1 = 23 - Math.round(Math.sin(x * 0.22) * 3.5);
    const hill2 = 26 - Math.round(Math.cos(x * 0.28 + 1) * 2.5);
    for (let y = hill1; y < G; y++) {
      set(x, y, y === hill1 ? PALETTE.l : y < hill1 + 3 ? PALETTE.h : PALETTE.f);
    }
    for (let y = hill2; y < G; y++) {
      set(x, y, y === hill2 ? PALETTE.g : PALETTE.d);
    }
  }

  // Gold sparkle stars
  const sparkle = (cx, cy) => {
    set(cx, cy, PALETTE.w);
    set(cx - 1, cy, PALETTE.y);
    set(cx + 1, cy, PALETTE.y);
    set(cx, cy - 1, PALETTE.y);
    set(cx, cy + 1, PALETTE.y);
  };
  sparkle(25, 16);
  sparkle(5, 14);

  // Cute friendly Dino head + Hero red cap centered
  const ox = maskable ? 0 : 0;
  const sprite = [
    '................................',
    '............kkkkkk..............',
    '..........kkrrrrrrkk............',
    '.........krrrwwwwrrrkk..........',
    '........krrrwwrrwwrrrkk.........',
    '........krrrmmmmmmmmrk..........',
    '.......kmmrrrrrrrrrrrrk.........',
    '........kkkkkmmmmmmkkkk.........',
    '........kllllkggggk.............',
    '.......klggggkgggggk............',
    '.......kgwwkkgwggwwk............',
    '.......kgwwkkgwkwkggkk..........',
    '......kkgggkkgwwkggggggk........',
    '.....kgggllllllllgggggggk.......',
    '....kggllggggggggggggggggk......',
    '....kglggcccccccccccgggggk......',
    '....kgdgcccwwcccwwcccggggk......',
    '....kgggcccwwcccwwcccggggk......',
    '.....kggcccccccccccccgggk.......',
    '......kkggcccccccccggdkk........',
    '........kkddggggggddkk..........',
    '.........krrddddddkk............',
    '........krrrrrkkgggk............',
    '.......kggdrrkgglccgk...........',
    '.......kggddkgglccccgk..........',
    '........kkk..kgglccgk...........',
    '.............kddggggk...........',
    '..............kkddkk............',
    '................................',
    '................................',
    '................................',
    '................................',
  ];

  // Shift down 2px to center visually
  for (let y = 0; y < sprite.length; y++) {
    const row = sprite[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const col = PALETTE[ch];
      if (col) {
        set(x + ox, y + 1, col);
      }
    }
  }

  // Subtle dark-blue arcade border frame for non-maskable
  if (!maskable) {
    for (let i = 0; i < G; i++) {
      set(i, 0, PALETTE.k);
      set(i, G - 1, PALETTE.k);
      set(0, i, PALETTE.k);
      set(G - 1, i, PALETTE.k);
    }
  }

  return { grid, G };
}

function renderIcon(size, maskable = false) {
  const { grid, G } = drawIconPixelGrid(maskable);
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    const gy = Math.min(G - 1, Math.floor((y * G) / size));
    for (let x = 0; x < size; x++) {
      const gx = Math.min(G - 1, Math.floor((x * G) / size));
      const c = grid[gy * G + gx] || [0, 0, 0, 255];
      const idx = (y * size + x) * 4;
      rgba[idx] = c[0];
      rgba[idx + 1] = c[1];
      rgba[idx + 2] = c[2];
      rgba[idx + 3] = c[3];
    }
  }
  return encodePNG(size, size, rgba);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, false));
console.log('Generated pixel-art PWA icons in public/icons/');
