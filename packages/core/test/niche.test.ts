import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, memberFlags, outsideNiche,
  profileFlags, seedSites, textFlags, upgradeNicheFields, type Site,
} from '../src/index';

const sites = () => seedSites(new Date());
const dal = () => sites().find((s) => s.slug === 'datealittle')!;
const hf = () => sites().find((s) => s.slug === 'hfriends')!;
const codes = (site: Site, fields: Record<string, any>, gender: any = 'man', about = '') => memberFlags(site, { fields, gender, about }).map((f) => f.code).sort();

test('stature vs. height and gender', () => {
  const s = dal();
  assert.deepEqual(codes(s, { stature: 'Average height', height: 102 }), ['stature_short'], 'says average, 3\'4"');
  assert.deepEqual(codes(s, { stature: 'Average height', height: 175 }), []);
  assert.deepEqual(codes(s, { stature: 'Little person', dwarfism_type: 'Achondroplasia', height: 122 }), []);
  assert.deepEqual(codes(s, { stature: 'Little person', dwarfism_type: 'Achondroplasia', height: 178 }), ['stature_tall'], 'claims dwarfism, average height');
  // women and men have their own limits
  assert.deepEqual(codes(s, { stature: 'Little person', height: 160 }, 'woman'), ['stature_tall']);
  assert.deepEqual(codes(s, { stature: 'Little person', height: 160 }, 'man'), []);
  assert.deepEqual(codes(s, { stature: 'Short stature', height: 160 }, 'man'), []);
  assert.deepEqual(codes(s, { stature: 'Short stature', height: 180 }, 'man'), ['stature_tall']);
  assert.deepEqual(codes(s, { stature: 'Average height', dwarfism_type: 'Achondroplasia', height: 170 }), ['stature_mixed']);
  assert.deepEqual(codes(s, { stature: 'Average height', dwarfism_type: 'Prefer not to say', height: 170 }), []);
  const f = profileFlags(s, { fields: { stature: 'Average height', height: 102 }, gender: 'woman' })[0];
  assert.ok(f.signals.some((x) => /3′ 4″ \(102 cm\)/.test(x)), f.signals.join(' | '));
  assert.ok(f.signals.includes('Gender: Woman'));
  // other sites never get these checks
  assert.deepEqual(codes(sites()[0], { stature: 'Average height', height: 102 }), []);
});

test('disability answers that do not add up', () => {
  const s = hf();
  assert.deepEqual(codes(s, { accessibility: ['No disability'] }), []);
  assert.deepEqual(codes(s, { accessibility: ['No disability', 'Wheelchair user'] }), ['disability_mixed']);
  const all = s.fields.find((f) => f.key === 'accessibility')!.options!.filter((o) => o !== 'Prefer not to say');
  assert.deepEqual(codes(s, { accessibility: all }), ['disability_all', 'disability_mixed']);
  assert.deepEqual(codes(s, { accessibility: ['Wheelchair user', 'Chronic illness', 'Speech or communication'] }), []);
});

test('wording: couples looking for a third, fetish and gawker accounts', () => {
  const t = (site: Site, text: string) => textFlags(site, text, 'About me').map((f) => f.code);
  assert.deepEqual(t(dal(), 'My wife and I are looking for a third to have some fun with'), ['couple_third']);
  assert.deepEqual(t(dal(), "We're a fun married couple seeking a woman"), ['couple_third']);
  assert.deepEqual(t(dal(), 'Looking for our unicorn!'), ['couple_third']);
  assert.deepEqual(t(dal(), "I've always wanted to be with a little woman"), ['fetish']);
  assert.deepEqual(t(dal(), 'Dating a midget is on my bucket list'), ['fetish']);
  assert.deepEqual(t(hf(), 'Amputee devotee here'), ['fetish']);
  // ordinary profiles and members setting boundaries are left alone
  assert.deepEqual(t(dal(), 'Third time trying online dating. Our third date ideas: mini golf. I am the third of five kids.'), []);
  assert.deepEqual(t(dal(), 'No fetish people please, and not into kink.'), []);
  assert.deepEqual(t(hf(), 'Devotees not welcome. No devotees!'), []);
  assert.deepEqual(t(dal(), 'Travel is on my bucket list, and I love short road trips.'), []);
  const sig = textFlags(dal(), 'Hi there. My husband and I want to meet someone special to join us.', 'About me')[0].signals[0];
  assert.match(sig, /^About me: ".*husband and I want.*"$/);
  assert.deepEqual(t(sites()[0], 'My wife and I want a third'), [], 'AfterH has no niche checks');
});

