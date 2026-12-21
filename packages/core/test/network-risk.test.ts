import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  countryRule, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEFAULT_HIGH_RISK_COUNTRIES, DEMO_OWNER_EMAIL, DEMO_PLATFORM_EMAIL, type IpIntel, type NetworkInfo,
  isHostingNetwork, isRelayNetwork, writingFlags, noteSignIn, pruneNetwork, randomName, riskConfidence, riskFlags, riskKey,
} from '../src/index';

const NETS: Record<string, NetworkInfo> = {
  '73.0.0.1': { country: 'US', asn: 7922, org: 'Comcast Cable Communications, LLC' },
  '102.89.0.1': { country: 'NG', asn: 29465, org: 'MTN NIGERIA Communication limited' },
  '41.58.0.1': { country: 'GH', asn: 30986, org: 'Scancom' },
  '193.32.249.1': { country: 'NL', asn: 39351, org: '31173 Services AB', hosting: true },
  '185.220.101.1': { country: 'DE', asn: 60729, org: 'Stiftung Erneuerbare Freiheit', tor: true },
};
const intel: IpIntel = { lookup: (ip) => NETS[ip] ?? null };

/** highRisk: the site's high-risk country list. [] turns auto-suspend off, to test the review flags alone. */
async function setup(opts: { highRisk?: string[] } = {}) {
  const mp = await createMemoryPlatform({ ipIntel: intel });
  const site = (await mp.control.getSite('site_afterh'))!;
  if (opts.highRisk) { site.settings = { ...site.settings, highRiskCountries: opts.highRisk }; await mp.control.saveSite(site); }
  const signIn = async (email: string, ip: string) => {
    const site = (await mp.control.getSite('site_afterh'))!; // fresh, so settings changed in a test apply
    const s = await mp.platform.startVerification(site, 'email', email, { ip });
    return mp.platform.verifyCode(site, s.challengeId, s.devCode!, { ip });
  };
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return { mp, site, signIn, admin, repo: mp.sites.get('site_afterh')! };
}

