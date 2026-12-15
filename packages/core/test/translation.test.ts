import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkLanguages, createLocalAdminApi, createLocalMemberApi, createMemoryPlatform, DEMO_OWNER_EMAIL, memberLanguages, offerTranslation, simpleDetector,
  type Translator,
} from '../src/index';

const SPANISH = 'Soy una mujer tranquila y alegre. Me gusta cocinar con mi familia y caminar por las montañas los fines de semana.';
const ENGLISH = "I'm a calm and happy woman. I love to cook with my family and walk in the mountains on the weekends.";

test('languages: one or two from the list, main first; nobody chose means English', () => {
  assert.deepEqual(checkLanguages(['es', 'en']), ['es', 'en']);
  assert.deepEqual(checkLanguages(['fil', 'nb']), ['tl', 'no'], 'other codes fold into ours');
  assert.deepEqual(checkLanguages(['en', 'en']), ['en']);
  assert.throws(() => checkLanguages([]));
  assert.throws(() => checkLanguages(['en', 'es', 'fr']));
  assert.throws(() => checkLanguages(['xx']));
  assert.deepEqual(memberLanguages({}), ['en']);
});

test('offer: only text in a language the reader does not read, and never short text', () => {
  assert.equal(offerTranslation(simpleDetector, SPANISH, ['en']), 'es');
  assert.equal(offerTranslation(simpleDetector, SPANISH, ['en', 'es']), undefined, 'reads Spanish too');
  assert.equal(offerTranslation(simpleDetector, ENGLISH, ['en']), undefined);
  assert.equal(offerTranslation(simpleDetector, ENGLISH, ['es']), 'en', 'a Spanish reader is offered English text');
  assert.equal(offerTranslation(simpleDetector, 'Hola amigo', ['en']), undefined, 'too short');
  assert.equal(offerTranslation(simpleDetector, '我是一个诚实的人，喜欢旅行和音乐，也喜欢和朋友一起做饭', ['en']), 'zh');
});

test('end to end: links, translations for the reader only, cache, privacy and admin view', async () => {
  const calls: { text: string; to: string }[] = [];
  const translator: Translator = { async translate(text, to) { calls.push({ text, to }); return { text: `EN(${text.length})`, from: 'es' }; } };
  const mp = await createMemoryPlatform({ translator });
  const site = await mp.platform.resolveSite('afterh');
  const repo = mp.sites.get(site.id)!;
  const join = async (email: string, name: string, gender: 'man' | 'woman', languages?: string[]) => {
    const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
    const s = await api.startVerification('email', email);
    api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
    const me = await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: name, birthYear: 1988, gender, seeking: [gender === 'man' ? 'woman' : 'man'], postal: '80202', fields: { hsv_status: ['HSV-1'] }, ...(languages ? { languages } : {}) });
    await api.setTier('vip');
    return { api, id: me.member.id };
  };
  const ana = await join('ana@example.com', 'Ana', 'woman', ['es']);
  await ana.api.updateMe({ about: SPANISH });
  const bob = await join('bob@example.com', 'Bob', 'man');
  const lucia = await join('lucia@example.com', 'Lucia', 'man', ['en', 'es']);

  const seen = await bob.api.profile(ana.id);
  assert.equal(seen.aboutLang, 'es', 'Bob reads English only');
  assert.equal(seen.about, SPANISH, 'the profile itself is unchanged');
  assert.equal((await lucia.api.profile(ana.id)).aboutLang, undefined, 'reads Spanish');
  assert.equal((await ana.api.previewProfile()).aboutLang, undefined, 'her own preview');
  // Discover cards offer it on the About me excerpt too.
  const card = (await bob.api.discover()).find((c) => c.id === ana.id);
  assert.ok(card, 'Ana is in Bob\'s Discover stack');
  assert.equal(card!.aboutLang, 'es');
  assert.equal((await lucia.api.discover()).find((c) => c.id === ana.id)?.aboutLang, undefined, 'reads Spanish');

  const tr = await bob.api.translate({ memberId: ana.id, field: 'about' });
  assert.deepEqual(tr, { text: `EN(${SPANISH.length})`, from: 'es', fromName: 'Spanish', to: 'en', toName: 'English' });
  await bob.api.translate({ memberId: ana.id, field: 'about' });
  assert.equal(calls.length, 1, 'translated once, then from the cache');
  assert.equal((await repo.getMember(ana.id))!.about, SPANISH, 'stored text never changes');
  await assert.rejects(bob.api.translate({ memberId: ana.id, field: 'hsv_status' }), /Nothing to translate/, 'only text answers');

  // Messages: Ana writes Bob in Spanish; Bob is offered a translation, Ana (the writer) is not.
  await ana.api.send(bob.id, SPANISH + ' ¿Cómo estás?');
  const conv = await bob.api.conversation(ana.id);
  const msg = conv.messages.find((m) => !m.fromMe)!;
  assert.equal(msg.lang, 'es');
  assert.equal((await ana.api.conversation(bob.id)).messages[0].lang, undefined, 'own message');
  assert.match((await bob.api.translate({ messageId: msg.id })).text, /^EN\(/);
  await assert.rejects(lucia.api.translate({ messageId: msg.id }), /not found/i, "someone else's message");

  // Admins read in English and see the same links on the profile and messages.
  const admin = createLocalAdminApi(mp.platform);
  const st = await admin.start(DEMO_OWNER_EMAIL);
  admin.setToken((await admin.verify(st.challengeId, st.devCode!)).token);
  const view = await admin.memberProfile(site.id, ana.id);
  assert.equal(view.aboutLang, 'es');
  assert.equal(view.profile.aboutLang, 'es');
  const rows = await admin.memberConversation(site.id, ana.id, bob.id);
  assert.equal(rows[0].lang, 'es');
  assert.match((await admin.translate(site.id, { messageId: rows[0].id })).text, /^EN\(/);

  // Erasing the writer erases their cached translations.
  await repo.deleteMember(ana.id);
  assert.equal(repo.snapshot().translations?.length ?? 0, 0);
});

test('no translation service: no links anywhere', async () => {
  const mp = await createMemoryPlatform();
  const site = await mp.platform.resolveSite('afterh');
  const rosa = (await mp.sites.get(site.id)!.listAllMembers(500, 0)).rows.find((m) => m.displayName === 'Carla')!;
  assert.deepEqual(rosa.languages, ['es', 'en'], 'the demo member who writes in Spanish');
  const api = createLocalMemberApi(mp.platform, 'afterh', 'web');
  const s = await api.startVerification('email', 'x@example.com');
  api.setToken((await api.verify(s.challengeId, s.devCode!)).token);
  await api.updateMe({ about: "Easygoing, kind and always up for a good chat.", displayName: 'Xan', birthYear: 1985, gender: 'man', seeking: ['woman'], postal: '80202', fields: { hsv_status: ['HSV-1'] } });
  assert.equal((await api.profile(rosa.id)).aboutLang, undefined);
  await assert.rejects(api.translate({ memberId: rosa.id, field: 'about' }), /isn't available/);
});
