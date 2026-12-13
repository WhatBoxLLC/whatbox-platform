import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, DEMO_PLATFORM_EMAIL, findPattern, patternProblem, suggestPattern } from '../src/index';

test('words: spacing, dots and letter swaps are found; whole words only', () => {
  const dtf = { text: 'DTF', mode: 'words' } as const;
  assert.deepEqual(findPattern(dtf, 'text me if your DTF'), ['DTF']);
  assert.deepEqual(findPattern(dtf, 'are you d.t.f?'), ['d.t.f']);
  assert.deepEqual(findPattern(dtf, 'D T F tonight'), ['D T F']);
  assert.deepEqual(findPattern(dtf, 'anyone #dtf'), ['dtf']);
  assert.deepEqual(findPattern(dtf, 'd7f'), ['d7f'], 'a 7 standing in for a t');
  assert.deepEqual(findPattern(dtf, 'Our ADTFX team'), [], 'not inside another word');
  assert.deepEqual(findPattern(dtf, 'I read the food truck sign'), []);
  const textMe = { text: 'text me', mode: 'words' } as const;
  assert.deepEqual(findPattern(textMe, 'TEXT-ME babe'), ['TEXT-ME']);
  assert.deepEqual(findPattern(textMe, 'my context mentions'), []);
});

test('shape: the same letters with any numbers', () => {
  const p = { text: '7in19YO', mode: 'shape' } as const;
  assert.deepEqual(findPattern(p, '7in19YO'), ['7in19YO']);
  assert.deepEqual(findPattern(p, '8in22yo'), ['8in22yo']);
  assert.deepEqual(findPattern(p, 'Big 9 in 25 yo'), ['9 in 25 yo']);
  assert.deepEqual(findPattern(p, 'Mike1990'), []);
  assert.deepEqual(findPattern({ text: '7in19YO', mode: 'words' }, '8in22yo'), [], 'words mode keeps the numbers');
  assert.deepEqual(suggestPattern('name', '7in19YO'), { text: '7in19YO', mode: 'shape' });
});

test('patterns that would flag ordinary profiles are refused', () => {
  assert.match(patternProblem({ text: 'me', mode: 'words' })!, /common/);
  assert.match(patternProblem({ text: 'x', mode: 'words' })!, /characters/);
  assert.match(patternProblem({ text: 'love', mode: 'words' })!, /common/);
  assert.match(patternProblem({ text: 'hookup', mode: 'shape' })!, /numbers/);
  assert.equal(patternProblem({ text: 'DTF', mode: 'words' }), null);
  assert.equal(patternProblem({ text: '7in19yo', mode: 'shape' }), null);
});

async function signIn(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, email: string) {
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(email);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return admin;
}

async function member(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, slug: string, email: string, name: string, about = '') {
  const api = createLocalMemberApi(mp.platform, slug, 'web');
  const st = await api.startVerification('email', email);
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  await api.updateMe({ displayName: name, birthYear: 1990, gender: 'man', seeking: ['woman'], postal: '80202', ...(about ? { about } : {}), fields: slug === 'afterh' ? { hsv_status: ['HSV-2'] } : {} });
  return { api, id: (await api.me()).member.id };
}

