import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, StubIdVerifier } from '../src/index';

const SITE = 'site_afterh';

async function setup() {
  const stub = new StubIdVerifier();
  const mp = await createMemoryPlatform({ idVerifiers: { stub } });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const member = async (email: string, name: string, birthYear = 1985) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    const v = await api.verify(s.challengeId, s.devCode!);
    api.setToken(v.token);
    if (v.isNew) await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: name, birthYear, gender: 'woman', seeking: ['man', 'woman'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  /** Starts a check and answers it the way the vendor's webhook would. */
  const finish = async (api: Awaited<ReturnType<typeof member>>['api'], outcome: 'verified' | 'declined' | 'review' | 'expired', extra: { birthYear?: number; documentKey?: string } = {}) => {
    const { url } = await api.startIdCheck('https://app.afterh.com/me');
    const q = new URL(url, 'https://x').searchParams;
    return mp.platform.handleIdWebhook('stub', {}, { session: q.get('session'), ref: q.get('ref'), outcome, ...extra }, '');
  };
  const on = (patch: Record<string, unknown> = {}) => admin.updateSite(SITE, { settings: { idVerification: { enabled: true, ...patch } as never } });
  return { mp, admin, member, finish, on, stub };
}

test('ID check: off by default; on, only Paid and VIP can start, once', async () => {
  const { admin, member, finish, on, stub } = await setup();
  const ann = await member('ann.idv@example.com', 'Ann');
  assert.equal((await ann.api.me()).idCheck, undefined, 'not offered until a site turns it on');
  assert.equal((await ann.api.site()).idVerification, undefined);
  await assert.rejects(ann.api.startIdCheck('https://app.afterh.com/me'), /not offered/);

  await on();
  assert.deepEqual((await ann.api.site()).idVerification, { browseFilter: true });
  let v = (await ann.api.me()).idCheck!;
  assert.equal(v.canStart, false, 'free members cannot, even with the paywall off');
  assert.match(v.blockedReason!, /comes with .+ and VIP membership/);
  await assert.rejects(ann.api.startIdCheck('https://app.afterh.com/me'), /comes with/);

  await admin.setMemberTier(SITE, ann.id, 'paid');
  assert.equal((await ann.api.me()).idCheck!.canStart, true);
  await finish(ann.api, 'verified', { birthYear: 1985 });
  v = (await ann.api.me()).idCheck!;
  assert.equal(v.verified, true);
  assert.equal(v.canStart, false);
  assert.equal(stub.erased.length, 1, 'the vendor session is deleted once decided');
  const raw = (await (await admin.memberProfile(SITE, ann.id)));
  assert.equal(raw.idCheck!.erased, true);
  assert.equal(raw.idCheck!.ageGap, undefined);

  // Shown on the card and the profile; Browse can filter
  const bob = await member('bob.idv@example.com', 'Bob');
  await member('cara.idv@example.com', 'Cara'); // not verified; open to women, so she shows in a woman's Browse
  const p = await bob.api.profile(ann.id);
  assert.equal(p.idVerified, true);
  const all = await bob.api.search({ withinMiles: null, ageMin: 18, ageMax: 99, seeking: ['woman'] });
  const only = await bob.api.search({ withinMiles: null, ageMin: 18, ageMax: 99, seeking: ['woman'], idVerified: true });
  assert.ok(all.total > only.total);
  assert.deepEqual(only.people.map((x) => x.id), [ann.id]);

  // Turning the feature off hides badges again
  await on({ enabled: false });
  assert.equal((await bob.api.profile(ann.id)).idVerified, false);
});

test('ID check: a declined check uses the one try; admin can allow another, or revoke a badge', async () => {
  const { admin, member, finish, on } = await setup();
  await on();
  const cat = await member('cat.idv@example.com', 'Cat');
  await admin.setMemberTier(SITE, cat.id, 'vip');
  // Walking away (expired) is not billed and doesn't use the try
  await finish(cat.api, 'expired');
  assert.equal((await cat.api.me()).idCheck!.triesLeft, 1);
  await finish(cat.api, 'review');
  assert.equal((await cat.api.me()).idCheck!.status, 'review');
  assert.equal((await cat.api.me()).idCheck!.canStart, false);
  await assert.rejects(finish(cat.api, 'declined'), /being reviewed/);

  const cat2 = await member('cat2.idv@example.com', 'Cat Two');
  await admin.setMemberTier(SITE, cat2.id, 'paid');
  await finish(cat2.api, 'declined');
  let v = (await cat2.api.me()).idCheck!;
  assert.equal(v.status, 'declined');
  assert.equal(v.triesLeft, 0);
  await assert.rejects(cat2.api.startIdCheck('https://app.afterh.com/me'), /used your ID check/);
  await admin.memberIdCheck(SITE, cat2.id, 'allow_retry');
  await finish(cat2.api, 'verified');
  v = (await cat2.api.me()).idCheck!;
  assert.equal(v.verified, true);

  await admin.memberIdCheck(SITE, cat2.id, 'revoke');
  assert.equal((await cat2.api.me()).idCheck!.verified, false);
  await admin.memberIdCheck(SITE, cat2.id, 'restore');
  assert.equal((await cat2.api.me()).idCheck!.verified, true);
});

test('ID check: age on the ID and the same ID on two accounts go to review; only results are kept', async () => {
  const { mp, admin, member, finish, on } = await setup();
  await on();
  const dan = await member('dan.idv@example.com', 'Dan', 1990);
  const eve = await member('eve.idv@example.com', 'Eve', 1980);
  for (const x of [dan, eve]) await admin.setMemberTier(SITE, x.id, 'paid');
  await finish(dan.api, 'verified', { birthYear: 1972, documentKey: 'US:DL:D1234567' });
  await finish(eve.api, 'verified', { birthYear: 1980, documentKey: 'us:dl:d1234567' });

  const dp = await admin.memberProfile(SITE, dan.id);
  assert.equal(dp.idCheck!.ageGap, 18);
  const ep = await admin.memberProfile(SITE, eve.id);
  assert.deepEqual(ep.idCheck!.sameIdAs!.map((x) => x.id), [dan.id]);
  assert.deepEqual((await admin.memberProfile(SITE, dan.id)).idCheck!.sameIdAs!.map((x) => x.id), [eve.id]);

  const q = await admin.moderation(SITE, 'pending');
  const mine = q.filter((i) => i.kind === 'member' && (i.memberId === dan.id || i.memberId === eve.id)).map((i) => i.summary).sort();
  assert.ok(mine.some((s) => /18 years older/.test(s)));
  assert.equal(mine.filter((s) => /same ID/.test(s)).length, 2);

  // Nothing from the ID itself is stored on the member: no birth date, number or name
  const stored = JSON.stringify(await mp.sites.get(SITE)!.getMember(dan.id));
  assert.doesNotMatch(stored, /1972|D1234567/i);
});

test('ID check: settings are validated, and a webhook for an old session is ignored', async () => {
  const { mp, admin, member, finish, on, stub } = await setup();
  await assert.rejects(on({ attempts: 9 }), /1 to 5/);
  await assert.rejects(on({ provider: 'acme' }), /Didit or Stripe/);
  await on({ tiers: ['vip'], browseFilter: false });
  const fay = await member('fay.idv@example.com', 'Fay');
  await admin.setMemberTier(SITE, fay.id, 'paid');
  assert.match((await fay.api.me()).idCheck!.blockedReason!, /VIP/);
  assert.deepEqual((await fay.api.site()).idVerification, { browseFilter: false });
  await admin.setMemberTier(SITE, fay.id, 'vip');
  const r = await mp.platform.handleIdWebhook('stub', {}, { session: 'stubidv_other', ref: `afterh.${fay.id}`, outcome: 'verified' }, '');
  assert.equal((r as { ignored?: boolean }).ignored, true);
  assert.ok(stub.erased.includes('stubidv_other'));
  assert.equal((await fay.api.me()).idCheck!.verified, false);
  await finish(fay.api, 'verified');
  assert.equal((await fay.api.me()).idCheck!.verified, true);
});
