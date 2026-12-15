import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_OWNER_EMAIL } from '../src/index';

const SITE = 'site_afterh';

async function setup() {
  const mp = await createMemoryPlatform();
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const member = async (email: string, name: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    const v = await api.verify(s.challengeId, s.devCode!);
    api.setToken(v.token);
    if (v.isNew) await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: name, birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  return { mp, admin, member };
}

test('groups: off by default, then join with approval; events and the public page stay private', async () => {
  const { mp, admin, member } = await setup();
  const mod = await member(DEMO_MEMBER_EMAIL, 'Mod');
  const joe = await member('joe.groups@example.com', 'Joe');
  const outsider = await member('out.groups@example.com', 'Outsider');

  await admin.updateSite(SITE, { settings: { groups: { enabled: false, freeChat: false, paidShareContact: true } } });
  await assert.rejects(joe.api.groups(), /not available/);
  assert.equal((await joe.api.site()).groups, false);
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: false, paidShareContact: true } } });
  assert.equal((await joe.api.site()).groups, true);

  await assert.rejects(admin.saveGroup(SITE, { name: 'North Texas Friends', city: 'Dallas' }), /country/);
  await assert.rejects(admin.saveGroup(SITE, { name: 'North Texas Friends', city: 'Dallas', country: 'US', website: 'http://x.org' }), /https/);
  let rows = await admin.saveGroup(SITE, {
    name: 'North Texas Friends', area: 'Dallas-Fort Worth', city: 'Dallas', region: 'TX', country: 'us', summary: 'Social group for DFW',
    website: 'https://dfwfriends.org', questions: ['How did you hear about us?'],
  });
  const g = rows.find((x) => x.name === 'North Texas Friends')!;
  assert.equal(g.slug, 'north-texas-friends');
  assert.equal(g.country, 'US');
  rows = await admin.setGroupRole(SITE, g.id, mod.id, 'owner').then(() => admin.groups(SITE));
  assert.equal(rows.find((x) => x.id === g.id)!.moderators[0].memberId, mod.id);

  // Public directory: the group, never its people
  const pub = (await mp.platform.publicGroups(await admin.site(SITE))).find((x) => x.name === 'North Texas Friends')!;
  assert.equal(pub.website, 'https://dfwfriends.org');
  assert.deepEqual(Object.keys(pub).filter((k) => /member|moderator|owner|pending/i.test(k)), []);
  assert.equal((await joe.api.group('north-texas-friends')).id, g.id, 'public links use the slug');
  const list = await joe.api.groups();
  assert.ok(list.every((x) => x.myStatus === null));

  await assert.rejects(joe.api.joinGroup(g.id, []), /Answer each question/);
  await assert.rejects(joe.api.joinGroup(g.id, ['text me 214-555-0199']), /contact details/);
  let v = await joe.api.joinGroup(g.id, ['A friend']);
  assert.equal(v.myStatus, 'pending');
  assert.equal(v.events.length, 0);
  await assert.rejects(joe.api.groupRequests(g.id), /moderators/);

  // A moderator posts an event: only approved members see it, anywhere
  const soon = new Date(Date.now() + 5 * 86400_000).toISOString();
  await assert.rejects(mod.api.saveGroupEvent(g.id, { title: 'Bowling night', startsAt: soon, city: 'Dallas', details: 'Call 214-555-0199' }), /contact details/);
  const gv = await mod.api.saveGroupEvent(g.id, { title: 'Bowling night', startsAt: soon, city: 'Dallas', address: '1 Main St' });
  const ev = gv.events[0];
  assert.equal(ev.groupName, 'North Texas Friends');
  assert.ok(!(await joe.api.events()).some((e) => e.id === ev.id), 'pending members do not see group events');
  await assert.rejects(outsider.api.event(ev.id), /not found/);
  await assert.rejects(outsider.api.rsvp(ev.id, 'going'), /not found/);

  const reqs = await mod.api.groupRequests(g.id);
  assert.deepEqual(reqs[0].answers, [{ question: 'How did you hear about us?', answer: 'A friend' }]);
  await mod.api.decideGroupRequest(g.id, joe.id, 'approve');
  v = await joe.api.group(g.id);
  assert.equal(v.myStatus, 'approved');
  assert.equal(v.events[0].id, ev.id);
  assert.ok((await joe.api.events()).some((e) => e.id === ev.id));

  // Announcements: moderators only, no contact details
  await assert.rejects(joe.api.postGroupAnnouncement(g.id, 'Hello all'), /moderators/);
  await assert.rejects(mod.api.postGroupAnnouncement(g.id, 'Email me at jo@example.com'), /contact details/);
  await mod.api.postGroupAnnouncement(g.id, 'Welcome to the new home of DFW Friends!');
  assert.equal((await joe.api.group(g.id)).announcements[0].author.role, 'owner');

  // Declined requests wait 30 days
  await outsider.api.joinGroup(g.id, ['Google']);
  await mod.api.decideGroupRequest(g.id, outsider.id, 'decline');
  assert.ok((await outsider.api.group(g.id)).retryAfter);
  await assert.rejects(outsider.api.joinGroup(g.id, ['Again']), /30 days/);

  // Owners can't walk away; members can be removed by moderators
  await assert.rejects(mod.api.leaveGroup(g.id), /hand the group/);
  await assert.rejects(admin.deleteGroup(SITE, g.id), /Hide it instead/);
  await mod.api.removeGroupMember(g.id, joe.id);
  assert.equal((await joe.api.group(g.id)).myStatus, null);

  // Hidden groups disappear for members and from the public directory
  await admin.saveGroup(SITE, { ...g, status: 'hidden' });
  await assert.rejects(joe.api.group(g.id), /not found/);
  assert.ok(!(await mp.platform.publicGroups(await admin.site(SITE))).some((x) => x.slug === 'north-texas-friends'));
});

