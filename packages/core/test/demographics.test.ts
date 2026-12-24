import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, countDemographics, createLocalAdminApi, createMemoryPlatform, DEMO_OWNER_EMAIL, medianAge, mergeDemographics, type DemographicGroup, type Demographics } from '../src/index';

async function adminFor(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string) {
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(email);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return admin;
}
const group = (d: Demographics, key: string) => d.groups.find((g) => g.key === key) as DemographicGroup;
const n = (d: Demographics, key: string, bar: string) => group(d, key).bars.find((b) => b.key === bar)?.n ?? 0;

async function setup() {
  const mp = await createMemoryPlatform();
  const repo = mp.sites.get('site_afterh')!;
  const { partner: _p, kind: _k, seekingCouples: _s, imported: _i, ...base } = repo.d.members[0];
  repo.d.members = [];
  const year = new Date().getUTCFullYear();
  const add = (id: string, extra: object = {}) => repo.d.members.push({
    ...base, id, displayName: id, profileComplete: true, status: 'active', gender: 'woman', seeking: ['man'], birthYear: year - 40, fields: {}, lastActiveAt: new Date().toISOString(), ...extra,
  });
  return { mp, add, year, owner: await adminFor(mp, DEMO_OWNER_EMAIL) };
}

test('gender, age and profile answers are counted, and each bar lists exactly its members', async () => {
  const { add, year, owner } = await setup();
  add('w1', { birthYear: year - 24, fields: { kids: 'No kids', hsv_status: ['HSV-1', 'HSV-2'] } });
  add('w2', { birthYear: year - 25, fields: { kids: 'None', hsv_status: 'Both' } }); // older wordings
  add('m1', { gender: 'man', seeking: ['woman', 'nonbinary'], birthYear: year - 65, fields: { kids: 'Two cats', height: 180 } });
  add('m_susp', { gender: 'man', status: 'suspended' });
  add('m_gone', { gender: 'man', status: 'deleted' });
  add('m_quiet', { gender: 'man', lastActiveAt: new Date(Date.now() - 45 * 86_400_000).toISOString() });

  const d = await owner.demographics('site_afterh', 'current');
  assert.equal(d.total, 4);
  assert.deepEqual([n(d, 'gender', 'woman'), n(d, 'gender', 'man')], [2, 2]);
  assert.deepEqual(['18-24', '25-34', '35-44', '65+'].map((k) => n(d, 'age', k)), [1, 1, 1, 1]);
  assert.equal(n(d, 'age_gender', '65+|man'), 1);
  assert.equal(n(d, 'seeking', 'nonbinary'), 1);
  assert.deepEqual([n(d, 'f:kids', 'No kids'), n(d, 'f:kids', '~older'), group(d, 'f:kids').answered, group(d, 'f:kids').missing], [2, 1, 3, 1]);
  assert.deepEqual([n(d, 'f:hsv_status', 'HSV-1'), n(d, 'f:hsv_status', 'HSV-2'), group(d, 'f:hsv_status').answered], [2, 2, 2]);
  assert.equal(n(d, 'f:height', '66'), 1); // 180 cm is 5'11"
  assert.equal((await owner.demographics('site_afterh', 'active30')).total, 3);
  const all = await owner.demographics('site_afterh', 'all');
  assert.equal(all.total, 5);
  assert.equal(all.total, (await owner.dashboard('site_afterh', 7)).members); // same number as the tile

  for (const g of d.groups) {
    for (const b of [...g.bars, { key: '', label: '', n: g.missing }]) {
      const list = await owner.demographicList('site_afterh', 'current', g.key, b.key);
      assert.equal(list.total, b.n, `${g.key} / ${b.key}`);
    }
  }
  assert.deepEqual((await owner.demographicList('site_afterh', 'current', 'f:kids', '~older')).people.map((p) => p.id), ['m1']);
  await assert.rejects(owner.demographicList('site_afterh', 'current', 'f:nope', 'x'), (e: ApiError) => e.code === 'bad_group');
  await assert.rejects(owner.demographics('site_afterh', 'everyone' as never), (e: ApiError) => e.code === 'bad_who');
});

test('stand-in basics on unfinished accounts are not counted as real answers', async () => {
  const { add, year, owner } = await setup();
  add('new', { profileComplete: false, displayName: '', birthYear: year - 30 }); // signed up, never filled anything in
  add('old_gap', { profileComplete: false, gender: 'man', birthYear: year - 30, imported: { sources: ['x'], at: `${year}-01-05T00:00:00Z` } }); // no birth date on the old site
  add('old_ok', { profileComplete: false, gender: 'man', birthYear: year - 52, imported: { sources: ['x'], at: `${year}-01-05T00:00:00Z` } }); // only missing an answer
  const d = await owner.demographics('site_afterh', 'current');
  assert.deepEqual([n(d, 'gender', 'woman'), n(d, 'gender', 'man'), group(d, 'gender').missing], [0, 2, 1]);
  assert.deepEqual([group(d, 'age').answered, group(d, 'age').missing, d.complete], [1, 2, 0]);
  assert.equal(medianAge(d.ages), 52);
});

test('couples count once under each partner; long lists page', async () => {
  const { add, year, owner } = await setup();
  add('mf', { kind: 'couple', partner: { gender: 'man', birthYear: year - 41, fields: { smoking: 'Never' } }, fields: { smoking: 'Never' } });
  for (let i = 0; i < 55; i++) add('w' + i);
  const d = await owner.demographics('site_afterh', 'current');
  assert.equal(d.couples, 1);
  assert.deepEqual([n(d, 'gender', 'woman'), n(d, 'gender', 'man'), group(d, 'gender').answered], [56, 1, 56]);
  assert.equal(n(d, 'age', '35-44'), 56); // both partners in one age group: one profile
  assert.equal(n(d, 'f:smoking', 'Never'), 1);
  assert.equal(n(d, 'kind', 'mf'), 1);
  const second = await owner.demographicList('site_afterh', 'current', 'gender', 'woman', 2);
  assert.deepEqual([second.total, second.people.length], [56, 6]);
});

test('All sites adds up counts, keeps scales in order, and owners only see their own sites', async () => {
  const mp = await createMemoryPlatform();
  const site = (options: string[]) => ({ settings: {} as never, fields: [{ key: 'q', label: 'Q', type: 'select' as const, options, order: 1 }] });
  const row = (q: string) => ({ id: q, gender: 'man' as const, birthYear: 1980, seeking: [], fields: { q }, profileComplete: true, displayName: 'x' });
  const now = new Date();
  const m = mergeDemographics([
    countDemographics(site(['Low', 'High']), [row('Low'), row('High')], 'current', now),
    countDemographics(site(['Low', 'Middle', 'High']), [row('Low'), row('Middle'), row('High')], 'current', now),
  ]);
  assert.equal(m.total, 5);
  assert.deepEqual(group(m, 'f:q').bars.map((b) => [b.key, b.n]), [['Low', 2], ['Middle', 1], ['High', 2]]);

  await mp.control.saveAdmin({ id: 'adm_other', email: 'other@example.com', name: 'Other', role: 'owner', accountId: 'acct_whatbox', siteIds: ['site_datealittle'] });
  const other = await adminFor(mp, 'other@example.com');
  await assert.rejects(other.demographics('site_hfriends', 'current'), (e: ApiError) => e.status === 403);
  await assert.rejects(other.demographicList('site_hfriends', 'current', 'gender', 'man'), (e: ApiError) => e.status === 403);
});
