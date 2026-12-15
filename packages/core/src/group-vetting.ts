// Vetting hints for group organizers and moderators (Jeff, Dec 15 2026). Each join request shows a few
// coarse, privacy-safe flags so a volunteer can spot bots, scammers and people far outside the group's area:
// where the profile says they live against the group's area, the country (and, for the US and Canada, the
// state) they sign in from, VPNs, brand-new accounts and the like.
//
// What organizers never see: emails, IP addresses, network names, like or message counts, moderation detail,
// admin notes or the "Watching" marker. The site's own safety checks show up only as one plain line with no
// reasons. Plain functions, no database, like network-risk.ts.
import { countryName, placeLabel } from './geo';
import { milesBetween } from './rules';
import { STATES_PROVINCES, type Group, type Member, type PlaceChange } from './types';

/** How far from the group's main city a member can live and still count as in its area, unless the admin sets it. */
export const GROUP_DEFAULT_RADIUS_MILES = 75;
/** Accounts younger than this are "brand new". */
export const VET_NEW_ACCOUNT_DAYS = 7;

export type VetCode = 'in_area' | 'outside_area' | 'no_location' | 'signin_here' | 'signin_abroad' | 'signin_state' | 'vpn'
  | 'moved_in' | 'location_changed' | 'new_account' | 'no_photo' | 'short_answers' | 'safety_check' | 'id_verified';
/** good: reassuring. warn: worth a look. alert: likely not who they say. */
export type VetTone = 'good' | 'warn' | 'alert';
export interface VetFlag { code: VetCode; tone: VetTone; label: string; text: string }

export type VetGroup = Pick<Group, 'city' | 'region' | 'country' | 'lat' | 'lng' | 'radiusMiles'>;
export type VetMember = Pick<Member, 'city' | 'region' | 'country' | 'lat' | 'lng' | 'network' | 'createdAt'> & {
  hasPhoto: boolean;
  idVerified: boolean;
  /** The site's safety checks have the account open for review (possible scammer, niche hold...). No details. */
  underReview: boolean;
  answers: string[];
  /** Earlier profile locations (Member.locationLog). */
  locationLog?: PlaceChange[];
  /** When they asked to join. */
  askedAt?: string;
};

/** Changes kept: this many, for this long. */
export const LOCATION_LOG_MAX = 6;
export const LOCATION_LOG_DAYS = 180;
/** A move into the area this close to asking to join (or after asking) reads as gaming the area check. */
export const MOVED_IN_DAYS = 14;

/** Adds the member's current place to their change log, before it changes. Returns the new log. */
export function noteLocationChange(m: Pick<Member, 'city' | 'region' | 'country' | 'lat' | 'lng' | 'locationLog'>, now: Date): PlaceChange[] {
  const cutoff = now.getTime() - LOCATION_LOG_DAYS * DAY;
  const keep = (m.locationLog ?? []).filter((c) => Date.parse(c.at) >= cutoff);
  return [{ at: now.toISOString(), city: m.city, region: m.region, country: m.country || 'US', lat: m.lat, lng: m.lng }, ...keep].slice(0, LOCATION_LOG_MAX);
}

const stateName = (country: string, code: string) => STATES_PROVINCES.find((p) => p.country === country && p.code === code)?.name ?? code;
const home = (c: string | undefined) => { const u = (c || 'US').toUpperCase(); return ['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM'].includes(u) ? 'US' : u; };
const DAY = 86_400_000;