test('group chat: paid feature when the paywall is on; no contact details for anyone, two warnings, then a 7-day pause', async () => {
  const { admin, member } = await setup();
  const mod = await member(DEMO_MEMBER_EMAIL, 'Mod');
  const free = await member('free.chat@example.com', 'Free');
  const paid = await member('paid.chat@example.com', 'Paid');
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: false, paidShareContact: true }, membership: { paywallEnabled: true } } });
  const g = (await admin.saveGroup(SITE, { name: 'Houston Friends', city: 'Houston', region: 'TX', country: 'US' })).find((x) => x.name === 'Houston Friends')!;
  await admin.setGroupRole(SITE, g.id, mod.id, 'moderator');
  await admin.setGroupRole(SITE, g.id, free.id, 'member');
  await admin.setGroupRole(SITE, g.id, paid.id, 'member');
  await admin.setMemberTier(SITE, free.id, 'free');
  await admin.setMemberTier(SITE, paid.id, 'paid');

  // Free member, paywall on: no chat, just a count and an upgrade prompt
  let chat = await free.api.groupChat(g.id);
  assert.equal(chat.access.allowed, false);
  assert.ok(chat.access.upgradeTo);
  await assert.rejects(free.api.postGroupChat(g.id, 'hi'), /Group chat is part of/);

  // Paid members can't share contact details in group chat either (Jeff, Dec 15)
  await assert.rejects(paid.api.postGroupChat(g.id, 'Anyone up for brunch? my number is 713-555-0123'), /contact details can’t be shared.*warning 1 of 2/);
  chat = await paid.api.postGroupChat(g.id, 'Anyone up for brunch? 🥞☕');
  assert.equal(chat.posts.length, 1);
  assert.equal(chat.posts[0].body, 'Anyone up for brunch? 🥞☕', 'emojis are kept as written');
  assert.equal((await free.api.group(g.id)).chatRecent, 1, 'hidden posts are not counted');

  // Open chat to free members: contact details never show, and warnings add up
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: true, paidShareContact: true } } });
  await assert.rejects(free.api.postGroupChat(g.id, 'text me 7️⃣1️⃣3️⃣ 5️⃣5️⃣5️⃣ 0️⃣1️⃣2️⃣4️⃣'), /warning 1 of 2/);
  await assert.rejects(free.api.postGroupChat(g.id, 'five five five one two three four five six seven'), /last warning/);
  chat = await free.api.postGroupChat(g.id, 'See you all at brunch! 😊');
  assert.equal(chat.posts.length, 2);
  assert.equal(chat.access.strikes, 2);
  await assert.rejects(free.api.postGroupChat(g.id, 'my snap is jojo_22'), /paused for 7 days/);
  chat = await free.api.groupChat(g.id);
  assert.equal(chat.access.allowed, false);
  assert.ok(chat.access.pausedUntil);
  assert.ok((await paid.api.groupChat(g.id)).posts.every((p) => !/snap|555|5️⃣/.test(p.body)), 'hidden posts never show to the group');

  // Each author is in Moderation → Chat once, with every hidden post
  const queue = await admin.moderation(SITE, 'pending', { type: 'chat' });
  const item = queue.find((q) => q.memberId === free.id)!;
  assert.equal(item.kind, 'chat');
  assert.equal(item.chatPosts!.length, 3);
  assert.ok(item.chatPosts!.some((p) => p.body.includes('7️⃣')), 'admins see the post as written');
  assert.ok(item.reasons.includes('contact info'));
  assert.ok(item.reasons.includes('group chat paused 7 days'));
  assert.ok(item.chatPausedUntil);
  assert.equal(item.level, 'high', '3 hidden posts');
  await assert.rejects(admin.decide(SITE, item.id, 'chat_restore', item.chatPosts![0].id), /stay hidden/);
  assert.ok(queue.some((q) => q.memberId === paid.id && q.chatPosts!.length === 1));
  assert.equal((await admin.moderationCounts(SITE)).all.chat, queue.length);

  // Moderators see the group's hidden posts with the contact details blanked
  const hidden = await mod.api.groupHiddenPosts(g.id);
  assert.equal(hidden.length, 4);
  assert.ok(hidden.every((p) => !/713|jojo_22/.test(p.body)));
  await assert.rejects(free.api.groupHiddenPosts(g.id), /moderators/);

  // Scams are hidden for everyone
  await assert.rejects(paid.api.postGroupChat(g.id, 'Can you send a gift card? I am stuck at the airport'), /scam/);

  // The author or a moderator can take a post down
  const first = (await paid.api.groupChat(g.id)).posts[0];
  await assert.rejects(free.api.removeGroupPost(g.id, first.id), /author or a moderator/);
  await mod.api.removeGroupPost(g.id, first.id);
  assert.ok(!(await paid.api.groupChat(g.id)).posts.some((p) => p.id === first.id));
});

