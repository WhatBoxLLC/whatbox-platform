import assert from 'node:assert/strict';
import { test } from 'node:test';
import { relaunchAgainCopy,
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_PLATFORM_EMAIL, renderCampaign, relaunchCopy,
  type MailSender, type MemorySiteRepo,
} from '../src/index';

function clock(start = new Date('2026-12-01T12:00:00Z')) {
  let t = start.getTime();
  return { now: () => new Date(t), advance: (ms: number) => { t += ms; } };
}

async function setup(opts: { limits?: { hourly?: number; reserve?: number; perMinute?: number }; extra?: number } = {}) {
  const c = clock();
  const sent: { to: string; subject: string; html: string; text: string; headers?: Record<string, string>; id: string }[] = [];
  let fail: ((to: string) => Error | null) | null = null;
  const mailer: MailSender = {
    async send(a) {
      const err = fail?.(a.to);
      if (err) throw err;
      const id = 'msg_' + (sent.length + 1);
      sent.push({ ...a, id });
      return { messageId: id };
    },
  };
  const mp = await createMemoryPlatform({ clock: c });
  Object.assign((mp.platform as any).deps, { mailer, publicApiUrl: 'https://api.example.test', mailLimits: opts.limits });
  const repo = mp.sites.get('site_hfriends') as MemorySiteRepo;
  const crypto = mp.platform.crypto((await mp.control.getSite('site_hfriends'))!);
  for (let i = 0; i < (opts.extra ?? 0); i++) repo.d.members.push({ ...repo.d.members[0], id: `m_extra_${i}`, lastActiveAt: new Date(c.now().getTime() - i * 60_000).toISOString() });
  // give every seeded member an email address
  for (const m of repo.d.members) {
    const email = `${m.id}@example.com`;
    m.emailHash = await crypto.lookupHash(email);
    m.emailEnc = await crypto.encrypt(email);
  }
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return { mp, c, sent, repo, admin, setFail: (f: typeof fail) => { fail = f; } };
}

test('a deleted member disappears for everyone at once and is erased after 6 months', async () => {
  const c = clock();
  const mp = await createMemoryPlatform({ clock: c });
  const alex = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await alex.startVerification('email', DEMO_MEMBER_EMAIL);
  alex.setToken((await alex.verify(st.challengeId, st.devCode!)).token);
  const repo = mp.sites.get('site_afterh') as MemorySiteRepo;
  const rosaId = repo.d.members.find((m) => m.displayName === 'Rosa')!.id;
  // Rosa deletes her account
  repo.d.members.find((m) => m.id === rosaId)!.status = 'active';
  await mp.platform.adminSetMemberStatus({ id: 'x', email: 'a@b', name: 'A', role: 'platform', siteIds: [] }, 'site_afterh', rosaId, 'deleted');
  assert.ok(!(await alex.search({ pageSize: 48 })).people.some((p) => p.id === rosaId));
  await assert.rejects(alex.profile(rosaId), /not found/i);
  c.advance(100 * 86_400_000);
  await mp.platform.cleanup();
  assert.ok(await repo.getMember(rosaId), 'still kept at 100 days');
  c.advance(90 * 86_400_000);
  const r = await mp.platform.cleanup();
  assert.equal(r.purged, 1);
  assert.equal(await repo.getMember(rosaId), null);
});

