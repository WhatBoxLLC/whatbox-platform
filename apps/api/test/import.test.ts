// Member import: answer mapping, merging people found in both AfterH databases, photo limits,
// and the site guard. Uses made-up members only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DevKeyProvider, MemorySiteRepo, SiteCrypto, seedSites } from '@whatbox/core';
import type { Bundle, SrcMember } from '../src/import/bundle';
import {
  bits, cleanText, countryCode, joinAbout, legacyAccessibility, legacyBodyType, legacyGoal, legacyHeight, legacyKids, legacyKidsPlans, legacyEducation, legacyEducationWanted, legacyStatus, legacyStature,
  looksGenerated, seekingFor, skadateGenders, skadateGoal, skadateHeight, skadateInterests, skadateStatus,
} from '../src/import/map';
import { choosePhotos, fillAnswers, keepFields, loadBundles, mergeMembers } from '../src/import/load';

test('AfterH status from both old systems', () => {
  assert.deepEqual(legacyStatus('HSV 1 - Orally:HSV 2 - Genitally:HPV (Genital Warts)'), ['HSV-1', 'HSV-2', 'HPV']);
  assert.deepEqual(legacyStatus('HSV 1 - Orally:HSV 1 - Genitally'), ['HSV-1']);
  assert.equal(legacyStatus(''), undefined);
  assert.deepEqual(skadateStatus(1 | 2), ['HSV-1', 'HSV-2']);
  assert.deepEqual(skadateStatus(4 | 16), ['Herpes (type unsure)', 'Other']);
  assert.deepEqual(bits(21), [1, 4, 16]);
});

test('profile answers', () => {
  assert.deepEqual(legacyGoal('Dates:Something serious'), ['Long-term', 'Dating']);
  assert.deepEqual(legacyGoal('Chat:Friendship'), ['Friendship']);
  assert.deepEqual(legacyGoal('Sex'), ['Casual dating']);
  assert.deepEqual(skadateGoal(1 | 8), ['Dating', 'Friendship']);
  assert.equal(legacyHeight(`5' 6" - 168cm`), 168);
  assert.equal(legacyHeight(`3' 0" - 91 cm`), 91); // DateALittle writes a space
  assert.equal(skadateHeight(31), 168); // 5'6"
  assert.equal(legacyKids('No'), 'No kids');
  assert.equal(legacyKids(''), undefined);
  assert.equal(legacyKids('Yes - at home part-time:Yes - but not at home'), 'Have kids part-time');
  assert.equal(legacyKids('Yes - at home full-time:Yes - at home part-time'), 'Have kids full-time');
  assert.equal(legacyKids('Yes - but not at home', 58), 'Adult children');
  assert.equal(legacyKids('Yes - but not at home', 33), 'Have kids, not living with me');
  assert.equal(legacyKids('No:Yes - but not at home', 33), 'Have kids, not living with me');
  // Plans for kids (Dec 15 2026)
  assert.equal(legacyKidsPlans('No', 'Not Sure'), 'Not sure yet');
  assert.equal(legacyKidsPlans('No', 'Yes'), 'Want kids');
  assert.equal(legacyKidsPlans('Yes - but not at home', 'Yes'), 'Want more kids');
  assert.equal(legacyKidsPlans('Yes - at home full-time', 'No'), "Don't want more, but yours are OK");
  assert.equal(legacyKidsPlans('No', 'No', 'No'), "Don't want kids");
  assert.equal(legacyKidsPlans('No', 'No', 'No:Yes - at home full-time'), "Don't want more, but yours are OK");
  assert.equal(legacyKidsPlans('No', undefined), undefined);
  // Education (Dec 15 2026)
  assert.equal(legacyEducation('PH.D/Post Doctoral'), 'Doctorate');
  assert.equal(legacyEducation("Associate's Degree"), "Associate's degree");
  assert.equal(legacyEducation('Some College:High School'), undefined); // the partner question, not their own
  assert.deepEqual(legacyEducationWanted("Bachelor's Degree:Graduate Degree"), ["Bachelor's degree", 'Graduate degree']);
  assert.deepEqual(legacyEducationWanted("High School:Some College:Associate's Degree:Bachelor's Degree:Graduate Degree:PH.D/Post Doctoral"), ["Doesn't matter"]);
  assert.equal(legacyEducationWanted(''), undefined);
  assert.deepEqual(skadateInterests(1 | 2048 | 1048576), ['Reading', 'Travel']);
  assert.deepEqual(legacyAccessibility('Paraplegic:Hearing Impaired', 'Multiple Sclerosis'), ['Wheelchair user', 'Deaf or hard of hearing', 'Chronic illness']);
  assert.deepEqual(legacyAccessibility('No Disability', 'None'), ['No disability']);
  assert.deepEqual(legacyAccessibility('Hearing Impaired', 'None'), ['Deaf or hard of hearing']);
  assert.deepEqual(legacyAccessibility('Amputee:Speech Impaired:No Disability', 'Depression / Anxiety'), ['Limb difference or amputee', 'Speech or communication', 'Mental health', 'No disability']);
  assert.deepEqual(legacyStature('Achondroplasia'), { stature: 'Little person', type: 'Achondroplasia' });
  assert.deepEqual(legacyStature('Short Stature'), { stature: 'Short stature', type: 'Not sure / no diagnosis' });
  assert.deepEqual(legacyStature('None'), { stature: 'Average height' });
  assert.equal(legacyStature('Spondyloepimetaphyseal Dysplasia Congenita (SEDC)').type, 'Spondyloepiphyseal dysplasia (SED)');
  assert.equal(legacyStature('Hurler-Scheie Syndrome (MPS I)').type, 'Other mucopolysaccharidosis (MPS)');
  assert.equal(legacyStature('Thanatophoric Dysplasia').type, 'Another type');
  assert.deepEqual(skadateGenders(1 | 4), ['man', 'couple']);
  assert.deepEqual(seekingFor('man', ['couple']), ['woman']);
  assert.equal(countryCode('United States'), 'US');
  assert.equal(countryCode('Russian Federation'), 'RU');
  assert.equal(countryCode('Netherlands'), 'NL');
  assert.equal(cleanText('Hi<br>there &amp; <b>you</b>'), 'Hi\nthere & you');
  assert.equal(joinAbout(['Same', 'Same'], 'someone kind'), "Same\n\nWho I'd like to meet: someone kind");
});

