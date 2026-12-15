import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { LocalIpIntel, unpackMmdb } from '../src/ipintel';

function tar(name: string, body: Buffer) {
  const h = Buffer.alloc(512);
  h.write(name, 0, 'utf8');
  h.write(body.length.toString(8).padStart(11, '0') + '\0', 124, 'latin1');
  h.write('ustar', 257, 'latin1');
  const pad = Buffer.alloc(Math.ceil(body.length / 512) * 512 - body.length);
  return Buffer.concat([h, body, pad]);
}

test('database downloads unpack from .mmdb, .mmdb.gz and MaxMind-style .tar.gz', () => {
  const body = Buffer.from('pretend mmdb bytes');
  assert.deepEqual(unpackMmdb(body), body);
  assert.deepEqual(unpackMmdb(gzipSync(body)), body);
  const archive = Buffer.concat([tar('GeoLite2-Country_20261126/COPYRIGHT.txt', Buffer.from('c')), tar('GeoLite2-Country_20261126/GeoLite2-Country.mmdb', body), Buffer.alloc(1024)]);
  assert.deepEqual(unpackMmdb(gzipSync(archive)), body);
});

test('without databases, lookups return nothing except Tor; private addresses are skipped', () => {
  const i = new LocalIpIntel({ tor: false }).useDatabases(undefined, undefined, ['185.220.101.1']);
  assert.equal(i.lookup('73.0.0.1'), null);
  assert.deepEqual(i.lookup('::ffff:185.220.101.1'), { tor: true });
  assert.equal(i.lookup('10.1.2.3'), null);
  assert.equal(i.lookup('not an ip'), null);
});

test('stateOf reads the state from either city-database layout, US and Canada only', async () => {
  const { stateOf } = await import('../src/ipintel');
  assert.equal(stateOf({ subdivisions: [{ iso_code: 'TX', names: { en: 'Texas' } }] }, 'US'), 'TX');
  assert.equal(stateOf({ subdivisions: [{ names: { en: 'Ontario' } }] }, 'CA'), 'ON');
  assert.equal(stateOf({ state1: 'Ohio' }, 'US'), 'OH');
  assert.equal(stateOf({ state1: 'Bavaria' }, 'DE'), undefined);
  assert.equal(stateOf({ state1: 'Nowhere' }, 'US'), undefined);
});
