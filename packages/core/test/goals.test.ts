import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, GOAL_KEY, MARITAL_KEY, profileCompletion, normalizeFieldValue, seedSites, SITE_GOALS, upgradeSiteFields, type Site,
} from '../src/index';

type MP = Awaited<ReturnType<typeof createMemoryPlatform>>;
const year = new Date().getUTCFullYear();
const goalDef = (s: Site) => s.fields.find((f) => f.key === GOAL_KEY);

/** A site record as it was stored before "Here for": a single-select "Relationship goal". */
function oldSite(slug: string): Site {
  const s = structuredClone(seedSites(new Date()).find((x) => x.slug === slug)!);
  s.fields = s.fields.filter((f) => f.key !== MARITAL_KEY);
  if (slug === 'swingandscore') s.fields = s.fields.filter((f) => f.key !== GOAL_KEY);
  else Object.assign(goalDef(s)!, { label: 'Relationship goal', type: 'select', options: ['Long-term', 'Dating', 'Friendship', 'Not sure yet'] });
  return s;
}

test('every site gets its own "Here for" list, multi-select and a Browse filter', () => {
  for (const s of seedSites(new Date())) {
    const d = goalDef(s);
    assert.ok(d, `${s.slug} has a goal field`);
    assert.equal(d!.label, 'Here for');
    assert.equal(d!.type, 'multiselect');
    assert.ok(d!.filterable && d!.showOnProfile && !d!.required);
    assert.deepEqual(d!.options, SITE_GOALS[s.slug]);
  }
  assert.ok(SITE_GOALS.player2dating.includes('Gaming partner'));
  assert.ok(SITE_GOALS.afterh.includes('Marriage') && SITE_GOALS.afterh.includes('Life partner'));
  for (const s of seedSites(new Date())) {
    const ms = s.fields.find((f) => f.key === MARITAL_KEY);
    if (s.slug === 'swingandscore') assert.equal(ms, undefined);
    else assert.deepEqual(ms?.options, ['Single', 'Divorced', 'Separated', 'Widowed', 'Married']);
  }
  assert.ok(SITE_GOALS.swingandscore.includes('Full swap'));
});

test('older sites are upgraded once, keep old answers and admin extras, and later admin edits stick', () => {
  const s = oldSite('afterh');
  goalDef(s)!.options!.push('Pen pals');
  assert.equal(upgradeSiteFields(s), true);
  const d = goalDef(s)!;
  assert.equal(d.type, 'multiselect');
  assert.equal(d.label, 'Here for');
  for (const old of ['Long-term', 'Dating', 'Friendship', 'Not sure yet']) assert.ok(d.options!.includes(old), old);
  assert.equal(d.options!.at(-1), 'Pen pals');
  const ms = s.fields.find((f) => f.key === MARITAL_KEY);
  assert.ok(ms && ms.order > d.order && !ms.required, 'marital status added after Here for, optional');
  // An old single answer reads as a one-item list.
  assert.deepEqual(normalizeFieldValue(d, 'Long-term'), ['Long-term']);
  // The admin then trims the list: the next migrate leaves it alone.
  d.options = ['Long-term', 'Friendship'];
  assert.equal(upgradeSiteFields(s), false);
  assert.deepEqual(goalDef(s)!.options, ['Long-term', 'Friendship']);

  const sw = oldSite('swingandscore');
  assert.equal(upgradeSiteFields(sw), true);
  assert.deepEqual(goalDef(sw)!.options, SITE_GOALS.swingandscore);
  assert.ok(goalDef(sw)!.order < Math.min(...sw.fields.filter((f) => f.key !== GOAL_KEY).map((f) => f.order)), 'asked first');
  // Deleted by an admin: not added back.
  sw.fields = sw.fields.filter((f) => f.key !== GOAL_KEY);
  assert.equal(upgradeSiteFields(sw), false);
  assert.equal(goalDef(sw), undefined);
});

