import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, type IpIntel, type NetworkInfo,
  isHostingNetwork, noteSignIn, pruneNetwork, riskFlags, riskKey,
} from '../src/index';

const NETS: Record<string, NetworkInfo> = {
  '73.0.0.1': { country: 'US', asn: 7922, org: 'Comcast Cable Communications, LLC' },
  '102.89.0.1': { country: 'NG', asn: 29465, org: 'MTN NIGERIA Communication limited' },
  '41.58.0.1': { country: 'GH', asn: 30986, org: 'Scancom' },
  '193.32.249.1': { country: 'NL', asn: 39351, org: '31173 Services AB', hosting: true },
  '185.220.101.1': { country: 'DE', asn: 60729, org: 'Stiftung Erneuerbare Freiheit', tor: true },
};
const intel: IpIntel = { lookup: (ip) => NETS[ip] ?? null };

async function setup() {
  const mp = await createMemoryPlatform({ ipIntel: intel });
  const site = (await mp.control.getSite('site_afterh'))!;
  const signIn = async (email: string, ip: string) => {
    const s = await mp.platform.startVerification(site, 'email', email, { ip });
    return mp.platform.verifyCode(site, s.challengeId, s.devCode!, { ip });
  };
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return { mp, site, signIn, admin, repo: mp.sites.get('site_afterh')! };
}

