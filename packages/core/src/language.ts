// Member languages and "See translation".
// Each member picks a main language (and optionally a second one). When a profile's About me, a long answer,
// or a message is written in neither of the viewer's languages, the viewer gets a small "See translation" link.
// Translating only changes what that viewer sees; the stored text, and every moderation and scam check, use the
// original words.
import { RuleError } from './rules';

/** Languages a member can choose. Codes are ISO 639-1 (tl = Filipino/Tagalog). */
export const LANGUAGES: { code: string; name: string; native: string }[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'pt', name: 'Portuguese', native: 'Português' },
  { code: 'it', name: 'Italian', native: 'Italiano' },
  { code: 'nl', name: 'Dutch', native: 'Nederlands' },
  { code: 'zh', name: 'Chinese', native: '中文' },
  { code: 'ja', name: 'Japanese', native: '日本語' },
  { code: 'ko', name: 'Korean', native: '한국어' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'ru', name: 'Russian', native: 'Русский' },
  { code: 'uk', name: 'Ukrainian', native: 'Українська' },
  { code: 'pl', name: 'Polish', native: 'Polski' },
  { code: 'tr', name: 'Turkish', native: 'Türkçe' },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'th', name: 'Thai', native: 'ไทย' },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'ms', name: 'Malay', native: 'Bahasa Melayu' },
  { code: 'tl', name: 'Filipino', native: 'Filipino' },
  { code: 'sv', name: 'Swedish', native: 'Svenska' },
  { code: 'no', name: 'Norwegian', native: 'Norsk' },
  { code: 'da', name: 'Danish', native: 'Dansk' },
  { code: 'fi', name: 'Finnish', native: 'Suomi' },
  { code: 'el', name: 'Greek', native: 'Ελληνικά' },
  { code: 'cs', name: 'Czech', native: 'Čeština' },
  { code: 'ro', name: 'Romanian', native: 'Română' },
  { code: 'hu', name: 'Hungarian', native: 'Magyar' },
  { code: 'he', name: 'Hebrew', native: 'עברית' },
  { code: 'fa', name: 'Persian', native: 'فارسی' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili' },
];

const KNOWN = new Set(LANGUAGES.map((l) => l.code));
export const DEFAULT_LANGUAGE = 'en';
/** Shortest text worth checking: a few words. Shorter answers are never offered a translation. */
export const MIN_DETECT_LETTERS = 20;

/** Folds the codes detectors and translators use (zh-Hans, nb, fil, iw...) into the ones above. */
export function normalizeLanguage(code: string | null | undefined): string | null {
  if (!code) return null;
  const c = code.toLowerCase().replace('_', '-');
  const base = c.split('-')[0];
  const alias: Record<string, string> = { nb: 'no', nn: 'no', fil: 'tl', iw: 'he', in: 'id', zsm: 'ms', yue: 'zh', lzh: 'zh' };
  return alias[c] ?? alias[base] ?? base;
}

export function languageName(code: string | null | undefined): string {
  const c = normalizeLanguage(code);
  if (!c) return 'another language';
  const known = LANGUAGES.find((l) => l.code === c);
  if (known) return known.name;
  try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(c) ?? c; } catch { return c; }
}

/** Checks a member's choice: one or two different languages from the list, main language first. */
export function checkLanguages(list: unknown): string[] {
  if (!Array.isArray(list) || !list.length) throw new RuleError('bad_language', 'Choose the language you read best.');
  const out = [...new Set(list.map((x) => normalizeLanguage(String(x))))].filter((x): x is string => !!x);
  if (out.length > 2) throw new RuleError('bad_language', 'Choose up to two languages.');
  if (!out.every((c) => KNOWN.has(c))) throw new RuleError('bad_language', 'Choose from the listed languages.');
  return out;
}

/** The languages a member reads. Members who never chose read English. */
export function memberLanguages(m: { languages?: string[] }): string[] {
  return m.languages?.length ? m.languages : [DEFAULT_LANGUAGE];
}

/** Best guess at a starting choice from the device's own setting (sign-up prefill). */
export function languageFromLocale(locale: string | undefined): string {
  const c = normalizeLanguage(locale);
  return c && KNOWN.has(c) ? c : DEFAULT_LANGUAGE;
}

/** Tells which language a text is written in, or null when it can't tell (too short, mixed, unknown). */
export interface LanguageDetector {
  detect(text: string): string | null;
}