test('the relaunch email: audience rules, hourly limit with room for codes, unsubscribe', async () => {
  const { mp, c, sent, repo, admin } = await setup({ limits: { hourly: 100, reserve: 30, perMinute: 20 }, extra: 120 });
  const ms = repo.d.members;
  const total = ms.length;
  ms[0].marketingOptOutAt = c.now().toISOString();
  ms[1].emailBouncedAt = c.now().toISOString();
  ms[2].status = 'suspended';
  ms[3].status = 'deleted'; ms[3].deletedAt = c.now().toISOString();
  repo.d.moderation.push({ id: 'mod_x', kind: 'report', refId: 'r', memberId: ms[4].id, summary: '', reasons: [], status: 'pending', createdAt: c.now().toISOString() });

  const draft = await admin.saveCampaign('site_hfriends', {});
  assert.match(draft.subject, /HFriends/);
  const pv = await admin.campaignPreview('site_hfriends', draft.id);
  assert.equal(pv.eligible, total - 5);
  assert.ok(pv.problems.some((p) => /postal address/.test(p)));
  await assert.rejects(admin.startCampaign('site_hfriends', draft.id), /postal address/);
  await admin.updateSite('site_hfriends', { settings: { mailingAddress: 'WhatBox LLC, 1 Main St, Springfield, IL 62701, USA' } });
  const started = await admin.startCampaign('site_hfriends', draft.id);
  assert.equal(started.queued, total - 5);

  // a member unsubscribes after it was queued: they are skipped
  const links = await mp.platform.unsubscribeLinks((await mp.control.getSite('site_hfriends'))!, ms[5].id);
  const q = new URL(links.oneClick!).searchParams;
  await mp.platform.unsubscribe((await mp.control.getSite('site_hfriends'))!, q.get('m')!, q.get('t')!);
  await assert.rejects(mp.platform.unsubscribe((await mp.control.getSite('site_hfriends'))!, ms[6].id, 'forged'), /not valid/);

  // 20 a minute at most
  c.advance(61_000); // the admin's sign-in code counts too
  let r = await mp.platform.mailTick();
  assert.equal(r.sent + r.skipped, 20);
  const mail = sent[0];
  assert.match(mail.html, /Unsubscribe/);
  assert.match(mail.html, /Springfield/);
  assert.equal(mail.headers?.['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.match(mail.headers!['List-Unsubscribe'], /^<https:\/\/api\.example\.test\/v1\/unsubscribe\/hfriends\?m=/);
  // within the hour, announcements stop at 100 - 30 = 70, leaving room for codes
  for (let i = 0; i < 6; i++) { c.advance(61_000); await mp.platform.mailTick(); }
  assert.ok(sent.length <= 70, `sent ${sent.length}`);
  c.advance(3_600_000);
  for (let i = 0; i < 20; i++) { c.advance(61_000); await mp.platform.mailTick(); }
  const view = (await admin.campaigns('site_hfriends'))[0];
  assert.ok(!sent.some((s) => s.to === `${ms[5].id}@example.com`), 'unsubscribed member skipped');
  for (const i of [0, 1, 2, 3, 4]) assert.ok(!sent.some((s) => s.to === `${ms[i].id}@example.com`));
  if (!view.counts.waiting) assert.equal(view.status, 'done');
});

test('hard bounces remove the member from Browse and from mail; soft failures retry', async () => {
  const { mp, c, sent, repo, admin } = await setup();
  await admin.updateSite('site_hfriends', { settings: { mailingAddress: 'WhatBox LLC, 1 Main St, Springfield, IL 62701' } });
  const ms = repo.d.members;
  for (const m of ms) m.lastActiveAt = new Date(c.now().getTime() - 400 * 86_400_000).toISOString();
  const recent = ms[1];
  recent.lastActiveAt = c.now().toISOString();
  const d = await admin.saveCampaign('site_hfriends', {});
  await admin.startCampaign('site_hfriends', d.id);
  await mp.platform.mailTick();
  const byTo = (id: string) => sent.find((s) => s.to === `${id}@example.com`)!;
  const first = ms.find((m) => byTo(m.id) && m.id !== recent.id)!;
  await mp.platform.handleMailDelivery({ messageId: byTo(first.id).id, status: 'Bounced', detail: 'mailbox does not exist' });
  const after = (await repo.getMember(first.id))!;
  assert.ok(after.emailBouncedAt);
  assert.equal(after.status, 'deleted');
  assert.equal(after.deletedReason, 'bounced');
  // someone who used the site lately keeps their profile, only the address is marked bad
  await mp.platform.handleMailDelivery({ messageId: byTo(recent.id).id, status: 'Bounced' });
  const r2 = (await repo.getMember(recent.id))!;
  assert.equal(r2.status, 'active');
  assert.ok(r2.emailBouncedAt);
  // a temporary failure is retried later
  const third = ms.find((m) => byTo(m.id) && m.id !== recent.id && m.id !== first.id)!;
  await mp.platform.handleMailDelivery({ messageId: byTo(third.id).id, status: 'Failed' });
  const row = repo.d.mailSends!.find((x) => x.memberId === third.id)!;
  assert.equal(row.status, 'retry');
  c.advance(7 * 3_600_000);
  for (let i = 0; i < 30; i++) { c.advance(61_000); await mp.platform.mailTick(); }
  assert.equal(sent.filter((s) => s.to === `${third.id}@example.com`).length, 2);
  // the bounced member gets nothing more, and an admin can still see them
  const deleted = await admin.members('site_hfriends', { status: 'deleted' });
  assert.ok(deleted.rows.some((x) => x.id === first.id && x.deletedReason === 'bounced' && x.purgeAt));
});

test('too many bounces pause the campaign automatically', async () => {
  const { mp, sent, admin } = await setup({ limits: { hourly: 1000, reserve: 0, perMinute: 46 }, extra: 80 });
  await admin.updateSite('site_hfriends', { settings: { mailingAddress: 'WhatBox LLC, 1 Main St' } });
  const d = await admin.saveCampaign('site_hfriends', {});
  await admin.startCampaign('site_hfriends', d.id);
  await mp.platform.mailTick();
  for (const s of sent.slice(0, 10)) await mp.platform.handleMailDelivery({ messageId: s.id, status: 'Bounced' });
  const v = (await admin.campaigns('site_hfriends'))[0];
  assert.equal(v.status, 'paused');
  assert.match(v.pausedReason!, /bounced/);
});

test('lost access to the old email: verified request, admin moves the account', async () => {
  const { mp, repo, admin } = await setup();
  const site = (await mp.control.getSite('site_hfriends'))!;
  const old = repo.d.members.find((m) => m.profileComplete)!;
  const oldEmail = `${old.id}@example.com`;
  const member = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  // a fresh, unfinished sign-up with the new address already exists
  const s1 = await member.startVerification('email', 'new.me@example.com');
  await member.verify(s1.challengeId, s1.devCode!);
  const s2 = await member.startVerification('email', 'new.me@example.com');
  await mp.platform.requestEmailChange(site, { challengeId: s2.challengeId, code: s2.devCode!, oldEmail, details: `My profile name is ${old.displayName}, joined years ago` });
  // the same answer for an address with no account
  const s3 = await member.startVerification('email', 'someone@example.com');
  assert.deepEqual(await mp.platform.requestEmailChange(site, { challengeId: s3.challengeId, code: s3.devCode!, oldEmail: 'nobody@example.com', details: 'I had an account once' }), { ok: true });
  const items = (await admin.moderation('site_hfriends', 'pending')).filter((i) => i.kind === 'email');
  const mine = items.find((i) => i.memberId === old.id)!;
  assert.ok(mine && !(mine as any).emailChange, 'the new address is not sent to the browser');
  await admin.decide('site_hfriends', mine.id, 'approve');
  const s4 = await member.startVerification('email', 'new.me@example.com');
  const v = await member.verify(s4.challengeId, s4.devCode!);
  member.setToken(v.token);
  assert.equal((await member.me()).member.id, old.id);
  assert.equal(v.isNew, false);
});

test('sensitive sites get a neutral subject and preview line', async () => {
  const mp = await createMemoryPlatform();
  const site = (await mp.control.getSite('site_afterh'))!;
  const copy = relaunchCopy(site);
  for (const s of [copy.subject, copy.preheader, copy.body]) assert.doesNotMatch(s, /hsv|herpes|std|diagnos|positive/i);
  const mail = renderCampaign(site, copy, { name: 'Sam', signInUrl: 'https://app.afterh.com', unsubscribeUrl: 'https://app.afterh.com/unsubscribe?m=1&t=2' });
  assert.doesNotMatch(mail.html + mail.text, /hsv|herpes/i);
});

test('second relaunch email: only members not back since the first, pausing once after 50', async () => {
  const { mp, c, sent, repo, admin } = await setup({ limits: { hourly: 1000, reserve: 0, perMinute: 30 }, extra: 80 });
  await admin.updateSite('site_hfriends', { settings: { mailingAddress: 'WhatBox LLC, 1 Main St' } });
  await assert.rejects(admin.saveCampaign('site_hfriends', { notBack: true }), /first relaunch email/);
  const first = await admin.saveCampaign('site_hfriends', {});
  await admin.startCampaign('site_hfriends', first.id);
  for (let i = 0; i < 6; i++) { await mp.platform.mailTick(); c.advance(61_000); }
  assert.equal((await admin.campaigns('site_hfriends')).find((x) => x.id === first.id)!.status, 'done');

  sent.length = 0;
  const back = repo.d.members.find((m) => m.id === 'm_extra_3')!;
  back.lastActiveAt = c.now().toISOString();
  const second = await admin.saveCampaign('site_hfriends', { notBack: true });
  const pv = await admin.campaignPreview('site_hfriends', second.id);
  assert.equal(pv.held['on the site since the first email'], 1);
  assert.ok(pv.eligible > 60);
  await admin.startCampaign('site_hfriends', second.id);
  const get = async () => (await admin.campaigns('site_hfriends')).find((x) => x.id === second.id)!;
  for (let i = 0; i < 5; i++) { await mp.platform.mailTick(); c.advance(61_000); }
  assert.equal(sent.length, 50);
  assert.equal((await get()).status, 'paused');
  assert.match((await get()).pausedReason!, /first 50/);

  // the first batch bounced a lot; an admin who resumes isn't stopped again by those same bounces
  for (const s of sent.slice(0, 10)) await mp.platform.handleMailDelivery({ messageId: s.id, status: 'Bounced' });
  // someone who comes back while it's paused is skipped when their turn comes
  const waiting = repo.d.mailSends!.find((x) => x.campaignId === second.id && x.status === 'waiting')!;
  repo.d.members.find((m) => m.id === waiting.memberId)!.lastActiveAt = c.now().toISOString();
  await admin.startCampaign('site_hfriends', second.id);
  for (let i = 0; i < 5; i++) { await mp.platform.mailTick(); c.advance(61_000); }
  assert.equal((await get()).status, 'done');
  assert.equal(sent.length, pv.eligible - 1);
  assert.ok(!sent.some((s) => s.to === 'm_extra_3@example.com' || s.to === `${waiting.memberId}@example.com`));
});

test('the second relaunch email stays neutral on a sensitive site', async () => {
  const { mp } = await setup();
  const m = relaunchAgainCopy((await mp.control.getSite('site_afterh'))!);
  assert.doesNotMatch(m.subject + m.preheader, /AfterH|herpes|HSV|dating/i);
});
