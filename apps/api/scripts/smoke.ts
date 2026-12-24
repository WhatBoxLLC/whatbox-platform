// End-to-end check against a running API: the same client the app uses, over HTTP.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createHttpAdminApi, createHttpMemberApi, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL } from '@whatbox/core';

const base = process.env.API_URL ?? 'http://localhost:4000';

(async () => {
  const api = createHttpMemberApi(base, 'afterh', 'web');
  const site = await api.site();
  assert.equal(site.name, 'AfterH');
  const s = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  assert.ok(s.devCode, 'dev codes must be exposed for this test');
  const { token } = await api.verify(s.challengeId, s.devCode!);
  api.setToken(token);
  const me = await api.me();
  assert.equal(me.member.displayName, 'Alex');

  // Faster sign-in: an optional password (argon2id), the device list, signing other devices out
  await api.setPassword('smoke test kettle song');
  const pwApi = createHttpMemberApi(base, 'afterh', 'ios');
  await assert.rejects(pwApi.signInWithPassword(DEMO_MEMBER_EMAIL, 'not the password at all'), /don't match/);
  pwApi.setToken((await pwApi.signInWithPassword(DEMO_MEMBER_EMAIL, 'smoke test kettle song')).token);
  let sec = await api.security();
  assert.ok(sec.hasPassword && sec.devices.some((d) => d.device === 'iPhone or iPad app' && d.method === 'password'));
  sec = await api.signOutOthers();
  assert.ok(sec.devices.every((d) => d.current));
  await assert.rejects(pwApi.me(), /sign in/i);
  assert.equal((await api.removePassword()).hasPassword, false);
  // Joining with a password (web), and without one (app builds from before the Join form asked for it)
  for (const [platform, password] of [['web', 'smoke join kettle song'], ['ios', undefined]] as const) {
    const joinApi = createHttpMemberApi(base, 'afterh', platform);
    const email = `join-${platform}-${Date.now()}@example.com`;
    const j = await joinApi.startVerification('email', email);
    const joined = await joinApi.verify(j.challengeId, j.devCode!, { password });
    assert.equal(joined.password, password ? 'set' : undefined);
    joinApi.setToken(joined.token);
    assert.equal((await joinApi.security()).hasPassword, !!password);
    if (password) assert.ok((await joinApi.signInWithPassword(email, password)).token);
  }
  assert.equal(site.signIn?.passkeys, true);
  assert.ok((await api.passkeyOptions()).ticket);

  const res = await api.search({ withinMiles: 50, pageSize: 48 });
  assert.ok(res.total > 5);
  const rosa = res.people.find((p) => p.displayName === 'Rosa')!;
  const prof = await api.profile(rosa.id);
  assert.equal(prof.privatePhotos[0].placeholder, 'locked');
  assert.equal(await api.requestAccess(rosa.id), 'requested');

  // Live events: a stream opened on a second API instance (if running) sees a message sent through the first
  const streamBase = process.env.API_URL_2 ?? base;
  const ctl = new AbortController();
  const got: unknown[] = [];
  const stream = await fetch(streamBase + '/v1/live', { headers: { 'X-Site': 'afterh', Authorization: 'Bearer ' + token }, signal: ctl.signal });
  assert.equal(stream.status, 200);
  const reader = stream.body!.getReader();
  const pump = (async () => {
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true }));
      if (done) return;
      buf += dec.decode(value);
      for (const m of buf.matchAll(/data: (.+)\n\n/g)) got.push(JSON.parse(m[1]));
      buf = buf.slice(buf.lastIndexOf('\n\n') + 2);
    }
  })();
  // Alex likes someone who already liked him -> match event to Alex
  const likers = await api.activity('likes');
  const liker = likers.people.find((p) => !p.likedBack)!;
  await api.like(liker.id, true);
  for (let i = 0; i < 30 && !got.length; i++) await new Promise((r) => setTimeout(r, 100));
  ctl.abort();
  await pump;
  assert.deepEqual(got[0], { type: 'match', otherId: liker.id }, JSON.stringify(got));
  await api.like(liker.id, false);
  assert.equal((await api.shareContact(liker.id)).contactShared.me, true);
  assert.equal((await api.stopSharingContact(liker.id)).contactShared.me, false);
  assert.equal((await fetch(base + '/v1/live', { headers: { 'X-Site': 'afterh', Authorization: 'Bearer afterh.nope' } })).status, 401);

  const likes = await api.activity('likes');
  assert.equal(likes.locked, false); // paywall is off at launch
  assert.equal(likes.total, 12);
  assert.ok(likes.vipCount > 0 && likes.people[0].vip);

  const deck = await api.discover();
  assert.ok(deck.length > 3);
  await api.pass(deck[0].id);
  assert.ok(!(await api.discover()).some((c) => c.id === deck[0].id));
  assert.equal((await api.like(deck[1].id, true)).vip, false);
  assert.equal((await api.setTier('vip')).member.tier, 'vip');
  assert.equal((await api.like(deck[2].id, true)).vip, true);
  await api.setTier('free');

  // Checkout through the dev stub processor: nothing changes until its webhook says so.
  const co = await api.checkout('paid', { returnUrl: 'http://localhost:8081/me', cancelUrl: 'http://localhost:8081/me' });
  await assert.rejects(api.checkout('paid', { returnUrl: 'https://evil.example/x', cancelUrl: 'https://evil.example/x' }));
  const q = new URL(co.checkoutUrl).searchParams;
  assert.equal((await api.me()).member.tier, 'free');
  const page = await fetch(co.checkoutUrl);
  assert.ok((await page.text()).includes('Test checkout'));
  const hook = (body: object) => fetch(base + '/v1/webhooks/stub/afterh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await hook({ ref: q.get('ref'), sub: q.get('sub'), status: 'active', periodEnd: new Date(Date.now() + 864e5).toISOString() })).status, 201);
  let billed = await api.me();
  assert.equal(billed.member.tier, 'paid');
  assert.equal(billed.subscription?.status, 'active');
  billed = await api.cancelSubscription();
  assert.equal(billed.member.tier, 'paid'); // paid through the end of the period
  await hook({ ref: q.get('ref'), status: 'expired' });
  assert.equal((await api.me()).member.tier, 'free');
  assert.match(prof.details.find((d) => d.key === 'height')!.value, /cm/);

  const conv = await api.send(rosa.id, 'Text me at 303-555-0142');
  assert.ok(conv.messages.at(-1)!.notice?.includes('hidden'));
  const held = await api.send(rosa.id, 'Can you send a gift card? Stuck at the airport.');
  assert.ok(held.messages.at(-1)!.held);

  // A token for AfterH must not work on HFriends
  const other = createHttpMemberApi(base, 'hfriends', 'web');
  other.setToken(token);
  await assert.rejects(other.me());

  // Real upload: re-encoded, GPS and other metadata stripped, served from a signed URL
  const jpg = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#7FA39B' } })
    .withExif({ IFD0: { Copyright: 'SECRET-EXIF-MARKER' } }).jpeg().toBuffer();
  assert.ok(jpg.includes('SECRET-EXIF-MARKER'));
  const fd = new FormData();
  fd.append('kind', 'public');
  fd.append('file', new Blob([jpg], { type: 'image/jpeg' }), 'x.jpg');
  const up = await fetch(base + '/v1/me/photos/upload', { method: 'POST', body: fd, headers: { 'X-Site': 'afterh', Authorization: 'Bearer ' + token } });
  assert.equal(up.status, 201, await up.clone().text());
  const mine = (await up.json()) as Awaited<ReturnType<typeof api.me>>;
  const added = mine.photos.at(-1)!;
  assert.ok(added.url?.includes('/files/afterh/'), added.url);
  const img = Buffer.from(await (await fetch(added.url!)).arrayBuffer());
  const meta = await sharp(img).metadata();
  assert.ok(meta.width! <= 1600 && !meta.exif && !img.includes('SECRET-EXIF-MARKER'));
  assert.equal((await fetch(added.url!.replace(/s=[^&]+/, 's=forged'))).status, 404);
  const bad = new FormData();
  bad.append('kind', 'public');
  bad.append('file', new Blob(['not an image'], { type: 'image/jpeg' }), 'x.jpg');
  assert.equal((await fetch(base + '/v1/me/photos/upload', { method: 'POST', body: bad, headers: { 'X-Site': 'afterh', Authorization: 'Bearer ' + token } })).status, 415);
  await api.deletePhoto(added.id);
  assert.equal((await fetch(added.url!)).status, 404);

  // Favorites and provider sign-in (not configured here, so it is refused cleanly)
  await api.favorite(rosa.id, true);
  assert.equal((await api.activity('favorites')).people[0].id, rosa.id);
  await api.favorite(rosa.id, false);
  await assert.rejects(api.signInWithProvider('google', 'x'), /not available/);

  // Explicit-photo rule enforced server-side
  await assert.rejects(api.addPhoto({ kind: 'private', rating: 'explicit' }));

  const admin = createHttpAdminApi(base);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const adm = await admin.me();
  assert.equal(adm.sites.length, 5);
  const queue = await admin.moderation('site_afterh', 'pending');
  assert.ok(queue.some((q) => q.kind === 'message' && q.messageBody?.includes('gift card')));
  // Deleting a conversation clears the member's own inbox; admins keep the messages, marked
  const before = (await admin.memberConversation('site_afterh', me.member.id, rosa.id)).length;
  assert.ok(before >= 2);
  await api.deleteConversation(rosa.id);
  assert.ok(!(await api.conversations()).some((c) => c.other.id === rosa.id));
  assert.equal((await api.conversation(rosa.id)).messages.length, 0);
  const kept = await admin.memberConversation('site_afterh', me.member.id, rosa.id);
  assert.equal(kept.length, before);
  assert.ok(kept.every((m) => m.deletedBy?.includes(me.member.id)));
  assert.equal((await api.send(rosa.id, 'Hope your week is going well.')).messages.length, 1);
  const site2 = await admin.updateSite('site_afterh', { settings: { membership: { paywallEnabled: true } } });
  assert.equal(site2.settings.membership.paywallEnabled, true);
  const locked = await api.activity('likes');
  assert.ok(locked.locked && locked.people.every((p) => p.vip));
  await admin.updateSite('site_afterh', { settings: { membership: { paywallEnabled: false } } });
  const stats = await admin.stats('site_afterh');
  assert.ok(stats.members > 40);
  // Demographics graphs: counted in the site's own database, and each bar's list matches its number
  for (const who of ['current', 'active30', 'all'] as const) {
    const demo = await admin.demographics('site_afterh', who);
    assert.ok(demo.total > 0);
    for (const g of demo.groups) {
      const bar = g.bars.find((b) => b.n);
      if (bar) assert.equal((await admin.demographicList('site_afterh', who, g.key, bar.key)).total, bar.n, `${who} ${g.key} ${bar.key}`);
    }
  }
  // Account deletion, on a throwaway member
  const temp = createHttpMemberApi(base, 'afterh', 'web');
  const ts = await temp.startVerification('email', `delete.me.${Date.now()}@example.com`);
  temp.setToken((await temp.verify(ts.challengeId, ts.devCode!)).token);
  await temp.updateMe({ about: 'Smoke test account, easygoing and kind.', displayName: 'Temp', birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  await temp.like(rosa.id, true);
  await temp.deleteAccount('DELETE');

  // Platform admin: add a site (gets its own database), sign a member up there, suspend it
  const pa = createHttpAdminApi(base);
  const ps = await pa.start('admin@whatbox.test');
  pa.setToken((await pa.verify(ps.challengeId, ps.devCode!)).token);
  await assert.rejects(admin.platform()); // owners can't see the platform view
  let smokeSite = (await pa.platform()).sites.find((x) => x.slug === 'smoketest');
  if (!smokeSite) {
    await pa.createSite({ slug: 'smoketest', name: 'Smoke Test', domains: ['smoketest.whatbox.test'], mode: 'standard', ownerIds: [] });
    smokeSite = (await pa.platform()).sites.find((x) => x.slug === 'smoketest')!;
  }
  await pa.platformUpdateSite(smokeSite.id, { status: 'active' });
  const sm = createHttpMemberApi(base, 'smoketest', 'web');
  const sms = await sm.startVerification('email', `smoke.${Date.now()}@example.com`);
  sm.setToken((await sm.verify(sms.challengeId, sms.devCode!)).token);
  assert.equal((await sm.site()).name, 'Smoke Test');
  // Its own database: the AfterH demo member's session means nothing here
  const cross = createHttpMemberApi(base, 'smoketest', 'web');
  cross.setToken(token);
  await assert.rejects(cross.me(), (e: any) => e.status === 401);
  await pa.platformUpdateSite(smokeSite.id, { status: 'suspended' });
  await assert.rejects(sm.site(), (e: any) => e.status === 503);
  await pa.platformUpdateSite(smokeSite.id, { status: 'active' });
  const ov = await pa.platform();
  assert.ok((ov.sites.find((x) => x.slug === 'afterh')!.usage.email ?? 0) > 0);

  // Hardening: headers, audit trail, cleanup job
  const hr = await fetch(base + '/v1/site', { headers: { 'X-Site': 'afterh' } });
  assert.equal(hr.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(hr.headers.get('cache-control'), 'no-store');
  assert.equal(hr.headers.get('x-powered-by'), null);
  const trail = await pa.audit();
  assert.ok(trail.some((e) => e.action === 'platform.site_suspend'));
  assert.ok(!(await admin.audit()).some((e) => e.siteId === smokeSite!.id), 'owners only see their own sites');

  console.log('smoke ok:', { members: stats.members, openModeration: stats.openModeration, searchTotal: res.total });
})().catch((e) => { console.error('smoke FAILED', e); process.exit(1); });
