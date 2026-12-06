import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, PHOTO_CONSENT_STATEMENT } from '../src/index';

type MP = Awaited<ReturnType<typeof createMemoryPlatform>>;
const year = new Date().getUTCFullYear();

async function member(mp: MP, site: string, email: string) {
  const m = createLocalMemberApi(mp.platform, site, 'web');
  const st = await m.startVerification('email', email);
  m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
  await m.updateMe({
    about: "Easygoing, kind and always up for a good chat.",
    displayName: email.split('@')[0], birthYear: year - 35, gender: 'woman', location: { country: 'US', postal: '80202' },
    ...(site === 'swingandscore' ? { kind: 'single' as const, seeking: ['man' as const], seekingCouples: ['mf' as const] } : { seeking: ['man' as const] }),
  });
  return m;
}
async function admin(mp: MP, email: string) {
  const a = createLocalAdminApi(mp.platform);
  const st = await a.start(email);
  a.setToken((await a.verify(st.challengeId, st.devCode!)).token);
  return a;
}

test('adult sites: every photo needs the consent confirmation, recorded with the photo', async () => {
  const mp = await createMemoryPlatform();
  const m = await member(mp, 'swingandscore', 'pics@example.com');
  await assert.rejects(m.addPhoto({ kind: 'main', tone: ['#111111', '#222222'] }), (e: ApiError) => e.code === 'consent_required');
  const me = await m.addPhoto({ kind: 'main', tone: ['#111111', '#222222'], consent: true });
  assert.equal(me.photos.length, 1);
  // Other sites never ask
  const a = await member(mp, 'afterh', 'plain@example.com');
  assert.equal((await a.addPhoto({ kind: 'main', tone: ['#111111', '#222222'] })).photos.length, 1);
});

test('explicit photos stay hidden until reviewed, and re-marking one explicit sends it back for review', async () => {
  const mp = await createMemoryPlatform();
  const pa = await admin(mp, 'admin@whatbox.test');
  await pa.updateSite('site_swingandscore', { settings: { explicitPhotosAllowed: true, photoModeration: 'post' } });
  const owner = await member(mp, 'swingandscore', 'owner@example.com');
  const viewer = await member(mp, 'swingandscore', 'viewer@example.com');
  const ownerId = (await owner.me()).member.id;

  let me = await owner.addPhoto({ kind: 'private', rating: 'safe', tone: ['#111111', '#222222'], consent: true });
  const photoId = me.photos[0].id;
  // post-moderation site: a safe private photo counts right away
  assert.equal((await viewer.profile(ownerId)).privatePhotoCount, 1);
  me = await owner.updatePhoto(photoId, { rating: 'explicit', consent: true });
  assert.equal(me.photos[0].status, 'pending');
  assert.equal((await viewer.profile(ownerId)).privatePhotoCount, 0, 'explicit and not yet reviewed');
  const q = await pa.moderation('site_swingandscore', 'pending');
  const item = q.find((i) => i.kind === 'photo' && i.refId === photoId && i.reasons.includes('marked explicit'));
  assert.ok(item);
  await pa.decide('site_swingandscore', item!.id, 'approve');
  assert.equal((await viewer.profile(ownerId)).privatePhotoCount, 1);
});

test('anyone can ask for content to be removed; admins see the request with the reply address', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('swingandscore');
  await assert.rejects(mp.platform.submitTakedown(site, { contact: 'nope', details: 'A photo of me posted without asking.' }), (e: ApiError) => e.code === 'bad_contact');
  await assert.rejects(mp.platform.submitTakedown(site, { contact: 'me@example.com', details: 'short' }), (e: ApiError) => e.code === 'bad_details');
  await mp.platform.submitTakedown(site, { name: 'Sam', contact: 'Me@Example.com', where: 'Profile "SunAndMoon"', details: 'A photo of me posted without asking.', aboutMe: true }, { ip: '203.0.113.9' });
  const pa = await admin(mp, 'admin@whatbox.test');
  const q = await pa.moderation('site_swingandscore', 'pending');
  const t = q.find((i) => i.kind === 'takedown')!;
  assert.ok(t);
  assert.equal(t.takedownContact, 'me@example.com');
  assert.equal(t.takedown!.contactEnc, '', 'ciphertext never leaves the server');
  assert.equal(t.memberName, 'Sam');
  await pa.decide('site_swingandscore', t.id, 'approve');
  assert.ok(!(await pa.moderation('site_swingandscore', 'pending')).some((i) => i.id === t.id));
  // A few per hour per network
  for (let i = 0; i < 4; i++) await mp.platform.submitTakedown(site, { contact: 'x@example.com', details: 'Another request here.' }, { ip: '203.0.113.9' });
  await assert.rejects(mp.platform.submitTakedown(site, { contact: 'x@example.com', details: 'Another request here.' }, { ip: '203.0.113.9' }), (e: ApiError) => e.code === 'rate_limited');
  assert.match(PHOTO_CONSENT_STATEMENT, /18 or older/);
});

