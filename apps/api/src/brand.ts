// Site logo and icon files: /v1/brand/<site>/<file>. Public, cached, and made on request from the
// uploads in the site's own photo storage (see packages/core/src/brand.ts for which file uses what).
import { type BrandFile, brandFile, BRAND_DEFAULT_BACKGROUND, iconLayout, iconSource, type Platform, ringMarkSvg, type Site } from '@whatbox/core';
import sharp from 'sharp';

type Made = { data: Buffer; type: string };
const cache = new Map<string, Made>();
const CACHE_MAX = 400;

function remember(key: string, made: Made) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, made);
  return made;
}

async function download(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch { return null; }
}

/** Draws a mark on a square icon: the background (a rounded tile for browser tabs), the mark centered. */
export async function drawIcon(mark: Buffer, size: number, use: Parameters<typeof iconLayout>[0], background: string): Promise<Buffer> {
  const { fill, radius } = iconLayout(use);
  // Work large, then shrink once, so small sizes stay crisp.
  const big = Math.max(size, 512);
  const inner = Math.round(big * fill);
  const m = await sharp(mark).resize({ width: inner, height: inner, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const r = Math.round(big * radius);
  const tile = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${big}" height="${big}"><rect width="${big}" height="${big}" rx="${r}" ry="${r}" fill="${background}"/></svg>`);
  const off = Math.round((big - inner) / 2);
  let img = sharp(tile).composite([{ input: m, left: off, top: off }]);
  // App stores want no transparency at all.
  if (use === 'store' || use === 'apple' || use === 'maskable') img = sharp(await img.png().toBuffer()).flatten({ background });
  const out = await img.png().toBuffer();
  return size === big ? out : sharp(out).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
}

/** A .ico holding PNG images (every browser since IE Vista reads these). */
export function packIco(pngs: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach((p, i) => {
    const o = 6 + 16 * i;
    head.writeUInt8(p.size >= 256 ? 0 : p.size, o); head.writeUInt8(p.size >= 256 ? 0 : p.size, o + 1);
    head.writeUInt8(0, o + 2); head.writeUInt8(0, o + 3);
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(p.data.length, o + 8); head.writeUInt32LE(offset, o + 12);
    offset += p.data.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.data)]);
}

async function markFor(platform: Platform, site: Site, use: Parameters<typeof iconLayout>[0]): Promise<Buffer> {
  const from = iconSource(site.theme.brand, use);
  const url = from ? platform.brandSource(site, from) : null;
  const got = url ? await download(url) : null;
  if (got) return got;
  return sharp(Buffer.from(ringMarkSvg(site.theme))).png().toBuffer();
}

/** One brand file for a site, or null when it doesn't exist (an unknown name, or no logo uploaded). */
export async function brandAsset(platform: Platform, site: Site, name: string): Promise<Made | null> {
  const f: BrandFile | null = brandFile(name);
  if (!f) return null;
  const b = site.theme.brand;
  const key = `${site.id}:${b?.v ?? 0}:${site.theme.accent}:${site.theme.second}:${name}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const background = b?.iconBackground ?? BRAND_DEFAULT_BACKGROUND;
  if (f.kind === 'logo') {
    const url = platform.brandSource(site, 'logo');
    const data = url ? await download(url) : null;
    return data ? remember(key, { data, type: 'image/png' }) : null;
  }
  if (f.kind === 'ico') {
    const mark = await markFor(platform, site, 'tab');
    const pngs = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await drawIcon(mark, size, 'tab', background) })));
    return remember(key, { data: packIco(pngs), type: 'image/x-icon' });
  }
  const mark = await markFor(platform, site, f.use);
  return remember(key, { data: await drawIcon(mark, f.size, f.use, background), type: 'image/png' });
}
