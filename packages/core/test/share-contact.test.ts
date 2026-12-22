import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHttpMemberApi, createLocalMemberApi, createMemoryPlatform, wantsPush, type MemberEvent } from '../src/index';

async function setup() {
  const mp = await createMemoryPlatform();
  const member = async (name: string, gender: 'man' | 'woman') => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', `${name.toLowerCase()}@example.com`);
    api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
    await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: name, birthYear: 1985, gender, seeking: [gender === 'man' ? 'woman' : 'man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  return { ann: await member('AnnShare', 'woman'), bob: await member('BobShare', 'man') };
}

test('contact info shows only while both share, and the other person hears about each change at once', async () => {
  const { ann, bob } = await setup();
  const heard: MemberEvent[] = [];
  let opened = 0;
  const off = bob.api.subscribe((ev) => heard.push(ev), () => opened++);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(opened, 1);
  await bob.api.send(ann.id, 'Call me at 214-555-0199');
  const annSees = async () => (await ann.api.conversation(bob.id)).messages[0].body;

  await ann.api.shareContact(bob.id);
  await ann.api.shareContact(bob.id); // a second tap changes nothing
  assert.deepEqual(heard, [{ type: 'contact', fromId: ann.id, shared: true }]);
  assert.deepEqual((await bob.api.conversation(ann.id)).contactShared, { me: false, them: true });
  assert.doesNotMatch(await annSees(), /0199/, 'one side is not enough');
  await bob.api.shareContact(ann.id);
  assert.match(await annSees(), /214-555-0199/);

  const after = await ann.api.stopSharingContact(bob.id);
  assert.deepEqual(after.contactShared, { me: false, them: true }, 'only my own side is taken back');
  assert.doesNotMatch(await annSees(), /0199/);
  await ann.api.stopSharingContact(bob.id);
  assert.deepEqual(heard.slice(1), [{ type: 'contact', fromId: ann.id, shared: false }]);
  assert.equal(wantsPush(undefined, heard[0]), false, 'never a phone notification');
  off();
});

test('the live stream says when it opens, and again after it drops, so missed messages get loaded', async () => {
  const made: any[] = [];
  class FakeXhr {
    status = 0; responseText = ''; onprogress: any; onerror: any; onload: any; onabort: any;
    constructor() { made.push(this); }
    open() {} setRequestHeader() {} send() {} abort() {}
    data(s: string) { this.status = 200; this.responseText += s; this.onprogress(); }
  }
  const g = globalThis as any;
  const before = g.XMLHttpRequest;
  g.XMLHttpRequest = FakeXhr;
  try {
    const api = createHttpMemberApi('http://api.test', 'afterh', 'ios');
    api.setToken('afterh.t');
    let opened = 0;
    const got: MemberEvent[] = [];
    const off = api.subscribe((ev) => got.push(ev), () => opened++);
    made[0].data(': connected\n\n');
    made[0].data(': hb\n\n');
    assert.equal(opened, 1, 'once per connection');
    made[0].onerror();
    await new Promise((r) => setTimeout(r, 1100));
    assert.equal(made.length, 2);
    made[1].data(': connected\n\n');
    made[1].data('data: {"type":"message","fromId":"m1"}\n\n');
    assert.equal(opened, 2);
    assert.deepEqual(got, [{ type: 'message', fromId: 'm1' }]);
    off();
  } finally { g.XMLHttpRequest = before; }
});
