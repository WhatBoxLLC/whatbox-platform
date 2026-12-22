import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createLocalAdminApi, createMemoryPlatform, DEMO_OWNER_EMAIL, groupPlaces, rawValuesFor } from '../src/index';

async function adminFor(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string) {
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(email);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return admin;
}

test('places group by country and state however the state was typed; older records count as US', () => {
  const rows = [
    { country: 'US', region: 'TX', n: 3 }, { country: '', region: 'Texas', n: 2 }, { country: 'us', region: 'tx', n: 1 },
    { country: 'US', region: '', n: 4 }, { country: 'CA', region: 'Ontario', n: 2 }, { country: 'DE', region: 'Berlin', n: 1 },
  ];
  const p = groupPlaces(rows);
  assert.equal(p.total, 13);
  assert.deepEqual(p.countries.map((c) => [c.code, c.n]), [['US', 10], ['CA', 2], ['DE', 1]]);
  const us = p.countries[0];
  // "No state given" goes last even though it is the biggest
  assert.deepEqual(us.regions.map((r) => [r.key, r.name, r.n]), [['TX', 'Texas', 6], ['', 'No state or region given', 4]]);
  assert.deepEqual(p.countries[1].regions[0], { key: 'ON', name: 'Ontario', n: 2 });
  const tx = rawValuesFor(rows, 'US', 'TX');
  assert.deepEqual(tx.countries.sort(), ['', 'US', 'us']);
  assert.deepEqual(tx.regions!.sort(), ['TX', 'Texas', 'tx']);
  assert.equal(rawValuesFor(rows, 'US').regions, undefined);
});

test('Total members by place: counts, member lists with paging, deleted left out, owners only on their sites', async () => {
  const mp = await createMemoryPlatform();
  const repo = mp.sites.get('site_hfriends')!;
  const base = repo.d.members[0];
  repo.d.members = [];
  const add = (id: string, country: string | undefined, region: string, extra: object = {}) =>
    repo.d.members.push({ ...base, id, country, region, lastActiveAt: new Date(Date.UTC(2026, 11, 1) + repo.d.members.length * 3_600_000).toISOString(), ...extra });
  for (let i = 0; i < 55; i++) add('m_tx_' + i, 'US', i % 2 ? 'TX' : 'Texas');
  add('m_old', undefined, 'TX');
  add('m_ok', 'US', 'OK');
  add('m_on', 'CA', 'ON');
  add('m_gone', 'US', 'TX', { status: 'deleted' });
  add('m_susp', 'US', 'TX', { status: 'suspended' });

  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const p = await owner.memberPlaces('site_hfriends');
  assert.equal(p.total, 59);
  assert.equal(p.total, (await owner.dashboard('site_hfriends', 7)).members); // same number as the tile
  const us = p.countries.find((c) => c.code === 'US')!;
  assert.equal(us.n, 58);
  assert.deepEqual(us.regions.map((r) => [r.key, r.n]), [['TX', 57], ['OK', 1]]);

  const first = await owner.memberPlaceList('site_hfriends', 'US', 'TX');
  assert.equal(first.label, 'Texas, USA');
  assert.equal(first.total, 57);
  assert.equal(first.people.length, 50);
  assert.equal(first.people[0].id, 'm_susp'); // last active first
  assert.ok(first.people.every((x) => x.id !== 'm_gone'));
  const second = await owner.memberPlaceList('site_hfriends', 'US', 'TX', 2);
  assert.equal(second.people.length, 7);
  assert.ok(first.people.some((x) => x.id === 'm_old'));
  assert.equal(second.people.at(-1)!.id, 'm_tx_0'); // least recently active last
  assert.equal((await owner.memberPlaceList('site_hfriends', 'US')).total, 58);
  assert.equal((await owner.memberPlaceList('site_hfriends', 'CA', 'ON')).label, 'Ontario, Canada');
  assert.equal((await owner.memberPlaceList('site_hfriends', 'FR')).total, 0);
  await assert.rejects(owner.memberPlaceList('site_hfriends', 'not a country'), (e: ApiError) => e.code === 'bad_place');

  await mp.control.saveAdmin({ id: 'adm_other', email: 'other@example.com', name: 'Other', role: 'owner', accountId: 'acct_whatbox', siteIds: ['site_datealittle'] });
  const other = await adminFor(mp, 'other@example.com');
  await assert.rejects(other.memberPlaces('site_hfriends'), (e: ApiError) => e.status === 403);
  await assert.rejects(other.memberPlaceList('site_hfriends', 'US', 'TX'), (e: ApiError) => e.status === 403);
});
