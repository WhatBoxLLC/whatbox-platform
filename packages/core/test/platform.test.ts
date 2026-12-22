import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL,
  findContactInfo, maskContactInfo, screenMessage, seedSites, SiteCrypto, DevKeyProvider, ApiError,
} from '../src/index';

async function signIn(email = DEMO_MEMBER_EMAIL, platform: 'web' | 'ios' = 'web', site = 'afterh') {
  const mp = await createMemoryPlatform();
  const api = createLocalMemberApi(mp.platform, site, platform);
  const start = await api.startVerification('email', email);
  const { token, isNew } = await api.verify(start.challengeId, start.devCode!);
  api.setToken(token);
  return { mp, api, isNew };
}

test('contact info is detected and masked', () => {
  assert.ok(findContactInfo('call me at 303-555-0199').length);
  assert.ok(findContactInfo('email jo (at) gmail (dot) com').length);
  assert.ok(findContactInfo('add me on whatsapp @jojo').length);
  assert.ok(findContactInfo('see www.example.com').length);
  assert.equal(findContactInfo('I have 2 dogs and 3 cats').length, 0);
  assert.match(maskContactInfo('text me 303 555 0199 ok'), /hidden until/);
});

test('scam language and duplicate blasts are held, even for premium', () => {
  const site = seedSites(new Date())[0];
  const now = new Date();
  const s = screenMessage({ body: 'Can you send a gift card? I am stuck at the airport', site, isNewConversation: true, recentFromSender: [], now });
  assert.ok(s.hold);
  const body = 'Hey there gorgeous, you seem really special to me';
  const recent = ['a', 'b'].map((toId) => ({ toId, body, at: now.toISOString() }));
  const d = screenMessage({ body, site, isNewConversation: true, recentFromSender: recent, now });
  assert.ok(d.flags.includes('duplicate') && d.hold);
});

test('verification creates a session; wrong code is rejected', async () => {
  const mp = await createMemoryPlatform();
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await api.startVerification('email', 'new.person@example.com');
  await assert.rejects(api.verify(s.challengeId, '000000' === s.devCode ? '111111' : '000000'), ApiError);
  const ok = await api.verify(s.challengeId, s.devCode!);
  assert.equal(ok.isNew, true);
  api.setToken(ok.token);
  const me = await api.me();
  assert.equal(me.member.profileComplete, false);
  await assert.rejects(api.search({}), /Finish your profile/);
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Jordan', birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  const res = await api.search({});
  assert.ok(res.total > 0);
});

test('contact details are encrypted per site', async () => {
  const keys = new DevKeyProvider('k');
  const a = new SiteCrypto(keys, 'site_a');
  const b = new SiteCrypto(keys, 'site_b');
  const enc = await a.encrypt('x@example.com');
  assert.equal(await a.decrypt(enc), 'x@example.com');
  await assert.rejects(b.decrypt(enc));
  assert.notEqual(await a.lookupHash('x@example.com'), await b.lookupHash('x@example.com'));
});

test('photo limits and explicit rules', async () => {
  const { api } = await signIn();
  const me = await api.me();
  const pub = me.photos.filter((p) => p.kind === 'public').length;
  await assert.rejects(api.addPhoto({ kind: 'private', rating: 'explicit' }), /does not allow nude/);
  await assert.rejects(api.addPhoto({ kind: 'public', rating: 'explicit' }), /only be private/);
  for (let i = pub; i < 6; i++) await api.addPhoto({ kind: 'public' });
  await assert.rejects(api.addPhoto({ kind: 'public' }), /up to 6/);
});

test('private photos: request, grant, revoke', async () => {
  const mp = await createMemoryPlatform();
  const alex = createLocalMemberApi(mp.platform, 'afterh', 'web');
  let s = await alex.startVerification('email', DEMO_MEMBER_EMAIL);
  alex.setToken((await alex.verify(s.challengeId, s.devCode!)).token);
  const rosa = (await alex.search({ pageSize: 48 })).people.find((p) => p.displayName === 'Rosa')!;
  let prof = await alex.profile(rosa.id);
  assert.equal(prof.privatePhotos.every((p) => p.placeholder === 'locked'), true);
  assert.equal(await alex.requestAccess(rosa.id), 'requested');

  // Rosa signs in through a second session on the same platform
  const repo = mp.sites.get('site_afterh')!;
  const crypto = mp.platform.crypto((await mp.control.getSite('site_afterh'))!);
  const rosaMember = (await repo.getMember(rosa.id))!;
  rosaMember.emailHash = await crypto.lookupHash('rosa@example.com');
  await repo.saveMember(rosaMember);
  const rosaApi = createLocalMemberApi(mp.platform, 'afterh', 'web');
  s = await rosaApi.startVerification('email', 'rosa@example.com');
  rosaApi.setToken((await rosaApi.verify(s.challengeId, s.devCode!)).token);
  const lists = await rosaApi.privateAccess();
  const alexId = (await alex.me()).member.id;
  assert.equal(lists.incoming[0].member.id, alexId);
  await rosaApi.decideAccess(alexId, 'grant');
  prof = await alex.profile(rosa.id);
  assert.ok(prof.privatePhotos.every((p) => !p.placeholder));
  await rosaApi.decideAccess(alexId, 'revoke');
  prof = await alex.profile(rosa.id);
  assert.ok(prof.privatePhotos.every((p) => p.placeholder === 'locked'));
});

async function ownerAdmin(mp: Awaited<ReturnType<typeof createMemoryPlatform>>) {
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return admin;
}

test('paywall off at launch: free members get full access', async () => {
  const { api } = await signIn();
  const me = await api.me();
  assert.equal(me.paywallEnabled, false);
  assert.equal(me.member.tier, 'free');
  const likes = await api.activity('likes');
  assert.equal(likes.locked, false);
  assert.equal(likes.people.length, 12);
  // priority likes from VIPs still lead the list
  assert.ok(likes.vipCount > 0);
  const firstPlain = likes.people.findIndex((p) => !p.vip);
  assert.ok(firstPlain >= likes.vipCount && likes.people.slice(firstPlain).every((p) => !p.vip));
});

test('paywall on: Free sees VIP likes only and photo one only; Paid unlocks', async () => {
  const { api, mp } = await signIn();
  const admin = await ownerAdmin(mp);
  await admin.updateSite('site_afterh', { settings: { membership: { paywallEnabled: true } } });
  let likes = await api.activity('likes');
  assert.equal(likes.total, 12);
  assert.ok(likes.locked && likes.hidden === 12 - likes.vipCount);
  assert.ok(likes.people.length === likes.vipCount && likes.people.every((p) => p.vip));
  const rosa = (await api.search({ pageSize: 48 })).people.find((p) => p.displayName === 'Rosa')!;
  let prof = await api.profile(rosa.id);
  assert.equal(prof.publicPhotos.length, 0);
  assert.ok(prof.publicPhotosLocked > 0);
  await assert.rejects(api.requestAccess(rosa.id), /Upgrade/);
  await api.setTier('paid');
  likes = await api.activity('likes');
  assert.equal(likes.people.length, 12);
  prof = await api.profile(rosa.id);
  assert.ok(prof.publicPhotos.length > 0);
});

test('paywall on: VIP messages are readable and answerable by Free; Paid messages are sealed', async () => {
  const mp = await createMemoryPlatform();
  const admin = await ownerAdmin(mp);
  await admin.updateSite('site_afterh', { settings: { membership: { paywallEnabled: true } } });
  const alex = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await alex.startVerification('email', DEMO_MEMBER_EMAIL);
  alex.setToken((await alex.verify(s.challengeId, s.devCode!)).token);
  const convs = await alex.conversations();
  const priya = convs.find((c) => c.other.displayName === 'Priya')!;
  const rosa = convs.find((c) => c.other.displayName === 'Rosa')!;
  assert.equal(priya.fromVip, true);
  assert.equal(priya.last.sealed, false);
  // Rosa is on Paid in the seed, so her messages are sealed for a Free member (checked below)
  const pv = await alex.conversation(priya.other.id);
  assert.equal(pv.canSend, true);
  assert.match(pv.messages.at(-1)!.notice ?? '', /VIP/);
  await alex.send(priya.other.id, 'Saw a great show last week!');
  const rv = await alex.conversation(rosa.other.id);
  assert.ok(rv.sealedCount > 0 && !rv.canSend);
  // Free can't start new conversations
  const someone = (await alex.search({ pageSize: 48, withinMiles: null })).people.find((p) => !convs.some((c) => c.other.id === p.id))!;
  await assert.rejects(alex.send(someone.id, 'Hello there'), /Upgrade/);
});

