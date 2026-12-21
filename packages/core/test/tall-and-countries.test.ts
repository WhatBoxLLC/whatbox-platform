import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AFRICA_EXCEPT_ZA, autoSuspendReasons, createMemoryPlatform, lpMention, shownInches, type MemorySiteRepo } from '../src/index';

test('shownInches rounds like the profile shows it; lpMention spots partners/family of little people', () => {
  assert.equal(shownInches(177), 70, '177 cm shows as 5\'10"');
  assert.equal(shownInches(176), 69);
  assert.equal(shownInches(undefined), undefined);
  assert.equal(lpMention('My wife is a little person and I love her'), 'close');
  assert.equal(lpMention('I am attracted to little people'), 'mentions');
  assert.equal(lpMention('Love hiking and dogs'), null);
});

test('tall members come off DateALittle only; suspended, shorter and kept groups stay', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('datealittle');
  await assert.rejects(mp.platform.removeTallMembers(await mp.platform.resolveSite('afterh'), { dryRun: true }));
  const repo = mp.sites.get('site_datealittle') as MemorySiteRepo;
  const active = repo.d.members.filter((m) => m.status === 'active');
  for (const m of active) { m.fields = { ...m.fields, height: 130 }; m.tier = 'free'; m.about = 'Love hiking and dogs'; }
  const [tall, partnerOfLp, paid, suspended, edge] = active;
  tall.fields.height = 185; partnerOfLp.fields.height = 180; partnerOfLp.about = 'My husband is a little person';
  paid.fields.height = 190; paid.tier = 'paid';
  suspended.fields.height = 190; suspended.status = 'suspended';
  edge.fields.height = 173; // 5'8"
  repo.d.moderation.push({ id: 'mod_t1', kind: 'photo', status: 'pending', memberId: tall.id, refId: 'ph_x', reasons: [], createdAt: '2026-01-01T00:00:00Z' } as any);

  const dry = await mp.platform.removeTallMembers(site, { dryRun: true });
  assert.equal(dry.members['would be suspended'], 3);
  assert.equal(dry.removed.aboutMe['names a partner/family member and little people'], 1);
  assert.equal(dry.removed.tier.paid, 1);
  assert.equal(dry.members['5\'9" or taller but suspended (left suspended)'], 1);
  assert.equal(dry.queueItems['would close: total'], 1);
  assert.ok(dry.samples.length >= 1 && !('id' in dry.samples[0]));
  assert.equal((await repo.getMember(tall.id))!.status, 'active', 'dry run changes nothing');

  // a member the first version soft-deleted is suspended instead, so signing in can't bring them back
  const earlier = active[5];
  earlier.fields.height = 183; earlier.status = 'deleted'; earlier.deletedReason = 'off_niche'; earlier.deletedAt = '2026-12-12T23:00:00Z';
  const done = await mp.platform.removeTallMembers(site, { dryRun: false, keepPaid: true, keepClose: true });
  assert.equal(done.members.suspended, 1);
  assert.equal(done.members['removed earlier for height: suspended instead'], 1);
  const gone = (await repo.getMember(tall.id))!;
  assert.equal(gone.status, 'suspended'); assert.equal(gone.suspension?.reason, 'niche'); assert.match(gone.suspension!.text, /taller than 5'8"/);
  const back = (await repo.getMember(earlier.id))!;
  assert.equal(back.status, 'suspended'); assert.equal(back.deletedReason, undefined);
  for (const m of [partnerOfLp, paid, edge]) assert.equal((await repo.getMember(m.id))!.status, 'active');
  assert.equal((await repo.getMember(suspended.id))!.status, 'suspended');
});

test('block-countries adds Africa (not South Africa) and China, then suspends members from there', async () => {
  assert.ok(!AFRICA_EXCEPT_ZA.includes('ZA') && AFRICA_EXCEPT_ZA.includes('KE') && AFRICA_EXCEPT_ZA.includes('EG'));
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const repo = mp.sites.get('site_afterh') as MemorySiteRepo;
  const active = repo.d.members.filter((m) => m.status === 'active');
  for (const m of active) { m.country = 'US'; m.network = undefined; }
  const [kenya, china, southAfrica] = active;
  kenya.country = 'KE';
  china.network = { countries: [{ code: 'CN', count: 3, firstAt: '2026-01-01T00:00:00Z', lastAt: new Date().toISOString() } as any] };
  southAfrica.country = 'ZA';

  const dry = await mp.platform.blockCountries(site, { dryRun: true, presets: ['africa', 'china'] });
  assert.ok(dry.added.includes('CN') && dry.added.includes('KE') && !dry.added.includes('ZA'));
  assert.equal(dry.suspendedFrom.KE, 1); assert.equal(dry.suspendedFrom.CN, 1); assert.equal(dry.suspendedFrom.ZA, undefined);
  assert.equal((await mp.platform.resolveSite('afterh')).settings.highRiskCountries, undefined, 'dry run keeps the list');
  assert.equal((await repo.getMember(kenya.id))!.status, 'active');

  await mp.platform.blockCountries(site, { dryRun: false, presets: ['africa', 'china'] });
  assert.equal((await repo.getMember(kenya.id))!.status, 'suspended');
  assert.equal((await repo.getMember(china.id))!.status, 'suspended');
  assert.equal((await repo.getMember(southAfrica.id))!.status, 'active');
  assert.ok((await mp.platform.resolveSite('afterh')).settings.highRiskCountries!.includes('CN'));
});

test("DateALittle: a profile taller than 5'8\" is suspended at once by the hard rule; other sites aren't", async () => {
  const mp = await createMemoryPlatform();
  const dal = await mp.platform.resolveSite('datealittle');
  const afterh = await mp.platform.resolveSite('afterh');
  const base = { gender: 'man' as const, about: 'Love hiking and dogs', displayName: 'Sam' };
  assert.deepEqual(autoSuspendReasons(dal, { ...base, fields: { stature: 'Average height', height: 178 } }).map((h) => h.code), ['too_tall']);
  assert.deepEqual(autoSuspendReasons(dal, { ...base, fields: { stature: 'Average height', height: 176 } }).map((h) => h.code), ['too_tall'], '5\'9"');
  assert.deepEqual(autoSuspendReasons(dal, { ...base, fields: { stature: 'Average height', height: 173 } }).map((h) => h.code), [], '5\'8"');
  assert.deepEqual(autoSuspendReasons(afterh, { ...base, fields: { height: 190 } }), []);
});