test('only fields the site has, with its options', () => {
  const afterh = seedSites(new Date())[0];
  const f = keepFields(afterh.fields, { hsv_status: ['HSV-2', 'Nope'], smoking: 'Never', stature: 'Little person', height: 170 });
  assert.deepEqual(f, { hsv_status: ['HSV-2'], height: 170, smoking: 'Never' });
});

const src = (over: Partial<SrcMember>): SrcMember => ({
  key: 'x:1', email: 'a@example.com', username: 'sunny', gender: 'woman', seeking: ['man'], birthDate: '1985-04-02',
  location: { country: 'US', postal: '80202' }, about: '', fields: {}, createdAt: '2020-01-01T00:00:00.000Z',
  lastActiveAt: '2021-01-01T00:00:00.000Z', flags: [], photos: [], ...over,
});
const bundle = (source: 'skadate' | 'aspnetdating', members: SrcMember[], site = 'afterh', relations: Bundle['relations'] = []): Bundle =>
  ({ dir: '/nonexistent', info: { source, site, extractedAt: '', counts: {}, skipped: {} }, members, relations });

test('one person in both AfterH databases becomes one member', () => {
  const newer = bundle('skadate', [src({ key: 'skadate:7', email: 'A@Example.com ', fields: { hsv_status: ['HSV-2'] }, createdAt: '2025-11-20T00:00:00.000Z', lastActiveAt: '2026-10-01T00:00:00.000Z' })]);
  const older = bundle('aspnetdating', [
    src({ key: 'legacy:sunny', fields: { hsv_status: ['HSV-1'], height: 165 }, about: 'Old about', createdAt: '2009-03-01T00:00:00.000Z' }),
    src({ key: 'legacy:other', email: 'b@example.com' }),
  ]);
  const merged = mergeMembers([newer, older]);
  assert.equal(merged.length, 2);
  const m = merged.find((x) => x.email === 'a@example.com')!;
  assert.deepEqual(m.keys, ['skadate:7', 'legacy:sunny']);
  assert.deepEqual(m.m.fields, { hsv_status: ['HSV-2'], height: 165 }); // newer wins, older fills gaps
  assert.equal(m.m.about, 'Old about');
  assert.equal(m.m.createdAt, '2009-03-01T00:00:00.000Z');
  assert.equal(m.m.lastActiveAt, '2026-10-01T00:00:00.000Z');
});

test('photo limits and duplicates', () => {
  const p = (kind: 'main' | 'public' | 'private', hash: string) => ({ photo: { file: hash, kind, approved: true, explicit: false, createdAt: '' }, hash });
  const out = choosePhotos([p('main', 'a'), p('main', 'b'), p('public', 'a'), ...Array.from({ length: 8 }, (_, i) => p('public', 'p' + i))]);
  assert.deepEqual(out.map((x) => x.kind), ['main', ...Array(6).fill('public')]);
  assert.equal(out[1].hash, 'b'); // a second main becomes public; the duplicate "a" is dropped
});

