// Watch list (Dec 2026). Jeff: a DateALittle profile used photos of a reality-TV star with dwarfism. Nothing
// provable, but his gut said fake. A watch marker lets an admin flag it without suspending: admins see it in
// Members, the profile and Moderation; the member sees nothing and nothing is limited.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, type PhotoChecker, type PhotoStore } from '../src/index';

async function setup() {
  const photos: PhotoStore = { async put() {}, async delete() {}, readUrl: (_s, key) => 'https://photos.test/' + key };
  const photoChecker: PhotoChecker = { async check() { return { rating: 'safe', contactKinds: ['url'] }; } }; // every upload waits
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const s = await mp.platform.resolveSite('datealittle');
  const api = createLocalMemberApi(mp.platform, 'datealittle', 'web');
  const v = await api.startVerification('email', 'watch-me@example.com');
  const { token } = await api.verify(v.challengeId, v.devCode!);
  api.setToken(token);
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const me = await api.me();
  const addPhoto = async () => mp.platform.addPhoto(await mp.platform.memberCtx(s, token, 'web'), { kind: 'public', file: { data: new Uint8Array([1]), contentType: 'image/jpeg' } });
  return { mp, site: s, api, admin, memberId: me.member.id, addPhoto };
}

test('watching a member: shown to admins on the profile, in Members and in Moderation', async () => {
  const t = await setup();
  await t.admin.setMemberWatch(t.site.id, t.memberId, { reason: 'famous', note: '  Photos are of a reality-TV star  ' });
  const prof = await t.admin.memberProfile(t.site.id, t.memberId);
  assert.equal(prof.watch?.reason, 'famous');
  assert.equal(prof.watch?.note, 'Photos are of a reality-TV star');
  assert.equal(prof.status, 'active', 'not suspended');

  const all = await t.admin.members(t.site.id, {});
  assert.equal(all.watched, 1);
  assert.ok(all.rows.find((r) => r.id === t.memberId)?.watch);
  const watched = await t.admin.members(t.site.id, { status: 'watched' });
  assert.deepEqual(watched.rows.map((r) => r.id), [t.memberId]);

});

test('the member never sees the watch marker', async () => {
  const t = await setup();
  await t.admin.setMemberWatch(t.site.id, t.memberId, { reason: 'fake' });
  const me = await t.api.me();
  assert.equal((me.member as Record<string, unknown>).watch, undefined);
});

test('queue items of a watched member carry the marker; stop watching clears everything', async () => {
  const t = await setup();
  await t.addPhoto();
  await t.admin.setMemberWatch(t.site.id, t.memberId, { reason: 'photos', note: 'stock photos' });
  const items = (await t.admin.moderation(t.site.id, 'pending')).filter((i) => i.memberId === t.memberId);
  assert.ok(items.length > 0);
  for (const i of items) assert.equal(i.watch?.reason, 'photos');

  // changing the note keeps it watched
  await t.admin.setMemberWatch(t.site.id, t.memberId, { reason: 'scam', note: 'asked for gift cards' });
  assert.equal((await t.admin.memberProfile(t.site.id, t.memberId)).watch?.note, 'asked for gift cards');

  await t.admin.setMemberWatch(t.site.id, t.memberId, null);
  assert.equal((await t.admin.memberProfile(t.site.id, t.memberId)).watch, undefined);
  assert.equal((await t.admin.members(t.site.id, { status: 'watched' })).rows.length, 0);
  const audit = (await t.admin.audit(t.site.id)).map((a: { action: string }) => a.action);
  assert.ok(audit.includes('member.watch') && audit.includes('member.watch_update') && audit.includes('member.unwatch'));
});

test('a reason is required, and owners of other sites cannot watch members here', async () => {
  const t = await setup();
  await assert.rejects(t.admin.setMemberWatch(t.site.id, t.memberId, { reason: 'nope' as any }), (e: ApiError) => e.code === 'bad_reason');
  const pat = await t.admin.saveOwner({ email: 'pat@example.com', name: 'Pat', siteIds: [] });
  const other = createLocalAdminApi(t.mp.platform);
  const st = await other.start(pat.email);
  other.setToken((await other.verify(st.challengeId, st.devCode!)).token);
  await assert.rejects(other.setMemberWatch(t.site.id, t.memberId, { reason: 'fake' }), (e: ApiError) => e.status === 403);
});
