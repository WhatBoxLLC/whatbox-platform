// Required profile items checked at sign-in (Jeff, Dec 6 2026): anything required that's missing or no longer valid
// stops the member on the "Quick update" screen, and the server refuses member actions until it's fixed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, requiredGaps } from '../src';

async function member(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string) {
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', email);
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  await api.updateMe({ displayName: email.split('@')[0], birthYear: 1990, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] }, about: 'Coffee first, then a long walk with the dog.' });
  return { api, id: (await api.me()).member.id };
}

test('the check covers About me length, basics, required questions and answers that are no longer a choice', () => {
  const site = { fields: [{ key: 'q', label: 'Question', type: 'select' as const, options: ['A', 'B'], required: true, order: 1 }] };
  const base = { displayName: 'Jo', fields: { q: 'A' }, gender: 'woman' as const, birthYear: 1990, city: 'Denver', seeking: ['man' as const] };
  assert.deepEqual(requiredGaps(site, { ...base, about: 'Long enough to count as an About me.' }), []);
  const short = requiredGaps(site, { ...base, about: 'Hi there' });
  assert.equal(short[0].key, 'about');
  assert.match(short[0].problem!, /At least 25 characters\. Yours has 8/);
  assert.deepEqual(requiredGaps(site, { ...base, about: '', fields: {}, gender: undefined as any, birthYear: 0, city: '', seeking: [] }).map((g) => g.key),
    ['about', 'gender', 'birthYear', 'location', 'seeking', 'q']);
  const gone = requiredGaps(site, { ...base, about: 'Long enough to count as an About me.', fields: { q: 'C' } });
  assert.equal(gone[0].key, 'q');
  assert.match(gone[0].problem!, /no longer one of the choices/);
});

test('a short About me stops the member until fixed; the server refuses too; the report counts them', async () => {
  const mp = await createMemoryPlatform();
  const site = await (mp.platform as any).resolveSite('afterh');
  const repo = await (mp.platform as any).repo(site);
  const { api, id } = await member(mp, 'short@example.com');
  assert.deepEqual((await api.me()).completion.missingRequired, []);
  await api.discover();

  // like an imported member whose old About me was short
  await repo.saveMember({ ...(await repo.getMember(id)), about: 'Hello' });
  assert.deepEqual((await api.me()).completion.missingRequired.map((i) => i.key), ['about']);
  await assert.rejects(api.discover(), /update your profile first: About me/);
  await assert.rejects(api.updateMe({ about: 'Still short' }), /at least 25 characters/);

  const report = await (mp.platform as any).profileGapsReport(site);
  assert.equal(report.wouldBeStopped, 1);
  assert.equal(report.byReason['About me under 25 characters'], 1);

  const fixed = await api.updateMe({ about: 'Hello again, now with a proper About me.' });
  assert.deepEqual(fixed.completion.missingRequired, []);
  await api.discover();
});

test('a new required question or a removed choice stops members at sign-in, and answering clears it', async () => {
  const mp = await createMemoryPlatform();
  const { api } = await member(mp, 'quinn@example.com');
  const adm = createLocalAdminApi(mp.platform);
  const st = await adm.start(DEMO_OWNER_EMAIL);
  adm.setToken((await adm.verify(st.challengeId, st.devCode!)).token);
  await adm.saveField('site_afterh', { key: 'smokes', label: 'Smoking', type: 'select', options: ['No', 'Yes'], required: true, order: 50 });
  assert.deepEqual((await api.me()).completion.missingRequired.map((i) => i.key), ['smokes']);
  await assert.rejects(api.discover(), /Smoking/);
  await api.updateMe({ fields: { smokes: 'Yes' } });
  await api.discover();
  // the admin renames a choice: the old answer no longer counts
  await adm.saveField('site_afterh', { key: 'smokes', label: 'Smoking', type: 'select', options: ['No', 'Sometimes'], required: true, order: 50 });
  const gap = (await api.me()).completion.missingRequired[0];
  assert.equal(gap.key, 'smokes');
  assert.match(gap.problem!, /"Yes" is no longer one of the choices/);
  const done = await api.updateMe({ fields: { smokes: 'Sometimes' } });
  assert.deepEqual(done.completion.missingRequired, []);
});