test('admin teaches a missed username and phrase: review, new profiles, messages, other sites untouched', async () => {
  const mp = await createMemoryPlatform();
  const admin = await signIn(mp, DEMO_PLATFORM_EMAIL);
  const sites = (await admin.me()).sites;
  const site = sites[0].id;
  const slug = sites[0].slug;
  const other = sites.find((s) => s.id !== site)!;

  const bad = await member(mp, slug, 'bad@example.com', '7in19YO', 'Fun guy who loves the outdoors.');
  const twin = await member(mp, slug, 'twin@example.com', '8in22yo');
  const fine = await member(mp, slug, 'fine@example.com', 'Mike', 'Hiking and coffee most weekends.');

  // the username lesson: the reported member goes up for review, and the scan finds the look-alike
  const r = await admin.teach(site, { where: 'name', memberId: bad.id, issues: ['sexual'], note: 'Coded: inches and age. Never a real name.', pattern: { text: '7in19YO', mode: 'shape' } });
  assert.equal(r.lesson.example, '7in19YO');
  assert.equal(r.found.count, 2);
  const review = async (id: string) => (await admin.moderation(site, 'pending')).filter((i) => i.kind === 'member' && i.memberId === id);
  const items = await review(bad.id);
  assert.equal(items.length, 1);
  assert.match(items[0].reasons[0], /taught WhatBox AI \(sexual wording\)/);
  assert.match(items[0].signals![0], /^Username: "7in19YO"/);
  assert.equal((await bad.api.me()).member.status, 'active', 'teaching never suspends');
  assert.equal((await review(twin.id)).length, 0, 'others wait for the admin to flag them');
  const applied = await admin.scanLesson(site, { id: r.lesson.id, apply: true });
  assert.equal(applied.flagged, 1, 'the reported member was already waiting');
  assert.equal((await review(twin.id)).length, 1);
  assert.equal((await review(fine.id)).length, 0);

  // a phrase from a photo: from now on, About me and first messages with it are caught
  await admin.teach(site, { where: 'photo', memberId: fine.id, photoId: undefined as any, issues: ['sexual', 'contact'], note: 'Selfie with a phone number and "text me if your DTF" written on it', example: 'text me if your DTF', pattern: { text: 'DTF', mode: 'words' } })
    .then(() => assert.fail('a photo lesson needs the photo'), (e) => assert.match(e.message, /Photo not found/));
  const lesson = (await admin.teach(site, { where: 'about', memberId: fine.id, issues: ['sexual'], note: 'Hookup code word', example: 'dtf', pattern: { text: 'DTF', mode: 'words' } })).lesson;
  const late = await member(mp, slug, 'late@example.com', 'Sam');
  await late.api.updateMe({ about: 'Anyone d.t.f this weekend?' });
  assert.equal((await review(late.id)).length, 1);
  const conv = await late.api.send(fine.id, 'hey u dtf?');
  assert.equal(conv.messages.at(-1)!.held, true, 'a first message with taught words waits for an admin');
  const held = (await admin.moderation(site, 'pending')).find((i) => i.kind === 'message' && i.memberId === late.id)!;
  assert.ok(held.reasons.some((x) => /taught WhatBox AI: "dtf"/.test(x)));
  assert.ok((await admin.lessons(site)).lessons.find((l) => l.id === lesson.id)!.hits >= 2);

  // turned off: no longer used
  await admin.updateLesson(site, lesson.id, { active: false });
  const later = await member(mp, slug, 'later@example.com', 'Ann', 'Looking for someone dtf tonight');
  assert.equal((await review(later.id)).length, 0);

  // lessons stay on their site
  const elsewhere = await member(mp, other.slug, 'else@example.com', '9in20yo');
  assert.equal((await admin.moderation(other.id, 'pending')).filter((i) => i.memberId === elsewhere.id && i.kind === 'member').length, 0);
  assert.equal((await admin.lessons(other.id)).lessons.length, 0);

  // a platform admin shares the words (not the example) with every site
  await admin.updateLesson(site, r.lesson.id, { shared: true });
  const shared = (await admin.lessons(other.id)).shared;
  assert.equal(shared.length, 1);
  assert.deepEqual(Object.keys(shared[0]).sort(), ['createdAt', 'id', 'issues', 'pattern']);
  const newcomer = await member(mp, other.slug, 'new@example.com', '6in30yo');
  const flagged = (await admin.moderation(other.id, 'pending')).find((i) => i.memberId === newcomer.id && i.kind === 'member')!;
  assert.match(flagged.signals![0], /WhatBox pattern/);

  // erased member: the example goes, the words and note stay
  await (mp.platform as any).eraseMember({ id: site }, await (mp.platform as any).deps.siteRepo(site), bad.id);
  const kept = (await admin.lessons(site)).lessons.find((l) => l.id === r.lesson.id)!;
  assert.equal(kept.example, undefined);
  assert.equal(kept.memberId, undefined);
  assert.equal(kept.pattern!.text, '7in19YO');
});

test('owners cannot share words with other sites; a note and an issue are required', async () => {
  const mp = await createMemoryPlatform();
  const admin = await signIn(mp, DEMO_OWNER_EMAIL);
  const site = (await admin.me()).sites[0];
  const m = await member(mp, site.slug, 'x@example.com', 'Bob');
  await assert.rejects(admin.teach(site.id, { where: 'name', memberId: m.id, issues: [], note: 'x' }), /Choose what is wrong/);
  await assert.rejects(admin.teach(site.id, { where: 'name', memberId: m.id, issues: ['scam'], note: '  ' }), /Say in a sentence/);
  await assert.rejects(admin.teach(site.id, { where: 'name', memberId: m.id, issues: ['scam'], note: 'n', pattern: { text: 'me', mode: 'words' } }), /too common|characters/);
  const l = (await admin.teach(site.id, { where: 'name', memberId: m.id, issues: ['scam'], note: 'Scam name', pattern: { text: 'Bob', mode: 'words' } })).lesson;
  await assert.rejects(admin.updateLesson(site.id, l.id, { shared: true }), /Only WhatBox/);
});
