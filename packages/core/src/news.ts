// Site news on the member home page: who a post is for, and how that reads to an admin.
import { countryName, lookupPostal } from './geo';
import { GENDERS, type Member, type NewsAudience, type NewsPost, type Tier } from './types';
import { ageFromBirthYear, milesBetween, RuleError } from './rules';

/** How many posts the home page shows before "See all news". */
export const HOME_NEWS_LIMIT = 3;
/** A post counts as new for this long after it went out. */
export const NEWS_NEW_DAYS = 7;

/** Does this post show to this member right now? */
export function newsShowsTo(p: NewsPost, m: Member, now: Date): boolean {
  if (p.status !== 'published') return false;
  const at = now.toISOString();
  if (p.startsAt && p.startsAt > at) return false;
  if (p.endsAt && p.endsAt <= at) return false;
  return fitsAudience(p.audience, m, now);
}

export function fitsAudience(a: NewsAudience, m: Member, now: Date): boolean {
  if (a.genders?.length) {
    // On couple sites a couple fits if either of them does.
    const theirs = [m.gender, ...(m.kind === 'couple' && m.partner?.gender ? [m.partner.gender] : [])];
    if (!theirs.some((g) => a.genders!.includes(g))) return false;
  }
  if (a.countries?.length && !a.countries.includes((m.country || 'US').toUpperCase())) return false;
  if (a.regions?.length && !a.regions.some((r) => r.toUpperCase() === (m.region ?? '').trim().toUpperCase())) return false;
  if (a.near) {
    if (!(m.lat || m.lng)) return false;
    if (milesBetween(a.near, m) > a.near.miles) return false;
  }
  if (a.ageMin || a.ageMax) {
    const age = ageFromBirthYear(m.birthYear, now);
    if (a.ageMin && age < a.ageMin) return false;
    if (a.ageMax && age > a.ageMax) return false;
  }
  if (a.tiers?.length && !a.tiers.includes(m.tier ?? 'free')) return false;
  return true;
}

/** "Everyone", or e.g. "Women · TX, OK · 30 to 55". */
export function audienceLabel(a: NewsAudience, tierLabels?: Partial<Record<Tier, string>>): string {
  const parts: string[] = [];
  if (a.genders?.length) parts.push(a.genders.map((g) => GENDERS.find((x) => x.value === g)?.plural ?? g).join(', '));
  if (a.near) parts.push(`within ${a.near.miles} mi of ${a.near.label}`);
  if (a.regions?.length) parts.push(a.regions.join(', '));
  if (a.countries?.length) parts.push(a.countries.map(countryName).join(', '));
  if (a.ageMin || a.ageMax) parts.push(a.ageMin && a.ageMax ? `${a.ageMin} to ${a.ageMax}` : a.ageMin ? `${a.ageMin}+` : `up to ${a.ageMax}`);
  if (a.tiers?.length) parts.push(a.tiers.map((t) => tierLabels?.[t] ?? t).join(', ') + ' members');
  return parts.length ? parts.join(' · ') : 'Everyone';
}

/** Cleans up an audience typed in admin. Throws a RuleError a person can act on. */
export function cleanAudience(input: unknown): NewsAudience {
  const a = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const list = (v: unknown, max: number) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [])
    .map((x) => String(x).trim()).filter(Boolean).slice(0, max);
  const out: NewsAudience = {};
  const genders = list(a.genders, 10).filter((g) => GENDERS.some((x) => x.value === g)) as NewsAudience['genders'];
  if (genders!.length) out.genders = [...new Set(genders)];
  const countries = list(a.countries, 30).map((c) => c.toUpperCase());
  if (countries.some((c) => !/^[A-Z]{2}$/.test(c))) throw new RuleError('bad_country', 'Countries are two-letter codes, like US or CA.');
  if (countries.length) out.countries = [...new Set(countries)];
  const regions = list(a.regions, 60).map((r) => r.toUpperCase().slice(0, 40));
  if (regions.length) out.regions = [...new Set(regions)];
  const near = a.near as { postal?: unknown; miles?: unknown } | undefined;
  if (near && String(near.postal ?? '').trim()) {
    const postal = String(near.postal).trim().slice(0, 5);
    const z = lookupPostal(postal);
    if (!z) throw new RuleError('bad_postal', `We don't know the ZIP code ${postal}.`);
    const miles = Math.round(Number(near.miles) || 50);
    if (miles < 1 || miles > 1000) throw new RuleError('bad_miles', 'Pick a distance between 1 and 1,000 miles.');
    out.near = { postal, miles, lat: z.lat, lng: z.lng, label: `${z.city}, ${z.region} ${postal}` };
  }
  const age = (v: unknown) => { const n = Math.round(Number(v)); return n >= 18 && n <= 120 ? n : undefined; };
  const ageMin = a.ageMin ? age(a.ageMin) : undefined;
  const ageMax = a.ageMax ? age(a.ageMax) : undefined;
  if ((a.ageMin && !ageMin) || (a.ageMax && !ageMax)) throw new RuleError('bad_age', 'Ages are from 18 to 120.');
  if (ageMin && ageMax && ageMin > ageMax) throw new RuleError('bad_age', 'The youngest age is above the oldest.');
  if (ageMin) out.ageMin = ageMin;
  if (ageMax) out.ageMax = ageMax;
  const tiers = list(a.tiers, 3).filter((t) => t === 'free' || t === 'paid' || t === 'vip') as Tier[];
  if (tiers.length && tiers.length < 3) out.tiers = [...new Set(tiers)];
  return out;
}
