import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findContactInfo, maskContactInfo, redactContactInfo } from '../src/rules';

// HFriends, Dec 2026: lone digits spread through About me spell +1 254 213 6963
const SCATTERED = `Do you know what loneliness means? I have had this feeling here. +1 And I could make nothing with 2 it. I didn't meet the 5 person with whom I can share 4 happiness, family life 2 and such fine feeling as love 1. That is why I am here. 3 I am educated, sociable, 6 cheerful, kind, gentle, honest 9 and sincere by nature. 6 Let's start getting to know each other closer, 3 for each man knows subconsciously what woman is necessary for him.`;

test('lone digits scattered through About me are read in order as a phone number', () => {
  const m = findContactInfo(SCATTERED);
  assert.equal(m.map((x) => SCATTERED.slice(x.start, x.end)).join(''), '+12542136963');
  assert.ok(m.every((x) => x.kind === 'phone' && x.scattered));
});

test('removing the contact info drops just the digits and keeps the sentences', () => {
  const fixed = redactContactInfo(SCATTERED);
  assert.doesNotMatch(fixed, /\d/);
  assert.match(fixed, /make nothing with it\. I didn't meet the person/);
  assert.equal(findContactInfo(fixed).length, 0);
  assert.doesNotMatch(maskContactInfo(SCATTERED), /\d/);
});

test('other hidden numbers: groups spread out, digits mixed with number words', () => {
  for (const bad of [
    '254 is my lucky number. 213 is my old room. 6963 lol',
    'two5four 213 six9six3',
    'Text me +44 at 7 nine... 7 hmm 9 1 2 3 4 5 6',
  ]) assert.ok(findContactInfo(bad).some((x) => x.kind === 'phone'), bad);
});

test('hidden email addresses', () => {
  for (const bad of [
    'write me jo22 g m a i l com',
    'jo_smith on yahoo dot com',
    'email me: jo_22',
    'My email is jo.smith22',
    'jo22 @ hotmail',
    'hit me up on G-mail',
    'find me at jo.smith y.a.h.o.o',
    'jo22 gma1l',
  ]) assert.ok(findContactInfo(bad).some((x) => x.kind === 'email'), bad);
});

test('ordinary numbers and words stay clean', () => {
  for (const ok of [
    "I'm 45, 5'4, 2 kids ages 7 and 9, 3 dogs, love 80s music. Married 12 years, divorced 2019. I work 4 days a week, 9 to 5.",
    "I'm a 52 year old mom of 3, 5 ft 2 in, looking for my 1 and only. Been single 6 months. Love my 2 boys 14 and 17.",
    'My 3 favorite things: 1. coffee 2. hiking 3. my dog. Rated 10 out of 10. 24/7 fun.',
    "I'm 6'1 200lbs, 38, work 12 hour shifts 3 days on 4 off, have 2 kids 8 and 11. Call me old fashioned.",
    "Need someone 2 talk 2. I'm 4 real. Looking 4 love. Hit me up b4 I go",
    'ladies 1st. 2 be honest I want a man 35 to 50 within 100 miles. 5 7 brown eyes',
    'Lucky numbers 7 3 9 2 5 4 8 1 6',
    'Top 5 movies: 1 Jaws 2 Alien 3 Rocky 4 Heat 5 Up',
    'I have 1 son 2 daughters 3 grandkids and 4 cats, I am 5 2 and 63',
    'Psalm 23 John 3 16 Romans 8 28 Jeremiah 29 11',
    'my outlook on life is good',
    'I use gmail',
    'Gmail me lol',
    'hotmail is old school',
  ]) assert.equal(findContactInfo(ok).length, 0, ok);
});

test('text read off a photo can skip the hidden checks', () => {
  assert.equal(findContactInfo(SCATTERED, { hidden: false }).length, 0);
});

// ---- admin side: fix About me from the member's profile; the contact-text clean-up task ----
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL } from '../src/index';

async function setup() {
  const mp = await createMemoryPlatform();
  const s = await mp.platform.resolveSite('hfriends');
  const repo = mp.sites.get(s.id)!;
  const api = createLocalMemberApi(mp.platform, 'hfriends', 'web');
  const v = await api.startVerification('email', 'scattered@example.com');
  const { token } = await api.verify(v.challengeId, v.devCode!);
  const me = await mp.platform.memberCtx(s, token, 'web');
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  await repo.saveMember({ ...me.me, about: SCATTERED, status: 'active' });
  return { mp, site: s, repo, admin, memberId: me.me.id };
}

test('the contact-text task queues members caught only by the new checks (dry run changes nothing)', async () => {
  const t = await setup();
  const dry = await t.mp.platform.checkContactTextOnSite(t.site, { dryRun: true });
  assert.ok(dry.newlyFound >= 1 && dry.queued >= 1);
  assert.equal(dry.byKind['phone, scattered digits'] >= 1, true);
  const waiting = async () => (await t.repo.listModeration('pending', { kind: 'profile' })).filter((i) => i.memberId === t.memberId);
  assert.equal((await waiting()).length, 0);
  await t.mp.platform.checkContactTextOnSite(t.site, { dryRun: false });
  assert.equal((await waiting()).length, 1);
  const again = await t.mp.platform.checkContactTextOnSite(t.site, { dryRun: false });
  assert.equal(again.alreadyQueued >= 1, true, 'not queued twice');
  assert.equal((await waiting()).length, 1);
});

test('admins can remove just the contact info from About me on the profile, which closes the queue item', async () => {
  const t = await setup();
  await t.mp.platform.checkContactTextOnSite(t.site, { dryRun: false });
  const r = await t.admin.updateMemberAbout(t.site.id, t.memberId, { redact: true });
  assert.equal(r.closed, 1);
  assert.doesNotMatch(r.about, /\d/);
  assert.equal((await t.repo.getMember(t.memberId))!.about, r.about);
  assert.equal((await t.repo.listModeration('pending', { kind: 'profile' })).filter((i) => i.memberId === t.memberId).length, 0);
  await assert.rejects(t.admin.updateMemberAbout(t.site.id, t.memberId, { redact: true }), /No contact info/);
  const e = await t.admin.updateMemberAbout(t.site.id, t.memberId, { text: 'Kind and honest, looking for someone real.' });
  assert.equal((await t.repo.getMember(t.memberId))!.about, 'Kind and honest, looking for someone real.');
  assert.equal(e.ok, true);
});
