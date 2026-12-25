// Rated private photos (Jeff, Dec 15 2026): Safe / Suggestive / Nude. Nude is never public (moved to private);
// suggestive and nude private photos are blurred until a viewer with access taps one, and each tap is recorded.
// The phone apps never receive them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_MEMBER_EMAIL, DEMO_PLATFORM_EMAIL,
  photoVisibleTo, upgradeNudePrivate, type PhotoCheck, type PhotoChecker, type PhotoStore, type Site,
} from '../src/index';

const BLUR = 'data:image/jpeg;base64,BLURRED';
const file = { data: new Uint8Array([1, 2, 3]), contentType: 'image/jpeg' };

async function setup(rating: PhotoCheck['rating'] = 'safe') {
  let check: PhotoCheck = { rating, contactKinds: [] };
  const photos: PhotoStore = {
    async put() {}, async delete() {},
    readUrl: (_s, key) => 'https://photos.test/' + key,
    async blurred() { return BLUR; },
  };
  const photoChecker: PhotoChecker = { async check() { return check; } };
  const mp = await createMemoryPlatform({ photos, photoChecker });
  const site = (await mp.control.getSite('site_afterh'))!;
  site.settings.explicitPhotosAllowed = true;
  await mp.control.saveSite(site);
  const repo = mp.sites.get('site_afterh')!;
  const join = async (email: string, name: string, platform: 'web' | 'ios' = 'web') => {
    const api = createLocalMemberApi(mp.platform, 'afterh', platform);
    const s = await api.startVerification('email', email);
    const v = await api.verify(s.challengeId, s.devCode!);
    api.setToken(v.token);
    if (v.isNew) await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: name, birthYear: 1985, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    const id = (await api.me()).member.id;
    const add = async (input: { kind: 'main' | 'public' | 'private'; rating?: PhotoCheck['rating']; replaces?: string }) =>
      mp.platform.addPhoto(await mp.platform.memberCtx(await mp.platform.resolveSite('afterh'), v.token, platform), { ...input, file });
    return { api, id, add, token: v.token };
  };
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_PLATFORM_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  return { mp, repo, join, admin, setCheck: (r: PhotoCheck['rating']) => { check = { rating: r, contactKinds: [] }; } };
}

test('visibility rules: private suggestive/nude blurred on the web, never in the apps; suggestive public shows', () => {
  const v = (rating: 'safe' | 'suggestive' | 'explicit', kind: 'public' | 'private', platform: 'web' | 'ios', blur = true) =>
    photoVisibleTo({ rating, kind, platform, viewerHidesExplicit: blur });
  assert.equal(v('suggestive', 'public', 'web'), 'show');
  assert.equal(v('suggestive', 'public', 'ios'), 'show');
  assert.equal(v('safe', 'private', 'ios'), 'show');
  assert.equal(v('suggestive', 'private', 'web'), 'blurred');
  assert.equal(v('explicit', 'private', 'web'), 'blurred');
  assert.equal(v('explicit', 'private', 'web', false), 'show');
  assert.equal(v('suggestive', 'private', 'ios', false), 'app_safe');
  assert.equal(v('explicit', 'private', 'ios', false), 'app_safe');
});

test('AfterH, HFriends and DateALittle turn nude private photos on once; an admin turning it off sticks', () => {
  const site = { slug: 'hfriends', settings: { explicitPhotosAllowed: false }, upgrades: [] } as unknown as Site;
  assert.equal(upgradeNudePrivate(site), true);
  assert.equal(site.settings.explicitPhotosAllowed, true);
  site.settings.explicitPhotosAllowed = false;
  assert.equal(upgradeNudePrivate(site), false);
  assert.equal(site.settings.explicitPhotosAllowed, false);
  assert.equal(upgradeNudePrivate({ slug: 'player2dating', settings: {}, upgrades: [] } as unknown as Site), false);
});

