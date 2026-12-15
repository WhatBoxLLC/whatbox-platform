// Photo files: normalized with sharp, then stored per site.
// Local dev writes to disk and serves signed URLs from this API. Azure uses one private Blob
// container per site (optionally one storage account per site) and hands out short-lived SAS URLs.
import { BlobServiceClient, BlobSASPermissions, generateBlobSASQueryParameters, StorageSharedKeyCredential } from '@azure/storage-blob';
import type { PhotoStore, Site } from '@whatbox/core';
import { RuleError } from '@whatbox/core';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import sharp from 'sharp';
import { config } from './config';

const MAX_EDGE = 1600;
const URL_TTL_S = 3600;

// Re-encode every upload: checks it really is an image, applies EXIF rotation, strips all
// metadata (GPS location included), and caps the size.
export async function normalizeImage(input: Buffer): Promise<{ data: Buffer; contentType: string }> {
  let meta: sharp.Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    throw new RuleError('not_an_image', 'That file is not a photo we can read. Try a JPEG, PNG, WebP or HEIC.', 415);
  }
  if (!meta.format || !['jpeg', 'png', 'webp', 'heif', 'avif', 'gif'].includes(meta.format)) {
    throw new RuleError('not_an_image', 'That file type is not supported. Try a JPEG, PNG or WebP.', 415);
  }
  const data = await sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
  return { data, contentType: 'image/jpeg' };
}

/** Group logos: a PNG that fits in 512 x 512, trimmed of empty edges. With clean on (the default), a plain
 *  background (the color around the edge, when most of the edge is one color) becomes transparent: we flood
 *  in from the edges, so the same color inside the logo is kept, and soften the boundary so it isn't jagged. */
/** opts.box: the largest size kept (groups: 1200 × 600). opts.png: always PNG (site logos and icons, which are drawn on other colors). */
export async function makeLogo(input: Buffer, clean: boolean, opts: { box?: { width: number; height: number }; png?: boolean } = {}): Promise<{ data: Buffer; contentType: string; cleaned: boolean; width: number; height: number }> {
  let meta: sharp.Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    throw new RuleError('not_an_image', 'That file is not an image we can read. Try a PNG or JPG.', 415);
  }
  if (!meta.format || !['jpeg', 'png', 'webp', 'heif', 'avif', 'gif'].includes(meta.format)) {
    throw new RuleError('not_an_image', 'That file type is not supported. Try a PNG or JPG.', 415);
  }
  // Work at up to 1600 px, then make the final size after trimming.
  const { data: px, info } = await sharp(input, { limitInputPixels: 50_000_000 }).rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  if (Math.min(w, h) < 48) throw new RuleError('too_small', 'That image is too small for a logo. Use one at least 512 pixels wide.');
  const cleaned = clean ? clearBackground(px, w, h) : false;
  let img = sharp(px, { raw: { width: w, height: h, channels: 4 } });
  // Trim empty or plain edges so the logo fills its space.
  const trimmed = await img.png().toBuffer().then((b) => sharp(b).trim({ threshold: 10 }).toBuffer()).catch(() => null);
  img = sharp(trimmed ?? (await img.png().toBuffer()));
  // Square logos up to 600 px; wide ones (shown as a banner) up to 1200 px wide.
  const sized = await img.resize({ ...(opts.box ?? { width: 1200, height: 600 }), fit: 'inside', withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const out = sharp(sized.data);
  const see = await out.clone().ensureAlpha().stats();
  const transparent = opts.png || (see.channels[3]?.min ?? 255) < 250;
  // See-through logos stay PNG (a 256-color palette keeps them small); photos and solid images are JPEG,
  // which keeps a photo's colors smooth.
  const data = transparent
    ? await out.png({ compressionLevel: 9, palette: true, quality: 90, effort: 8 }).toBuffer()
    : await out.flatten({ background: '#ffffff' }).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  return { data, contentType: transparent ? 'image/png' : 'image/jpeg', cleaned, width: sized.info.width, height: sized.info.height };
}

/** Makes a plain border background transparent, in place. Returns false (and changes nothing) when the
 *  edge isn't mostly one color, or is already transparent. */
export function clearBackground(px: Buffer, w: number, h: number): boolean {
  const at = (x: number, y: number) => (y * w + x) * 4;
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(at(x, 0), at(x, h - 1));
  for (let y = 1; y < h - 1; y++) edge.push(at(0, y), at(w - 1, y));
  if (edge.filter((i) => px[i + 3] < 16).length > edge.length * 0.5) return false; // already transparent
  // The most common edge color, in coarse buckets.
  const counts = new Map<number, number>();
  for (const i of edge) { const k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4); counts.set(k, (counts.get(k) ?? 0) + 1); }
  const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const pick = edge.filter((i) => (((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4)) === top[0]);
  const bg = [0, 1, 2].map((c) => pick.reduce((s, i) => s + px[i + c], 0) / pick.length);
  const dist = (i: number) => Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]);
  const NEAR = 32, FAR = 150; // fully clear under NEAR; partly clear up to FAR (anti-aliased edges)
  // A plain background is one flat color all round the edge. A photo (sky fading to buildings, say) is not:
  // most of its edge differs a little, so it is left alone.
  if (edge.filter((i) => dist(i) < 20).length < edge.length * 0.9) return false;
  const before = Buffer.from(px);
  // Flood in from the edges. Background-colored pixels clear and pass the fill on. Edge pixels (part logo,
  // part background) pass it on only to pixels further from the background color, so the fill climbs the
  // anti-aliased rim of a shape but never crosses it into the same color enclosed by the logo.
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const from: number[] = [];
  for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); from.push(0, 0); }
  for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); from.push(0, 0); }
  while (stack.length) {
    const p = stack.pop()!, prev = from.pop()!;
    if (seen[p]) continue;
    const i = p * 4, d = dist(i);
    if (d >= FAR || (prev >= NEAR && d <= prev)) continue;
    seen[p] = 1;
    if (d < NEAR) px[i + 3] = 0;
    else {
      // Take the background back out of the color so no light halo shows on a dark page.
      const a = (d - NEAR) / (FAR - NEAR);
      for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(255, Math.round((px[i + c] - (1 - a) * bg[c]) / a)));
      px[i + 3] = Math.min(px[i + 3], Math.round(255 * a));
    }
    const x = p % w, y = (p - x) / w;
    if (x > 0) { stack.push(p - 1); from.push(d); }
    if (x < w - 1) { stack.push(p + 1); from.push(d); }
    if (y > 0) { stack.push(p - w); from.push(d); }
    if (y < h - 1) { stack.push(p + w); from.push(d); }
  }
  // If most of the picture went see-through, it was a picture, not a logo on a background: undo.
  let clear = 0;
  for (let p = 3; p < px.length; p += 4) if (px[p] < 128) clear++;
  if (clear > w * h * 0.75) { before.copy(px); return false; }
  return true;
}

