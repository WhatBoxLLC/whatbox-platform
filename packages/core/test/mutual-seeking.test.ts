import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalMemberApi, createMemoryPlatform, seeksBack } from '../src/index';
import type { Gender } from '../src/index';

// Cyn's feedback (Dec 16 2026): a woman seeking women was shown women who only want men.
async function setup() {
  const mp = await createMemoryPlatform();
  const join = async (email: string, name: string, gender: Gender, seeking: Gender[]) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
    await api.updateMe({ about: 'Easygoing, kind and always up for a good chat.', displayName: name, birthYear: 1985, gender, seeking, postal: '80202', fields: { hsv_status: ['HSV-2'] } });
    return { api, id: (await api.me()).member.id };
  };
  return { join };
}

test('seeksBack: they must want the viewer’s gender; nothing saved counts as open', () => {
  assert.ok(seeksBack({ seeking: ['woman'] }, { gender: 'woman' }));
  assert.ok(!seeksBack({ seeking: ['man'] }, { gender: 'woman' }));
  assert.ok(seeksBack({ seeking: [] }, { gender: 'woman' }));
});

test('Browse and Discover only show people who want to meet someone like me too', async () => {
  const { join } = await setup();
  const cyn = await join('cyn.mutual@example.com', 'Cyn', 'woman', ['woman']);
  const straight = await join('sue.mutual@example.com', 'Sue', 'woman', ['man']);
  const lesbian = await join('lee.mutual@example.com', 'Lee', 'woman', ['woman']);
  const bi = await join('bea.mutual@example.com', 'Bea', 'woman', ['man', 'woman']);

  const browse = (await cyn.api.search({ withinMiles: null, ageMin: 18, ageMax: 99, pageSize: 48 })).people.map((p) => p.id);
  assert.ok(browse.includes(lesbian.id));
  assert.ok(browse.includes(bi.id));
  assert.ok(!browse.includes(straight.id), 'a woman who only wants men is not shown to a woman');

  const discover = (await cyn.api.discover()).map((c) => c.id);
  assert.ok(!discover.includes(straight.id));
  assert.ok(discover.includes(lesbian.id));

  // And the other way round: a man who wants women doesn't see Lee (women only), but does see Bea.
  const max = await join('max.mutual@example.com', 'Max', 'man', ['woman']);
  const maxSees = (await max.api.search({ withinMiles: null, ageMin: 18, ageMax: 99, pageSize: 48 })).people.map((p) => p.id);
  assert.ok(!maxSees.includes(lesbian.id));
  assert.ok(maxSees.includes(bi.id));
});

test('Discover stays two-way even when "who I want to meet" is only preferred', async () => {
  const { join } = await setup();
  const ann = await join('ann.mutual@example.com', 'Ann', 'woman', ['woman']);
  await ann.api.updateMe({ strict: { seeking: false } });
  const straight = await join('sam.mutual@example.com', 'Sam', 'man', ['woman', 'nonbinary']);
  const gay = await join('gus.mutual@example.com', 'Gus', 'man', ['man']);
  const ids = (await ann.api.discover()).map((c) => c.id);
  assert.ok(ids.includes(straight.id), 'stretched to a man who wants women');
  assert.ok(!ids.includes(gay.id), 'never a man who only wants men');
});
