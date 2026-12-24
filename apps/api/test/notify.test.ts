// Dec 24 2026. Azure's delivery reports never matched a code or announcement: the send returned before Azure had
// finished, so there was no result id yet and an empty message id was saved.
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { EmailClient } from '@azure/communication-email';
import type { Site } from '@whatbox/core';
import { AcsNotifier, operationId, parseDeliveryEvents } from '../src/notify';

test('a send Azure is still working on returns the message id its delivery report will carry', async () => {
  const id = '8540c0de-899f-5cce-acb5-3ec493af3800';
  const server = http.createServer((req, res) => {
    req.resume();
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    if (req.method === 'POST') res.writeHead(202, { 'content-type': 'application/json', 'operation-location': `${base}/emails/operations/${id}?api-version=2025-09-01` });
    else res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id, status: 'Running' }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const conn = `endpoint=http://127.0.0.1:${(server.address() as AddressInfo).port}/;accesskey=a2V5`;
    const n = new AcsNotifier(conn, { '*': 'DoNotReply@mail.example.com' }, {});
    Object.assign(n, { email: new EmailClient(conn, { allowInsecureConnection: true }) }); // plain http to the stand-in server
    const site = { id: 'site_afterh', slug: 'afterh', name: 'AfterH', domains: ['afterh.com'] } as unknown as Site;
    assert.deepEqual(await n.sendCode({ site, channel: 'email', target: 'x@example.com', code: '123456' }), { messageId: id });
    assert.equal((await n.send({ site, to: 'x@example.com', subject: 's', html: 'h', text: 't' })).messageId, id);
  } finally { server.close(); }
});

test('message ids and delivery reports are read from what Azure sends', () => {
  assert.equal(operationId('https://x.communication.azure.com/emails/operations/abc-1?api-version=1'), 'abc-1');
  assert.equal(operationId(undefined), '');
  const { reports } = parseDeliveryEvents([{ eventType: 'Microsoft.Communication.EmailDeliveryReportReceived', data: {
    messageId: 'abc-1', status: 'Failed', recipient: 'Someone@Example.com', deliveryStatusDetails: { statusMessage: '552 refused' } } }]);
  assert.deepEqual(reports, [{ messageId: 'abc-1', status: 'Failed', detail: '552 refused', domain: 'example.com' }]);
});