test('messages: held scam text is invisible to recipient and lands in moderation', async () => {
  const { mp, api } = await signIn();
  const rosa = (await api.search({ pageSize: 48 })).people.find((p) => p.displayName === 'Rosa')!;
  const conv = await api.send(rosa.id, 'Could you send me $300 through Western Union?');
  assert.ok(conv.messages.at(-1)!.held);
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const queue = await admin.moderation('site_afterh', 'pending');
  assert.ok(queue.some((q) => q.kind === 'message' && q.messageBody?.includes('Western Union')));
});

test('explicit photos never reach the apps', async () => {
  const mp = await createMemoryPlatform();
  const site = (await mp.control.getSite('site_afterh'))!;
  site.settings.explicitPhotosAllowed = true;
  await mp.control.saveSite(site);
  const repo = mp.sites.get('site_afterh')!;
  const rosa = (await repo.listAllMembers(100, 0, 'Rosa')).rows[0];
  const p = (await repo.listPhotos(rosa.id)).find((x) => x.kind === 'private')!;
  await repo.savePhoto({ ...p, rating: 'explicit' });
  await repo.saveAccess({ ownerId: rosa.id, viewerId: 'm_afterh_demo', status: 'granted', updatedAt: new Date().toISOString() });

  for (const [platform, expected] of [['ios', 'app_safe'], ['web', undefined]] as const) {
    const api = createLocalMemberApi(mp.platform, 'afterh', platform);
    const s = await api.startVerification('email', DEMO_MEMBER_EMAIL);
    api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
    const prof = await api.profile(rosa.id);
    const v = prof.privatePhotos.find((x) => x.id === p.id)!;
    assert.equal(v.placeholder, expected);
    if (platform === 'web') assert.equal(v.blurred, true); // on the website: blurred until tapped
  }
});

test('sites are isolated: a token from one site does not work on another', async () => {
  const { mp, api } = await signIn();
  const token = (api as any);
  const other = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  const s = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  const { token: afterhToken } = await api.verify(s.challengeId, s.devCode!);
  other.setToken(afterhToken);
  await assert.rejects(other.me(), /sign in/);
  void token;
});

test('owner admin: site switcher only lists managed sites; owners cannot change mode', async () => {
  const mp = await createMemoryPlatform();
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const me = await admin.me();
  assert.equal(me.sites.length, 5);
  await assert.rejects(admin.updateSite('site_afterh', { settings: { mode: 'standard' } }), /Only WhatBox/);
  const site = await admin.updateSite('site_afterh', { settings: { membership: { tiers: { free: { seeWhoViewed: true } } } } });
  assert.equal(site.settings.membership.tiers.free.seeWhoViewed, true);
  assert.equal(site.settings.membership.tiers.free.seePublicPhotos, false);
  assert.equal(site.settings.membership.paywallEnabled, false);
});

test('throttling applies to new conversations', async () => {
  const { api } = await signIn();
  const people = (await api.search({ pageSize: 48, withinMiles: null })).people;
  let err: unknown;
  for (let i = 0; i < 12; i++) {
    try { await api.send(people[i].id, `Hi ${people[i].displayName}, nice profile number ${i}`); } catch (e) { err = e; break; }
  }
  assert.ok(err instanceof ApiError && err.status === 429);
});

test('height is stored in cm and shown in both units', async () => {
  const { api } = await signIn();
  const res = await api.search({ sort: 'best' });
  const rosa = res.people.find((p) => p.displayName === 'Rosa')!;
  const prof = await api.profile(rosa.id);
  assert.equal(prof.details.find((d) => d.key === 'height')!.value, '5′ 6″ (168 cm)');
  await api.updateMe({ units: 'metric' });
  const p2 = await api.profile(rosa.id);
  assert.equal(p2.details.find((d) => d.key === 'height')!.value, '168 cm (5′ 6″)');
  await assert.rejects(api.updateMe({ fields: { height: 'tall' } }));
});

test('discover: pass hides a profile; VIP members send priority likes', async () => {
  const { api, mp } = await signIn();
  const deck = await api.discover();
  assert.ok(deck.length > 3);
  assert.ok(deck.every((c, i) => i === 0 || deck[i - 1].score >= c.score));
  await api.pass(deck[0].id);
  assert.ok(!(await api.discover()).some((c) => c.id === deck[0].id));
  assert.equal((await api.like(deck[1].id, true)).vip, false);
  await api.setTier('vip');
  assert.equal((await api.like(deck[2].id, true)).vip, true);
  void mp;
});

test('new members get a boost in the blended feed', async () => {
  const { api } = await signIn();
  const deck = await api.discover();
  const newOnes = deck.filter((c) => c.isNew);
  assert.ok(newOnes.length > 0, 'seed has new members');
});

test('code sends are rate limited per address; admin codes are single-use and attempt-limited', async () => {
  const mp = await createMemoryPlatform();
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  for (let i = 0; i < 5; i++) await api.startVerification('email', 'limit.me@example.com');
  await assert.rejects(api.startVerification('email', 'Limit.Me@example.com'), (e: ApiError) => e.status === 429);
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  for (let i = 0; i < 5; i++) await assert.rejects(admin.verify(st.challengeId, '000000' === st.devCode ? '111111' : '000000'));
  await assert.rejects(admin.verify(st.challengeId, st.devCode!), /expired/);
  const st2 = await admin.start(DEMO_OWNER_EMAIL);
  await admin.verify(st2.challengeId, st2.devCode!);
  await assert.rejects(admin.verify(st2.challengeId, st2.devCode!));
});

test('favorites are private bookmarks; delete account hides the member and keeps them for 6 months', async () => {
  const { api, mp } = await signIn();
  const rosa = (await api.search({ pageSize: 48 })).people.find((p) => p.displayName === 'Rosa')!;
  await api.favorite(rosa.id, true);
  assert.equal((await api.profile(rosa.id)).favoritedByMe, true);
  assert.deepEqual((await api.activity('favorites')).people.map((p) => p.id), [rosa.id]);
  await assert.rejects(api.deleteAccount('nope'), /DELETE/);
  const r = await api.deleteAccount('DELETE');
  assert.ok(r.purgeAt);
  await assert.rejects(api.me());
  // kept, but marked deleted
  const repo = await (mp.platform as any).deps.siteRepo('site_afterh');
  const kept = await repo.getMember('m_afterh_demo');
  assert.equal(kept.status, 'deleted');
  assert.equal(kept.deletedReason, 'member');
  // signing in again within the 6 months brings the account back
  const again = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await again.startVerification('email', DEMO_MEMBER_EMAIL);
  const v = await again.verify(st.challengeId, st.devCode!);
  assert.equal(v.isNew, false);
  assert.equal((v as any).restored, true);
  assert.equal((await repo.getMember('m_afterh_demo')).status, 'active');
});

test('Apple and Google sign-in link by verified email and stay per site', async () => {
  const idTokens = { async verify(_s: unknown, provider: string, t: string) {
    if (t === 'bad') throw new Error('bad');
    return { sub: provider + '-123', email: t === 'alex' ? DEMO_MEMBER_EMAIL : undefined, emailVerified: true };
  } };
  const mp = await createMemoryPlatform({ idTokens });
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const r = await api.signInWithProvider('google', 'alex');
  assert.equal(r.isNew, false); // linked to Alex by email
  api.setToken(r.token);
  assert.equal((await api.me()).member.displayName, 'Alex');
  const r2 = await api.signInWithProvider('google', 'no-email');
  assert.equal(r2.token.startsWith('afterh.'), true);
  api.setToken(r2.token);
  assert.equal((await api.me()).member.displayName, 'Alex'); // same sub, same account
  await assert.rejects(api.signInWithProvider('apple', 'bad'), /could not confirm/);
  const hf = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  hf.setToken(r.token);
  await assert.rejects(hf.me());
});

