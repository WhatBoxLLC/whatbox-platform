// Dec 2026. Jeff had an old AfterH test account (WTBX_Admin) and couldn't tell which email it signs in with.
// Platform Admins can now show a member's full sign-in email on the admin profile; owners can't; each look is audited.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, DEMO_PLATFORM_EMAIL } from '../src/index';

async function setup() {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const v = await api.startVerification('email', 'Old.Test.Account@Example.com');
  api.setToken((await api.verify(v.challengeId, v.devCode!)).token);
  const memberId = (await api.me()).member.id;
  const login = async (email: string) => {
    const a = createLocalAdminApi(mp.platform);
    const st = await a.start(email);
    a.setToken((await a.verify(st.challengeId, st.devCode!)).token);
    return a;
  };
  return { site, memberId, platform: await login(DEMO_PLATFORM_EMAIL), owner: await login(DEMO_OWNER_EMAIL) };
}

test('a Platform Admin sees the full sign-in email, and the look is audited', async () => {
  const t = await setup();
  assert.equal((await t.platform.memberProfile(t.site.id, t.memberId)).canShowContact, true);
  const c = await t.platform.memberContact(t.site.id, t.memberId);
  assert.equal(c.email, 'old.test.account@example.com');
  const log = await t.platform.audit(t.site.id);
  const e = log.find((x) => x.action === 'member.contact.view' && x.target === t.memberId);
  assert.ok(e, 'audited');
  assert.ok(!JSON.stringify(e).includes('example.com'), 'the audit entry never holds the address itself');
});

test('a site owner never gets the full sign-in email', async () => {
  const t = await setup();
  assert.equal((await t.owner.memberProfile(t.site.id, t.memberId)).canShowContact, undefined);
  await assert.rejects(t.owner.memberContact(t.site.id, t.memberId), (e: unknown) => e instanceof ApiError && e.status === 403);
});
