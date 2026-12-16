import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError, cleanHitPath, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL, isBotAgent,
  referrerHost, reportDay, reportDayStart, validateGoogleTags, validateMetaPixel, validateRedditPixel,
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
  const today = reportDay(new Date());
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

test('Meta Pixel: validated, off by default, restricted on sensitive and niche sites', async () => {
  assert.throws(() => validateMetaPixel({ pixelId: 'abc123' }), /long number/);
  assert.throws(() => validateMetaPixel({ enabled: true }), /first/);
  assert.equal(validateMetaPixel({ pixelId: ' 1234567890 12345 ' }).pixelId, '123456789012345');
  const mp = await createMemoryPlatform();
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const pub = (slug: string) => createLocalMemberApi(mp.platform, slug, 'web').site();
  assert.equal((await pub('afterh')).metaPixel, undefined);
  await owner.updateSite('site_afterh', { settings: { metaPixel: { enabled: false, pixelId: '123456789012345' } } });
  assert.equal((await pub('afterh')).metaPixel, undefined);
  await owner.updateSite('site_afterh', { settings: { metaPixel: { enabled: true, pixelId: '123456789012345' } } });
  assert.deepEqual((await pub('afterh')).metaPixel, { pixelId: '123456789012345', restricted: true });
  // Turning the Pixel on leaves Google tags alone
  assert.equal((await pub('afterh')).googleTags, undefined);
  await owner.updateSite('site_hfriends', { settings: { metaPixel: { enabled: true, pixelId: '223456789012345' } } });
  assert.equal((await pub('hfriends')).metaPixel!.restricted, true); // niche site (disabilities)
  await owner.updateSite('site_datealittle', { settings: { metaPixel: { enabled: true, pixelId: '323456789012345' } } });
  assert.equal((await pub('datealittle')).metaPixel!.restricted, true); // niche site (dwarfism)
});

test('Reddit Pixel: validated, off by default, paused with the cookie popup', async () => {
  assert.throws(() => validateRedditPixel({ pixelId: '123456' }), /a2_/);
  assert.throws(() => validateRedditPixel({ enabled: true }), /first/);
  assert.equal(validateRedditPixel({ pixelId: ' A2_K75lxze0ek8a ' }).pixelId, 'a2_k75lxze0ek8a');
  const mp = await createMemoryPlatform();
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const pub = (slug: string) => createLocalMemberApi(mp.platform, slug, 'web').site();
  assert.equal((await pub('afterh')).redditPixel, undefined);
  await owner.updateSite('site_afterh', { settings: { redditPixel: { enabled: false, pixelId: 'a2_k75lxze0ek8a' } } });
  assert.equal((await pub('afterh')).redditPixel, undefined);
  await owner.updateSite('site_afterh', { settings: { redditPixel: { enabled: true, pixelId: 'a2_k75lxze0ek8a' } } });
  assert.deepEqual((await pub('afterh')).redditPixel, { pixelId: 'a2_k75lxze0ek8a' });
  // Leaves Meta and Google alone, and other sites stay off
  assert.equal((await pub('afterh')).metaPixel, undefined);
  assert.equal((await pub('hfriends')).redditPixel, undefined);
  await owner.updateSite('site_afterh', { settings: { cookieNotice: 'paused' } });
  assert.equal((await pub('afterh')).redditPixel, undefined);
});

test('Cookie popup switch: ask by default, paused hides trackers, auto loads them without asking', async () => {
  const mp = await createMemoryPlatform();
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const pub = (slug: string) => createLocalMemberApi(mp.platform, slug, 'web').site();
  await owner.updateSite('site_afterh', { settings: { metaPixel: { enabled: true, pixelId: '123456789012345' } } });
  let s = await pub('afterh');
  assert.ok(s.metaPixel);
  assert.equal(s.cookieConsent, undefined); // ask first
  await owner.updateSite('site_afterh', { settings: { cookieNotice: 'paused' } });
  s = await pub('afterh');
  assert.equal(s.metaPixel, undefined);
  assert.equal(s.googleTags, undefined);
  await owner.updateSite('site_afterh', { settings: { cookieNotice: 'auto' } });
  s = await pub('afterh');
  assert.ok(s.metaPixel);
  assert.equal(s.cookieConsent, 'auto');
  await owner.updateSite('site_afterh', { settings: { cookieNotice: 'ask' } });
  assert.equal((await pub('afterh')).cookieConsent, undefined);
  await assert.rejects(owner.updateSite('site_afterh', { settings: { cookieNotice: 'nope' as any } }), /cookie popup/);
});

