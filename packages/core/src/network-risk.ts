// Scam and fake-profile hints. This is the scoring engine: plain functions over a member's country,
// sign-in networks and profile text, with no database or platform code, so it can later run as its
// own metered service (a paid moderation add-on for third-party sites) behind the same riskFlags() shape.
//
// Risk hints from where a member signs in. At each sign-in the API looks the IP up in a local database
// (no member IP is ever sent to an outside service) and keeps only what it derives: the country and
// whether the network is Tor or a hosting provider. The IP itself is never stored.
// Flags are hints for a person to review in Owner Admin. The one exception is countryRule() below: a
// sign-in from a country on the site's high-risk list suspends the account at once (Jeff, Dec 1 2026).
import { sexualName, sexualWordingMatches } from './photo-text';
import { fakeFlags, type FakeInput } from './fake-profile';
import { heightFlags, type HeightInput } from './height-check';
import { nameHints } from './name-check';
import { countryName } from './geo';
import type { Member } from './types';

/** What a local IP database says about one address. */
export interface NetworkInfo {
  country?: string; // ISO 3166 two-letter code
  asn?: number;
  org?: string; // network owner, e.g. "Comcast Cable" or "M247 Europe SRL"
  hosting?: boolean; // a datacenter or VPN provider rather than a home or mobile connection
  tor?: boolean; // a Tor exit node
  /** A relay that hides where someone really is without being a VPN (BlackBerry's and AOL's old proxies,
   *  iCloud Private Relay, Cloudflare WARP). Its country says nothing about the member, so it is ignored. */
  relay?: boolean;
  /** US state or Canadian province code ("TX", "ON") from a city-level database, when one is loaded. */
  region?: string;
  /** A mobile carrier (T-Mobile, Verizon Wireless...): its addresses are often placed in the wrong state. */
  mobile?: boolean;
}

export interface IpIntel {
  lookup(ip: string): NetworkInfo | null | Promise<NetworkInfo | null>;
}

/** Kept on the member. Derived from sign-ins; never the IP. */
export interface MemberNetwork {
  /** Countries signed in from, most recent first, at most MAX_COUNTRIES. */
  countries: { code: string; count: number; lastAt: string }[];
  /** The last hosting or VPN network seen, if any. */
  hosting?: { org: string; lastAt: string };
  /** Last sign-in over Tor. */
  torAt?: string;
  /** US states and Canadian provinces signed in from, most recent first (home and office internet only:
   *  mobile carriers, VPNs and relays are left out because their state is often wrong). Never a city. */
  regions?: { country: string; code: string; count: number; lastAt: string }[];
}

export type RiskCode = 'country_mismatch' | 'scam_hub' | 'tor' | 'hosting' | 'shared_signup' | 'random_name' | 'dropped_i' | 'spelling' | 'scam_phrases'
  | 'pro_photos' | 'some_pro_photos' | 'outreach_burst' | 'fake_pattern' | 'photo_reused' | 'sexual_name' | 'sexual_text'
  | 'impossible_height' | 'rare_height' | 'full_name' | 'full_name_note' | 'old_name';
export interface RiskFlag { code: RiskCode; text: string; /** true when it goes to the moderation queue */ review: boolean }
export type RiskConfidence = 'high' | 'medium' | 'low';

/** What the scoring looks at. A Member fits; the import adds what it found in the old site's logs. */
export type RiskInput = Pick<Member, 'country' | 'network'> & {
  about?: string;
  displayName?: string;
  imported?: { sources: string[] };
  /** Accounts (including this one) that signed up from the same address within a few weeks: a bot-farm sign.
   *  photos, outreach and photoReused: the fake-profile hints (fake-profile.ts). */
  risk?: { sharedSignup?: number } & FakeInput['risk'];
  gender?: FakeInput['gender'];
  /** Profile answers (only height is read here) and a couple's second person. */
  fields?: HeightInput['fields'];
  partner?: HeightInput['partner'];
};