test('nudity found on a public or main upload moves the photo to private, held for review, with a blurred copy', async () => {
  const t = await setup('explicit');
  const ann = await t.join('ann@example.com', 'Ann');
  const me = await ann.add({ kind: 'main' });
  const p = me.photos.find((x) => x.kind === 'private')!;
  assert.ok(p, 'moved to private');
  assert.ok(!me.photos.some((x) => x.kind === 'main'));
  assert.equal(p.rating, 'explicit');
  assert.equal(p.status, 'pending');
  const stored = (await t.repo.getPhoto(p.id))!;
  assert.equal(stored.blur, BLUR);
  assert.ok(stored.movedPrivate);
  const item = (await t.admin.moderation('site_afterh', 'pending')).find((i) => i.refId === p.id)!;
  assert.ok(item.reasons.includes('rated nude, so moved from main to private'));

  // The member marking a public photo nude moves it too.
  t.setCheck('safe');
  const pub = (await ann.add({ kind: 'public' })).photos.find((x) => x.kind === 'public')!;
  const after = await ann.api.updatePhoto(pub.id, { rating: 'explicit' });
  assert.equal(after.photos.find((x) => x.id === pub.id)!.kind, 'private');
  // Nude can't be moved back to public.
  await assert.rejects(ann.api.updatePhoto(pub.id, { kind: 'public' }), /can only be private/);
});

test('a nude upload with all 6 private photos used is refused with a clear reason', async () => {
  const t = await setup('safe');
  const ann = await t.join('full@example.com', 'Full');
  for (let i = 0; i < 6; i++) await ann.add({ kind: 'private' });
  t.setCheck('explicit');
  await assert.rejects(ann.add({ kind: 'public' }), (e: ApiError) => e.code === 'photo_limit' && /private photos are full/.test(e.message));
});