test('group chat: the profile rules hide sexual, explicit and hateful wording; admins act from Moderation → Chat', async () => {
  const { admin, member } = await setup();
  const org = await member(DEMO_MEMBER_EMAIL, 'Org');
  const sam = await member('sam.chatrules@example.com', 'Sam');
  const kim = await member('kim.chatrules@example.com', 'Kim');
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: true, paidShareContact: true } } });
  const rows = await admin.saveGroup(SITE, { name: 'Rules Friends', city: 'Dallas', region: 'TX', country: 'US' });
  const g = rows.find((x) => x.name === 'Rules Friends')!;
  const g2 = (await admin.saveGroup(SITE, { name: 'Second Friends', city: 'Austin', region: 'TX', country: 'US' })).find((x) => x.name === 'Second Friends')!;
  await admin.setGroupRole(SITE, g.id, org.id, 'owner');
  for (const x of [sam, kim]) { await admin.setGroupRole(SITE, g.id, x.id, 'member'); await admin.setGroupRole(SITE, g2.id, x.id, 'member'); }

  // Clean posts (emoji included, talk about herpes and dating) go straight through
  await sam.api.postGroupChat(g.id, 'Who is going to the HSV support meetup Saturday? 🙌❤️ Not looking for hookups, just friends 😂');
  await assert.rejects(sam.api.postGroupChat(g.id, 'anyone DTF tonight 😈'), /sexual wording/);
  await assert.rejects(kim.api.postGroupChat(g.id, 'you are such a retard'), /hateful or threatening/);
  let posts = (await org.api.groupChat(g.id)).posts;
  assert.equal(posts.length, 1);

  let item = (await admin.moderation(SITE, 'pending', { type: 'chat' })).find((q) => q.memberId === kim.id)!;
  assert.equal(item.level, 'high', 'hateful wording is high risk');
  assert.deepEqual(item.chatGroups!.map((x) => x.name).sort(), ['Rules Friends', 'Second Friends']);

  // Show a post after all (a false positive), remove from one group, pause chat
  const samItem = (await admin.moderation(SITE, 'pending', { type: 'chat' })).find((q) => q.memberId === sam.id)!;
  assert.equal(samItem.level, 'medium');
  await admin.decide(SITE, samItem.id, 'chat_restore', samItem.chatPosts![0].id);
  posts = (await org.api.groupChat(g.id)).posts;
  assert.equal(posts.length, 2);
  await admin.decide(SITE, samItem.id, 'approve');

  await admin.decide(SITE, item.id, 'group_remove', g.id);
  assert.equal((await kim.api.groupChat(g.id)).access.allowed, false);
  await assert.rejects(kim.api.joinGroup(g.id, []), /declined|30 days/);
  item = (await admin.moderation(SITE, 'pending', { type: 'chat' })).find((q) => q.memberId === kim.id)!;
  assert.deepEqual(item.chatGroups!.map((x) => x.name), ['Second Friends']);
  await admin.decide(SITE, item.id, 'chat_pause', '30');
  assert.ok((await kim.api.groupChat(g2.id)).access.pausedUntil);
  // "Remove from all groups" closes the item
  await admin.decide(SITE, item.id, 'reject');
  assert.ok(!(await admin.moderation(SITE, 'pending', { type: 'chat' })).some((q) => q.memberId === kim.id));
  assert.equal((await kim.api.group(g2.id)).myStatus, 'declined');

  // A new hidden post reopens the member's item
  await assert.rejects(sam.api.postGroupChat(g.id, 'send nudes'), /sexual/);
  item = (await admin.moderation(SITE, 'pending', { type: 'chat' })).find((q) => q.memberId === sam.id)!;
  assert.equal(item.chatPosts!.length, 1);
  assert.equal(item.chatHiddenTotal, 2);
});