test('a removal request shows the photos of the member it names or links to, and the admin can remove one', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const m = await member(mp, 'afterh', 'sunandmoon@example.com');
  await m.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'SunAndMoon' });
  let me = await m.addPhoto({ kind: 'main', tone: ['#111111', '#222222'] });
  me = await m.addPhoto({ kind: 'public', tone: ['#333333', '#444444'] });
  const [main, extra] = me.photos;
  const memberId = me.member.id;
  const pa = await admin(mp, 'admin@whatbox.test');

  // By display name (any case, in quotes or not)
  await mp.platform.submitTakedown(site, { contact: 'me@example.com', where: 'profile "sunandmoon"', details: 'That is my photo, posted without asking.', aboutMe: true });
  let t = (await pa.moderation('site_afterh', 'pending')).find((i) => i.kind === 'takedown')!;
  assert.equal(t.takedownMatches?.length, 1);
  assert.equal(t.takedownMatches![0].memberId, memberId);
  assert.equal(t.takedownMatches![0].matchedBy, 'display name');
  assert.deepEqual(t.takedownMatches![0].photos.map((p) => p.id).sort(), [main.id, extra.id].sort());
  assert.ok(!t.takedown!.spam, 'a real request is not marked as spam');
  await pa.decide('site_afterh', t.id, 'reject');

  // By a link to one photo: that photo is marked and listed first
  await mp.platform.submitTakedown(site, { contact: 'me@example.com', where: `https://files.example/afterh/${memberId}/${extra.id}.jpg`, details: 'This picture is me, please take it down.' });
  t = (await pa.moderation('site_afterh', 'pending')).find((i) => i.kind === 'takedown')!;
  assert.equal(t.takedownMatches![0].matchedBy, 'photo link');
  assert.deepEqual(t.takedownMatches![0].linkedPhotoIds, [extra.id]);
  assert.equal(t.takedownMatches![0].photos[0].id, extra.id);
  // Removing a photo keeps the request open until the admin marks it done
  const after = await pa.decide('site_afterh', t.id, 'remove_photo', extra.id);
  const still = after.find((i) => i.id === t.id)!;
  assert.ok(still, 'request stays pending');
  assert.equal(still.takedownMatches![0].photos.find((p) => p.id === extra.id)!.status, 'rejected');
  assert.ok(!(await m.me()).photos.some((p) => p.id === extra.id && p.status !== 'rejected'));

  // Nothing found: no matches, no error
  await mp.platform.submitTakedown(site, { contact: 'x@example.com', where: 'NoSuchPerson', details: 'Someone is using my pictures here.' });
  const none = (await pa.moderation('site_afterh', 'pending')).find((i) => i.kind === 'takedown' && i.takedown!.where === 'NoSuchPerson')!;
  assert.deepEqual(none.takedownMatches, []);
});

test('removal form spam: the hidden field or a too-fast send is dropped; random letters are marked', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const pa = await admin(mp, 'admin@whatbox.test');
  const count = async () => (await pa.moderation('site_afterh', 'pending')).filter((i) => i.kind === 'takedown').length;
  const ok1 = await mp.platform.submitTakedown(site, { contact: 'bot@example.com', details: 'Buy cheap followers now at our site.', honeypot: 'http://spam.example' });
  const ok2 = await mp.platform.submitTakedown(site, { contact: 'bot@example.com', details: 'Buy cheap followers now at our site.', elapsedMs: 800 });
  assert.deepEqual([ok1, ok2], [{ ok: true }, { ok: true }], 'bots get the same answer as people');
  assert.equal(await count(), 0);

  // The request Jeff saw: every field random letters
  await mp.platform.submitTakedown(site, { name: 'IXudHXWDSqIGQdEsdmD', contact: 'i.xepizux.ol.e.j54@gmail.com', where: 'RAjSZopBPrDFetvhcJZjPfo', details: 'LKBrZvRVlJXgYZapVMDyfDqW', aboutMe: true, elapsedMs: 9000 });
  const t = (await pa.moderation('site_afterh', 'pending')).find((i) => i.kind === 'takedown')!;
  assert.ok(t.reasons.includes('looks like spam'));
  assert.ok(t.takedown!.spam!.includes('the description is random letters'));
  assert.ok(t.takedown!.spam!.includes('the name is random letters'));
});
