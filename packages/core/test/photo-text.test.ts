// Text written on photos, sexual usernames and sexual wording in About me (Dec 2026).
// The two real cases Jeff found on AfterH are reproduced with made-up data: the phone numbers use the
// 555-01xx range reserved for fiction, never the real number from the photo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  aiFlagsFor, contactInPhotoText, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, normalizeOcrDigits,
  type PhotoCheck, type PhotoChecker, type PhotoStore, riskFlags, riskReasons, sexualName, sexualSolicitationIn, sexualWordingIn,
} from '../src/index';

const phones = (t: string) => contactInPhotoText(t).filter((m) => m.kind === 'phone').map((m) => m.text);

test('photo text: a phone number and "DTF" overlaid at an angle on a selfie (as OCR reads it)', () => {
  // what Azure's reader returns for angled green text: two lines, the second cut off at the photo's edge
  const ocr = '(555) 010-4624\nt me if your DTfu';
  assert.deepEqual(phones(ocr), ['(555) 010-4624']);
  assert.deepEqual(sexualSolicitationIn(ocr), ['DTF']);
});

test('photo text: digits read as letters, and numbers cut off by the edge of the photo', () => {
  assert.equal(normalizeOcrDigits('(5S5) 0l0-46Z4'), '(555) 010-4624');
  assert.deepEqual(phones('(5S5) 0l0-46Z4'), ['(555) 010-4624']);
  assert.deepEqual(phones('55) 010-4624'), ['010-4624'], 'area code cut off: the 7-digit local number still counts');
  assert.deepEqual(phones('(555) 010-46'), ['(555) 010-46'], 'last digits cut off');
  assert.deepEqual(phones('text me 010-46'), ['010-46'], '"text me" next to a number fragment');
  assert.deepEqual(phones('555 010\n4624'), ['555 010 4624'], 'split over two lines');
});

test('photo text: ordinary words and numbers on photos stay clean', () => {
  for (const t of ['METALLICA', 'Sunset at the lake 2019 2020', 'Happy 30th birthday 12/25/2024', 'Class of 2024', 'Jersey #23',
    'Route 66 mile 100 200 300', 'iPhone 15 Pro', 'S0ccer2024', 'Call me maybe', 'DFW Friends herpes support group']) {
    assert.deepEqual(contactInPhotoText(t), [], t);
    assert.deepEqual(sexualSolicitationIn(t), [], t);
  }
});

test('sexual wording: solicitation slang, but not boundaries or open talk about sex and STDs', () => {
  assert.deepEqual(sexualWordingIn('Looking for fwb'), ['FWB']);
  assert.deepEqual(sexualWordingIn('DTF tonight, hmu'), ['DTF']);
  assert.deepEqual(sexualWordingIn('No strings attached fun'), ['NSA']);
  assert.deepEqual(sexualWordingIn('7 inches thick and ready'), ['penis size']);
  assert.deepEqual(sexualWordingIn('6 ft and well hung'), ['penis size']);
  for (const t of ['Not here for hookups. No FWB please.', "not DTF, looking for love", "I don't want a booty call",
    'I am 5 inches taller than most', 'I hung out with friends', 'Herpes positive, open about sex and STDs', 'Summa cum laude grad']) {
    assert.deepEqual(sexualWordingIn(t), [], t);
  }
});

test('sexual usernames: coded size and age ("7in19YO"), sexual words, but not ordinary names', () => {
  assert.equal(sexualName('7in19YO'), 'penis size and age');
  assert.equal(sexualName('8inch'), 'penis size');
  assert.equal(sexualName('Mike_9in'), 'penis size');
  assert.equal(sexualName('HornyGuy'), 'the word "horny"');
  assert.equal(sexualName('DTF4U'), 'the word "dtf"');
  assert.equal(sexualName('BigCock69'), 'the word "cock"');
  assert.equal(sexualName('wellhung'), 'the word "wellhung"');
  for (const n of ['Hancock', 'Peacock', 'Chung', 'Dickens', 'Cumberland', 'Hungary', 'Kevin8', 'Justin7', 'Dustin22', 'Kristin_86',
    'Robin5', 'Lynn1985', 'TexasGirl19', 'LoveIn2024', 'Erin', 'Austin']) assert.equal(sexualName(n), null, n);
});

test('risk flags: a sexual username or About me goes to review on its own, instead of "random username"', () => {
  const name = riskFlags({ displayName: '7in19YO' });
  assert.deepEqual(riskReasons(name), ['sexual username']);
  assert.equal(name[0].review, true);
  assert.match(name[0].text, /"7in19YO" reads as sexual \(penis size and age\)/);
  const about = riskFlags({ displayName: 'Dave', about: 'Just looking for someone DTF' });
  assert.deepEqual(riskReasons(about), ['sexual wording']);
  assert.equal(about[0].review, true);
  assert.deepEqual(riskFlags({ displayName: 'Dave', about: 'Not here for hookups' }), []);
});

