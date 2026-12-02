import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_PLATFORM_EMAIL, type MemorySiteRepo } from '../src/index';

const DAY = 86_400_000;
function clock(start = new Date('2026-12-01T12:00:00Z')) {
  let t = start.getTime();
  return { now: () => new Date(t), advance: (ms: number) => { t += ms; } };
}

async function setup() {
  const c = clock();
  const mp = await createMemoryPlatform({ clock: c });
  const repo = mp.sites.get('site_afterh') as MemorySiteRepo;
  const importedAt = '2026-11-29T00:16:00Z';
  // three members came over from the old site: two never back, one already signed in again
  const [a, b, back] = repo.d.members.filter((m) => m.status === 'active').slice(0, 3);
  for (const m of [a, b, back]) { m.imported = { sources: ['aspnetdating'], at: importedAt }; m.createdAt = '2014-03-02T10:00:00Z'; m.lastActiveAt = '2019-06-01T10:00:00Z'; }
  back.lastActiveAt = '2026-11-30T09:00:00Z';
  const admin = createLocalAdminApi(mp.platform);
  const signIn = async () => { const st = await admin.start(DEMO_PLATFORM_EMAIL); admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token); };
  await signIn();
  return { mp, c, repo, admin, signIn, a, b, back };
}

test('imported members who never come back are taken off 6 months after the relaunch email starts', async () => {
  const { mp, c, repo, admin, signIn, a, b, back } = await setup();

  // no email yet: counts but no countdown, and nobody is taken off however long it waits
  let list = await admin.members('site_afterh', { status: 'notback' });
  assert.deepEqual(list.comeback, { waiting: 2, cameBack: 1, removed: 0 });
  assert.deepEqual(list.rows.map((r) => r.id).sort(), [a.id, b.id].sort());
  assert.ok(list.rows.every((r) => r.imported && !r.removeAt));
  c.advance(200 * DAY);
  assert.equal((await mp.platform.cleanup()).retired, 0);
  await signIn();

  // the relaunch email goes out: the countdown runs from then
  const started = c.now().toISOString();
  repo.d.campaigns = [{ id: 'cmp_1', name: 'Relaunch', subject: '', preheader: '', heading: '', body: '', buttonLabel: '', status: 'done', createdAt: started, updatedAt: started, startedAt: started }];
  list = await admin.members('site_afterh', { status: 'notback' });
  assert.equal(list.comeback!.startedAt, started);
  const deadline = list.comeback!.deadline!;
  assert.equal(Math.round((Date.parse(deadline) - Date.parse(started)) / DAY), 183);
  assert.equal(list.rows.find((r) => r.id === a.id)!.removeAt, deadline);
  assert.ok(!list.rows.some((r) => r.id === back.id), 'came back, so no countdown');

  c.advance(182 * DAY);
  assert.equal((await mp.platform.cleanup()).retired, 0, 'still inside the window');
  c.advance(2 * DAY);
  assert.equal((await mp.platform.cleanup()).retired, 2);
  await signIn();
  assert.equal((await repo.getMember(a.id))!.status, 'deleted');
  assert.equal((await repo.getMember(a.id))!.deletedReason, 'inactive');
  assert.equal((await repo.getMember(back.id))!.status, 'active', 'came back, so kept');
  list = await admin.members('site_afterh', {});
  assert.deepEqual({ ...list.comeback, startedAt: undefined, deadline: undefined }, { startedAt: undefined, deadline: undefined, waiting: 0, cameBack: 1, removed: 2 });
  assert.equal((await mp.platform.cleanup()).retired, 0, 'runs again safely');

  // an admin restores one: kept for good, not taken off again by the next clean-up
  await admin.setMemberStatus('site_afterh', b.id, 'active');
  assert.equal((await mp.platform.cleanup()).retired, 0);
  assert.equal((await repo.getMember(b.id))!.status, 'active');
  assert.equal((await repo.getMember(b.id))!.keepImported, true);
});

test('an imported member taken off comes back by signing in', async () => {
  const { mp, c, repo } = await setup();
  const alex = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const crypto = mp.platform.crypto((await mp.control.getSite('site_afterh'))!);
  const m = (await repo.findMemberByHash('email', await crypto.lookupHash(DEMO_MEMBER_EMAIL)))!;
  const alexId = m.id;
  await repo.saveMember({ ...m, imported: { sources: ['skadate'], at: '2026-11-29T00:16:00Z' }, lastActiveAt: '2020-01-01T00:00:00Z', status: 'deleted', deletedAt: c.now().toISOString(), deletedReason: 'inactive' });
  const st = await alex.startVerification('email', DEMO_MEMBER_EMAIL);
  const r = await alex.verify(st.challengeId, st.devCode!);
  assert.equal(r.restored, true);
  assert.equal((await repo.getMember(alexId))!.status, 'active');
});

test('imported join dates: old-site dates kept, new-looking or missing ones repaired from old-site evidence', async () => {
  const { mp, repo, a, b, back } = await setup();
  const site = (await mp.control.getSite('site_afterh'))!;
  b.createdAt = '2026-11-29T00:16:00Z'; // the import day: looks new
  back.createdAt = '1970-01-01T00:00:00.000Z'; // the old site had no date
  back.lastActiveAt = '2026-11-30T09:00:00Z'; // signed in since: not an old-site date
  repo.d.photos.push({ ...(repo.d.photos[0] ?? {} as any), id: 'ph_old', memberId: back.id, createdAt: '2012-08-08T00:00:00Z' });

  const dry = await mp.platform.fixImportedJoinDates(site, { dryRun: true });
  assert.equal(dry.members['imported members'], 3);
  assert.equal(dry.members['join date is from the old site'], 1);
  assert.equal(dry.members['join date looks new (import day or later)'], 1);
  assert.equal(dry.members['join date missing (shows 1970)'], 1);
  assert.equal(dry.members['would get their old-site date'], 2);
  assert.equal((await repo.getMember(b.id))!.createdAt, '2026-11-29T00:16:00Z', 'dry run changes nothing');

  await mp.platform.fixImportedJoinDates(site, { dryRun: false });
  assert.equal((await repo.getMember(a.id))!.createdAt, '2014-03-02T10:00:00Z');
  assert.equal((await repo.getMember(b.id))!.createdAt, '2019-06-01T10:00:00.000Z', 'their last old-site visit');
  assert.equal((await repo.getMember(back.id))!.createdAt, '2012-08-08T00:00:00.000Z', 'their oldest photo');
});
