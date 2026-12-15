// Text read off a photo (OCR). People overlay a phone number or "DTF" on a selfie to get around the
// profile text checks, and OCR on angled, colored text over a face is noisy: digits come back as letters
// ("(7l9)"), lines split, and the edge of the photo cuts numbers off. These rules only run on photo text,
// where a run of 7+ digits or sexual slang has almost no innocent reason to be there. A hit holds the photo
// for a person to look at; nothing here refuses or deletes anything.
import { findContactInfo } from './rules';

/** Letters OCR commonly returns for digits. Only applied inside tokens that are mostly digits. */
const LOOKALIKE: Record<string, string> = { O: '0', o: '0', D: '0', I: '1', l: '1', '|': '1', i: '1', S: '5', s: '5', B: '8', Z: '2', z: '2', g: '9', q: '9' };

/** "(7l9) 353-46Z4" -> "(719) 353-4624". Words stay as they are ("Sunset", "DTF", "lol"). */
export function normalizeOcrDigits(text: string): string {
  return text.replace(/\S+/g, (tok) => {
    const digits = (tok.match(/\d/g) ?? []).length;
    if (digits < 2) return tok;
    const alnum = tok.replace(/[^0-9A-Za-z|]/g, '');
    const fixable = [...alnum].filter((c) => !/\d/.test(c) && LOOKALIKE[c]).length;
    const other = alnum.length - digits - fixable;
    // mostly digits, at most two lookalikes, nothing else: "3S3-4624" yes, "S0ccer2024" no
    if (fixable === 0 || fixable > 2 || other > 0 || digits < fixable * 2) return tok;
    return tok.replace(/[OoDIl|iSsBZzgq]/g, (c) => LOOKALIKE[c] ?? c);
  });
}

// A phone number with the edge cut off, or a 7-digit local number: "(719) 353-46", "19) 353-4624", "353-4624".
// Slashes are left out so dates ("12/25/2024") never match.
const PARTIAL_PHONE_RE = /(?<![\d/])\(?\d{3}\)?[\s.-]{0,3}\d{3}[\s.-]{0,3}\d{1,4}(?![\d/])|(?<![\d/])\d{3}[\s.-]\d{4}(?![\d/])/g;
// "text me", "call me", "hmu": an invitation to make contact off the site
const INVITE_RE = /\b(?:te?xt|txt|call|ring|whats\s?app|facetime|snap|kik|telegram)\s+(?:me|us)\b|\bhmu\b|\bhit\s+me\s+up\b/i;

function partialPhones(text: string): string[] {
  const out: string[] = [];
  PARTIAL_PHONE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PARTIAL_PHONE_RE.exec(text))) {
    const s = m[0].replace(/[\s.-]+$/, '');
    const groups = s.match(/\d+/g) ?? [];
    const digits = groups.join('').length;
    // "2019 2020 2021" or "100 200 300": years and round numbers, not a phone
    if (groups.every((g) => /^(?:19|20)\d\d$/.test(g))) continue;
    if (groups.length > 1 && groups.every((g) => /^[1-9]0+$/.test(g))) continue;
    if (digits >= 8 || (digits === 7 && /\d{3}[\s.-]\d{4}/.test(s))) out.push(s);
  }
  return out;
}

export type PhotoContactKind = 'email' | 'url' | 'phone' | 'handle';
export interface PhotoTextMatch { kind: PhotoContactKind; text: string }

/**
 * Contact details in text read off a photo: everything the profile rules find (on the text as read, with
 * wrapped lines joined, and with lookalike letters turned back into digits), plus cut-off and 7-digit phone
 * numbers, plus "text me" next to a number fragment of 4 or more digits.
 */
