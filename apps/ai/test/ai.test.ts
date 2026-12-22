import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { contactIn, ratingFor } from '../src/check';
import { GAWKER_PROMPT, parseGawkerLook, parseProLook, parseStatureLook, PRO_PROMPT } from '../src/engines';
import { createHandler } from '../src/server';
import { hashKey, MemoryStore } from '../src/store';
import type { Engines } from '../src/types';

// Fake engines: the photo's pixel color decides the result, so no Azure calls are made.
// Red = explicit (severity 6), orange = suggestive (2). Text comes from the `text` variable.
let text = '';
const engines: Engines = {
  name: 'fake',
  async adultSeverity(jpeg) {
    const { dominant } = await sharp(jpeg).stats();
    if (dominant.r > 200 && dominant.g < 60) return 6;
    if (dominant.r > 200 && dominant.g > 100 && dominant.g < 180 && dominant.b < 60) return 2;
    return 0;
  },
  async readText() { return text; },
  // green = a "professional" photo; a thrown error stands in for the model refusing
  // the text check: "midget" or "bucket list" read as a gawker; "refuse" stands in for the model declining
  async gawkerLook(text) {
    if (/refuse/.test(text)) return null;
    return /midget|bucket list/i.test(text) ? { score: 0.92, category: 'fetish', cues: ['bucket list'] } : { score: 0.05, category: 'none', cues: [] };
  },
  async proLook(jpeg) {
    const { dominant } = await sharp(jpeg).stats();
    if (dominant.r > 200 && dominant.g > 200 && dominant.b < 60) throw new Error('content_filter');
    return dominant.g > 200 && dominant.r < 60 ? { score: 0.9, cues: ['studio lighting', 'backdrop'] } : { score: 0.1, cues: ['phone selfie'] };
  },
  // blue = a full-body photo of an average-height person; anything else can't tell; yellow = the model refusing
  async statureLook(jpeg) {
    const { dominant } = await sharp(jpeg).stats();
    if (dominant.r > 200 && dominant.g > 200 && dominant.b < 60) throw new Error('content_filter');
    return dominant.b > 200 && dominant.r < 60 ? { view: 'full', score: 0.05, cues: ['long legs for torso'] } : { view: 'face', score: 0.5, cues: [] };
  },
};

const solid = (r: number, g: number, b: number) => sharp({ create: { width: 200, height: 200, channels: 3, background: { r, g, b } } }).jpeg().toBuffer();

describe('rules', () => {
  it('maps Content Safety severities to ratings', () => {
    assert.equal(ratingFor(0), 'safe');
    assert.equal(ratingFor(2), 'suggestive');
    assert.equal(ratingFor(4), 'explicit');
    assert.equal(ratingFor(6), 'explicit');
  });
  it('reads the stature answer defensively', () => {
    assert.deepEqual(parseStatureLook('{"view":"full","score":0.123,"cues":["short arms"," "]}'), { view: 'full', score: 0.12, cues: ['short arms'] });
    assert.equal(parseStatureLook('{"view":"sideways","score":0.2}'), null);
    assert.equal(parseStatureLook('{"view":"face"}'), null);
    assert.equal(parseStatureLook('not json'), null);
    assert.equal(parseStatureLook('{"view":"upper","score":7}')?.score, 1);
  });

  it('reads the professional-photo answer defensively', () => {
    assert.deepEqual(parseProLook('{"score":0.87,"cues":["studio lighting","retouched skin"]}'), { score: 0.87, cues: ['studio lighting', 'retouched skin'] });
    assert.equal(parseProLook('{"score":7}')!.score, 1);
    assert.equal(parseProLook('I cannot help with that'), null);
    assert.equal(parseProLook('{"cues":[]}'), null);
    assert.match(PRO_PROMPT, /not consider attractiveness/);
  });
  it('reads the gawker/fetish answer defensively', () => {
    assert.deepEqual(parseGawkerLook('{"score":0.81,"category":"fetish","cues":["size difference"]}'), { score: 0.81, category: 'fetish', cues: ['size difference'] });
    assert.equal(parseGawkerLook('{"score":0.4,"category":"weird"}')!.category, 'none');
    assert.equal(parseGawkerLook('no'), null);
    assert.match(GAWKER_PROMPT('dwarfism'), /simply liking short people/);
    assert.match(GAWKER_PROMPT('disability'), /devotee/);
  });
  it('finds contact info in OCR text, including a number wrapped over two lines', () => {
    const kinds = (t: string) => contactIn(t).map((m) => m.kind);
    assert.deepEqual(kinds('Text me 555-123-\n4567'), ['phone']);
    assert.ok(kinds('snap: jenny_b').includes('handle'));
    assert.ok(kinds('me at jen@mail.com').includes('email'));
    assert.deepEqual(kinds('Sunset at the lake'), []);
    // angled overlay text as the reader returns it: digits read as letters, the edge cutting words off
    assert.deepEqual(contactIn('(5S5) 0l0-4624\nt me if your DTfu'), [{ kind: 'phone', text: '(555) 010-4624' }]);
    assert.deepEqual(kinds('(555) 010-46'), ['phone']);
  });
});