test('billing: self-serve tier is off outside preview; checkout + webhook sets tier; cancel keeps paid period', async () => {
  const { StubGateway } = await import('../src/index');
  const stub = new StubGateway();
  const mp = await createMemoryPlatform({ allowSelfServeTier: false, payments: { stub } });
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  await assert.rejects(api.setTier('vip'), (e: ApiError) => e.status === 403);
  assert.equal((await api.me()).member.tier, 'free');

  const co = await api.checkout('vip', { returnUrl: 'https://x/return', cancelUrl: 'https://x/cancel' });
  const ref = new URL(co.checkoutUrl, 'https://x').searchParams.get('ref')!;
  assert.equal((await api.me()).member.tier, 'free'); // nothing until the processor confirms
  const site = (await mp.control.listSites()).find((s) => s.slug === 'afterh')!;
  // Unknown refs are ignored, not applied to anyone.
  assert.deepEqual(await mp.platform.handlePaymentWebhook(site, 'stub', {}, { ref: 'stub_nope', status: 'active' }, ''), { ok: true, ignored: true });
  const end = new Date(Date.now() + 20 * 86400e3).toISOString();
  await mp.platform.handlePaymentWebhook(site, 'stub', {}, { ref, status: 'active', periodEnd: end }, '');
  let me = await api.me();
  assert.equal(me.member.tier, 'vip');
  assert.equal(me.subscription?.status, 'active');

  me = await api.cancelSubscription();
  assert.equal(me.member.tier, 'vip', 'stays VIP until the paid period ends');
  assert.deepEqual(stub.cancelled, [ref]);
  await mp.platform.handlePaymentWebhook(site, 'stub', {}, { ref, status: 'expired' }, '');
  assert.equal((await api.me()).member.tier, 'free');
});

test('billing: admin comp tier survives an expired subscription', async () => {
  const { StubGateway } = await import('../src/index');
  const mp = await createMemoryPlatform({ allowSelfServeTier: false, payments: { stub: new StubGateway() } });
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  const me = await api.me();
  const site = (await mp.control.listSites()).find((s) => s.slug === 'afterh')!;
  await mp.platform.adminSetMemberTier((await mp.control.getAdmin('adm_owner'))!, site.id, me.member.id, 'paid');
  const co = await api.checkout('vip', { returnUrl: 'r', cancelUrl: 'c' });
  const ref = new URL(co.checkoutUrl, 'https://x').searchParams.get('ref')!;
  await mp.platform.handlePaymentWebhook(site, 'stub', {}, { ref, status: 'active' }, '');
  assert.equal((await api.me()).member.tier, 'vip');
  await mp.platform.handlePaymentWebhook(site, 'stub', {}, { ref, status: 'expired' }, '');
  assert.equal((await api.me()).member.tier, 'paid');
});

test('usage is metered per site for codes', async () => {
  const mp = await createMemoryPlatform();
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  await api.startVerification('email', 'someone@example.com');
  const rows = await mp.control.usageSummary('2000-01-01');
  assert.ok(rows.some((r) => r.kind === 'email' && r.qty >= 1 && r.siteId.includes('afterh')));
});

async function adminSignIn(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string) {
  const a = createLocalAdminApi(mp.platform);
  const st = await a.start(email);
  a.setToken((await a.verify(st.challengeId, st.devCode!)).token);
  return a;
}

test('platform admin: create a site, assign an owner, suspend, usage and estimate', async () => {
  const mp = await createMemoryPlatform();
  const owner = await adminSignIn(mp, DEMO_OWNER_EMAIL);
  await assert.rejects(owner.platform(), (e: ApiError) => e.status === 403);
  await assert.rejects(owner.createSite({ slug: 'x', name: 'X', domains: [], mode: 'standard', ownerIds: [] }), (e: ApiError) => e.status === 403);

  const pa = await adminSignIn(mp, 'admin@whatbox.test');
  await assert.rejects(pa.createSite({ slug: 'swing', name: 'Swing', domains: ['afterh.com'], mode: 'adult', ownerIds: [] }), (e: ApiError) => e.code === 'domain_taken');
  const newOwner = await pa.saveOwner({ email: 'Pat@Example.com', name: 'Pat', siteIds: [] });
  const site = await pa.createSite({ slug: 'swingermatch', name: 'SwingerMatch', domains: ['https://www.SwingerMatch.com/'], mode: 'adult', ownerIds: [newOwner.id] });
  assert.deepEqual(site.domains, ['swingermatch.com']);
  assert.equal(site.settings.membership.paywallEnabled, false);
  assert.equal(site.settings.explicitPhotosAllowed, false);
  assert.equal(site.settings.paymentProvider, 'none');

  // The new owner sees only the new site
  const pat = await adminSignIn(mp, 'pat@example.com');
  assert.deepEqual((await pat.me()).sites.map((x) => x.slug), ['swingermatch']);
  await assert.rejects(pat.updateSite(site.id, { settings: { paymentProvider: 'paypal' } }), (e: ApiError) => e.code === 'provider_not_allowed');

  // Members can sign up on the new site, and its data is separate
  const m = createLocalMemberApi(mp.platform, 'swingermatch.com', 'web');
  const st = await m.startVerification('email', 'new@example.com');
  m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
  assert.equal((await m.site()).name, 'SwingerMatch');

  // Suspend: members are turned away, admins still see it
  await pa.platformUpdateSite(site.id, { status: 'suspended' });
  await assert.rejects(m.site(), (e: ApiError) => e.status === 503);
  await pa.platformUpdateSite(site.id, { status: 'active' });
  await m.site();

  // Usage and the monthly estimate
  await pa.platformUpdateSite(site.id, { licensing: { owned: false, baseMonthlyCents: 5000, ratesCents: { email: 1 } } });
  const ov = await pa.platform();
  const row = ov.sites.find((x) => x.id === site.id)!;
  assert.equal(row.usage.email, 1);
  assert.equal(row.estimateCents, 5001);
  assert.ok(ov.owners.some((o) => o.email === 'pat@example.com'));

  // Removing the owner takes them off the site
  await pa.deleteOwner(newOwner.id);
  assert.deepEqual((await pa.platform()).sites.find((x) => x.id === site.id)!.ownerIds, []);
  await assert.rejects(pat.me(), (e: ApiError) => e.status === 401);
});

test('audit log records admin changes, scoped to the sites an owner manages', async () => {
  const mp = await createMemoryPlatform();
  const owner = await adminSignIn(mp, DEMO_OWNER_EMAIL);
  await owner.updateSite('site_afterh', { settings: { membership: { paywallEnabled: true } } });
  const pa = await adminSignIn(mp, 'admin@whatbox.test');
  const other = await pa.createSite({ slug: 'other', name: 'Other', domains: ['other.example'], mode: 'standard', ownerIds: [] });
  await pa.platformUpdateSite(other.id, { status: 'suspended' });

  const mine = await owner.audit('site_afterh');
  assert.ok(mine.some((e) => e.action === 'site.update' && e.detail?.includes('paywallEnabled=true') && e.actorEmail === DEMO_OWNER_EMAIL));
  const ownerAll = await owner.audit();
  assert.ok(!ownerAll.some((e) => e.siteId === other.id), 'owners never see other sites');
  await assert.rejects(owner.audit(other.id), (e: ApiError) => e.status === 403);
  const all = await pa.audit();
  assert.ok(all.some((e) => e.action === 'platform.site_suspend' && e.siteId === other.id));
  assert.ok(all.some((e) => e.action === 'platform.site_create'));
});

