// Group logos: the organizer (and site admins) add one; WhatBox AI must find it safe because it shows publicly.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL, type PhotoCheck, type PhotoChecker, type PhotoStore } from '../src/index';

const SITE = 'site_afterh';
const PNG = { data: new Uint8Array([137, 80, 78, 71, 1, 2, 3]), contentType: 'image/png' };

async function setup() {
  const stored = new Map<string, Uint8Array>();
  const photos: PhotoStore = { async put(_s, key, data) { stored.set(key, data); }, async delete(_s, key) { stored.delete(key); }, readUrl: (_s, key) => 'https://photos.test/' + key };
  let check: PhotoCheck | Error = { rating: 'safe', contactKinds: [] };
  let asked: unknown;
  const photoChecker: PhotoChecker = { async check(_s, _d, only) { asked = only; if (check instanceof Error) throw check; return check; } };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  const adminToken = (await admin.verify(st.challengeId, st.devCode!)).token;
  admin.setToken(adminToken);
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: false, paidShareContact: true } } });
  const site = await admin.site(SITE);
  const member = async (email: string, name: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    const v = await api.verify(s.challengeId, s.devCode!);
    api.setToken(v.token);
    if (v.isNew) await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: name, birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id, ctx: () => mp.platform.memberCtx(site, v.token, 'web') };
  };
  const rows = await admin.saveGroup(SITE, { name: 'Logo Friends', city: 'Dallas', region: 'TX', country: 'US', summary: 'Social group' });
  const g = rows.find((x) => x.name === 'Logo Friends')!;
  return { mp, admin, adminToken, member, g, stored, site, setCheck: (c: PhotoCheck | Error) => { check = c; }, asked: () => asked };
}

test('group logo: organizer only, checked by WhatBox AI, shown on cards, the page and the public page', async () => {
  const t = await setup();
  const org = await t.member(DEMO_MEMBER_EMAIL, 'Org');
  const mod = await t.member('mod.logo@example.com', 'Mod');
  await t.admin.setGroupRole(SITE, t.g.id, org.id, 'owner');
  await t.admin.setGroupRole(SITE, t.g.id, mod.id, 'moderator');

  await assert.rejects(t.mp.platform.setGroupLogo(await mod.ctx(), t.g.id, PNG), /Only the organizer/);

  t.setCheck({ rating: 'suggestive', contactKinds: [] });
  await assert.rejects(t.mp.platform.setGroupLogo(await org.ctx(), t.g.id, PNG), /too adult/);
  t.setCheck({ rating: 'safe', contactKinds: ['phone'] });
  await assert.rejects(t.mp.platform.setGroupLogo(await org.ctx(), t.g.id, PNG), /contact details/);
  t.setCheck(new Error('down'));
  await assert.rejects(t.mp.platform.setGroupLogo(await org.ctx(), t.g.id, PNG), /Try again/);
  assert.equal(t.stored.size, 0, 'a refused logo is never stored');

  // A web address on the logo is fine: the page links the group's own site anyway.
  t.setCheck({ rating: 'safe', contactKinds: ['url'] });
  const v = await t.mp.platform.setGroupLogo(await org.ctx(), t.g.id, PNG);
  assert.deepEqual(t.asked(), ['adult', 'contact']);
  assert.match(v.logoUrl!, /^https:\/\/photos\.test\/groups\//);
  const first = [...t.stored.keys()][0];
  assert.equal((await mod.api.groups()).find((x) => x.id === t.g.id)!.logoUrl, v.logoUrl);
  const pub = (await t.mp.platform.publicGroups(t.site)).find((x) => x.slug === t.g.slug)!;
  assert.equal(pub.logoUrl, v.logoUrl);

  // Replacing removes the old file; saving the group in the admin keeps the logo.
  await t.mp.platform.setGroupLogo(await org.ctx(), t.g.id, PNG);
  assert.equal(t.stored.size, 1);
  assert.ok(!t.stored.has(first));
  const rows = await t.admin.saveGroup(SITE, { ...t.g, summary: 'New words' });
  assert.ok(rows.find((x) => x.id === t.g.id)!.logoUrl);

  // Removing.
  const gone = await t.mp.platform.setGroupLogo(await org.ctx(), t.g.id, null);
  assert.equal(gone.logoUrl, undefined);
  assert.equal(t.stored.size, 0);
});

test('group logo: site admins can set and remove it, and are trusted when WhatBox AI is down', async () => {
  const t = await setup();
  const admin = await t.mp.platform.adminFromToken(t.adminToken);
  t.setCheck(new Error('down'));
  let rows = await t.mp.platform.adminSetGroupLogo(admin, SITE, t.g.id, PNG);
  assert.ok(rows.find((x) => x.id === t.g.id)!.logoUrl);
  t.setCheck({ rating: 'explicit', contactKinds: [] });
  await assert.rejects(t.mp.platform.adminSetGroupLogo(admin, SITE, t.g.id, PNG), /too adult/);
  rows = await t.admin.setGroupLogo(SITE, t.g.id, null, true);
  assert.equal(rows.find((x) => x.id === t.g.id)!.logoUrl, undefined);
  assert.equal(t.stored.size, 0);
});