/** The flags for one join request, alerts first, then warnings, then the good news. */
export function vetFlags(g: VetGroup, m: VetMember, now: Date): VetFlag[] {
  const out: VetFlag[] = [];
  const radius = g.radiusMiles && g.radiusMiles > 0 ? g.radiusMiles : GROUP_DEFAULT_RADIUS_MILES;
  const place = [m.city, m.region].filter(Boolean).join(', ');

  // 1. Where the profile says they live, against the group's area
  if (!m.city && !m.lat && !m.lng) {
    out.push({ code: 'no_location', tone: 'warn', label: 'No location', text: 'Their profile doesn\'t say where they live.' });
  } else if (g.lat != null && g.lng != null && (m.lat || m.lng)) {
    const miles = Math.round(milesBetween({ lat: g.lat, lng: g.lng }, m));
    if (miles > radius) {
      out.push({ code: 'outside_area', tone: 'warn', label: 'Outside the area', text: `Profile says ${place || 'somewhere else'}: about ${miles} miles from ${g.city}, outside the group's ${radius}-mile area.` });
    } else {
      out.push({ code: 'in_area', tone: 'good', label: 'In the area', text: `Profile says ${place}: about ${miles} miles from ${g.city}.` });
    }
  } else if (home(m.country) !== home(g.country)) {
    out.push({ code: 'outside_area', tone: 'warn', label: 'Outside the area', text: `Profile says ${place || countryName(home(m.country))}, ${countryName(home(m.country))}: not in the group's country.` });
  }

  // 1b. Changed their location lately (Jeff: someone who moves their ZIP into the area to get past the check)
  const log = (m.locationLog ?? []).filter((c) => now.getTime() - Date.parse(c.at) < 30 * DAY);
  if (log.length) {
    const asked = m.askedAt ? Date.parse(m.askedAt) : now.getTime();
    const inArea = (p: { lat: number; lng: number }) => g.lat != null && g.lng != null && milesBetween({ lat: g.lat, lng: g.lng }, p) <= radius;
    const movedIn = log.find((c) => Date.parse(c.at) >= asked - MOVED_IN_DAYS * DAY && !inArea(c) && (m.lat || m.lng) && inArea(m));
    const days = (iso: string) => { const d = Math.round((asked - Date.parse(iso)) / DAY); return d > 0 ? `${d} day${d === 1 ? '' : 's'} before asking to join` : d === 0 ? 'the day they asked to join' : 'after asking to join'; };
    if (movedIn) {
      out.push({ code: 'moved_in', tone: 'alert', label: 'Moved into the area', text: `Changed their profile location into the group's area ${days(movedIn.at)}. It said ${placeLabel(movedIn)} before.` });
    } else {
      const latest = log[0];
      out.push({ code: 'location_changed', tone: 'warn', label: 'Changed location', text: log.length > 1
        ? `Changed their profile location ${log.length} times in the last 30 days. It said ${placeLabel(latest)} before the last change.`
        : `Changed their profile location in the last 30 days. It said ${placeLabel(latest)} before.` });
    }
  }

  // 2. Where they sign in from (last 180 days). The country is reliable; the state is a hint.
  const net = m.network;
  const stated = home(m.country);
  const seen = [...new Set((net?.countries ?? []).map((c) => home(c.code)))];
  if (seen.length && !seen.includes(stated)) {
    out.push({ code: 'signin_abroad', tone: 'alert', label: 'Another country', text: `Signs in from ${seen.map(countryName).join(' and ')}, but their profile says ${countryName(stated)}.` });
  } else if (seen.length && (stated === 'US' || stated === 'CA') && m.region) {
    const regions = (net?.regions ?? []).filter((r) => home(r.country) === stated);
    const total = regions.reduce((n, r) => n + r.count, 0);
    const inState = regions.some((r) => r.code === m.region);
    // two or more home-internet sign-ins, none of them in the state on the profile: a hint, never proof
    if (total >= 2 && !inState) {
      const top = [...regions].sort((a, b) => b.count - a.count)[0];
      out.push({ code: 'signin_state', tone: 'warn', label: 'Different state',
        text: `Usually signs in from ${stateName(stated, top.code)}, but their profile says ${stateName(stated, m.region)}. Could be travel or a work network, so ask.` });
    } else if (inState) {
      out.push({ code: 'signin_here', tone: 'good', label: 'Same state', text: `Signs in from ${stateName(stated, m.region)}, the state on their profile.` });
    }
  }
  const cutoff = now.getTime() - 180 * DAY;
  const recent = (iso?: string) => !!iso && Date.parse(iso) >= cutoff;
  if (recent(net?.torAt) || recent(net?.hosting?.lastAt)) {
    out.push({ code: 'vpn', tone: 'warn', label: 'Uses a VPN', text: 'Signs in through a VPN or hidden network, so we can\'t confirm where they are.' });
  }

  // 3. The account itself
  if (m.underReview) out.push({ code: 'safety_check', tone: 'alert', label: 'Safety check', text: 'The site\'s safety checks flagged this account and the site team is looking at it. Waiting a day or two is fine.' });
  if (m.createdAt && now.getTime() - Date.parse(m.createdAt) < VET_NEW_ACCOUNT_DAYS * DAY) {
    out.push({ code: 'new_account', tone: 'warn', label: 'Brand-new account', text: 'Joined the site this week.' });
  }
  if (!m.hasPhoto) out.push({ code: 'no_photo', tone: 'warn', label: 'No photo', text: 'No profile photo yet.' });
  if (m.answers.length && m.answers.every((a) => a.replace(/[^\p{L}\p{N}]/gu, '').length < 4)) {
    out.push({ code: 'short_answers', tone: 'warn', label: 'One-word answers', text: 'Answered the group\'s questions with a word or less.' });
  }
  if (m.idVerified) out.push({ code: 'id_verified', tone: 'good', label: 'ID verified', text: 'Checked their photo ID against a selfie.' });

  const order: Record<VetTone, number> = { alert: 0, warn: 1, good: 2 };
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}