// ---------- on the in-memory platform ----------

async function setup(check: PhotoCheck, site = 'afterh') {
  const photos: PhotoStore = { async put() {}, async delete() {}, readUrl: (_s, key) => 'https://photos.test/' + key };
  const photoChecker: PhotoChecker = { async check() { return check; } };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const s = await mp.platform.resolveSite(site);
  const repo = mp.sites.get(s.id)!;
  const api = createLocalMemberApi(mp.platform, site, 'web');
  const v = await api.startVerification('email', 'overlay@example.com');
  const { token } = await api.verify(v.challengeId, v.devCode!);
  api.setToken(token);
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const add = async () => mp.platform.addPhoto(await mp.platform.memberCtx(s, token, 'web'), { kind: 'public', file: { data: new Uint8Array([1]), contentType: 'image/jpeg' } });
  return { mp, site: s, repo, api, admin, add };
}

test('a new photo with sexual text on it is held for review', async () => {
  const t = await setup({ rating: 'safe', contactKinds: ['phone'], sexualText: ['DTF'] });
  const me = await t.add();
  const p = me.photos[me.photos.length - 1];
  assert.equal(p.status, 'pending');
  const item = (await t.admin.moderation(t.site.id, 'pending')).find((i) => i.refId === p.id)!;
  assert.ok(item.reasons.includes('phone number in photo'));
  assert.ok(item.reasons.includes('sexual wording in photo (DTF)'));
  assert.match(item.summary, /sexual wording in photo/);
});

test('sexual text alone holds a photo; adult sites ignore sexual text but not contact info', async () => {
  const t = await setup({ rating: 'safe', contactKinds: [], sexualText: ['FWB'] });
  const me = await t.add();
  assert.equal(me.photos[me.photos.length - 1].status, 'pending');
  const adult = await t.mp.platform.resolveSite('swingandscore');
  assert.deepEqual(aiFlagsFor(adult, { contactKinds: [], sexualText: ['DTF'] }), []);
  assert.deepEqual(aiFlagsFor(adult, { contactKinds: ['phone'], sexualText: ['DTF'] }), ['phone number in photo']);
  assert.deepEqual(aiFlagsFor(t.site, { contactKinds: [] }), [], 'older WhatBox AI without sexualText');
});

test('clean-up: imported live photos never checked by WhatBox AI are checked; a hit hides the photo for review', async () => {
  const t = await setup({ rating: 'safe', contactKinds: [], sexualText: [] });
  await t.api.updateMe({ displayName: '7in19YO', birthYear: 2007, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  const me = await t.add();
  const id = me.member.id;
  // as if it came over from the old site: approved, never checked
  for (const p of await t.repo.listPhotos(id)) await t.repo.savePhoto({ ...p, status: 'approved', aiRating: undefined, aiFlags: undefined });
  for (const i of await t.repo.listModeration('pending', { limit: 1000 })) await t.repo.saveModeration({ ...i, status: 'approved' });
  const m = (await t.repo.getMember(id))!;
  await t.repo.saveMember({ ...m, risk: undefined });

  const fetchPhoto = async () => new Uint8Array([1]);
  const dry = await t.mp.platform.checkContentOnSite(t.site, { dryRun: true, fetchPhoto });
  assert.equal(dry.photos['to check now'], 1);
  assert.equal(dry.members['sexual username'], 1);
  assert.equal(dry.members['would go to the review queue'], 1);
  assert.equal((await t.repo.listModeration('pending', { limit: 1000 })).length, 0, 'a dry run changes nothing');

  let only: unknown;
  (t.mp.platform as any).deps.photoChecker.check = async (_s: unknown, _d: unknown, o: unknown) => { only = o; return { rating: 'safe', contactKinds: ['phone'], sexualText: ['DTF'] }; };
  const run = await t.mp.platform.checkContentOnSite(t.site, { dryRun: false, fetchPhoto });
  assert.deepEqual(only, ['adult', 'contact']);
  assert.equal(run.photos['held: phone number in photo'], 1);
  assert.equal(run.photos['held: sexual wording in photo'], 1);
  assert.equal(run.members['sent to the review queue'], 1);
  const photo = (await t.repo.listPhotos(id))[0];
  assert.equal(photo.status, 'pending', 'hidden until a person decides');
  assert.equal(photo.aiRating, 'safe');
  const items = await t.admin.moderation(t.site.id, 'pending');
  const pi = items.find((i) => i.refId === photo.id)!;
  assert.ok(pi.reasons.includes('checked after import') && pi.reasons.includes('sexual wording in photo (DTF)'));
  assert.ok(items.some((i) => i.kind === 'risk' && i.memberId === id && i.reasons.includes('sexual username')));

  const again = await t.mp.platform.checkContentOnSite(t.site, { dryRun: true, fetchPhoto });
  assert.equal(again.photos['to check now'], undefined, 'nothing left to check');
});
