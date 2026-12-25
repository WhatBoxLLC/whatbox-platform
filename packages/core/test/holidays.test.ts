import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, HOLIDAYS, holidayOn, validateHolidaySettings,
} from '../src/index';

const all = HOLIDAYS.map((h) => h.code);
const on = (y: number, m: number, d: number, country = 'US', allowed = all) => holidayOn(new Date(y, m - 1, d, 12), allowed, country)?.code ?? null;

test('each holiday shows on its own days', () => {
  assert.equal(on(2026, 12, 10), null);
  assert.equal(on(2026, 12, 11), 'christmas');
  assert.equal(on(2026, 12, 25), 'christmas');
  assert.equal(on(2026, 12, 26), null);
  assert.equal(on(2026, 12, 31), 'new_year');
  assert.equal(on(2027, 1, 1), 'new_year');
  assert.equal(on(2027, 1, 2), null);
  assert.equal(on(2027, 2, 13), null);
  assert.equal(on(2027, 2, 14), 'valentines');
  assert.equal(on(2027, 3, 17), 'st_patricks');
  assert.equal(on(2027, 7, 3), null);
  assert.equal(on(2027, 7, 4), 'july_4');
  assert.equal(on(2027, 10, 30), null);
  assert.equal(on(2027, 10, 31), 'halloween');
});

test('Thanksgiving is the fourth Thursday of November', () => {
  for (const [y, d] of [[2026, 26], [2027, 25], [2028, 23], [2029, 22], [2030, 28]]) {
    assert.equal(on(y, 11, d), 'thanksgiving', `${y}`);
    assert.equal(on(y, 11, d - 1), null);
    assert.equal(on(y, 11, d + 1), null);
  }
});

test('Christmas and New Year show worldwide; other holidays by country', () => {
  for (const c of ['US', 'CA', 'GB', 'DE', 'AU']) {
    assert.equal(on(2026, 12, 25, c), 'christmas', c);
    assert.equal(on(2027, 1, 1, c), 'new_year', c);
  }
  assert.equal(on(2026, 11, 26, 'CA'), null, 'US Thanksgiving is US only');
  assert.equal(on(2027, 7, 4, 'CA'), null);
  assert.equal(on(2027, 7, 1, 'CA'), 'canada_day');
  assert.equal(on(2027, 7, 1, 'US'), null);
  for (const [y, d] of [[2026, 12], [2027, 11], [2028, 9]]) {
    assert.equal(on(y, 10, d, 'CA'), 'thanksgiving_ca', `${y}`);
    assert.equal(on(y, 10, d + 1, 'CA'), null);
    assert.equal(on(y, 10, d, 'US'), null);
  }
  for (const c of ['US', 'CA']) assert.equal(on(2027, 10, 31, c), 'halloween');
  assert.equal(on(2027, 10, 31, 'DE'), null);
  assert.equal(holidayOn(new Date(2027, 6, 4), all), null, 'no country known');
});

test('Easter, Memorial Day and Veterans Day', () => {
  for (const [y, m, d] of [[2027, 3, 28], [2028, 4, 16], [2029, 4, 1], [2030, 4, 21]]) {
    assert.equal(on(y, m, d), 'easter', `${y}`);
    assert.equal(on(y, m, d, 'CA'), 'easter');
  }
  for (const [y, d] of [[2027, 31], [2028, 29], [2029, 28], [2030, 27], [2026, 25]]) {
    assert.equal(on(y, 5, d), 'memorial_day', `${y}`);
    assert.equal(on(y, 5, d - 7), null);
    assert.equal(on(y, 5, d, 'CA'), null);
  }
  assert.equal(on(2027, 11, 11), 'veterans_day');
  assert.equal(on(2027, 11, 11, 'CA'), null);
  assert.doesNotMatch(HOLIDAYS.find((h) => h.code === 'memorial_day')!.title, /happy/i);
});

test('settings keep only real holidays', () => {
  assert.deepEqual(validateHolidaySettings({ off: ['halloween', 'nope' as any] }), { enabled: true, off: ['halloween'] });
  assert.deepEqual(validateHolidaySettings({ enabled: false }, { enabled: true, off: ['halloween'] }), { enabled: false, off: ['halloween'] });
});

test('on by default; owners can turn off one holiday or all, for their site only', async () => {
  const mp = await createMemoryPlatform({ exposeDevCodes: true });
  const site = await mp.platform.resolveSite('afterh');
  const member = createLocalMemberApi(mp.platform, 'afterh', 'web');
  assert.deepEqual((await member.site()).holidays, all);

  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  await admin.updateSite(site.id, { settings: { holidayThemes: { enabled: true, off: ['halloween'] } } });
  const now = async (slug: string) => mp.platform.publicSite(await mp.platform.resolveSite(slug)).holidays;
  assert.deepEqual(await now('afterh'), all.filter((c) => c !== 'halloween'));
  await admin.updateSite(site.id, { settings: { holidayThemes: { enabled: false, off: ['halloween'] } } });
  assert.deepEqual(await now('afterh'), []);
  assert.deepEqual(await now('hfriends'), all);
});

test('no leprechaun on DateALittle; other sites have one', async () => {
  const mp = await createMemoryPlatform({ exposeDevCodes: true });
  const of = async (slug: string) => mp.platform.publicSite(await mp.platform.resolveSite(slug)).leprechaun;
  assert.equal(await of('datealittle'), false);
  assert.equal(await of('afterh'), true);
  assert.equal(await of('hfriends'), true);
});
