// "See translation": Azure AI Translator for the translation itself, and a local detector (tinyld, runs in
// this process, nothing sent anywhere) to decide when to offer it. Microsoft doesn't keep the text it
// translates (Translator is "no trace" by default).
import { type LanguageDetector, normalizeLanguage, type Translator } from '@whatbox/core';
import { detectAll } from 'tinyld';
import { config } from './config';

const TIMEOUT_MS = 15_000;
// Translator's codes where they differ from ours (language.ts)
const AZURE_CODE: Record<string, string> = { zh: 'zh-Hans', tl: 'fil', no: 'nb' };

export class AzureTranslator implements Translator {
  async translate(text: string, to: string) {
    const url = `${config.translatorEndpoint}/translate?api-version=3.0&to=${encodeURIComponent(AZURE_CODE[to] ?? to)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Ocp-Apim-Subscription-Key': config.translatorKey,
        ...(config.translatorRegion ? { 'Ocp-Apim-Subscription-Region': config.translatorRegion } : {}),
      },
      body: JSON.stringify([{ Text: text }]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      // 429/403 on the free tier: the month's free characters are used up.
      const body = await res.text().catch(() => '');
      throw new Error(`Translator answered ${res.status} ${body.slice(0, 200)}`);
    }
    const r = (await res.json()) as { detectedLanguage?: { language: string }; translations: { text: string }[] }[];
    return { text: r[0]?.translations?.[0]?.text ?? text, from: normalizeLanguage(r[0]?.detectedLanguage?.language) ?? 'und' };
  }
}

/** Says a language only when it's fairly sure, and never when the text might well be English: a wrong
 *  "See translation" on English text is worse than a missing one. */
export const localDetector: LanguageDetector = {
  detect(text) {
    const all = detectAll(text);
    const top = all[0];
    if (!top) return null;
    const second = all[1]?.accuracy ?? 0;
    if (top.accuracy < second * 1.5) return null;
    const en = all.find((x) => x.lang === 'en');
    if (top.lang !== 'en' && en && en.accuracy >= top.accuracy * 0.5) return null;
    return normalizeLanguage(top.lang);
  },
};

export function createTranslation(): { translator?: Translator; languageDetector: LanguageDetector } {
  return { languageDetector: localDetector, translator: config.translatorKey ? new AzureTranslator() : undefined };
}