/** How much each hint counts. 2 or more goes to the queue; 4+ is high confidence, 3 medium, 2 low. */
const WEIGHT: Record<RiskCode, number> = {
  country_mismatch: 2, scam_hub: 1, tor: 2, shared_signup: 3, random_name: 2, hosting: 1, dropped_i: 1, spelling: 1, scam_phrases: 1,
  // fake-profile hints: all-professional photos or an outreach burst goes to review on its own (low);
  // the two together are Jeff's classic fake (high). A photo shared with another account is strong by itself.
  pro_photos: 2, some_pro_photos: 1, outreach_burst: 2, fake_pattern: 1, photo_reused: 3,
  // a sexual username ("7in19YO") or sexual solicitation in About me ("DTF") goes to review on its own
  sexual_name: 2, sexual_text: 2,
  // height-check.ts: a height no living person has goes to review on its own (medium) and makes any other hint high;
  // a record-book height (possible, but a handful of people worldwide) is a note that adds to other hints
  impossible_height: 3, rare_height: 1,
  // name-check.ts (Jeff, Dec 21 2026): a full first + last name on a woman's profile goes to review on its own (low);
  // on anyone else's, and an old-fashioned "scammer" first name ("Mary"), they are notes that need another hint
  full_name: 2, full_name_note: 1, old_name: 1,
};
export const REVIEW_SCORE = 2;
export function riskScore(flags: RiskFlag[]): number { return flags.reduce((n, f) => n + WEIGHT[f.code], 0); }
export function riskConfidence(flags: RiskFlag[]): RiskConfidence | null {
  const n = riskScore(flags);
  return n >= 4 ? 'high' : n === 3 ? 'medium' : n >= REVIEW_SCORE ? 'low' : null;
}

const MAX_COUNTRIES = 5;
/** Sign-in history older than this is dropped, so the record doesn't become a travel log. */
export const NETWORK_KEEP_DAYS = 180;
const DAY_MS = 86_400_000;

/** Adds one sign-in to the member's network record. Returns the updated record (input is not changed). */
export function noteSignIn(prev: MemberNetwork | undefined, info: NetworkInfo, now: Date): MemberNetwork {
  const at = now.toISOString();
  const cutoff = now.getTime() - NETWORK_KEEP_DAYS * DAY_MS;
  const keep = (iso?: string) => !!iso && Date.parse(iso) >= cutoff;
  let countries = (prev?.countries ?? []).filter((c) => keep(c.lastAt));
  if (info.country && /^[A-Z]{2}$/.test(info.country)) {
    const old = countries.find((c) => c.code === info.country);
    countries = [{ code: info.country, count: (old?.count ?? 0) + 1, lastAt: at }, ...countries.filter((c) => c.code !== info.country)].slice(0, MAX_COUNTRIES);
  }
  const next: MemberNetwork = { countries };
  if (info.hosting && info.org) next.hosting = { org: info.org.slice(0, 80), lastAt: at };
  else if (keep(prev?.hosting?.lastAt)) next.hosting = prev!.hosting;
  if (info.tor) next.torAt = at;
  else if (keep(prev?.torAt)) next.torAt = prev!.torAt;
  let regions = (prev?.regions ?? []).filter((r) => keep(r.lastAt));
  if (info.region && (info.country === 'US' || info.country === 'CA') && /^[A-Z]{2}$/.test(info.region) && !info.mobile && !info.hosting && !info.tor && !info.relay) {
    const old = regions.find((r) => r.country === info.country && r.code === info.region);
    regions = [{ country: info.country, code: info.region, count: (old?.count ?? 0) + 1, lastAt: at }, ...regions.filter((r) => r !== old)].slice(0, MAX_COUNTRIES);
  }
  if (regions.length) next.regions = regions;
  return next;
}

/** Drops sign-in history older than NETWORK_KEEP_DAYS. Returns undefined when nothing is left. */
export function pruneNetwork(n: MemberNetwork | undefined, now: Date): MemberNetwork | undefined {
  if (!n) return undefined;
  const cutoff = now.getTime() - NETWORK_KEEP_DAYS * DAY_MS;
  const keep = (iso?: string) => !!iso && Date.parse(iso) >= cutoff;
  const out: MemberNetwork = { countries: n.countries.filter((c) => keep(c.lastAt)) };
  if (keep(n.hosting?.lastAt)) out.hosting = n.hosting;
  if (keep(n.torAt)) out.torAt = n.torAt;
  const regions = (n.regions ?? []).filter((r) => keep(r.lastAt));
  if (regions.length) out.regions = regions;
  return out.countries.length || out.hosting || out.torAt || regions.length ? out : undefined;
}

