// Suspending a member closes their waiting queue items (Dec 2026). Jeff suspended VineAngel69 from the
// profile on DateALittle, but her photos still sat in the queue and counted toward "Moderation · 133".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, type PhotoChecker, type PhotoStore } from '../src/index';

async function setup() {
  const photos: PhotoStore = { async put() {}, async delete() {}, readUrl: (_s, key) => 'https://photos.test/' + key };
  // flagged, so every upload waits for a person
  const photoChecker: PhotoChecker = { async check() { return { rating: 'safe', contactKinds: ['url'] }; } };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const s = await mp.platform.resolveSite('datealittle');
  const repo = mp.sites.get(s.id)!;
  const api = createLocalMemberApi(mp.platform, 'datealittle', 'web');
  const v = await api.startVerification('email', 'suspend-queue@example.com');
  const { token } = await api.verify(v.challengeId, v.devCode!);
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const ctx = () => mp.platform.memberCtx(s, token, 'web');
  const me = await ctx();
  const add = async () => {
    const r = await mp.platform.addPhoto(await ctx(), { kind: 'public', file: { data: new Uint8Array([1]), contentType: 'image/jpeg' } });
    return r.photos[r.photos.length - 1];
  };
  return { mp, site: s, repo, admin, memberId: me.me.id, add };
}

const waitingFor = async (t: Awaited<ReturnType<typeof setup>>) => (await t.admin.moderation(t.site.id, 'pending')).filter((i) => i.memberId === t.memberId);

test('suspending a member closes their waiting photos and lowers the count', async () => {
  const t = await setup();
  await t.add(); await t.add();
  assert.equal((await waitingFor(t)).filter((i) => i.kind === 'photo').length, 2);
  const before = (await t.admin.stats(t.site.id)).openModeration;
  await t.admin.setMemberStatus(t.site.id, t.memberId, 'suspended', { reason: 'scam' });
  assert.equal((await waitingFor(t)).length, 0, 'nothing of theirs is waiting');
  assert.equal((await t.admin.stats(t.site.id)).openModeration, before - 2);
  const closed = (await t.admin.moderation(t.site.id, 'all')).filter((i) => i.memberId === t.memberId && i.kind === 'photo');
  assert.ok(closed.every((i) => i.status === 'rejected' && i.decidedBy === 'automatic: the member is suspended'));
});

test('members suspended earlier (any other way) have their items cleaned up when the queue loads', async () => {
  const t = await setup();
  const p = await t.add();
  const m = (await t.repo.getMember(t.memberId))!;
  await t.repo.saveMember({ ...m, status: 'suspended' }); // e.g. the country rule, before this fix
  assert.ok((await t.repo.listModeration('pending', { kind: 'photo' })).some((i) => i.refId === p.id));
  assert.equal((await waitingFor(t)).length, 0);
  assert.ok(!(await t.repo.listModeration('pending', { kind: 'photo' })).some((i) => i.refId === p.id), 'closed for good');
});

test('reinstating puts their photos back in the queue', async () => {
  const t = await setup();
  const p = await t.add();
  await t.admin.setMemberStatus(t.site.id, t.memberId, 'suspended', { reason: 'other' });
  assert.equal((await waitingFor(t)).length, 0);
  await t.admin.setMemberStatus(t.site.id, t.memberId, 'active');
  assert.ok((await waitingFor(t)).some((i) => i.refId === p.id), 'waiting again');
});
