// Sign-in countries for old-site members, for a one-time "does this fit their profile?" check.
// The old databases logged member IPs. The extractor looks each one up in the local IP database
// (see ../ipintel.ts) and puts only the result in the bundle: countries, how often, when last, and
// whether a network was a VPN or hosting provider. No IP address leaves the throwaway runner.
import { isIP } from 'node:net';
import type { MemberNetwork } from '@whatbox/core';
import type { LocalIpIntel } from '../ipintel';

/** At most this many countries per member, most used first, so their home country is never cut off. */
const MAX = 10;

/** Old IPs are often stored as numbers (MySQL INET_ATON / ip2long). */
export function ipFromLegacy(v: unknown): string | null {
  if (typeof v === 'number' || (typeof v === 'string' && /^\d{5,10}$/.test(v))) {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0 || n > 0xffffffff) return null;
    return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }
  const s = String(v ?? '').trim();
  return s && s.length <= 45 ? s : null;
}

export function networkFromHistory(rows: { ip: unknown; at?: string | null; count?: number }[], intel: LocalIpIntel): MemberNetwork | undefined {
  const byCountry = new Map<string, { code: string; count: number; lastAt: string }>();
  let hosting: { org: string; lastAt: string } | undefined;
  for (const r of rows) {
    const ip = ipFromLegacy(r.ip);
    if (!ip) continue;
    const info = intel.lookup(ip);
    if (!info) continue;
    const at = r.at || new Date(0).toISOString();
    if (info.country) {
      const c = byCountry.get(info.country) ?? { code: info.country, count: 0, lastAt: at };
      c.count += r.count ?? 1;
      if (at > c.lastAt) c.lastAt = at;
      byCountry.set(info.country, c);
    }
    if (info.hosting && info.org && (!hosting || at > hosting.lastAt)) hosting = { org: info.org, lastAt: at };
  }
  const countries = [...byCountry.values()].sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt)).slice(0, MAX);
  if (!countries.length && !hosting) return undefined;
  return hosting ? { countries, hosting } : { countries };
}

/** Addresses change hands: a 2010 address looked up in today's database often names someone else
 *  (old AOL and BlackBerry proxies now show up as Canada), so only recent sign-ins are placed. */
export const RECENT_YEARS = 3;
const DAY = 86_400_000;
const PRIVATE = /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

export interface IpEntry { key: string; ip: unknown; at?: string | null; count?: number; signup?: boolean }

/**
 * Works out, for every member of one old site:
 * - network: countries from sign-ins in the last RECENT_YEARS years only.
 * - sharedSignup: how many accounts signed up from the same address within 30 days of theirs (3+ looks like a farm).
 * Addresses used by 10+ accounts over more than half a year are treated as the old site's own servers,
 * a proxy or a big shared network, and ignored for both. The addresses themselves are not returned.
 */
export function deriveNetworks(entries: IpEntry[], intel: LocalIpIntel, now: Date) {
  const rows = entries.map((e) => ({ ...e, ip: ipFromLegacy(e.ip) })).filter((e): e is IpEntry & { ip: string } => !!e.ip && isIP(e.ip) > 0 && !PRIVATE.test(e.ip));
  const byIp = new Map<string, { keys: Set<string>; first: string; last: string }>();
  for (const r of rows) {
    const at = r.at ?? '';
    const cur = byIp.get(r.ip) ?? { keys: new Set<string>(), first: at || '9', last: at };
    cur.keys.add(r.key);
    if (at && at < cur.first) cur.first = at;
    if (at > cur.last) cur.last = at;
    byIp.set(r.ip, cur);
  }
  const shared = new Set<string>();
  for (const [ip, v] of byIp) if (v.keys.size >= 10 && Date.parse(v.last) - Date.parse(v.first) > 180 * DAY) shared.add(ip);

  const since = new Date(now.getTime() - RECENT_YEARS * 365 * DAY).toISOString();
  const recent = new Map<string, { ip: string; at?: string | null; count?: number }[]>();
  const keys = new Set(rows.map((r) => r.key));
  for (const r of rows) {
    if (shared.has(r.ip) || !r.at || r.at < since) continue;
    (recent.get(r.key) ?? recent.set(r.key, []).get(r.key)!).push(r);
  }
  const networks = new Map<string, MemberNetwork>();
  for (const [k, list] of recent) { const n = networkFromHistory(list, intel); if (n) networks.set(k, n); }

  // sign-up farms: several accounts made from one address within a month
  const signups = new Map<string, { key: string; t: number }[]>();
  for (const r of rows) if (r.signup && r.at && !shared.has(r.ip)) (signups.get(r.ip) ?? signups.set(r.ip, []).get(r.ip)!).push({ key: r.key, t: Date.parse(r.at) });
  const sharedSignup = new Map<string, number>();
  for (const list of signups.values()) {
    if (list.length < 3) continue;
    for (const a of list) {
      const n = list.filter((b) => Math.abs(b.t - a.t) <= 30 * DAY).length;
      if (n >= 3) sharedSignup.set(a.key, Math.max(n, sharedSignup.get(a.key) ?? 0));
    }
  }
  const withOld = [...keys].filter((k) => !networks.has(k)).length;
  return { networks, sharedSignup, sharedAddresses: shared.size, membersOnlyOldOrShared: withOld };
}
