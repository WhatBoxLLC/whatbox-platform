import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, fakeFlags, outreachLimit, photoLook,
  type PhotoCheck, type PhotoChecker, type PhotoStore, riskConfidence, riskFlags, riskReasons, sameFingerprint,
} from '../src/index';

test('photo look: share of professional photos and their common cues', () => {
  assert.equal(photoLook([{}, {}]), undefined, 'nothing scored yet');
  const pro = (cues: string[]) => ({ aiPro: { score: 0.9, cues } });
  const look = photoLook([pro(['studio lighting', 'retouched skin']), pro(['studio lighting']), { aiPro: { score: 0.2, cues: ['phone selfie'] } }]);
  assert.deepEqual(look, { checked: 3, pro: 2, cues: ['studio lighting', 'retouched skin'] });
});

test('outreach limit: defaults until the site has history, then twice its own norm per gender', () => {
  assert.deepEqual(outreachLimit('woman', []), { usual: 8, limit: 15 });
  assert.deepEqual(outreachLimit('man', []), { usual: 30, limit: 60 });
  const norms = [{ gender: 'woman', memberDays: 400, p95: 3 }, { gender: 'man', memberDays: 9000, p95: 25 }];
  assert.deepEqual(outreachLimit('woman', norms), { usual: 3, limit: 10 }, 'never below the floor');
  assert.deepEqual(outreachLimit('man', norms), { usual: 25, limit: 50 });
  assert.deepEqual(outreachLimit('woman', [{ gender: 'woman', memberDays: 10, p95: 40 }]).limit, 15, 'too little history: defaults');
});

test('scoring: either hint alone is low; together they are the classic fake (high)', () => {
  const outreach = { at: '2026-12-02T00:00:00Z', people: 34, usual: 3, limit: 10, gender: 'woman' as const, accountDay: 1 };
  const photos = { checked: 4, pro: 4, cues: ['studio lighting'] };
  assert.equal(riskConfidence(riskFlags({ risk: { photos } })), 'low');
  assert.equal(riskConfidence(riskFlags({ risk: { outreach } })), 'low');
  const both = riskFlags({ gender: 'woman', risk: { photos, outreach } });
  assert.equal(riskConfidence(both), 'high');
  assert.deepEqual(riskReasons(both), ['all photos professional', 'mass liking', 'fake-profile pattern']);
  assert.match(both[2].text, /Real women on dating sites rarely chase/);
  // a single professional photo among several is only a note
  const one = riskFlags({ risk: { photos: { checked: 4, pro: 1, cues: [] } } });
  assert.equal(one.length, 0);
  const some = riskFlags({ risk: { photos: { checked: 4, pro: 3, cues: [] } } });
  assert.equal(some[0].code, 'some_pro_photos');
  assert.equal(some[0].review, false, 'needs a second hint to reach the queue');
  assert.equal(riskConfidence(riskFlags({ risk: { photoReused: 1 } })), 'medium');
  assert.match(fakeFlags({ risk: { photoReused: 2 } })[0].text, /2 other accounts/);
  assert.ok(sameFingerprint('8f3c0a1b2c3d4e5f', '8f3c0a1b2c3d4e50')); // 4 bits
  assert.ok(!sameFingerprint('8f3c0a1b2c3d4e5f', '8f3c0a1b2c3d4ea0')); // 8 bits
});

// ---------- end to end on the in-memory platform ----------

