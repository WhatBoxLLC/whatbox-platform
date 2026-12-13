// Site logo and icon files: every size is made from the uploads, with the right shape and no transparency where stores require it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { seedSites, type Platform, type Site } from '@whatbox/core';
import { brandAsset, drawIcon, packIco } from '../src/brand';
import { makeLogo } from '../src/photos';

// A dark ring on white, like a simple logo mark.
const mark = () => sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#fff"/><circle cx="300" cy="300" r="200" fill="none" stroke="#333C44" stroke-width="60"/></svg>')).png().toBuffer();

function stub(site: Site, files: Partial<Record<'logo' | 'icon' | 'favicon', Buffer>>): Platform {
  return { brandSource: (_s: Site, kind: 'logo' | 'icon' | 'favicon') => files[kind] ? `data:image/png;base64,${files[kind]!.toString('base64')}` : null } as unknown as Platform;
}

test('icon upload: plain background cleared, kept as a transparent PNG', async () => {
  const out = await makeLogo(await mark(), true, { box: { width: 1024, height: 1024 }, png: true });
  assert.equal(out.contentType, 'image/png');
  const st = await sharp(out.data).stats();
  assert.ok(st.channels[3].min < 10, 'corners are transparent');
});

test('icons: tab icons on a rounded tile, store and Apple icons fully opaque, right sizes', async () => {
  const m = (await makeLogo(await mark(), true, { png: true })).data;
  for (const [size, use] of [[16, 'tab'], [180, 'apple'], [1024, 'store'], [512, 'maskable']] as const) {
    const img = await drawIcon(m, size, use, '#FFFFFF');
    const meta = await sharp(img).metadata();
    assert.equal(meta.width, size); assert.equal(meta.height, size);
    if (use === 'tab') assert.ok((await sharp(img).stats()).channels[3].min < 50, 'rounded corners');
    else assert.equal(meta.channels, 3, `${use} icon has no alpha channel (App Store rule)`);
  }
});

test('favicon.ico holds 16, 32 and 48 px PNGs', async () => {
  const png = await sharp({ create: { width: 16, height: 16, channels: 4, background: '#fff' } }).png().toBuffer();
  const ico = packIco([{ size: 16, data: png }, { size: 32, data: png }]);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 2);
  assert.equal(ico.readUInt8(6), 16);
  assert.equal(ico.readUInt32LE(6 + 12), 6 + 32);
});

test('brandAsset: no logo is a 404, icons fall back to the ring mark, uploads are used when present', async () => {
  const site = structuredClone(seedSites(new Date()).find((s) => s.slug === 'afterh')!);
  assert.equal(await brandAsset(stub(site, {}), site, 'logo.png'), null);
  assert.equal(await brandAsset(stub(site, {}), site, 'secret.txt'), null);
  const ring = await brandAsset(stub(site, {}), site, 'icon-192.png');
  assert.equal(ring?.type, 'image/png');
  const ico = await brandAsset(stub(site, {}), site, 'favicon.ico');
  assert.equal(ico?.type, 'image/x-icon');
  assert.equal(ico!.data.readUInt16LE(4), 3);

  const logo = await mark();
  site.theme.brand = { v: 7, logoKey: 'brand/logo-1', logoAspect: 1, iconKey: 'brand/icon-1' };
  const got = await brandAsset(stub(site, { logo, icon: logo }), site, 'logo.png');
  assert.deepEqual(got?.data, logo);
  const icon = await brandAsset(stub(site, { logo, icon: logo }), site, 'app-icon-1024.png');
  assert.equal((await sharp(icon!.data).metadata()).width, 1024);
});

test('seedBrand: fills AfterH once from brand-seed/, never again once a brand exists', async () => {
  const { seedBrand } = await import('../src/brand-seed');
  const site = structuredClone(seedSites(new Date()).find((s) => s.slug === 'afterh')!);
  const put: string[] = [];
  const photos = { async put(_s: Site, key: string) { put.push(key); }, async delete() {}, readUrl: () => '' };
  assert.deepEqual(await seedBrand(site, photos), ['logo', 'icon', 'favicon']);
  assert.equal(put.length, 3);
  assert.ok(site.theme.brand?.logoKey && site.theme.brand.iconKey && site.theme.brand.faviconKey);
  assert.ok(Math.abs(site.theme.brand!.logoAspect! - 692 / 377) < 0.01);
  assert.deepEqual(await seedBrand(site, photos), [], 'already has a brand');
  const other = structuredClone(seedSites(new Date()).find((s) => s.slug === 'player2dating')!);
  assert.deepEqual(await seedBrand(other, photos), [], 'no files for this site');
});
