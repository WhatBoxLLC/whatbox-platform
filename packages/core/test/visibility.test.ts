import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, seedSites, upgradeSiteFields } from '../src/index';

const SITE = 'site_afterh';

async function setup() {
  const mp = await createMemoryPlatform();
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const member = async (email: string, name: string, gender: 'man' | 'woman', seeking: ('man' | 'woman')[]) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    const v = await api.verify(s.challengeId, s.devCode!);
    api.setToken(v.token);
    await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: name, birthYear: 1985, gender, seeking, postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  return { mp, admin, member };
}

test('hide from Dating: off Browse and Discover, and only people they talked with before', async () => {
  const { admin, member } = await setup();
  const ann = await member('ann.hide@example.com', 'AnnHide', 'woman', ['man']);
  const bob = await member('bob.hide@example.com', 'BobHide', 'man', ['woman']);
  const cal = await member('cal.hide@example.com', 'CalHide', 'man', ['woman']);
  assert.equal((await ann.api.site()).hideOptions, true);

  assert.ok((await bob.api.search({ withinMiles: 25 })).people.some((p) => p.id === ann.id));
  await bob.api.send(ann.id, 'Hi Ann, nice to meet you here.');

  const me = await ann.api.updateMe({ hideFromDating: true });
  assert.equal(me.member.hideFromDating, true);
  assert.ok(!(await bob.api.search({ withinMiles: 25 })).people.some((p) => p.id === ann.id), 'not in Browse');
  assert.ok(!(await cal.api.discover()).some((p) => p.id === ann.id), 'not in Discover');
  await assert.rejects(ann.api.search({ withinMiles: 25 }), /hidden from Dating/);
  await assert.rejects(ann.api.discover(), /hidden from Dating/);

  // Existing conversation keeps working both ways; nobody new.
  await ann.api.send(bob.id, 'Hi Bob, thanks for writing.');
  await bob.api.send(ann.id, 'Still here.');
  await assert.rejects(ann.api.send(cal.id, 'Hello Cal'), /already had a conversation/);
  await assert.rejects(ann.api.like(cal.id, true), /already had a conversation/);
  await assert.rejects(ann.api.requestAccess(cal.id), /already had a conversation/);
  await ann.api.like(bob.id, true);
  assert.match((await ann.api.profile(cal.id)).messageLockReason ?? '', /hidden from Dating/);

  // Admin sees the switch.
  assert.equal((await admin.memberProfile(SITE, ann.id)).hiddenFromDating, true);
  assert.ok((await admin.members(SITE, { search: 'AnnHide' })).rows.find((r) => r.id === ann.id)?.hiddenFromDating);

  // Back on: everything returns.
  await ann.api.updateMe({ hideFromDating: false });
  assert.equal((await ann.api.me()).member.hideFromDating, undefined);
  assert.ok((await bob.api.search({ withinMiles: 25 })).people.some((p) => p.id === ann.id));
  await ann.api.send(cal.id, 'Hello Cal, nice profile.');

  // Site switch off: the member's choice has no effect.
  await ann.api.updateMe({ hideFromDating: true });
  await admin.updateSite(SITE, { settings: { hideOptions: false } });
  assert.ok((await bob.api.search({ withinMiles: 25 })).people.some((p) => p.id === ann.id));
  assert.equal((await admin.memberProfile(SITE, ann.id)).hiddenFromDating, undefined);
});

test('hide from Groups: no group features; moderators still see them, marked', async () => {
  const { admin, member } = await setup();
  const org = await member('org.hide@example.com', 'OrgHide', 'woman', ['man']);
  const dee = await member('dee.hide@example.com', 'DeeHide', 'woman', ['man']);
  const eve = await member('eve.hide@example.com', 'EveHide', 'woman', ['man']);
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: true, paidShareContact: true } } });
  const rows = await admin.saveGroup(SITE, { name: 'Hide Test Friends', area: 'Denver', city: 'Denver', region: 'CO', country: 'US', summary: 'Test' });
  const g = rows.find((x) => x.name === 'Hide Test Friends')!;
  await admin.setGroupRole(SITE, g.id, org.id, 'owner');
  for (const m of [dee, eve]) { await m.api.joinGroup(g.id, []); await org.api.decideGroupRequest(g.id, m.id, 'approve'); }
  await dee.api.postGroupChat(g.id, 'Hello everyone, glad to be here!');
  const soon = new Date(Date.now() + 5 * 86400_000).toISOString();
  const ev = (await org.api.saveGroupEvent(g.id, { title: 'Coffee', startsAt: soon, city: 'Denver' })).events[0];
  await dee.api.updateMe({ showEvents: true });
  await dee.api.rsvp(ev.id, 'going');
  assert.ok((await eve.api.event(ev.id)).attendees.some((a) => a.id === dee.id));

  await dee.api.updateMe({ hideFromGroups: true });
  await assert.rejects(dee.api.groups(), /hidden from Groups/);
  await assert.rejects(dee.api.group(g.id), /hidden from Groups/);
  await assert.rejects(dee.api.postGroupChat(g.id, 'hi'), /hidden from Groups/);
  assert.ok(!(await dee.api.events()).some((e) => e.id === ev.id), 'group events gone');
  await assert.rejects(dee.api.event(ev.id), /not found/);

  // Other members no longer see them; the organizer does, marked.
  assert.ok(!(await eve.api.groupChat(g.id)).posts.some((p) => p.author.id === dee.id));
  assert.ok(!(await eve.api.event(ev.id)).attendees.some((a) => a.id === dee.id));
  assert.ok((await org.api.groupChat(g.id)).posts.some((p) => p.author.id === dee.id));
  assert.equal((await org.api.groupRoster(g.id)).find((r) => r.memberId === dee.id)?.hiddenFromGroups, true);
  assert.equal((await admin.groupMembers(SITE, g.id)).find((r) => r.memberId === dee.id)?.hiddenFromGroups, true);
  assert.equal((await admin.memberProfile(SITE, dee.id)).hiddenFromGroups, true);

  // Dating side unaffected; turning Groups back on restores the membership.
  await dee.api.search({ withinMiles: 25 });
  await dee.api.updateMe({ hideFromGroups: false });
  assert.equal((await dee.api.group(g.id)).myStatus, 'approved');
});

test('stored AfterH turns the hide switches on once; an admin turning them off sticks', () => {
  const s = structuredClone(seedSites(new Date()).find((x) => x.slug === 'afterh')!);
  delete s.settings.hideOptions;
  s.upgrades = (s.upgrades ?? []).filter((u) => u !== 'hide-options-v1');
  upgradeSiteFields(s);
  assert.equal(s.settings.hideOptions, true);
  s.settings.hideOptions = false;
  upgradeSiteFields(s);
  assert.equal(s.settings.hideOptions, false);
  const p2 = structuredClone(seedSites(new Date()).find((x) => x.slug === 'player2dating')!);
  upgradeSiteFields(p2);
  assert.ok(!p2.settings.hideOptions);
});