test('group chat is open to everyone while the paywall is off, but contact details still need a paid membership', async () => {
  const { admin, member } = await setup();
  const free = await member('free2.chat@example.com', 'Free');
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: false, paidShareContact: true }, membership: { paywallEnabled: false } } });
  const g = (await admin.saveGroup(SITE, { name: 'Austin Friends', city: 'Austin', region: 'TX', country: 'US' })).find((x) => x.name === 'Austin Friends')!;
  await admin.setGroupRole(SITE, g.id, free.id, 'member');
  await admin.setMemberTier(SITE, free.id, 'free');
  const chat = await free.api.postGroupChat(g.id, 'Hi everyone');
  assert.equal(chat.access.allowed, true);
  assert.equal(chat.access.contactAllowed, false);
  await assert.rejects(free.api.postGroupChat(g.id, 'email me jo@example.com'), /warning 1 of 2/);
});

test('organizers name moderators; quiet moderators get a reminder at 30 days and step down at 60', async () => {
  let now = new Date();
  const mp = await createMemoryPlatform({ clock: { now: () => now } });
  const admin = createLocalAdminApi(mp.platform);
  const signInAdmin = async () => { const st = await admin.start(DEMO_OWNER_EMAIL); admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token); };
  await signInAdmin();
  const member = async (email: string, name: string) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    const v = await api.verify(s.challengeId, s.devCode!, { remember: true });
    api.setToken(v.token);
    if (v.isNew) await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: name, birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: false, paidShareContact: true } } });
  const g = (await admin.saveGroup(SITE, { name: 'Gulf Coast Friends', city: 'Houston', region: 'TX', country: 'US' })).find((x) => x.name === 'Gulf Coast Friends')!;
  const org = await member('org.mods@example.com', 'Org');
  const sam = await member('sam.mods@example.com', 'Sam');
  const kim = await member('kim.mods@example.com', 'Kim');
  await admin.setGroupRole(SITE, g.id, org.id, 'owner');
  await admin.setGroupRole(SITE, g.id, sam.id, 'member');
  await admin.setGroupRole(SITE, g.id, kim.id, 'member');

  // Only the organizer names moderators; there can be several
  await assert.rejects(sam.api.setGroupModerator(g.id, kim.id, true), /moderators/);
  await org.api.setGroupModerator(g.id, sam.id, true);
  let roster = await org.api.setGroupModerator(g.id, kim.id, true);
  assert.equal(roster.filter((r) => r.role === 'moderator').length, 2);
  await assert.rejects(sam.api.setGroupModerator(g.id, kim.id, false), /Only the organizer/);
  await assert.rejects(sam.api.removeGroupMember(g.id, kim.id), /Only the organizer/);
  await assert.rejects(org.api.setGroupModerator(g.id, org.id, false), /site admin/);

  // 31 days on: Sam moderated recently, Kim did nothing
  now = new Date(now.getTime() + 25 * 86_400_000);
  await sam.api.postGroupAnnouncement(g.id, 'First meetup soon!');
  now = new Date(now.getTime() + 6 * 86_400_000);
  assert.ok((await kim.api.group(g.id)).modStepDownAt, 'quiet moderator sees a reminder');
  assert.equal((await sam.api.group(g.id)).modStepDownAt, undefined);
  roster = await org.api.groupRoster(g.id);
  assert.equal(roster.find((r) => r.memberId === kim.id)!.quietDays, 31);
  await signInAdmin();
  assert.ok((await admin.groups(SITE)).find((x) => x.id === g.id)!.moderators.some((m) => m.memberId === kim.id && m.quietDays === 31));

  // 61 days: cleanup steps Kim down; Sam (active on day 25) and the organizer stay
  now = new Date(now.getTime() + 30 * 86_400_000);
  const r = await mp.platform.cleanup();
  assert.ok(r.steppedDown >= 1);
  roster = await org.api.groupRoster(g.id);
  assert.equal(roster.find((x) => x.memberId === kim.id)!.role, 'member');
  assert.equal(roster.find((x) => x.memberId === sam.id)!.role, 'moderator');
  assert.equal(roster.find((x) => x.memberId === org.id)!.role, 'owner');
  assert.equal((await kim.api.group(g.id)).myStatus, 'approved', 'stepped-down moderators stay in the group');

  // Naming them again restarts the clock
  await org.api.setGroupModerator(g.id, kim.id, true);
  assert.equal((await org.api.groupRoster(g.id)).find((x) => x.memberId === kim.id)!.quietDays, 0);
});

