// Admin "Total members" breakdown: members counted by country, then by state / province / region.
// Each site's numbers come from that site's own database; nothing here mixes sites.
import { countryName } from './geo';
import { STATES_PROVINCES, type KpiDetailPerson } from './types';

/** One country / region pair as stored on member records, with how many members have it. */
export interface PlaceCountRaw { country: string; region: string; n: number }

export interface MemberPlaceRegion {
  /** Stable key for the list request: a state/province code for the US and Canada, the region text otherwise, '' when none. */
  key: string;
  name: string;
  n: number;
}
export interface MemberPlaceCountry { code: string; name: string; n: number; regions: MemberPlaceRegion[] }
/** Members (not deleted) on one site by place, biggest first. */
export interface MemberPlaces { total: number; countries: MemberPlaceCountry[] }

/** One page of the members in a country, or a state / province / region within it. */
export interface MemberPlaceList {
  country: string;
  region?: string;
  /** "Texas, USA", "Ontario, Canada", "Germany", "No state given, USA". */
  label: string;
  total: number;
  page: number;
  perPage: number;
  people: KpiDetailPerson[];
}

export const NO_REGION = 'No state or region given';

/** Older member records have no country: they were all in the US. */
export const placeCountry = (raw: string | undefined | null) => ((raw ?? '').trim() || 'US').toUpperCase();

/** Same state or province however it was typed ("TX", "tx", "Texas"); other regions by their text, ignoring case. */
export function placeRegion(country: string, raw: string | undefined | null): { key: string; name: string } {
  const v = (raw ?? '').trim();
  if (!v) return { key: '', name: NO_REGION };
  if (country === 'US' || country === 'CA') {
    const hit = STATES_PROVINCES.find((p) => p.country === country && (p.code === v.toUpperCase() || p.name.toLowerCase() === v.toLowerCase()));
    if (hit) return { key: hit.code, name: hit.name };
  }
  return { key: v.toLowerCase(), name: v };
}

const SHORT: Record<string, string> = { US: 'USA', GB: 'UK', AE: 'UAE' };

export function placeListLabel(country: string, regionName?: string) {
  const c = SHORT[country] ?? countryName(country);
  return regionName ? `${regionName}, ${c}` : c;
}

/** Groups the stored pairs into countries and regions, biggest first (ties by name). */
export function groupPlaces(rows: PlaceCountRaw[]): MemberPlaces {
  const countries = new Map<string, { n: number; regions: Map<string, MemberPlaceRegion> }>();
  let total = 0;
  for (const r of rows) {
    if (!r.n) continue;
    const code = placeCountry(r.country);
    const reg = placeRegion(code, r.region);
    const c = countries.get(code) ?? { n: 0, regions: new Map() };
    c.n += r.n;
    const x = c.regions.get(reg.key) ?? { key: reg.key, name: reg.name, n: 0 };
    x.n += r.n;
    c.regions.set(reg.key, x);
    countries.set(code, c);
    total += r.n;
  }
  // "None given" goes last whatever its size, so the real places lead.
  const byCount = <T extends { n: number; name: string }>(a: T, b: T) => b.n - a.n || a.name.localeCompare(b.name);
  return {
    total,
    countries: [...countries].map(([code, c]) => ({
      code, name: countryName(code), n: c.n,
      regions: [...c.regions.values()].sort((a, b) => (a.key === '' ? 1 : 0) - (b.key === '' ? 1 : 0) || byCount(a, b)),
    })).sort(byCount),
  };
}

/** The stored country / region values that make up a place, so the database can be asked for exactly those members. */
export function rawValuesFor(rows: PlaceCountRaw[], country: string, regionKey?: string) {
  const countries = new Set<string>();
  const regions = new Set<string>();
  let regionName: string | undefined;
  for (const r of rows) {
    const code = placeCountry(r.country);
    if (code !== country) continue;
    const reg = placeRegion(code, r.region);
    if (regionKey !== undefined && reg.key !== regionKey) continue;
    countries.add(r.country ?? '');
    regions.add(r.region ?? '');
    if (regionKey !== undefined) regionName = reg.name;
  }
  return { countries: [...countries], regions: regionKey === undefined ? undefined : [...regions], regionName };
}