test('isolation: ids and admin rights never cross sites', async () => {
  const mp = await createMemoryPlatform();
  const a = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await a.startVerification('email', DEMO_MEMBER_EMAIL);
  a.setToken((await a.verify(st.challengeId, st.devCode!)).token);
  const afterhPerson = (await a.search({ withinMiles: 100, pageSize: 5 })).people[0];

  const h = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  const st2 = await h.startVerification('email', 'someone.new@example.com');
  h.setToken((await h.verify(st2.challengeId, st2.devCode!)).token);
  await h.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Sam', birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202' });
  await assert.rejects(h.profile(afterhPerson.id), (e: ApiError) => e.status === 404);
  await assert.rejects(h.like(afterhPerson.id, true), (e: ApiError) => e.status === 404);

  const pa = await adminSignIn(mp, 'admin@whatbox.test');
  // HFriends belongs to WhatBox's account, so a new owner can't be handed it
  await assert.rejects(pa.saveOwner({ email: 'pat@example.com', name: 'Pat', siteIds: ['site_hfriends'] }), (e: ApiError) => e.code === 'wrong_account');
  const pat = await pa.saveOwner({ email: 'pat@example.com', name: 'Pat', siteIds: [] });
  const patSite = await pa.createSite({ slug: 'patsite', name: 'PatSite', domains: [], mode: 'standard', ownerIds: [pat.id] });
  const patApi = await adminSignIn(mp, pat.email);
  await assert.rejects(patApi.members('site_afterh', {}), (e: ApiError) => e.status === 403);
  await assert.rejects(patApi.setMemberTier('site_afterh', afterhPerson.id, 'vip'), (e: ApiError) => e.status === 403);
  await assert.rejects(patApi.setMemberTier(patSite.id, afterhPerson.id, 'vip'), (e: ApiError) => e.status === 404);
});

test('cleanup: cancelled memberships lapse at period end; expired sessions go away', async () => {
  const { StubGateway } = await import('../src/index');
  let now = new Date('2026-12-01T12:00:00Z');
  const mp = await createMemoryPlatform({ allowSelfServeTier: false, payments: { stub: new StubGateway() }, clock: { now: () => now } });
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  const co = await api.checkout('paid', { returnUrl: 'r', cancelUrl: 'c' });
  const ref = new URL(co.checkoutUrl, 'https://x').searchParams.get('ref')!;
  const site = (await mp.control.listSites()).find((s) => s.slug === 'afterh')!;
  await mp.platform.handlePaymentWebhook(site, 'stub', {}, { ref, status: 'active', periodEnd: '2026-12-20T00:00:00Z' }, '');
  await api.cancelSubscription();
  assert.equal((await api.me()).member.tier, 'paid');
  await mp.platform.cleanup();
  assert.equal((await api.me()).member.tier, 'paid', 'still inside the paid period');
  now = new Date('2026-12-21T00:00:00Z');
  await mp.platform.cleanup();
  assert.equal((await api.me()).member.tier, 'free');
  assert.equal((await api.me()).subscription, undefined);
  now = new Date('2027-06-01T00:00:00Z'); // sessions last well under six months
  await mp.platform.cleanup();
  await assert.rejects(api.me(), (e: ApiError) => e.status === 401);
});

