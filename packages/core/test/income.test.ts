import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalMemberApi, createMemoryPlatform, INCOME_KEY, INCOME_OPTIONS, seedSites, upgradeSiteFields, type Site } from '../src/index';

const def = (s: Site, key: string) => s.fields.find((f) => f.key === key);
const MAINSTREAM = ['afterh', 'hfriends', 'datealittle', 'player2dating'];

test('mainstream sites ask Income after Education: optional, one answer, a free filter, on the profile', () => {
  for (const s of seedSites(new Date())) {
    const f = def(s, INCOME_KEY);
    if (!MAINSTREAM.includes(s.slug)) { assert.equal(f, undefined, s.slug); continue; }
    assert.ok(f, s.slug);
    assert.equal(f.type, 'select');
    assert.deepEqual(f.options, INCOME_OPTIONS);
    assert.ok(f.options!.includes('Prefer not to say'));
    assert.ok(f.filterable && f.showOnProfile && !f.required);
    assert.ok(f.order > def(s, 'education')!.order);
    assert.equal(!!f.perPerson, !!def(s, 'height')!.perPerson, 'AfterH couples answer it each, like Height');
  }
});

test('older sites get it once; an admin who deletes it keeps it deleted', () => {
  for (const slug of MAINSTREAM) {
    const s = structuredClone(seedSites(new Date()).find((x) => x.slug === slug)!);
    s.fields = s.fields.filter((f) => f.key !== INCOME_KEY);
    s.upgrades = (s.upgrades ?? []).filter((u) => u !== 'income-v1');
    assert.equal(upgradeSiteFields(s), true);
    const f = def(s, INCOME_KEY)!;
    assert.ok(f && f.order > def(s, 'education_wanted')!.order, slug);
    assert.equal(!!f.perPerson, !!def(s, 'height')!.perPerson);
    s.fields = s.fields.filter((x) => x.key !== INCOME_KEY);
    assert.equal(upgradeSiteFields(s), false);
    assert.equal(def(s, INCOME_KEY), undefined);
  }
});

test('a free member filters Browse by income, hidden incomes included; shown on the profile only if the member chooses', async () => {
  const year = new Date().getUTCFullYear();
  const mp = await createMemoryPlatform();
  const join = async (email: string, gender: 'woman' | 'man', fields: Record<string, string>) => {
    const m = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const st = await m.startVerification('email', email);
    m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
    await m.updateMe({
      about: 'Easygoing, kind and always up for a good chat.', displayName: email.split('@')[0], birthYear: year - 45,
      gender, seeking: [gender === 'woman' ? 'man' : 'woman'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-2'], ...fields },
    });
    return m;
  };
  const beckah = await join('beckah@example.com', 'woman', {});
  const hundred = await join('hundred@example.com', 'man', { [INCOME_KEY]: '$100,000 to $150,000' });
  await join('forty@example.com', 'man', { [INCOME_KEY]: '$25,000 to $50,000' });
  await join('quiet@example.com', 'man', { [INCOME_KEY]: 'Prefer not to say' });
  await join('skipped@example.com', 'man', {});
  const mine = new Set(['hundred', 'forty', 'quiet', 'skipped']);
  const names = async (fields: Record<string, string[]>) =>
    (await beckah.search({ fields, everyone: true, pageSize: 48, withinMiles: null })).people.map((p) => p.displayName).filter((n) => mine.has(n)).sort();
  assert.deepEqual(await names({ [INCOME_KEY]: ['$75,000 to $100,000', '$100,000 to $150,000', '$150,000 to $250,000', '$250,000 or more'] }), ['hundred']);
  assert.deepEqual(await names({}), ['forty', 'hundred', 'quiet', 'skipped']);
  const id = (await beckah.search({ fields: {}, everyone: true, pageSize: 48, withinMiles: null })).people.find((p) => p.displayName === 'hundred')!.id;
  const shown = () => beckah.profile(id).then((p) => p.details.some((d) => d.key === INCOME_KEY));
  assert.equal(await shown(), false, 'private by default');
  assert.ok(!(await beckah.discover()).some((c) => c.id === id && c.facts.includes('$100,000 to $150,000')), 'not on Discover cards either');
  await hundred.updateMe({ showIncome: true });
  assert.ok((await beckah.profile(id)).details.some((d) => d.label === 'Income (US$ a year)' && d.value === '$100,000 to $150,000'));
  await hundred.updateMe({ showIncome: false });
  assert.equal(await shown(), false);
  assert.ok(!(await hundred.previewProfile()).details.some((d) => d.key === INCOME_KEY), 'their own preview matches what others see');
});
