import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, coupleMix, createLocalMemberApi, createMemoryPlatform, seedSites, seeks, upgradeSiteFields } from '../src/index';

async function join(mp: Awaited<ReturnType<typeof createMemoryPlatform>>, site: string, email: string, platform: 'web' | 'ios' = 'web') {
  const m = createLocalMemberApi(mp.platform, site, platform);
  const st = await m.startVerification('email', email);
  m.setToken((await m.verify(st.challengeId, st.devCode!)).token);
  return m;
}
const year = new Date().getUTCFullYear();

test('couple mixes group by who is in the couple', () => {
  assert.equal(coupleMix('man', 'woman'), 'mf');
  assert.equal(coupleMix('woman', 'trans_mtf'), 'ff');
  assert.equal(coupleMix('man', 'man'), 'mm');
  assert.equal(coupleMix('nonbinary', 'woman'), 'other');
  const couple = { kind: 'couple' as const, gender: 'man' as const, partner: { gender: 'woman' as const, birthYear: 1990, fields: {} } };
  assert.ok(seeks({ seeking: ['woman'], seekingCouples: ['mf'] }, couple));
  assert.ok(!seeks({ seeking: ['woman', 'man'] }, couple), 'a couple only matches people who asked for couples');
  assert.ok(seeks({ seeking: ['man'] }, { gender: 'man' }));
});

test('a couple signs up with details for each partner, and singles find them in Browse', async () => {
  const mp = await createMemoryPlatform();
  const site = await (await join(mp, 'swingandscore', 'probe@example.com')).site();
  assert.equal(site.couples, true);
  assert.equal(site.mode, 'adult');

  const c = await join(mp, 'swingandscore', 'couple@example.com');
  await assert.rejects(c.updateMe({ kind: 'couple', partner: { gender: 'woman', birthYear: year - 17 } }), (e: ApiError) => e.code === 'too_young');
  const me = await c.updateMe({
    about: "Easygoing, kind and always up for a good chat.",
    displayName: 'SunAndMoon', birthYear: year - 40, gender: 'man', kind: 'couple',
    partner: { name: 'Jo', gender: 'woman', birthYear: year - 36, fields: { height: 165, body_type: 'Curvy' } },
    seeking: ['woman'], seekingCouples: ['mf'], location: { country: 'US', postal: '80202' },
    fields: { height: 180, body_type: 'Athletic', experience: 'Some experience' },
  });
  assert.equal(me.member.profileComplete, true);
  assert.equal(me.member.partner?.gender, 'woman');
  await assert.rejects(c.updateMe({ partner: { fields: { experience: 'Experienced' } } }), (e: ApiError) => e.code === 'bad_field', 'shared fields are not per person');

  // A single woman looking for MF couples, aged 30-38: the couple fits because one partner is 36.
  const w = await join(mp, 'swingandscore', 'single@example.com');
  await w.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Skye', birthYear: year - 33, gender: 'woman', kind: 'single', seeking: [], seekingCouples: ['mf'], ageMin: 30, ageMax: 38, location: { country: 'US', postal: '80202' } });
  const found = await w.search({ withinMiles: 25 });
  const card = found.people.find((p) => p.displayName === 'SunAndMoon');
  assert.ok(card?.couple);
  assert.deepEqual(card!.couple!.ages, [40, 36]);
  assert.equal(card!.couple!.mix, 'mf');
  assert.ok(found.people.every((p) => p.couple), 'she asked for couples only');

  // Per-person filters match either partner
  assert.ok((await w.search({ withinMiles: 25, fields: { body_type: ['Curvy'] } })).people.some((p) => p.id === card!.id));
  assert.ok(!(await w.search({ withinMiles: 25, fields: { body_type: ['Slim', 'Large'] } })).people.some((p) => p.id === card!.id));

  const prof = await w.profile(card!.id);
  assert.equal(prof.people?.length, 2);
  assert.equal(prof.people![1].name, 'Jo');
  assert.ok(prof.people![1].details.some((d) => d.label === 'Body type' && d.value === 'Curvy'));
  assert.ok(prof.details.some((d) => d.label === 'Experience'));
  assert.ok(!prof.details.some((d) => d.label === 'Body type'), 'per-person details sit with each partner');

  // A couple looking for a third is fine here: no niche review on this site
  await c.updateMe({ about: 'Fun MF couple looking for a third to join us for drinks and more.' });
});