export function contactInPhotoText(text: string): PhotoTextMatch[] {
  if (!text.trim()) return [];
  const joined = text.replace(/\s*\n\s*/g, ' ');
  const fixed = normalizeOcrDigits(joined);
  const seen = new Set<string>();
  const out: PhotoTextMatch[] = [];
  const add = (kind: PhotoContactKind, s: string) => {
    const k = kind + ':' + (kind === 'phone' ? s.replace(/\D/g, '') : s.replace(/\s+/g, '').toLowerCase());
    if (!seen.has(k)) { seen.add(k); out.push({ kind, text: s.trim().replace(/\s+/g, ' ') }); }
  };
  for (const t of [text, joined, fixed]) {
    for (const m of findContactInfo(t, { hidden: false })) add(m.kind, t.slice(m.start, m.end));
  }
  for (const p of partialPhones(fixed)) add('phone', p);
  if (!out.some((m) => m.kind === 'phone') && INVITE_RE.test(fixed)) {
    const frag = fixed.match(/\d[\d\s().-]{2,}\d/g)?.find((f) => f.replace(/\D/g, '').length >= 4);
    if (frag) add('phone', frag);
  }
  // one number read three ways is still one number: keep the longest reading of each
  return out.filter((m, i) => m.kind !== 'phone' || !out.some((o, j) => j !== i && o.kind === 'phone' && o.text.length > m.text.length
    && o.text.replace(/\D/g, '').includes(m.text.replace(/\D/g, ''))));
}