describe('HTTP API', () => {
  let server: Server;
  let base = '';
  const store = new MemoryStore();
  const ADMIN = 'admin-test-key-0123456789';
  let appKey = '';
  const logs: string[] = [];

  before(async () => {
    server = createServer(createHandler({ store, engines, adminKey: ADMIN, log: (l) => logs.push(l) }));
    await new Promise<void>((r) => server.listen(0, r));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    await store.saveCaller({ id: 'whatbox-dating', name: 'WhatBox dating sites', keyHint: 'test', billable: false, rateCents: 0, perMinute: 600, enabled: true, createdAt: new Date().toISOString() }, hashKey('wbai_platform'));
  });
  after(() => server.close());

  const check = (key: string, body: Buffer, q = '') => fetch(`${base}/v1/photos/check${q}`, { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'image/jpeg' }, body: new Uint8Array(body) });
  const admin = (path: string, init: RequestInit = {}) => fetch(base + path, { ...init, headers: { Authorization: 'Bearer ' + ADMIN, 'Content-Type': 'application/json' } });

  it('refuses calls without a valid key', async () => {
    assert.equal((await check('', await solid(0, 0, 255))).status, 401);
    assert.equal((await check('wbai_nope', await solid(0, 0, 255))).status, 401);
    assert.equal((await admin('/v1/admin/callers', { headers: {} })).status, 200);
    assert.equal((await fetch(base + '/v1/admin/callers', { headers: { Authorization: 'Bearer wrong' } })).status, 401);
  });

  it('adds a caller and shows its key once', async () => {
    const r = await admin('/v1/admin/callers', { method: 'POST', body: JSON.stringify({ name: 'Other WhatBox app', billable: false }) });
    assert.equal(r.status, 201);
    const j = await r.json() as { caller: { id: string; billable: boolean; keyHint: string }; key: string };
    assert.equal(j.caller.id, 'other-whatbox-app');
    assert.equal(j.caller.billable, false);
    assert.ok(j.key.startsWith('wbai_') && j.key.endsWith(j.caller.keyHint));
    appKey = j.key;
    const list = await (await admin('/v1/admin/callers')).json() as { callers: Record<string, unknown>[] };
    assert.ok(!JSON.stringify(list).includes(appKey), 'keys are never listed');
  });

  it('rates photos and finds contact info', async () => {
    text = '';
    let j = await (await check(appKey, await solid(0, 0, 255))).json() as { rating: string; contact: { found: boolean } };
    assert.equal(j.rating, 'safe');
    assert.equal(j.contact.found, false);
    j = await (await check(appKey, await solid(255, 0, 0))).json() as typeof j;
    assert.equal(j.rating, 'explicit');
    j = await (await check(appKey, await solid(255, 140, 0))).json() as typeof j;
    assert.equal(j.rating, 'suggestive');
    try {
      text = 'Call me\n555 123 4567';
      const k = await (await check(appKey, await solid(0, 0, 255))).json() as { contact: { found: boolean; kinds: string[] } };
      assert.equal(k.contact.found, true);
      assert.deepEqual(k.contact.kinds, ['phone']);
    } finally { text = ''; }
  });

  it('reports sexual solicitation written on the photo, separately from contact info', async () => {
    type R = { contact: { found: boolean; kinds: string[] }; sexualText: { checked: boolean; found: boolean; labels: string[] } };
    try {
      text = '(555) 010-4624\nt me if your DTfu';
      const j = await (await check(appKey, await solid(0, 0, 255))).json() as R;
      assert.deepEqual(j.contact.kinds, ['phone']);
      assert.deepEqual(j.sexualText, { checked: true, found: true, labels: ['DTF'] });
      assert.ok(!JSON.stringify(j).includes('t me if'), 'the text read off the photo is never sent back');
      text = 'Herpes support group picnic, no hookups';
      const k = await (await check(appKey, await solid(0, 0, 255))).json() as R;
      assert.deepEqual(k.sexualText, { checked: true, found: false, labels: [] });
      const a = await (await check(appKey, await solid(0, 0, 255), '?checks=adult')).json() as R;
      assert.equal(a.sexualText.checked, false, 'runs with the contact check');
    } finally { text = ''; }
  });

  it('reports bad words and a social app screenshot or hashtag on the photo, as labels only', async () => {
    type R = { contact: { found: boolean }; profanity: { checked: boolean; found: boolean; labels: string[] }; socialApp: { checked: boolean; found: boolean; apps: string[]; cues: string[] } };
    try {
      text = '8:14 AM\n5G 93%\nFUCK\nWHAT PEOPLE SAY\n#FREEDASTAR100\nStories\nSend To';
      const j = await (await check(appKey, await solid(0, 0, 255))).json() as R;
      assert.deepEqual(j.profanity, { checked: true, found: true, labels: ['f-word'] });
      assert.deepEqual(j.socialApp, { checked: true, found: true, apps: ['Snapchat'], cues: ['Snapchat screen', 'hashtag', 'phone screenshot'] });
      assert.ok(!JSON.stringify(j).includes('FREEDASTAR'), 'the text read off the photo is never sent back');
      text = 'Happy 40th Birthday';
      const k = await (await check(appKey, await solid(0, 0, 255))).json() as R;
      assert.equal(k.profanity.found, false);
      assert.equal(k.socialApp.found, false);
    } finally { text = ''; }
  });

  it('looks for short stature only when asked', async () => {
    type R = { stature: { checked: boolean; view: string; score: number; cues: string[] } };
    let j = await (await check(appKey, await solid(0, 0, 255))).json() as R;
    assert.equal(j.stature.checked, false); // not asked: other callers see no change
    j = await (await check(appKey, await solid(0, 0, 255), '?checks=stature')).json() as R;
    assert.deepEqual(j.stature, { checked: true, view: 'full', score: 0.05, cues: ['long legs for torso'] });
    j = await (await check(appKey, await solid(255, 255, 0), '?checks=adult,stature')).json() as R;
    assert.equal(j.stature.checked, false); // the model declined: the rest still answers
  });

  it('scores professional-looking photos only when asked', async () => {
    type R = { rating: string; pro: { checked: boolean; score: number; cues: string[] } };
    let j = await (await check(appKey, await solid(0, 255, 0))).json() as R;
    assert.equal(j.pro.checked, false); // not asked: old callers see no change
    j = await (await check(appKey, await solid(0, 255, 0), '?checks=adult,contact,pro')).json() as R;
    assert.deepEqual(j.pro, { checked: true, score: 0.9, cues: ['studio lighting', 'backdrop'] });
    j = await (await check(appKey, await solid(0, 0, 255), '?checks=pro')).json() as R;
    assert.equal(j.pro.score, 0.1);
    // the model refusing doesn't fail the whole check
    const r = await check(appKey, await solid(255, 255, 0), '?checks=adult,contact,pro');
    assert.equal(r.status, 200);
    assert.equal(((await r.json()) as R).pro.checked, false);
  });

  it('decodes QR codes in photos', async () => {
    const qr = await QRCode.toBuffer('https://instagram.com/someone', { width: 400, margin: 4 });
    const j = await (await check(appKey, qr)).json() as { contact: { found: boolean; kinds: string[]; matches: { text: string }[] } };
    assert.equal(j.contact.found, true);
    assert.deepEqual(j.contact.kinds, ['qr']);
    assert.equal(j.contact.matches[0].text, 'https://instagram.com/someone');
  });

  it('rejects files that are not photos', async () => {
    const r = await check(appKey, Buffer.from('hello, not an image'));
    assert.equal(r.status, 415);
  });

  it('meters per caller and per account, and bills only billable callers', async () => {
    const img = await solid(0, 0, 255);
    await check('wbai_platform', img, '?account=site_afterh');
    await check('wbai_platform', img, '?account=site_afterh');
    await check('wbai_platform', img, '?account=site_hfriends');
    const r = await admin('/v1/admin/callers', { method: 'POST', body: JSON.stringify({ name: 'Acme Dating', rateCents: 0.5 }) });
    const acme = await r.json() as { key: string };
    for (let i = 0; i < 4; i++) await check(acme.key, img);

    const all = await (await admin('/v1/admin/callers')).json() as { callers: { id: string; checks: number; estimateCents: number; accounts: { account: string; checks: number }[] }[]; totalCents: number };
    const by = Object.fromEntries(all.callers.map((c) => [c.id, c]));
    assert.equal(by['whatbox-dating'].checks, 3);
    assert.deepEqual(by['whatbox-dating'].accounts.map((a) => [a.account, a.checks]), [['site_afterh', 2], ['site_hfriends', 1]]);
    assert.equal(by['whatbox-dating'].estimateCents, 0);
    assert.equal(by['other-whatbox-app'].estimateCents, 0);
    assert.equal(by['acme-dating'].checks, 4);
    assert.equal(by['acme-dating'].estimateCents, 2);
    assert.equal(all.totalCents, 2);

    const mine = await (await fetch(base + '/v1/usage', { headers: { Authorization: 'Bearer ' + acme.key } })).json() as { checks: number; estimateCents: number };
    assert.equal(mine.checks, 4);
    assert.equal(mine.estimateCents, 2);
  });

  it('turns a caller off and replaces keys', async () => {
    await admin('/v1/admin/callers/acme-dating', { method: 'PATCH', body: JSON.stringify({ enabled: false }) });
    const img = await solid(0, 0, 255);
    const list = await (await admin('/v1/admin/callers')).json() as { callers: { id: string }[] };
    assert.ok(list.callers.some((c) => c.id === 'acme-dating'));
    const old = appKey;
    const r = await (await admin('/v1/admin/callers/other-whatbox-app/key', { method: 'POST' })).json() as { key: string };
    assert.equal((await check(old, img)).status, 401);
    assert.equal((await check(r.key, img)).status, 200);
  });

  it('scores profile text and messages for gawker or fetish intent, and never logs the text', async () => {
    const t = (body: unknown) => fetch(`${base}/v1/text/check?account=datealittle`, { method: 'POST', headers: { Authorization: 'Bearer wbai_platform', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    type R = { gawker: { checked: boolean; score: number; category: string } };
    let j = await (await t({ text: 'Dating a midget is on my bucket list', niche: 'dwarfism' })).json() as R;
    assert.deepEqual([j.gawker.checked, j.gawker.score, j.gawker.category], [true, 0.92, 'fetish']);
    j = await (await t({ text: 'I love hiking and my dog', niche: 'disability' })).json() as R;
    assert.equal(j.gawker.score, 0.05);
    j = await (await t({ text: 'please refuse', niche: 'dwarfism' })).json() as R;
    assert.equal(j.gawker.checked, false);
    assert.equal((await t({ text: 'hi', niche: 'other' })).status, 400);
    assert.equal((await t({ niche: 'dwarfism' })).status, 400);
    assert.ok(!logs.some((l) => /bucket|hiking/i.test(l)));
  });

  it('checks any text for contact info, sexual wording, scam wording and usernames, without a niche', async () => {
    const t = (body: unknown) => fetch(`${base}/v1/text/check?account=pickmyfit`, { method: 'POST', headers: { Authorization: 'Bearer wbai_platform', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    type R = { flagged: boolean; contact: { found: boolean; kinds: string[]; matches: { text: string; start: number; end: number }[] }; sexualText: { found: boolean; labels: string[] }; scam: { found: boolean; labels: string[] }; name: { checked: boolean; found: boolean; sexual: string | null; contactKinds: string[] }; gawker: { checked: boolean } };
    const text = 'Love this jacket! Text me 555-867-5309 or snap me jessfit22, DTF tonight';
    let r = await t({ text });
    assert.equal(r.status, 200);
    let j = await r.json() as R;
    assert.equal(j.flagged, true);
    assert.ok(j.contact.kinds.includes('phone'));
    const m = j.contact.matches.find((x) => /867/.test(x.text))!;
    assert.equal(text.slice(m.start, m.end), m.text);
    assert.deepEqual(j.sexualText.labels.length > 0, true);
    assert.equal(j.gawker.checked, false);
    assert.equal(j.name.checked, false);

    j = await (await t({ text: 'Cute outfit for brunch, no hookups please', name: 'SunnyStyle' })).json() as R;
    assert.deepEqual([j.flagged, j.contact.found, j.sexualText.found, j.scam.found, j.name.found], [false, false, false, false, false]);

    j = await (await t({ name: '7in19YO' })).json() as R;
    assert.equal(j.name.sexual, 'penis size and age');
    assert.equal(j.flagged, true);

    j = await (await t({ text: 'Can you send me a steam gift card? I am stuck at the airport' })).json() as R;
    assert.ok(j.scam.labels.includes('gift cards'));

    assert.equal((await t({})).status, 400);
    assert.equal((await t({ name: 'x', niche: 'dwarfism' })).status, 400);
    // random check ids and timings ("chk_…867…", "867ms") are not member text
    const scrub = (l: string) => l.replace(/\b[a-z]+_[0-9a-f]{16}\b/g, '').replace(/\b\d+ms\b/g, '');
    assert.ok(!logs.some((l) => /jacket|867|jessfit|brunch|7in19|airport/i.test(scrub(l))));
  });

  it('never logs photo text', () => {
    assert.ok(logs.length > 0);
    // Match the photo text itself, not a bare "555", which random check ids (chk_<hex>) sometimes contain.
    assert.ok(!logs.some((l) => /555[ -]123|Call me|WhatsApp|instagram/i.test(l)));
  });
});