test('a US profile signing in from Nigeria is flagged for review; the IP is not kept', async () => {
  const { mp, signIn, admin, repo } = await setup({ highRisk: [] });
  const { token } = await signIn('scam.test@example.com', '102.89.0.1');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  api.setToken(token);
  // no flag before they say where they live
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk').length, 0);
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Brenda', birthYear: 1985, gender: 'woman', seeking: ['man'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  const items = (await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk');
  assert.equal(items.length, 1);
  assert.match(items[0].summary, /Signs in from Nigeria, but their profile says United States/);
  assert.deepEqual(items[0].reasons, ['country mismatch', 'scam-hub country']);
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
  const { mp, signIn, admin } = await setup({ highRisk: [] });
  const { token } = await signIn('traveller@example.com', '73.0.0.1');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  api.setToken(token);
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Sam', birthYear: 1980, gender: 'man', seeking: ['woman'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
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
  // (two seeded sample members carry made-up sign-in states for the group vetting demo)
  assert.ok(rows.every((r) => !r.network?.countries.some((c) => c.code !== 'US')), 'the sign-in without a database left nothing');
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

test('random usernames are spotted; real names, slang and SkaDate accounts are not', () => {
  for (const n of ['xkqzjwp', 'a8f3k2d9', 'asdfgh22', 'Hccvvvb', 'mkldnsk']) assert.ok(randomName(n), n);
  for (const n of ['mike77', 'Johnny_B', 'CuddlySSBBW585', 'kathryn066', 'sydney_b', 'Rosa', 'tcampf']) assert.equal(randomName(n), null, n);
  const flags = (displayName: string, sources = ['aspnetdating']) => riskFlags({ country: 'US', displayName, imported: { sources } }).map((f) => f.code);
  assert.deepEqual(flags('xkqzjwp'), ['random_name']);
  assert.deepEqual(flags('xkqzjwp', ['skadate']), []);
});

test('confidence: one sign is low, two medium, several high; US territories count as the US', () => {
  const at = '2026-11-01T00:00:00Z';
  const ng = { countries: [{ code: 'NG', count: 2, lastAt: at }] };
  assert.equal(riskConfidence(riskFlags({ country: 'US', network: { countries: [{ code: 'MX', count: 1, lastAt: at }] } })), 'low');
  assert.equal(riskConfidence(riskFlags({ country: 'US', network: ng })), 'medium'); // mismatch + scam hub
  assert.equal(riskConfidence(riskFlags({ country: 'US', network: ng, displayName: 'xkqzjwp' })), 'high');
  assert.equal(riskConfidence(riskFlags({ country: 'US', risk: { sharedSignup: 4 } })), 'medium');
  assert.equal(riskConfidence(riskFlags({ country: 'US', network: { countries: [{ code: 'PR', count: 1, lastAt: at }] } })), null);
  assert.equal(riskConfidence(riskFlags({ country: 'US', about: 'Am a nice guy' })), null); // one writing hint stays a note
  assert.equal(isRelayNetwork(18705, 'BlackBerry Limited'), true);
  assert.equal(isRelayNetwork(7922, 'Comcast Cable Communications, LLC'), false);
});

test('bulk decisions act on one confidence bucket only, and refuse if it grew since the admin looked', async () => {
  const { mp, signIn, admin, repo } = await setup({ highRisk: [] });
  const mk = async (email: string, ip: string, name: string) => {
    const { token } = await signIn(email, ip);
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    api.setToken(token);
    await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: name, birthYear: 1985, gender: 'woman', seeking: ['man'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  };
  await mk('a1@example.com', '41.58.0.1', 'Anna'); // Ghana: mismatch + hub = medium
  await mk('a2@example.com', '102.89.0.1', 'Bea'); // Nigeria: medium
  await mk('a3@example.com', '193.32.249.1', 'Cleo'); // NL via VPN: mismatch + VPN = medium
  await mk('a4@example.com', '102.89.0.1', 'Qzxkvbnm'); // Nigeria + random name = high
  const b = await admin.riskBuckets('site_afterh');
  assert.deepEqual([b.high, b.medium, b.low], [1, 3, 0]);
  const medium = await admin.moderation('site_afterh', 'pending', { kind: 'risk', confidence: 'medium' });
  assert.equal(medium.length, 3);
  await assert.rejects(admin.bulkRisk('site_afterh', 'medium', 'approve', 2), /now has 3/);
  const r = await admin.bulkRisk('site_afterh', 'medium', 'approve', 3);
  assert.equal(r.done, 3);
  assert.deepEqual([r.buckets.high, r.buckets.medium], [1, 0]);
  const s = await admin.bulkRisk('site_afterh', 'high', 'reject', 1);
  assert.equal(s.done, 1);
  const all = (await repo.listAllMembers(500, 0)).rows;
  assert.equal(all.find((m) => m.displayName === 'Qzxkvbnm')!.status, 'suspended');
  assert.equal(all.find((m) => m.displayName === 'Bea')!.status, 'active');
});

// ---------------- High-risk countries: suspend at sign-in ----------------

const NETS2: Record<string, NetworkInfo> = {
  '102.88.0.9': { country: 'NG', asn: 9999, org: 'Some VPN Ltd', hosting: true },
  '185.220.101.9': { country: 'NG', asn: 60729, org: 'Tor exit', tor: true },
};
Object.assign(NETS, NETS2);

test('a sign-in from a high-risk country suspends at once, and admins see why', async () => {
  const { signIn, admin, repo } = await setup();
  await assert.rejects(signIn('new.scam@example.com', '102.89.0.1'), /suspended/);
  const m = (await repo.listAllMembers(500, 0)).rows.find((r) => r.status === 'suspended' && r.suspension?.reason === 'country')!;
  assert.ok(m, 'the new account is suspended');
  assert.equal(m.suspension!.by, 'auto');
  assert.equal(m.suspension!.country, 'NG');
  assert.match(m.suspension!.text, /signed in from Nigeria/);
  // shown in the member list and on the admin profile
  const row = (await admin.members('site_afterh', { status: 'suspended' })).rows.find((r) => r.id === m.id)!;
  assert.match(row.suspension!.text, /Nigeria/);
  assert.equal((await admin.memberProfile('site_afterh', m.id)).suspension?.reason, 'country');
  // in the audit log, without the IP
  const audit = await admin.audit('site_afterh');
  const e = audit.find((a) => a.action === 'member.auto_suspend')!;
  assert.ok(e && !JSON.stringify(e).includes('102.89'));
  // nothing waits in the queue for it
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.memberId === m.id).length, 0);
  // signing in again is still refused
  await assert.rejects(signIn('new.scam@example.com', '73.0.0.1'), /suspended/);

  // Reinstating allows that country for this member from now on
  await admin.setMemberStatus('site_afterh', m.id, 'active');
  const back = (await repo.getMember(m.id))!;
  assert.equal(back.suspension, undefined);
  assert.deepEqual(back.risk?.allowCountries, ['NG']);
  await signIn('new.scam@example.com', '102.89.0.1');
  assert.equal((await repo.getMember(m.id))!.status, 'active');
  // ...but not another high-risk country
  await assert.rejects(signIn('new.scam@example.com', '41.58.0.1'), /suspended/);
});