async function setup(pro: { score: number; cues: string[] }) {
  const photos: PhotoStore = { async put() {}, async delete() {}, readUrl: (_s, key) => 'https://photos.test/' + key };
  const check: PhotoCheck = { rating: 'safe', contactKinds: [], pro };
  const photoChecker: PhotoChecker = { async check() { return check; } };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const site = await mp.platform.resolveSite('afterh');
  const repo = mp.sites.get('site_afterh')!;
  const join = async (email: string, gender: 'woman' | 'man', name: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    const { token } = await api.verify(s.challengeId, s.devCode!);
    api.setToken(token);
    const me = await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: name, birthYear: 1990, gender, seeking: [gender === 'woman' ? 'man' : 'woman'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
    const ctx = () => mp.platform.memberCtx(site, token, 'web');
    const add = async (fingerprint?: string) => mp.platform.addPhoto(await ctx(), { kind: 'public', file: { data: new Uint8Array([1]), contentType: 'image/jpeg' }, fingerprint });
    return { api, id: me.member.id, add, ctx };
  };
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const risk = async () => (await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk');
  const men = (await repo.listAllMembers(500, 0)).rows.filter((m) => m.gender === 'man' && m.status === 'active' && m.profileComplete).map((m) => m.id);
  return { mp, repo, join, admin, risk, men, check };
}

test('a new woman with all-professional photos who likes many men goes to the top of the queue', async () => {
  const t = await setup({ score: 0.92, cues: ['studio lighting', 'retouched skin'] });
  const her = await t.join('glam@example.com', 'woman', 'Ashley');
  await her.add(); await her.add(); await her.add();
  let items = await t.risk();
  assert.equal(items.length, 1);
  assert.equal(items[0].confidence, 'low');
  assert.match(items[0].summary, /All 3 photos look professionally shot \(studio lighting, retouched skin\)/);
  // the photos still go live: these are hints for a person, nothing is blocked
  assert.ok((await her.api.me()).photos.every((p) => p.status === 'approved'));

  // one of the men liked her first; liking him back doesn't count as reaching out
  const first = t.men[0];
  await t.repo.addLike({ fromId: first, toId: her.id, at: new Date(Date.now() - 60_000).toISOString() });
  for (const id of t.men.slice(0, 15)) await her.api.like(id, true);
  items = await t.risk();
  assert.equal(items[0].confidence, 'low', '14 new people is still under the default limit of 15 for women');
  await her.api.like(t.men[15], true);
  items = await t.risk();
  assert.equal(items.length, 1, 'the same item is updated, not a second one');
  assert.equal(items[0].confidence, 'high');
  assert.ok(items[0].reasons.includes('fake-profile pattern'));
  assert.match(items[0].summary, /Liked 15 people within 24 hours on day 1/);
  assert.match(items[0].summary, /women usually reach out to 8 or fewer/);
});

test('a man liking the same number is normal; members never see their own hints', async () => {
  const t = await setup({ score: 0.1, cues: ['phone selfie'] });
  const him = await t.join('guy@example.com', 'man', 'Dave');
  await him.add();
  const women = (await t.repo.listAllMembers(500, 0)).rows.filter((m) => m.gender === 'woman' && m.status === 'active' && m.profileComplete).map((m) => m.id);
  for (const id of women.slice(0, 20)) await him.api.like(id, true);
  assert.equal((await t.risk()).length, 0);
  assert.equal(((await him.api.me()).member as Record<string, unknown>).risk, undefined);
});

test('the same photo on two accounts flags both, and clears when it is removed', async () => {
  const t = await setup({ score: 0.1, cues: [] });
  const a = await t.join('real@example.com', 'woman', 'Jenna');
  await a.add('8f3c0a1b2c3d4e5f');
  assert.equal((await t.risk()).length, 0);
  const b = await t.join('copycat@example.com', 'woman', 'Jena');
  const me = await b.add('8f3c0a1b2c3d4e5e'); // a re-saved copy: one bit off
  const items = await t.risk();
  assert.equal(items.length, 2);
  assert.ok(items.every((i) => i.reasons.includes('photo on another account') && i.confidence === 'medium'));
  assert.equal((await t.repo.getMember(a.id))!.risk?.photoReused, 1);
  await b.api.deletePhoto(me.photos[0].id);
  assert.equal((await t.repo.getMember(a.id))!.risk?.photoReused, undefined);
});

test('scoring photos already on the site queues the all-professional profiles', async () => {
  const t = await setup({ score: 0.95, cues: ['studio lighting'] });
  const her = await t.join('old.glam@example.com', 'woman', 'Kim');
  await her.add(); await her.add();
  // as if uploaded before the checks existed
  for (const p of await t.repo.listPhotos(her.id)) await t.repo.savePhoto({ ...p, aiPro: undefined });
  const m = (await t.repo.getMember(her.id))!;
  await t.repo.saveMember({ ...m, risk: undefined });
  for (const i of await t.risk()) await t.repo.saveModeration({ ...i, status: 'approved' });
  const site = await t.mp.platform.resolveSite('afterh');
  const fetchPhoto = async () => new Uint8Array([1]);
  const dry = await t.mp.platform.scorePhotosOnSite(site, { dryRun: true, fetchPhoto });
  assert.equal(dry.photos['to score now'], 2);
  assert.equal((await t.risk()).length, 0, 'a dry run changes nothing');
  let only: unknown;
  (t.mp.platform as any).deps.photoChecker.check = async (_s: unknown, _d: unknown, o: unknown) => { only = o; return { rating: 'safe', contactKinds: [], pro: { score: 0.95, cues: ['studio lighting'] } }; };
  const run = await t.mp.platform.scorePhotosOnSite(site, { dryRun: false, fetchPhoto, fingerprintOf: async () => 'a1b2c3d4e5f60718' });
  assert.deepEqual(only, ['pro'], 'only the professional-photo check is paid for');
  assert.equal(run.photos['scored: looks professional'], 2);
  assert.equal(run.members['newly queued (low)'], 1);
  assert.equal((await t.repo.listPhotos(her.id))[0].fingerprint, 'a1b2c3d4e5f60718');
  const again = await t.mp.platform.scorePhotosOnSite(site, { dryRun: true, fetchPhoto, fingerprintOf: async () => 'x' });
  assert.equal(again.photos['to score now'], undefined, 'nothing left to do');
});

test('mass-liking: likes and first messages are counted separately, old records are filled in, admins can see who was liked', async () => {
  const t = await setup({ score: 0.1, cues: [] });
  const her = await t.join('liker@example.com', 'woman', 'Paula');
  for (const id of t.men.slice(0, 14)) await her.api.like(id, true);
  await her.api.send(t.men[14], 'Hi there, how is your week going?');
  let items = await t.risk();
  assert.match(items[0].summary, /Liked 14 people and sent first messages to 1 person \(15 different people\)/);

  // a burst recorded before the split: no likes/messages counts
  const m = (await t.repo.getMember(her.id))!;
  const { likes: _l, messages: _m, ...old } = m.risk!.outreach!;
  await t.repo.saveMember({ ...m, risk: { ...m.risk, outreach: old } });
  await t.repo.saveModeration({ ...items[0], summary: 'Liked or messaged 15 people within 24 hours on day 1 of their account.' });
  items = await t.risk(); // opening the queue fills the counts in
  assert.match(items[0].summary, /Liked 14 people and sent first messages to 1 person/);
  assert.equal((await t.repo.getMember(her.id))!.risk!.outreach!.likes, 14);

  const likes = await t.admin.memberLikes('site_afterh', her.id);
  assert.equal(likes.length, 14);
  assert.ok(likes.every((l) => l.otherName && l.otherGender === 'man' && !l.likedBack));
  assert.ok(likes[0].at >= likes[13].at, 'newest first');
});

test('re-checking flags queues profiles that a new rule now catches, and respects "Looks fine"', async () => {
  const t = await setup({ score: 0.1, cues: [] });
  const her = await t.join('seeker@example.com', 'woman', 'Grace');
  const m = (await t.repo.getMember(her.id))!;
  // written before the rule: saved straight to the database, so nothing was checked
  await t.repo.saveMember({ ...m, about: 'Am seeking for a God fearing man', network: { countries: [{ code: 'NG', count: 1, lastAt: new Date().toISOString() }] }, country: 'US' });
  const site = await t.mp.platform.resolveSite('afterh');
  const dry = await t.mp.platform.recheckRiskFlags(site, { dryRun: true });
  assert.equal(dry.members['with scam wording'], 1);
  assert.equal((await t.risk()).length, 0);
  await t.mp.platform.recheckRiskFlags(site, { dryRun: false });
  const items = await t.risk();
  assert.equal(items.length, 1);
  assert.match(items[0].summary + JSON.stringify(items[0].flags), /seeking for/);
  await t.admin.decide('site_afterh', items[0].id, 'approve');
  const again = await t.mp.platform.recheckRiskFlags(site, { dryRun: false });
  assert.equal(again.members['with scam wording'], undefined, 'Looks fine is respected');
  assert.equal((await t.risk()).length, 0);
});