/** Picture fingerprint: a 64-bit difference hash (9x8 grayscale, each pixel brighter than its right-hand
 *  neighbour or not), as 16 hex digits. The same photo re-saved, resized or recompressed gives the same value,
 *  so it spots one photo used on two accounts. Blank or flat images return undefined (they'd all match). */
export async function fingerprint(jpeg: Buffer): Promise<string | undefined> {
  const px = await sharp(jpeg).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let bits = 0n;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits = (bits << 1n) | (px[y * 9 + x] > px[y * 9 + x + 1] ? 1n : 0n);
  const hex = bits.toString(16).padStart(16, '0');
  const ones = hex.split('').reduce((n, h) => n + [...parseInt(h, 16).toString(2)].filter((b) => b === '1').length, 0);
  return ones < 6 || ones > 58 ? undefined : hex;
}

/** A blurred stand-in for a suggestive or nude private photo: 20 px wide and blurred before it is saved, so
 *  nothing can be made out even if someone opens the data URI on its own. About 1 KB, kept on the photo record. */
export async function blurPreview(jpeg: Uint8Array): Promise<string> {
  const data = await sharp(jpeg).resize({ width: 20, height: 26, fit: 'cover', position: 'attention' })
    .blur(2.5).modulate({ brightness: 0.9 }).jpeg({ quality: 50 }).toBuffer();
  return 'data:image/jpeg;base64,' + data.toString('base64');
}

// Keys look like "<memberId>/<photoId>", generated by the core. Anything else is refused.
const KEY_RE = /^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/;
function checkKey(key: string) {
  if (!KEY_RE.test(key)) throw new Error('Bad photo key');
}

// Rounding the expiry to the hour keeps URLs stable within an hour, so browsers and the CDN can cache them.
function expiryEpoch() {
  const now = Math.floor(Date.now() / 1000);
  return (Math.floor(now / URL_TTL_S) + 2) * URL_TTL_S;
}