test('who is outside the niche', () => {
  assert.equal(outsideNiche(dal(), { fields: { stature: 'Average height' } }), true);
  assert.equal(outsideNiche(dal(), { fields: { stature: 'Short stature' } }), false);
  assert.equal(outsideNiche(dal(), { fields: { stature: 'Prefer not to say' } }), false);
  assert.equal(outsideNiche(dal(), { fields: {} }), false);
  assert.equal(outsideNiche(hf(), { fields: { accessibility: ['No disability'] } }), true);
  assert.equal(outsideNiche(hf(), { fields: { accessibility: ['No disability', 'Other'] } }), false);
  assert.equal(outsideNiche(sites()[0], { fields: { stature: 'Average height' } }), false);
});

test('older site definitions are upgraded, keeping options an admin added', () => {
  const s = dal();
  s.fields = s.fields.filter((f) => f.key !== 'dwarfism_type');
  s.fields[0] = { key: 'stature', label: 'Stature', type: 'select', options: ['Little person', 'Average height', 'Prefer not to say', 'Tall'], required: true, filterable: true, order: 1 };
  delete s.settings.niche;
  assert.equal(upgradeNicheFields(s), true);
  assert.deepEqual(s.fields.find((f) => f.key === 'stature')!.options, ['Little person', 'Short stature', 'Average height', 'Prefer not to say', 'Tall']);
  assert.ok(s.fields.some((f) => f.key === 'dwarfism_type'));
  assert.equal(s.settings.niche!.field, 'stature');
  assert.equal(upgradeNicheFields(s), false, 'second run changes nothing');
  const h = hf();
  h.fields = h.fields.filter((f) => f.key !== 'disability_details');
  h.fields[0] = { ...h.fields[0], options: ['Wheelchair user', 'Prefer not to say'], exclusive: undefined };
  delete h.settings.niche;
  assert.equal(upgradeNicheFields(h), true);
  assert.ok(h.fields[0].options!.includes('No disability'));
  assert.deepEqual(h.fields[0].exclusive, ['No disability', 'Prefer not to say']);
  assert.ok(h.fields.some((f) => f.key === 'disability_details'));
  assert.equal(upgradeNicheFields(sites()[0]), false);
});

async function dalMember(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string, fields: Record<string, any>, gender: any = 'man', about = '') {
  const api = createLocalMemberApi(mp.platform, 'datealittle', 'web');
  const st = await api.startVerification('email', email);
  const { token } = await api.verify(st.challengeId, st.devCode!);
  api.setToken(token);
  (api as any).token = token;
  await api.updateMe({ displayName: email.split('@')[0], birthYear: 1990, gender, seeking: ['woman', 'man'], postal: '80202', fields, about });
  return api;
}