const name = (code: string) => countryName(code);
/** Puerto Rico, Guam and the other US territories count as the US. */
const US_TERRITORIES = new Set(['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM']);
/** Countries most romance scams are run from (FBI and FTC reports): Nigeria, Ghana, Togo, Benin,
 *  Côte d'Ivoire, Cameroon and Senegal. As a flag, only counted on top of a mismatch. It is also the default
 *  list for countryRule(); Platform Admin can change the list per site. */
export const DEFAULT_HIGH_RISK_COUNTRIES = ['NG', 'GH', 'TG', 'BJ', 'CI', 'CM', 'SN'];
const SCAM_HUBS = new Set(DEFAULT_HIGH_RISK_COUNTRIES);
/** Every country and territory in Africa except South Africa (Jeff, Dec 12 2026: no members from Africa other than
 *  South Africa on AfterH and DateALittle). Includes Western Sahara and the island territories (Réunion, Mayotte, St Helena). */
export const AFRICA_EXCEPT_ZA = ['AO', 'BF', 'BI', 'BJ', 'BW', 'CD', 'CF', 'CG', 'CI', 'CM', 'CV', 'DJ', 'DZ', 'EG', 'EH', 'ER', 'ET', 'GA', 'GH', 'GM',
  'GN', 'GQ', 'GW', 'KE', 'KM', 'LR', 'LS', 'LY', 'MA', 'MG', 'ML', 'MR', 'MU', 'MW', 'MZ', 'NA', 'NE', 'NG', 'RE', 'RW', 'SC', 'SD', 'SH', 'SL', 'SN',
  'SO', 'SS', 'ST', 'SZ', 'TD', 'TG', 'TN', 'TZ', 'UG', 'YT', 'ZM', 'ZW'];
/** Named lists the "block countries" clean-up can add to a site's high-risk list. */
export const COUNTRY_PRESETS: Record<string, string[]> = { africa: AFRICA_EXCEPT_ZA, china: ['CN'] };
const list = (codes: string[]) => codes.length <= 1 ? codes.map(name).join('') : codes.slice(0, -1).map(name).join(', ') + ' and ' + name(codes[codes.length - 1]);

/**
 * The hints for one member, worst first.
 * - country_mismatch: none of the countries they sign in from is the country on their profile. Goes to review.
 *   Signing in from the profile country even once (say, before a trip) is enough not to flag.
 * - tor: signed in over Tor, which hides where someone is. Goes to review.
 * - hosting: signed in from a datacenter or VPN network. Shown on the member only, since plenty of honest people use a VPN.
 */
export function riskFlags(m: RiskInput): RiskFlag[] {
  const out: RiskFlag[] = [
    ...networkFlags(m), ...fakeFlags(m).map((f) => ({ ...f, review: true })), ...heightFlags(m).map((f) => ({ ...f, review: true })), ...nameFlags(m), ...writingFlags(m.about ?? '', m.country),
  ];
  // Scored together (WEIGHT): a mismatch, Tor, a random name or a shared sign-up address goes to review on
  // its own; a VPN or a writing hint needs a second hint before it does. Below that they stay notes.
  const review = riskScore(out) >= REVIEW_SCORE;
  for (const f of out) f.review = review;
  return out;
}

function nameFlags(m: RiskInput): RiskFlag[] {
  const out: RiskFlag[] = [];
  const n = m.risk?.sharedSignup ?? 0;
  if (n >= 3) out.push({ code: 'shared_signup', review: true, text: `Signed up from the same network address as ${n - 1} other accounts within a few weeks, a common sign of a bot or scam farm.` });
  // SkaDate made up random usernames for real members, so its accounts are skipped
  const sexual = m.displayName ? sexualName(m.displayName) : null;
  if (sexual) out.push({ code: 'sexual_name', review: true, text: `Username "${m.displayName}" reads as sexual (${sexual}).` });
  else if (m.displayName && !m.imported?.sources.includes('skadate')) {
    const why = randomName(m.displayName);
    if (why) out.push({ code: 'random_name', review: true, text: `Username "${m.displayName}" looks like ${why}, typical of made-up or bot accounts.` });
  }
  for (const h of nameHints(m)) out.push({ ...h, review: true });
  return out;
}

