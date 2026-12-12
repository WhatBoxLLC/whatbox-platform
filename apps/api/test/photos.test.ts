// Signed photo URLs must be well-formed, or browsers show an empty box instead of the photo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedSites } from '@whatbox/core';
import { AzureBlobPhotoStore } from '../src/photos';

test('Azure photo URLs have a single slash before the container', () => {
  const store = new AzureBlobPhotoStore({ account: 'acct', key: Buffer.from('k').toString('base64') }, {});
  const url = new URL(store.readUrl(seedSites(new Date())[0], 'm_1/ph_2'));
  assert.equal(url.host, 'acct.blob.core.windows.net');
  assert.equal(url.pathname, '/photos-afterh/m_1/ph_2.jpg');
  assert.equal(url.searchParams.get('sp'), 'r');
});

test('picture fingerprint: matches the same photo re-saved and resized, not a different one, and skips flat images', async () => {
    const { fingerprint } = await import('../src/photos');
    const sharp = (await import('sharp')).default;
    // a left-to-right gradient with a bright block: enough structure for a real hash
    const w = 320, h = 240, px = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = (x * 255 / w + (x > 100 && x < 180 && y > 60 && y < 140 ? 120 : 0) + y * 0.3) % 256;
      px.set([v, v / 2, 255 - v], (y * w + x) * 3);
    }
    const img = sharp(px, { raw: { width: w, height: h, channels: 3 } });
    const a = await fingerprint(await img.clone().jpeg({ quality: 90 }).toBuffer());
    const b = await fingerprint(await img.clone().resize(160).jpeg({ quality: 60 }).toBuffer());
    const c = await fingerprint(await img.clone().flop().jpeg().toBuffer());
    assert.match(a!, /^[0-9a-f]{16}$/);
    const { sameFingerprint } = await import('@whatbox/core');
    assert.ok(sameFingerprint(a, b), `${a} vs ${b}`);
    assert.ok(!sameFingerprint(a, c), 'a mirrored photo is a different picture');
    assert.equal(await fingerprint(await sharp({ create: { width: 50, height: 50, channels: 3, background: '#888' } }).jpeg().toBuffer()), undefined);
});

test('group logo: a plain background becomes transparent, the same color inside the logo stays, and busy edges are left alone', async () => {
  const { makeLogo } = await import('../src/photos');
  const sharp = (await import('sharp')).default;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700"><rect width="900" height="700" fill="#fdfdfb"/>
    <circle cx="450" cy="350" r="250" fill="#2D5E8C"/><circle cx="450" cy="350" r="110" fill="#fdfdfb"/></svg>`;
  const jpg = await sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
  const r = await makeLogo(jpg, true);
  assert.equal(r.contentType, 'image/png');
  assert.ok(r.cleaned);
  const { data, info } = await sharp(r.data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.ok(info.width <= 600 && info.height <= 600);
  assert.equal(r.width, info.width);
  assert.ok(Math.abs(info.width - info.height) <= 2, 'trimmed to the circle');
  const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
  assert.equal(alpha(0, 0), 0, 'corner cleared');
  assert.equal(alpha(Math.round(info.width / 2), Math.round(info.height / 2)), 255, 'enclosed white kept');
  const plain = await makeLogo(jpg, false);
  assert.equal(plain.cleaned, false);
  assert.equal(plain.contentType, 'image/jpeg', 'nothing see-through: a JPEG');
  const wide = await makeLogo(await sharp({ create: { width: 2400, height: 800, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).jpeg().toBuffer(), true);
  assert.equal(wide.width, 1200);
  assert.equal(wide.height, 400);
  // A photo with a flat sky along its top edge, fading down to buildings, is not a logo on a background.
  const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a3a"/><stop offset="1" stop-color="#36507e"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/>${Array.from({ length: 25 }, (_, i) => `<rect x="${i * 60}" y="${250 + ((i * 37) % 200)}" width="50" height="500" fill="#1d2b44"/>`).join('')}</svg>`;
  assert.equal((await makeLogo(await sharp(Buffer.from(sky)).jpeg().toBuffer(), true)).cleaned, false);
  const noisy = await sharp({ create: { width: 300, height: 300, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).jpeg().toBuffer();
  assert.equal((await makeLogo(noisy, true)).cleaned, false);
  await assert.rejects(makeLogo(Buffer.from('nope'), true), /not an image/);
});
