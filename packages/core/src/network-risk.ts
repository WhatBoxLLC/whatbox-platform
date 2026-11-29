// Scam and fake-profile hints. This is the scoring engine: plain functions over a member's country,
// sign-in networks and profile text, with no database or platform code, so it can later run as its
// own metered service (a paid moderation add-on for third-party sites) behind the same riskFlags() shape.
//
// Risk hints from where a member signs in. At each sign-in the API looks the IP up in a local database
// (no member IP is ever sent to an outside service) and keeps only what it derives: the country and
// whether the network is Tor or a hosting provider. The IP itself is never stored.
// Flags are hints for a person to review in Owner Admin. Nothing here blocks or suspends anyone.
import { countryName } from './geo';
import type { Member } from './types';

/** What a local IP database says about one address. */
export interface NetworkInfo {
  country?: string; // ISO 3166 two-letter code
  asn?: number;
  org?: string; // network owner, e.g. "Comcast Cable" or "M247 Europe SRL"
  hosting?: boolean; // a datacenter or VPN provider rather than a home or mobile connection
  tor?: boolean; // a Tor exit node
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
}

export type RiskCode = 'country_mismatch' | 'tor' | 'hosting' | 'dropped_i' | 'spelling' | 'scam_phrases';
export interface RiskFlag { code: RiskCode; text: string; /** true when it goes to the moderation queue */ review: boolean }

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
  return out.countries.length || out.hosting || out.torAt ? out : undefined;
}

const name = (code: string) => countryName(code);
const list = (codes: string[]) => codes.length <= 1 ? codes.map(name).join('') : codes.slice(0, -1).map(name).join(', ') + ' and ' + name(codes[codes.length - 1]);

/**
 * The hints for one member, worst first.
 * - country_mismatch: none of the countries they sign in from is the country on their profile. Goes to review.
 *   Signing in from the profile country even once (say, before a trip) is enough not to flag.
 * - tor: signed in over Tor, which hides where someone is. Goes to review.
 * - hosting: signed in from a datacenter or VPN network. Shown on the member only, since plenty of honest people use a VPN.
 */
export function riskFlags(m: Pick<Member, 'country' | 'network'> & { about?: string }): RiskFlag[] {
  const out: RiskFlag[] = [...networkFlags(m), ...writingFlags(m.about ?? '', m.country)];
  // Scored together: a sign-in mismatch or Tor goes to review on its own; writing hints need a second
  // hint (another writing hint, or a VPN/hosting network) before they do. A single one stays a note.
  const strong = out.some((f) => f.code === 'country_mismatch' || f.code === 'tor');
  const weak = out.filter((f) => TEXT_CODES.has(f.code) || f.code === 'hosting').length;
  for (const f of out) if (TEXT_CODES.has(f.code)) f.review = strong || weak >= 2;
  return out;
}

function networkFlags(m: Pick<Member, 'country' | 'network'>): RiskFlag[] {
  const n = m.network;
  if (!n) return [];
  const out: RiskFlag[] = [];
  const seen = n.countries.map((c) => c.code);
  const stated = (m.country ?? '').toUpperCase();
  if (stated && seen.length && !seen.includes(stated)) {
    const via = n.hosting ? ` (through ${n.hosting.org}, so possibly a VPN)` : '';
    out.push({ code: 'country_mismatch', review: true, text: `Signs in from ${list(seen)}${via}, but their profile says ${name(stated)}.` });
  }
  if (n.torAt) out.push({ code: 'tor', review: true, text: 'Signed in over Tor, which hides where they really are.' });
  if (n.hosting) out.push({ code: 'hosting', review: false, text: `Signed in from a hosting or VPN network (${n.hosting.org}). Common for bots, but many honest people use a VPN.` });
  return out;
}

// ---------------- Writing hints (profile text) ----------------
// Jeff's experience from running the old sites: scam profiles written outside the country they claim
// give themselves away in small ways. These are hints for a person to judge, never proof.
const TEXT_CODES = new Set<RiskCode>(['dropped_i', 'spelling', 'scam_phrases']);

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
  return out;
}

const REASON: Record<RiskCode, string> = {
  country_mismatch: 'country mismatch', tor: 'Tor', hosting: 'VPN or hosting', dropped_i: 'dropped "I"', spelling: 'British spelling', scam_phrases: 'scam wording',
};
/** Short labels for the moderation queue's reason chips. */
export function riskReasons(flags: RiskFlag[]): string[] { return flags.map((f) => REASON[f.code]); }

/** Identifies the set of review flags, so "Looks fine" quiets these and a new kind of flag (or a new country) raises it again. */
export function riskKey(m: Pick<Member, 'country' | 'network'> & { about?: string }): string {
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

const HOSTING_ORG = /\b(hosting|host|server|servers|datacenter|data ?center|data-center|cloud|colo|colocation|vps|dedicated|vpn|proxy|m247|datacamp|cdn77|digitalocean|linode|vultr|choopa|ovh|hetzner|contabo|leaseweb|amazon|aws|azure|google cloud|oracle cloud|alibaba|tencent cloud|scaleway|packethub|tefincom|mullvad|nordvpn|expressvpn|surfshark|private internet access|ipvanish|hide\.me|windscribe|protonvpn|proton ag)\b/i;

/** True when the network looks like a datacenter, cloud or VPN provider. */
export function isHostingNetwork(asn: number | undefined, org: string | undefined): boolean {
  if (asn && HOSTING_ASNS.has(asn)) return true;
  return !!org && HOSTING_ORG.test(org);
}
