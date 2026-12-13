// "See translation": the local detector must not offer translations on English, and the Azure call must be well-formed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offerTranslation } from '@whatbox/core';
import { config } from '../src/config';
import { AzureTranslator, localDetector } from '../src/translate';

test('local detector: offers other languages, stays quiet on English (even plain lists and scam-style English)', () => {
  const offer = (t: string) => offerTranslation(localDetector, t, ['en']);
  assert.equal(offer('Hola, soy una mujer sencilla que busca un hombre serio para una relación estable.'), 'es');
  assert.equal(offer('Ich bin ein ehrlicher Mann und suche eine Frau für eine ernsthafte Beziehung.'), 'de');
  assert.equal(offer('我是一个诚实的人，喜欢旅行和音乐，也喜欢和朋友一起做饭'), 'zh');
  assert.equal(offer('Mahal kita, naghahanap ako ng seryosong relasyon at tapat na lalaki'), 'tl');
  for (const en of [
    "Hi, I'm a simple woman looking for a serious man for a stable relationship.",
    'Hiking fishing camping cooking movies music travel dogs',
    'I am a God fearing man, honest and caring, looking for my soulmate',
    'Love to laugh, love my dog, coffee addict.',
    'Am a widower, engineer on oil rig, looking for honest woman to spend rest of my life with',
  ]) assert.equal(offer(en), undefined, en);
});

test('Azure Translator request: key, region, target code, and the detected language comes back', async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const realFetch = globalThis.fetch;
  Object.assign(config, { translatorKey: 'k', translatorRegion: 'centralus' });
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return new Response(JSON.stringify([{ detectedLanguage: { language: 'es', score: 1 }, translations: [{ text: 'Hello', to: 'zh-Hans' }] }]), { status: 200 });
  }) as typeof fetch;
  try {
    const r = await new AzureTranslator().translate('Hola', 'zh');
    assert.deepEqual(r, { text: 'Hello', from: 'es' });
    assert.match(seen[0].url, /\/translate\?api-version=3\.0&to=zh-Hans$/);
    const h = seen[0].init.headers as Record<string, string>;
    assert.equal(h['Ocp-Apim-Subscription-Key'], 'k');
    assert.equal(h['Ocp-Apim-Subscription-Region'], 'centralus');
    assert.equal(seen[0].init.body, JSON.stringify([{ Text: 'Hola' }]));
  } finally { globalThis.fetch = realFetch; }
});
