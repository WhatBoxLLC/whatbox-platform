// Site logo, app icon and browser-tab icon: uploaded in Owner Admin, served to the public site and emails.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brandFile, brandUrl, createLocalAdminApi, createMemoryPlatform, DEMO_OWNER_EMAIL, iconSource, renderCampaign, type PhotoStore } from '../src/index';

const SITE = 'site_afterh';
const png = (w: number, h: number) => ({ data: new Uint8Array([137, 80, 78, 71, 1]), contentType: 'image/png', width: w, height: h });

async function setup() {
  const stored = new Map<string, Uint8Array>();
  const photos: PhotoStore = { async put(_s, key, data) { stored.set(key, data); }, async delete(_s, key) { stored.delete(key); }, readUrl: (_s, key) => 'https://photos.test/' + key };
  const mp = await createMemoryPlatform({ photos });
  const api = createLocalAdminApi(mp.platform);
  const st = await api.start(DEMO_OWNER_EMAIL);
  const token = (await api.verify(st.challengeId, st.devCode!)).token;
  api.setToken(token);
  const owner = await mp.platform.adminFromToken(token);
  return { p: mp.platform, api, stored, owner };
}

test('brand: upload, replace and remove; the public site gets a version, never storage keys', async () => {
  const { p, api, stored, owner } = await setup();
  let site = await p.resolveSite('afterh');
  assert.deepEqual(p.publicSite(site).brand, { v: 0, icon: false, iconBackground: '#FFFFFF' });

  site = await p.adminSetBrand(owner, SITE, 'logo', png(732, 417));
  const first = site.theme.brand!.logoKey!;
  assert.match(first, /^brand\/logo-[0-9a-f]+$/);
  assert.ok(stored.has(first));
  const pub = p.publicSite(site);
  assert.equal(pub.brand.v, 1);
  assert.equal(pub.brand.logo?.aspect, 1.755);
  assert.equal(pub.brand.icon, false, 'a wide wordmark is not used as an icon');
  assert.equal((pub.theme as any).brand, undefined, 'storage keys stay private');
  assert.equal(p.brandSource(site, 'logo'), 'https://photos.test/' + first);

  // Replacing deletes the old file.
  site = await p.adminSetBrand(owner, SITE, 'logo', png(700, 400));
  assert.ok(!stored.has(first));
  assert.equal(site.theme.brand!.v, 2);

  // Icons must be square-ish: a whole wordmark is refused with a plain reason.
  await assert.rejects(p.adminSetBrand(owner, SITE, 'icon', png(732, 417)), /symbol part of the logo/);
  site = await p.adminSetBrand(owner, SITE, 'icon', png(480, 480));
  assert.equal(p.publicSite(site).brand.icon, true);
  assert.equal(iconSource(site.theme.brand, 'tab'), 'icon');
  site = await p.adminSetBrand(owner, SITE, 'favicon', png(438, 438));
  assert.equal(iconSource(site.theme.brand, 'tab'), 'favicon');
  assert.equal(iconSource(site.theme.brand, 'store'), 'icon');

  // Background color through the normal settings save; other brand fields can't be set that way.
  site = await api.updateSite(SITE, { theme: { brand: { iconBackground: '#333C44' } } });
  assert.equal(site.theme.brand!.iconBackground, '#333C44');
  assert.ok(site.theme.brand!.iconKey, 'keeps the uploads');
  await assert.rejects(api.updateSite(SITE, { theme: { brand: { iconBackground: 'slate' } } }), /hex color/);
  site = await api.updateSite(SITE, { theme: { brand: { logoKey: 'x/y' } as any } });
  assert.notEqual(site.theme.brand!.logoKey, 'x/y');

  // Remove.
  const iconKey = site.theme.brand!.iconKey!;
  site = await p.adminSetBrand(owner, SITE, 'icon', null);
  assert.equal(site.theme.brand!.iconKey, undefined);
  assert.ok(!stored.has(iconKey));
  assert.equal(iconSource(site.theme.brand, 'store'), 'favicon', 'falls back to the tab icon');
});

test('brand: emails show the logo from the public site, with the name as alt text', async () => {
  const { p, owner } = await setup();
  let site = await p.resolveSite('afterh');
  const copy = { subject: 'Hi', preheader: 'p', heading: 'Hello', body: 'Body', buttonLabel: 'Go' };
  const opts = { name: 'Sam', signInUrl: 'https://app.afterh.com', unsubscribeUrl: 'https://x.test/u' };
  assert.ok(!renderCampaign(site, copy, opts).html.includes('<img'));
  site = await p.adminSetBrand(owner, SITE, 'logo', png(732, 417));
  const html = renderCampaign(site, copy, opts).html;
  assert.ok(html.includes(`src="https://afterh.com/brand/logo.png?v=${site.theme.brand!.v}"`), html);
  assert.ok(html.includes('alt="AfterH"'));
  assert.equal(brandUrl(site, 'icon-32.png'), `https://afterh.com/brand/icon-32.png?v=${site.theme.brand!.v}`);
});

test('brand: only known file names are served', () => {
  assert.deepEqual(brandFile('apple-touch-icon.png'), { file: 'apple-touch-icon.png', kind: 'icon', size: 180, use: 'apple' });
  assert.equal(brandFile('../secret.png'), null);
  assert.equal(brandFile('logo.png')?.kind, 'logo');
});
