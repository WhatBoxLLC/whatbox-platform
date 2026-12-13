import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ABOUT_MIN, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, profileCompletion, seedSites, type MemorySiteRepo } from '../src/index';

const DAY = 86_400_000;
const ABOUT = 'Weekend hiker, weeknight cook, dog person.';

async function setup() {
  let t = new Date('2026-12-06T12:00:00Z').getTime();
  const c = { now: () => new Date(t), advance: (ms: number) => { t += ms; } };
  const mp = await createMemoryPlatform({ clock: c });
  const repo = mp.sites.get('site_afterh') as MemorySiteRepo;
  const admin = createLocalAdminApi(mp.platform);
  const signIn = async () => { const st = await admin.start(DEMO_PLATFORM_EMAIL); admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token); };
  return { mp, c, repo, admin, signIn };
}

async function join(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string, about?: string) {
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', email);
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  await api.updateMe({ displayName: email.split('@')[0], birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
  if (about) await api.updateMe({ about });
  return { api, id: (await api.me()).member.id };
}

test('About me is required: at least 25 characters, and asked for at sign-in until it is', async () => {
  const { mp } = await setup();
  const { api } = await join(mp, 'new@example.com');
  assert.deepEqual((await api.me()).completion.missingRequired.map((i) => i.key), ['about']);
  await assert.rejects(api.updateMe({ about: 'Hi there' }), /at least 25 characters/);
  await assert.rejects(api.updateMe({ about: '   ' + 'x'.repeat(ABOUT_MIN - 1) + '   ' }), /at least 25/, 'spaces do not count');
  await assert.rejects(api.updateMe({ about: '' }), /at least 25/, 'cannot be cleared');
  const p = await api.updateMe({ about: 'x'.repeat(ABOUT_MIN) });
  assert.equal(p.completion.missingRequired.length, 0);
  // Other edits without About me in them still save.
  await api.updateMe({ ageMin: 30 });

  const site = seedSites(new Date()).find((s) => s.slug === 'afterh')!;
  const short = profileCompletion(site, { displayName: 'Jo', about: 'Short one', fields: {} }, { hasMainPhoto: false });
  assert.ok(short.missingRequired.some((i) => i.key === 'about'), 'an old short About me is asked for again');
});

test('new accounts with no About me come off the site 2 days after joining; imported and older ones are left to the task', async () => {
  const { mp, c, repo, admin, signIn } = await setup();
  const empty = await join(mp, 'empty@example.com');
  const wrote = await join(mp, 'wrote@example.com', ABOUT);
  // joined before the rule started: only the one-off task handles it
  const older = await join(mp, 'older@example.com');
  await repo.saveMember({ ...(await repo.getMember(older.id))!, createdAt: '2026-11-20T10:00:00Z', lastActiveAt: '2026-11-20T10:00:00Z' });
  // imported from an old site: never removed for this
  const imp = await join(mp, 'imported@example.com');
  await repo.saveMember({ ...(await repo.getMember(imp.id))!, imported: { sources: ['skadate'], at: '2026-11-29T00:16:00Z' } });

  c.advance(1 * DAY);
  assert.equal((await mp.platform.cleanup()).noAbout, 0, 'still inside the 2 days');
  c.advance(1.1 * DAY);
  assert.equal((await mp.platform.cleanup()).noAbout, 1);
  const gone = (await repo.getMember(empty.id))!;
  assert.equal(gone.status, 'deleted');
  assert.equal(gone.deletedReason, 'no_about');
  assert.equal((await repo.getMember(wrote.id))!.status, 'active');
  assert.equal((await repo.getMember(older.id))!.status, 'active');
  assert.equal((await repo.getMember(imp.id))!.status, 'active');
  assert.equal((await mp.platform.cleanup()).noAbout, 0, 'runs again safely');

  // The one-off task: a dry run only counts, then it takes the older one off too.
  const site = (await mp.control.getSite('site_afterh'))!;
  const dry = await mp.platform.removeNoAboutOnSite(site, { dryRun: true });
  assert.deepEqual({ removed: dry.removed, finishedSignUp: dry.finishedSignUp, joinedByMonth: dry.joinedByMonth }, { removed: 1, finishedSignUp: 1, joinedByMonth: { '2026-11': 1 } });
  assert.equal((await repo.getMember(older.id))!.status, 'active');
  assert.equal((await mp.platform.removeNoAboutOnSite(site, { dryRun: false })).removed, 1);
  assert.equal((await repo.getMember(older.id))!.deletedReason, 'no_about');
  assert.equal((await repo.getMember(imp.id))!.status, 'active');
  // Prior members imported from the old sites too, when asked.
  const withImp = await mp.platform.removeNoAboutOnSite(site, { dryRun: true, includeImported: true });
  assert.equal(withImp.imported, 1);
  assert.equal((await mp.platform.removeNoAboutOnSite(site, { dryRun: false, includeImported: true })).removed, 1);
  assert.equal((await repo.getMember(imp.id))!.deletedReason, 'no_about');

  // An admin restores one: kept, and not taken off again.
  await signIn();
  await admin.setMemberStatus('site_afterh', older.id, 'active');
  assert.equal((await repo.getMember(older.id))!.keepNoAbout, true);
  assert.equal((await mp.platform.removeNoAboutOnSite(site, { dryRun: false })).removed, 0);

  // Signing in brings the account back and asks for an About me first; it isn't taken off while they're here.
  const again = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await again.startVerification('email', 'empty@example.com');
  const v = await again.verify(st.challengeId, st.devCode!);
  assert.equal(v.restored, true);
  again.setToken(v.token);
  assert.deepEqual((await again.me()).completion.missingRequired.map((i) => i.key), ['about']);
  assert.equal((await mp.platform.cleanup()).noAbout, 0, 'seen in the last day');
});