test('loads into the named site only, and re-runs update instead of duplicating', async () => {
  const site = seedSites(new Date())[0];
  const repo = new MemorySiteRepo();
  const crypto = new SiteCrypto(new DevKeyProvider('test-only'), site.id);
  const geo = { countries: async () => [], postal: async () => ({ id: 'z', name: 'Denver', region: 'CO', country: 'US', lat: 39.7, lng: -105, postal: '80202' }), search: async () => [], place: async () => null, nearest: async () => null };
  const deps = { site, repo: repo as any, crypto, geo, now: new Date('2026-11-28T00:00:00Z'), dryRun: false };
  const b = bundle('skadate', [src({ key: 'skadate:1', fields: { hsv_status: ['HSV-2'] } }), src({ key: 'skadate:2', email: 'c@example.com', fields: { hsv_status: ['HSV-1'] } })], 'afterh',
    [{ type: 'message', id: 'skadate-1', from: 'skadate:1', to: 'skadate:2', at: '2021-01-01T00:00:00.000Z', body: 'hello', read: true }]);

  await assert.rejects(loadBundles([bundle('aspnetdating', [], 'hfriends')], deps), /not "afterh"/);
  const before = (await repo.listAllMembers(1000, 0)).total;
  const r1 = await loadBundles([b], deps);
  assert.equal(r1.members.new, 2);
  const r2 = await loadBundles([b], deps);
  assert.equal(r2.members['updated from an earlier run'], 2);
  assert.equal((await repo.listAllMembers(1000, 0)).total, before + 2);
  const m = await repo.findMemberByHash('email', await crypto.lookupHash('a@example.com'));
  assert.ok(m?.imported && m.profileComplete && m.city === 'Denver' && m.displayName === 'sunny');
  assert.notEqual(m.emailEnc, 'a@example.com');
  assert.equal((await repo.listMessagesInvolving(m.id)).length, 1);
});

test('names SkaDate made up are not shown, and dead signups can be left out', async () => {
  assert.equal(looksGenerated('h6jm'), true);
  assert.equal(looksGenerated('hbkzl'), true);
  assert.equal(looksGenerated('9b5kcu0s'), true);
  assert.equal(looksGenerated('mike77'), false);
  assert.equal(looksGenerated('sunny'), false);
  assert.equal(looksGenerated('Sunny_Day'), false);

  // A real name from the older site replaces the made-up one; dead only if dead everywhere.
  const merged = mergeMembers([
    bundle('skadate', [src({ key: 'skadate:3', username: 'x7kq2', usernameGenerated: true, flags: ['dead_signup'] })]),
    bundle('aspnetdating', [src({ key: 'legacy:3', username: 'sunny' })]),
  ]);
  assert.equal(merged[0].m.username, 'sunny');
  assert.ok(!merged[0].m.flags.includes('dead_signup'));

  const site = seedSites(new Date())[0];
  const repo = new MemorySiteRepo();
  const crypto = new SiteCrypto(new DevKeyProvider('test-only'), site.id);
  const geo = { countries: async () => [], postal: async () => ({ id: 'z', name: 'Denver', region: 'CO', country: 'US', lat: 39.7, lng: -105, postal: '80202' }), search: async () => [], place: async () => null, nearest: async () => null };
  const deps = { site, repo: repo as any, crypto, geo, now: new Date('2026-11-28T00:00:00Z'), dryRun: false };
  const b = bundle('skadate', [
    src({ key: 'skadate:1', username: 'h6jm', usernameGenerated: true, fields: { hsv_status: ['HSV-2'] } }),
    src({ key: 'skadate:2', email: 'bot@example.com', username: 'q9zz', usernameGenerated: true, fields: { hsv_status: ['HSV-2'] }, flags: ['dead_signup'] }),
  ]);
  await loadBundles([b], deps); // first run keeps both (flagged)
  const bot = await repo.findMemberByHash('email', await crypto.lookupHash('bot@example.com'));
  assert.ok(bot);
  const r = await loadBundles([b], { ...deps, deadSignups: 'remove' as const });
  assert.equal(r.members['removed (never used the old site)'], 1);
  assert.equal(await repo.findMemberByHash('email', await crypto.lookupHash('bot@example.com')), null);
  const real = await repo.findMemberByHash('email', await crypto.lookupHash('a@example.com'));
  assert.equal(real?.displayName, '');
  assert.equal(real?.profileComplete, false); // picks a name at first sign-in
});

test('old-site body types come over, "Large" as Plus-size', () => {
  assert.equal(legacyBodyType('Slender'), 'Slender');
  assert.equal(legacyBodyType('A few extra pounds'), 'A few extra pounds');
  assert.equal(legacyBodyType('Thick'), 'Thick');
  assert.equal(legacyBodyType('Large'), 'Plus-size');
  assert.equal(legacyBodyType(''), undefined);
  assert.equal(legacyBodyType('Slender:Average'), undefined); // the "who I want to meet" question, not their own
});

