import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, reachStats, reachStyleOf, validateReachSettings,
  type Like, type Message, type ReachStats,
} from '../src/index';

const now = new Date('2026-12-02T12:00:00Z');
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const like = (fromId: string, toId: string, days = 5): Like => ({ fromId, toId, at: ago(days) });
const msg = (fromId: string, toId: string, days = 5, held = false): Message => ({ id: `${fromId}-${toId}-${days}`, fromId, toId, body: 'hi', flags: [], held, at: ago(days) });
const people = (n: number, p = 'p') => Array.from({ length: n }, (_, i) => `${p}${i}`);
const stats = (s: Partial<ReachStats>): ReachStats => ({ days: 30, outreach: 0, incoming: 0, answered: 0, likesSent: 0, passes: 0, ...s });

test('stats: who reached first decides outreach vs incoming; answers are likes back or messages', () => {
  const s = reachStats({
    memberId: 'me', createdAt: ago(400), now,
    likesFrom: [like('me', 'a'), like('me', 'b', 10), like('me', 'old', 200)], // b liked me first (day 12), so my like answers
    likesTo: [like('b', 'me', 12), like('c', 'me', 3), like('a', 'me', 1)],
    passes: [{ fromId: 'me', toId: 'x', at: ago(2) }, { fromId: 'me', toId: 'y', at: ago(100) }],
    messages: [msg('d', 'me', 4), msg('me', 'd', 3), msg('e', 'me', 4, true), msg('me', 'f', 6)],
  });
  // outreach: a, f (old is outside the window); incoming: b (answered), c, d (answered); e's message was held
  assert.deepEqual(s, { days: 90, outreach: 2, incoming: 3, answered: 2, likesSent: 2, passes: 1 });
});

test('a new member is measured over at least 30 days, so a first-day burst is not scaled up', () => {
  const s = reachStats({ memberId: 'me', createdAt: ago(3), now, likesFrom: people(12).map((p) => like('me', p, 1)), likesTo: [], passes: [], messages: [] });
  assert.equal(s.days, 30);
  assert.equal(s.outreach, 12);
});

test('styles: nothing until 10 people, then the best fit', () => {
  assert.equal(reachStyleOf(stats({ outreach: 5, incoming: 4, answered: 4 })), null, 'too little activity');
  assert.equal(reachStyleOf(stats({ outreach: 45, incoming: 30 })), 'popular_outgoing');
  assert.equal(reachStyleOf(stats({ outreach: 45, incoming: 3 })), 'wide_net');
  assert.equal(reachStyleOf(stats({ outreach: 120, days: 90 })), 'wide_net', '40 per 30 days');
  assert.equal(reachStyleOf(stats({ outreach: 100, days: 90 })), null, '33 per 30 days is not a lot');
  assert.equal(reachStyleOf(stats({ incoming: 30, answered: 3 })), 'popular_selective');
  assert.equal(reachStyleOf(stats({ incoming: 30, answered: 20 })), 'popular');
  assert.equal(reachStyleOf(stats({ outreach: 2, incoming: 10, answered: 1 })), 'selective', 'answers few');
  assert.equal(reachStyleOf(stats({ outreach: 6, incoming: 4, answered: 2, likesSent: 6, passes: 30 })), 'selective', 'passes far more than likes');
  assert.equal(reachStyleOf(stats({ outreach: 4, incoming: 8, answered: 6 })), 'responsive');
  assert.equal(reachStyleOf(stats({ outreach: 6, incoming: 6, answered: 3 })), null, 'nothing stands out');
  // a site can set its own "a lot"
  assert.equal(reachStyleOf(stats({ outreach: 15, incoming: 2 }), { manyOut: 15, popularIn: 25 }), 'wide_net');
});

test('settings are clamped and keep earlier values', () => {
  assert.deepEqual(validateReachSettings({ enabled: true }), { enabled: true, manyOut: 40, popularIn: 25 });
  assert.deepEqual(validateReachSettings({ manyOut: 1, popularIn: 9999 }, { enabled: true, manyOut: 40, popularIn: 25 }), { enabled: true, manyOut: 5, popularIn: 500 });
});

test('end to end: other members see the label, the member never sees their own, and it is off until the site turns it on', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const repo = mp.sites.get('site_afterh')!;
  const join = async (email: string, name: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
    const me = await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: name, birthYear: 1988, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
    return { api, id: me.member.id };
  };
  const eager = await join('eager@example.com', 'Eager');
  const viewer = await join('viewer@example.com', 'Viewer');
  const others = (await repo.listAllMembers(500, 0)).rows.filter((m) => m.id !== eager.id && m.id !== viewer.id).slice(0, 45);
  assert.ok(others.length >= 45, 'enough demo members');
  for (const o of others) await repo.addLike({ fromId: eager.id, toId: o.id, at: new Date().toISOString() });

  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  // The demo seed turns it on for AfterH; a real site starts with it off.
  await admin.updateSite(site.id, { settings: { reachStyle: { enabled: false, manyOut: 40, popularIn: 25 } } });
  assert.equal((await viewer.api.profile(eager.id)).reachStyle, undefined, 'off');
  const adminView = await admin.memberProfile(site.id, eager.id);
  assert.equal(adminView.reach?.style?.code, 'wide_net', 'admins see what it would show');
  assert.equal(adminView.reach?.enabled, false);
  assert.equal(adminView.reach?.stats.outreach, 45);
  assert.equal(adminView.profile.reachStyle, undefined, 'the profile part is the member preview');

  await admin.updateSite(site.id, { settings: { reachStyle: { enabled: true, manyOut: 40, popularIn: 25 } } });
  const seen = await viewer.api.profile(eager.id);
  assert.deepEqual(seen.reachStyle, { code: 'wide_net', label: 'Casts a wide net', text: 'Likes and messages a lot of people.' });
  assert.equal((await eager.api.previewProfile()).reachStyle, undefined, 'never on their own preview');
  assert.equal((await eager.api.profile(viewer.id)).reachStyle, undefined, 'the viewer has no activity yet');
  assert.equal((await mp.platform.resolveSite('hfriends')).settings.reachStyle, undefined, 'a site setting: other sites stay off');
});