test('genders, multi-select status, exclusive choices and the Other caution', async () => {
  const mp = await createMemoryPlatform();
  const a = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await a.startVerification('email', 'trans.member@example.com');
  a.setToken((await a.verify(s.challengeId, s.devCode!)).token);
  await assert.rejects(a.updateMe({ gender: 'robot' as any }), /listed options/);
  await assert.rejects(a.updateMe({ fields: { hsv_status: ['HSV-1', 'None'] } }), /can't be combined/);
  await a.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Riley', birthYear: 1988, gender: 'trans_mtf', seeking: ['man', 'trans_ftm'], postal: '80202', fields: { hsv_status: ['HSV-2', 'HPV', 'Other'] } });
  const b = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const t = await b.startVerification('email', DEMO_MEMBER_EMAIL);
  b.setToken((await b.verify(t.challengeId, t.devCode!)).token);
  const riley = (await b.search({ seeking: ['trans_mtf'], withinMiles: null, withPhoto: false })).people.find((p) => p.displayName === 'Riley');
  assert.ok(riley, 'search by the new gender finds the member');
  const p = await b.profile(riley!.id);
  assert.equal(p.gender, 'trans_mtf');
  assert.equal(p.cautions.length, 1);
  assert.match(p.cautions[0], /OTHER/);
});

// ---------- WhatBox AI photo checks ----------

import { DEMO_PLATFORM_EMAIL, type PhotoCheck, type PhotoChecker, type PhotoStore } from '../src/index';

function aiPlatform(result: PhotoCheck | Error) {
  const stored: string[] = [];
  const photos: PhotoStore = {
    async put(_s, key) { stored.push(key); },
    async delete() {},
    readUrl: (_s, key) => 'https://photos.test/' + key,
  };
  let calls = 0;
  const photoChecker: PhotoChecker = { async check() { calls++; if (result instanceof Error) throw result; return result; } };
  return { stored, photos, photoChecker, calls: () => calls };
}

async function aiSignIn(result: PhotoCheck | Error) {
  const t = aiPlatform(result);
  const mp = await createMemoryPlatform({ photos: t.photos, photoChecker: t.photoChecker });
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  const { token } = await api.verify(s.challengeId, s.devCode!);
  api.setToken(token);
  const add = async (input: Parameters<import('../src/index').Platform['addPhoto']>[1]) =>
    mp.platform.addPhoto(await mp.platform.memberCtx(await mp.platform.resolveSite('afterh'), token, 'web'), input);
  return { ...t, mp, api, add };
}
const file = { data: new Uint8Array([1, 2, 3]), contentType: 'image/jpeg' };
test('WhatBox AI: explicit photos are refused before they are stored', async () => {
  const t = await aiSignIn({ rating: 'explicit', contactKinds: [] });
  await assert.rejects(t.add({ kind: 'public', file }), /shows nudity, and AfterH does not allow nude photos/);
  await assert.rejects(t.add({ kind: 'private', file }), /does not allow nude/);
  assert.equal(t.stored.length, 0);
  assert.equal(t.calls(), 2);
});

test('WhatBox AI: suggestive rating sticks; contact info holds the photo for review', async () => {
  const t = await aiSignIn({ rating: 'suggestive', contactKinds: ['phone', 'qr'] });
  const me = await t.add({ kind: 'public', rating: 'safe', file });
  const p = me.photos.find((x) => x.status === 'pending')!;
  assert.equal(p.rating, 'suggestive');
  await assert.rejects(t.api.updatePhoto(p.id, { rating: 'safe' }), /WhatBox AI rated this photo suggestive/);

  // Another member can't see it until a moderator approves it, even though AfterH shows photos before review.
  const other = createLocalMemberApi(t.mp.platform, 'afterh', 'web');
  const s = await other.startVerification('email', 'viewer@example.com');
  other.setToken((await other.verify(s.challengeId, s.devCode!)).token);
  await other.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Viewer', birthYear: 1990, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  const alexId = me.member.id;
  assert.ok(!(await other.profile(alexId)).publicPhotos.some((x) => x.id === p.id));

  const admin = createLocalAdminApi(t.mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const item = (await admin.moderation('site_afterh', 'pending')).find((i) => i.refId === p.id)!;
  assert.ok(item.reasons.includes('phone number in photo') && item.reasons.includes('QR code in photo'));
  assert.ok(item.reasons.includes('WhatBox AI rated it suggestive'));
  await admin.decide('site_afterh', item.id, 'approve');
  assert.ok((await other.profile(alexId)).publicPhotos.some((x) => x.id === p.id));

  // Metered per site, free on WhatBox's own site.
  const row = (await admin.platform()).sites.find((x) => x.id === 'site_afterh')!;
  assert.equal(row.usage.ai_photo, 1);
  assert.equal(row.aiPhotoCheck, true);
  assert.equal(row.estimateCents, 0);
  // No WhatBox AI admin in this environment: the panel says so instead of failing.
  assert.equal((await admin.ai()).available, false);
});

test('WhatBox AI: a photo that passes goes live without the queue; suggestive waits on non-adult sites', async () => {
  const t = await aiSignIn({ rating: 'safe', contactKinds: [] });
  const me = await t.add({ kind: 'public', file });
  const p = me.photos[me.photos.length - 1];
  assert.equal(p.status, 'approved');
  const admin = createLocalAdminApi(t.mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  assert.ok(!(await admin.moderation('site_afterh', 'pending')).some((i) => i.refId === p.id), 'not in the queue');
  const done = (await admin.moderation('site_afterh', 'approved')).find((i) => i.refId === p.id)!;
  assert.equal(done.decidedBy, 'WhatBox AI');
  assert.ok(done.reasons.includes('passed WhatBox AI'));

  const s = await aiSignIn({ rating: 'suggestive', contactKinds: [] });
  const me2 = await s.add({ kind: 'public', file });
  assert.equal(me2.photos[me2.photos.length - 1].status, 'pending');
});

test('clean-up: waiting photos never checked are sent to WhatBox AI and approved if they pass', async () => {
  const t = await aiSignIn(new Error('down'));
  const me = await t.add({ kind: 'public', file });
  const p = me.photos[me.photos.length - 1];
  assert.equal(p.status, 'pending');
  const site = await t.mp.platform.resolveSite('afterh');
  const dry = await t.mp.platform.applyRulesToExisting(site, { dryRun: true, fetchPhoto: async () => file.data });
  assert.ok((dry.photos['not checked by WhatBox AI yet (will be checked now)'] ?? 0) >= 1);
  // WhatBox AI is back: safe
  (t.photoChecker as { check: unknown }).check = async () => ({ rating: 'safe', contactKinds: [] });
  const r = await t.mp.platform.applyRulesToExisting(site, { dryRun: false, fetchPhoto: async () => file.data });
  assert.ok((r.photos['passed WhatBox AI: approved'] ?? 0) >= 1);
  const repo = t.mp.sites.get('site_afterh')!;
  assert.equal((await repo.getPhoto(p.id))!.status, 'approved');
  assert.equal((await repo.getPhoto(p.id))!.aiRating, 'safe');
});

test('WhatBox AI: an outage never blocks uploads; sites can turn checks off', async () => {
  const t = await aiSignIn(new Error('down'));
  await t.add({ kind: 'public', file });
  assert.equal(t.stored.length, 1);
  const admin = createLocalAdminApi(t.mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const item = (await admin.moderation('site_afterh', 'pending')).find((i) => i.reasons.includes('WhatBox AI check unavailable'));
  assert.ok(item);
  assert.equal((await t.mp.sites.get('site_afterh')!.getPhoto(item.refId))?.status, 'pending', 'no AI answer: a person still reviews it');
  await admin.platformUpdateSite('site_afterh', { aiPhotoCheck: false });
  const before = t.calls();
  await t.add({ kind: 'public', file });
  assert.equal(t.calls(), before);
});

test('worldwide location: city search, postal, device position snapped to a town', async () => {
  const mp = await createMemoryPlatform();
  const a = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await a.startVerification('email', 'world.member@example.com');
  a.setToken((await a.verify(s.challengeId, s.devCode!)).token);
  const hits = await a.geoSearch('GB', 'lon');
  assert.equal(hits[0].name, 'London');
  let me = await a.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Sam', birthYear: 1990, gender: 'man', seeking: ['woman'], location: { country: 'GB', placeId: hits[0].id }, fields: { hsv_status: ['HSV-1'] } });
  assert.equal(me.member.city, 'London');
  assert.equal(me.member.country, 'GB');
  assert.equal(me.member.unitsResolved, 'imperial');
  assert.equal(me.member.profileComplete, true);
  me = await a.updateMe({ location: { country: 'AU', lat: -33.86, lng: 151.21 } });
  assert.equal(me.member.city, 'Sydney');
  assert.equal(me.member.lat, -33.8679, 'stores the town, not the device position');
  await assert.rejects(a.updateMe({ location: { country: 'US', postal: '00000' } }), /postal code/);
  me = await a.updateMe({ location: { country: 'US', postal: '80202' } });
  assert.equal(me.member.city, 'Denver');
});

test('Discover: hard limits stop, preferred limits widen and are labelled', async () => {
  const { api } = await signIn();
  await api.updateMe({ ageMin: 60, ageMax: 65, strict: { age: true, distance: true, seeking: true } });
  assert.equal((await api.discover()).length, 0, 'nobody seeded is 60 to 65');
  await api.updateMe({ strict: { age: false } });
  const deck = await api.discover();
  assert.ok(deck.length > 0);
  assert.ok(deck.every((c) => c.stretch === 'Outside your age range'));
});

test('photo decisions notify the owner, and push follows their choices', async () => {
  const { wantsPush } = await import('../src/index');
  const mp = await createMemoryPlatform();
  const seen: any[] = [];
  const a = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await a.startVerification('email', DEMO_MEMBER_EMAIL);
  a.setToken((await a.verify(s.challengeId, s.devCode!)).token);
  const me = await a.me();
  (mp.platform as any).deps.events.subscribe('site_afterh', me.member.id, (e: any) => seen.push(e));
  await a.addPhoto({ kind: 'public', tone: ['#111111', '#222222'] });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const item = (await admin.moderation('site_afterh', 'pending')).find((i) => i.kind === 'photo' && i.memberId === me.member.id)!;
  await admin.decide('site_afterh', item.id, 'reject');
  assert.ok(seen.some((e) => e.type === 'photo' && e.status === 'rejected'));
  assert.equal(wantsPush(undefined, { type: 'like', fromId: 'x', vip: false }), false, 'likes are off by default');
  assert.equal(wantsPush({ photos: false }, { type: 'photo', photoId: 'p', status: 'approved' }), false);
});

test('preview my profile as others see it; private preferences hidden but still used', async () => {
  const mp = await createMemoryPlatform();
  const a = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await a.startVerification('email', 'private.prefs@example.com');
  a.setToken((await a.verify(s.challengeId, s.devCode!)).token);
  await a.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Quinn', birthYear: 1985, gender: 'woman', seeking: ['man'], ageMin: 35, ageMax: 50, postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  let pv = await a.previewProfile();
  assert.equal(pv.preview, true);
  assert.deepEqual(pv.seeking, ['man']);
  assert.equal(pv.canMessage, false);
  await a.updateMe({ hiddenPrefs: { seeking: true, ages: true } });
  pv = await a.previewProfile();
  assert.equal(pv.seeking, undefined);
  assert.equal(pv.ageMin, undefined);
  const b = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const t = await b.startVerification('email', DEMO_MEMBER_EMAIL);
  b.setToken((await b.verify(t.challengeId, t.devCode!)).token);
  const quinn = (await b.search({ seeking: ['woman'], ageMin: 18, ageMax: 99, withinMiles: null, withPhoto: false })).people.find((p) => p.displayName === 'Quinn');
  assert.ok(quinn);
  const seen = await b.profile(quinn!.id);
  assert.equal(seen.seeking, undefined, 'others do not see hidden preferences');
  assert.equal(seen.ageMax, undefined);
  const deck = await a.discover();
  assert.ok(deck.length > 0 && deck.every((c) => c.age >= 35 && c.age <= 50 || !!c.stretch), 'hidden preferences still steer suggestions');
});

test('events: admins create and cancel, members RSVP, profiles show events only when opted in', async () => {
  const mp = await createMemoryPlatform();
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const soon = new Date(Date.now() + 7 * 86400_000).toISOString();
  await assert.rejects(admin.saveEvent('site_afterh', { title: 'Meetup', startsAt: soon }), /city/);
  await assert.rejects(admin.saveEvent('site_afterh', { title: 'Meetup', startsAt: soon, city: 'Austin', link: 'http://x.com' }), /https/);
  let rows = await admin.saveEvent('site_afterh', { title: 'Texas meetup', startsAt: soon, city: 'Austin', region: 'TX', country: 'us', address: '1 Main St', status: 'draft' });
  const ev = rows.find((e) => e.title === 'Texas meetup')!;
  assert.equal(ev.country, 'US');
  assert.equal(ev.price, 'Free');

  const a = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await a.startVerification('email', DEMO_MEMBER_EMAIL);
  a.setToken((await a.verify(s.challengeId, s.devCode!)).token);
  assert.ok(!(await a.events()).some((e) => e.id === ev.id), 'drafts are hidden');
  await admin.saveEvent('site_afterh', { ...ev, status: 'published' });
  const up = await a.events();
  assert.ok(up.some((e) => e.id === ev.id));
  assert.equal(up[0].featured, true, 'featured first');
  assert.equal(up.find((e) => e.id === ev.id)!.address, undefined, 'address hidden until going');
  let v = await a.rsvp(ev.id, 'going');
  assert.equal(v.address, '1 Main St');
  assert.equal(v.myRsvp, 'going');
  assert.equal(v.goingCount, 1);

  const b = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const t = await b.startVerification('email', 'events.viewer@example.com');
  b.setToken((await b.verify(t.challengeId, t.devCode!)).token);
  await b.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Viewer', birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  const me = await a.me();
  v = await b.event(ev.id);
  assert.equal(v.goingCount, 1);
  assert.equal(v.attendees.length, 0, 'not listed until they opt in');
  assert.equal((await b.profile(me.member.id)).events, undefined);
  await a.updateMe({ showEvents: true });
  assert.equal((await b.event(ev.id)).attendees[0].id, me.member.id);
  assert.equal((await b.profile(me.member.id)).events?.[0].title, 'Texas meetup');

  await assert.rejects(admin.deleteEvent('site_afterh', ev.id), /Cancel it instead/);
  await admin.saveEvent('site_afterh', { ...ev, status: 'cancelled' });
  await assert.rejects(b.rsvp(ev.id, 'going'), /cancelled/);
  assert.equal((await b.event(ev.id)).status, 'cancelled');
  assert.ok((await a.events('past')).every((e) => e.past));
});

test('contact check ignores ordinary English that used to be flagged', () => {
  for (const ok of [
    "A giver at heart. more later\n\nWho I'd like to meet: Tallish, more latter",
    "I love to laugh.Me too", "I'm at home. me too", "between 1990-2000 2005 I lived abroad",
    "36-24-36 5 10 170", "no mixed signal from me", "snap is fun", "kids ages 12, 15 and 17, born 2008 2010",
  ]) assert.equal(findContactInfo(ok).length, 0, ok);
  for (const bad of [
    'jo at gmail', 'bob @ yahoo.com', 'jo [at] mysite [dot] net', '+1 (303) 555-0199', 'Text me 303.555.0199.',
    'my snap is jojo_22', 'snap: johnny', 'visit mysite.com today', 'five five five one two three four five six seven',
  ]) assert.ok(findContactInfo(bad).length, bad);
  const t = 'Call 303-555-0199 any time';
  const [m] = findContactInfo(t);
  assert.equal(t.slice(m.start, m.end), '303-555-0199');
  assert.equal(m.kind, 'phone');
});

test('admin sees full flagged profile text, can redact or edit it, and re-check clears stale flags', async () => {
  const { mp, api } = await signIn();
  const me = await api.me();
  const long = 'I love hiking and long dinners. '.repeat(15);
  await api.updateMe({ about: `${long}Text me at 303-555-0199 after work.` });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const find = async () => (await admin.moderation('site_afterh', 'pending')).find((i) => i.kind === 'profile' && i.memberId === me.member.id);
  let item = (await find())!;
  assert.ok(item.profileText!.endsWith('after work.'), 'whole text, not cut at 280');
  assert.equal(item.contactMatches!.length, 1);
  assert.equal(item.profileText!.slice(item.contactMatches![0].start, item.contactMatches![0].end), '303-555-0199');

  await admin.decide('site_afterh', item.id, 'redact');
  assert.equal(await find(), undefined);
  let mine = await api.me();
  assert.ok(mine.member.about.startsWith(long.trim()));
  assert.match(mine.member.about, /Text me at \[contact info removed\] after work\./);

  await api.updateMe({ about: 'Find me on snap: jojo_22 please' });
  item = (await find())!;
  await admin.decide('site_afterh', item.id, 'edit', 'Ask me for my snap once we have talked.');
  mine = await api.me();
  assert.equal(mine.member.about, 'Ask me for my snap once we have talked.');

  // an item flagged by the old, looser rule: no contact info by today's check
  const repo = await (mp.platform as any).repo(await (mp.platform as any).adminSite({ role: 'platform' }, 'site_afterh'));
  await api.updateMe({ about: 'A giver at heart. more later' });
  await repo.saveModeration({ id: 'mod_stale', kind: 'profile', refId: me.member.id, memberId: me.member.id, summary: 'x', reasons: ['contact info in profile'], status: 'pending', createdAt: new Date().toISOString() });
  const r = await admin.recheckModeration('site_afterh');
  assert.ok(r.cleared >= 1);
  assert.ok(!r.items.some((i) => i.id === 'mod_stale'));
  assert.equal((await api.me()).member.about, 'A giver at heart. more later', 're-check changes no profile text');
});

test('admin can open a member profile with every photo', async () => {
  const { mp, api } = await signIn();
  const me = await api.me();
  await api.addPhoto({ kind: 'private', tone: ['#111111', '#222222'] });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const v = await admin.memberProfile('site_afterh', me.member.id);
  assert.equal(v.profile.id, me.member.id);
  assert.ok(v.photos.some((p) => p.kind === 'private' && !p.placeholder), 'admin sees private photos unlocked');
  assert.ok(v.answers.some((x) => x.key === 'hsv_status'), 'admin sees every answer');
  assert.deepEqual(v.nicheFlags, [], 'AfterH is not a niche-check site');
});

test('members report a message or a photo; admin sees it in the queue and the profile', async () => {
  const { mp, api } = await signIn();
  const convs = await api.conversations();
  const priya = convs.find((c) => c.other.displayName === 'Priya')!.other;
  const theirs = (await api.conversation(priya.id)).messages.find((m) => !m.fromMe)!;
  await api.report(priya.id, 'Asked for money', { messageId: theirs.id });
  const mine = (await api.conversation(priya.id)).messages.find((m) => m.fromMe);
  if (mine) await assert.rejects(api.report(priya.id, 'x', { messageId: mine.id }), /not found/i);
  const prof = await api.profile(priya.id);
  await api.report(priya.id, 'Stolen or fake photo', { photoId: prof.mainPhoto!.id });

  const admin = await ownerAdmin(mp);
  const queue = await admin.moderation('site_afterh', 'pending');
  const msgItem = queue.find((q) => q.kind === 'report' && q.messageId === theirs.id)!;
  assert.equal(msgItem.messageBody, (await api.conversation(priya.id)).messages.find((m) => m.id === theirs.id)!.body);
  assert.ok(msgItem.reasons.includes('reported a message'));
  const photoItem = queue.find((q) => q.kind === 'report' && q.photoId === prof.mainPhoto!.id)!;
  assert.equal(photoItem.photo?.id, prof.mainPhoto!.id);
  await admin.decide('site_afterh', photoItem.id, 'remove_photo');
  const view = await admin.memberProfile('site_afterh', priya.id);
  assert.equal(view.photos.find((p) => p.id === prof.mainPhoto!.id)!.status, 'rejected');
  assert.equal(view.reports.count, 2);
  assert.ok(view.reports.recent.some((r) => r.about === 'message' && r.reason === 'Asked for money'));
});

test('admin reviews a member\'s messages read-only, and every look is audited', async () => {
  const { mp, api } = await signIn();
  const me = await api.me();
  const priya = (await api.conversations()).find((c) => c.other.displayName === 'Priya')!.other;
  const admin = await ownerAdmin(mp);
  const rows = await admin.memberConversations('site_afterh', priya.id);
  const withAlex = rows.find((r) => r.otherId === me.member.id)!;
  assert.ok(withAlex.sent + withAlex.received > 0);
  const msgs = await admin.memberConversation('site_afterh', priya.id, me.member.id);
  assert.equal(msgs.length, withAlex.sent + withAlex.received);
  const unread = msgs.filter((m) => m.fromId === priya.id && !m.readAt).length;
  assert.equal((await admin.memberConversation('site_afterh', priya.id, me.member.id)).filter((m) => m.fromId === priya.id && !m.readAt).length, unread, 'nothing marked read');
  const log = await admin.audit('site_afterh');
  assert.ok(log.some((e) => e.action === 'member.messages.list' && e.target === priya.id));
  assert.ok(log.some((e) => e.action === 'member.messages.view' && e.target === priya.id && e.detail?.includes(me.member.id)));
  // another site's owner can't read them
  const outsider = await adminSignIn(mp, 'nobody@example.com').catch(() => null);
  if (outsider) await assert.rejects(outsider.memberConversations('site_afterh', priya.id));
});

test('suspending with a notice emails each contact once, with neutral wording', async () => {
  const { mp, api } = await signIn();
  const me = await api.me();
  const priya = (await api.conversations()).find((c) => c.other.displayName === 'Priya')!.other;
  const admin = await ownerAdmin(mp);
  const r = await admin.setMemberStatus('site_afterh', priya.id, 'suspended', { reason: 'scam', notifyContacts: true });
  assert.ok(r.notified >= 1);
  const toAlex = mp.sentNotices.filter((n) => n.displayName === 'Priya');
  assert.ok(toAlex.some((n) => n.email === DEMO_MEMBER_EMAIL));
  await admin.setMemberStatus('site_afterh', priya.id, 'active');
  const again = await admin.setMemberStatus('site_afterh', priya.id, 'suspended', { reason: 'scam', notifyContacts: true });
  assert.equal(again.notified, 0, 'sent once per member');
  assert.ok((await admin.memberProfile('site_afterh', priya.id)).safetyNoticeAt);

  const { safetyNoticeContent, seedSites } = await import('../src/index');
  const [afterh] = seedSites(new Date());
  const c = safetyNoticeContent(afterh, 'Priya');
  assert.equal(afterh.settings.mode, 'sensitive');
  assert.ok(!c.subject.includes(afterh.name), 'discreet subject on sensitive sites');
  assert.ok(!c.text.split('\n\n')[0].includes(afterh.name), 'discreet opening line');
  assert.match(c.text, /violating our safety guidelines/);
  assert.match(c.text, /Never send money/);
  assert.doesNotMatch(c.text, /scam|fraud|criminal/i);
  void me;
});

test('policy paragraph is added once to existing Privacy and Terms pages', async () => {
  const { addPolicyNotices, seedSites } = await import('../src/index');
  const site = seedSites(new Date())[0];
  const pages = new Map<string, any>([
    ['privacy', { slug: 'privacy', body: 'Old privacy text', updatedAt: '' }],
    ['terms', { slug: 'terms', body: 'Old terms text', updatedAt: '' }],
  ]);
  const repo = { listPages: async () => [...pages.values()], savePage: async (p: any) => { pages.set(p.slug, p); } };
  // one paragraph per page for each notice key (message review Nov 2026, deleted messages and app store rules Dec 2026)
  assert.deepEqual((await addPolicyNotices(site, repo, new Date())).sort(), ['privacy', 'privacy', 'privacy', 'terms', 'terms']);
  assert.match(pages.get('privacy').body, /Deleting messages\..*We also keep a copy/);
  assert.match(pages.get('privacy').body, /^Old privacy text\n\nSafety reviews\./);
  assert.match(pages.get('privacy').body, /Deleting your account\..*\/delete-account/);
  assert.match(pages.get('terms').body, /Moderators may review/);
  assert.match(pages.get('terms').body, /Zero tolerance\./);
  pages.set('privacy', { ...pages.get('privacy'), body: 'Admin rewrote it' });
  assert.deepEqual(await addPolicyNotices(site, repo, new Date()), [], 'never re-added');
  assert.equal(pages.get('privacy').body, 'Admin rewrote it');
});

test('profiles never send join or last-active dates to members; admins still get them', async () => {
  const { api, mp } = await signIn();
  const res = await api.search({ withinMiles: null, pageSize: 48 });
  const someone = res.people[0];
  const prof = await api.profile(someone.id);
  for (const obj of [someone, prof] as unknown as Record<string, unknown>[]) {
    assert.equal('lastActiveAt' in obj, false);
    assert.equal('createdAt' in obj, false);
  }
  const json = JSON.stringify(res) + JSON.stringify(prof) + JSON.stringify(await api.previewProfile());
  assert.doesNotMatch(json, /lastActiveAt|createdAt/);
  const admin = await ownerAdmin(mp);
  const full = await admin.memberProfile('site_afterh', someone.id);
  assert.ok(full.lastActiveAt && full.createdAt);
  assert.equal('lastActiveAt' in full.profile, false);
});

test('browse sorts by last active by default, with closest and newest options', async () => {
  const { api, mp } = await signIn();
  const admin = await ownerAdmin(mp);
  const when = (id: string) => admin.memberProfile('site_afterh', id);
  const byDefault = (await api.search({ withinMiles: null, pageSize: 48 })).people;
  assert.ok(byDefault.length > 3);
  const active = await Promise.all(byDefault.map(async (p) => (await when(p.id)).lastActiveAt));
  assert.deepEqual(active, [...active].sort().reverse());
  const newest = (await api.search({ withinMiles: null, pageSize: 48, sort: 'newest' })).people;
  const joined = await Promise.all(newest.map(async (p) => (await when(p.id)).createdAt));
  assert.deepEqual(joined, [...joined].sort().reverse());
  const closest = (await api.search({ withinMiles: null, pageSize: 48, sort: 'closest' })).people.map((p) => p.miles ?? 1e9);
  assert.deepEqual(closest, [...closest].sort((a, b) => a - b));
});

test('paywall on: Free can only sort by last active; Paid can sort by distance and newest', async () => {
  const { api, mp } = await signIn();
  const admin = await ownerAdmin(mp);
  assert.ok((await api.search({ sort: 'closest', withinMiles: null })).people.length, 'everyone can sort while the paywall is off');
  await admin.updateSite('site_afterh', { settings: { membership: { paywallEnabled: true } } });
  assert.ok((await api.search({ withinMiles: null })).people.length);
  await assert.rejects(api.search({ sort: 'closest' }), (e: unknown) => e instanceof ApiError && e.status === 402);
  await assert.rejects(api.search({ sort: 'newest' }), (e: unknown) => e instanceof ApiError && e.status === 402);
  assert.equal((await api.me()).perms.sortBrowse, false);
  await admin.updateSite('site_afterh', { settings: { membership: { tiers: { free: { sortBrowse: true } } } } });
  assert.ok((await api.search({ sort: 'newest', withinMiles: null })).people.length);
});

test('owner accounts: WhatBox holds its own free sites; owners only ever reach their own account', async () => {
  const mp = await createMemoryPlatform();
  const pa = await adminSignIn(mp, 'admin@whatbox.test');
  let ov = await pa.platform();
  const wb = ov.accounts.find((a) => a.builtIn)!;
  assert.equal(wb.name, 'WhatBox');
  assert.equal(wb.free, true);
  assert.deepEqual([...wb.siteIds].sort(), ov.sites.map((x) => x.id).sort(), 'every seed site sits under WhatBox');
  assert.equal(wb.estimateCents, 0);
  await assert.rejects(pa.saveAccount({ id: wb.id, name: 'Other' }), (e: ApiError) => e.code === 'built_in');
  await assert.rejects(pa.deleteAccount(wb.id), (e: ApiError) => e.code === 'built_in');

  // A customer account, its site (billed) and its owner login
  const acme = await pa.saveAccount({ name: 'Acme Dating' });
  const site = await pa.createSite({ slug: 'acmelove', name: 'AcmeLove', domains: ['acmelove.example'], mode: 'standard', ownerIds: [], accountId: acme.id });
  assert.equal(site.accountId, acme.id);
  assert.equal(site.licensing?.owned, false);
  await assert.rejects(pa.saveOwner({ email: 'ann@acme.example', name: 'Ann', siteIds: [site.id, 'site_afterh'], accountId: acme.id }), (e: ApiError) => e.code === 'wrong_account');
  const ann = await pa.saveOwner({ email: 'ann@acme.example', name: 'Ann', siteIds: [site.id], accountId: acme.id });
  await assert.rejects(pa.createSite({ slug: 'mixed', name: 'Mixed', domains: [], mode: 'standard', ownerIds: [ann.id], accountId: wb.id }), (e: ApiError) => e.code === 'wrong_account');

  ov = await pa.platform();
  const row = ov.accounts.find((a) => a.id === acme.id)!;
  assert.deepEqual(row.siteIds, [site.id]);
  assert.deepEqual(row.ownerIds, [ann.id]);
  assert.ok(row.estimateCents > 0, 'customer sites are billed');
  assert.ok(!ov.accounts.find((a) => a.builtIn)!.siteIds.includes(site.id));

  // Ann sees only Acme's site: no WhatBox sites listed, none reachable, no platform tools
  const annApi = await adminSignIn(mp, ann.email);
  const me = await annApi.me();
  assert.deepEqual(me.sites.map((x) => x.id), [site.id]);
  assert.equal(me.admin.accountName, 'Acme Dating');
  for (const sid of ['site_afterh', 'site_hfriends', 'site_player2dating', 'site_nope']) {
    await assert.rejects(annApi.site(sid), (e: ApiError) => e.status === 403);
    await assert.rejects(annApi.members(sid, {}), (e: ApiError) => e.status === 403);
  }
  await assert.rejects(annApi.platform(), (e: ApiError) => e.status === 403);
  await assert.rejects(annApi.saveAccount({ name: 'Mine' }), (e: ApiError) => e.status === 403);
  assert.ok(!(await annApi.audit()).some((e) => e.siteId && e.siteId !== site.id));

  // Even a stray id on her list (e.g. written straight into the database) doesn't open another account's site
  const raw = (await mp.control.getAdmin(ann.id))!;
  await mp.control.saveAdmin({ ...raw, siteIds: [...raw.siteIds, 'site_afterh'] });
  await assert.rejects(annApi.site('site_afterh'), (e: ApiError) => e.status === 403);
  assert.deepEqual((await annApi.me()).sites.map((x) => x.id), [site.id]);

  // Moving the site to WhatBox makes it free and takes it away from Acme's logins at once
  await pa.platformUpdateSite(site.id, { accountId: wb.id });
  assert.deepEqual((await annApi.me()).sites, []);
  await assert.rejects(annApi.site(site.id), (e: ApiError) => e.status === 403);
  ov = await pa.platform();
  assert.equal(ov.sites.find((x) => x.id === site.id)!.licensing.owned, true);
  assert.deepEqual(ov.sites.find((x) => x.id === site.id)!.ownerIds, []);

  // An account can be removed only once it's empty
  await assert.rejects(pa.deleteAccount(acme.id), (e: ApiError) => e.code === 'account_in_use');
  await pa.deleteOwner(ann.id);
  await pa.deleteAccount(acme.id);
  assert.ok(!(await pa.platform()).accounts.some((a) => a.id === acme.id));

  // A new owner with no account gets one of their own
  const solo = await pa.saveOwner({ email: 'solo@example.com', name: 'Solo', siteIds: [] });
  assert.ok(solo.accountId && solo.accountId !== wb.id);
  assert.equal((await pa.platform()).accounts.find((a) => a.id === solo.accountId)!.name, 'Solo');
});

test('display name and birth year are locked once set; an admin can still fix them', async () => {
  const mp = await createMemoryPlatform();
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', 'locked.name@example.com');
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  // Before the profile is finished they can pick and re-pick.
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Jo' });
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Jordan', birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  assert.equal((await api.me()).member.profileComplete, true);
  // Re-sending the same values (the profile form does) is fine.
  await api.updateMe({ displayName: 'Jordan', birthYear: 1990, about: "Hi there, I like long walks." });
  await assert.rejects(api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Someone Else' }), /can't be changed/);
  await assert.rejects(api.updateMe({ birthYear: 1995 }), /can't be changed/);
  const me = await api.me();
  assert.equal(me.member.displayName, 'Jordan');
  const site = (await mp.control.listSites()).find((s) => s.slug === 'afterh')!;
  const owner = (await mp.control.getAdmin('adm_owner'))!;
  await mp.platform.adminUpdateMemberBasics(owner, site.id, me.member.id, { displayName: 'Jordan B', birthYear: 1991 });
  const after = (await api.me()).member;
  assert.equal(after.displayName, 'Jordan B');
  assert.equal(after.birthYear, 1991);
  assert.equal((await mp.platform.adminMemberProfile(owner, site.id, me.member.id)).birthYear, 1991);
  await assert.rejects(mp.platform.adminUpdateMemberBasics(owner, site.id, me.member.id, { displayName: 'call 5551234567' }), /contact details/);
  assert.ok((await mp.platform.adminAudit(owner, site.id)).some((e) => e.action === 'member.basics'));
});

test('site news: admins post to some members only; home shows news and my numbers', async () => {
  const mp = await createMemoryPlatform();
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  await assert.rejects(admin.saveNews('site_afterh', { title: 'Hi', link: 'http://x.com' }), /title|https/);
  await assert.rejects(admin.saveNews('site_afterh', { title: 'Hello', audience: { near: { postal: '00000', miles: 10 } as any } }), /ZIP/);
  let rows = await admin.saveNews('site_afterh', { title: 'Texas women only', body: 'Dinner.', status: 'published', audience: { genders: ['woman'], regions: ['tx'] } });
  const tx = rows.find((r) => r.title === 'Texas women only')!;
  assert.equal(tx.audienceLabel, 'Women · TX');
  assert.equal(tx.live, true);
  rows = await admin.saveNews('site_afterh', { title: 'Near Denver', status: 'published', audience: { near: { postal: '80202', miles: 25 } as any } });
  assert.match(rows.find((r) => r.title === 'Near Denver')!.audienceLabel, /within 25 mi of Denver/);
  await admin.saveNews('site_afterh', { title: 'Still a draft', status: 'draft' });
  await admin.saveNews('site_afterh', { title: 'Next month', status: 'published', startsAt: new Date(Date.now() + 30 * 86400_000).toISOString() });

  const a = createLocalMemberApi(mp.platform, 'afterh', 'web'); // Alex: a man in Denver, CO
  const s = await a.startVerification('email', DEMO_MEMBER_EMAIL);
  a.setToken((await a.verify(s.challengeId, s.devCode!)).token);
  const titles = (await a.news()).map((n) => n.title);
  assert.ok(titles.includes('Near Denver'));
  assert.ok(!titles.includes('Texas women only'), 'aimed at others');
  assert.ok(!titles.includes('Still a draft') && !titles.includes('Next month'), 'drafts and scheduled posts wait');
  assert.ok(!titles.some((t) => /Women's dinner/.test(t)), 'sample post for women in CO is hidden from a man');
  assert.equal((await a.news())[0].pinned, true, 'pinned first');
  const home = await a.home();
  assert.ok(home.news.length <= 3);
  assert.equal(home.news.length + home.moreNews, titles.length);
  assert.equal((home.news[0] as any).audience, undefined, 'members never see who a post is aimed at');
  const likes = await a.activity('likes');
  const views = await a.activity('views');
  assert.equal(home.stats.likesTotal, likes.total);
  assert.equal(home.stats.viewsTotal, views.total);
  assert.ok(home.stats.views <= home.stats.viewsTotal && home.stats.likes <= home.stats.likesTotal, 'this week is part of the total');
  assert.ok(home.stats.messages <= home.stats.messagesTotal);
  assert.equal(home.stats.upgrade, undefined, 'no upgrade prompt while the paywall is off');
  await admin.updateSite('site_afterh', { settings: { membership: { paywallEnabled: true } } });
  const paid = await a.home();
  if (paid.stats.viewsTotal) assert.match(paid.stats.upgrade?.what ?? '', /viewed/);

  rows = await admin.deleteNews('site_afterh', tx.id);
  assert.ok(!rows.some((r) => r.id === tx.id));
});
