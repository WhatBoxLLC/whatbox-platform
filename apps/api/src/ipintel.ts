// Sign-in IP lookups for risk hints, done entirely on our own server: member IPs are never sent anywhere.
// The API downloads free databases into memory and refreshes them in the background:
//   - DB-IP "IP to Country Lite" and "IP to ASN Lite" (CC BY 4.0, no account needed; credited in Owner Admin).
//     https://db-ip.com/db/lite.php  Updated monthly.
//   - DB-IP "IP to City Lite" (same licence), only for the US state or Canadian province of a sign-in, which group
//     organizers see as a coarse "signs in from Ohio, profile says Texas" hint. About 130 MB in memory; GEOIP_CITY=off skips it.
//     Only the state code is kept from it, never the city.
//   - The Tor Project's public list of exit nodes. https://check.torproject.org/torbulkexitlist
// GEOIP_COUNTRY_URL / GEOIP_ASN_URL can point at other copies instead, e.g. MaxMind GeoLite2 (needs a free
// MaxMind account and licence key) or a copy in our own Blob storage. Plain .mmdb, .mmdb.gz and .tar.gz all work.
// If a download fails, lookups simply return less (or nothing) and sign-in carries on as normal.
import { gunzipSync } from 'node:zlib';
import { isIP } from 'node:net';
import { Reader, type AsnResponse, type CityResponse, type CountryResponse } from 'mmdb-lib';
import { isHostingNetwork, isMobileNetwork, isRelayNetwork, STATES_PROVINCES, type IpIntel, type NetworkInfo } from '@whatbox/core';
import { config } from './config';

type CountryRec = CountryResponse;
type AsnRec = AsnResponse;

const DAY = 86_400_000;

/** DB-IP publishes one file per month; early in a month the new one may not be out yet. */
function dbipUrls(kind: 'country' | 'asn' | 'city', now = new Date()): string[] {
  const ym = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return [now, prev].map((d) => `https://download.db-ip.com/free/dbip-${kind}-lite-${ym(d)}.mmdb.gz`);
}

/** Returns the .mmdb bytes from a plain, gzipped or tar.gz download. */
export function unpackMmdb(buf: Buffer): Buffer {
  let b = buf;
  if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b);
  if (b.length > 512 && b.toString('latin1', 257, 262) === 'ustar') {
    for (let off = 0; off + 512 <= b.length;) {
      const name = b.toString('utf8', off, off + 100).replace(/\0.*$/s, '');
      if (!name) break;
      const size = parseInt(b.toString('latin1', off + 124, off + 136).replace(/\0.*$/s, '').trim() || '0', 8);
      if (name.endsWith('.mmdb')) return b.subarray(off + 512, off + 512 + size);
      off += 512 + Math.ceil(size / 512) * 512;
    }
    throw new Error('no .mmdb file in the archive');
  }
  return b;
}

/** City databases name the state in different ways: GeoIP2 subdivisions (DB-IP, MaxMind) or a flat state1 name. */
type CityRec = { country?: { iso_code?: string }; country_code?: string; subdivisions?: { iso_code?: string; names?: { en?: string } }[]; state1?: string };
const STATE_BY_NAME = new Map(STATES_PROVINCES.map((p) => [`${p.country}:${p.name.toLowerCase()}`, p.code]));
const STATE_CODES = new Set(STATES_PROVINCES.map((p) => `${p.country}:${p.code}`));
/** The US state or Canadian province code in a city-database record, or undefined. */
export function stateOf(rec: CityRec | null | undefined, country: string | undefined): string | undefined {
  if (!rec || (country !== 'US' && country !== 'CA')) return undefined;
  const sub = rec.subdivisions?.[0];
  const iso = (sub?.iso_code ?? '').toUpperCase().replace(/^(US|CA)-/, '');
  if (iso && STATE_CODES.has(`${country}:${iso}`)) return iso;
  const name = (sub?.names?.en ?? rec.state1 ?? '').trim().toLowerCase();
  return name ? STATE_BY_NAME.get(`${country}:${name}`) : undefined;
}

/** Addresses that are never a member's real network. */
function isPrivate(ip: string) {
  return /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip)
    || ip === '::1' || /^(fc|fd|fe80)/i.test(ip);
}

export class LocalIpIntel implements IpIntel {
  private country: Reader<CountryRec> | null = null;
  private asn: Reader<AsnRec> | null = null;
  private city: Reader<CityResponse> | null = null;
  private tor = new Set<string>();
  private timers: NodeJS.Timeout[] = [];

  constructor(private opts: { countryUrl?: string; asnUrl?: string; cityUrl?: string; city?: boolean; tor: boolean; fetch?: typeof fetch } = { tor: true }) {}

