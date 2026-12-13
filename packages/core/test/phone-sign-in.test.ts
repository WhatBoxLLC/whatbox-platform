// Text-message codes are offered only once the site has an SMS number; email codes always work.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoryPlatform } from '../src/index';

test('phone sign-in: hidden and refused while no SMS number is set', async () => {
  const mp = await createMemoryPlatform({ canText: () => false });
  const site = await mp.platform.resolveSite('afterh');
  assert.equal(mp.platform.publicSite(site).signIn?.phone, false);
  await assert.rejects(mp.platform.startVerification(site, 'phone', '+12145550123'), /not available yet/);
  assert.equal(mp.sentCodes.length, 0, 'nothing was sent');
  const r = await mp.platform.startVerification(site, 'email', 'someone@example.com');
  assert.ok(r.challengeId);
  assert.equal(mp.sentCodes.at(-1)?.channel, 'email');
});

test('phone sign-in: comes back on its own once a number is set', async () => {
  const mp = await createMemoryPlatform({ canText: (s) => s.slug === 'afterh' });
  const afterh = await mp.platform.resolveSite('afterh');
  assert.equal(mp.platform.publicSite(afterh).signIn?.phone, true);
  await mp.platform.startVerification(afterh, 'phone', '+12145550123');
  assert.equal(mp.sentCodes.at(-1)?.channel, 'phone');
  const hfriends = await mp.platform.resolveSite('hfriends');
  assert.equal(mp.platform.publicSite(hfriends).signIn?.phone, false, 'each site needs its own number (or the shared one)');
});
