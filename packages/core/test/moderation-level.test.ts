import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createMemoryPlatform, DEMO_OWNER_EMAIL, moderationLevel, moderationType, type ModerationItem } from '../src/index';

const item = (kind: ModerationItem['kind'], reasons: string[], extra: Partial<ModerationItem> = {}) =>
  ({ kind, reasons, summary: '', memberId: 'm1', ...extra }) as ModerationItem;

test('every kind of moderation item gets a risk level', () => {
  assert.equal(moderationLevel(item('risk', [], { confidence: 'high' })), 'high');
  assert.equal(moderationLevel(item('risk', [])), 'low');
  assert.equal(moderationLevel(item('message', ['asking for money'])), 'high');
  assert.equal(moderationLevel(item('message', ['same message sent to 6 people'])), 'high');
  assert.equal(moderationLevel(item('message', ['Sender is waiting for an account review (possible gawker or fetish account)'])), 'medium');
  assert.equal(moderationLevel(item('profile', ['gift cards', 'contact info in profile'])), 'high');
  assert.equal(moderationLevel(item('profile', ['contact info in profile'])), 'medium');
  assert.equal(moderationLevel(item('photo', ['new upload', 'phone number in photo'])), 'high');
  assert.equal(moderationLevel(item('photo', ['new upload', 'sexual wording in photo (DTF)'])), 'medium');
  assert.equal(moderationLevel(item('photo', ['new upload'])), 'low');
  assert.equal(moderationLevel(item('report', ['reported by Ann', '1 report total'])), 'medium');
  assert.equal(moderationLevel(item('report', ['reported by Ann', '3 reports total'])), 'high');
  assert.equal(moderationLevel(item('member', ['Says average height, but is very short'], { summary: 'Says average height, but is very short' })), 'medium');
  assert.equal(moderationLevel(item('member', ['May be a couple looking for a "third"'])), 'high');
  assert.equal(moderationLevel(item('member', ['The ID check says this member is under 18'])), 'high');
  assert.equal(moderationLevel(item('email', ['lost access to old email'], { memberId: '' })), 'low');
  assert.equal(moderationLevel(item('takedown', ['public form', 'looks like spam'])), 'low');
  assert.equal(moderationLevel(item('takedown', ['public form'])), 'high');
});

test('the admin queue shows a level on every item, counts them, and filters by level', async () => {
  const mp = await createMemoryPlatform();
  const repo = mp.sites.get('site_afterh')!;
  const at = new Date().toISOString();
  const save = (id: string, kind: ModerationItem['kind'], reasons: string[], extra: Partial<ModerationItem> = {}) =>
    repo.saveModeration({ id, kind, refId: id, memberId: '', summary: 'x', reasons, status: 'pending', createdAt: at, ...extra });
  const before = await (async () => {
    const admin = createLocalAdminApi(mp.platform);
    const st = await admin.start(DEMO_OWNER_EMAIL);
    admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
    return { admin, levels: await admin.moderationLevels('site_afterh') };
  })();
  const { admin } = before;
  await save('mod_t1', 'takedown', ['public form']);
  await save('mod_t2', 'takedown', ['public form', 'looks like spam']);
  await save('mod_r1', 'risk', ['country mismatch'], { confidence: 'medium' });
  const levels = await admin.moderationLevels('site_afterh');
  assert.equal(levels.high - before.levels.high, 1);
  assert.equal(levels.medium - before.levels.medium, 1);
  assert.equal(levels.low - before.levels.low, 1);
  const all = await admin.moderation('site_afterh', 'pending');
  assert.ok(all.every((i) => ['high', 'medium', 'low'].includes(i.level)), 'every item has a level');
  const high = await admin.moderation('site_afterh', 'pending', { level: 'high' });
  assert.ok(high.some((i) => i.id === 'mod_t1') && !high.some((i) => i.id === 'mod_t2' || i.id === 'mod_r1'));
  assert.ok(high.every((i) => i.level === 'high'));
  const medium = await admin.moderation('site_afterh', 'pending', { level: 'medium' });
  assert.ok(medium.some((i) => i.id === 'mod_r1'));
  await assert.rejects(admin.moderation('site_afterh', 'pending', { level: 'urgent' }));
});

test('items sort into Photos / Profiles / Messages / Other, counted per risk level and filtered with the level', async () => {
  assert.equal(moderationType('photo'), 'photos');
  assert.equal(moderationType('profile'), 'profiles');
  assert.equal(moderationType('member'), 'profiles');
  assert.equal(moderationType('message'), 'messages');
  for (const k of ['risk', 'report', 'email', 'takedown'] as const) assert.equal(moderationType(k), 'other');
  const mp = await createMemoryPlatform();
  const repo = mp.sites.get('site_afterh')!;
  const at = new Date().toISOString();
  const save = (id: string, kind: ModerationItem['kind'], reasons: string[], extra: Partial<ModerationItem> = {}) =>
    repo.saveModeration({ id, kind, refId: id, memberId: '', summary: 'x', reasons, status: 'pending', createdAt: at, ...extra });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const before = await admin.moderationCounts('site_afterh');
  // A photo item needs its photo to still exist, or the queue closes it as deleted.
  const [ph1, ph2] = (repo as any).d.photos as { id: string }[];
  await save('mod_p1', 'photo', ['new upload', 'phone number in photo'], { refId: ph1.id });
  await save('mod_p2', 'photo', ['new upload'], { refId: ph2.id });
  await save('mod_m1', 'message', ['asking for money']);
  await save('mod_t1', 'takedown', ['public form']);
  const c = await admin.moderationCounts('site_afterh');
  assert.equal(c.all.photos - before.all.photos, 2);
  assert.equal(c.high.photos - before.high.photos, 1);
  assert.equal(c.low.photos - before.low.photos, 1);
  assert.equal(c.high.messages - before.high.messages, 1);
  assert.equal(c.high.other - before.high.other, 1);
  const highPhotos = await admin.moderation('site_afterh', 'pending', { level: 'high', type: 'photos' });
  assert.ok(highPhotos.some((i) => i.id === 'mod_p1'));
  assert.ok(highPhotos.every((i) => i.kind === 'photo' && i.level === 'high'));
  const other = await admin.moderation('site_afterh', 'pending', { type: 'other' });
  assert.ok(other.some((i) => i.id === 'mod_t1') && other.every((i) => moderationType(i.kind) === 'other'));
  await assert.rejects(admin.moderation('site_afterh', 'pending', { type: 'videos' }));
});
