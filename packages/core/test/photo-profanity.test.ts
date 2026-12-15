// Bad words and social app screenshots on photos, and "Heafreak69"-style usernames (Dec 15 2026).
// The case Jeff found on DateALittle: a Snapchat camera screenshot with "F*CK WHAT PEOPLE SAY", a hashtag and
// Snapchat's buttons. The OCR text below is a made-up stand-in shaped like what Azure's reader returns for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  aiFlagsFor, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_PLATFORM_EMAIL,
  type PhotoCheck, type PhotoChecker, type PhotoStore, profanityIn, sexualName, socialAppIn,
} from '../src/index';

const SNAP_OCR = '8:14 AM\n5G 93%\nLas Mananitas - Vicente Fernandez\nFUCK\nWHAT PEOPLE SAY\nPRO\n#FREEDASTAR100\nStories\nSend To';

test('profanity: the f-word and other bad words on a photo, as labels', () => {
  assert.deepEqual(profanityIn(SNAP_OCR), ['f-word']);
  assert.deepEqual(profanityIn('F*CK it'), ['f-word']);
  assert.deepEqual(profanityIn('fvck haters'), ['f-word']);
  assert.deepEqual(profanityIn('no bullshit'), ['swearing']);
  assert.deepEqual(profanityIn('bad bitch energy'), ['insult']);
  assert.deepEqual(profanityIn('not a midget'), ['slur']);
});

test('profanity: words that only contain a bad word stay clean', () => {
  for (const t of ['Scunthorpe United', 'Charles Dickens', 'shiitake mushrooms', 'assess the class', 'Happy Birthday', 'Funky Monkey',
    'Grand Canyon 2024', 'Spicy food', 'hoe down', 'Cocktails']) assert.deepEqual(profanityIn(t), [], t);
});

test('social apps: a Snapchat camera screenshot with a hashtag', () => {
  const r = socialAppIn(SNAP_OCR);
  assert.deepEqual(r.apps, ['Snapchat']);
  assert.ok(r.cues.includes('hashtag'));
  assert.ok(r.cues.includes('phone screenshot'));
});

test('social apps: Instagram and TikTok screens, by their own words', () => {
  assert.deepEqual(socialAppIn('Your story\nClose Friends\nSend to').apps, ['Instagram']);
  assert.deepEqual(socialAppIn('Following  For You\n12.3K likes').apps, ['TikTok']);
  assert.deepEqual(socialAppIn('add me on snapchat').apps, ['Snapchat']);
});

test('social apps: ordinary text on a photo is not a screenshot', () => {
  for (const t of ['Happy 40th Birthday', 'Story time', 'Grand Canyon 2024', '#1 Dad', 'Chat Noir Cafe', 'Following the sun', '10:30 AM brunch'])
    assert.deepEqual(socialAppIn(t).apps, [], t);
  assert.ok(!socialAppIn('#1 Dad').cues.includes('hashtag'));
  assert.ok(!socialAppIn('We are #100').cues.includes('hashtag'));
  // a phone status bar alone is only a cue
  const bar = socialAppIn('9:41 LTE 80%');
  assert.deepEqual(bar.apps, []);
  assert.deepEqual(bar.cues, ['phone screenshot']);
});

test('usernames: "Heafreak69" and friends read as sexual; ordinary freaks and 69s do not', () => {
  assert.equal(sexualName('Heafreak69'), '"freak" with 69');
  assert.equal(sexualName('NastyGirl69'), '"nasty" with 69');
  assert.equal(sexualName('heafreak'), '"heafreak"');
  assert.equal(sexualName('ImAFreak'), '"imafreak"');
  assert.equal(sexualName('freaknasty'), '"freaknasty"');
  for (const n of ['NeatFreak', 'ControlFreak', 'MusicFreak77', 'Mike69', 'Sue1969', 'Mustang69', 'FitnessFreak']) assert.equal(sexualName(n), null, n);
});

test('flags: bad words and slurs hold a photo; adult sites allow swearing but not slurs; app screenshots and hashtags hold everywhere', async () => {
  const mp = await createMemoryPlatform();
  const dal = await mp.platform.resolveSite('datealittle');
  const adult = await mp.platform.resolveSite('swingandscore');
  assert.deepEqual(aiFlagsFor(dal, { contactKinds: [], profanity: ['f-word'], socialApp: ['Snapchat', 'hashtag'] }),
    ['bad words in photo (f-word)', 'social app screenshot in photo (Snapchat)', 'hashtag in photo']);
  assert.deepEqual(aiFlagsFor(adult, { contactKinds: [], profanity: ['f-word'] }), []);
  assert.deepEqual(aiFlagsFor(adult, { contactKinds: [], profanity: ['f-word', 'slur'] }), ['bad words in photo (slur)']);
  assert.deepEqual(aiFlagsFor(adult, { contactKinds: [], socialApp: ['hashtag'] }), ['hashtag in photo']);
});

// ---------- on the in-memory platform ----------

async function setup(check: PhotoCheck) {
  const photos: PhotoStore = { async put() {}, async delete() {}, readUrl: (_s, key) => 'https://photos.test/' + key };
  const photoChecker: PhotoChecker = { async check() { return check; } };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const s = await mp.platform.resolveSite('datealittle');
  const api = createLocalMemberApi(mp.platform, 'datealittle', 'web');
  const v = await api.startVerification('email', 'snap@example.com');
  const { token } = await api.verify(v.challengeId, v.devCode!);
  api.setToken(token);
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const add = async () => mp.platform.addPhoto(await mp.platform.memberCtx(s, token, 'web'), { kind: 'public', file: { data: new Uint8Array([1]), contentType: 'image/jpeg' } });
  return { mp, site: s, api, admin, add };
}

test('a Snapchat screenshot with the f-word is held for review, with the reasons', async () => {
  const t = await setup({ rating: 'safe', contactKinds: [], profanity: ['f-word'], socialApp: ['Snapchat', 'hashtag'] });
  const me = await t.add();
  const p = me.photos[me.photos.length - 1];
  assert.equal(p.status, 'pending');
  const item = (await t.admin.moderation(t.site.id, 'pending')).find((i) => i.refId === p.id)!;
  assert.ok(item.reasons.includes('bad words in photo (f-word)'));
  assert.ok(item.reasons.includes('social app screenshot in photo (Snapchat)'));
  assert.ok(item.reasons.includes('hashtag in photo'));
});

test('admin Remove photo on a member profile hides it and closes its queue item', async () => {
  const t = await setup({ rating: 'safe', contactKinds: [], profanity: ['f-word'] });
  const me = await t.add();
  const p = me.photos[me.photos.length - 1];
  const before = (await t.admin.moderation(t.site.id, 'pending')).filter((i) => i.refId === p.id);
  assert.equal(before.length, 1);
  const r = await t.admin.removeMemberPhoto(t.site.id, me.member.id, p.id);
  assert.deepEqual(r, { ok: true, closed: 1 });
  const prof = await t.admin.memberProfile(t.site.id, me.member.id);
  assert.equal(prof.photos.find((x) => x.id === p.id)!.status, 'rejected');
  assert.equal((await t.admin.moderation(t.site.id, 'pending')).filter((i) => i.refId === p.id).length, 0);
  // someone else's photo id is refused
  await assert.rejects(t.admin.removeMemberPhoto(t.site.id, 'mem_nobody', p.id), /Photo not found/);
});
