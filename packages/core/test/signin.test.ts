import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError, checkPasswordStrength, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL,
  deviceLabel, passwordLockMs, Pbkdf2Hasher, type PasskeyVerifier,
} from '../src/index';

const DAY = 86_400_000;

function clockAt(start = Date.parse('2026-12-01T12:00:00Z')) {
  let t = start;
  return { now: () => new Date(t), advance: (ms: number) => { t += ms; } };
}

// Stands in for @simplewebauthn/server: a "response" is just { id, challenge, sig: 'ok' }.
const fakePasskeys: PasskeyVerifier = {
  async registrationOptions(_site, a) { return { options: { user: a.userName, exclude: a.exclude.length }, challenge: 'reg' + Math.random().toString(36).slice(2) }; },
  async verifyRegistration(_site, response: any, challenge) {
    if (response.challenge !== challenge) throw new Error('challenge');
    return { credentialId: response.id, publicKey: 'pk-' + response.id, counter: 0 };
  },
  async authenticationOptions() { return { options: {}, challenge: 'auth' + Math.random().toString(36).slice(2) }; },
  async verifyAuthentication(_site, response: any, challenge, cred) {
    if (response.challenge !== challenge || response.sig !== 'ok' || cred.publicKey !== 'pk-' + response.id) throw new Error('bad');
    return { newCounter: cred.counter + 1 };
  },
};

async function setup(opts: { passkeys?: boolean } = {}) {
  const clock = clockAt();
  const mp = await createMemoryPlatform({ clock, passkeys: opts.passkeys ? fakePasskeys : undefined, passwords: new Pbkdf2Hasher(1000) });
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  const { token } = await api.verify(s.challengeId, s.devCode!);
  api.setToken(token);
  return { mp, api, clock, token };
}

test('a device stays signed in for 90 days from its last use, not 30 from sign-in', async () => {
  const { api, clock } = await setup();
  clock.advance(80 * DAY);
  await api.me(); // used on day 80: pushed out to day 170
  clock.advance(80 * DAY);
  assert.ok((await api.me()).member.id);
  clock.advance(91 * DAY);
  await assert.rejects(api.me(), /sign in/i);
});

test('"not my device" ends after 12 hours however much it is used', async () => {
  const { mp, clock } = await setup();
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await api.startVerification('email', DEMO_MEMBER_EMAIL);
  api.setToken((await api.verify(s.challengeId, s.devCode!, { remember: false })).token);
  clock.advance(11 * 3_600_000);
  await api.me();
  clock.advance(2 * 3_600_000);
  await assert.rejects(api.me(), /sign in/i);
});

