import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, heightFlags, heightHint, memberFlags,
  moderationLevel, riskConfidence, riskFlags, seedSites,
} from '../src/index';

const code = (cm: number, gender?: any) => heightHint(cm, gender)?.code ?? null;

test('heights no living person has', () => {
  // the shortest woman alive is 62.8 cm (2' 7"): she passes, anything under is impossible
  assert.equal(code(63, 'woman'), 'rare_height');
  assert.equal(code(62, 'woman'), 'impossible_height');
  assert.equal(code(61, 'nonbinary'), 'impossible_height', '2\' 0", the old sites\' lowest choice');
  // the shortest man alive is 65.24 cm
  assert.equal(code(64, 'man'), 'impossible_height');
  assert.equal(code(65, 'man'), 'rare_height');
  // tallest woman 215 cm, tallest man 251 cm
  assert.equal(code(217, 'woman'), 'impossible_height');
  assert.equal(code(217, 'man'), 'rare_height');
  assert.equal(code(252, 'man'), 'impossible_height');
  assert.match(heightHint(61, 'woman')!.text, /2′ 0″ \(61 cm\) is shorter than the shortest woman alive \(2′ 1″ \(63 cm\)\)/);
});

test('record-book heights are a note; ordinary ones, including little people, are nothing', () => {
  for (const cm of [91, 102, 122, 147, 160, 183, 203, 213]) assert.equal(code(cm, 'man'), null, `${cm} cm`);
  assert.equal(code(90, 'man'), 'rare_height');
  assert.equal(code(204, 'woman'), 'rare_height', 'over 6\' 8" for a woman');
  assert.equal(code(214, 'man'), 'rare_height', 'over 7\' 0"');
  assert.equal(code(0), null);
  assert.equal(heightHint(undefined), null);
});

test('scored with the possible-scammer hints', () => {
  const flags = (height: number, extra: object = {}) => riskFlags({ country: 'US', gender: 'woman', fields: { height }, ...extra });
  // impossible alone goes to review at medium; with any other hint it is high
  assert.deepEqual(flags(61).map((f) => [f.code, f.review]), [['impossible_height', true]]);
  assert.equal(riskConfidence(flags(61)), 'medium');
  assert.equal(riskConfidence(flags(61, { about: 'Am a caring woman, honest and loyal' })), 'high');
  // a rare height alone is only a note; it tips another weak hint into review
  assert.deepEqual(flags(85).map((f) => [f.code, f.review]), [['rare_height', false]]);
  assert.equal(riskConfidence(flags(85, { about: 'Am a caring woman, honest and loyal' })), 'low');
  assert.deepEqual(flags(165), []);
  // couples: each person against their own records
  assert.deepEqual(heightFlags({ gender: 'man', fields: { height: 180 }, partner: { gender: 'woman', fields: { height: 230 } } }).map((f) => f.code), ['impossible_height']);
});

test('DateALittle: heights just past the medical dwarfism cutoff (4\' 10") are a low-risk second look', () => {
  const s = seedSites(new Date()).find((x) => x.slug === 'datealittle')!;
  const codes = (fields: Record<string, any>, gender = 'man') => memberFlags(s, { fields, gender: gender as any, about: '' }).map((f) => f.code);
  assert.deepEqual(codes({ stature: 'Little person', height: 147 }), []);
  assert.deepEqual(codes({ stature: 'Little person', height: 152 }), ['stature_borderline']);
  assert.deepEqual(codes({ stature: 'Little person', height: 165 }), ['stature_tall'], 'past the existing limit stays medium');
  assert.deepEqual(codes({ stature: 'Average height', height: 145 }), ['stature_borderline']);
  assert.deepEqual(codes({ stature: 'Average height', height: 130 }), ['stature_short']);
  assert.deepEqual(codes({ stature: 'Short stature', height: 152 }), []);
  const f = memberFlags(s, { fields: { stature: 'Little person', height: 152 }, gender: 'man', about: '' })[0];
  assert.equal(moderationLevel({ kind: 'member', reasons: [f.reason], summary: f.reason, memberId: 'm1' }), 'low');
});

test('the form refuses impossible heights; an unchanged imported one does not block other edits; a saved one is queued', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const repo = mp.sites.get('site_afterh')!;
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await api.startVerification('email', 'tiny@example.com');
  api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
  const me = await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Tina', birthYear: 1990, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  await assert.rejects(api.updateMe({ fields: { height: 61 } }), /shortest adult in the world is 2′ 7″/);
  await assert.rejects(api.updateMe({ fields: { height: 260 } }), /Check the value for Height/);

  // an old-site member who picked 2' 0": saving the same height with other changes still works, and is queued
  const m = (await repo.getMember(me.member.id))!;
  m.fields.height = 61;
  await repo.saveMember(m);
  await api.updateMe({ about: 'I love hiking and long talks over coffee.', fields: { height: 61 } });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const items = (await admin.moderation(site.id, 'pending')).filter((i) => i.kind === 'risk' && i.memberId === me.member.id);
  assert.equal(items.length, 1);
  assert.equal(items[0].confidence, 'medium');
  assert.ok(items[0].reasons.includes('impossible height'));
  assert.match(items[0].summary, /shorter than the shortest woman alive/);
});
