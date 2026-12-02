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