/** Text to translate: everything except links, emails and numbers, which don't say anything about the language. */
export function languageSample(text: string): string {
  return text.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/gi, ' ').replace(/[0-9_#@*]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Whether to offer "See translation" for this text to someone who reads these languages. */
export function offerTranslation(detector: LanguageDetector, text: string | undefined, reads: string[]): string | undefined {
  if (!text) return undefined;
  const sample = languageSample(text);
  if ((sample.match(/\p{L}/gu) ?? []).length < MIN_DETECT_LETTERS) return undefined;
  const lang = normalizeLanguage(detector.detect(sample));
  return lang && !reads.includes(lang) ? lang : undefined;
}

/** The demo member's Spanish About me (seed.ts) and its translation, so the preview shows a real one. */
export const DEMO_SPANISH_ABOUT = 'Soy una persona tranquila y alegre. Me encanta cocinar con mi familia, caminar por las montañas los fines de semana y bailar salsa. Busco a alguien honesto y paciente para conocernos con calma.';
const DEMO_ENGLISH_ABOUT = "I'm a calm and cheerful person. I love cooking with my family, walking in the mountains on weekends and dancing salsa. I'm looking for someone honest and patient to get to know each other slowly.";

/** The clickable preview has no translation service: the demo text has its translation; anything else shows where it goes. */
export const previewTranslator = {
  async translate(text: string, to: string) {
    const from = simpleDetector.detect(languageSample(text)) ?? 'und';
    if (text === DEMO_SPANISH_ABOUT && to === 'en') return { from: 'es', text: DEMO_ENGLISH_ABOUT };
    return { from, text: `[Preview: the ${languageName(to)} translation shows here on the live site.]\n\n${text}` };
  },
};

// ---- A small built-in detector ----
// The API uses a full detector (apps/api language.ts). This one stands in for the preview and tests: other
// writing systems by their letters, and the most common Latin-alphabet languages by their everyday small words.
const SCRIPTS: [RegExp, string][] = [
  [/[぀-ヿ]/u, 'ja'], [/[가-힯]/u, 'ko'], [/[一-鿿]/u, 'zh'], [/[฀-๿]/u, 'th'],
  [/[֐-׿]/u, 'he'], [/[ऀ-ॿ]/u, 'hi'], [/[ঀ-৿]/u, 'bn'], [/[Ͱ-Ͽ]/u, 'el'],
  [/[Ѐ-ӿ]/u, 'ru'], [/[؀-ۿ]/u, 'ar'],
];
const WORDS: Record<string, string> = {
  en: "the and you i'm im am is are to of in for with my me looking someone who like love that this have be not but just what your would enjoy friends family time fun life",
  es: 'el la los las y que de en un una soy busco con por para mi muy pero gusta hombre mujer como alguien tengo vida amigos también',
  fr: 'je suis le la les et de des un une qui pour avec mon ma est pas homme femme cherche aime très dans vous une j’aime aussi',
  de: 'ich bin und der die das ein eine mit nicht für suche mann frau gerne ist zu auf sie mich mein meine auch',
  pt: 'eu sou um uma com para não homem mulher procuro gosto muito que os você também minha meu sou alguém',
  it: 'sono il lo gli una con per non uomo donna cerco piace che di molto mia mio anche qualcuno',
  nl: 'ik ben een het de en van met niet zoek man vrouw graag mijn ook iemand',
  tl: 'ako ang ng mga sa na ay naghahanap gusto mo lalaki babae ko po',
  id: 'saya aku yang dan di dengan untuk tidak mencari ingin suka cinta pria wanita',
};
const WORD_SETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(' '))]));

export const simpleDetector: LanguageDetector = {
  detect(text) {
    const letters = text.match(/\p{L}/gu) ?? [];
    if (!letters.length) return null;
    for (const [re, lang] of SCRIPTS) {
      const n = letters.filter((ch) => re.test(ch)).length;
      if (n / letters.length > 0.3) return lang;
    }
    const words = text.toLowerCase().match(/[\p{L}’']+/gu) ?? [];
    if (words.length < 4) return null;
    let best = '', bestN = 0, en = 0;
    for (const [lang, set] of Object.entries(WORD_SETS)) {
      const n = words.filter((w) => set.has(w)).length;
      if (lang === 'en') en = n;
      if (n > bestN) { best = lang; bestN = n; }
    }
    if (best && bestN >= 2 && (best === 'en' || bestN > en)) return best;
    return null;
  },
};