test('fill-answers only fills an empty body type and changes nothing else', async () => {
  const site = seedSites(new Date()).find((s) => s.slug === 'hfriends')!;
  const repo = new MemorySiteRepo();
  const crypto = new SiteCrypto(new DevKeyProvider('test-only'), site.id);
  const geo = { countries: async () => [], postal: async () => ({ id: 'z', name: 'Denver', region: 'CO', country: 'US', lat: 39.7, lng: -105, postal: '80202' }), search: async () => [], place: async () => null, nearest: async () => null };
  const first = bundle('aspnetdating', [src({ key: 'legacy:a' }), src({ key: 'legacy:b', email: 'b@example.com' }), src({ key: 'legacy:c', email: 'c@example.com' })], 'hfriends');
  await loadBundles([first], { site, repo: repo as any, crypto, geo, now: new Date('2026-11-28T00:00:00Z'), dryRun: false });
  const find = async (e: string) => (await repo.findMemberByHash('email', await crypto.lookupHash(e)))!;
  const b = await find('b@example.com');
  await repo.saveMember({ ...b, fields: { ...b.fields, body_type: 'Athletic' }, about: 'Edited here' });

  const again = bundle('aspnetdating', [
    src({ key: 'legacy:a', fields: { body_type: 'Plus-size' }, about: 'Old about' }),
    src({ key: 'legacy:b', email: 'b@example.com', fields: { body_type: 'Thick' } }),
    src({ key: 'legacy:c', email: 'c@example.com' }),
    src({ key: 'legacy:d', email: 'd@example.com', fields: { body_type: 'Average' } }),
  ], 'hfriends');
  await assert.rejects(fillAnswers([bundle('aspnetdating', [], 'afterh')], { site, repo: repo as any, crypto, dryRun: false }), /not "hfriends"/);
  const dry = await fillAnswers([again], { site, repo: repo as any, crypto, dryRun: true });
  assert.equal(dry.members.filled, 1);
  assert.equal((await find('a@example.com')).fields.body_type, undefined);
  const r = await fillAnswers([again], { site, repo: repo as any, crypto, dryRun: false });
  assert.deepEqual(r.members, { filled: 1, 'already answered here (kept)': 1, 'no answer on the old site': 1, 'not on the site': 1 });
  assert.deepEqual(r.answers, { 'body_type: Plus-size': 1 });
  const a = await find('a@example.com');
  assert.equal(a.fields.body_type, 'Plus-size');
  assert.equal(a.about, '', 'nothing else is touched');
  assert.equal((await find('b@example.com')).fields.body_type, 'Athletic', 'a member\'s own answer here wins');
  assert.equal((await fillAnswers([again], { site, repo: repo as any, crypto, dryRun: false })).members.filled, undefined, 'safe to repeat');
});

test('fill-answers brings back Plans for kids and both Education questions, keeping answers given here', async () => {
  const site = seedSites(new Date()).find((s) => s.slug === 'datealittle')!;
  const repo = new MemorySiteRepo();
  const crypto = new SiteCrypto(new DevKeyProvider('test-only'), site.id);
  const geo = { countries: async () => [], postal: async () => ({ id: 'z', name: 'Denver', region: 'CO', country: 'US', lat: 39.7, lng: -105, postal: '80202' }), search: async () => [], place: async () => null, nearest: async () => null };
  await loadBundles([bundle('aspnetdating', [src({ key: 'legacy:a' }), src({ key: 'legacy:b', email: 'b@example.com' })], 'datealittle')], { site, repo: repo as any, crypto, geo, now: new Date('2026-11-28T00:00:00Z'), dryRun: false });
  const find = async (e: string) => (await repo.findMemberByHash('email', await crypto.lookupHash(e)))!;
  const b = await find('b@example.com');
  await repo.saveMember({ ...b, fields: { ...b.fields, education: 'Trade or technical school' } });
  const old = { kids_plans: "Don't want more, but yours are OK", education: "Bachelor's degree", education_wanted: ["Bachelor's degree", 'Graduate degree'] };
  const r = await fillAnswers([bundle('aspnetdating', [src({ key: 'legacy:a', fields: old }), src({ key: 'legacy:b', email: 'b@example.com', fields: old })], 'datealittle')], { site, repo: repo as any, crypto, dryRun: false });
  assert.equal(r.members.filled, 2);
  const a = await find('a@example.com');
  assert.equal(a.fields.kids_plans, "Don't want more, but yours are OK");
  assert.deepEqual(a.fields.education_wanted, ["Bachelor's degree", 'Graduate degree']);
  assert.equal((await find('b@example.com')).fields.education, 'Trade or technical school', 'their own answer here wins');
});
