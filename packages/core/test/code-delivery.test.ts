// Dec 2026. Someone joining AfterH never got their code and there was no way to see why.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError, cleanDeliveryDetail, codeOutcome, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, DEMO_PLATFORM_EMAIL,
  type MemorySiteRepo,
} from '../src/index';

async function setup() {
  let t = Date.parse('2026-12-22T12:00:00Z'), n = 0, fail = false;
  const mp = await createMemoryPlatform({ clock: { now: () => new Date(t) } });
  Object.assign((mp.platform as any).deps.notifier, { sendCode: async () => { if (fail) throw new Error('429 for someone@example.com'); return { messageId: 'az_' + ++n }; } });
  const login = async (email: string) => {
    const a = createLocalAdminApi(mp.platform);
    const st = await a.start(email);
    a.setToken((await a.verify(st.challengeId, st.devCode!)).token);
    return a;
  };
  return {
    mp, repo: mp.sites.get('site_afterh') as MemorySiteRepo, member: createLocalMemberApi(mp.platform, 'afterh', 'web'),
    platform: await login(DEMO_PLATFORM_EMAIL), owner: await login(DEMO_OWNER_EMAIL),
    advance: (ms: number) => { t += ms; }, setFail: (f: boolean) => { fail = f; },
  };
}
const EMAIL = 'New.Person@example.com';

test('a bounced code shows on the sign-up screen and in the admin lookup, without the address in the reason', async () => {
  const s = await setup();
  const v = await s.member.startVerification('email', EMAIL);
  assert.deepEqual(await s.member.codeStatus(v.challengeId), { state: 'sent' });
  await s.mp.platform.handleMailDelivery({ messageId: 'az_1', status: 'Bounced', detail: '550 5.1.1 <new.person@example.com>: user unknown' });
  const st = await s.member.codeStatus(v.challengeId);
  assert.equal(st.state, 'failed');
  assert.match(st.problem!, /spelling/);
  const [row] = await s.platform.codeSends('site_afterh', ' new.person@EXAMPLE.com ');
  assert.equal(row.status, 'failed');
  assert.match(row.reason, /mailbox doesn't exist/);
  assert.equal(row.sentTo, 'n•••@example.com');
  assert.equal(row.detail, '550 5.1.1 <(address)>: user unknown');
  assert.equal((await s.platform.codeSends('site_afterh')).length, 1, 'also in the latest failures');
  assert.ok(!/new\.person|n•••@/i.test(JSON.stringify(s.repo.d.codeSends)), 'no address at rest, not even masked');
  assert.ok(!JSON.stringify(await s.platform.audit('site_afterh')).includes('example.com'));
});

test('a code that was used says so, even when the delivery report comes later', async () => {
  const s = await setup();
  const v = await s.member.startVerification('email', EMAIL);
  await s.member.verify(v.challengeId, v.devCode!);
  await s.mp.platform.handleMailDelivery({ messageId: 'az_1', status: 'Delivered' });
  const [row] = await s.platform.codeSends('site_afterh', EMAIL);
  assert.equal(row.used, true);
  assert.equal(row.status, 'delivered');
  assert.equal((await s.platform.codeSends('site_afterh')).length, 0);
  assert.equal((await s.platform.codeSends('site_hfriends', EMAIL)).length, 0, 'sites never mix');
});

test('sends Azure refused and requests over the hourly limit are recorded', async () => {
  const s = await setup();
  s.setFail(true);
  await assert.rejects(s.member.startVerification('email', EMAIL));
  s.setFail(false);
  for (let i = 0; i < 4; i++) await s.member.startVerification('email', EMAIL);
  for (let i = 0; i < 3; i++) await assert.rejects(s.member.startVerification('email', EMAIL), (e: unknown) => e instanceof ApiError && e.status === 429);
  const rows = await s.platform.codeSends('site_afterh', EMAIL);
  assert.equal(rows.length, 6, 'five tries plus one row for the refused ones');
  assert.match(rows.find((r) => r.status === 'blocked')!.reason, /more than 5 codes/);
  const failed = rows.find((r) => r.status === 'failed')!;
  assert.match(failed.reason, /our side/);
  assert.equal(failed.detail, '429 for (address)');
});

test('trouble keeping track never stops a code', async () => {
  const s = await setup();
  s.repo.saveCodeSend = s.repo.updateCodeSend = async () => { throw new Error('table missing'); };
  const v = await s.member.startVerification('email', EMAIL);
  assert.ok((await s.member.verify(v.challengeId, v.devCode!)).token);
});

test('owners cannot look codes up, and rows go after 30 days', async () => {
  const s = await setup();
  await s.member.startVerification('email', EMAIL);
  await assert.rejects(s.owner.codeSends('site_afterh', EMAIL), (e: unknown) => e instanceof ApiError && e.status === 403);
  s.advance(31 * 86_400_000);
  await s.mp.platform.cleanup();
  assert.equal(s.repo.d.codeSends!.length, 0);
});

test('mail server answers map to plain reasons', () => {
  const p = (st: string, d?: string) => codeOutcome(st, d)?.problem;
  assert.equal(p('Failed', '550 5.4.300 Message expired'), 'expired');
  assert.equal(p('Bounced', '550 5.4.310 DNS domain does not exist'), 'no_domain');
  assert.equal(p('Failed', '552 5.2.2 mailbox full'), 'mailbox_full');
  assert.equal(p('Suppressed'), 'suppressed');
  assert.equal(p('FilteredSpam'), 'spam');
  assert.equal(p('Failed', 'something new'), 'refused');
  assert.equal(codeOutcome('Expanded'), null);
  assert.equal(cleanDeliveryDetail('to=<a.b@c.org>; nope'), 'to=<(address)>; nope');
});