  /** Loads everything once now, then refreshes in the background (databases weekly, Tor list every 6 hours). */
  start() {
    void this.loadDatabases();
    if (this.opts.tor) void this.loadTor();
    this.timers.push(setInterval(() => void this.loadDatabases(), 7 * DAY).unref());
    if (this.opts.tor) this.timers.push(setInterval(() => void this.loadTor(), DAY / 4).unref());
    return this;
  }
  stop() { for (const t of this.timers) clearInterval(t); }

  /** One-off tools: load the databases (no Tor list, no refresh) and wait. True when the country database loaded. */
  async loadNow() { await this.loadDatabases(); return this.ready; }

  /** For tests and tools: use databases already in hand. */
  useDatabases(country?: Buffer, asn?: Buffer, torExits?: string[], city?: Buffer) {
    if (city) this.city = new Reader<CityResponse>(unpackMmdb(city));
    if (country) this.country = new Reader<CountryRec>(unpackMmdb(country));
    if (asn) this.asn = new Reader<AsnRec>(unpackMmdb(asn));
    if (torExits) this.tor = new Set(torExits);
    return this;
  }

  get ready() { return !!this.country; }

  lookup(rawIp: string): NetworkInfo | null {
    const ip = rawIp.replace(/^::ffff:/i, '');
    if (!isIP(ip) || isPrivate(ip)) return null;
    const out: NetworkInfo = {};
    try {
      const c = this.country?.get(ip);
      // GeoIP2 layout (DB-IP, MaxMind), or the flat country_code some free copies use
      const code = c?.country?.iso_code ?? c?.registered_country?.iso_code ?? (c as { country_code?: string } | null)?.country_code;
      if (code && /^[A-Z]{2}$/.test(code) && code !== 'ZZ') out.country = code;
    } catch { /* bad address for this database */ }
    try {
      const a = this.asn?.get(ip);
      if (a?.autonomous_system_number) {
        out.asn = a.autonomous_system_number;
        out.org = a.autonomous_system_organization?.slice(0, 80);
        if (isRelayNetwork(out.asn, out.org)) out.relay = true;
        else out.hosting = isHostingNetwork(out.asn, out.org);
        if (!out.relay && !out.hosting && isMobileNetwork(out.asn, out.org)) out.mobile = true;
      }
    } catch { /* ignore */ }
    try {
      // state only for home and office networks: a phone's or VPN's state is often wrong
      if (out.country && !out.relay && !out.hosting && !out.mobile) {
        const st = stateOf(this.city?.get(ip) as CityRec | null | undefined, out.country);
        if (st) out.region = st;
      }
    } catch { /* ignore */ }
    if (out.relay) delete out.country; // the relay's location, not the member's
    if (this.tor.has(ip)) out.tor = true;
    return out.country || out.asn || out.tor ? out : null;
  }

  private async download(urls: string[]): Promise<Buffer> {
    const f = this.opts.fetch ?? fetch;
    let last: unknown;
    for (const url of urls) {
      try {
        const res = await f(url, { signal: AbortSignal.timeout(120_000) });
        if (!res.ok) { last = new Error(`HTTP ${res.status}`); continue; }
        return Buffer.from(await res.arrayBuffer());
      } catch (e) { last = e; }
    }
    throw last instanceof Error ? last : new Error('download failed');
  }

  private async loadDatabases() {
    const jobs: [string, string[], (b: Buffer) => void][] = [
      ['country', this.opts.countryUrl ? [this.opts.countryUrl] : dbipUrls('country'), (b) => { this.country = new Reader<CountryRec>(unpackMmdb(b)); }],
      ['asn', this.opts.asnUrl ? [this.opts.asnUrl] : dbipUrls('asn'), (b) => { this.asn = new Reader<AsnRec>(unpackMmdb(b)); }],
    ];
    if (this.opts.city) jobs.push(['city', this.opts.cityUrl ? [this.opts.cityUrl] : dbipUrls('city'), (b) => { this.city = new Reader<CityResponse>(unpackMmdb(b)); }]);
    for (const [name, urls, use] of jobs) {
      try { use(await this.download(urls)); console.log(`[ipintel] ${name} database loaded`); }
      catch (e) { console.warn(`[ipintel] ${name} database not loaded: ${(e as Error).message}. Sign-in risk hints are limited until it loads.`); }
    }
  }

  private async loadTor() {
    try {
      const text = (await this.download(['https://check.torproject.org/torbulkexitlist'])).toString('utf8');
      const ips = text.split(/\s+/).filter((x) => isIP(x));
      if (ips.length) this.tor = new Set(ips);
    } catch (e) { console.warn(`[ipintel] Tor exit list not loaded: ${(e as Error).message}`); }
  }
}

export function createIpIntel(): IpIntel | undefined {
  if (config.geoip === 'off') return undefined;
  return new LocalIpIntel({
    countryUrl: config.geoipCountryUrl || undefined, asnUrl: config.geoipAsnUrl || undefined,
    city: config.geoipCity, cityUrl: config.geoipCityUrl || undefined, tor: config.geoipTor,
  }).start();
}
