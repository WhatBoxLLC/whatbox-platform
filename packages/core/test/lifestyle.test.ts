import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalMemberApi, createMemoryPlatform, FRIENDLY_420_KEY, FRIENDLY_420_OPTIONS, KIDS_ANSWERS_MARK, KIDS_KEY, KIDS_OPTIONS,
  MemorySiteRepo, normalizeFieldValue, seedSite, seedSites, SMOKING_KEY, upgradeMemberAnswers, upgradeSiteFields, type Site,
} from '../src/index';

const year = new Date().getUTCFullYear();
const def = (s: Site, key: string) => s.fields.find((f) => f.key === key);

/** A site as stored before Dec 12 2026: the old kids list, no Vaping, no 420 question. */
function oldSite(slug: string): Site {
  const s = structuredClone(seedSites(new Date()).find((x) => x.slug === slug)!);
  s.fields = s.fields.filter((f) => f.key !== FRIENDLY_420_KEY);
  const kids = def(s, KIDS_KEY);
  if (kids) kids.options = ['None', 'None, open to it', 'Have kids', 'Have kids, want more', 'Prefer not to say'];
  def(s, SMOKING_KEY)!.options = ['Never', 'Sometimes', 'Regularly'];
  s.upgrades = (s.upgrades ?? []).filter((u) => u !== 'lifestyle-v1');
  return s;
}

test('every site: new kids list, Vaping under Smoking, and an optional 420 Friendly filter', () => {
  for (const s of seedSites(new Date())) {
    const smoking = def(s, SMOKING_KEY)!;
    assert.ok(smoking.options!.includes('Vaping'), s.slug);
    const f = def(s, FRIENDLY_420_KEY)!;
    assert.ok(f, `${s.slug} asks 420 Friendly`);
    assert.equal(f.label, '420 Friendly');
    assert.deepEqual(f.options, FRIENDLY_420_OPTIONS);
    assert.ok(f.filterable && f.showOnProfile && !f.required);
    assert.ok(f.order > smoking.order, 'right after Smoking');
    assert.equal(!!f.perPerson, !!smoking.perPerson, 'couples answer it each, like Smoking');
    const kids = def(s, KIDS_KEY);
    if (s.slug !== 'swingandscore') assert.deepEqual(kids?.options, KIDS_OPTIONS);
  }
  assert.ok(KIDS_OPTIONS.includes('Adult children') && KIDS_OPTIONS.includes('Have kids part-time'));
});

test('older sites are upgraded once, keep admin extras, and later admin edits stick', () => {
  const s = oldSite('afterh');
  def(s, KIDS_KEY)!.options!.push('Grandkids');
  assert.equal(upgradeSiteFields(s), true);
  assert.deepEqual(def(s, KIDS_KEY)!.options, [...KIDS_OPTIONS, 'Grandkids']);
  assert.ok(!def(s, KIDS_KEY)!.options!.includes('Have kids'), 'retired wording dropped');
  assert.deepEqual(def(s, SMOKING_KEY)!.options, ['Never', 'Sometimes', 'Regularly', 'Vaping']);
  assert.ok(def(s, FRIENDLY_420_KEY));
  // The admin deletes 420 Friendly: not added back.
  s.fields = s.fields.filter((f) => f.key !== FRIENDLY_420_KEY);
  assert.equal(upgradeSiteFields(s), false);
  assert.equal(def(s, FRIENDLY_420_KEY), undefined);

  const sw = oldSite('swingandscore');
  assert.equal(upgradeSiteFields(sw), true);
  assert.equal(def(sw, FRIENDLY_420_KEY)!.perPerson, true);
});

test('an old "Have kids" answer reads as "Have kids full-time"', () => {
  const kids = def(seedSites(new Date())[0], KIDS_KEY)!;
  assert.equal(normalizeFieldValue(kids, 'Have kids'), 'Have kids full-time');
  assert.equal(normalizeFieldValue(kids, 'Adult children'), 'Adult children');
});

test('kids answers move to the new list once; unanswered becomes None', async () => {
  const site = oldSite('hfriends');
  upgradeSiteFields(site);
  const seed = seedSite(site, new Date());
  const [a, b, c, d] = seed.members;
  a.fields = { ...a.fields, [KIDS_KEY]: 'Have kids' };
  b.fields = { ...b.fields, [KIDS_KEY]: 'Have kids, want more' };
  const { [KIDS_KEY]: _, ...rest } = c.fields; c.fields = rest;
  d.fields = { ...d.fields, [KIDS_KEY]: 'Prefer not to say' };
  const repo = new MemorySiteRepo({ members: seed.members });
  const moved = await upgradeMemberAnswers(site, repo, 2); // small batches: paging must still reach everyone
  assert.ok(moved >= 2);
  const kidsOf = async (id: string) => (await repo.getMember(id))!.fields[KIDS_KEY];
  assert.equal(await kidsOf(a.id), 'Have kids full-time');
  assert.equal(await kidsOf(b.id), 'Have kids, want more');
  assert.equal(await kidsOf(c.id), 'None');
  assert.equal(await kidsOf(d.id), 'Prefer not to say');
  for (const m of (await repo.listAllMembers(1000, 0)).rows) assert.ok(KIDS_OPTIONS.includes(m.fields[KIDS_KEY] as string), m.id);
  assert.ok(site.upgrades!.includes(KIDS_ANSWERS_MARK));

  // Later, a member who skips the question stays unanswered.
  const later = { ...c, id: 'mem_later', fields: {} };
  await repo.saveMember(later);
  assert.equal(await upgradeMemberAnswers(site, repo), 0);
  assert.equal(await kidsOf('mem_later'), undefined);
});

test('Browse filters on 420 Friendly and the new kids choices', async () => {
  const mp = await createMemoryPlatform();
  const join = async (email: string, fields: Record<string, string>) => {
    const m = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const st = await m.startVerification('email', email);
    m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
    await m.updateMe({
      about: 'Easygoing, kind and always up for a good chat.', displayName: email.split('@')[0], birthYear: year - 45,
      gender: 'woman', seeking: ['woman'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-2'], ...fields },
    });
    return m;
  };
  const me = await join('me@example.com', {});
  await join('joiner@example.com', { [FRIENDLY_420_KEY]: "Yes - I'll join you", [KIDS_KEY]: 'Adult children', [SMOKING_KEY]: 'Vaping' });
  await join('nope@example.com', { [FRIENDLY_420_KEY]: 'No', [KIDS_KEY]: 'Have kids part-time' });
  const mine = new Set(['joiner', 'nope']);
  const names = async (fields: Record<string, string[]>) =>
    (await me.search({ fields, everyone: true, pageSize: 48, withinMiles: null })).people.map((p) => p.displayName).filter((n) => mine.has(n)).sort();
  assert.deepEqual(await names({ [FRIENDLY_420_KEY]: ["Yes - I don't partake", "Yes - I'll join you"] }), ['joiner']);
  assert.deepEqual(await names({ [KIDS_KEY]: ['Have kids part-time', 'Have kids full-time'] }), ['nope']);
  assert.deepEqual(await names({ [SMOKING_KEY]: ['Vaping'] }), ['joiner']);
});