// Sexual solicitation slang: asking for sex, not talking about it. "sex", "STD", "herpes", "HSV", "intimacy"
// and "hookup culture"-style discussion are deliberately absent, since AfterH members talk about them openly.
type Pattern = [RegExp, string, ((sentence: string) => boolean)?];
// Words that put "hook up" in a romantic or long-term setting: "a good man to hook up with me and show each other the
// beauty of love" is about getting together, not a one-night stand.
const ROMANTIC = /\b(?:love|loving|relationships?|long[\s-]?term|companion(?:ship)?|partner|marriage|marry|married|soul\s?mate|friendships?|friends|settle|commit(?:ted|ment)?|serious|future|family|romance|romantic|forever|life\s?time|share\s+(?:my|our)\s+life)\b/i;
const SEXUAL_PATTERNS: Pattern[] = [
  // DTF; OCR often runs the next letter into it ("DTFu"), so only the start needs a word edge
  [/\bd\.?\s?t\.?\s?f(?![a-z]{2})/i, 'DTF'],
  [/\bdown\s+to\s+(?:f[u*@#]+c?k|bang|smash)/i, 'DTF'],
  [/\bf[u*]ck\s?(?:buddy|buddies|me|you)\b|\bf\s?buddy\b|\b(?:wanna|let'?s|want\s+to)\s+f[u*]ck\b/i, 'asks for sex'],
  [/\bfwb\b|\bfriends?\s+with\s+benefits\b/i, 'FWB'],
  [/\bnsa\s+(?:fun|sex|hook\s?ups?|only|meets?)\b|\bno\s+strings\s+attached\b/i, 'NSA'],
  // "a hookup", "hookups": the noun is the casual-sex sense
  [/\bhook-?ups?\b|\bbooty\s+call\b|\bone\s+night\s+stands?\b|\bquickie\b|\bnetflix\s+(?:and|&|n)\s+chill\b/i, 'hookup'],
  // the verb "hook up (with)" also means getting together; only counted when the sentence isn't about love or the long term
  [/\bhook(?:ing)?\s+up\b/i, 'hookup', (sentence) => ROMANTIC.test(sentence)],
  [/\bsend\s+(?:me\s+)?nudes?\b|\bnude\s+pics?\b|\bpics?\s+for\s+pics?\b|\bsext(?:ing)?\b|\bdick\s?pics?\b/i, 'nudes or sexting'],
  [/\bhorny\b|\bblow\s?jobs?\b|\bcum\b(?!\s+laude)/i, 'explicit wording'],
  [/\bescort\b|\bin\s?call\b|\bout\s?call\b|\bonly\s?fans\b|\bsugar\s?(?:daddy|baby|mommy)\b/i, 'paid sex or promotion'],
];

/** What a sexual-wording rule matched: its label and the words it matched (for admins, so they can see why). */
export interface SexualMatch { label: string; text: string }

// "no hookups", "not DTF", "don't want FWB": a boundary, not a request
// ("want", "meant" and "hunt" end in -nt too, so the apostrophe-less forms are listed rather than matched)
const NEGATION = /\b(?:no|not|never|nothing|without|zero|nor|neither|dont|cant|wont|isnt|arent|doesnt|didnt|wouldnt|aint)\b|n['’]t\b/i;
function matches(patterns: Pattern[], text: string): SexualMatch[] {
  const out: SexualMatch[] = [];
  for (const [re, label, skip] of patterns) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    for (const m of text.matchAll(g)) {
      // the negation can sit before a whole list: "not looking for any drama,hed games,one night stands,or flings".
      // It covers the rest of its sentence, up to a "but" that turns it around ("not shy, but want a hookup").
      const clause = text.slice(Math.max(0, m.index - 160), m.index).split(/[.!?;\n]/).pop() ?? '';
      const before = clause.split(/\b(?:but|however|though|although|yet|except)\b/i).pop() ?? '';
      if (NEGATION.test(before)) continue;
      if (skip) {
        const start = Math.max(text.lastIndexOf('.', m.index), text.lastIndexOf('!', m.index), text.lastIndexOf('?', m.index)) + 1;
        const ends = ['.', '!', '?'].map((c) => text.indexOf(c, m.index + m[0].length)).filter((i) => i >= 0);
        if (skip(text.slice(start, ends.length ? Math.min(...ends) : text.length))) continue;
      }
      if (!out.some((o) => o.label === label)) out.push({ label, text: m[0].trim() });
      break;
    }
  }
  return out;
}
const labels = (ms: SexualMatch[]) => [...new Set(ms.map((m) => m.label))];

/** Sexual solicitation in text read off a photo. Returns short labels ("DTF", "FWB"), never the text itself. */
export function sexualSolicitationIn(text: string): string[] {
  if (!text.trim()) return [];
  return labels(matches(SEXUAL_PATTERNS, text.replace(/\s*\n\s*/g, ' ')));
}

// Penis size: "7 inches thick", "8in cut", "9\" bbc". A number of inches needs a sexual word right after it,
// so "5 inches taller than me" and heights (5'7") stay clean.
const SIZE_IN_TEXT: Pattern[] = [
  [/(?<![\d'’.])(?:[6-9]|1[0-4])\s?(?:inch(?:es)?|in\b|")\s*(?:(?:and|&|of)\s+)?(?:thick|long|hung|cut|uncut|bbc|bwc|dick|cock|package|meat|pleasure|fun)\b/i, 'penis size'],
  [/\bwell[\s-]?(?:hung|endowed)\b|\b(?:nicely|very)\s+hung\b|\bhung\s+like\b/i, 'penis size'],
];

/** Sexual solicitation or coded sexual wording in a profile's About me (or any member-written text), with the
 *  words each rule matched. */
export function sexualWordingMatches(text: string): SexualMatch[] {
  if (!text.trim()) return [];
  const t = text.replace(/\s*\n\s*/g, ' ');
  return [...matches(SEXUAL_PATTERNS, t), ...matches(SIZE_IN_TEXT, t)].filter((m, i, a) => a.findIndex((o) => o.label === m.label) === i);
}

/** Labels only ("DTF", "hookup"). */
export function sexualWordingIn(text: string): string[] {
  return labels(sexualWordingMatches(text));
}

// Whole words in a username that are sexual on their own. Matched against the name's parts ("BigCock69" ->
// big, cock), so surnames and words that only contain them (Hancock, Chung, Dickens, Cumberland) stay clean.
const NAME_WORDS = new Set(['cock', 'pussy', 'slut', 'slutty', 'hung', 'horny', 'dtf', 'fwb', 'nsfw', 'nsa', 'bbc', 'bwc', 'nudes', 'sext', 'sexting', 'cum', 'fuck', 'fuk', 'fuckboy', 'milf', 'dilf', 'thot', 'onlyfans', 'escort', 'kinky', 'freaky']);
// run together in an all-lowercase name ("hornyguy88", "wellhung")
const NAME_RUN = /(?:dtf|horny|bigdick|bigcock|wellhung|fuckbuddy|pussy|slut|onlyfans|sendnudes|nsfw|hungguy|hungman|hungstud)/;

/**
 * Why a username reads as sexual, or null. Catches coded size-and-age names like "7in19YO" (7-inch penis,
 * age 19) and "8inch", plus sexual words ("HornyGuy", "DTF4U", "BigCock69").
 */
export function sexualName(name: string): string | null {
  const raw = name.trim();
  if (!raw) return null;
  // a number of inches written into the name: "7in19YO", "8inch", "Mike_9in", "10inches". Not after a ' (heights)
  if (/(?:^|[^0-9'’.])(?:[5-9]|1[0-4])[\s_.-]?(?:in|inch|inches|")(?![a-z])/i.test(raw)) {
    return /\d{2}\s?y\.?o\b|yo\b|yrs?\b/i.test(raw) ? 'penis size and age' : 'penis size';
  }
  const low = raw.toLowerCase();
  const compact = low.replace(/[^a-z0-9]/g, '');
  const parts = (raw.match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g) ?? []).map((w) => w.toLowerCase());
  const word = parts.find((w) => NAME_WORDS.has(w));
  if (word) return `the word "${word}"`;
  const run = compact.match(NAME_RUN);
  if (run) return `the word "${run[0]}"`;
  // "Heafreak69", "Freaky69", "NastyGirl69": a suggestive word next to 69. 69 alone is often a birth year, and
  // "freak" alone is usually innocent ("NeatFreak", "ControlFreak"), but together they read as sexual.
  const suggestive = compact.match(/freak|nasty|naughty|kinky|sexy/);
  if (suggestive && /(?<!\d)69(?!\d)/.test(compact)) return `"${suggestive[0]}" with 69`;
  // "he a freak", "imafreak", "shesafreak", "freaknasty": calling oneself a freak is the sexual sense
  const freak = compact.match(/(?:ima|iam|hea|hesa|shea|shesa|sucha|ura|lil|bedroom|lowkey|closet)freak|freak(?:nasty|inthesheets|inbed|4u|4you)/);
  if (freak) return `"${freak[0]}"`;
  return null;
}

// Swearing and slurs written on a photo ("F*CK WHAT PEOPLE SAY"). A profile photo is the first thing members see,
// so bad words on it go to a person even when the rest of the photo is fine. Whole words only, so "Scunthorpe",
// "Dickens", "shitake" and "assess" stay clean. Labels name the kind of word, never the word itself.
const PROFANITY: [RegExp, string][] = [
  [/\b(?:mother\s?)?f[u*@#v]+c?k(?:s|ed|er|ers|in[g']?|ing)?\b|\bf[u*]k\b|\bfck\b|\bstfu\b|\bgtfo\b/i, 'f-word'],
  [/\bsh[i1!*]t(?:s|ty|ted|ting)?\b|\bbullsh[i1!*]t\b/i, 'swearing'],
  [/\bb[i1!*]tch(?:es|y)?\b|\bc[u*]nts?\b|\bassholes?\b|\bdickheads?\b|\bpussy\b|\bwhores?\b|\bhoes?\b(?!\s*(?:down|garden))/i, 'insult'],
  // slurs: never fine on a photo. "Midget" and "retard" matter most on DateALittle and HFriends.
  [/\bn[i1!*]gg(?:a|as|er|ers|az)\b|\bf[a@]gg?(?:ot|ots)?\b|\bretard(?:s|ed)?\b|\bmidgets?\b|\btrann(?:y|ies)\b|\bspics?\b|\bchinks?\b|\bkikes?\b/i, 'slur'],
];

/** Bad words written on a photo, as labels ("f-word", "slur"). Empty when the text is clean. */
export function profanityIn(text: string): string[] {
  if (!text.trim()) return [];
  const t = text.replace(/\s*\n\s*/g, ' ');
  return PROFANITY.filter(([re]) => re.test(t)).map(([, label]) => label);
}

// A screenshot of a social app (Snapchat camera, Instagram or TikTok story editor...) used as a profile photo.
// It points members to the app ("find me on Snap"), and the screenshot often shows the member's handle, a
// story name or a hashtag. Each app is named by words its own screen shows; one word alone is not enough
// unless it is the app's name or a phrase only that app uses.
const APP_SCREENS: { app: string; strong: RegExp; weak: RegExp[] }[] = [
  { app: 'Snapchat', strong: /\bsnap\s?chat\b|\bsnap\s?map\b|\bsnap\s?score\b|\bmy\s+ai\b|\bbitmoji\b/i,
    weak: [/\bsend\s+to\b/i, /\bstor(?:y|ies)\b/i, /\bspotlight\b/i, /\bmemories\b/i, /\bchat\b/i, /\bsnap\b/i] },
  { app: 'Instagram', strong: /\binstagram\b|\bclose\s+friends\b|\byour\s+story\b|\badd\s+to\s+(?:your\s+)?story\b/i,
    weak: [/\breels?\b/i, /\bsend\s+message\b/i, /\bfollowers\b/i, /\bfollowing\b/i, /\bhighlights?\b/i, /\bsend\s+to\b/i] },
  { app: 'TikTok', strong: /\btik\s?tok\b|\bfor\s+you\b.{0,40}\bfollowing\b|\bfollowing\b.{0,40}\bfor\s+you\b|\badd\s+sound\b/i,
    weak: [/\bfollowing\b/i, /\bfollowers\b/i, /\blikes\b/i, /\bduet\b/i, /\bstitch\b/i] },
  { app: 'Facebook', strong: /\bfacebook\b|\bmessenger\b|\bshare\s+to\s+story\b/i, weak: [] },
  { app: 'WhatsApp', strong: /\bwhats\s?app\b/i, weak: [] },
  { app: 'Telegram', strong: /\btelegram\b/i, weak: [] },
  { app: 'Kik', strong: /\bkik\s?(?:me|messenger)?\b/i, weak: [] },
];
// A phone's status bar across the top of a screenshot: "8:14 AM", "5G"/"LTE", "93%".
const STATUS_TIME = /\b(?:[01]?\d|2[0-3]):[0-5]\d(?:\s?[AP]M)?\b/i;
const STATUS_NET = /\b(?:5G|4G|LTE|3G|5GE|Wi-?Fi)\b|\b\d{1,3}\s?%/i;
// A hashtag on the photo can lead straight to the member's posts ("#FREEDAGOON100")
const HASHTAG = /#(?=[\p{N}_]*\p{L})[\p{L}\p{N}_]{3,}/u;

export interface SocialAppHints { apps: string[]; cues: string[] }

/**
 * Signs that a photo is a screenshot of a social app, or carries a hashtag, from the text read off it.
 * `apps` names the apps whose screen it looks like; `cues` lists what was seen ("Snapchat screen", "hashtag",
 * "phone screenshot"). A phone screenshot alone is only a cue, not a hit: `apps` or a hashtag are what count.
 */
export function socialAppIn(text: string): SocialAppHints {
  const apps: string[] = [], cues: string[] = [];
  if (!text.trim()) return { apps, cues };
  const t = text.replace(/\s*\n\s*/g, ' ');
  const screenshot = STATUS_TIME.test(t) && STATUS_NET.test(t);
  for (const a of APP_SCREENS) {
    const weak = a.weak.filter((re) => re.test(t)).length;
    // the app's own name, or two of its screen words, or one with a phone status bar
    if (a.strong.test(t) || weak >= 2 || (weak >= 1 && screenshot && a.weak.length > 3)) apps.push(a.app);
  }
  // "Send to" and "story" appear on Snapchat and Instagram alike: name only the one whose own words are there
  if (apps.includes('Snapchat') && apps.includes('Instagram')) {
    const ig = APP_SCREENS.find((a) => a.app === 'Instagram')!.strong.test(t), snap = APP_SCREENS.find((a) => a.app === 'Snapchat')!.strong.test(t);
    if (ig && !snap) apps.splice(apps.indexOf('Snapchat'), 1);
    else if (!ig) apps.splice(apps.indexOf('Instagram'), 1);
  }
  for (const a of apps) cues.push(`${a} screen`);
  if (HASHTAG.test(t)) cues.push('hashtag');
  if (screenshot) cues.push('phone screenshot');
  return { apps, cues };
}