test('VPN and possible travelers go to the top of the queue instead; Tor and relays are left to the flags', async () => {
  const { mp, signIn, admin, repo } = await setup();
  // VPN exit in Nigeria: reviewed, not suspended
  await signIn('vpn.ng@example.com', '102.88.0.9');
  let items = (await admin.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'risk' && /Some VPN Ltd located in Nigeria/.test(i.summary));
  assert.equal(items.length, 1);
  assert.equal(items[0].confidence, 'high');
  assert.ok(items[0].reasons.includes('high-risk country'));

  // Tor's exit country means nothing: no suspension
  await signIn('tor.user@example.com', '185.220.101.9');
  assert.ok((await repo.listAllMembers(500, 0)).rows.every((r) => r.status !== 'suspended'));

  // An established US member who signed in from home before: possible traveler
  const { token } = await signIn('trip@example.com', '73.0.0.1');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  api.setToken(token);
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Traveler', birthYear: 1980, gender: 'man', seeking: ['woman'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  const id = (await api.me()).member.id;
  const m = (await repo.getMember(id))!;
  await repo.saveMember({ ...m, createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString() });
  await signIn('trip@example.com', '41.58.0.1');
  assert.equal((await repo.getMember(id))!.status, 'active');
  items = (await admin.moderation('site_afterh', 'pending')).filter((i) => i.memberId === id);
  assert.equal(items.length, 1);
  assert.equal(items[0].confidence, 'high');
  assert.ok(items[0].reasons.includes('possible traveler'));
  assert.match(items[0].summary, /may be traveling/);
  // the same country again doesn't add another item
  await signIn('trip@example.com', '41.58.0.1');
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.memberId === id).length, 1);
  // Looks fine: Ghana is allowed for them, and nothing comes back
  await admin.decide('site_afterh', items[0].id, 'approve');
  assert.deepEqual((await repo.getMember(id))!.risk?.allowCountries, ['GH']);
  await signIn('trip@example.com', '41.58.0.1');
  assert.equal((await admin.moderation('site_afterh', 'pending')).filter((i) => i.memberId === id).length, 0);
});

