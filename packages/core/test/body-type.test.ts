import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BODY_TYPE_KEY, BODY_TYPE_OPTIONS, createLocalMemberApi, createMemoryPlatform, normalizeFieldValue, seedSites, upgradeSiteFields, type Site,
} from '../src/index';

const def = (s: Site, key: string) => s.fields.find((f) => f.key === key);

test('mainstream sites ask Body type right after Height: optional, one answer, a filter, on the profile', () => {
  for (const s of seedSites(new Date())) {
    const f = def(s, BODY_TYPE_KEY)!;
    assert.ok(f, s.slug);
    if (s.slug === 'swingandscore') continue; // its own per-partner list
    assert.equal(f.label, 'Body type');
    assert.equal(f.type, 'select');
    assert.deepEqual(f.options, BODY_TYPE_OPTIONS);
    assert.ok(f.filterable && f.showOnProfile && !f.required);
    const height = def(s, 'height')!;
    assert.ok(f.order > height.order && !s.fields.some((x) => x.order > height.order && x.order < f.order), `${s.slug}: right after Height`);
    assert.equal(!!f.perPerson, !!height.perPerson, 'AfterH couples answer it each, like Height');
  }
  assert.ok(!BODY_TYPE_OPTIONS.some((o) => /chubby|overweight|large|fat/i.test(o)), 'kind wording');
});

test('older sites get it once; an admin who deletes it keeps it deleted', () => {
  for (const slug of ['afterh', 'hfriends', 'datealittle', 'player2dating']) {
    const s = structuredClone(seedSites(new Date()).find((x) => x.slug === slug)!);
    s.fields = s.fields.filter((f) => f.key !== BODY_TYPE_KEY);
    s.upgrades = (s.upgrades ?? []).filter((u) => u !== 'body-type-v1');
    assert.equal(upgradeSiteFields(s), true);
    const f = def(s, BODY_TYPE_KEY)!;
    const height = def(s, 'height')!;
    assert.ok(f && f.order > height.order && !s.fields.some((x) => x.order > height.order && x.order < f.order), slug);
    assert.equal(!!f.perPerson, !!height.perPerson);
    s.fields = s.fields.filter((x) => x.key !== BODY_TYPE_KEY);
    assert.equal(upgradeSiteFields(s), false);
    assert.equal(def(s, BODY_TYPE_KEY), undefined);
  }
  const sw = structuredClone(seedSites(new Date()).find((x) => x.slug === 'swingandscore')!);
  const before = structuredClone(def(sw, BODY_TYPE_KEY));
  upgradeSiteFields(sw);
  assert.deepEqual(def(sw, BODY_TYPE_KEY), before, 'SwingAndScore keeps its own list');
});

test('an old "Large" reads as Plus-size; SwingAndScore\'s own words are left alone', () => {
  const [afterh] = seedSites(new Date());
  assert.equal(normalizeFieldValue(def(afterh, BODY_TYPE_KEY)!, 'Large'), 'Plus-size');
  assert.equal(normalizeFieldValue(def(afterh, BODY_TYPE_KEY)!, 'Thick'), 'Thick');
  const sw = seedSites(new Date()).find((x) => x.slug === 'swingandscore')!;
  assert.equal(normalizeFieldValue(def(sw, BODY_TYPE_KEY)!, 'Large'), 'Large');
});

test('members pick a body type, it shows on their profile, and Browse filters by it', async () => {
  const year = new Date().getUTCFullYear();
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
  const curvy = await join('curvy@example.com', { [BODY_TYPE_KEY]: 'Curvy' });
  await join('plus@example.com', { [BODY_TYPE_KEY]: 'Plus-size' });
  await join('skipped@example.com', {});
  const mine = new Set(['curvy', 'plus', 'skipped']);
  const names = async (fields: Record<string, string[]>) =>
    (await me.search({ fields, everyone: true, pageSize: 48, withinMiles: null })).people.map((p) => p.displayName).filter((n) => mine.has(n)).sort();
  assert.deepEqual(await names({ [BODY_TYPE_KEY]: ['Curvy', 'Thick'] }), ['curvy']);
  assert.deepEqual(await names({ [BODY_TYPE_KEY]: ['Plus-size'] }), ['plus']);
  assert.deepEqual(await names({}), ['curvy', 'plus', 'skipped'], 'optional: skipping it is fine');
  const id = (await me.search({ fields: {}, everyone: true, pageSize: 48, withinMiles: null })).people.find((p) => p.displayName === 'curvy')!.id;
  const prof = await me.profile(id);
  assert.ok(prof.details.some((d) => d.label === 'Body type' && d.value === 'Curvy'));
  await assert.rejects(curvy.updateMe({ fields: { hsv_status: ['HSV-2'], [BODY_TYPE_KEY]: 'Chubby' } }));
});