test('password: weak ones are refused, then sign in with it; wrong tries lock it but the code still works', async () => {
  const { api, mp, clock } = await setup();
  await assert.rejects(api.setPassword('short'), /at least 10/);
  await assert.rejects(api.setPassword('password123'), /too common/);
  await assert.rejects(api.setPassword('alex-is-my-name'), /email address/);
  const sec = await api.setPassword('blue kettle sings');
  assert.equal(sec.hasPassword, true);
  assert.deepEqual(mp.sentSecurity.map((x) => x.change), ['password_set']);
  // never sent to the app
  assert.ok(!JSON.stringify(await api.me()).includes('pbkdf2'));

  const other = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const ok = await other.signInWithPassword('ALEX@example.com ', 'blue kettle sings');
  other.setToken(ok.token);
  assert.equal((await other.me()).member.id, (await api.me()).member.id);

  for (let i = 0; i < 5; i++) await assert.rejects(other.signInWithPassword(DEMO_MEMBER_EMAIL, 'wrong password ' + i), /don't match/);
  await assert.rejects(other.signInWithPassword(DEMO_MEMBER_EMAIL, 'blue kettle sings'), /Too many wrong passwords/);
  clock.advance(16 * 60_000);
  await other.signInWithPassword(DEMO_MEMBER_EMAIL, 'blue kettle sings');
  // an emailed code clears a lock straight away
  for (let i = 0; i < 5; i++) await assert.rejects(other.signInWithPassword(DEMO_MEMBER_EMAIL, 'nope nope ' + i));
  const c = await other.startVerification('email', DEMO_MEMBER_EMAIL);
  await other.verify(c.challengeId, c.devCode!);
  await other.signInWithPassword(DEMO_MEMBER_EMAIL, 'blue kettle sings');
});

test('password sign-in gives the same answer for unknown emails and accounts without a password', async () => {
  const { mp } = await setup();
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const a = await api.signInWithPassword('nobody@example.com', 'whatever whatever').catch((e) => e);
  const b = await api.signInWithPassword(DEMO_MEMBER_EMAIL, 'whatever whatever').catch((e) => e);
  assert.ok(a instanceof ApiError && b instanceof ApiError);
  assert.equal(a.message, b.message);
});

test('adding a password later needs a fresh code; changing it signs out other devices', async () => {
  const { api, mp, clock } = await setup();
  await api.setPassword('first long password');
  const phone = createLocalMemberApi(mp.platform, 'afterh', 'ios');
  phone.setToken((await phone.signInWithPassword(DEMO_MEMBER_EMAIL, 'first long password')).token);
  clock.advance(2 * 3_600_000);
  await assert.rejects(api.setPassword('second long password'), (e: ApiError) => e.code === 'reauth_needed');
  await assert.rejects(api.reauth({ password: 'not it at all' }), /don't match/);
  await api.reauth({ password: 'first long password' });
  await api.setPassword('second long password');
  await assert.rejects(phone.me(), /sign in/i);
  assert.ok(await api.me());
  clock.advance(2 * 3_600_000);
  const r = await api.reauthStart();
  await api.reauth({ challengeId: r.challengeId, code: r.devCode });
  const sec = await api.removePassword();
  assert.equal(sec.hasPassword, false);
  assert.deepEqual(mp.sentSecurity.map((x) => x.change), ['password_set', 'password_changed', 'password_removed']);
});

test("a code for someone else's email can't confirm this account", async () => {
  const { api, mp, clock } = await setup();
  clock.advance(2 * 3_600_000);
  const stranger = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await stranger.startVerification('email', 'someone.else@example.com');
  await assert.rejects(api.reauth({ challengeId: s.challengeId, code: s.devCode }), /not sent to this account/);
});

test('devices: listed by name, sign out one, sign out others, sign out everywhere', async () => {
  const { api, mp } = await setup();
  const phone = createLocalMemberApi(mp.platform, 'afterh', 'ios');
  const s = await phone.startVerification('email', DEMO_MEMBER_EMAIL);
  phone.setToken((await phone.verify(s.challengeId, s.devCode!)).token);
  let sec = await api.security();
  assert.equal(sec.devices.length, 2);
  assert.ok(sec.devices.some((d) => d.current && d.method === 'code'));
  const app = sec.devices.find((d) => d.device === 'iPhone or iPad app')!;
  sec = await api.signOutDevice(app.id);
  assert.equal(sec.devices.length, 1);
  await assert.rejects(phone.me(), /sign in/i);
  await api.signOutEverywhere();
  await assert.rejects(api.me(), /sign in/i);
});

test('passkeys: add one, sign in with it without email, remove it', async () => {
  const { api, mp } = await setup({ passkeys: true });
  assert.equal((await api.site()).signIn?.passkeys, true);
  const reg = await api.passkeyRegisterOptions();
  const challenge = reg.ticket.split('.')[3];
  let sec = await api.addPasskey(reg.ticket, { id: 'cred1', challenge }, 'My iPhone');
  assert.equal(sec.passkeys[0].name, 'My iPhone');
  assert.deepEqual(mp.sentSecurity.map((x) => x.change), ['passkey_added']);
  // the same ticket can't be used twice
  await assert.rejects(api.addPasskey(reg.ticket, { id: 'cred2', challenge }), /try again/);

  const fresh = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const o = await fresh.passkeyOptions();
  const ac = o.ticket.split('.')[3];
  await assert.rejects(fresh.signInWithPasskey(o.ticket, { id: 'cred1', challenge: ac, sig: 'forged' }), /didn't work/);
  const o2 = await fresh.passkeyOptions();
  const r = await fresh.signInWithPasskey(o2.ticket, { id: 'cred1', challenge: o2.ticket.split('.')[3], sig: 'ok' });
  fresh.setToken(r.token);
  sec = await fresh.security();
  assert.equal(sec.devices.find((d) => d.current)?.method, 'passkey');
  assert.ok(sec.passkeys[0].lastUsedAt);

  sec = await fresh.removePasskey(sec.passkeys[0].id);
  assert.equal(sec.passkeys.length, 0);
  const o3 = await fresh.passkeyOptions();
  await assert.rejects(fresh.signInWithPasskey(o3.ticket, { id: 'cred1', challenge: o3.ticket.split('.')[3], sig: 'ok' }), /don't recognise/);
});

test('passkeys are a site-by-site thing: a ticket from one site is refused on another', async () => {
  const { mp } = await setup({ passkeys: true });
  const a = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const b = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  const o = await a.passkeyOptions();
  await assert.rejects(b.signInWithPasskey(o.ticket, { id: 'x', challenge: o.ticket.split('.')[3], sig: 'ok' }), /try again/);
});

test('the preview has no passkeys and says so', async () => {
  const { api } = await setup();
  assert.equal((await api.site()).signIn?.passkeys, false);
  await assert.rejects(api.passkeyOptions(), /not available/);
});

test('admins stay signed in 30 days from last use and can sign out everywhere', async () => {
  const clock = clockAt();
  const mp = await createMemoryPlatform({ clock });
  const one = createLocalAdminApi(mp.platform), two = createLocalAdminApi(mp.platform);
  for (const a of [one, two]) { const s = await a.start(DEMO_OWNER_EMAIL); a.setToken((await a.verify(s.challengeId, s.devCode!)).token); }
  clock.advance(25 * DAY);
  await one.me();
  clock.advance(25 * DAY);
  assert.ok(await one.me());
  await assert.rejects(two.me(), /sign in/i);
  const s = await two.start(DEMO_OWNER_EMAIL); two.setToken((await two.verify(s.challengeId, s.devCode!)).token);
  await one.signOut(true);
  await assert.rejects(two.me(), /sign in/i);
});

test('helpers: lock times, device names, strength', () => {
  assert.equal(passwordLockMs(4), 0);
  assert.equal(passwordLockMs(5), 15 * 60_000);
  assert.equal(passwordLockMs(10), 30 * 60_000);
  assert.equal(passwordLockMs(100), DAY);
  assert.equal(deviceLabel('web', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), 'Safari on iPhone');
  assert.equal(deviceLabel('web', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0'), 'Edge on Windows');
  assert.equal(deviceLabel('android', ''), 'Android app');
  assert.doesNotThrow(() => checkPasswordStrength('correct horse battery'));
  assert.throws(() => checkPasswordStrength('aaaaaaaaaaaa'), /too common/);
});

async function joinApi() {
  const mp = await createMemoryPlatform({ clock: clockAt(), passwords: new Pbkdf2Hasher(1000) });
  return { mp, api: createLocalMemberApi(mp.platform, 'afterh', 'web') };
}

test('a password chosen on the Join form works as soon as the code is entered', async () => {
  const { api } = await joinApi();
  const s = await api.startVerification('email', 'newcomer@example.com');
  const r = await api.verify(s.challengeId, s.devCode!, { password: 'blue kettle sings' });
  assert.equal(r.isNew, true);
  assert.equal(r.password, 'set');
  api.setToken(r.token);
  assert.equal((await api.security()).hasPassword, true);
  assert.ok((await api.signInWithPassword('newcomer@example.com', 'blue kettle sings')).token);
});

test('a refused password on the Join form does not use up the code, and joining without one still works (older apps)', async () => {
  const { api } = await joinApi();
  const s = await api.startVerification('email', 'newcomer@example.com');
  await assert.rejects(api.verify(s.challengeId, s.devCode!, { password: 'short' }), /at least 10 characters/);
  await assert.rejects(api.verify(s.challengeId, s.devCode!, { password: 'newcomer-2026' }), /email address/);
  const r = await api.verify(s.challengeId, s.devCode!);
  assert.equal(r.password, undefined);
  api.setToken(r.token);
  assert.equal((await api.security()).hasPassword, false);
});

test('a wrong code never sets the password', async () => {
  const { api } = await joinApi();
  const s = await api.startVerification('email', 'newcomer@example.com');
  const wrong = s.devCode === '000000' ? '111111' : '000000';
  await assert.rejects(api.verify(s.challengeId, wrong, { password: 'blue kettle sings' }), /match/);
  await assert.rejects(api.signInWithPassword('newcomer@example.com', 'blue kettle sings'), /match/);
});

test('joining again keeps a password the account already has, and adds one to an account without', async () => {
  const { api } = await setup();
  const join = async (password: string) => {
    const s = await api.startVerification('email', DEMO_MEMBER_EMAIL);
    return api.verify(s.challengeId, s.devCode!, { password });
  };
  const first = await join('blue kettle sings');
  assert.equal(first.isNew, false);
  assert.equal(first.password, 'set');
  assert.equal((await join('green teapot hums')).password, 'kept');
  assert.ok((await api.signInWithPassword(DEMO_MEMBER_EMAIL, 'blue kettle sings')).token);
  await assert.rejects(api.signInWithPassword(DEMO_MEMBER_EMAIL, 'green teapot hums'), /match/);
});
