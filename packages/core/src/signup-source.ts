// Where a new member came from (Dec 2026). Jeff wanted to see, in the admin's list of new accounts, what
// people clicked on to find the site: Google, Facebook, an ad, a specific article or city page.
//
// How it works, first-party only and without cookies:
//  1. The public site keeps the first page of the visit in the tab's own sessionStorage (gone when the tab
//     closes, never sent anywhere): the page path, the referring site's name (host only, never the full
//     address, which can hold search words), any utm_* tags, and WHETHER an ad click id (gclid, fbclid, msclkid)
//     was present. The click ids themselves are never kept.
//  2. Clicking Join adds those to the Join link (src_* and utm_* parameters), plus the page Join was clicked on.
//  3. The member app reads them on the Join page and sends them once with the sign-up. Someone who opens the
//     Join page directly gets the same record from the member app's own address and referrer.
//  4. The API cleans it (cleanSignupSource) and keeps it on the new account only (Member.signupSource), in the
//     site's own database. It is never sent to Google, Meta or anyone else, and members never see it.
// Accounts made before this, imported ones and app-store installs show "Unknown".

export type AdClick = 'google' | 'facebook' | 'microsoft' | 'tiktok';
const AD_CLICK_IDS: Record<string, AdClick> = { gclid: 'google', gbraid: 'google', wbraid: 'google', fbclid: 'facebook', msclkid: 'microsoft', ttclid: 'tiktok' };
const UTM_KEYS = ['source', 'medium', 'campaign', 'term', 'content'] as const;
export type UtmTags = Partial<Record<(typeof UTM_KEYS)[number], string>>;

export interface SignupSource {
  /** First public page of the visit, path only ("/herpes-dating-dallas"). "app:/join" = they opened the Join page directly. */
  landing?: string;
  /** The page they clicked Join on, when different from the landing page. */
  joinFrom?: string;
  /** The referring site's host ("www.google.com"); missing = typed in, bookmark, or an app that hides it. */
  referrer?: string;
  utm?: UtmTags;
  /** An ad click id was on the landing address (the id itself is never kept). */
  adClick?: AdClick[];
  /** Signed up in the iPhone or Android app (app stores don't pass on where people came from). */
  app?: 'ios' | 'android';
}

const clip = (s: unknown, n: number) => (typeof s === 'string' ? s.trim().slice(0, n) : '');

/** Path only: no query string, no fragment, no host. */
function cleanPath(p: unknown): string | undefined {
  let s = clip(p, 300);
  if (!s) return undefined;
  const app = s.startsWith('app:');
  if (app) s = s.slice(4);
  s = s.replace(/[?#].*$/, '');
  if (!s.startsWith('/')) return undefined;
  s = s.replace(/[^\w\-./~%]/g, '').slice(0, 200) || '/';
  return (app ? 'app:' : '') + s;
}

/** Host only, lower case. Accepts a full URL or a bare host. */
export function refHost(ref: unknown): string | undefined {
  const s = clip(ref, 500);
  if (!s) return undefined;
  let host = s;
  try { host = new URL(s.includes('://') ? s : 'https://' + s).hostname; } catch { return undefined; }
  host = host.toLowerCase().replace(/\.$/, '');
  return /^[a-z0-9.-]{1,120}$/.test(host) && host.includes('.') ? host : undefined;
}

const bare = (h: string) => h.replace(/^(www|m|app|l|lm|mobile)\./, '');
/** The site's own addresses (afterh.com, www.afterh.com, app.afterh.com) are not a referrer. */
function isOwnHost(host: string, domains: string[]) {
  const b = bare(host);
  return domains.some((d) => { const x = bare(d.toLowerCase()); return b === x || b.endsWith('.' + x); });
}

/** Checks and trims what the browser sent. Returns undefined when nothing useful is left. */
export function cleanSignupSource(raw: unknown, ownDomains: string[] = []): SignupSource | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const out: SignupSource = {};
  const landing = cleanPath(r.landing);
  if (landing) out.landing = landing;
  const joinFrom = cleanPath(r.joinFrom);
  if (joinFrom && joinFrom !== landing) out.joinFrom = joinFrom;
  const host = refHost(r.referrer);
  if (host && !isOwnHost(host, ownDomains)) out.referrer = host;
  if (r.utm && typeof r.utm === 'object') {
    const utm: UtmTags = {};
    for (const k of UTM_KEYS) {
      const v = clip((r.utm as Record<string, unknown>)[k], 100).replace(/[\u0000-\u001f<>]/g, '');
      if (v) utm[k] = v;
    }
    if (Object.keys(utm).length) out.utm = utm;
  }
  if (Array.isArray(r.adClick)) {
    const ads = [...new Set(r.adClick.filter((x): x is AdClick => Object.values(AD_CLICK_IDS).includes(x as AdClick)))];
    if (ads.length) out.adClick = ads;
  }
  if (r.app === 'ios' || r.app === 'android') out.app = r.app;
  return Object.keys(out).length ? out : undefined;
}

/** Read the source of a visit from its first page: its address and document.referrer. */
export function signupSourceFromPage(href: string, referrer: string, opts: { app?: boolean } = {}): SignupSource {
  let url: URL;
  try { url = new URL(href); } catch { return {}; }
  const out: SignupSource = { landing: (opts.app ? 'app:' : '') + url.pathname };
  const host = refHost(referrer);
  if (host && !isOwnHost(host, [url.hostname])) out.referrer = host;
  const utm: UtmTags = {};
  for (const k of UTM_KEYS) { const v = url.searchParams.get('utm_' + k); if (v) utm[k] = v.slice(0, 100); }
  if (Object.keys(utm).length) out.utm = utm;
  const ads = [...new Set(Object.keys(AD_CLICK_IDS).filter((k) => url.searchParams.has(k)).map((k) => AD_CLICK_IDS[k]))];
  if (ads.length) out.adClick = ads;
  return out;
}

/** The query parameters the public site adds to its Join link. */
export function signupSourceParams(s: SignupSource): Record<string, string> {
  const p: Record<string, string> = {};
  if (s.landing) p.src_lp = s.landing;
  if (s.joinFrom) p.src_from = s.joinFrom;
  if (s.referrer) p.src_ref = s.referrer;
  if (s.adClick?.length) p.src_ad = s.adClick.join(',');
  for (const k of UTM_KEYS) if (s.utm?.[k]) p['utm_' + k] = s.utm[k]!;
  return p;
}

/** The member app's Join page: read those parameters back. Undefined when the link carried none. */
export function signupSourceFromParams(q: Record<string, string | string[] | undefined>): SignupSource | undefined {
  const one = (k: string) => { const v = q[k]; return Array.isArray(v) ? v[0] : v; };
  const s: SignupSource = {};
  if (one('src_lp')) s.landing = one('src_lp');
  if (one('src_from')) s.joinFrom = one('src_from');
  if (one('src_ref')) s.referrer = one('src_ref');
  const ad = one('src_ad');
  if (ad) s.adClick = ad.split(',') as AdClick[];
  const utm: UtmTags = {};
  for (const k of UTM_KEYS) { const v = one('utm_' + k); if (v) utm[k] = v; }
  if (Object.keys(utm).length) s.utm = utm;
  return Object.keys(s).length ? s : undefined;
}

// ---- What the admin sees ----

const SEARCH: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)yahoo\.[a-z.]+$/, 'Yahoo'], [/(^|\.)ecosia\.org$/, 'Ecosia'], [/(^|\.)baidu\.com$/, 'Baidu'], [/(^|\.)yandex\.[a-z.]+$/, 'Yandex'],
  [/(^|\.)search\.brave\.com$/, 'Brave Search'],
];
const SOCIAL: [RegExp, string][] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'X (Twitter)'],
  [/(^|\.)reddit\.com$/, 'Reddit'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)pinterest\.[a-z.]+$/, 'Pinterest'],
  [/(^|\.)linkedin\.com$/, 'LinkedIn'], [/(^|\.)quora\.com$/, 'Quora'], [/(^|\.)discord(app)?\.com$/, 'Discord'],
];
const AI: [RegExp, string][] = [[/(^|\.)(chatgpt\.com|openai\.com)$/, 'ChatGPT'], [/(^|\.)claude\.ai$/, 'Claude'], [/(^|\.)perplexity\.ai$/, 'Perplexity'], [/(^|\.)gemini\.google\.com$/, 'Gemini'], [/(^|\.)copilot\.microsoft\.com$/, 'Copilot']];
const AD_NAME: Record<AdClick, string> = { google: 'Google', facebook: 'Facebook', microsoft: 'Microsoft (Bing)', tiktok: 'TikTok' };
const match = (host: string, list: [RegExp, string][]) => list.find(([re]) => re.test(host))?.[1];