const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const SLANG = new Set(['ssbbw', 'bbw', 'bbbw', 'sbbw', 'mstr', 'nyc', 'ltr', 'fwb']);
/** "xkqzjwp", "a8f3k2d9", "asdfgh": random letters and numbers rather than a name or a word. Returns why, or null. */
export function randomName(name: string): string | null {
  const s = name.replace(/[^A-Za-z0-9]/g, '');
  const low = s.toLowerCase();
  if (low.length < 5) return null;
  const core = low.replace(/\d+$/, '');
  if ((core.match(/[a-z]\d|\d[a-z]/g) ?? []).length >= 3) return 'random letters and numbers';
  if (/([a-z])\1{4,}/.test(low)) return 'one key held down';
  for (const r of KEY_ROWS) for (let i = 0; i + 4 <= r.length; i++) if (low.includes(r.slice(i, i + 4))) return 'keyboard mashing';
  for (const raw of s.replace(/\d/g, ' ').match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g) ?? []) {
    const t = raw.toLowerCase();
    if (SLANG.has(t)) continue;
    if (t.length >= 5 && !/[aeiouy]/.test(t)) return 'random letters';
    if (/[bcdfghjklmnpqrstvwxz]{6,}/.test(t)) return 'random letters';
  }
  return null;
}

function networkFlags(m: Pick<Member, 'country' | 'network'>): RiskFlag[] {
  const n = m.network;
  if (!n) return [];
  const out: RiskFlag[] = [];
  const seen = n.countries.map((c) => c.code);
  const stated = (m.country ?? '').toUpperCase();
  const home = (c: string) => (US_TERRITORIES.has(c) ? 'US' : c);
  if (stated && seen.length && !seen.some((c) => home(c) === home(stated))) {
    const via = n.hosting ? ` (through ${n.hosting.org}, so possibly a VPN)` : '';
    out.push({ code: 'country_mismatch', review: true, text: `Signs in from ${list(seen)}${via}, but their profile says ${name(stated)}.` });
    const hubs = seen.filter((c) => SCAM_HUBS.has(c));
    if (hubs.length) out.push({ code: 'scam_hub', review: true, text: `${list(hubs)} ${hubs.length > 1 ? 'are' : 'is'} where many romance scams are run from.` });
  }
  if (n.torAt) out.push({ code: 'tor', review: true, text: 'Signed in over Tor, which hides where they really are.' });
  if (n.hosting) out.push({ code: 'hosting', review: false, text: `Signed in from a hosting or VPN network (${n.hosting.org}). Common for bots, but many honest people use a VPN.` });
  return out;
}

// ---------------- High-risk countries: suspend at sign-in ----------------

/** Why an account is suspended, shown to admins. by is 'auto' for the country rule, or the admin's email. */
export interface Suspension {
  at: string;
  by: string;
  /** 'country': the high-risk country rule; otherwise the admin's reason. */
  reason: 'country' | 'scam' | 'safety' | 'other' | 'niche' | 'network';
  country?: string;
  /** 'niche': the hard rule hits (autoSuspendKey), so a reinstate holds until the profile says something new. */
  key?: string;
  text: string;
}

// ---------------- Blocked sign-up networks ----------------
// Jeff, Dec 21 2026: anyone who creates a NEW account from these networks is suspended at once (let them join,
// then suspend, so the email stays known and blocked). Existing accounts signing in from them are not touched,
// so Jeff's own logins keep working. IPv4 CIDR ranges, all sites.

/** Empty for now. Dec 21 2026: 108.78.141.0/24 was added, then taken out the same night (it was a bar's Wi-Fi). */
export const BLOCKED_SIGNUP_NETWORKS: string[] = [];