async function member(mp: MP, email: string, goal: string | string[] | undefined) {
  const m = createLocalMemberApi(mp.platform, 'player2dating', 'web');
  const st = await m.startVerification('email', email);
  m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
  const fields: Record<string, string | string[]> = { gaming_platforms: ['PC'] };
  if (goal !== undefined) fields[GOAL_KEY] = goal;
  await m.updateMe({
    displayName: email.split('@')[0], birthYear: year - 29, gender: 'woman', seeking: ['woman'], location: { country: 'US', postal: '80202' }, fields,
    about: 'Weekend raider, weeknight cook, always up for co-op.',
  });
  return m;
}

test('Browse filters on "Here for" (several picks, older single answers) and profiles show it', async () => {
  const mp = await createMemoryPlatform();
  const me = await member(mp, 'me@example.com', ['Dating']);
  const gamer = await member(mp, 'gamer@example.com', ['Gaming partner', 'Friendship']);
  const old = await member(mp, 'old@example.com', 'Long-term');
  await member(mp, 'blank@example.com', undefined);
  const mine = new Set(['gamer', 'old', 'blank']);
  const names = async (fields?: Record<string, string[]>) =>
    (await me.search({ fields, everyone: true, pageSize: 48, withinMiles: null })).people.map((p) => p.displayName).filter((n) => mine.has(n)).sort();
  const ids = (want: string[]) => names({ [GOAL_KEY]: want });
  assert.deepEqual(await ids(['Gaming partner']), ['gamer']);
  assert.deepEqual(await ids(['Long-term', 'Friendship']), ['gamer', 'old']);
  assert.deepEqual(await names(), ['blank', 'gamer', 'old'], 'no filter: blank answers still show');

  const p = await me.profile((await gamer.me()).member.id);
  const row = p.details.find((d) => d.key === GOAL_KEY);
  assert.equal(row?.label, 'Here for');
  assert.equal(row?.value, 'Gaming partner, Friendship');
  void old;
});

test('profile completion: percent for the home tile, and required questions asked at sign-in', async () => {
  const site = seedSites(new Date()).find((x) => x.slug === 'player2dating')!;
  const blank = profileCompletion(site, { displayName: 'Jo', about: '', fields: {} }, { hasMainPhoto: false });
  assert.ok(blank.percent < 20);
  assert.deepEqual(blank.missingRequired.map((i) => i.key).sort(), ['about', 'gaming_platforms']);
  assert.ok(blank.missing.some((i) => i.key === MARITAL_KEY && !i.required));
  const full = profileCompletion(site, { displayName: 'Jo', about: 'Weekend raider, weeknight cook.', fields: Object.fromEntries(site.fields.map((f) => [f.key, f.type === 'multiselect' ? [f.options![0]] : f.type === 'select' ? f.options![0] : f.type === 'height' ? 170 : 'x'])) }, { hasMainPhoto: true });
  assert.equal(full.percent, 100);

  // An admin makes "Here for" required after people joined: they are asked for it, and answering clears it.
  const mp = await createMemoryPlatform();
  const me = await member(mp, 'late@example.com', undefined);
  assert.equal((await me.me()).completion.missingRequired.length, 0);
  const adm = createLocalAdminApi(mp.platform);
  const st = await adm.start(DEMO_OWNER_EMAIL);
  adm.setToken((await adm.verify(st.challengeId, st.devCode!)).token);
  const site2 = await adm.site('site_player2dating');
  await adm.saveField('site_player2dating', { ...site2.fields.find((f) => f.key === GOAL_KEY)!, required: true });
  const c = (await me.me()).completion;
  assert.deepEqual(c.missingRequired.map((i) => i.key), [GOAL_KEY]);
  const after = await me.updateMe({ fields: { [GOAL_KEY]: ['Gaming partner'] } });
  assert.equal(after.completion.missingRequired.length, 0);
  assert.ok(after.completion.percent > c.percent);
});
