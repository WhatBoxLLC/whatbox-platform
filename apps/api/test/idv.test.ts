import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHmac } from 'node:crypto';
import { DiditVerifier, sortedJson, StripeIdentityVerifier } from '../src/idv';
import type { Site } from '@whatbox/core';

const NOW = 1_780_000_000_000;
const site = { slug: 'afterh' } as Site;
const sign = (secret: string, s: string) => createHmac('sha256', secret).update(s).digest('hex');

test('Didit: creates a session with our reference and erases it', async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (init.method === 'POST') return new Response(JSON.stringify({ session_id: 'sess_1', url: 'https://verify.didit.me/session/abc' }), { status: 201 });
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch;
  const d = new DiditVerifier({ apiKey: 'k', workflowId: 'wf', webhookSecret: 's' }, fetchFn, () => NOW);
  const r = await d.start(site, { ref: 'afterh.m_1', returnUrl: 'https://app.afterh.com/me' });
  assert.deepEqual(r, { url: 'https://verify.didit.me/session/abc', sessionRef: 'sess_1' });
  assert.equal(calls[0].url, 'https://verification.didit.me/v3/session/');
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), { workflow_id: 'wf', vendor_data: 'afterh.m_1', callback: 'https://app.afterh.com/me' });
  assert.equal((calls[0].init.headers as Record<string, string>)['x-api-key'], 'k');
  await d.erase('sess_1');
  assert.equal(calls[1].url, 'https://verification.didit.me/v3/session/sess_1/delete/');
  assert.equal(calls[1].init.method, 'DELETE');
});

test('Didit: only signed, fresh webhooks count; the result keeps the birth year and document for hashing', async () => {
  const d = new DiditVerifier({ apiKey: 'k', workflowId: 'wf', webhookSecret: 'whsec' }, fetch, () => NOW);
  const body = {
    event_id: 'ev1', webhook_type: 'status.updated', session_id: 'sess_1', status: 'Approved', vendor_data: 'afterh.m_1', timestamp: NOW / 1000,
    decision: { id_verification: { date_of_birth: '1984-05-02', document_number: 'D123', issuing_state: 'USA', document_type: 'Driving License', first_name: 'José' } },
  };
  const raw = JSON.stringify(body);
  const ts = String(NOW / 1000);
  const good = await d.parseWebhook({ 'x-timestamp': ts, 'x-signature': sign('whsec', raw) }, body, raw);
  assert.equal(good?.outcome, 'verified');
  assert.equal(good?.birthYear, 1984);
  assert.equal(good?.documentKey, 'USA:Driving License:D123');
  assert.equal(good?.ref, 'afterh.m_1');
  // The sorted-JSON signature works when the raw body isn't available
  const v2 = await d.parseWebhook({ 'x-timestamp': ts, 'x-signature-v2': sign('whsec', sortedJson(body)) }, body, '');
  assert.equal(v2?.outcome, 'verified');
  assert.equal(await d.parseWebhook({ 'x-timestamp': ts, 'x-signature': sign('wrong', raw) }, body, raw), null);
  assert.equal(await d.parseWebhook({ 'x-timestamp': String(NOW / 1000 - 900), 'x-signature': sign('whsec', raw) }, body, raw), null, 'stale');
  const review = { ...body, status: 'In Review', decision: undefined };
  const rr = JSON.stringify(review);
  const r2 = await d.parseWebhook({ 'x-timestamp': ts, 'x-signature': sign('whsec', rr) }, review, rr);
  assert.equal(r2?.outcome, 'review');
  assert.equal(r2?.birthYear, undefined);
});

test('Stripe Identity: signature over timestamp and raw body; failed checks are declines', async () => {
  const s = new StripeIdentityVerifier({ secretKey: 'rk', webhookSecret: 'whsec_x' }, fetch, () => NOW);
  const ev = { id: 'evt_1', type: 'identity.verification_session.requires_input', data: { object: { id: 'vs_1', metadata: { ref: 'afterh.m_2' }, last_error: { code: 'selfie_face_mismatch' } } } };
  const raw = JSON.stringify(ev);
  const t = NOW / 1000;
  const r = await s.parseWebhook({ 'stripe-signature': `t=${t},v1=${sign('whsec_x', `${t}.${raw}`)}` }, ev, raw);
  assert.deepEqual(r, { sessionRef: 'vs_1', ref: 'afterh.m_2', outcome: 'declined', eventId: 'evt_1' });
  assert.equal(await s.parseWebhook({ 'stripe-signature': `t=${t},v1=${sign('nope', `${t}.${raw}`)}` }, ev, raw), null);
  const retry = { ...ev, data: { object: { ...ev.data.object, last_error: { code: 'document_unreadable' } } } };
  const rr = JSON.stringify(retry);
  assert.equal((await s.parseWebhook({ 'stripe-signature': `t=${t},v1=${sign('whsec_x', `${t}.${rr}`)}` }, retry, rr))?.outcome, 'open');
});
