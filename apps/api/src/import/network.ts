// Sign-in countries for old-site members, for a one-time "does this fit their profile?" check.
// The old databases logged member IPs. The extractor looks each one up in the local IP database
// (see ../ipintel.ts) and puts only the result in the bundle: countries, how often, when last, and
// whether a network was a VPN or hosting provider. No IP address leaves the throwaway runner.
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