test('blurred until tapped; each tap is recorded; apps never get them; turning blur off is recorded', async () => {
  const t = await setup('suggestive');
  const owner = await t.join('owner@example.com', 'Owner');
  const me = await owner.add({ kind: 'private' });
  const ph = me.photos.find((x) => x.kind === 'private')!;
  await t.admin.decide('site_afterh', (await t.admin.moderation('site_afterh', 'pending')).find((i) => i.refId === ph.id)!.id, 'approve');
  const viewer = await t.join(DEMO_MEMBER_EMAIL, 'Alex');

  // No access yet: locked, and tapping is refused.
  assert.equal((await viewer.api.profile(owner.id)).privatePhotos[0].placeholder, 'locked');
  await assert.rejects(viewer.api.revealPhoto(owner.id, ph.id), (e: ApiError) => e.code === 'access_closed');

  await t.repo.saveAccess({ ownerId: owner.id, viewerId: viewer.id, status: 'granted', updatedAt: new Date().toISOString() });
  const v = (await viewer.api.profile(owner.id)).privatePhotos[0];
  assert.equal(v.blurred, true);
  assert.equal(v.url, BLUR, 'only the blurred copy is sent');

  const open = await viewer.api.revealPhoto(owner.id, ph.id);
  assert.match(open.url!, /^https:\/\/photos\.test\//);
  const opens = (await t.admin.memberProfile('site_afterh', viewer.id)).photoOpens;
  assert.deepEqual(opens.map((o) => [o.opened, o.otherName, o.rating]), [[true, 'Owner', 'suggestive']]);
  assert.equal((await t.admin.memberProfile('site_afterh', owner.id)).photoOpens[0].opened, false);

  // The apps: a plain tile, and no way to open it.
  const app = createLocalMemberApi(t.mp.platform, 'afterh', 'ios');
  const s = await app.startVerification('email', DEMO_MEMBER_EMAIL);
  app.setToken((await app.verify(s.challengeId, s.devCode!)).token);
  const inApp = (await app.profile(owner.id)).privatePhotos[0];
  assert.equal(inApp.placeholder, 'app_safe');
  assert.equal(inApp.url, undefined);
  await assert.rejects(app.revealPhoto(owner.id, ph.id), (e: ApiError) => e.code === 'web_only');

  // Opting in to see them without blur.
  await viewer.api.updateMe({ hideExplicit: false });
  const shown = (await viewer.api.profile(owner.id)).privatePhotos[0];
  assert.ok(!shown.blurred);
  assert.match(shown.url!, /^https:\/\/photos\.test\//);
  assert.ok((await t.admin.memberProfile('site_afterh', viewer.id)).unblurredAt);
});

test('older suggestive private photos get their blurred copy the first time they are shown', async () => {
  const t = await setup('safe');
  const owner = await t.join('older@example.com', 'Older');
  const ph = (await owner.add({ kind: 'private' })).photos.find((x) => x.kind === 'private')!;
  const raw = (await t.repo.getPhoto(ph.id))!;
  await t.repo.savePhoto({ ...raw, rating: 'suggestive', status: 'approved', blur: undefined });
  const viewer = await t.join(DEMO_MEMBER_EMAIL, 'Alex');
  await t.repo.saveAccess({ ownerId: owner.id, viewerId: viewer.id, status: 'granted', updatedAt: new Date().toISOString() });
  assert.equal((await viewer.api.profile(owner.id)).privatePhotos[0].url, BLUR);
  assert.equal((await t.repo.getPhoto(ph.id))!.blur, BLUR);
});

test('the content check moves a live public nude photo to private for review', async () => {
  const t = await setup('safe');
  const ann = await t.join('live@example.com', 'Live');
  const ph = (await ann.add({ kind: 'public' })).photos.find((x) => x.kind === 'public')!;
  const raw = (await t.repo.getPhoto(ph.id))!;
  await t.repo.savePhoto({ ...raw, status: 'approved', aiRating: undefined });
  t.setCheck('explicit');
  const site = await t.mp.platform.resolveSite('afterh');
  const r = await t.mp.platform.checkContentOnSite(site, { dryRun: false, fetchPhoto: async () => new Uint8Array([1]) });
  assert.equal(r.photos['nude: moved from public to private'], 1);
  const after = (await t.repo.getPhoto(ph.id))!;
  assert.equal(after.kind, 'private');
  assert.equal(after.status, 'pending');
  assert.equal(after.blur, BLUR);
});

test('Replace swaps one photo in its own spot, even when all 6 are used, and a refused one leaves the old photo alone', async () => {
  const t = await setup('safe');
  const ann = await t.join('swap@example.com', 'Swap');
  let me = await ann.api.me();
  for (let i = 0; i < 6; i++) { me = await ann.add({ kind: 'public' }); await new Promise((r) => setTimeout(r, 2)); }
  const ids = (m: typeof me) => m.photos.filter((p) => p.kind === 'public').map((p) => p.id);
  const before = ids(me);
  await assert.rejects(ann.add({ kind: 'public' }), (e: ApiError) => e.code === 'photo_limit');
  const after = ids(await ann.add({ kind: 'public', replaces: before[2] }));
  assert.equal(after.length, 6);
  assert.deepEqual(after.filter((_, i) => i !== 2), before.filter((_, i) => i !== 2), 'the other five stay where they were');
  assert.ok(!before.includes(after[2]), 'the new photo is in the old spot');
  assert.equal(await t.repo.getPhoto(before[2]), null);

  // Not their photo, or a different kind of photo: refused.
  const bea = await t.join('bea@example.com', 'Bea');
  await assert.rejects(bea.add({ kind: 'public', replaces: after[0] }), (e: ApiError) => e.code === 'not_found');
  await assert.rejects(ann.add({ kind: 'private', replaces: after[0] }), (e: ApiError) => e.code === 'not_found');

  // A nude one goes to the private photos and doesn't take the public photo's place.
  t.setCheck('explicit');
  const moved = await ann.add({ kind: 'public', replaces: after[0] });
  assert.deepEqual(ids(moved), after);
  assert.equal(moved.photos.filter((p) => p.kind === 'private').length, 1);

  // Refused by the site: nothing changes.
  const site = (await t.mp.control.getSite('site_afterh'))!;
  site.settings.explicitPhotosAllowed = false;
  await t.mp.control.saveSite(site);
  await assert.rejects(ann.add({ kind: 'public', replaces: after[1] }), (e: ApiError) => e.code === 'ai_explicit');
  assert.deepEqual(ids(await ann.api.me()), after);
});
