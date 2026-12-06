import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoryPlatform, inactiveKeep, type MemorySiteRepo } from '../src/index';

test('inactiveKeep: states dwarfism or short stature and is 5\'6" or shorter', async () => {
  const mp = await createMemoryPlatform();
  const dal = await mp.platform.resolveSite('datealittle');
  const afterh = await mp.platform.resolveSite('afterh');
  assert.equal(inactiveKeep(dal, { fields: { stature: 'Little person', height: 120 } }), 'short');
  assert.equal(inactiveKeep(dal, { fields: { stature: 'Short stature', height: 168 } }), 'short', '168 cm shows as 5\'6"');
  assert.equal(inactiveKeep(dal, { fields: { stature: 'Short stature', height: 170 } }), null, '5\'7"');
  assert.equal(inactiveKeep(dal, { fields: { stature: 'Average height', dwarfism_type: 'Achondroplasia', height: 130 } }), 'short');
  assert.equal(inactiveKeep(dal, { fields: { stature: 'Average height', dwarfism_type: 'Not sure / no diagnosis', height: 130 } }), null);
  assert.equal(inactiveKeep(dal, { fields: { stature: 'Average height', height: 150 } }), null);
  assert.equal(inactiveKeep(dal, { fields: { stature: 'Little person' } }), 'short_no_height');
  assert.equal(inactiveKeep(afterh, { fields: { stature: 'Little person', height: 120 } }), null, 'no exception on other sites');
});

test('inactive members come off DateALittle; the exception, paid, suspended and recent members stay; their queue items close', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('datealittle');
  const repo = mp.sites.get('site_datealittle') as MemorySiteRepo;
  const active = repo.d.members.filter((m) => m.status === 'active');
  assert.ok(active.length >= 6);
  const [old, short, paid, suspended, noHeight, recent] = active;
  const others = active.slice(6);
  for (const m of others) m.lastActiveAt = new Date().toISOString();
  const long = '2022-01-01T00:00:00Z';
  for (const m of [old, short, paid, suspended, noHeight]) { m.lastActiveAt = long; m.tier = 'free'; }
  old.fields = { ...old.fields, stature: 'Average height', height: 180 }; delete old.fields.dwarfism_type;
  short.fields = { ...short.fields, stature: 'Little person', height: 125 };
  paid.fields = { ...paid.fields, stature: 'Average height', height: 180 }; paid.tier = 'paid';
  suspended.status = 'suspended';
  noHeight.fields = { ...noHeight.fields, stature: 'Short stature' }; delete noHeight.fields.height;
  recent.lastActiveAt = new Date().toISOString();
  repo.d.moderation.push({ id: 'mod_x1', kind: 'photo', status: 'pending', memberId: old.id, refId: 'ph_x', reasons: [], createdAt: long } as any);

  const dry = await mp.platform.removeInactiveMembers(site, { dryRun: true, months: 24 });
  assert.equal(dry.members['would be removed'], 1);
  assert.equal(dry.members['kept: states dwarfism or short stature, 5\'6" or shorter'], 1);
  assert.equal(dry.members['kept: paid or VIP member'], 1);
  assert.equal(dry.members['kept: states dwarfism or short stature, no height'], 1);
  assert.equal(dry.members['inactive but suspended (left suspended)'], 1);
  assert.equal(dry.queueItems['would close: total'], 1);
  assert.equal((await repo.getMember(old.id))!.status, 'active', 'dry run changes nothing');

  const done = await mp.platform.removeInactiveMembers(site, { dryRun: false, months: 24, removeNoHeight: true });
  assert.equal(done.members.removed, 2);
  const gone = (await repo.getMember(old.id))!;
  assert.equal(gone.status, 'deleted'); assert.equal(gone.deletedReason, 'inactive');
  assert.equal((await repo.getMember(noHeight.id))!.status, 'deleted');
  for (const m of [short, paid, recent]) assert.equal((await repo.getMember(m.id))!.status, 'active');
  assert.equal((await repo.getMember(suspended.id))!.status, 'suspended');
  assert.equal(repo.d.moderation.find((i) => i.id === 'mod_x1')!.status, 'rejected');
});

test('HFriends: inactive members are kept only when they select a disability', async () => {
  const mp = await createMemoryPlatform();
  const hf = await mp.platform.resolveSite('hfriends');
  assert.equal(inactiveKeep(hf, { fields: { accessibility: ['Wheelchair user'] } }), 'disability');
  assert.equal(inactiveKeep(hf, { fields: { accessibility: ['Other'] } }), 'disability');
  assert.equal(inactiveKeep(hf, { fields: { accessibility: ['No disability'] } }), null);
  assert.equal(inactiveKeep(hf, { fields: { accessibility: ['Prefer not to say'] } }), null);
  assert.equal(inactiveKeep(hf, { fields: {} }), null);
  const eight = ['Wheelchair user', 'Uses a mobility aid', 'Other physical disability', 'Limb difference or amputee', 'Deaf or hard of hearing', 'Blind or low vision', 'Speech or communication', 'Neurodivergent'];
  assert.equal(inactiveKeep(hf, { fields: { accessibility: eight } }), null, 'ticked 8+ boxes: gawker pattern');
  assert.equal(inactiveKeep(hf, { fields: { accessibility: eight.slice(0, 7) } }), 'disability');
  assert.equal(inactiveKeep(hf, { fields: { accessibility: ['No disability', 'Wheelchair user'] } }), null);

  const repo = mp.sites.get('site_hfriends') as MemorySiteRepo;
  const active = repo.d.members.filter((m) => m.status === 'active');
  for (const m of active) { m.lastActiveAt = new Date().toISOString(); m.tier = 'free'; }
  const [has, none, nothing] = active;
  for (const m of [has, none, nothing]) m.lastActiveAt = '2022-01-01T00:00:00Z';
  has.fields = { ...has.fields, accessibility: ['Blind or low vision'] };
  none.fields = { ...none.fields, accessibility: ['No disability'] };
  delete nothing.fields.accessibility;
  const r = await mp.platform.removeInactiveMembers(hf, { dryRun: false, months: 24 });
  assert.equal(r.members.removed, 2);
  assert.equal(r.members['kept: selects a disability'], 1);
  assert.equal(r.members['of those removed: said no disability'], 1);
  assert.equal(r.members['of those removed: selected nothing'], 1);
  assert.equal((await repo.getMember(has.id))!.status, 'active');
  assert.equal((await repo.getMember(none.id))!.status, 'deleted');
});