test('manage group: organizer edits the page and look, moderators edit the words, admins outrank both', async () => {
  const { admin, member } = await setup();
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: true, paidShareContact: true } } });
  const g = (await admin.saveGroup(SITE, { name: 'Hill Country Friends', city: 'Austin', region: 'TX', country: 'US' })).find((x) => x.name === 'Hill Country Friends')!;
  const org = await member('org.page@example.com', 'Org');
  const mod = await member('mod.page@example.com', 'Mod');
  const pal = await member('pal.page@example.com', 'Pal');
  await admin.setGroupRole(SITE, g.id, org.id, 'owner');
  await admin.setGroupRole(SITE, g.id, mod.id, 'moderator');
  await admin.setGroupRole(SITE, g.id, pal.id, 'member');

  let v = await org.api.updateGroupPage(g.id, { name: 'Hill Country Social', description: 'Monthly dinners.', color: '#5B4B8A', questions: ['Who invited you?'] });
  assert.equal(v.name, 'Hill Country Social');
  assert.equal(v.slug, 'hill-country-friends', 'renaming keeps the web address');
  assert.equal(v.color, '#5B4B8A');
  assert.equal((await pal.api.groups()).find((x) => x.id === g.id)!.color, '#5B4B8A');
  await assert.rejects(org.api.updateGroupPage(g.id, { color: '#123456' }), /colors shown/);
  await assert.rejects(org.api.updateGroupPage(g.id, { description: 'Text me at 512-555-0100' }), /phone numbers/);

  v = await mod.api.updateGroupPage(g.id, { summary: 'Friends in the Hill Country', description: 'Dinners and hikes.' });
  assert.equal(v.summary, 'Friends in the Hill Country');
  await assert.rejects(mod.api.updateGroupPage(g.id, { name: 'Mine now' }), /Only the organizer can rename/);
  await assert.rejects(mod.api.updateGroupPage(g.id, { color: '#2D5E8C' }), /Only the organizer/);
  await assert.rejects(pal.api.updateGroupPage(g.id, { summary: 'hi' }), /moderators/);

  // Moderators can't take down the organizer's posts; the organizer and site admins can take down anything
  await org.api.postGroupChat(g.id, 'Welcome, everyone');
  await mod.api.postGroupChat(g.id, 'Hi all');
  const orgPost = (await mod.api.groupChat(g.id)).posts.find((p) => p.body === 'Welcome, everyone')!;
  const modPost = (await mod.api.groupChat(g.id)).posts.find((p) => p.body === 'Hi all')!;
  await assert.rejects(mod.api.removeGroupPost(g.id, orgPost.id), /organizer or the site admin/);
  await org.api.removeGroupPost(g.id, modPost.id);
  const adminPosts = await admin.groupPosts(SITE, g.id);
  assert.deepEqual(adminPosts.map((p) => p.body), ['Welcome, everyone']);
  assert.equal(adminPosts[0].role, 'owner');
  assert.equal((await admin.removeGroupPost(SITE, g.id, orgPost.id)).length, 0);

  // Admin edits keep the organizer's color unless changed
  const row = (await admin.groups(SITE)).find((x) => x.id === g.id)!;
  const { members: _m, pending: _p, moderators: _mods, ...grp } = row;
  const saved = (await admin.saveGroup(SITE, { ...grp, summary: 'Set by admin' })).find((x) => x.id === g.id)!;
  assert.equal(saved.color, '#5B4B8A');
  assert.equal(saved.summary, 'Set by admin');
});