test('drill-down: the members, messages and pages behind a number, for one site only', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('hfriends');
  const today = reportDay(new Date());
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
  assert.equal(signIns.people![0].contact, 'd•••@example.com'); // masked, so a row with no name can still be told apart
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

test('report days run midnight to midnight Central time, through daylight saving changes', () => {
  assert.equal(reportDay('2026-11-30T05:59:00Z'), '2026-11-29'); // 11:59 PM Central
  assert.equal(reportDay('2026-11-30T06:00:00Z'), '2026-11-30'); // midnight Central (CST, UTC-6)
  assert.equal(reportDayStart('2026-11-30'), '2026-11-30T06:00:00.000Z');
  assert.equal(reportDayStart('2026-07-04'), '2026-07-04T05:00:00.000Z'); // CDT, UTC-5
  assert.equal(reportDayStart('2026-03-08'), '2026-03-08T06:00:00.000Z'); // the day clocks spring forward
  assert.equal(reportDayStart('2026-11-01'), '2026-11-01T05:00:00.000Z'); // the day clocks fall back
});

test('Today: counts the Central-time day so far, set against the 7 days before it', async () => {
  // 7:30 PM Central on Nov 30 is already Dec 1 in UTC; it must still count as Nov 30.
  let now = new Date('2026-11-24T18:00:00Z');
  const mp = await createMemoryPlatform({ clock: { now: () => now } });
  const site = await mp.platform.resolveSite('afterh');
  // one view a day for each of the 7 days before (Nov 23 to 29, Central)
  for (let d = 23; d <= 29; d++) {
    now = new Date(`2026-11-${d}T18:00:00Z`);
    await mp.platform.recordPageView(site, { path: '/', referrer: '', ip: `5.5.5.${d}`, userAgent: UA });
  }
  now = new Date('2026-12-01T01:30:00Z');
  for (const ip of ['6.6.6.1', '6.6.6.2', '6.6.6.3']) await mp.platform.recordPageView(site, { path: '/guides', referrer: '', ip, userAgent: UA });
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const d = await owner.dashboard('site_afterh', 1);
  assert.equal(d.days, 1);
  assert.equal(d.from, '2026-11-30');
  assert.equal(d.to, '2026-11-30');
  assert.equal(d.totals.views.now, 3);
  assert.equal(d.totals.views.before, 1); // an average day of the week before
  assert.equal(d.series.length, 8); // the chart shows today and the 7 days before
  assert.equal(d.series.at(-1)!.day, '2026-11-30');
  const detail = await owner.dashboardDetail('site_afterh', 'views', d.to);
  assert.equal(detail.total, 3);
  const all = await owner.dashboardAll(1);
  assert.equal(all.series.length, 8);
  assert.equal(all.totals.views.now, 3);
});

test('active members follow the chosen range: today, 7, 30 or 90 days', async () => {
  const mp = await createMemoryPlatform();
  const repo = mp.sites.get('site_hfriends')!;
  const base = repo.d.members[0];
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  repo.d.members = [
    { ...base, id: 'm_now', lastActiveAt: new Date().toISOString() },
    { ...base, id: 'm_3d', lastActiveAt: ago(3) },
    { ...base, id: 'm_20d', lastActiveAt: ago(20) },
    { ...base, id: 'm_60d', lastActiveAt: ago(60) },
    { ...base, id: 'm_200d', lastActiveAt: ago(200) },
  ];
  const owner = await adminFor(mp, DEMO_OWNER_EMAIL);
  const got = async (days: number) => (await owner.dashboard('site_hfriends', days)).active.period;
  assert.equal(await got(1), 1);
  assert.equal(await got(7), 2);
  assert.equal(await got(30), 3);
  assert.equal(await got(90), 4);
  assert.equal((await owner.dashboardAll(90)).active.period >= 4, true);
});