function ipv4ToInt(ip: string): number | null {
  const m = ip.trim().replace(/^::ffff:/i, '').match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((n) => n > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

/** The blocked range the address falls in, or null. Bad or IPv6 addresses never match. */
export function blockedSignupNetwork(ip: string | undefined, networks: string[] = BLOCKED_SIGNUP_NETWORKS): string | null {
  if (!ip) return null;
  const n = ipv4ToInt(ip);
  if (n === null) return null;
  for (const cidr of networks) {
    const [base, lenRaw] = cidr.split('/');
    const b = ipv4ToInt(base);
    const len = Number(lenRaw ?? 32);
    if (b === null || !(len >= 0 && len <= 32)) continue;
    const mask = len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0;
    if (((n & mask) >>> 0) === ((b & mask) >>> 0)) return cidr;
  }
  return null;
}

export type CountryRuleResult =
  | { action: 'suspend'; country: string; text: string }
  | { action: 'review'; country: string; text: string; reasons: string[] };

/** Days an account must exist, with an earlier sign-in from its home country, to count as a possible traveler. */
export const TRAVELER_MIN_DAYS = 14;

/**
 * What to do with a sign-in from a high-risk country. Runs before the sign-in is added to the record.
 * - Not on the list, a relay (no country), or Tor (the exit node's country is random): nothing.
 * - Countries an admin already allowed for this member (they reinstated them, or marked it fine): nothing.
 * - Through a VPN or hosting network: review, not suspend. The network's country may not be where they are.
 * - An established member (account TRAVELER_MIN_DAYS+ old) whose profile country is not on the list and who
 *   signed in from that home country in the last 180 days: possibly traveling, so review, not suspend.
 * - Everyone else, new sign-ups included: suspend.
 */
export function countryRule(
  m: Pick<Member, 'country' | 'network' | 'createdAt'> & { risk?: { allowCountries?: string[] } },
  info: NetworkInfo, highRisk: string[], now: Date,
): CountryRuleResult | null {
  const c = (info.country ?? '').toUpperCase();
  if (!c || info.tor || info.relay || !highRisk.includes(c)) return null;
  if (m.risk?.allowCountries?.includes(c)) return null;
  const where = name(c);
  if (info.hosting) {
    return { action: 'review', country: c, reasons: ['high-risk country', 'VPN or hosting'],
      text: `Signed in through ${info.org ?? 'a hosting or VPN network'} located in ${where}, a high-risk country for romance scams. Not suspended automatically because it is a VPN or hosting network.` };
  }
  const home = (m.country ?? '').toUpperCase();
  const prev = pruneNetwork(m.network, now);
  const ageDays = (now.getTime() - Date.parse(m.createdAt)) / DAY_MS;
  const homeNorm = US_TERRITORIES.has(home) ? 'US' : home;
  const signedInAtHome = !!home && !!prev?.countries.some((x) => (US_TERRITORIES.has(x.code) ? 'US' : x.code) === homeNorm);
  if (home && !highRisk.includes(home) && signedInAtHome && ageDays >= TRAVELER_MIN_DAYS) {
    return { action: 'review', country: c, reasons: ['high-risk country', 'possible traveler'],
      text: `Signed in from ${where}, a high-risk country for romance scams. Not suspended automatically because they have signed in from ${name(home)} before, so they may be traveling. It could also be a taken-over account.` };
  }
  return { action: 'suspend', country: c, text: `Suspended automatically: signed in from ${where}, a high-risk country for romance scams.` };
}

// ---------------- Writing hints (profile text) ----------------
// Jeff's experience from running the old sites: scam profiles written outside the country they claim
// give themselves away in small ways. These are hints for a person to judge, never proof.

/** "Am a caring man", "am from Texas": the "I" dropped at the start of a sentence. "Am I ..." is a question, not this. */
const DROPPED_I = /(?:^|[.!?\n]\s*)am\s+(?!i\b)(a|an|the|from|here|looking|single|simple|honest|new|very|so|just|seeking|caring|loving|kind|easy|god|widow|widowed|divorced|currently|working|living|presently|\w+ing)\b/i;

/** British and Commonwealth spellings. Normal for most of the world, so only counted for members who say they're in the US. */
const BRITISH = /\b(colours?|colourful|favourite|favour|honour|honourable|humour|behaviour|neighbour|labour|flavour|harbour|centre|theatre|metre|kilometre|travelled|travelling|cancelled|jewellery|cheque|realise|realised|recognise|organise|apologise|analyse|programme|mum|whilst|amongst|grey)\b/i;

/** Wording that turns up again and again in romance-scam profiles. */
const SCAM_PHRASES: [RegExp, string][] = [
  [/\bgod[\s-]?fearing\b/i, '"God fearing"'],
  [/\bmy late (wife|husband)\b|\bwidow(er|ed)? with\b/i, 'widowed parent story'],
  [/\b(oil\s?rig|offshore (engineer|platform)|peace\s?keeping|un mission|deployed|army general|military doctor|contractor (in|abroad)|ship captain)\b/i, 'working-abroad story'],
  [/\bkindly\b/i, '"kindly"'],
  [/\b(my dear|hello dear|hi dear|dearest)\b/i, '"dear" greeting'],
  [/\b(whats\s?app|telegram|hangouts?|signal app|google chat|kik)\b/i, 'asks to move to another app'],
  [/\b(honest|caring|loving|god|serious)[\s,]+(and\s+)?(caring|loving|honest|understanding|romantic)\s+(man|woman|lady|gentleman)\b/i, 'stock self-description'],
  [/\bi am (a )?(new|newbie) (here|on this site)\b/i, '"new here" opener'],
  [/\b(age|distance|colou?r|race) (is|does) not (a )?matter\b|\bage is just a number\b/i, '"age doesn\'t matter"'],
  // Jeff, Dec 4 2026: native English speakers say "seeking a ..." or "looking for", rarely "seeking for"
  [/\bseeking\s+for\b(?!\s+now\b)/i, '"seeking for"'],
];

export function writingFlags(about: string, country?: string): RiskFlag[] {
  const text = about.trim();
  if (!text) return [];
  const out: RiskFlag[] = [];
  const d = text.match(DROPPED_I);
  if (d) out.push({ code: 'dropped_i', review: false, text: `Writes "${d[0].trim().slice(0, 40)}…" with the "I" dropped, common with non-native writers.` });
  if ((country ?? '').toUpperCase() === 'US') {
    const words = [...new Set([...text.matchAll(new RegExp(BRITISH.source, 'gi'))].map((x) => x[0].toLowerCase()))];
    if (words.length) out.push({ code: 'spelling', review: false, text: `Profile says United States but uses British spelling (${words.slice(0, 4).join(', ')}).` });
  }
  const hits = SCAM_PHRASES.filter(([re]) => re.test(text)).map(([, label]) => label);
  if (hits.length) out.push({ code: 'scam_phrases', review: false, text: `Wording common in scam profiles: ${hits.join(', ')}.` });
  const sexual = sexualWordingMatches(text);
  if (sexual.length) out.push({ code: 'sexual_text', review: true, text: `About me asks for sex or uses sexual code words: ${sexual.map((x) => `${x.label} ("${x.text.slice(0, 40)}")`).join(', ')}.` });
  return out;
}

const REASON: Record<RiskCode, string> = {
  country_mismatch: 'country mismatch', scam_hub: 'scam-hub country', tor: 'Tor', hosting: 'VPN or hosting', shared_signup: 'shared sign-up address', random_name: 'random username', dropped_i: 'dropped "I"', spelling: 'British spelling', scam_phrases: 'scam wording',
  pro_photos: 'all photos professional', some_pro_photos: 'professional photos', outreach_burst: 'mass liking', fake_pattern: 'fake-profile pattern', photo_reused: 'photo on another account',
  sexual_name: 'sexual username', sexual_text: 'sexual wording',
  impossible_height: 'impossible height', rare_height: 'extremely rare height',
  full_name: 'first + last name', full_name_note: 'first + last name', old_name: 'old-fashioned name',
};
/** Short labels for the moderation queue's reason chips. */
export function riskReasons(flags: RiskFlag[]): string[] { return flags.map((f) => REASON[f.code]); }

/** Identifies the set of review flags, so "Looks fine" quiets these and a new kind of flag (or a new country) raises it again. */
export function riskKey(m: RiskInput): string {
  const f = riskFlags(m).filter((x) => x.review);
  if (!f.length) return '';
  const countries = f.some((x) => x.code === 'country_mismatch') ? (m.network?.countries ?? []).map((c) => c.code).sort().join(',') : '';
  return `${(m.country ?? '').toUpperCase()}|${f.map((x) => x.code).sort().join(',')}|${countries}`;
}

// ---------------- Hosting networks ----------------
// Autonomous systems that are datacenters, clouds or VPN providers rather than homes and phones.
// Not complete; the organisation-name test below catches many of the rest.
export const HOSTING_ASNS = new Set<number>([
  16509, 14618, 8987, // Amazon AWS
  8075, 8068, 8069, // Microsoft Azure
  396982, 19527, // Google Cloud
  31898, // Oracle Cloud
  45102, 37963, // Alibaba Cloud
  132203, 45090, // Tencent Cloud
  14061, // DigitalOcean
  63949, // Akamai Connected Cloud (Linode)
  20473, // Vultr (Choopa)
  16276, // OVH
  24940, 213230, // Hetzner
  51167, // Contabo
  60781, 28753, 30633, // Leaseweb
  9009, // M247 (many consumer VPNs)
  212238, // Datacamp / CDN77 (many consumer VPNs)
  136787, // TEFINCOM (NordVPN)
  207137, // PacketHub (NordVPN)
  147049, // PacketHub
  39351, // 31173 Services (Mullvad)
  62240, // Clouvider
  9002, // RETN
  174, // Cogent (mostly transit and hosting)
  46562, // Performive
  36352, // ColoCrossing / HostPapa
  53667, // FranTech / BuyVM
  8100, // QuadraNet
  35916, // MultaCom
  40065, // Cnservers
  202425, // IP Volume
  57523, // Chang Way
  44477, // Stark Industries
  210644, // Aeza
  401115, // EKABI
  23470, // ReliableSite
  7979, // Servers.com
  12876, // Scaleway
  197540, // netcup
  42708, // GleSYS
  61317, // Digital Energy (Heficed)
  9370, 2519, // Sakura Internet, Arteria (JP hosting)
]);

const HOSTING_ORG = /\b(hosting|host|server|servers|datacenter|data ?center|data-center|cloud|colo|colocation|vps|dedicated|vpn|proxy|m247|datacamp|cdn77|digitalocean|linode|vultr|choopa|ovh|hetzner|contabo|leaseweb|amazon|aws|azure|google cloud|oracle cloud|alibaba|tencent cloud|scaleway|packethub|tefincom|mullvad|nordvpn|expressvpn|surfshark|private internet access|ipvanish|hide\.me|windscribe|protonvpn|proton ag|oxylabs|bright data|luminati|smartproxy|iproyal)\b/i;

// Relays: the address belongs to the relay, not to the member's location.
export const RELAY_ASNS = new Set<number>([
  18705, 13340, // BlackBerry (all BlackBerry phone traffic went through its servers in Canada)
  1668, // AOL (dial-up and AOL browser proxies)
  13335, // Cloudflare (WARP and iCloud Private Relay)
  36183, // Akamai (iCloud Private Relay)
]);
const RELAY_ORG = /\b(blackberry|research in motion|america online|aol)\b|private relay/i;
export function isRelayNetwork(asn: number | undefined, org: string | undefined): boolean {
  if (asn && RELAY_ASNS.has(asn)) return true;
  return !!org && RELAY_ORG.test(org);
}

/** True when the network looks like a datacenter, cloud or VPN provider. */
export function isHostingNetwork(asn: number | undefined, org: string | undefined): boolean {
  if (asn && HOSTING_ASNS.has(asn)) return true;
  return !!org && HOSTING_ORG.test(org);
}

// Mobile carriers: phones get addresses from a few big hubs, so the state an IP database gives is often
// hundreds of miles off (a Dallas T-Mobile phone can show as Georgia). Their country is still right.
export const MOBILE_ASNS = new Set<number>([
  21928, // T-Mobile USA
  22394, 6167, // Verizon Wireless (Cellco)
  20057, // AT&T Mobility
  10507, // Sprint
  6430, // US Cellular
  36522, // Bell Mobility
]);
const MOBILE_ORG = /\b(wireless|mobility|cellular|t-mobile|tmobile|cellco|mobile)\b/i;
export function isMobileNetwork(asn: number | undefined, org: string | undefined): boolean {
  if (asn && MOBILE_ASNS.has(asn)) return true;
  return !!org && MOBILE_ORG.test(org);
}
