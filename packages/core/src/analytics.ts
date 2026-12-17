// Admin dashboard helpers: cleaning up page views before they are counted, and turning one site's
// raw daily counts into chart series and period totals. Pure functions, shared by the API and the preview.
import { RuleError } from './rules';
import type { ConversionSender, MetaServerEvent, RedditServerEvent } from './repo';
import type { CookieNotice, DayCount, GoogleTags, MetaPixel, RedditPixel, KpiDay, KpiMetric, NetworkDashboard, Site, SiteDashboard, SiteKpiRaw } from './types';

/** 1 = Today. */
export const DASHBOARD_DAYS = [1, 7, 30, 90] as const;
export const KPI_METRICS: KpiMetric[] = ['views', 'visitors', 'visits', 'signups', 'signIns', 'active', 'messages', 'photos', 'moderation'];

const DAY_MS = 86_400_000;
export const utcDay = (d: Date | string) => (typeof d === 'string' ? new Date(d) : d).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => utcDay(new Date(Date.parse(day + 'T00:00:00Z') + n * DAY_MS));

/**
 * Dashboard days run midnight to midnight in US Central time, where WhatBox is run, so "Today" matches the
 * admin's own day. Counts are filed under this day when they happen, and timestamps are grouped the same way.
 */
export const REPORT_TIME_ZONE = 'America/Chicago';
export const REPORT_TIME_ZONE_LABEL = 'Central time';
let dayFmt: Intl.DateTimeFormat | undefined;
let partsFmt: Intl.DateTimeFormat | undefined;
/** The report day (YYYY-MM-DD, Central time) an instant falls on. */
export function reportDay(d: Date | string): string {
  dayFmt ??= new Intl.DateTimeFormat('en-CA', { timeZone: REPORT_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
  return dayFmt.format(typeof d === 'string' ? new Date(d) : d);
}
function zoneOffsetMs(t: number): number {
  partsFmt ??= new Intl.DateTimeFormat('en-US', { timeZone: REPORT_TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(t / 1000) * 1000;
}
/** The instant (ISO, UTC) a report day starts: midnight Central time. */
export function reportDayStart(day: string): string {
  const wall = Date.parse(day + 'T00:00:00Z');
  let t = wall - zoneOffsetMs(wall);
  t = wall - zoneOffsetMs(t); // again, in case daylight saving time changes between the guess and midnight
  return new Date(t).toISOString();
}
/** How many days a period is compared with: Today is compared with the 7 days before it, other periods with the same length before. */
export const compareDays = (days: number) => (days === 1 ? 7 : days);
/** The first day the charts show: Today charts the 7 days before it too, so today can be seen against the week. */
export const chartFrom = (days: number, today: string) => addDays(today, -(days === 1 ? 7 : days - 1));

// Crawlers, link previews and headless browsers are not visitors.
const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch|go-http/i;
export function isBotAgent(ua: string | undefined): boolean {
  return !ua || ua.length < 20 || BOT_UA.test(ua);
}

/** The page path only: no query string (it can carry emails or tokens), no fragment, bounded length. */
export function cleanHitPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let p = raw.split(/[?#]/)[0].trim();
  try { p = decodeURIComponent(p); } catch { return null; }
  if (!p.startsWith('/') || p.length > 120 || !/^\/[A-Za-z0-9\-_/.~]*$/.test(p) || p.includes('//')) return null;
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p.toLowerCase();
}

/**
 * Just the referring site's host name ('' = direct, or a page on this same site).
 * Search engines and big social sites are grouped under one name each.
 */
export function referrerHost(raw: unknown, ownDomains: string[]): string {
  if (typeof raw !== 'string' || !raw) return '';
  let host: string;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    host = u.hostname.toLowerCase().replace(/^(www|m|l|lm)\./, '');
  } catch { return ''; }
  const own = ownDomains.map((d) => d.toLowerCase().replace(/^www\./, ''));
  if (own.some((d) => host === d || host.endsWith('.' + d))) return '';
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google';
  if (/(^|\.)bing\.com$/.test(host)) return 'bing';
  if (/(^|\.)duckduckgo\.com$/.test(host)) return 'duckduckgo';
  if (/(^|\.)yahoo\.[a-z.]+$/.test(host)) return 'yahoo';
  if (/(^|\.)(facebook\.com|fb\.com)$/.test(host)) return 'facebook';
  if (/(^|\.)(t\.co|twitter\.com|x\.com)$/.test(host)) return 'x (twitter)';
  if (/(^|\.)reddit\.com$/.test(host)) return 'reddit';
  if (/(^|\.)instagram\.com$/.test(host)) return 'instagram';
  return host.length > 80 ? host.slice(0, 80) : host;
}

// ---------- Google tags ----------

export function validateGoogleTags(input: Partial<GoogleTags> | undefined, current?: GoogleTags): GoogleTags {
  const t: GoogleTags = { enabled: false, ...current, ...input };
  const clean = (v: string | undefined) => (v ?? '').trim() || undefined;
  t.ga4Id = clean(t.ga4Id)?.toUpperCase();
  t.adsId = clean(t.adsId)?.toUpperCase();
  t.adsJoinLabel = clean(t.adsJoinLabel);
  if (t.ga4Id && !/^G-[A-Z0-9]{4,16}$/.test(t.ga4Id)) throw new RuleError('bad_ga4', 'The Google Analytics ID looks like G-XXXXXXXXXX.');
  if (t.adsId && !/^AW-\d{6,14}$/.test(t.adsId)) throw new RuleError('bad_ads', 'The Google Ads ID looks like AW-123456789.');
  if (t.adsJoinLabel && !/^[A-Za-z0-9_-]{4,40}$/.test(t.adsJoinLabel)) throw new RuleError('bad_label', 'The conversion label is letters, digits, - and _ only.');
  if (t.adsJoinLabel && !t.adsId) throw new RuleError('bad_label', 'Add the Google Ads ID for that conversion label.');
  if (t.enabled && !t.ga4Id && !t.adsId) throw new RuleError('no_tags', 'Add a Google Analytics or Google Ads ID first.');
  t.enabled = !!t.enabled;
  return t;
}

/** What the public site needs to load Google tags, or undefined when they are off. */
export function publicGoogleTags(site: Site) {
  const g = site.settings.googleTags;
  if (site.settings.cookieNotice === 'paused') return undefined;
  if (!g?.enabled || (!g.ga4Id && !g.adsId)) return undefined;
  return { ga4Id: g.ga4Id, adsId: g.adsId, adsJoinLabel: g.adsJoinLabel, restricted: site.settings.mode !== 'standard' };
}

// ---------- Meta (Facebook) Pixel ----------

export function validateMetaPixel(input: Partial<MetaPixel> | undefined, current?: MetaPixel): MetaPixel {
  const t: MetaPixel = { enabled: false, ...current, ...input };
  t.pixelId = (t.pixelId ?? '').replace(/\s+/g, '') || undefined;
  if (t.pixelId && !/^\d{10,20}$/.test(t.pixelId)) throw new RuleError('bad_pixel', 'The Meta Pixel ID is a long number, like 123456789012345.');
  if (t.enabled && !t.pixelId) throw new RuleError('no_pixel', 'Add the Meta Pixel ID first.');
  t.enabled = !!t.enabled;
  if (t.serverSignups !== undefined) t.serverSignups = !!t.serverSignups;
  return t;
}

/**
 * Sites where a Meta Pixel must stay minimal: sensitive (AfterH), adult, and niche sites whose audience
 * shares a health condition or disability (DateALittle, HFriends). Meta treats these as health-related.
 */
export function pixelRestricted(site: Site): boolean {
  return site.settings.mode !== 'standard' || !!site.settings.niche;
}

/** What the public site needs to load the Meta Pixel, or undefined when it is off. */
export function publicMetaPixel(site: Site) {
  const m = site.settings.metaPixel;
  if (site.settings.cookieNotice === 'paused') return undefined;
  if (!m?.enabled || !m.pixelId) return undefined;
  return { pixelId: m.pixelId, restricted: pixelRestricted(site) };
}

// ---------- Reddit Pixel ----------

export function validateRedditPixel(input: Partial<RedditPixel> | undefined, current?: RedditPixel): RedditPixel {
  const t: RedditPixel = { enabled: false, ...current, ...input };
  t.pixelId = (t.pixelId ?? '').replace(/\s+/g, '').toLowerCase() || undefined;
  if (t.pixelId && !/^[at]2_[a-z0-9]{4,30}$/.test(t.pixelId)) throw new RuleError('bad_reddit_pixel', 'The Reddit Pixel ID looks like a2_abc123xyz.');
  if (t.enabled && !t.pixelId) throw new RuleError('no_reddit_pixel', 'Add the Reddit Pixel ID first.');
  t.enabled = !!t.enabled;
  if (t.serverSignups !== undefined) t.serverSignups = !!t.serverSignups;
  return t;
}

/**
 * One finished sign-up for the Reddit Conversions API, with nothing that points to a person: no email, phone,
 * IP address, browser details, click id or member id. conversion_id is a fresh random value used once.
 */
export function anonymousRedditSignup(at: Date, random: () => string): RedditServerEvent {
  return { event_at: at.getTime(), action_source: 'WEBSITE', type: { tracking_type: 'SIGN_UP' }, metadata: { conversion_id: random() } };
}

/** What the public site needs to load the Reddit Pixel, or undefined when it is off. */
export function publicRedditPixel(site: Site) {
  const r = site.settings.redditPixel;
  if (site.settings.cookieNotice === 'paused') return undefined;
  if (!r?.enabled || !r.pixelId) return undefined;
  return { pixelId: r.pixelId };
}

/**
 * One finished sign-up for the Meta Conversions API, with nothing that points to a person: no email, phone,
 * name, IP address, browser details, Facebook cookie or member id. Meta needs at least one "customer
 * information" field, so external_id is a fresh random value used once and kept nowhere: it can't be linked
 * to the member, to another event or to anything else. action_source is "other" because a "website" event
 * must carry the visitor's browser details. Meta can count these sign-ups but can't tie one to anyone.
 */
export function anonymousSignupEvent(at: Date, random: () => string): MetaServerEvent {
  return {
    event_name: 'CompleteRegistration',
    event_time: Math.floor(at.getTime() / 1000),
    event_id: random(),
    action_source: 'other',
    user_data: { external_id: random() },
  };
}

/** The clickable preview: pretends every site has a token and Meta takes every event. Nothing is sent. */
export const previewConversions: ConversionSender = {
  ready: () => true,
  async send(_site, _pixel, events) { return { received: events.length }; },
};

/** Cookie popup setting: ask (default), paused (no popup, trackers off) or auto (no popup, trackers on). */
export function cookieNoticeOf(site: Site): CookieNotice {
  const c = site.settings.cookieNotice;
  return c === 'paused' || c === 'auto' ? c : 'ask';
}

// ---------- Dashboard ----------

const emptyDay = (day: string): KpiDay => ({ day, views: 0, visitors: 0, visits: 0, signups: 0, signIns: 0, active: 0, messages: 0, photos: 0, moderation: 0 });
const emptyTotals = () => Object.fromEntries(KPI_METRICS.map((k) => [k, { now: 0, before: 0 }])) as SiteDashboard['totals'];

/**
 * Builds one site's dashboard. `raw` must cover days + compareDays(days), so each total can be compared with
 * the period before it. Today is compared with the daily average of the 7 days before it. Active members is a
 * daily figure, so its total is the daily average.
 */
export function buildSiteDashboard(site: Site, raw: SiteKpiRaw, days: number, today: string): SiteDashboard {
  const from = addDays(today, -(days - 1));
  const cmp = compareDays(days);
  const start = addDays(from, -cmp);
  const byDay = new Map<string, KpiDay>();
  for (let d = start; d <= today; d = addDays(d, 1)) byDay.set(d, emptyDay(d));
  const put = (rows: DayCount[], key: KpiMetric) => { for (const r of rows) { const x = byDay.get(r.day); if (x) x[key] += r.n; } };
  put(raw.signups, 'signups');
  put(raw.signIns, 'signIns');
  put(raw.activeDaily, 'active');
  put(raw.messages, 'messages');
  put(raw.photos, 'photos');
  put(raw.moderationAdded, 'moderation');
  for (const t of raw.traffic) {
    const x = byDay.get(t.day);
    if (x) { x.views += t.views; x.visitors += t.visitors; x.visits += t.visits; }
  }
  const all = [...byDay.values()];
  const current = all.filter((d) => d.day >= from);
  const prior = all.filter((d) => d.day < from);
  const series = all.filter((d) => d.day >= chartFrom(days, today));
  const totals = emptyTotals();
  for (const k of KPI_METRICS) {
    totals[k].now = current.reduce((a, d) => a + d[k], 0);
    // Scaled to the period's length, so Today is set against an average day of the week before.
    totals[k].before = (prior.reduce((a, d) => a + d[k], 0) * days) / cmp;
  }
  totals.active = { now: Math.round(totals.active.now / days), before: Math.round(totals.active.before / days) };
  return {
    siteId: site.id, name: site.name, slug: site.slug, mode: site.settings.mode, days, from, to: today, series, totals,
    members: raw.members, active: raw.active,
    signupsCompleted: raw.signupsCompleted.filter((r) => r.day >= from).reduce((a, r) => a + r.n, 0),
    imported: raw.imported, moderationWaiting: raw.moderationWaiting, moderationWaitingPhotos: raw.moderationWaitingPhotos ?? 0, topPages: raw.topPages, referrers: raw.referrers,
    trafficSince: raw.traffic.find((t) => t.views > 0)?.day,
  };
}

export function emptySiteDashboard(site: Site, days: number, today: string, error: string): SiteDashboard {
  const raw: SiteKpiRaw = {
    members: 0, signups: [], signupsCompleted: [], imported: { total: 0, returned: 0, days: [] }, active: { day: 0, week: 0, month: 0, period: 0 },
    activeDaily: [], signIns: [], messages: [], photos: [], moderationAdded: [], moderationWaiting: 0, traffic: [], topPages: [], referrers: [],
  };
  return { ...buildSiteDashboard(site, raw, days, today), error };
}

/** Adds sites together. Each site's numbers still come only from its own database. */
export function combineDashboards(sites: SiteDashboard[], days: number, today: string): NetworkDashboard {
  const from = addDays(today, -(days - 1));
  const series: KpiDay[] = [];
  for (let d = chartFrom(days, today); d <= today; d = addDays(d, 1)) series.push(emptyDay(d));
  const totals = emptyTotals();
  for (const s of sites) {
    s.series.forEach((d, i) => { for (const k of KPI_METRICS) series[i][k] += d[k]; });
    for (const k of KPI_METRICS) { totals[k].now += s.totals[k].now; totals[k].before += s.totals[k].before; }
  }
  const sum = (f: (s: SiteDashboard) => number) => sites.reduce((a, s) => a + f(s), 0);
  return {
    days, from, to: today, series, totals,
    members: sum((s) => s.members),
    active: { day: sum((s) => s.active.day), week: sum((s) => s.active.week), month: sum((s) => s.active.month), period: sum((s) => s.active.period) },
    moderationWaiting: sum((s) => s.moderationWaiting),
    moderationWaitingPhotos: sum((s) => s.moderationWaitingPhotos ?? 0),
    sites,
  };
}
