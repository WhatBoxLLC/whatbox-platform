import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ANY_EDUCATION, createLocalMemberApi, createMemoryPlatform, EDUCATION_KEY, EDUCATION_OPTIONS, EDUCATION_WANTED_KEY, EDUCATION_WANTED_OPTIONS,
  KIDS_PLANS_KEY, seedSites, startingEducationFilter, upgradeSiteFields, type Site,
} from '../src/index';

const def = (s: Site, key: string) => s.fields.find((f) => f.key === key);
const year = new Date().getUTCFullYear();

test('mainstream sites ask Education (a filter) and Education I\'d like in a partner (pick several), both optional', () => {
  for (const s of seedSites(new Date())) {
    const f = def(s, EDUCATION_KEY);
    const w = def(s, EDUCATION_WANTED_KEY);
    if (s.slug === 'swingandscore') { assert.ok(!f && !w); continue; }
    assert.ok(f && w, s.slug);
    assert.equal(f.type, 'select');
    assert.deepEqual(f.options, EDUCATION_OPTIONS);
    assert.ok(f.filterable && f.showOnProfile && !f.required);
    assert.equal(w.type, 'multiselect');
    assert.equal(w.label, "Education I'd like in a partner");
    assert.deepEqual(w.options, EDUCATION_WANTED_OPTIONS);
    assert.deepEqual(w.exclusive, [ANY_EDUCATION]);
    assert.ok(w.showOnProfile && !w.required && w.order > f.order);
    assert.equal(!!f.perPerson, !!def(s, 'height')!.perPerson, 'AfterH couples answer it each');
    assert.ok(!w.perPerson);
  }
});

test('older sites get them once, after Plans for kids; an admin who deletes them keeps them deleted', () => {
  const s = structuredClone(seedSites(new Date()).find((x) => x.slug === 'hfriends')!);
  s.fields = s.fields.filter((f) => f.key !== EDUCATION_KEY && f.key !== EDUCATION_WANTED_KEY);
  s.upgrades = (s.upgrades ?? []).filter((u) => u !== 'education-v1');
  assert.equal(upgradeSiteFields(s), true);
  const plans = def(s, KIDS_PLANS_KEY)!;
  const f = def(s, EDUCATION_KEY)!;
  const w = def(s, EDUCATION_WANTED_KEY)!;
  assert.ok(plans.order < f.order && f.order < w.order);
  assert.ok(!s.fields.some((x) => x.order > plans.order && x.order < f.order), 'right after Plans for kids');
  s.fields = s.fields.filter((x) => x.key !== EDUCATION_WANTED_KEY);
  assert.equal(upgradeSiteFields(s), false);
  assert.equal(def(s, EDUCATION_WANTED_KEY), undefined);
});

test('Browse starts from the education they\'d like; "Doesn\'t matter" starts empty', () => {
  const [site] = seedSites(new Date());
  assert.deepEqual(startingEducationFilter(site, { [EDUCATION_WANTED_KEY]: ["Bachelor's degree", 'Doctorate'] }), ["Bachelor's degree", 'Doctorate']);
  assert.deepEqual(startingEducationFilter(site, { [EDUCATION_WANTED_KEY]: [ANY_EDUCATION] }), []);
  assert.deepEqual(startingEducationFilter(site, {}), []);
  assert.deepEqual(startingEducationFilter({ fields: site.fields.filter((f) => f.key !== EDUCATION_KEY) }, { [EDUCATION_WANTED_KEY]: ['Doctorate'] }), []);
});

test('Browse filters on Education and Plans for kids; the partner wish shows on the profile', async () => {
  const mp = await createMemoryPlatform();
  const join = async (email: string, fields: Record<string, string | string[]>) => {
    const m = createLocalMemberApi(mp.platform, 'hfriends', 'web');
    const st = await m.startVerification('email', email);
    m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
    await m.updateMe({
      about: 'Easygoing, kind and always up for a good chat.', displayName: email.split('@')[0], birthYear: year - 40,
      gender: 'woman', seeking: ['woman'], location: { country: 'US', postal: '80202' }, fields: { accessibility: ['Wheelchair user'], ...fields },
    });
    return m;
  };
  const me = await join('me@example.com', {});
  const grad = await join('grad@example.com', { [EDUCATION_KEY]: 'Graduate degree', [KIDS_PLANS_KEY]: "Don't want my own, yours are welcome", [EDUCATION_WANTED_KEY]: ["Bachelor's degree", 'Graduate degree'] });
  await join('trade@example.com', { [EDUCATION_KEY]: 'Trade or technical school', [KIDS_PLANS_KEY]: 'Want kids' });
  const mine = new Set(['grad', 'trade']);
  const names = async (fields: Record<string, string[]>) =>
    (await me.search({ fields, everyone: true, pageSize: 48, withinMiles: null })).people.map((p) => p.displayName).filter((n) => mine.has(n)).sort();
  assert.deepEqual(await names({ [EDUCATION_KEY]: ['Graduate degree', 'Doctorate'] }), ['grad']);
  assert.deepEqual(await names({ [KIDS_PLANS_KEY]: ['Want kids', 'Open to kids'] }), ['trade']);
  const gradId = (await grad.me()).member.id;
  const prof = await me.profile(gradId);
  const shown = prof.details.find((d) => d.key === EDUCATION_WANTED_KEY);
  assert.ok(shown, 'shown on the profile');
});
