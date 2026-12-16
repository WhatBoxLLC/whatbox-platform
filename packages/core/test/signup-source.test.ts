// Where new members came from (Dec 2026): captured on the public site, sent with the sign-up, kept on new
// accounts only, shown to admins as "Came from: …". First-party only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cleanSignupSource, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL, describeSignupSource,
  signupSourceFromPage, signupSourceFromParams, signupSourceParams,
} from '../src/index';

test('first page: path, referring host only, utm tags, ad click present but its id never kept', () => {
  const s = signupSourceFromPage('https://afterh.com/herpes-dating-dallas?utm_source=fb&utm_campaign=dfw&fbclid=IwAR123', 'https://l.facebook.com/l.php?u=secret');
  assert.deepEqual(s, { landing: '/herpes-dating-dallas', referrer: 'l.facebook.com', utm: { source: 'fb', campaign: 'dfw' }, adClick: ['facebook'] });
  assert.ok(!JSON.stringify(s).includes('IwAR123'));
  assert.ok(!JSON.stringify(s).includes('secret'));
  // Own site is not a referrer
  assert.equal(signupSourceFromPage('https://app.afterh.com/join', 'https://afterh.com/articles/x').referrer, undefined);
});

test('Join link round trip', () => {
  const s = { landing: '/articles/telling-a-partner', joinFrom: '/', referrer: 'www.google.com', utm: { campaign: 'x' }, adClick: ['google' as const] };
  const q = signupSourceParams(s);
  assert.deepEqual(signupSourceFromParams(q), s);
  assert.equal(signupSourceFromParams({ mode: 'signin' }), undefined);
});

test('cleaning drops junk, query strings, own domains and unknown ad names', () => {
  const c = cleanSignupSource({ landing: '/a?email=x@y.com#top', referrer: 'https://www.afterh.com/', utm: { source: '<b>google</b>', bogus: 'x' }, adClick: ['google', 'evil'], extra: 'no' }, ['afterh.com']);
  assert.deepEqual(c, { landing: '/a', utm: { source: 'bgoogle/b' }, adClick: ['google'] });
  assert.equal(cleanSignupSource('nope'), undefined);
  assert.equal(cleanSignupSource({ landing: 'http://evil.com' }), undefined);
});

test('labels for admins', () => {
  assert.equal(describeSignupSource(undefined).channel, 'Unknown');
  assert.equal(describeSignupSource(undefined, { imported: true }).channel, 'Imported from the old site');
  const g = describeSignupSource({ landing: '/herpes-dating-dallas', referrer: 'www.google.com' });
  assert.equal(g.channel, 'Google search');
  assert.equal(g.detail, 'landed on /herpes-dating-dallas');
  assert.equal(describeSignupSource({ landing: '/', referrer: 'm.facebook.com' }).channel, 'Facebook');
  assert.equal(describeSignupSource({ landing: '/', adClick: ['google'] }).channel, 'Google ad');
  assert.equal(describeSignupSource({ landing: '/', utm: { source: 'newsletter', medium: 'email', campaign: 'relaunch' } }).channel, 'Email (relaunch)');
  assert.equal(describeSignupSource({ landing: 'app:/join' }).channel, 'Direct (typed in, bookmark or app)');
  assert.equal(describeSignupSource({ landing: '/', referrer: 'chatgpt.com' }).channel, 'ChatGPT (AI answer)');
  const other = describeSignupSource({ landing: '/x', joinFrom: '/y', referrer: 'dfwfriends.org' });
  assert.equal(other.channel, 'dfwfriends.org');
  assert.equal(other.detail, 'landed on /x · joined from /y');
});

test('saved on new accounts only and shown in Members, the profile and the sign-ups detail', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const source = { landing: '/herpes-dating-dallas', referrer: 'www.google.com' };
  const v = await api.startVerification('email', 'came-from@example.com');
  api.setToken((await api.verify(v.challengeId, v.devCode!, { source })).token);
  const me = await api.me();
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);

  const prof = await admin.memberProfile(site.id, me.member.id);
  assert.equal(prof.source?.channel, 'Google search');
  const list = await admin.members(site.id, { search: '' });
  assert.ok(list.rows.some((r) => r.source?.channel === 'Unknown'), 'older accounts show Unknown');

  // Signing in again later with another source changes nothing.
  const v2 = await api.startVerification('email', 'came-from@example.com');
  await api.verify(v2.challengeId, v2.devCode!, { source: { landing: '/', referrer: 'www.bing.com' } });
  assert.equal((await admin.memberProfile(site.id, me.member.id)).source?.channel, 'Google search');

  // Yesterday to tomorrow (UTC): the dashboard counts days in the site's time zone, which can differ from UTC's date.
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const d = await admin.dashboardDetail(site.id, 'signups', day(-1), day(1));
  const row = d.people?.find((p) => p.id === me.member.id);
  assert.equal(row?.source?.channel, 'Google search');
});
