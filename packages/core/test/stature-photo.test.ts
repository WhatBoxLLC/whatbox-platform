import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, moderationLevel, photoStatureFlag,
  type Photo, type PhotoCheck, type PhotoChecker, type PhotoCheckKind, type PhotoStore, type Site, type StatureLook,
} from '../src/index';

const dal = { settings: { niche: { kind: 'dwarfism', field: 'stature', outside: ['Average height'] } } } as unknown as Site;
const afterh = { settings: {} } as unknown as Site;
const photo = (aiStature?: StatureLook, kind: Photo['kind'] = 'public', status: Photo['status'] = 'approved') =>
  ({ id: Math.random().toString(36), memberId: 'm1', kind, rating: 'safe', status, sort: 0, createdAt: '', ...(aiStature ? { aiStature } : {}) }) as Photo;
const avg = (view: StatureLook['view'] = 'full'): StatureLook => ({ view, score: 0.05, cues: ['long legs for torso'] });
const lp: StatureLook = { view: 'full', score: 0.9, cues: ['short arms'] };
const unsure: StatureLook = { view: 'face', score: 0.5, cues: [] };

test('stature flag: average-height bodies and no little-person photo', () => {
  const lpClaim = { fields: { stature: 'Little person', height: 175 } };
  const f = photoStatureFlag(dal, lpClaim, [photo(avg()), photo(unsure, 'main')]);
  assert.equal(f?.code, 'photo_stature');
  assert.equal(f?.reason, "Says little person, but photos don't show dwarfism or short stature");
  assert.match(f!.signals[0], /^Stature: Little person; height: 5′ 9″ \(175 cm\)$/);
  assert.equal(photoStatureFlag(dal, { fields: { stature: 'Average height' } }, [photo(avg('upper'))])?.reason, "Photos don't show dwarfism or short stature");
  assert.equal(photoStatureFlag(dal, lpClaim, [photo(avg()), photo(lp)]), null, 'one photo that shows it is enough');
  assert.equal(photoStatureFlag(dal, lpClaim, [photo(unsure), photo({ view: 'group', score: 0.1, cues: [] })]), null, "face-only and group photos can't tell");
  assert.equal(photoStatureFlag(dal, lpClaim, [photo({ view: 'full', score: 0.45, cues: [] })]), null, 'unsure scores are left alone');
  assert.equal(photoStatureFlag(dal, lpClaim, [photo(avg(), 'private')]), null, 'private photos never count');
  assert.equal(photoStatureFlag(dal, lpClaim, [photo(avg(), 'public', 'rejected')]), null, 'rejected photos never count');
  assert.equal(photoStatureFlag(dal, lpClaim, [photo()]), null, 'not looked at yet');
  assert.equal(photoStatureFlag(afterh, lpClaim, [photo(avg())]), null, 'only sites for little people');
  // a named dwarfism type counts as saying little person
  assert.match(photoStatureFlag(dal, { fields: { dwarfism_type: 'Achondroplasia' } }, [photo(avg())])!.reason, /^Says little person/);
});

test('stature flag risk: medium when they say little person, low otherwise', () => {
  const item = (summary: string) => ({ kind: 'member' as const, reasons: [summary], summary, memberId: 'm1' });
  assert.equal(moderationLevel(item("Says little person, but photos don't show dwarfism or short stature")), 'medium');
  assert.equal(moderationLevel(item("Photos don't show dwarfism or short stature")), 'low');
});

// ---------- end to end on the in-memory platform ----------

