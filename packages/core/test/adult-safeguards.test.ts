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
