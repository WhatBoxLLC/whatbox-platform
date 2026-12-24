// Saving My profile (Dec 24 2026): the form sends every answer, so one outdated answer the member didn't touch used to
// refuse the whole save ("I can't save my profile when I update my age range or body type").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHttpMemberApi, createLocalMemberApi, createMemoryPlatform, type Member } from '../src';

async function setup() {
  const mp = await createMemoryPlatform();
  const p = mp.platform as any;
  const site = await p.resolveSite('afterh');
  const repo = await p.repo(site);
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const st = await api.startVerification('email', 'robin@example.com');
  api.setToken((await api.verify(st.challengeId, st.devCode!)).token);
  await api.updateMe({ displayName: 'Robin', birthYear: 1990, gender: 'woman', seeking: ['man'], postal: '80202', fields: { hsv_status: ['HSV-2'] }, about: 'Coffee first, then a long walk with the dog.' });
  const id = (await api.me()).member.id;
  const change = async (c: (m: Member) => void) => { const m = await repo.getMember(id); c(m); await repo.saveMember(m); };
  // What My profile sends: everything, with the member's edits on top.
  const saveForm = async (edit: { ageMin?: number; fields?: Member['fields'] }) => {
    const m = (await api.me()).member;
    return (await api.updateMe({ displayName: m.displayName, about: m.about, seeking: m.seeking, ageMin: edit.ageMin ?? m.ageMin, ageMax: m.ageMax, fields: { ...m.fields, ...edit.fields }, kind: m.kind ?? 'single', seekingCouples: [], ...(m.partner ? { partner: m.partner } : {}) })).member;
  };
  return { p, site, api, change, saveForm };
}

test('an outdated answer the member did not touch never blocks changing the age range or body type', async () => {
  const outdated: [string, (m: Member) => void][] = [
    ['a question the admin deleted', (m) => { m.fields.old_question = 'Yes'; }],
    ['a removed choice', (m) => { m.fields.drinking = 'Now and then'; }],
    ['a removed choice among several', (m) => { m.fields.interests = ['Hiking', 'Stamp collecting']; }],
    ['choices that no longer go together', (m) => { m.fields.hsv_status = ['HSV-2', 'None']; }],
    ['an old-site name with digits', (m) => { m.displayName = 'robin1984'; }],
    ['an old-site name over the limit', (m) => { m.displayName = 'robin from the old site 2nd'; }],
    ['a partner answer that is gone', (m) => { m.kind = 'couple'; m.partner = { gender: 'man', birthYear: 1988, fields: { smoking: 'Quit', old_question: 'Yes' } }; }],
  ];
  for (const [what, make] of outdated) {
    const { api, change, saveForm } = await setup();
    await change(make);
    const before = (await api.me()).member;
    const after = await saveForm({ ageMin: 33, fields: { body_type: 'Curvy' } }).catch((e) => assert.fail(`${what}: ${e.message}`));
    assert.equal(after.ageMin, 33, what);
    assert.deepEqual(after.fields, { ...before.fields, body_type: 'Curvy' }, what);
    assert.equal(after.displayName, before.displayName, what);
  }
});

test('changing a pick-several answer drops choices that no longer exist; made-up choices are still refused', async () => {
  const { change, saveForm } = await setup();
  await change((m) => { m.fields.interests = ['Hiking', 'Stamp collecting']; });
  // the removed choice isn't on screen, so it comes back with the new pick
  assert.deepEqual((await saveForm({ fields: { interests: ['Hiking', 'Stamp collecting', 'Travel'] } })).fields.interests, ['Hiking', 'Travel']);
  await assert.rejects(saveForm({ fields: { interests: ['Hiking', 'Made up'] } }), /Check the value for Interests/);
  await assert.rejects(saveForm({ fields: { body_type: 'Made up' } }), /Check the value for Body type/);
  await assert.rejects(saveForm({ fields: { made_up: 'x' } }), /Unknown field/);
});

test('over HTTP a cleared answer is sent as null, so it is really removed', async () => {
  const real = globalThis.fetch;
  let body: any;
  globalThis.fetch = (async (_u: string, init: { body: string }) => { body = JSON.parse(init.body); return new Response('{}'); }) as unknown as typeof fetch;
  try {
    await createHttpMemberApi('http://x', 'afterh', 'web').updateMe({ fields: { height: undefined, body_type: 'Curvy' } as unknown as Member['fields'], partner: { fields: { height: undefined } as unknown as Member['fields'] } });
  } finally { globalThis.fetch = real; }
  assert.deepEqual(body, { fields: { height: null, body_type: 'Curvy' }, partner: { fields: { height: null } } });
  const { change, saveForm } = await setup();
  await change((m) => { m.fields.height = 170; });
  assert.equal((await saveForm({ fields: { height: null } as unknown as Member['fields'] })).fields.height, undefined);
});

test('the profile-gaps report counts members with outdated answers, by question and without the answers', async () => {
  const { p, site, change } = await setup();
  const none = (await p.profileGapsReport(site)).outdated.members;
  await change((m) => { m.fields.drinking = 'Now and then'; m.fields.old_question = 'Yes'; });
  const { outdated } = await p.profileGapsReport(site);
  assert.equal(outdated.members, none + 1);
  assert.equal(outdated.byReason['Drinking: answer not accepted now'], 1);
  assert.equal(outdated.byReason['old_question: question removed'], 1);
});