test('moderator tools work from a slug link too', async () => {
  const { admin, member } = await setup();
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: true, paidShareContact: true } } });
  const g = (await admin.saveGroup(SITE, { name: 'Bayou City Friends', city: 'Houston', region: 'TX', country: 'US' })).find((x) => x.name === 'Bayou City Friends')!;
  const org = await member('org.slug@example.com', 'Org');
  await admin.setGroupRole(SITE, g.id, org.id, 'owner');
  assert.equal((await org.api.groupRoster('bayou-city-friends')).length, 1);
  assert.equal((await org.api.updateGroupPage('bayou-city-friends', { summary: 'Hello Houston' })).summary, 'Hello Houston');
});

test('group chat posts can be reported by other members of the group (app store rule), not by outsiders', async () => {
  const { admin, member } = await setup();
  const ann = await member('ann.report@example.com', 'Ann');
  const bob = await member('bob.report@example.com', 'Bob');
  const out = await member('out.report@example.com', 'Outsider');
  await admin.updateSite(SITE, { settings: { groups: { enabled: true, freeChat: true } } });
  const g = (await admin.saveGroup(SITE, { name: 'Austin Friends', city: 'Austin', region: 'TX', country: 'US' })).find((x) => x.name === 'Austin Friends')!;
  await admin.setGroupRole(SITE, g.id, ann.id, 'member');
  await admin.setGroupRole(SITE, g.id, bob.id, 'member');
  const post = (await bob.api.postGroupChat(g.id, 'Brunch on Sunday anyone?')).posts[0];
  await assert.rejects(out.api.report(bob.id, 'Rude or abusive', { groupPostId: post.id }), /not found/i);
  await assert.rejects(ann.api.report(out.id, 'Spam', { groupPostId: post.id }), /not found/i, 'the post must be by the reported member');
  await ann.api.report(bob.id, 'Rude or abusive', { groupPostId: post.id });
  const item = (await admin.moderation(SITE, 'pending')).find((q) => q.kind === 'report' && q.memberId === bob.id)!;
  assert.ok(item.reasons.some((r) => r.includes('group chat post') && r.includes('Brunch on Sunday')));
});
