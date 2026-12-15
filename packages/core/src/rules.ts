// Pure business rules. No I/O, so they are easy to test and identical on server and client.
import { findHiddenContact } from './hidden-contact';
import type { MembershipSettings, MessageFlag, PhotoKind, PhotoRating, Site, Tier, TierPerms } from './types';

export const PHOTO_LIMITS: Record<PhotoKind, number> = { main: 1, public: 6, private: 6 };
export const ONLINE_WINDOW_MS = 15 * 60 * 1000;
export const CODE_TTL_MS = 10 * 60 * 1000;
export const CODE_MAX_ATTEMPTS = 5;

export class RuleError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

export function ageFromBirthYear(birthYear: number, now: Date): number {
  return now.getUTCFullYear() - birthYear;
}

export function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 3958.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function checkPhotoAllowed(
  site: Site,
  kind: PhotoKind,
  rating: PhotoRating,
  existing: { kind: PhotoKind }[],
): void {
  const count = existing.filter((p) => p.kind === kind).length;
  if (kind !== 'main' && count >= PHOTO_LIMITS[kind]) {
    throw new RuleError('photo_limit', `You can have up to ${PHOTO_LIMITS[kind]} ${kind} photos.${kind === 'private' ? ' Delete one to add another.' : ''}`);
  }
  if (rating === 'explicit') {
    if (kind !== 'private') throw new RuleError('explicit_not_private', 'Nude photos can only be private.');
    if (!site.settings.explicitPhotosAllowed) {
      throw new RuleError('explicit_disabled', `${site.name} does not allow nude photos.`);
    }
  }
}

// ---------- Message screening ----------

