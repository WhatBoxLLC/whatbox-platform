import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError, cleanHitPath, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL, isBotAgent,
  referrerHost, utcDay, validateGoogleTags,
} from '../src/index';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

async function adminFor(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string) {
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(email);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return admin;
}

test('page paths and referrers are cleaned before counting', () => {
  assert.equal(cleanHitPath('/Guides/?email=a@b.com#x'), '/guides');
  assert.equal(cleanHitPath('/'), '/');
  assert.equal(cleanHitPath('https://evil.example/x'), null);
  assert.equal(cleanHitPath('/<script>'), null);
  assert.equal(cleanHitPath('/' + 'a'.repeat(200)), null);
  assert.equal(referrerHost('https://www.google.co.uk/search?q=secret', ['afterh.com']), 'google');
  assert.equal(referrerHost('https://app.afterh.com/browse', ['afterh.com']), '');
  assert.equal(referrerHost('https://blog.example.org/post?id=7', ['afterh.com']), 'blog.example.org');
  assert.equal(referrerHost('javascript:alert(1)', []), '');
  assert.ok(isBotAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'));
  assert.ok(!isBotAgent(UA));
});

test('page views: unique visitors and visits without cookies, bots ignored', async () => {
  let now = new Date('2026-11-20T10:00:00Z');
  const mp = await createMemoryPlatform({ clock: { now: () => now } });
  const site = await mp.platform.resolveSite('afterh');
  const view = (ip: string, path = '/', ua = UA, referrer = '') => mp.platform.recordPageView(site, { path, referrer, ip, userAgent: ua });
  await view('1.1.1.1', '/', UA, 'https://www.google.com/');
  await view('1.1.1.1', '/guides');
  await view('2.2.2.2', '/guides', UA, 'https://duckduckgo.com/');
  await view('3.3.3.3', '/', 'Googlebot/2.1 (+http://www.google.com/bot.html) crawler');
  now = new Date('2026-11-20T11:00:00Z'); // over 30 minutes later: a second visit, same visitor
  await view('1.1.1.1', '/');
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const d = await owner.dashboard('site_afterh', 7);
  const day = d.series.find((x) => x.day === '2026-11-20')!;
  assert.deepEqual([day.views, day.visitors, day.visits], [4, 2, 3]);
  assert.deepEqual(d.topPages[0], { path: '/', views: 2 });
  assert.deepEqual(d.referrers.map((r) => r.host).sort(), ['', 'duckduckgo', 'google']);
  // Nothing identifying is stored: only a salted hash, and the salt goes after 2 days.
  const a = mp.sites.get('site_afterh')!.d.analytics!;
  assert.ok(!JSON.stringify(a).includes('1.1.1.1'));
  now = new Date('2026-11-24T00:00:00Z');
  await mp.sites.get('site_afterh')!.cleanup(now.toISOString());
  assert.equal(a.salts.length + a.visitors.length, 0);
  assert.equal((await owner.dashboard('site_afterh', 7)).totals.views.now, 4);
});

test('sign-ups leave imported members out; sign-ins and active members are counted', async () => {
  const mp = await createMemoryPlatform();
  const repo = mp.sites.get('site_hfriends')!;
  const today = utcDay(new Date());
  const base = repo.d.members[0];
  for (let i = 0; i < 5; i++) {
    repo.d.members.push({ ...base, id: 'm_imp_' + i, createdAt: new Date().toISOString(), lastActiveAt: '2026-01-01T00:00:00.000Z', imported: { sources: ['hfriends'], at: new Date().toISOString() } });
  }
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const before = await owner.dashboard('site_hfriends', 7);
  assert.equal(before.imported.total, 5);
  assert.equal(before.imported.returned, 0);
  assert.equal(before.imported.days[0].day, today);

  const member = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  const st = await member.startVerification('email', 'brand.new@example.com');
  await member.verify(st.challengeId, st.devCode!);
  const after = await owner.dashboard('site_hfriends', 7);
  assert.equal(after.totals.signups.now, before.totals.signups.now + 1); // the 5 imported ones never count
  assert.equal(after.series.at(-1)!.signIns, 1);
  assert.equal(after.series.at(-1)!.active, 1);
});

test('dashboards respect site access: owners see only their sites', async () => {
  const mp = await createMemoryPlatform();
  await mp.control.saveAdmin({ id: 'adm_other', email: 'other@example.com', name: 'Other', role: 'owner', accountId: 'acct_whatbox', siteIds: ['site_datealittle'] });
  const other = await adminFor(mp, 'other@example.com');
  await assert.rejects(other.dashboard('site_afterh', 30), (e: ApiError) => e.status === 403);
  const all = await other.dashboardAll(30);
  assert.deepEqual(all.sites.map((s) => s.siteId), ['site_datealittle']);
  assert.equal(all.series.length, 30);
  const platform = await adminFor(mp, 'admin@whatbox.test');
  assert.equal((await platform.dashboardAll(7)).sites.length, 5);
  // demo member sign-in shows up only on that site's numbers
  const m = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await m.startVerification('email', DEMO_MEMBER_EMAIL);
  await m.verify(st.challengeId, st.devCode!);
  const net = await platform.dashboardAll(7);
  assert.equal(net.sites.find((s) => s.siteId === 'site_afterh')!.totals.signIns.now, 1);
  assert.equal(net.sites.find((s) => s.siteId === 'site_datealittle')!.totals.signIns.now, 0);
  assert.equal(net.totals.signIns.now, 1);
});

test('Google tags: validated, off by default, reach the public site only when turned on', async () => {
  assert.throws(() => validateGoogleTags({ ga4Id: 'UA-1234' }), /G-/);
  assert.throws(() => validateGoogleTags({ enabled: true }), /first/);
  assert.equal(validateGoogleTags({ ga4Id: ' g-abc123 ' }).ga4Id, 'G-ABC123');
  const mp = await createMemoryPlatform();
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const pub = () => createLocalMemberApi(mp.platform, 'afterh', 'web').site();
  assert.equal((await pub()).googleTags, undefined);
  await owner.updateSite('site_afterh', { settings: { googleTags: { enabled: false, ga4Id: 'G-TEST1234' } } });
  assert.equal((await pub()).googleTags, undefined);
  await owner.updateSite('site_afterh', { settings: { googleTags: { enabled: true, ga4Id: 'G-TEST1234', adsId: 'AW-123456789', adsJoinLabel: 'abcDEF12' } } });
  const tags = (await pub()).googleTags!;
  assert.equal(tags.ga4Id, 'G-TEST1234');
  assert.equal(tags.restricted, true); // AfterH is a sensitive site: no ad personalization
});

test('drill-down: the members, messages and pages behind a number, for one site only', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('hfriends');
  const today = utcDay(new Date());
  const repo = mp.sites.get('site_hfriends')!;
  const base = repo.d.members[0];
  repo.d.members.push({ ...base, id: 'm_imp_x', displayName: 'Imported Ivy', createdAt: new Date().toISOString(), imported: { sources: ['hfriends'], at: new Date().toISOString() } });
  const member = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  const st = await member.startVerification('email', 'drill.down@example.com');
  await member.verify(st.challengeId, st.devCode!);
  await mp.platform.recordPageView(site, { path: '/guides', referrer: 'https://www.bing.com/', ip: '9.9.9.9', userAgent: UA });

  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const signups = await owner.dashboardDetail('site_hfriends', 'signups', today);
  assert.ok(signups.people!.length >= 1);
  assert.ok(!signups.people!.some((p) => p.imported)); // imported members are never "new sign-ups"
  const signIns = await owner.dashboardDetail('site_hfriends', 'signIns', today);
  assert.equal(signIns.total, 1);
  assert.equal(signIns.people![0].n, 1);
  const views = await owner.dashboardDetail('site_hfriends', 'views', today);
  assert.deepEqual(views.traffic!.pages, [{ path: '/guides', views: 1 }]);
  assert.deepEqual(views.traffic!.referrers, [{ host: 'bing', views: 1 }]);

  // messages: who wrote to whom and how many, never the text
  const sender = repo.d.members.find((m) => m.profileComplete && m.id !== 'm_imp_x')!;
  const to = repo.d.members.find((m) => m.profileComplete && m.id !== sender.id && m.id !== 'm_imp_x')!;
  repo.d.messages.push({ id: 'msg_t1', fromId: sender.id, toId: to.id, body: 'secret words', at: new Date().toISOString(), flags: [], held: false } as never);
  const msgs = await owner.dashboardDetail('site_hfriends', 'messages', today);
  assert.equal(msgs.messages![0].fromId, sender.id);
  assert.ok(!JSON.stringify(msgs).includes('secret words'));

  await assert.rejects(owner.dashboardDetail('site_hfriends', 'signups', '2026-01-01', '2026-12-31'), /120 days/);
  await mp.control.saveAdmin({ id: 'adm_other', email: 'other@example.com', name: 'Other', role: 'owner', accountId: 'acct_whatbox', siteIds: ['site_datealittle'] });
  const other = await adminFor(mp, 'other@example.com');
  await assert.rejects(other.dashboardDetail('site_hfriends', 'signups', today), (e: ApiError) => e.status === 403);
});
