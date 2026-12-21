import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  autoSuspendReasons, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, memberFlags, outsideNiche,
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
  assert.deepEqual(codes(s, { stature: 'Little person', height: 155 }, 'man'), ['stature_borderline'], 'past the medical cutoff (147 cm), under the men\'s limit');
  assert.deepEqual(codes(s, { stature: 'Little person', height: 160 }, 'man'), ['stature_tall']);
  assert.deepEqual(codes(s, { stature: 'Short stature', height: 155 }, 'woman'), ['stature_tall'], 'above the medical short-stature line for women');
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

async function dalMember(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string, fields: Record<string, any>, gender: any = 'man', about = 'Easygoing, kind and always up for a good chat.') {
  const api = createLocalMemberApi(mp.platform, 'datealittle', 'web');
  const st = await api.startVerification('email', email);
  const { token } = await api.verify(st.challengeId, st.devCode!);
  api.setToken(token);
  (api as any).token = token;
  await api.updateMe({ displayName: email.split('@')[0], birthYear: 1990, gender, seeking: ['woman', 'man'], postal: '80202', fields, ...(about ? { about } : {}) });
  return api;
}

test('Browse and Discover show the niche by default; members can include everyone', async () => {
  const mp = await createMemoryPlatform();
  const avg = await dalMember(mp, 'avg.person@example.com', { stature: 'Average height', height: 172 }, 'woman');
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

  await sus.updateMe({ about: 'Hello! Short and sweet, nothing more.' }); // a second save doesn't duplicate it
  assert.equal((await mine()).length, 1);
  await admin.decide('site_datealittle', items[0].id, 'approve');
  assert.equal((await mine()).length, 0);
  const again = await admin.runNicheChecks('site_datealittle');
  assert.ok(again.checked > 1);
  assert.equal((await mine()).length, 0, 'marked fine: same answers are not raised again');

  // messages: wording flags the sender for review, and a first message from a limited account waits for an admin
  const other = await dalMember(mp, 'lp.other@example.com', { stature: 'Little person', height: 115 }, 'woman');
  const otherId = (await other.me()).member.id;
  const conv = await sus.send(otherId, 'My wife and I are looking for a third, are you interested?');
  assert.equal(conv.messages.at(-1)!.held, true);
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

const hard = (site: Site, fields: Record<string, any>, about = '', gender: any = 'man', displayName = 'Sam') =>
  autoSuspendReasons(site, { fields, gender, about, displayName }).map((h) => h.code);

test('hard rules: "midget", far-off heights and devotee wording suspend; boundaries and real answers do not', () => {
  const s = dal();
  assert.deepEqual(hard(s, {}, 'Looking for a cute midget to have fun with'), ['slur']);
  assert.deepEqual(hard(s, {}, 'midgets are hot'), ['slur']);
  assert.deepEqual(hard(s, {}, '', 'man', 'MidgetLover'), [], 'a run-together name is not the word itself');
  assert.deepEqual(hard(s, {}, '', 'man', 'Midget Lover'), ['slur', 'devotee']);
  // little people setting a boundary
  assert.deepEqual(hard(s, {}, "Please don't call me a midget."), []);
  assert.deepEqual(hard(s, {}, 'I hate the word midget. I am a proud little person.'), []);
  assert.deepEqual(hard(s, {}, 'No midget jokes'), []);
  // heights: 6'2" with dwarfism is out; a short-but-plausible answer stays a review flag
  // Dec 21 2026: past the tallest dwarfism type (hypochondroplasia: men 5'5", women 4'11") is suspended
  assert.deepEqual(hard(s, { stature: 'Little person', dwarfism_type: 'Achondroplasia', height: 170 }), ['stature_far']);
  assert.deepEqual(hard(s, { stature: 'Prefer not to say', dwarfism_type: 'Achondroplasia', height: 168 }), ['stature_far'], '5\'6" man');
  assert.deepEqual(hard(s, { stature: 'Little person', height: 165 }), [], '5\'5" little person man: review, not suspend');
  assert.deepEqual(codes(s, { stature: 'Little person', height: 165 }), ['stature_tall']);
  assert.deepEqual(hard(s, { stature: 'Little person', height: 155 }, '', 'woman'), ['stature_far'], '5\'1" little person woman');
  assert.deepEqual(hard(s, { stature: 'Little person', height: 150 }, '', 'woman'), [], '4\'11" woman');
  // short stature: medical line about 5'4" men / 4'11" women; suspended from 5'7" men, 5'3" women
  assert.deepEqual(hard(s, { stature: 'Short stature', height: 168 }, '', 'man'), [], '5\'6" man: review');
  assert.deepEqual(hard(s, { stature: 'Short stature', height: 170 }, '', 'man'), ['stature_far']);
  assert.deepEqual(hard(s, { stature: 'Short stature', height: 157 }, '', 'woman'), [], '5\'2" woman');
  assert.deepEqual(hard(s, { stature: 'Short stature', height: 160 }, '', 'woman'), ['stature_far'], '5\'3" woman');
  // Jeff, Dec 21 2026: anyone taller than 5'8" is suspended on DateALittle, whatever their stature answer
  assert.deepEqual(hard(s, { stature: 'Little person', dwarfism_type: 'Achondroplasia', height: 188 }), ['too_tall']);
  assert.deepEqual(hard(s, { stature: 'Short stature', height: 178 }, '', 'man'), ['too_tall']);
  assert.deepEqual(hard(s, { stature: 'Average height', height: 175 }), ['too_tall'], '5\'9"');
  assert.deepEqual(hard(s, { stature: 'Average height', height: 173 }), [], '5\'8" (173 cm shows as 5\'8")');
  assert.deepEqual(hard(s, { stature: 'Average height', height: 190 }, "I'm 6'3\" and I love short women."), ['too_tall', 'admits_not_lp']);
  // people 5'8" or shorter who like short people are welcome
  assert.deepEqual(hard(s, { stature: 'Average height', height: 172 }, "I'm 5'8\" and I love short women."), []);
  assert.deepEqual(hard(s, {}, 'Not a dwarf fetish, just a regular guy'), []);
  assert.deepEqual(hard(s, {}, 'I have a dwarf fetish'), ['devotee']);
  // HFriends
  const h = hf();
  assert.deepEqual(hard(h, {}, 'Amputee devotee looking for fun'), ['devotee']);
  assert.deepEqual(hard(h, {}, 'Stump lover here'), ['devotee']);
  assert.deepEqual(hard(h, {}, 'No devotees please. Devotees not welcome.'), []);
  assert.deepEqual(hard(h, {}, 'A devotee of jazz and long walks'), []);
  assert.deepEqual(hard(h, {}, 'I use a wheelchair and love music'), []);
  assert.deepEqual(hard(h, {}, 'midget'), [], 'the slur rule is for DateALittle');
  assert.deepEqual(hard(sites()[0], {}, 'midget devotee'), [], 'AfterH has no niche rules');
});

async function signedAdmin(mp: Awaited<ReturnType<typeof createMemoryPlatform>>) {
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return admin;
}

test('hard rules suspend at sign-up with a reason; a reinstate sticks for the same words', async () => {
  const mp = await createMemoryPlatform();
  const admin = await signedAdmin(mp);
  const tall = await dalMember(mp, 'tall@example.com', { stature: 'Little person', dwarfism_type: 'Achondroplasia', height: 188 });
  await assert.rejects(tall.me(), /./, 'signed out once suspended');
  const site = await (mp.platform as any).resolveSite('datealittle');
  const repo = await (mp.platform as any).repo(site);
  const m = (await repo.listAllMembers(500, 0)).rows.find((x: any) => x.displayName === 'tall');
  assert.equal(m.status, 'suspended');
  assert.equal(m.suspension.reason, 'niche');
  assert.match(m.suspension.text, /height 6′ 2″ \(188 cm\) is taller than 5'8"/);
  await admin.setMemberStatus('site_datealittle', m.id, 'active');
  const back = await repo.getMember(m.id);
  assert.equal(back.status, 'active');
  // re-running the rules leaves a reinstated member alone
  await (mp.platform as any).applyNicheRules(site, { dryRun: false }); // (demo members taller than 5'8" are suspended by it)
  assert.equal((await repo.getMember(m.id)).status, 'active');
});

test('WhatBox AI and fetish wording limit an account until an admin decides', async () => {
  const calls: string[] = [];
  const mp = await createMemoryPlatform({
    textChecker: { async gawker(_s, text) { calls.push(text); return /pocket/i.test(text) ? { score: 0.9, category: 'fetish', cues: ['pocket sized'] } : { score: 0.1, category: 'none', cues: [] }; } },
  });
  const admin = await signedAdmin(mp);
  const viewer = await dalMember(mp, 'lp.viewer2@example.com', { stature: 'Little person', height: 120 }, 'woman');
  const gawk = await dalMember(mp, 'gawk@example.com', { stature: 'Average height', height: 172 }, 'man', 'I want a pocket sized girlfriend to carry around');
  const fine = await dalMember(mp, 'fine@example.com', { stature: 'Average height', height: 172 }, 'man', 'Average guy who loves short women and hiking.');
  const gid = (await gawk.me()).member.id, fid = (await fine.me()).member.id, vid = (await viewer.me()).member.id;
  assert.ok(calls.some((t) => /pocket/.test(t)) && calls.some((t) => /hiking/.test(t)));
  const wide = { withinMiles: null, withPhoto: false, ageMin: 18, ageMax: 99, pageSize: 48, everyone: true } as const;
  const ids = async () => (await viewer.search(wide)).people.map((p) => p.id);
  assert.ok(!(await ids()).includes(gid), 'limited account hidden from Browse');
  assert.ok((await ids()).includes(fid), 'an average-height man who likes short women is shown');
  // a limited account's first message waits for an admin
  assert.equal((await gawk.send(vid, 'Hey there, how are you?')).messages.at(-1)!.held, true);
  assert.equal((await fine.send(vid, 'Hey there, how are you?')).messages.at(-1)!.held ?? false, false);
  const items = (await admin.moderation('site_datealittle', 'pending')).filter((i) => i.memberId === gid && i.kind === 'member');
  const ai = items.find((i) => i.reasons[0].startsWith('WhatBox AI'))!;
  assert.ok(ai, 'AI concern is in the queue');
  assert.match(ai.signals![0], /About me: WhatBox AI 90% \(fetish\)/);
  assert.ok(items.some((i) => i.reasons[0].startsWith('Wording suggests')), '"pocket sized" is also caught by wording');
  await admin.decide('site_datealittle', ai.id, 'approve');
  assert.ok(!(await ids()).includes(gid), 'still limited while the other concern waits');
  for (const i of items.filter((x) => x.id !== ai.id)) await admin.decide('site_datealittle', i.id, 'approve');
  assert.ok((await ids()).includes(gid), 'shown again once every concern is marked fine');
});

test('the clean-up dry run counts without changing anyone; the sign-up report has counts only', async () => {
  const mp = await createMemoryPlatform();
  const site = await (mp.platform as any).resolveSite('datealittle');
  const repo = await (mp.platform as any).repo(site);
  await dalMember(mp, 'ok@example.com', { stature: 'Little person', height: 120 }, 'woman');
  // an older account that predates the rules
  const before = await dalMember(mp, 'older@example.com', { stature: 'Average height', height: 172 });
  const bid = (await before.me()).member.id;
  const m = await repo.getMember(bid);
  await repo.saveMember({ ...m, about: 'Dating a midget is on my bucket list' });
  const dry = await (mp.platform as any).applyNicheRules(site, { dryRun: true });
  assert.equal(dry.suspended.slur, 1);
  assert.equal((await repo.getMember(bid)).status, 'active', 'dry run changes nothing');
  const real = await (mp.platform as any).applyNicheRules(site, { dryRun: false });
  assert.equal(real.suspended.slur, 1);
  assert.equal((await repo.getMember(bid)).status, 'suspended');
  const rep = await (mp.platform as any).signupReport(site, 30);
  assert.ok(rep.signups >= 2);
  assert.ok(rep.byGender.woman >= 1);
  assert.ok(!JSON.stringify(rep).includes('example.com'), 'no member details');
});

test('DateALittle: "I\'m not a little person, but..." and "I\'m 6\'1"" in About me suspend; short stature and LP family go to review', () => {
  const s = dal();
  assert.deepEqual(hard(s, { stature: 'Average height', height: 165 }, "I'm not a little person but I find them so cute."), ['admits_not_lp']);
  assert.deepEqual(hard(s, { stature: 'Prefer not to say', height: 122 }, "I'm 6'1\" and looking for a short lady."), ['admits_not_lp'], 'says 4\'0", writes 6\'1"');
  assert.deepEqual(hard(s, { height: 122 }, 'Honestly I am 6 foot 2, love tiny women'), ['admits_not_lp']);
  assert.deepEqual(hard(s, { height: 122 }, "I'm 185 cm tall"), ['admits_not_lp']);
  assert.deepEqual(hard(s, { height: 122 }, "I'm 4'2\" and proud"), []);
  assert.deepEqual(hard(s, { height: 122 }, "I'm 5'8\" and kind"), [], '5\'8" is allowed');
  // review, not suspend
  assert.deepEqual(hard(s, { stature: 'Short stature', height: 150 }, "I'm not a little person, I have short stature from a hormone condition."), []);
  assert.deepEqual(codes(s, { stature: 'Short stature', height: 150 }, 'woman', "I'm not a little person, I have short stature from a hormone condition."), ['not_lp']);
  assert.deepEqual(hard(s, { stature: 'Average height', height: 165 }, "I'm not a little person myself but my son is, so I know the community."), []);
  assert.deepEqual(codes(s, { stature: 'Average height', height: 165 }, 'man', "I'm not a little person myself but my son is, so I know the community."), ['not_lp']);
  assert.deepEqual(codes(s, { stature: 'Average height', height: 165 }, 'man', "I'm average height but love short women."), ['not_lp']);
  assert.deepEqual(hard(hf(), { height: 122 }, "I'm not a little person but whatever"), [], 'HFriends is left out');
});

test('DateALittle: a message admitting "not a little person" suspends the sender and is not delivered', async () => {
  const mp = await createMemoryPlatform();
  const viewer = await dalMember(mp, 'lp.viewer3@example.com', { stature: 'Little person', height: 120 }, 'woman');
  const gawk = await dalMember(mp, 'avg3@example.com', { stature: 'Average height', height: 165 });
  const fam = await dalMember(mp, 'dad3@example.com', { stature: 'Average height', height: 165 });
  const vid = (await viewer.me()).member.id;
  await assert.rejects(gawk.send(vid, "Hi! I'm not a little person but I'd love to chat."), /suspended/);
  await assert.rejects(gawk.me(), /./, 'signed out');
  await fam.send(vid, "Hi! I'm not a little person but my daughter is, and I'd love to chat.");
  const site = await (mp.platform as any).resolveSite('datealittle');
  const repo = await (mp.platform as any).repo(site);
  const rows = (await repo.listAllMembers(500, 0)).rows;
  const g = rows.find((x: any) => x.displayName === 'avg3');
  assert.equal(g.status, 'suspended');
  assert.match(g.suspension.text, /not a little person \(in a message\)/);
  assert.equal((await repo.listMessagesBetween(g.id, vid)).length, 0, 'not delivered');
  const d = rows.find((x: any) => x.displayName === 'dad3');
  assert.equal(d.status, 'active');
  assert.ok(await repo.getModeration(`mod_niche_not_lp_${d.id}`), 'family member goes to review');
});

test('DateALittle: height is required (upgrade makes it so; other sites unchanged)', () => {
  const s = dal();
  s.fields = s.fields.map((f) => (f.key === 'height' ? { ...f, required: false } : f));
  upgradeNicheFields(s);
  assert.equal(s.fields.find((f) => f.key === 'height')!.required, true);
  assert.equal(upgradeNicheFields(s), false, 'second run changes nothing');
  assert.ok(!sites()[0].fields.find((f) => f.key === 'height')?.required);
});
