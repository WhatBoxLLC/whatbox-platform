// Makes the WhatBox admin's browser icons (admin.whatboxdating.com) from public/whatbox/icon.svg.
// Run from apps/member after changing the SVG: node scripts/make-whatbox-icons.mjs
// (sharp comes from apps/api's dependencies in the workspace.)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const sharp = createRequire(join(process.cwd(), '../api/package.json'))('sharp');
const dir = join(process.cwd(), 'public/whatbox');
const svg = readFileSync(join(dir, 'icon.svg'));
const png = (size, flatten) => { let s = sharp(svg, { density: 384 }).resize(size, size); if (flatten) s = s.flatten({ background: flatten }); return s.png().toBuffer(); };

writeFileSync(join(dir, 'icon-32.png'), await png(32));
writeFileSync(join(dir, 'icon-192.png'), await png(192));
// iOS draws its own rounded corners and shows transparency as black, so the home-screen icon is a full square.
writeFileSync(join(dir, 'apple-touch-icon.png'), await sharp(Buffer.from(String(svg).replace(/rx="\d+"/, 'rx="0"')), { density: 384 }).resize(180, 180).png().toBuffer());

// favicon.ico holding 16/32/48 PNGs (browsers ask for /favicon.ico on their own).
const pngs = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(size) })));
const head = Buffer.alloc(6 + 16 * pngs.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
let offset = head.length;
pngs.forEach((p, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(p.size, o); head.writeUInt8(p.size, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(p.data.length, o + 8); head.writeUInt32LE(offset, o + 12);
  offset += p.data.length;
});
writeFileSync(join(dir, 'favicon.ico'), Buffer.concat([head, ...pngs.map((p) => p.data)]));
console.log('WhatBox admin icons written to public/whatbox');
