// Member feedback to the site's team (Dec 2026): members write from the site, the site's admins answer in the
// admin's Feedback inbox, and the answer shows on the member's Feedback page and arrives by email.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, DEMO_PLATFORM_EMAIL, feedbackReplyContent } from '../src/index';

async function setup() {
  const mp = await createMemoryPlatform();
  const member = async (slug: string, email: string) => {
    const api = createLocalMemberApi(mp.platform, slug, 'web');
    const v = await api.startVerification('email', email);
    api.setToken((await api.verify(v.challengeId, v.devCode!)).token);
    return api;
  };
  const admin = async (email: string) => {
    const a = createLocalAdminApi(mp.platform);
    const st = await a.start(email);
    a.setToken((await a.verify(st.challengeId, st.devCode!)).token);
    return a;
  };
  await mp.control.saveAdmin({ id: 'adm_dal', email: 'dal-owner@example.com', name: 'DAL owner', role: 'owner', accountId: 'acct_whatbox', siteIds: ['site_datealittle'] });
  return { mp, member, owner: await admin(DEMO_OWNER_EMAIL), platform: await admin(DEMO_PLATFORM_EMAIL), dalOwner: await admin('dal-owner@example.com') };
}

test('a member sends feedback; it waits in that site\'s inbox; the reply shows on the site and is emailed', async () => {
  const t = await setup();
  const api = await t.member('afterh', 'writer@example.com');
  const mine = await api.sendFeedback({ topic: 'question', body: 'How do I hide my profile from Browse?' });
  assert.equal(mine.length, 1);
  assert.equal(mine[0].status, 'open');

  const inbox = await t.owner.feedbackList('site_afterh');
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].teamUnread, true);
  assert.equal((await t.owner.stats('site_afterh')).openFeedback, 1);
  // other sites' inboxes never show it
  assert.equal((await t.owner.feedbackList('site_hfriends')).length, 0);

  const opened = await t.owner.feedbackItem('site_afterh', inbox[0].id);
  assert.equal(opened.teamUnread, false);
  const r = await t.owner.replyFeedback('site_afterh', inbox[0].id, { body: 'Settings → Hide my profile from Dating.' });
  assert.equal(r.emailed, true);
  assert.equal(r.status, 'answered');
  assert.equal(t.mp.sentFeedbackReplies.length, 1);
  assert.equal(t.mp.sentFeedbackReplies[0].email, 'writer@example.com');
  assert.match(t.mp.sentFeedbackReplies[0].url, /\/feedback$/);
  assert.equal((await t.owner.stats('site_afterh')).openFeedback, 0);

  assert.equal((await api.me()).feedbackReplies, 1);
  const seen = await api.feedback();
  assert.equal(seen[0].unread, true, 'the page shows which reply is new');
  assert.equal(seen[0].notes[1].from, 'team');
  assert.equal((seen[0].notes[1] as Record<string, unknown>).byEmail, undefined, 'the admin\'s email never reaches the member');
  assert.equal((await api.me()).feedbackReplies, undefined, 'opening the page marks it read');

  // a follow-up reopens it
  await api.sendFeedback({ feedbackId: seen[0].id, body: 'Thanks, that worked!' });
  assert.equal((await t.owner.feedbackList('site_afterh'))[0].status, 'open');
  const log = await t.owner.audit('site_afterh');
  assert.ok(log.some((e) => e.action === 'feedback.reply'));
});

test('owners see only their own sites\' feedback; the Platform Admin sees every site', async () => {
  const t = await setup();
  const api = await t.member('afterh', 'writer2@example.com');
  const [f] = await api.sendFeedback({ topic: 'idea', body: 'Please add a dark mode.' });
  await assert.rejects(t.dalOwner.feedbackList('site_afterh'), (e: unknown) => e instanceof ApiError && e.status === 403);
  await assert.rejects(t.dalOwner.feedbackItem('site_afterh', f.id), (e: unknown) => e instanceof ApiError && e.status === 403);
  assert.equal((await t.platform.feedbackList('site_afterh')).length, 1);
  // an id from another site is not found there
  await assert.rejects(t.owner.feedbackItem('site_hfriends', f.id), (e: unknown) => e instanceof ApiError && e.status === 404);
});

test('contact details or scam wording are flagged for the admin, never blocked', async () => {
  const t = await setup();
  const api = await t.member('afterh', 'writer3@example.com');
  await api.sendFeedback({ topic: 'other', body: 'Text me at 214-555-0187 about a business offer' });
  const [row] = await t.owner.feedbackList('site_afterh');
  assert.equal(row.flagged, true);
  assert.ok(row.notes[0].flags?.length);
  const mine = await api.feedback();
  assert.equal((mine[0].notes[0] as Record<string, unknown>).flags, undefined, 'members never see flags');
});

test('a member can\'t write to someone else\'s feedback, and empty or huge notes are refused', async () => {
  const t = await setup();
  const a = await t.member('afterh', 'a@example.com');
  const b = await t.member('afterh', 'b@example.com');
  const [f] = await a.sendFeedback({ topic: 'question', body: 'Is there an app yet?' });
  await assert.rejects(b.sendFeedback({ feedbackId: f.id, body: 'sneaky follow-up' }), (e: unknown) => e instanceof ApiError && e.status === 404);
  await assert.rejects(a.sendFeedback({ topic: 'question', body: 'hi' }), (e: unknown) => e instanceof ApiError && e.code === 'too_short');
  await assert.rejects(a.sendFeedback({ topic: 'nope', body: 'A real question here' }), (e: unknown) => e instanceof ApiError && e.code === 'bad_topic');
  await assert.rejects(a.sendFeedback({ topic: 'idea', body: 'x'.repeat(2001) }), (e: unknown) => e instanceof ApiError && e.code === 'too_long');
});

test('the reply email says nothing about a sensitive site in its subject', async () => {
  const t = await setup();
  const afterh = await t.mp.platform.resolveSite('afterh');
  const hf = await t.mp.platform.resolveSite('hfriends');
  assert.equal(feedbackReplyContent(afterh, 'Hi', 'https://app.afterh.com/feedback').subject, 'A reply to your message');
  assert.match(feedbackReplyContent(hf, 'Hi', '').subject, /HFriends/);
  assert.ok(feedbackReplyContent(afterh, '<b>x</b>', '').html.includes('&lt;b&gt;'), 'the reply is escaped');
});