test('a US profile signing in from Nigeria is flagged for review; the IP is not kept', async () => {
  const { mp, signIn, admin, repo } = await setup();
  const { token } = await signIn('scam.test@example.com', '102.89.0.1');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  api.setToken(token);
  // no flag before they say where they live
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk').length, 0);
  await api.updateMe({ displayName: 'Brenda', birthYear: 1985, gender: 'woman', seeking: ['man'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  const items = (await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk');
  assert.equal(items.length, 1);
  assert.match(items[0].summary, /Signs in from Nigeria, but their profile says United States/);
  assert.deepEqual(items[0].reasons, ['country mismatch']);
  assert.equal(items[0].flags?.[0].code, 'country_mismatch');

  const me = (await api.me()).member as Record<string, unknown>;
  assert.equal(me.network, undefined, 'members never see their own risk data');
  assert.equal(me.risk, undefined);
  const stored = JSON.stringify(await repo.getMember(items[0].memberId));
  assert.ok(!stored.includes('102.89'), 'the IP itself is never stored');

  const rows = (await admin.members('site_afterh', { search: 'Brenda' })).rows;
  assert.equal(rows[0].flags[0].code, 'country_mismatch');
  const prof = await admin.memberProfile('site_afterh', items[0].memberId);
  assert.equal(prof.network?.countries[0].name, 'Nigeria');
  assert.equal(prof.country, 'US');

  // signing in again from the same place doesn't add a second item
  await signIn('scam.test@example.com', '102.89.0.1');
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk').length, 1);

  // "Looks fine" quiets it until something new shows up
  await admin.decide('site_afterh', items[0].id, 'approve');
  await signIn('scam.test@example.com', '102.89.0.1');
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk').length, 0);
  await signIn('scam.test@example.com', '41.58.0.1');
  const again = (await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk');
  assert.equal(again.length, 1);
  assert.match(again[0].summary, /Ghana and Nigeria/);

  // the other button suspends
  await admin.decide('site_afterh', again[0].id, 'reject');
  assert.equal((await repo.getMember(again[0].memberId))!.status, 'suspended');
});

test('a member who has signed in from home is not flagged when travelling; Tor is', async () => {
  const { mp, signIn, admin } = await setup();
  const { token } = await signIn('traveller@example.com', '73.0.0.1');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  api.setToken(token);
  await api.updateMe({ displayName: 'Sam', birthYear: 1980, gender: 'man', seeking: ['woman'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  await signIn('traveller@example.com', '102.89.0.1');
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk').length, 0);
  await signIn('traveller@example.com', '185.220.101.1');
  const items = (await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk');
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].reasons, ['Tor']);
});

test('a VPN alone is a note on the member, not a queue item; no database means no flags', async () => {
  const { mp, signIn } = await setup();
  await signIn('vpn.user@example.com', '193.32.249.1');
  const all = await mp.sites.get('site_afterh')!.listAllMembers(200, 0);
  const lee = all.rows.find((r) => r.network?.hosting)!;
  assert.ok(lee);
  lee.country = 'NL';
  assert.deepEqual(riskFlags(lee).map((f) => [f.code, f.review]), [['hosting', false]]);
  assert.equal(riskKey(lee), '');

  const plain = await createMemoryPlatform();
  const site = (await plain.control.getSite('site_afterh'))!;
  const s = await plain.platform.startVerification(site, 'email', 'x@example.com', { ip: '102.89.0.1' });
  await plain.platform.verifyCode(site, s.challengeId, s.devCode!, { ip: '102.89.0.1' });
  const rows = (await plain.sites.get('site_afterh')!.listAllMembers(500, 0)).rows;
  assert.ok(rows.every((r) => !r.network));
});

test('sign-in history is capped and old entries are dropped', () => {
  const t0 = new Date('2026-01-01T00:00:00Z');
  let n = noteSignIn(undefined, { country: 'US' }, t0);
  for (const c of ['CA', 'MX', 'GB', 'FR', 'DE']) n = noteSignIn(n, { country: c }, t0);
  assert.equal(n.countries.length, 5);
  assert.equal(n.countries[0].code, 'DE');
  assert.ok(!n.countries.some((c) => c.code === 'US'));
  n = noteSignIn(n, { country: 'DE', hosting: true, org: 'M247 Europe SRL' }, t0);
  assert.equal(n.countries[0].count, 2);
  assert.equal(n.hosting?.org, 'M247 Europe SRL');
  assert.equal(pruneNetwork(n, new Date('2026-12-01T00:00:00Z')), undefined);
  assert.ok(pruneNetwork(n, new Date('2026-03-01T00:00:00Z')));
});

test('hosting networks are recognised by number or name', () => {
  assert.equal(isHostingNetwork(14061, 'DigitalOcean, LLC'), true);
  assert.equal(isHostingNetwork(9009, 'M247 Europe SRL'), true);
  assert.equal(isHostingNetwork(1, 'Some Hosting Ltd'), true);
  assert.equal(isHostingNetwork(7922, 'Comcast Cable Communications, LLC'), false);
  assert.equal(isHostingNetwork(29465, 'MTN NIGERIA Communication limited'), false);
  assert.equal(isHostingNetwork(13335, 'Cloudflare, Inc.'), false);
});

test('writing hints: dropped "I", British spelling only for US profiles, scam wording; scored together', () => {
  const t = (about: string, country = 'US') => riskFlags({ country, about }).map((f) => [f.code, f.review]);
  assert.deepEqual(t('Am a simple and honest man looking for love.'), [['dropped_i', false]]);
  assert.deepEqual(t('Am I the only one who likes hiking?'), []);
  assert.deepEqual(t('I love the colour blue and my favourite food is pie.', 'GB'), []);
  assert.deepEqual(t('I love the colour blue and my favourite food is pie.'), [['spelling', false]]);
  // two hints together go to review
  assert.deepEqual(t('Hello dear. Am a God fearing widower. My favourite colour is blue.'),
    [['dropped_i', true], ['spelling', true], ['scam_phrases', true]]);
  assert.deepEqual(t('Just a normal guy who likes dogs and tacos.'), []);
  // a sign-in mismatch makes a single writing hint reviewable too
  const m = { country: 'US', about: 'Am new here', network: { countries: [{ code: 'NG', count: 3, lastAt: '2026-11-01T00:00:00Z' }] } };
  assert.ok(riskFlags(m).every((f) => f.review));
  assert.notEqual(riskKey(m), '');
});
