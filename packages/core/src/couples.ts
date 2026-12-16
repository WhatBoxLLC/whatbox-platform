// Couple profiles: one account for two people, in any combination. Only on sites with settings.couples
// (SwingAndScore). Person one is the member's own gender, birth year and fields; person two is member.partner.
import { COUPLE_MIXES, type CoupleMix, type Gender, type Member, type ProfileFieldDef, type Site } from './types';
import { friendly420Field, smokingField } from './lifestyle';

export const couplesOn = (site: Site) => !!site.settings.couples;
export const isCouple = (m: Pick<Member, 'kind' | 'partner'>): boolean => m.kind === 'couple' && !!m.partner;

const side = (g: Gender): 'f' | 'm' | 'x' => (g === 'woman' || g === 'trans_mtf' ? 'f' : g === 'man' || g === 'trans_ftm' ? 'm' : 'x');

export function coupleMix(a: Gender, b: Gender): CoupleMix {
  const pair = [side(a), side(b)].sort().join('');
  return pair === 'fm' ? 'mf' : pair === 'ff' ? 'ff' : pair === 'mm' ? 'mm' : 'other';
}

export function mixOf(m: Pick<Member, 'kind' | 'partner' | 'gender'>): CoupleMix | null {
  return isCouple(m) ? coupleMix(m.gender, m.partner!.gender) : null;
}

/** Ages of everyone on the profile: one for a single, two for a couple. */
export function agesOf(m: Pick<Member, 'kind' | 'partner' | 'birthYear'>, year: number): number[] {
  const ages = [year - m.birthYear];
  if (isCouple(m)) ages.push(year - m.partner!.birthYear);
  return ages;
}

/** A couple fits an age range when either partner does. */
export function fitsAges(m: Pick<Member, 'kind' | 'partner' | 'birthYear'>, year: number, min: number, max: number): boolean {
  return agesOf(m, year).some((a) => a >= min && a <= max);
}

/** Whether a profile is one of the kinds someone wants to meet. */
export function seeks(want: { seeking?: Gender[]; seekingCouples?: CoupleMix[] }, m: Pick<Member, 'kind' | 'partner' | 'gender'>): boolean {
  const mix = mixOf(m);
  return mix ? (want.seekingCouples ?? []).includes(mix) : (want.seeking ?? []).includes(m.gender);
}

/** Two-way match (Cyn's feedback, Dec 16 2026): the other person also wants to meet someone like the viewer.
 *  Someone with no "who you want to meet" saved at all counts as open to anyone, so they don't vanish. */
export function seeksBack(
  them: { seeking?: Gender[]; seekingCouples?: CoupleMix[] },
  viewer: Pick<Member, 'kind' | 'partner' | 'gender'>,
): boolean {
  if (!them.seeking?.length && !them.seekingCouples?.length) return true;
  return seeks(them, viewer);
}

/** A field value on a profile: for couples, a per-person field matches if either partner's answer does. */
export function fieldValues(def: ProfileFieldDef, m: Pick<Member, 'kind' | 'partner' | 'fields'>): (string | string[] | number | boolean)[] {
  const out = [m.fields[def.key]];
  if (def.perPerson && isCouple(m)) out.push(m.partner!.fields[def.key]);
  return out.filter((v) => v !== undefined && v !== '');
}

// ---------- Couples on mainstream sites ----------

/** Sites that turned couple profiles on later (Jeff, Dec 12 2026: AfterH), and the questions each partner answers. */
export const LATER_COUPLE_SITES: Record<string, string[]> = { afterh: ['hsv_status', 'height', 'body_type', 'education', 'income', 'smoking', 'friendly_420'] };
const COUPLES_MARK = 'couples-v1';

/**
 * Once per site: turns couple profiles on and makes each partner answer their own status, height, smoking and 420.
 * Marked as done, so an admin who later turns couples off, or changes a question, keeps the change.
 */
export function upgradeCoupleSites(site: Site): boolean {
  const each = LATER_COUPLE_SITES[site.slug];
  if (!each || site.upgrades?.includes(COUPLES_MARK)) return false;
  site.settings = { ...site.settings, couples: true };
  for (const f of site.fields) if (each.includes(f.key)) f.perPerson = true;
  site.upgrades = [...(site.upgrades ?? []), COUPLES_MARK];
  return true;
}

// ---------- SwingAndScore profile fields ----------

/** Lifestyle fields for a swingers site. Body details are per person; the rest describe the profile. */
export function lifestyleFields(start = 1): ProfileFieldDef[] {
  let o = start;
  return [
    { key: 'orientation', label: 'Orientation', type: 'select', options: ['Straight', 'Bi-curious', 'Bisexual', 'Gay or lesbian', 'Pansexual', 'Prefer not to say'], filterable: true, showOnProfile: true, perPerson: true, section: 'details', order: o++ },
    { key: 'height', label: 'Height', type: 'height', showOnProfile: true, perPerson: true, section: 'details', order: o++ },
    { key: 'body_type', label: 'Body type', type: 'select', options: ['Slim', 'Athletic', 'Average', 'A few extra pounds', 'Curvy', 'Muscular', 'Large'], filterable: true, showOnProfile: true, perPerson: true, section: 'details', order: o++ },
    smokingField(o++, true),
    friendly420Field(o++, true),
    { key: 'experience', label: 'Experience', type: 'select', options: ['New to the lifestyle', 'Some experience', 'Experienced'], filterable: true, showOnProfile: true, section: 'details', order: o++ },
    { key: 'host_travel', label: 'Meeting up', type: 'select', options: ['Can host', 'Can travel', 'Can host or travel', 'Public places first'], filterable: true, showOnProfile: true, section: 'details', order: o++ },
    { key: 'safer_sex', label: 'Safer sex', type: 'select', options: ['Always protection', 'Discuss first', 'Prefer not to say'], showOnProfile: true, section: 'details', order: o++ },
    { key: 'drinking', label: 'Drinking', type: 'select', options: ['Never', 'Socially', 'Regularly'], showOnProfile: true, section: 'details', order: o++ },
    {
      key: 'interests', label: 'Into', type: 'multiselect',
      options: ['Friends first', 'Soft swap', 'Full swap', 'Same room', 'Separate room', 'Threesomes', 'Groups', 'Watching', 'Being watched', 'Parties', 'Clubs', 'Takeovers and resorts', 'Travel', 'Online only'],
      filterable: true, showOnProfile: true, section: 'interests', order: o++,
    },
  ];
}

/** "40" for a single, "40 & 36" for a couple: what follows the name on cards. */
export const agesLabel = (c: { age: number; couple?: { ages: [number, number] } }): string =>
  c.couple ? `${c.couple.ages[0]} & ${c.couple.ages[1]}` : String(c.age);
/** "MF couple" and so on, or '' for a single. */
export const coupleLabel = (c: { couple?: { mix: CoupleMix } }): string =>
  c.couple ? COUPLE_MIXES.find((x) => x.value === c.couple!.mix)!.short : '';
