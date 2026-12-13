// Photo items in the moderation queue always carry the photo, or are closed when the photo is gone (Dec 2026).
// Jeff saw "Photo from Shaun" waiting on DateALittle with no picture: the member had deleted the photo,
// so the item had nothing to show and nothing left to approve.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, type PhotoChecker, type PhotoStore } from '../src/index';

async function setup() {
  const photos: PhotoStore = { async put() {}, async delete() {}, readUrl: (_s, key) => 'https://photos.test/' + key };
  // flagged "web address in photo", so every upload waits for a person
  const photoChecker: PhotoChecker = { async check() { return { rating: 'safe', contactKinds: ['url'] }; } };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const s = await mp.platform.resolveSite('datealittle');
  const repo = mp.sites.get(s.id)!;
  const api = createLocalMemberApi(mp.platform, 'datealittle', 'web');
  const v = await api.startVerification('email', 'photo-gone@example.com');
  const { token } = await api.verify(v.challengeId, v.devCode!);
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const ctx = () => mp.platform.memberCtx(s, token, 'web');
  const add = async () => {
    const me = await mp.platform.addPhoto(await ctx(), { kind: 'public', file: { data: new Uint8Array([1]), contentType: 'image/jpeg' } });
    return me.photos[me.photos.length - 1];
  };
  return { mp, site: s, repo, admin, ctx, add };
}

test('a waiting photo item shows the photo, even though the photo is hidden from members', async () => {
  const t = await setup();
  const p = await t.add();
  assert.equal(p.status, 'pending');
  const item = (await t.admin.moderation(t.site.id, 'pending')).find((i) => i.refId === p.id)!;
  assert.ok(item.photo?.url?.startsWith('https://photos.test/'), 'the admin gets a readable photo address');
  assert.ok(!item.photoGone);
});

test('deleting a waiting photo closes its queue item', async () => {
  const t = await setup();
  const p = await t.add();
  await t.mp.platform.deletePhoto(await t.ctx(), p.id);
  const waiting = await t.admin.moderation(t.site.id, 'pending');
  assert.ok(!waiting.some((i) => i.refId === p.id), 'no longer waiting');
  const all = (await t.admin.moderation(t.site.id, 'all')).find((i) => i.refId === p.id)!;
  assert.equal(all.status, 'rejected');
  assert.equal(all.photoGone, true);
});

test('items left waiting for photos deleted earlier are closed the next time the queue loads', async () => {
  const t = await setup();
  const p = await t.add();
  await t.repo.deletePhoto(p.id); // as before this fix: photo gone, item still waiting
  assert.ok((await t.repo.listModeration('pending', { kind: 'photo' })).some((i) => i.refId === p.id));
  const waiting = await t.admin.moderation(t.site.id, 'pending');
  assert.ok(!waiting.some((i) => i.refId === p.id), 'not shown as waiting');
  assert.ok(!(await t.repo.listModeration('pending', { kind: 'photo' })).some((i) => i.refId === p.id), 'and closed for good');
});