// Tuned on imported profiles (Nov 2026): ordinary English like "a giver at heart. more later",
// year ranges like "1990-2000 2005", body measurements and "mixed signal" used to be flagged.
// Each pattern now needs something that only contact details have.
const MAIL_PROVIDERS = 'gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|icloud|me\\.com|proton(?:mail)?|gmx|comcast|att|verizon|zoho|yandex|mail';
// a real address: name@domain.tld (a space either side of @ is allowed)
const EMAIL_RE = /[A-Z0-9._%+-]+ ?@ ?[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}\b/gi;
// a disguised address: "jo (at) yahoo (dot) com", "jo at gmail", "jo [at] example [dot] net"
const EMAIL_SPELLED_RE = new RegExp(
  String.raw`[A-Z0-9._%+-]+\s*(?:\(at\)|\[at\]|\{at\}|\bat\b)\s*(?:(?:${MAIL_PROVIDERS})\b(?:\s*(?:\.|\(dot\)|\[dot\]|\{dot\}|\bdot\b)\s*[A-Z]{2,4}\b)?|[A-Z0-9-]+\s*(?:\(dot\)|\[dot\]|\{dot\}|\bdot\b)\s*[A-Z]{2,4}\b)`,
  'gi',
);
// links: anything with http(s):// or www., or a bare lower-case name.com/.net/.org/.info/.biz/.io
// (case-sensitive so "laugh.Me too" or "deal.Co-workers", a missing space after a period, is not a link)
const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;
const BARE_DOMAIN_RE = /\b[a-z0-9][a-z0-9-]*\.(?:com|net|org|info|biz|io)\b(?:\/\S*)?/g;
// 10 to 15 digits, allowing spaces, dots, dashes, parentheses between them; checked by looksLikePhone
const PHONE_RE = /\+?\(?\d[\d\s().-]{8,}\d/g;
const HANDLE_KEYWORDS = String.raw`whats\s?app|telegram|signal|snap(?:chat)?|insta(?:gram)?|kik|wechat|skype|discord|ig`;
// a handle needs a separator ("snap: jo", "kik - jo", "whatsapp @jo") or a name that looks like a handle (a digit, _ or .)
const HANDLE_RE = new RegExp(
  String.raw`\b(?:${HANDLE_KEYWORDS})\b(?:\s*(?:id|name|handle|user\s?name|is|me|at))*\s*(?:[:=@-]\s*@?[A-Z0-9_.]{2,30}|@?(?=[A-Z0-9_.]*[0-9_.][A-Z0-9_.]*\b)[A-Z0-9_.]{3,30}[A-Z0-9_])`,
  'gi',
);
// ---------- Gamer tags (Player2Dating, and every other site) ----------
// A gamer tag is contact info: with it, two members can talk on Xbox, PlayStation, Steam or Discord and skip the site.
// Ordinary talk about games ("I play on Xbox and Steam", "Halo 3", "PS5", "#1 fan", "Xbox: mostly racing") must stay clean.
const GAME_SERVICES = String.raw`xbox(?:\s?live)?|xbl|psn|playstation(?:\s?network)?|steam|twitch|battle\.?net|epic(?:\s?games)?|riot|ea|origin|ubisoft|uplay|activision|nintendo|switch|roblox|minecraft|kick|youtube|tiktok|twitter|reddit|discord|snap(?:chat)?|insta(?:gram)?`;
// words that name a tag outright: "my gamertag is NightOwl", "PSN ID: nightowl", "IGN - Owl"
const TAG_WORDS = String.raw`gamer\s?tag|psn\s?(?:id|name)|steam\s?(?:id|name)|xbox\s?(?:id|name|tag)|battle\s?tag|riot\s?id|epic\s?(?:games\s?)?(?:id|name)|ea\s?id|activision\s?id|ubisoft\s?(?:id|name)|nintendo\s?(?:id|name)|switch\s?(?:id|name)|friend\s?code|in[-\s]?game\s?name|discord\s?(?:id|name|tag|user\s?name)|twitch\s?(?:name|user\s?name)|roblox\s?(?:id|name|user\s?name)`;
const TAG_TOKEN = String.raw`@?([A-Z0-9][A-Z0-9_.#-]{1,30}[A-Z0-9])`;
const TAG_WORD_RE = new RegExp(String.raw`\b(?:${TAG_WORDS})\b(?:\s*(?:is|=|:|-|@))*\s*${TAG_TOKEN}`, 'gi');
// "add me on xbox NightOwl", "find me on twitch as owl_plays"
const ADD_ME_RE = new RegExp(String.raw`\b(?:add|find|follow|friend|hit|msg|message|dm|catch|join|look)\s+(?:me|us)\s+(?:up\s+)?(?:on|at|over\s+on)\s+(?:${GAME_SERVICES})\b(?:\s*(?:as|at|is|:|-|@))*\s*${TAG_TOKEN}`, 'gi');
// "xbox: Night_Owl87", "psn owl_99", "steam - Owl.Plays": the name must look like a tag (a digit, _, . or #)
const SERVICE_TAG_RE = new RegExp(String.raw`\b(?:${GAME_SERVICES})\b\s*(?:[:=@-]\s*)?${TAG_TOKEN}`, 'gi');
// "IGN: Owl" (in-game name) needs a separator, so "the IGN review" stays clean
const IGN_RE = new RegExp(String.raw`\bign\s*[:=-]\s*${TAG_TOKEN}`, 'gi');
// "same name as here", "same tag as on here": points at an account elsewhere under this display name
const SAME_PLACE = String.raw`as\s+(?:on\s+)?(?:here|this\s+site|my\s+profile|my\s+(?:display\s+|user\s?)?name)\b`;
const SAME_NAME_RE = new RegExp(String.raw`\bsame\s+(?:user\s?name|name|tag|gamer\s?tag|handle|id)\s+${SAME_PLACE}`, 'gi');
// "add me on xbox, same name", "my gamertag is the same as here"
const SAME_SERVICES = String.raw`xbox|xbl|psn|playstation|steam|twitch|discord|battle\.?net|roblox|snap(?:chat)?|insta(?:gram)?|whats\s?app|telegram|kik`;
const SAME_ON_SERVICE_RE = new RegExp(String.raw`\b(?:${TAG_WORDS}|${SAME_SERVICES})\b[^.!?\n]{0,25}?\bsame\s+(?:(?:user\s?name|name|tag|gamer\s?tag|handle|id)\b|${SAME_PLACE})`, 'gi');
// Battle.net / Activision / old Discord style "Name#1234", Riot style "Name#NA1"
const HASH_TAG_RE = /\b[A-Z][A-Z0-9_]{2,15}#(?:\d{4,7}|(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{2,5})\b/gi;
// Nintendo friend code SW-1234-5678-9012
const FRIEND_CODE_RE = /\bSW[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/gi;
// a bare @handle with a digit or _ in it: "@owl_87"
const AT_HANDLE_RE = /(?<![\w.@])@[A-Z][A-Z0-9_.]{2,29}/gi;
// gaming invite links: discord.gg/abc, twitch.tv/name
const GAMING_LINK_RE = /\b[a-z0-9-]+\.(?:gg|tv)\b(?:\/\S*)?/gi;

const NOT_A_TAG = new Set([
  'and', 'or', 'but', 'if', 'so', 'too', 'also', 'the', 'a', 'an', 'my', 'me', 'you', 'your', 'we', 'us', 'it', 'is', 'are', 'am', 'was',
  'for', 'with', 'to', 'on', 'at', 'in', 'of', 'mostly', 'sometimes', 'later', 'anytime', 'whenever', 'please', 'sometime', 'tonight',
  'now', 'then', 'there', 'here', 'too', 'maybe', 'just', 'mainly', 'only', 'pc', 'mobile', 'games', 'game', 'gaming', 'player', 'friends',
  'one', 'series', 'live', 'deck', 'store', 'sale', 'account', 'library', 'stuff', 'lol', 'haha', 'same', 'yes', 'no', 'nope', 'dm',
  'xbox', 'playstation', 'steam', 'nintendo', 'switch', 'youtube', 'tiktok', 'twitch', 'discord', 'gamepass', 'game pass', 'plus',
]);
const tokenOf = (match: string) => (/@?([A-Z0-9][A-Z0-9_.#-]{1,30}[A-Z0-9])$/i.exec(match)?.[1] ?? '');
/** Any word that isn't plain filler, after words like "gamertag is". */
const namedTag = (match: string) => { const t = tokenOf(match); return t.length >= 3 && !NOT_A_TAG.has(t.toLowerCase()); };
/** Only names that look like tags, after a bare service name like "xbox". */
function tagLike(match: string): boolean {
  const t = tokenOf(match);
  if (t.length < 4 || NOT_A_TAG.has(t.toLowerCase())) return false;
  if (/^\d+$/.test(t)) return t.length >= 6; // "xbox 360", "ps 5", "steam 2024" are not tags
  if ((t.match(/[A-Z]/gi) ?? []).length < 2) return false; // "1.20", "100k"
  // a digit, _ . or #: "owl_87", "Night.Owl". A plain or CamelCase word could be a game ("Xbox: StarCraft"), so it isn't enough here.
  return /[0-9_.#]/.test(t);
}
const atHandle = (m: string) => /[0-9_]/.test(m) || /[a-z][A-Z]/.test(m.slice(2));
const gamingLink = (m: string) => /^(?:discord|twitch|steam|kick|battle|epic|xbox|psn)/i.test(m) || /\/\S/.test(m);

const SPELLED_DIGITS_RE = /\b(?:(?:zero|one|two|three|four|five|six|seven|eight|nine)[\s,.-]*){7,}/gi;

function looksLikePhone(s: string): boolean {
  const groups = s.match(/\d+/g) ?? [];
  const digits = groups.join('').length;
  if (digits < 10 || digits > 15) return false;
  if (groups.length === 1) return true;
  // "1990-2000 2005": years, not a number
  if (groups.every((g) => /^(?:19|20)\d\d$/.test(g) || g.length <= 2)) return false;
  // "36-24-36 5 10 170" or "30 35 40 45 50": too many small groups to be a phone number
  if (groups.length > 5) return false;
  if (groups.filter((g) => g.length >= 3).length < 2) return false;
  return groups.every((g, i) => g.length >= 2 || i === 0);
}

// Digits written as emoji or lookalike characters, folded to plain ones: keycaps 1️⃣, 🔟, circled ①⑴⒈⓫⓵❶➀➊,
// fullwidth ２ and mathematical 𝟐 digits.
const DIGIT_RANGES: [number, number, number][] = [ // [first code point, last, value of the first]
  [0x2460, 0x2473, 1], [0x2474, 0x2487, 1], [0x2488, 0x249b, 1], [0x24ea, 0x24ea, 0], [0x24eb, 0x24f4, 11], [0x24f5, 0x24fe, 1], [0x24ff, 0x24ff, 0],
  [0x2776, 0x277f, 1], [0x2780, 0x2789, 1], [0x278a, 0x2793, 1], [0xff10, 0xff19, 0],
];
const LOOKALIKE_DIGIT_RE = /[①-⓿❶-➓０-９]|[\u{1d7ce}-\u{1d7ff}]|\u{1f51f}|[0-9#*]️?⃣/gu;

/** Only the digits folded, so the rest of the text (emojis included) reads as written. */
export function foldDigits(text: string): string {
  return text.replace(LOOKALIKE_DIGIT_RE, (c) => {
    if (c.endsWith('⃣')) return c[0];
    const code = c.codePointAt(0)!;
    if (code === 0x1f51f) return '10';
    if (code >= 0x1d7ce) return String((code - 0x1d7ce) % 10);
    for (const [from, to, first] of DIGIT_RANGES) if (code >= from && code <= to) return String(code - from + first);
    return c;
  });
}

/**
 * Emoji and lookalike digits folded to plain ones, so "📞 2️⃣1️⃣4️⃣ 5️⃣5️⃣5️⃣ 0️⃣1️⃣9️⃣9️⃣", "①②③" or "２１４" can't slip a phone
 * number past the contact check now that chats take emojis. Also fullwidth and mathematical letters (NFKC), and
 * zero-width characters. For checking only: the text itself keeps its emojis.
 */
export function foldLookalikes(text: string): string {
  return foldDigits(text).normalize('NFKC').replace(/[︎️​-‍⁠]/g, '');
}

export type ContactKind = 'email' | 'url' | 'phone' | 'handle';
/** scattered: one digit of a phone number spread through the text (hidden-contact.ts); redact and mask drop just that digit. */
export interface ContactMatch { start: number; end: number; kind: ContactKind; scattered?: boolean }

/** opts.hidden false skips the hidden-in-text checks (scattered digits, broken-up emails), e.g. for text read off a photo. */
export function findContactInfo(text: string, opts: { hidden?: boolean } = {}): ContactMatch[] {
  const out: ContactMatch[] = [];
  const scan = (re: RegExp, kind: ContactKind, ok: (s: string) => boolean = () => true) => {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const s = m[0].replace(/[\s.,;:!?)-]+$/, '');
      if (s.length && ok(s)) out.push({ start: m.index, end: m.index + s.length, kind });
    }
  };
  scan(EMAIL_RE, 'email');
  scan(EMAIL_SPELLED_RE, 'email');
  scan(URL_RE, 'url');
  scan(BARE_DOMAIN_RE, 'url');
  scan(PHONE_RE, 'phone', looksLikePhone);
  scan(SPELLED_DIGITS_RE, 'phone');
  scan(HANDLE_RE, 'handle');
  scan(TAG_WORD_RE, 'handle', namedTag);
  scan(ADD_ME_RE, 'handle', namedTag);
  scan(SERVICE_TAG_RE, 'handle', tagLike);
  scan(IGN_RE, 'handle', namedTag);
  scan(SAME_NAME_RE, 'handle');
  scan(SAME_ON_SERVICE_RE, 'handle');
  scan(HASH_TAG_RE, 'handle');
  scan(FRIEND_CODE_RE, 'handle');
  scan(AT_HANDLE_RE, 'handle', atHandle);
  scan(GAMING_LINK_RE, 'url', gamingLink);
  if (opts.hidden !== false) out.push(...findHiddenContact(text));
  // merge overlaps
  out.sort((a, b) => a.start - b.start);
  const merged: ContactMatch[] = [];
  for (const m of out) {
    const last = merged[merged.length - 1];
    if (last && m.start <= last.end) {
      last.end = Math.max(last.end, m.end);
      if (!m.scattered) delete last.scattered;
    } else merged.push({ ...m });
  }
  return merged;
}

/** Puts `placeholder` where each contact detail was. A scattered digit is just dropped, so the sentence still reads. */
function replaceContact(text: string, matches: ContactMatch[], placeholder: string): string {
  let out = '';
  let pos = 0;
  for (const m of matches) {
    let from = m.start;
    if (m.scattered) {
      // take the space before it too: "with 2 it" -> "with it"
      if (from > pos && text[from - 1] === ' ') from--;
      out += text.slice(pos, from);
    } else out += text.slice(pos, from) + placeholder;
    pos = m.end;
  }
  return out + text.slice(pos);
}

/** Replaces only the contact details, keeping the rest of the text. */
export function redactContactInfo(text: string, placeholder = '[contact info removed]'): string {
  return replaceContact(text, findContactInfo(text), placeholder);
}

export function maskContactInfo(text: string): string {
  // a number written in emoji digits (2️⃣1️⃣4️⃣...) is read, and masked, as plain digits
  const folded = foldDigits(text);
  const matches = findContactInfo(folded);
  if (!matches.length) return text;
  text = folded;
  return replaceContact(text, matches, '[hidden until you both share contact info]');
}

export const SCAM_PATTERNS: [RegExp, string][] = [
  [/\b(gift\s?cards?|itunes\s?cards?|steam\s?cards?|google\s?play\s?cards?)\b/i, 'gift cards'],
  [/\b(western\s?union|money\s?gram|wire\s?(me|the)?\s?money|bank\s?transfer)\b/i, 'money transfer'],
  [/\b(bitcoin|crypto|usdt|binance|forex|trading\s?platform|investment\s?opportunity)\b/i, 'crypto or investment'],
  [/\b(send|lend|loan|need)\b.{0,30}\b(money|cash|\$\s?\d+|dollars|funds)\b/i, 'asking for money'],
  [/\b(cash\s?app|venmo|zelle|paypal\s?me)\b/i, 'payment app'],
  [/\b(customs\s?fee|stuck\s?(at|in)\s?the\s?airport|oil\s?rig|deployed\s?overseas|inheritance)\b/i, 'common scam story'],
  [/\b(verify|verification)\b.{0,25}\b(link|code|site)\b/i, 'off-site verification'],
];

export function findScamSignals(text: string): string[] {
  return SCAM_PATTERNS.filter(([re]) => re.test(text)).map(([, label]) => label);
}

export function normalizeForDuplicate(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export interface ScreenInput {
  body: string;
  site: Site;
  isNewConversation: boolean;
  recentFromSender: { toId: string; body: string; at: string }[]; // last 24h
  now: Date;
}

export interface ScreenResult {
  flags: MessageFlag[];
  hold: boolean;
  reasons: string[];
  reject?: RuleError;
}

// Runs for every member, whatever their tier.
export function screenMessage(input: ScreenInput): ScreenResult {
  const { body, site, now } = input;
  const limits = site.settings.messageLimits;
  const flags: MessageFlag[] = [];
  const reasons: string[] = [];
  let hold = false;

  const minuteAgo = now.getTime() - 60_000;
  const hourAgo = now.getTime() - 3_600_000;
  const lastMinute = input.recentFromSender.filter((m) => Date.parse(m.at) >= minuteAgo);
  if (lastMinute.length >= limits.messagesPerMinute) {
    return {
      flags: ['throttled'],
      hold: false,
      reasons: ['too many messages per minute'],
      reject: new RuleError('throttled', 'You are sending messages too quickly. Please wait a minute.', 429),
    };
  }
  if (input.isNewConversation) {
    const firstsLastHour = new Set<string>();
    const seen = new Set<string>();
    // a recipient counts as "new this hour" if the earliest message to them in the window is within the hour
    const sorted = [...input.recentFromSender].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    for (const m of sorted) {
      if (seen.has(m.toId)) continue;
      seen.add(m.toId);
      if (Date.parse(m.at) >= hourAgo) firstsLastHour.add(m.toId);
    }
    if (firstsLastHour.size >= limits.newConversationsPerHour) {
      return {
        flags: ['throttled'],
        hold: false,
        reasons: ['too many new conversations per hour'],
        reject: new RuleError(
          'throttled',
          `You can start ${limits.newConversationsPerHour} new conversations per hour. Try again later.`,
          429,
        ),
      };
    }
  }

  if (findContactInfo(body).length || findContactInfo(foldLookalikes(body)).length) {
    flags.push('contact_info');
  }
  const scam = findScamSignals(body);
  if (scam.length) {
    flags.push('scam_language');
    reasons.push(...scam);
    hold = true;
  }
  const norm = normalizeForDuplicate(body);
  if (norm.length >= 20) {
    const recipients = new Set(
      input.recentFromSender.filter((m) => normalizeForDuplicate(m.body) === norm).map((m) => m.toId),
    );
    if (recipients.size + 1 >= limits.duplicateRecipientThreshold) {
      flags.push('duplicate');
      reasons.push(`same message sent to ${recipients.size + 1} people`);
      hold = true;
    }
  }
  return { flags, hold, reasons };
}

/** How members see each rating. 'explicit' is shown as "Nude". */
export const RATING_LABEL: Record<PhotoRating, string> = { safe: 'Safe', suggestive: 'Suggestive', explicit: 'Nude' };

/**
 * What another member is shown of a photo they may see (private ones only once access is granted).
 * - Phone apps never receive a suggestive or nude private photo, blurred or not (app store rules): a plain
 *   "Private photo" tile. Nude photos are always private, so they never reach the apps either.
 * - On the website, suggestive and nude private photos are blurred unless the viewer turned blurring off;
 *   tapping one opens it once and is recorded (revealPhoto).
 * - Suggestive public photos are allowed and shown as usual.
 */
export function photoVisibleTo(
  args: {
    rating: PhotoRating;
    platform: 'web' | 'ios' | 'android';
    viewerHidesExplicit: boolean;
    kind?: PhotoKind;
  },
): 'show' | 'app_safe' | 'filtered' | 'blurred' {
  if (args.rating === 'safe') return 'show';
  if (args.kind === 'private') {
    if (args.platform !== 'web') return 'app_safe';
    return args.viewerHidesExplicit ? 'blurred' : 'show';
  }
  if (args.rating !== 'explicit') return 'show';
  // A nude photo that is somehow not private (older data): never in the apps, blurred-off members only.
  if (args.platform !== 'web') return 'app_safe';
  if (args.viewerHidesExplicit) return 'filtered';
  return 'show';
}

// ---------- Height ----------

export function cmToFeetInches(cm: number): { ft: number; inch: number } {
  const total = Math.round(cm / 2.54);
  return { ft: Math.floor(total / 12), inch: total % 12 };
}

export function feetInchesToCm(ft: number, inch: number): number {
  return Math.round((ft * 12 + inch) * 2.54);
}

// Always shows both systems, leading with the viewer's preferred one.
export function formatHeight(cm: number, units: 'imperial' | 'metric'): string {
  const { ft, inch } = cmToFeetInches(cm);
  const imperial = `${ft}′ ${inch}″`;
  const metric = `${Math.round(cm)} cm`;
  return units === 'metric' ? `${metric} (${imperial})` : `${imperial} (${metric})`;
}

// ---------- Discover ranking ----------
// One blended feed: recent activity, new-member boost and fit all add up, so a new member who
// is offline still surfaces, and an active long-time member still does too. VIP likes jump the queue.

export interface ScoreInput {
  viewer: { gender: string; seeking: string[]; ageMin: number; ageMax: number; birthYear: number; lat: number; lng: number };
  cand: { gender: string; seeking: string[]; ageMin: number; ageMax: number; birthYear: number; lat: number; lng: number; lastActiveAt: string; createdAt: string; about: string };
  hasPhoto: boolean;
  vipLikedViewer: boolean;
  now: Date;
  newMemberDays: number;
}

export function scoreCandidate(i: ScoreInput): number {
  const now = i.now.getTime();
  const hoursIdle = Math.max(0, (now - Date.parse(i.cand.lastActiveAt)) / 3_600_000);
  const daysOld = Math.max(0, (now - Date.parse(i.cand.createdAt)) / 86_400_000);
  const year = i.now.getUTCFullYear();
  let s = 30 * Math.exp(-hoursIdle / 48); // active recently
  if (daysOld < i.newMemberDays) s += 25 * (1 - daysOld / i.newMemberDays); // new people get seen
  if (i.cand.seeking.includes(i.viewer.gender)) s += 15; // they're looking for someone like me
  const viewerAge = year - i.viewer.birthYear;
  if (viewerAge >= i.cand.ageMin && viewerAge <= i.cand.ageMax) s += 10; // I'm in their age range
  const miles = milesBetween(i.viewer, i.cand);
  s += 10 * Math.max(0, 1 - miles / 100);
  if (i.hasPhoto) s += 8;
  if (i.cand.about.length > 60) s += 4;
  if (i.vipLikedViewer) s += 60;
  return Math.round(s * 10) / 10;
}

// ---------- Membership tiers ----------

export const DEFAULT_MEMBERSHIP: MembershipSettings = {
  paywallEnabled: false, // launch: everyone free with full access while the community grows
  tiers: {
    free: {
      label: 'Free', priceLabel: '', seePublicPhotos: false, requestPrivatePhotos: false,
      seeLikesFrom: ['vip'], seeWhoViewed: false, startConversations: false, readMessagesFrom: ['vip'], priorityLikes: false, sortBrowse: false,
    },
    paid: {
      label: 'Member', priceLabel: '$14.99/mo', seePublicPhotos: true, requestPrivatePhotos: true,
      seeLikesFrom: ['free', 'paid', 'vip'], seeWhoViewed: true, startConversations: true, readMessagesFrom: ['free', 'paid', 'vip'], priorityLikes: false, sortBrowse: true,
    },
    vip: {
      label: 'VIP', priceLabel: '$29.99/mo', seePublicPhotos: true, requestPrivatePhotos: true,
      seeLikesFrom: ['free', 'paid', 'vip'], seeWhoViewed: true, startConversations: true, readMessagesFrom: ['free', 'paid', 'vip'], priorityLikes: true, sortBrowse: true,
    },
  },
};

// What a member can do right now. With the paywall off everyone gets full access,
// but priority likes still only come from members who are actually on a priority tier.
export function effectivePerms(ms: MembershipSettings, tier: Tier): TierPerms {
  const own = { ...ms.tiers[tier], sortBrowse: canSortBrowse(ms, tier) };
  if (ms.paywallEnabled) return own;
  return {
    ...own, sortBrowse: true, seePublicPhotos: true, requestPrivatePhotos: true, seeLikesFrom: ['free', 'paid', 'vip'], seeWhoViewed: true,
    startConversations: true, readMessagesFrom: ['free', 'paid', 'vip'],
  };
}

/** Whether a tier may sort Browse by distance or newest, as the owner set it (paywall aside). */
export function canSortBrowse(ms: MembershipSettings, tier: Tier): boolean {
  return ms.tiers[tier].sortBrowse ?? tier !== 'free';
}

// Cheapest tier that unlocks a permission, for upgrade prompts.
export function tierFor(ms: MembershipSettings, test: (p: TierPerms) => boolean): Tier | null {
  return (['paid', 'vip'] as Tier[]).find((t) => test(ms.tiers[t])) ?? null;
}

/** What was found, for admins: 'phone "303 555 0199"'; scattered digits are shown together with what they spell. */
export function describeContactMatches(text: string, matches: ContactMatch[], label: (k: ContactKind) => string = (k) => k): string[] {
  const scattered = matches.filter((m) => m.scattered);
  const out = matches.filter((m) => !m.scattered).map((m) => `${label(m.kind)} "${text.slice(m.start, m.end)}"`);
  if (scattered.length) out.unshift(`${label('phone')} hidden as ${scattered.length} digits spread through the text, reading "${scattered.map((m) => text.slice(m.start, m.end)).join('')}"`);
  return out;
}