export class LocalPhotoStore implements PhotoStore {
  constructor(private dir: string, private publicBase: string, private secret: string) {}
  private path(slug: string, key: string) {
    checkKey(key);
    const p = normalize(join(this.dir, slug, key + '.jpg'));
    if (!p.startsWith(normalize(this.dir))) throw new Error('Bad path');
    return p;
  }
  sign(slug: string, key: string, exp: number) {
    return createHmac('sha256', this.secret).update(`${slug}/${key}/${exp}`).digest('base64url');
  }
  async put(site: Site, key: string, data: Uint8Array) {
    const p = this.path(site.slug, key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data);
  }
  async delete(site: Site, key: string) { await rm(this.path(site.slug, key), { force: true }); }
  readUrl(site: Site, key: string) {
    const exp = expiryEpoch();
    return `${this.publicBase}/files/${site.slug}/${key}?e=${exp}&s=${this.sign(site.slug, key, exp)}`;
  }
  async blurred(site: Site, key: string) {
    try { return await blurPreview(await readFile(this.path(site.slug, key))); } catch { return null; }
  }
  // Used by the /files route.
  async read(slug: string, key: string, exp: number, sig: string): Promise<Buffer | null> {
    if (!/^[a-z0-9-]+$/.test(slug) || !KEY_RE.test(key) || !(exp > Date.now() / 1000)) return null;
    const want = Buffer.from(this.sign(slug, key, exp));
    const got = Buffer.from(sig);
    if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
    try { return await readFile(this.path(slug, key)); } catch { return null; }
  }
}

interface AzureAccount { account: string; key: string }

export class AzureBlobPhotoStore implements PhotoStore {
  private clients = new Map<string, { svc: BlobServiceClient; cred: StorageSharedKeyCredential }>();
  private ready = new Set<string>();
  // perSite: optional {"site_afterh": {"account": "...", "key": "..."}} for a storage account per site.
  constructor(private fallback: AzureAccount | null, private perSite: Record<string, AzureAccount>) {}

  private client(site: Site) {
    const acct = this.perSite[site.id] ?? this.fallback;
    if (!acct) throw new Error(`No storage account configured for ${site.id}`);
    let c = this.clients.get(acct.account);
    if (!c) {
      const cred = new StorageSharedKeyCredential(acct.account, acct.key);
      c = { svc: new BlobServiceClient(`https://${acct.account}.blob.core.windows.net`, cred), cred };
      this.clients.set(acct.account, c);
    }
    return c;
  }
  private container(site: Site) { return `photos-${site.slug}`; }

  async put(site: Site, key: string, data: Uint8Array, contentType: string) {
    checkKey(key);
    const { svc } = this.client(site);
    const cont = svc.getContainerClient(this.container(site));
    if (!this.ready.has(site.id)) {
      await cont.createIfNotExists(); // private: no public access level
      this.ready.add(site.id);
    }
    await cont.getBlockBlobClient(key + '.jpg').uploadData(data, {
      blobHTTPHeaders: { blobContentType: contentType, blobCacheControl: 'private, max-age=3600' },
    });
  }
  async delete(site: Site, key: string) {
    checkKey(key);
    const { svc } = this.client(site);
    await svc.getContainerClient(this.container(site)).getBlockBlobClient(key + '.jpg').deleteIfExists();
  }
  async blurred(site: Site, key: string) {
    checkKey(key);
    const { svc } = this.client(site);
    try {
      const buf = await svc.getContainerClient(this.container(site)).getBlockBlobClient(key + '.jpg').downloadToBuffer();
      return await blurPreview(buf);
    } catch { return null; }
  }
  readUrl(site: Site, key: string) {
    checkKey(key);
    const { svc, cred } = this.client(site);
    const blobName = key + '.jpg';
    const sas = generateBlobSASQueryParameters({
      containerName: this.container(site), blobName, permissions: BlobSASPermissions.parse('r'),
      expiresOn: new Date(expiryEpoch() * 1000), protocol: 'https' as never,
    }, cred).toString();
    // Build from the blob client: svc.url ends in "/", and a doubled slash makes Azure reject the URL.
    return `${svc.getContainerClient(this.container(site)).getBlobClient(blobName).url}?${sas}`;
  }
}

export function createPhotoStore(): PhotoStore | undefined {
  if (config.photoStore === 'azure') {
    const fallback = config.azureStorageAccount ? { account: config.azureStorageAccount, key: config.azureStorageKey } : null;
    return new AzureBlobPhotoStore(fallback, config.azureStorageJson ? JSON.parse(config.azureStorageJson) : {});
  }
  if (config.photoStore === 'local') {
    const secret = config.fileUrlSecret || config.devMasterKey;
    if (!secret) throw new Error('Set FILE_URL_SECRET for local photo storage.');
    return new LocalPhotoStore(config.photoDir, config.publicApiUrl, secret);
  }
  return undefined; // 'inline': prototype data URIs, never in production
}