test('a brand-new account with a home country is not a traveler; the list is per site and editable', async () => {
  const { mp, signIn, admin, repo } = await setup();
  const { token } = await signIn('fresh@example.com', '73.0.0.1');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  api.setToken(token);
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Fresh', birthYear: 1980, gender: 'man', seeking: ['woman'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  const id = (await api.me()).member.id;
  await assert.rejects(signIn('fresh@example.com', '102.89.0.1'), /suspended/);
  assert.equal((await repo.getMember(id))!.status, 'suspended');
  await assert.rejects(api.me(), /suspended|sign in/i, 'existing devices are signed out');

  // Platform Admin edits the list
  const pa = createLocalAdminApi(mp.platform);
  const st = await pa.start(DEMO_PLATFORM_EMAIL);
  pa.setToken((await pa.verify(st.challengeId, st.devCode!)).token);
  let row = (await pa.platform()).sites.find((x) => x.id === 'site_afterh')!;
  assert.equal(row.highRiskDefault, true);
  assert.deepEqual(row.highRiskCountries, DEFAULT_HIGH_RISK_COUNTRIES);
  await assert.rejects(pa.platformUpdateSite('site_afterh', { highRiskCountries: ['NG', 'XX'] }), /Not a country code: XX/);
  await pa.platformUpdateSite('site_afterh', { highRiskCountries: ['gh', ' tg '] });
  row = (await pa.platform()).sites.find((x) => x.id === 'site_afterh')!;
  assert.deepEqual(row.highRiskCountries, ['GH', 'TG']);
  assert.equal(row.highRiskDefault, false);
  await signIn('naija@example.com', '102.89.0.1'); // Nigeria no longer on this site's list
  await assert.rejects(signIn('ghana@example.com', '41.58.0.1'), /suspended/);
  // other sites keep the default
  assert.deepEqual((await pa.platform()).sites.find((x) => x.id !== 'site_afterh')!.highRiskCountries, DEFAULT_HIGH_RISK_COUNTRIES);
  await pa.platformUpdateSite('site_afterh', { highRiskCountries: null });
  assert.equal((await pa.platform()).sites.find((x) => x.id === 'site_afterh')!.highRiskDefault, true);
  // owners can't change it
  await assert.rejects(admin.platformUpdateSite('site_afterh', { highRiskCountries: [] }));
});

test('countryRule: imported history alone never suspends anyone', () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const legacy = { country: 'US', createdAt: '2010-01-01T00:00:00Z', network: { countries: [{ code: 'NG', count: 40, lastAt: '2026-10-01T00:00:00Z' }] } };
  // only a live sign-in is judged; a US sign-in is fine whatever the old logs say
  assert.equal(countryRule(legacy, { country: 'US' }, DEFAULT_HIGH_RISK_COUNTRIES, now), null);
  assert.equal(countryRule(legacy, { country: 'NG', relay: true }, DEFAULT_HIGH_RISK_COUNTRIES, now), null);
  // no home sign-in in the record: a Nigeria sign-in suspends
  assert.equal(countryRule(legacy, { country: 'NG' }, DEFAULT_HIGH_RISK_COUNTRIES, now)?.action, 'suspend');
  // profile says Nigeria: no traveler exception
  assert.equal(countryRule({ ...legacy, country: 'NG' }, { country: 'NG' }, DEFAULT_HIGH_RISK_COUNTRIES, now)?.action, 'suspend');
});

