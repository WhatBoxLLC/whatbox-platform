import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL } from '../src/index';

const SITE = 'site_afterh';

async function setup() {
  const mp = await createMemoryPlatform();
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const member = async (name: string, gender: 'man' | 'woman') => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', `${name.toLowerCase()}@example.com`);
    api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
    await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: name, birthYear: 1985, gender, seeking: [gender === 'man' ? 'woman' : 'man'], postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  return { admin, ann: await member('AnnDel', 'woman'), bob: await member('BobDel', 'man') };
}

test('deleting a conversation clears my inbox only; the other person and admins keep it', async () => {
  const { admin, ann, bob } = await setup();
  await bob.api.send(ann.id, 'Hi Ann, nice to meet you here.');
  await ann.api.send(bob.id, 'Hi Bob, thanks for writing.');
  await bob.api.send(ann.id, 'How was your weekend?');
  assert.equal(await ann.api.unreadCount(), 1);
  const id = (await ann.api.conversation(bob.id)).messages[0].id;
  await bob.api.send(ann.id, 'Are you still there?');

  assert.deepEqual(await ann.api.deleteConversation(bob.id), { ok: true });
  assert.equal((await ann.api.conversations()).length, 0);
  assert.equal(await ann.api.unreadCount(), 0);
  assert.equal((await ann.api.conversation(bob.id)).messages.length, 0);
  assert.equal((await ann.api.home()).stats.messagesTotal, 0, 'the count matches the inbox');
  await assert.rejects(ann.api.translate({ messageId: id }), /not found/i);

  // Bob sees everything, isn't told, and gets no "Read" on the message Ann deleted unread.
  const bobs = await bob.api.conversation(ann.id);
  assert.equal(bobs.messages.length, 4);
  assert.equal(bobs.messages.at(-1)!.readAt, undefined);
  assert.doesNotMatch(JSON.stringify(bobs) + JSON.stringify(await bob.api.conversations()), /deleted/i);

  // Admins still have the history, marked.
  const row = (await admin.memberConversations(SITE, ann.id)).find((r) => r.otherId === bob.id)!;
  assert.equal(row.deleted, true);
  assert.equal((await admin.memberConversations(SITE, bob.id)).find((r) => r.otherId === ann.id)!.deleted, undefined);
  const log = await admin.memberConversation(SITE, ann.id, bob.id);
  assert.equal(log.length, 4);
  assert.ok(log.every((m) => m.deletedBy?.join() === ann.id));

  // A new message starts a fresh conversation without the old ones.
  await bob.api.send(ann.id, 'Hope all is well.');
  assert.equal(await ann.api.unreadCount(), 1);
  assert.deepEqual((await ann.api.conversation(bob.id)).messages.map((m) => m.body), ['Hope all is well.']);
  assert.equal((await admin.memberConversations(SITE, ann.id)).find((r) => r.otherId === bob.id)!.deleted, undefined);

  // Both sides can delete, each for themselves.
  await bob.api.deleteConversation(ann.id);
  assert.equal((await bob.api.conversations()).length, 0);
  assert.equal((await ann.api.conversations()).length, 1);
});

test('a held message released after the conversation was deleted still arrives', async () => {
  const { admin, ann, bob } = await setup();
  await ann.api.send(bob.id, 'Hello Bob, lovely photos.');
  await bob.api.send(ann.id, 'Please send me a gift card, I need money for a plane ticket.');
  await ann.api.deleteConversation(bob.id);
  const item = (await admin.moderation(SITE, 'pending')).find((i) => i.kind === 'message' && i.memberId === bob.id)!;
  assert.ok(item, 'the message was held');
  await admin.decide(SITE, item.id, 'approve');
  assert.equal((await ann.api.conversation(bob.id)).messages.length, 1);
});
