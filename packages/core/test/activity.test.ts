import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL } from '../src/index';

const MIN = 60_000, DAY = 86_400_000;

async function setup() {
  let t = Date.parse('2026-12-02T18:00:00Z');
  const mp = await createMemoryPlatform({ clock: { now: () => new Date(t) } });
  const signIn = async (email: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
    return api;
  };
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return { mp, signIn, admin, advance: (ms: number) => { t += ms; } };
}

test('online lasts the site setting (default 60 minutes) after a member was last active', async () => {
  const { signIn, admin, advance } = await setup();
  const jo = await signIn('jo.online@example.com');
  await jo.updateMe({ displayName: 'Jo', birthYear: 1990, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  const joId = (await jo.me()).member.id;
  advance(50 * MIN);
  const alex = await signIn(DEMO_MEMBER_EMAIL);
  const online = async () => (await alex.search({ onlineNow: true, withinMiles: 0, pageSize: 200 })).people.some((c) => c.id === joId && c.online);
  assert.equal(await online(), true, '50 minutes ago still counts as online by default');
  await admin.updateSite('site_afterh', { settings: { onlineMinutes: 15 } });
  assert.equal(await online(), false, 'not with a 15-minute window');
  await admin.updateSite('site_afterh', { settings: { onlineMinutes: 240 } });
  advance(3 * 60 * MIN);
  assert.equal(await online(), true, '3h50m ago is online with a 4-hour window');
  await assert.rejects(admin.updateSite('site_afterh', { settings: { onlineMinutes: 2000 } }), /between 5 minutes and 12 hours/);
});

test('home shows real site activity since the last visit', async () => {
  const { signIn, advance } = await setup();
  const alex = await signIn(DEMO_MEMBER_EMAIL);
  const alexId = (await alex.me()).member.id;
  const first = (await alex.home()).pulse!;
  assert.ok(first, 'pulse is on the home page');
  assert.ok(['month', 'week'].includes(first.window), 'no last visit yet: a fixed window');
  assert.equal(first.onlineMinutes, 60);

  advance(3 * DAY); // Alex is away; others are busy
  const people = [];
  for (const i of [1, 2, 3]) {
    const p = await signIn(`busy${i}@example.com`);
    await p.updateMe({ displayName: `Busy${i}`, birthYear: 1988, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    await p.like(alexId, true);
    people.push(p);
  }
  advance(20 * MIN);
  const back = (await alex.home()).pulse!;
  assert.equal(back.window, 'lastVisit');
  assert.ok(back.since <= '2026-12-02T18:00:00.000Z' && back.since > '2026-12-02T17:50:00.000Z', 'counted from where the last visit ended');
  assert.equal(back.newMembers, 3);
  assert.ok(back.likes >= 3);
  assert.ok(back.activeMembers >= 3);
  assert.equal(back.onlineNow >= 3, true, 'the three are still online 20 minutes later');
  assert.deepEqual(Object.keys(back).sort(), ['activeMembers', 'likes', 'messages', 'newMembers', 'onlineMinutes', 'onlineNow', 'since', 'window'], 'totals only, nobody named');

  advance(2 * 60 * MIN); // a short break: same day, so the last 24 hours
  assert.equal((await alex.home()).pulse!.window, 'day');
});