test('clean-up: today\'s rules on members already here (dry run first, admin decisions respected)', async () => {
  const { mp, site, repo } = await setup();
  const base = (await repo.listAllMembers(500, 0)).rows.filter((m) => m.status === 'active' && m.profileComplete);
  const [a, b, c, d, e] = base;
  const old = new Date(Date.now() - 60 * 86_400_000).toISOString();
  const at = new Date().toISOString();
  // a: signed in here from Nigeria only
  await repo.saveMember({ ...a, country: 'US', network: { countries: [{ code: 'NG', count: 2, lastAt: at }] } });
  // b: old-site records put them in Ghana (waiting item)
  await repo.saveMember({ ...b, country: 'US', network: undefined, risk: { openItemId: 'mod_b' } });
  await repo.saveModeration({ id: 'mod_b', kind: 'risk', refId: b.id, memberId: b.id, summary: 'From the old site\'s records: Signs in from Ghana, but their profile says United States.', reasons: ['country mismatch', 'scam-hub country', 'old site'], confidence: 'medium', status: 'pending', createdAt: at });
  // c: profile says Togo
  await repo.saveMember({ ...c, country: 'TG', network: undefined });
  // d: established US member seen at home, then Ghana: traveler, queued
  await repo.saveMember({ ...d, country: 'US', createdAt: old, network: { countries: [{ code: 'GH', count: 1, lastAt: at }, { code: 'US', count: 9, lastAt: old }] } });
  // e: Nigeria, but an admin already allowed it
  await repo.saveMember({ ...e, country: 'US', network: { countries: [{ code: 'NG', count: 1, lastAt: at }] }, risk: { allowCountries: ['NG'] } });

  const dry = await mp.platform.applyRulesToExisting(site, { dryRun: true, profileCountry: true });
  assert.equal(dry.members['suspended: signed in here from a high-risk country'], 1);
  assert.equal(dry.members['suspended: old site records show sign-ins from a high-risk country'], 1);
  assert.equal(dry.members['suspended: profile country is a high-risk country'], 1);
  assert.equal(dry.members['possible traveler (queued, not suspended)'], 1);
  assert.deepEqual(dry.suspendedFrom, { NG: 1, GH: 1, TG: 1 });
  assert.equal((await repo.getMember(a.id))!.status, 'active', 'a dry run changes nothing');

  const noProfile = await mp.platform.applyRulesToExisting(site, { dryRun: true, profileCountry: false });
  assert.equal(noProfile.members['suspended: profile country is a high-risk country'], undefined);

  await mp.platform.applyRulesToExisting(site, { dryRun: false, profileCountry: true });
  for (const x of [a, b, c]) assert.equal((await repo.getMember(x.id))!.suspension?.reason, 'country');
  assert.equal((await repo.getMember(d.id))!.status, 'active');
  assert.equal((await repo.getMember(e.id))!.status, 'active');
  assert.equal((await repo.getModeration('mod_b'))!.status, 'rejected', 'the waiting item is settled');
  const q = (await repo.listModeration('pending', { kind: 'risk' })).filter((i) => i.memberId === d.id);
  assert.equal(q.length, 1);
  assert.equal(q[0].confidence, 'high');
  // safe to repeat
  const again = await mp.platform.applyRulesToExisting(site, { dryRun: false, profileCountry: true });
  assert.deepEqual(again.suspendedFrom, {});
});

test('"seeking for" is scam wording; "seeking for now" and "seeking a man" are not', () => {
  const label = (t: string) => writingFlags(t, 'US').find((f) => f.code === 'scam_phrases')?.text ?? '';
  assert.match(label('Am seeking for a honest man'), /"seeking for"/);
  assert.match(label('I am Seeking  for my soulmate'), /"seeking for"/);
  assert.equal(label('Seeking a kind man to share life with'), '');
  assert.equal(label('Not seeking for now, just friends'), '');
});

test('blocked sign-up networks match only their range', async () => {
  const { blockedSignupNetwork } = await import('../src/network-risk');
  const nets = ['108.78.141.0/24'];
  assert.equal(blockedSignupNetwork('108.78.141.85', nets), '108.78.141.0/24');
  assert.equal(blockedSignupNetwork('::ffff:108.78.141.2', nets), '108.78.141.0/24');
  assert.equal(blockedSignupNetwork('108.78.142.85', nets), null);
  assert.equal(blockedSignupNetwork('108.78.141.85'), null);
  assert.equal(blockedSignupNetwork('2600::1'), null);
  assert.equal(blockedSignupNetwork(undefined), null);
});