async function setup(look: StatureLook | null) {
  const asked: (PhotoCheckKind[] | undefined)[] = [];
  const photos: PhotoStore = { async put() {}, async delete() {}, readUrl: (_s, key) => 'https://photos.test/' + key };
  const photoChecker: PhotoChecker = {
    async check(_s, _d, only) {
      asked.push(only);
      const c: PhotoCheck = { rating: 'safe', contactKinds: [] };
      return only?.includes('stature') && look ? { ...c, stature: look } : c;
    },
  };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const join = async (slug: string, email: string, fields: Record<string, string | number | boolean | string[]>) => {
    const api = createLocalMemberApi(mp.platform, slug, 'web');
    const s = await api.startVerification('email', email);
    const { token } = await api.verify(s.challengeId, s.devCode!);
    api.setToken(token);
    const me = await api.updateMe({ displayName: email.split('@')[0], birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202', fields, about: 'Easygoing, kind and always up for a good chat.' });
    const site = await mp.platform.resolveSite(slug);
    const add = async (kind: 'main' | 'public' | 'private' = 'public') =>
      mp.platform.addPhoto(await mp.platform.memberCtx(site, token, 'web'), { kind, file: { data: new Uint8Array([1]), contentType: 'image/jpeg' } });
    return { id: me.member.id, add };
  };
  const items = async (id: string) => (await admin.moderation('site_datealittle', 'pending')).filter((i) => i.memberId === id && i.reasons.some((r) => /photos don't show/i.test(r)));
  return { mp, admin, join, items, asked };
}

test('a DateALittle upload that shows an average-height body puts the member up for review, once', async () => {
  const t = await setup(avg());
  const m = await t.join('datealittle', 'tallguy@example.com', { stature: 'Little person', height: 120 });
  await m.add('main');
  let waiting = await t.items(m.id);
  assert.equal(waiting.length, 1);
  assert.equal(waiting[0].level, 'medium');
  assert.deepEqual(t.asked.at(-1), ['adult', 'contact', 'pro', 'stature']);
  await m.add();
  assert.equal((await t.items(m.id)).length, 1, 'a second photo adds no second item');
  // Looks fine sticks for new photos
  await t.admin.decide('site_datealittle', waiting[0].id, 'approve');
  await m.add();
  assert.equal((await t.items(m.id)).length, 0);
  // the admin profile shows what WhatBox AI saw on each photo
  const view = await t.admin.memberProfile('site_datealittle', m.id);
  assert.equal(view.photos[0].aiStature?.view, 'full');
});

test('private photos are never sent for the stature look, and other sites never ask', async () => {
  const t = await setup(avg());
  const m = await t.join('datealittle', 'priv@example.com', { stature: 'Little person', height: 120 });
  await m.add('private');
  assert.equal(t.asked.at(-1), undefined);
  assert.equal((await t.items(m.id)).length, 0);
  const a = await t.join('afterh', 'ah@example.com', { hsv_status: ['HSV-1'] });
  await a.add();
  assert.equal(t.asked.at(-1), undefined);
});

test('little-person photos, or WhatBox AI without the model, raise nothing', async () => {
  const t = await setup(lp);
  const m = await t.join('datealittle', 'real@example.com', { stature: 'Little person', height: 120 });
  await m.add('main');
  assert.equal((await t.items(m.id)).length, 0);
  const off = await setup(null);
  const n = await off.join('datealittle', 'nomodel@example.com', { stature: 'Little person', height: 120 });
  await n.add('main');
  assert.equal((await off.items(n.id)).length, 0);
});

test('clean-up task: dry run saves the photo answers and reports; apply queues', async () => {
  const t = await setup(null); // uploads aren't looked at, like photos from before this check
  const m = await t.join('datealittle', 'old@example.com', { stature: 'Average height', height: 165 });
  await m.add('main');
  (t.mp as any).platform.deps.photoChecker = {
    async check(_s: unknown, _d: unknown, only?: PhotoCheckKind[]) { return { rating: 'safe', contactKinds: [], ...(only?.includes('stature') ? { stature: avg() } : {}) }; },
  };
  const site = await t.mp.platform.resolveSite('datealittle');
  const fetchPhoto = async () => new Uint8Array([1]);
  const dry = await t.mp.platform.statureCheckOnSite(site, { dryRun: true, fetchPhoto });
  assert.equal(dry.photos['average-height look'], 1);
  assert.equal(dry.members['would be queued'], 1);
  assert.equal(dry.members['would be queued, stature: Average height'], 1);
  assert.ok(!JSON.stringify(dry).includes(m.id) && !JSON.stringify(dry).includes('old'), 'counts only: no member ids or names');
  assert.equal((await t.items(m.id)).length, 0, 'dry run queues nothing');
  const run = await t.mp.platform.statureCheckOnSite(site, { dryRun: false, fetchPhoto });
  assert.equal(run.photos['already looked at'], 1, 'the dry run\'s answers are reused');
  assert.equal(run.members.queued, 1);
  const waiting = await t.items(m.id);
  assert.equal(waiting.length, 1);
  assert.equal(waiting[0].level, 'low');
  await assert.rejects(t.mp.platform.statureCheckOnSite(await t.mp.platform.resolveSite('afterh'), { dryRun: true, fetchPhoto }), /little people/);
});
