import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anonymousRedditSignup, anonymousSignupEvent, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, type ConversionSender, type MetaServerEvent, type RedditConversionSender, type RedditServerEvent } from '../src/index';

type Sent = { siteId: string; pixelId: string; events: MetaServerEvent[]; testCode?: string };
function fakeMeta(tokens: string[]) {
  const sent: Sent[] = [];
  const conversions: ConversionSender = {
    ready: (siteId) => tokens.includes(siteId),
    async send(siteId, pixelId, events, testCode) { sent.push({ siteId, pixelId, events, testCode }); return { received: events.length }; },
  };
  return { sent, conversions };
}

async function owner(mp: Awaited<ReturnType<typeof createMemoryPlatform>>) {
  const a = createLocalAdminApi(mp.platform);
  const st = await a.start(DEMO_OWNER_EMAIL);
  a.setToken((await a.verify(st.challengeId, st.devCode!)).token);
  return a;
}

async function join(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string) {
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', email);
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  await api.updateMe({ displayName: 'Sam', birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
  await api.updateMe({ about: 'Weekend hiker, weeknight cook, dog person.' });
  return api;
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test('anonymous sign-up event: nothing that identifies a person, and nothing repeats between events', () => {
  let n = 0;
  const ev = anonymousSignupEvent(new Date('2026-12-14T15:00:00Z'), () => `r${++n}`);
  assert.deepEqual(ev, { event_name: 'CompleteRegistration', event_time: Date.parse('2026-12-14T15:00:00Z') / 1000, event_id: 'r1', action_source: 'other', user_data: { external_id: 'r2' } });
  assert.deepEqual(Object.keys(ev.user_data), ['external_id']); // no em, ph, client_ip_address, client_user_agent, fbp, fbc
});

test('server sign-ups: one anonymous CompleteRegistration per finished sign-up, whatever the cookie choice', async () => {
  const meta = fakeMeta(['site_afterh']);
  const mp = await createMemoryPlatform({ conversions: meta.conversions });
  const a = await owner(mp);
  await a.updateSite('site_afterh', { settings: { metaPixel: { enabled: true, pixelId: '1593550475271744', serverSignups: true } } });
  const pub = await createLocalMemberApi(mp.platform, 'afterh', 'web').site();
  assert.equal(pub.metaPixel!.serverSignups, true); // the member app loads no Pixel

  const api = await join(mp, 'metatest1@example.com');
  await tick();
  assert.equal((await api.me()).member.profileComplete, true);
  assert.equal(meta.sent.length, 1);
  assert.equal(meta.sent[0].pixelId, '1593550475271744');
  assert.equal(meta.sent[0].events[0].event_name, 'CompleteRegistration');
  const body = JSON.stringify(meta.sent[0]);
  assert.ok(!/metatest|example|Sam|80202|1990|HSV/i.test(body), 'nothing from the member goes to Meta');
  // Later profile edits send nothing more.
  await api.updateMe({ about: 'Weekend hiker, weeknight cook, and a dog person.' });
  await tick();
  assert.equal(meta.sent.length, 1);
  // The popup paused or set to ask makes no difference to the server count.
  await a.updateSite('site_afterh', { settings: { cookieNotice: 'ask' } });
  await join(mp, 'metatest2@example.com');
  await tick();
  assert.equal(meta.sent.length, 2);
});

test('server sign-ups: off, no token or Pixel off sends nothing, and the member app keeps its own Pixel', async () => {
  const meta = fakeMeta([]); // no token yet
  const mp = await createMemoryPlatform({ conversions: meta.conversions });
  const a = await owner(mp);
  await a.updateSite('site_afterh', { settings: { metaPixel: { enabled: true, pixelId: '1593550475271744', serverSignups: true } } });
  assert.equal((await createLocalMemberApi(mp.platform, 'afterh', 'web').site()).metaPixel!.serverSignups, undefined);
  assert.deepEqual(await a.metaServer('site_afterh'), { tokenSet: false, on: false });
  await assert.rejects(a.metaServer('site_afterh', 'TEST123'), /token/);
  await join(mp, 'metatest1@example.com');
  await tick();
  assert.equal(meta.sent.length, 0);
});

test('Owner Admin: token status, a test sign-up with Meta\'s test code, and the setting sticks with Pixel edits', async () => {
  const meta = fakeMeta(['site_afterh']);
  const mp = await createMemoryPlatform({ conversions: meta.conversions });
  const a = await owner(mp);
  await a.updateSite('site_afterh', { settings: { metaPixel: { enabled: true, pixelId: '1593550475271744' } } });
  assert.deepEqual(await a.metaServer('site_afterh'), { tokenSet: true, on: false });
  await a.updateSite('site_afterh', { settings: { metaPixel: { enabled: true, pixelId: '1593550475271744', serverSignups: true } } });
  // Saving the Pixel form (ID + on/off only) keeps the server setting.
  const s = await a.updateSite('site_afterh', { settings: { metaPixel: { enabled: true, pixelId: '1593550475271744' } } });
  assert.equal(s.settings.metaPixel!.serverSignups, true);
  assert.deepEqual(await a.metaServer('site_afterh', ' TEST4821 '), { tokenSet: true, on: true, sent: 1 });
  assert.equal(meta.sent[0].testCode, 'TEST4821');
  await assert.rejects(a.metaServer('site_afterh', 'no spaces allowed'), /test code/);
});

test('cookie popup: choosing it in Owner Admin records when, so migrations leave it alone', async () => {
  const mp = await createMemoryPlatform();
  const a = await owner(mp);
  const s = await a.updateSite('site_afterh', { settings: { cookieNotice: 'ask' } });
  assert.ok(s.settings.cookieNoticeSetAt);
});

test('Reddit sign-ups from the server: one anonymous SIGN_UP per finished sign-up, member app told to skip', async () => {
  const sent: { site: string; pixel: string; events: RedditServerEvent[] }[] = [];
  const redditConversions: RedditConversionSender = {
    ready: (s) => s === 'site_afterh',
    async send(site, pixel, events) { sent.push({ site, pixel, events }); return { received: events.length }; },
  };
  const ev = anonymousRedditSignup(new Date('2026-12-17T00:00:00Z'), () => 'rnd');
  assert.deepEqual(ev, { event_at: Date.parse('2026-12-17T00:00:00Z'), action_source: 'WEBSITE', type: { tracking_type: 'SIGN_UP' }, metadata: { conversion_id: 'rnd' } });
  assert.ok(!('user' in ev)); // nothing that points to a person
  const mp = await createMemoryPlatform({ redditConversions });
  const own = await owner(mp);
  await own.updateSite('site_afterh', { settings: { redditPixel: { enabled: true, pixelId: 'a2_k75lxze0ek8a' } } });
  const pub = () => createLocalMemberApi(mp.platform, 'afterh', 'web').site();
  assert.deepEqual((await pub()).redditPixel, { pixelId: 'a2_k75lxze0ek8a' });
  assert.deepEqual(await own.redditServer('site_afterh'), { tokenSet: true, on: false });
  await own.updateSite('site_afterh', { settings: { redditPixel: { enabled: true, pixelId: 'a2_k75lxze0ek8a', serverSignups: true } } });
  assert.deepEqual((await pub()).redditPixel, { pixelId: 'a2_k75lxze0ek8a', serverSignups: true });
  const r = await own.redditServer('site_afterh', true);
  assert.equal(r.sent, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].pixel, 'a2_k75lxze0ek8a');
  assert.match(sent[0].events[0].metadata.conversion_id, /^test-/);
  // A finished sign-up sends one more
  await join(mp, 'reddit-new@example.com');
  await tick();
  assert.equal(sent.length, 2);
  assert.equal(sent[1].events[0].type.tracking_type, 'SIGN_UP');
});
