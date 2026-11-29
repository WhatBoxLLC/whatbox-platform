import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isNewBuild, readBuildId, trackTyping, watchForUpdates } from '../src/update-check';

// A tiny stand-in for the browser: event targets plus a visibility flag.
function fakeBrowser() {
  const make = () => {
    const handlers = new Map<string, Set<(e: any) => void>>();
    return {
      addEventListener: (k: string, f: (e: any) => void) => { if (!handlers.has(k)) handlers.set(k, new Set()); handlers.get(k)!.add(f); },
      removeEventListener: (k: string, f: (e: any) => void) => { handlers.get(k)?.delete(f); },
      fire: (k: string, e: any = {}) => { for (const f of handlers.get(k) ?? []) f(e); },
      count: (k: string) => handlers.get(k)?.size ?? 0,
    };
  };
  const doc = Object.assign(make(), { visibilityState: 'visible' as 'visible' | 'hidden' });
  const win = make();
  let clock = 1_000_000;
  return { doc, win, now: () => clock, tick: (ms: number) => { clock += ms; } };
}
const settle = () => new Promise((r) => setImmediate(r));

test('only a different, non-empty build counts as new', () => {
  assert.equal(isNewBuild('abc', 'def'), true);
  assert.equal(isNewBuild('abc', 'abc'), false);
  assert.equal(isNewBuild('abc', ''), false);
  assert.equal(isNewBuild('abc', undefined), false);
  assert.equal(isNewBuild('', 'def'), false, 'an unstamped build never checks');
  assert.equal(readBuildId({ build: 'x1' }), 'x1');
  assert.equal(readBuildId('<html>'), undefined);
  assert.equal(readBuildId({ build: 3 }), undefined);
});

test('checks on load and on focus, at most once a minute, and reports each new build once', async () => {
  const b = fakeBrowser();
  let deployed = 'v1';
  const urls: string[] = [];
  const seen: string[] = [];
  const stop = watchForUpdates({
    current: 'v1', everyMs: 1e9, onUpdate: (v) => seen.push(v),
    fetchJson: async (u) => { urls.push(u); return { build: deployed }; },
    env: { document: b.doc as any, window: b.win as any, now: b.now },
  });
  await settle();
  assert.equal(urls.length, 1, 'checked on load');
  assert.match(urls[0], /^\/version\.json\?t=\d+$/, 'cache-busted');
  assert.deepEqual(seen, []);

  deployed = 'v2';
  b.win.fire('focus'); await settle();
  assert.equal(urls.length, 1, 'too soon after the last check');
  b.tick(61_000);
  b.win.fire('focus'); await settle();
  assert.deepEqual(seen, ['v2']);

  b.tick(61_000);
  b.doc.fire('visibilitychange'); await settle();
  assert.deepEqual(seen, ['v2'], 'same new build is not reported twice');

  deployed = 'v3';
  b.tick(61_000);
  b.doc.visibilityState = 'hidden';
  b.doc.fire('visibilitychange'); await settle();
  assert.equal(urls.length, 3, 'no checks while the tab is hidden');
  b.doc.visibilityState = 'visible';
  b.doc.fire('visibilitychange'); await settle();
  assert.deepEqual(seen, ['v2', 'v3'], 'a later build is reported too');

  stop();
  assert.equal(b.win.count('focus'), 0);
  assert.equal(b.doc.count('visibilitychange'), 0);
});

test('coming back online checks right away; errors are ignored', async () => {
  const b = fakeBrowser();
  let fail = true;
  const seen: string[] = [];
  const stop = watchForUpdates({
    current: 'v1', everyMs: 1e9, onUpdate: (v) => seen.push(v),
    fetchJson: async () => { if (fail) throw new Error('offline'); return { build: 'v2' }; },
    env: { document: b.doc as any, window: b.win as any, now: b.now },
  });
  await settle();
  assert.deepEqual(seen, []);
  fail = false;
  b.win.fire('online'); await settle();
  assert.deepEqual(seen, ['v2']);
  stop();
});

test('an unstamped build does nothing', async () => {
  const b = fakeBrowser();
  let calls = 0;
  const stop = watchForUpdates({ current: '', onUpdate: () => {}, fetchJson: async () => { calls++; return {}; }, env: { document: b.doc as any, window: b.win as any } });
  await settle();
  assert.equal(calls, 0);
  assert.equal(b.win.count('focus'), 0);
  stop();
});

test('typing tracker: counts typed text still in a box, not cleared or removed boxes or other inputs', () => {
  const b = fakeBrowser();
  const box = (tagName: string, type = '') => ({ tagName, value: '', isConnected: true, getAttribute: (k: string) => (k === 'type' ? type : null) });
  const tracker = trackTyping(b.doc as any);
  const message = box('TEXTAREA');
  const check = box('INPUT', 'checkbox');
  assert.equal(tracker.hasUnsavedTyping(), false);
  check.value = 'on';
  b.doc.fire('input', { target: check });
  assert.equal(tracker.hasUnsavedTyping(), false, 'a checkbox is not typing');
  message.value = 'Hi there';
  b.doc.fire('input', { target: message });
  assert.equal(tracker.hasUnsavedTyping(), true);
  message.value = ''; // sent
  assert.equal(tracker.hasUnsavedTyping(), false);
  message.value = 'draft';
  message.isConnected = false; // navigated away from the chat
  assert.equal(tracker.hasUnsavedTyping(), false);
  tracker.stop();
  assert.equal(b.doc.count('input'), 0);
});