test('Browse and Discover show the niche by default; members can include everyone', async () => {
  const mp = await createMemoryPlatform();
  const avg = await dalMember(mp, 'avg.person@example.com', { stature: 'Average height', height: 178 }, 'woman');
  const viewer = await dalMember(mp, 'lp.viewer@example.com', { stature: 'Little person', height: 120 });
  const avgId = (await avg.me()).member.id;
  const wide = { withinMiles: null, withPhoto: false, ageMin: 18, ageMax: 99, pageSize: 48 } as const;
  const discover = async () => {
    const p = mp.platform as any;
    return p.discover(await p.memberCtx(await p.resolveSite('datealittle'), (viewer as any).token, 'web'), 500) as Promise<{ id: string }[]>;
  };
  const all = async (everyone?: boolean) => {
    const ids: string[] = [];
    for (let page = 1; ; page++) {
      const r = await viewer.search({ ...wide, everyone, page });
      ids.push(...r.people.map((p) => p.id));
      if (page * r.pageSize >= r.total) return ids;
    }
  };
  assert.ok(!(await all()).includes(avgId), 'average height hidden by default');
  assert.ok((await all(true)).includes(avgId), 'shown when including everyone');
  assert.ok(!(await discover()).some((c) => c.id === avgId));
  await viewer.updateMe({ showEveryone: true });
  assert.ok((await all()).includes(avgId), 'remembered choice is the default');
  assert.ok((await discover()).some((c) => c.id === avgId));
  // an average-height member browsing sees little people as usual
  assert.ok((await avg.search({ ...wide })).total > 0);
});

test('suspicious accounts land in review once; Looks fine sticks; Suspend is the admin\'s call', async () => {
  const mp = await createMemoryPlatform();
  const sus = await dalMember(mp, 'sus@example.com', { stature: 'Average height', height: 102 });
  const id = (await sus.me()).member.id;
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const mine = async () => (await admin.moderation('site_datealittle', 'pending')).filter((i) => i.kind === 'member' && i.memberId === id);
  let items = await mine();
  assert.equal(items.length, 1);
  assert.equal(items[0].reasons[0], 'Says average height, but is very short');
  assert.ok(items[0].signals!.some((s) => s.startsWith('Height: 3′ 4″')));
  assert.equal((await sus.me()).member.status, 'active', 'flagging never suspends');

  await sus.updateMe({ about: 'Hello!' }); // a second save doesn't duplicate it
  assert.equal((await mine()).length, 1);
  await admin.decide('site_datealittle', items[0].id, 'approve');
  assert.equal((await mine()).length, 0);
  const again = await admin.runNicheChecks('site_datealittle');
  assert.ok(again.checked > 1);
  assert.equal((await mine()).length, 0, 'marked fine: same answers are not raised again');

  // messages: wording flags the sender for review without holding the message
  const other = await dalMember(mp, 'lp.other@example.com', { stature: 'Little person', height: 115 }, 'woman');
  const otherId = (await other.me()).member.id;
  const conv = await sus.send(otherId, 'My wife and I are looking for a third, are you interested?');
  assert.equal(conv.messages.at(-1)!.held ?? false, false);
  items = await mine();
  assert.equal(items.length, 1);
  assert.equal(items[0].reasons[0], 'May be a couple looking for a "third"');
  assert.match(items[0].signals![0], /^Message to lp\.other: /);
  assert.equal(items[0].signals!.length, 1, 'two matching phrases in one message give one evidence line');
  await admin.decide('site_datealittle', items[0].id, 'reject');
  const view = await admin.memberProfile('site_datealittle', id);
  assert.equal(view.status, 'suspended');
});

test('profile edits accept heights under 3 feet and longer disability details', async () => {
  const mp = await createMemoryPlatform();
  const api = await dalMember(mp, 'short@example.com', { stature: 'Little person', dwarfism_type: 'Primordial dwarfism (MOPD, Seckel)', height: 74 });
  assert.equal((await api.me()).member.fields.height, 74);
  const h = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  const st = await h.startVerification('email', 'hf@example.com');
  h.setToken((await h.verify(st.challengeId, st.devCode!)).token);
  await h.updateMe({ displayName: 'Robin', birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { accessibility: ['Wheelchair user'], disability_details: 'x'.repeat(450) } });
  await assert.rejects(h.updateMe({ fields: { accessibility: ['No disability', 'Wheelchair user'] } }), /can't be combined/);
});
