import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deriveNetworks, ipFromLegacy } from '../src/import/network';
import type { LocalIpIntel } from '../src/ipintel';

const COUNTRY: Record<string, string> = { '73.0.0.': 'US', '102.89.0.': 'NG', '74.82.64.': 'CA', '9.9.9.': 'US' };
const intel = { lookup: (ip: string) => { const k = Object.keys(COUNTRY).find((p) => ip.startsWith(p)); return k ? { country: COUNTRY[k] } : null; } } as unknown as LocalIpIntel;
const now = new Date('2026-11-28T00:00:00Z');

test('only recent sign-ins are placed; old ones are not, so reassigned addresses cannot flag anyone', () => {
  const d = deriveNetworks([
    { key: 'a', ip: '74.82.64.10', at: '2011-05-01T00:00:00Z' }, // an old BlackBerry-era address
    { key: 'a', ip: '73.0.0.5', at: '2025-02-01T00:00:00Z' },
    { key: 'b', ip: '74.82.64.11', at: '2012-01-01T00:00:00Z' },
    { key: 'c', ip: '102.89.0.4', at: '2026-10-01T00:00:00Z', count: 3 },
    { key: 'd', ip: '192.168.0.4', at: '2026-10-01T00:00:00Z' },
  ], intel, now);
  assert.deepEqual(d.networks.get('a')?.countries.map((c) => c.code), ['US']);
  assert.equal(d.networks.get('b'), undefined);
  assert.equal(d.networks.get('c')?.countries[0].count, 3);
  assert.equal(d.networks.get('d'), undefined);
});

test('an address many accounts used over years is ignored; several sign-ups in one month are a cluster', () => {
  const entries = [];
  for (let i = 0; i < 12; i++) entries.push({ key: 'm' + i, ip: '9.9.9.9', at: new Date(Date.UTC(2024 + (i % 2), i, 1)).toISOString(), signup: true });
  for (const k of ['x', 'y', 'z']) entries.push({ key: k, ip: '73.0.0.77', at: '2026-03-0' + (k === 'x' ? 1 : k === 'y' ? 5 : 9) + 'T00:00:00Z', signup: true });
  entries.push({ key: 'w', ip: '73.0.0.77', at: '2025-01-01T00:00:00Z', signup: true }); // a year earlier: not part of it
  const d = deriveNetworks(entries, intel, now);
  assert.equal(d.sharedAddresses, 1);
  assert.equal(d.networks.get('m0'), undefined);
  assert.equal(d.sharedSignup.get('m0'), undefined);
  assert.equal(d.sharedSignup.get('x'), 3);
  assert.equal(d.sharedSignup.get('w'), undefined);
});

test('numeric addresses from MySQL are converted', () => {
  assert.equal(ipFromLegacy(1249763329), '74.125.224.1');
  assert.equal(ipFromLegacy(0), null);
});