export interface SignupSourceView {
  /** Short grouping label: "Google search", "Facebook", "Google ad", "Newsletter (email)", "Direct", "Unknown". */
  channel: string;
  /** One line with the details: landing page, Join page, referring site, campaign. Empty when unknown. */
  detail: string;
  landing?: string;
  joinFrom?: string;
  referrer?: string;
  utm?: UtmTags;
}

export function describeSignupSource(s: SignupSource | undefined, opts: { imported?: boolean } = {}): SignupSourceView {
  if (!s) return { channel: opts.imported ? 'Imported from the old site' : 'Unknown', detail: '' };
  const host = s.referrer;
  const src = s.utm?.source?.toLowerCase();
  const medium = s.utm?.medium?.toLowerCase() ?? '';
  let channel: string;
  const paid = /^(cpc|ppc|paid|paidsearch|paid_social|paidsocial|cpm|display|ads?)$/.test(medium);
  if (s.adClick?.length) channel = `${AD_NAME[s.adClick[0]]} ad`;
  else if (paid && s.utm?.source) channel = `${s.utm.source} ad`;
  else if (medium === 'email' || src === 'newsletter') channel = `Email${s.utm?.campaign ? ` (${s.utm.campaign})` : ''}`;
  else if (host && match(host, SEARCH)) channel = `${match(host, SEARCH)} search`;
  else if (host && match(host, SOCIAL)) channel = match(host, SOCIAL)!;
  else if (host && match(host, AI)) channel = `${match(host, AI)} (AI answer)`;
  else if (src) channel = s.utm!.source!;
  else if (host) channel = bare(host);
  else if (s.app) channel = s.app === 'ios' ? 'iPhone app' : 'Android app';
  else channel = 'Direct (typed in, bookmark or app)';
  const page = (p?: string) => (p?.startsWith('app:') ? `Join page (opened directly${p === 'app:/join' ? '' : `: ${p.slice(4)}`})` : p === '/' ? 'home page' : p);
  const bits = [
    s.landing ? `landed on ${page(s.landing)}` : '',
    s.joinFrom ? `joined from ${page(s.joinFrom)}` : '',
    host && !channel.toLowerCase().includes(bare(host).split('.')[0]) ? `via ${host}` : '',
    s.utm?.campaign && !channel.includes(s.utm.campaign) ? `campaign "${s.utm.campaign}"` : '',
  ].filter(Boolean);
  return { channel, detail: bits.join(' · '), ...(s.landing ? { landing: s.landing } : {}), ...(s.joinFrom ? { joinFrom: s.joinFrom } : {}), ...(host ? { referrer: host } : {}), ...(s.utm ? { utm: s.utm } : {}) };
}
