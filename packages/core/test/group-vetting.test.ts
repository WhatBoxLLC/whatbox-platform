import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL, noteSignIn, vetFlags, type IpIntel, type NetworkInfo, type VetMember,
} from '../src/index';

const NOW = new Date('2026-12-15T12:00:00Z');
const DALLAS = { city: 'Dallas', region: 'TX', country: 'US', lat: 32.7831, lng: -96.8067 };
const base = (over: Partial<VetMember> = {}): VetMember => ({
  city: 'Plano', region: 'TX', country: 'US', lat: 33.0198, lng: -96.6989, createdAt: '2026-01-01T00:00:00Z',
  hasPhoto: true, idVerified: false, underReview: false, answers: ['A friend told me about it'], ...over,
});
const codes = (m: VetMember, g = DALLAS) => vetFlags(g, m, NOW).map((f) => f.code);

test('vetting: area check uses the main city and its mile radius', () => {
  assert.deepEqual(codes(base()), ['in_area']);
  const austin = base({ city: 'Austin', lat: 30.2711, lng: -97.7437 });
  const f = vetFlags(DALLAS, austin, NOW);
  assert.equal(f[0].code, 'outside_area');
  assert.match(f[0].text, /about 18\d miles from Dallas, outside the group's 75-mile area/);
  assert.deepEqual(codes(austin, { ...DALLAS, radiusMiles: 250 } as never), ['in_area'], 'a wider area takes them in');
  assert.deepEqual(codes(base({ city: '', lat: 0, lng: 0 })), ['no_location']);
});

test('vetting: sign-in country is an alert, sign-in state a softer hint, VPN a note; nothing admin-only leaks', () => {
  let net = noteSignIn(undefined, { country: 'VE', asn: 8048, org: 'CANTV' }, NOW);
  let f = vetFlags(DALLAS, base({ network: net }), NOW);
  assert.equal(f[0].code, 'signin_abroad');
  assert.match(f[0].text, /Signs in from Venezuela, but their profile says United States/);

  // one Ohio sign-in is not enough; two with none from Texas is
  net = noteSignIn(undefined, { country: 'US', region: 'OH', asn: 7922, org: 'Comcast' }, NOW);
  assert.ok(!codes(base({ network: net })).includes('signin_state'));
  net = noteSignIn(net, { country: 'US', region: 'OH', asn: 7922, org: 'Comcast' }, NOW);
  f = vetFlags(DALLAS, base({ network: net }), NOW);
  assert.equal(f[0].code, 'signin_state');
  assert.match(f[0].text, /Usually signs in from Ohio, but their profile says Texas/);
  net = noteSignIn(net, { country: 'US', region: 'TX', asn: 7922, org: 'Comcast' }, NOW);
  assert.ok(codes(base({ network: net })).includes('signin_here'), 'one sign-in from home state clears it');

  // phones and VPNs never record a state
  const phone = noteSignIn(undefined, { country: 'US', region: 'GA', mobile: true, asn: 21928, org: 'T-Mobile USA' }, NOW);
  assert.equal(phone.regions, undefined);
  const vpn = noteSignIn(undefined, { country: 'US', region: 'NJ', hosting: true, asn: 9009, org: 'M247 Europe SRL' }, NOW);
  assert.equal(vpn.regions, undefined);
  f = vetFlags(DALLAS, base({ network: vpn }), NOW);
  const v = f.find((x) => x.code === 'vpn')!;
  assert.ok(v && !/M247/.test(v.text), 'no network names');

  const all = JSON.stringify(vetFlags(DALLAS, base({ network: vpn, underReview: true }), NOW));
  assert.ok(!/@|\d+\.\d+\.\d+\.\d+|liked|messag|scam/i.test(all), 'no emails, IPs, like counts or review reasons');
});

test('vetting: moving the profile into the area right before asking is flagged', () => {
  const log = [{ at: '2026-12-13T12:00:00Z', city: 'Columbus', region: 'OH', country: 'US', lat: 39.96, lng: -83.0 }];
  const f = vetFlags(DALLAS, base({ locationLog: log, askedAt: '2026-12-14T12:00:00Z' }), NOW);
  assert.equal(f[0].code, 'moved_in');
  assert.match(f[0].text, /1 day before asking to join\. It said Columbus, OH, USA before/);
  const old = [{ ...log[0], at: '2026-12-01T00:00:00Z', lat: 32.9, lng: -96.9, city: 'Irving' }];
  assert.ok(codes(base({ locationLog: old, askedAt: '2026-12-14T12:00:00Z' })).includes('location_changed'));
});

test('vetting: new account, no photo, one-word answers, safety check, ID verified', () => {
  const f = codes(base({ createdAt: '2026-12-14T00:00:00Z', hasPhoto: false, answers: ['ok'], underReview: true, idVerified: true }));
  for (const c of ['safety_check', 'new_account', 'no_photo', 'short_answers', 'id_verified']) assert.ok(f.includes(c as never), c);
  assert.equal(f[0], 'safety_check');
});

test('organizers see the hints on join requests; ZIP changes are logged; admins see the same', async () => {
  const NETS: Record<string, NetworkInfo> = { '73.0.0.1': { country: 'US', region: 'OH', asn: 7922, org: 'Comcast Cable' } };
  const intel: IpIntel = { lookup: (ip) => NETS[ip] ?? null };
  const mp = await createMemoryPlatform({ ipIntel: intel });
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const site = (await mp.control.getSite('site_afterh'))!;
  const member = async (email: string, name: string, ip?: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await mp.platform.startVerification(site, 'email', email, { ip });
    const v = await mp.platform.verifyCode(site, s.challengeId, s.devCode!, { ip });
    api.setToken(v.token);
    if (v.isNew) await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: name, birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  await admin.updateSite('site_afterh', { settings: { groups: { enabled: true, freeChat: false, paidShareContact: false } } });
  const rows = await admin.saveGroup('site_afterh', { name: 'Metroplex Vet Group', city: 'Dallas', region: 'TX', country: 'US', radiusMiles: 60, questions: ['How did you hear about us?'] });
  const g = rows.find((x) => x.name === 'Metroplex Vet Group')!;
  assert.ok(g.lat && g.lng, 'the main city is found on the map');
  assert.equal(g.radiusMiles, 60);
  await assert.rejects(admin.saveGroup('site_afterh', { id: g.id, name: 'Metroplex Vet Group', city: 'Dallas', region: 'TX', country: 'US', radiusMiles: 2 }), /between 5 and 1,000/);

  const mod = await member(DEMO_MEMBER_EMAIL, 'Mod');
  await admin.setGroupRole('site_afterh', g.id, mod.id, 'owner');
  const denver = await member('denver.vet@example.com', 'Dee', '73.0.0.1');
  await denver.api.joinGroup(g.id, ['Online']);
  let req = (await mod.api.groupRequests(g.id))[0];
  assert.equal(req.vetting[0].code, 'outside_area');
  assert.match(req.vetting[0].text, /Denver, CO.*outside the group's 60-mile area/);

  // they move their profile to Dallas to get past it: logged and flagged
  await denver.api.updateMe({ location: { country: 'US', placeId: 'city:US:Dallas' } });
  req = (await mod.api.groupRequests(g.id))[0];
  assert.equal(req.vetting[0].code, 'moved_in');
  assert.match(req.vetting[0].text, /It said Denver, CO, USA before/);
  assert.ok(req.vetting.some((f) => f.code === 'in_area'));
  assert.ok(req.vetting.some((f) => f.code === 'new_account'));

  const people = await admin.groupMembers('site_afterh', g.id);
  assert.deepEqual(people.find((p) => p.memberId === denver.id)!.vetting!.map((f) => f.code), req.vetting.map((f) => f.code));
});