test('couple profiles stay off on other sites, and adult sites refuse the apps', async () => {
  const mp = await createMemoryPlatform();
  const a = await join(mp, 'hfriends', 'x@example.com');
  assert.equal((await a.site()).couples, false);
  await assert.rejects(a.updateMe({ kind: 'couple' }), (e: ApiError) => e.code === 'no_couples');
  await assert.rejects(a.updateMe({ seeking: [] }), (e: ApiError) => e.code === 'bad_seeking');

  const app = await join(mp, 'swingandscore', 'phone@example.com', 'ios');
  await assert.rejects(app.me(), (e: ApiError) => e.code === 'web_only');
});

test('SwingAndScore uses the evening look, and sites saved with the first look move to it', async () => {
  const { seedSites, upgradeSiteTheme, landingStyle } = await import('../src/index');
  const s = seedSites(new Date()).find((x) => x.slug === 'swingandscore')!;
  assert.equal(landingStyle(s), 'evening');
  s.theme.style = 'warm';
  assert.equal(upgradeSiteTheme(s), true);
  assert.equal(s.theme.style, 'evening');
  assert.equal(upgradeSiteTheme(s), false);
});

test('AfterH has couple profiles: each partner gives their own status, and Other on either shows the caution', async () => {
  const mp = await createMemoryPlatform();
  const c = await join(mp, 'afterh', 'pair@example.com');
  assert.equal((await c.site()).couples, true);
  await c.updateMe({
    about: 'Easygoing, kind and always up for a good chat.',
    displayName: 'RiverPair', birthYear: year - 44, gender: 'man', kind: 'couple',
    partner: { name: 'Sam', gender: 'woman', birthYear: year - 41, fields: { hsv_status: ['Other'], height: 165 } },
    seeking: ['woman'], seekingCouples: ['mf'], location: { country: 'US', postal: '80202' },
    fields: { hsv_status: ['HSV-2'], height: 180, kids: 'Adult children' },
  });
  const w = await join(mp, 'afterh', 'solo@example.com');
  await w.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: 'Solo', birthYear: year - 42, gender: 'woman', kind: 'single', seeking: ['man'], seekingCouples: ['mf'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  const card = (await w.search({ withinMiles: 25, everyone: true })).people.find((p) => p.displayName === 'RiverPair');
  assert.ok(card?.couple);
  assert.ok((await w.search({ withinMiles: 25, everyone: true, fields: { hsv_status: ['Other'] } })).people.some((p) => p.id === card!.id), 'partner status filters');
  const prof = await w.profile(card!.id);
  assert.ok(prof.people![1].details.some((d) => d.key === 'hsv_status'));
  assert.ok(prof.cautions?.length, 'caution for the partner marked Other');
  assert.ok(prof.details.some((d) => d.key === 'kids'), 'kids is shared');

  // A single who never picked couples doesn't see them.
  const s2 = await join(mp, 'afterh', 'nocouples@example.com');
  await s2.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: 'NoCouples', birthYear: year - 42, gender: 'woman', kind: 'single', seeking: ['man'], location: { country: 'US', postal: '80202' }, fields: { hsv_status: ['HSV-1'] } });
  assert.ok(!(await s2.search({ withinMiles: 25, everyone: true })).people.some((p) => p.couple));
});

test('a stored AfterH site turns couples on once; turning it off later sticks', () => {
  const s = structuredClone(seedSites(new Date()).find((x) => x.slug === 'afterh')!);
  s.settings.couples = false;
  for (const f of s.fields) delete f.perPerson;
  s.upgrades = [];
  assert.equal(upgradeSiteFields(s), true);
  assert.equal(s.settings.couples, true);
  for (const k of ['hsv_status', 'height', 'smoking', 'friendly_420']) assert.equal(s.fields.find((f) => f.key === k)?.perPerson, true, k);
  assert.ok(!s.fields.find((f) => f.key === 'kids')?.perPerson);
  s.settings.couples = false;
  upgradeSiteFields(s);
  assert.equal(s.settings.couples, false);
});
