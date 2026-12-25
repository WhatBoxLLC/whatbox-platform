import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, HOLIDAYS, holidayOn, validateHolidaySettings,
} from '../src/index';

const all = HOLIDAYS.map((h) => h.code);
const on = (y: number, m: number, d: number, country = 'US', allowed = all) => holidayOn(new Date(y, m - 1, d, 12), allowed, country)?.code ?? null;

test('each holiday shows on its own days', () => {
  assert.equal(on(2026, 12, 17), null);
  assert.equal(on(2026, 12, 18), 'christmas');
  assert.equal(on(2026, 12, 25), 'christmas');
  assert.equal(on(2026, 12, 26), 'christmas');
  assert.equal(on(2026, 12, 27), null);
  assert.equal(on(2026, 12, 31), 'new_year');
  assert.equal(on(2027, 1, 1), 'new_year');
  assert.equal(on(2027, 1, 2), null);
  assert.equal(on(2027, 2, 14), 'valentines');
  assert.equal(on(2027, 3, 17), 'st_patricks');
  assert.equal(on(2027, 7, 4), 'july_4');
  assert.equal(on(2027, 10, 31), 'halloween');
});

test('Thanksgiving is the fourth Thursday of November', () => {
  for (const [y, d] of [[2026, 26], [2027, 25], [2028, 23], [2029, 22], [2030, 28]]) {
    assert.equal(on(y, 11, d), 'thanksgiving', `${y}`);
    assert.equal(on(y, 11, d - 1), 'thanksgiving');
    assert.equal(on(y, 11, d + 1), null);
    assert.equal(on(y, 11, d - 2), null);
  }
});

test('US holidays only for members in the US; the rest for everyone', () => {
  assert.equal(on(2027, 7, 4, 'GB'), null);
  assert.equal(on(2026, 11, 26, 'CA'), null);
  assert.equal(holidayOn(new Date(2027, 6, 4), all), null, 'no country known');
  assert.equal(on(2026, 12, 25, 'GB'), 'christmas');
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
