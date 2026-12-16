// Education (Jeff, Dec 15 2026): members asked for their own education and the education they'd like in a partner.
// Education is one answer, shown on profiles and a Browse filter. "Education I'd like in a partner" is pick-several,
// shown on profiles, and starts the member's Browse Education filter. Both optional. On every mainstream site.
//
// The old sites asked both (question 15 "Education", and "About My Match" > Education), so answers members gave there
// come back through the importer (legacyEducation) and, for members already here, `fill-answers`.
import type { ProfileFieldDef, Site } from './types';

export const EDUCATION_KEY = 'education';
export const EDUCATION_WANTED_KEY = 'education_wanted';
export const EDUCATION_LEVELS = [
  'High school', 'Trade or technical school', 'Some college', "Associate's degree", "Bachelor's degree", 'Graduate degree', 'Doctorate',
];
export const EDUCATION_OPTIONS = [...EDUCATION_LEVELS, 'Prefer not to say'];
export const ANY_EDUCATION = "Doesn't matter";
export const EDUCATION_WANTED_OPTIONS = [...EDUCATION_LEVELS, ANY_EDUCATION];
/** The sites that get the questions. SwingAndScore keeps its own lifestyle list. */
export const EDUCATION_SITES = ['afterh', 'hfriends', 'datealittle', 'player2dating'];

export function educationField(order: number, perPerson = false): ProfileFieldDef {
  return {
    key: EDUCATION_KEY, label: 'Education', type: 'select', options: [...EDUCATION_OPTIONS],
    filterable: true, showOnProfile: true, ...(perPerson ? { perPerson } : {}), section: 'details', order,
  };
}
export function educationWantedField(order: number): ProfileFieldDef {
  return {
    key: EDUCATION_WANTED_KEY, label: "Education I'd like in a partner", type: 'multiselect', options: [...EDUCATION_WANTED_OPTIONS],
    exclusive: [ANY_EDUCATION], showOnProfile: true, section: 'details', order,
  };
}

/**
 * The Browse Education filter a member starts with: the levels they'd like in a partner, or nothing when they didn't
 * say or it doesn't matter. Only levels the site's Education question still offers.
 */
export function startingEducationFilter(site: Pick<Site, 'fields'>, fields: Record<string, unknown> | undefined): string[] {
  const own = site.fields.find((f) => f.key === EDUCATION_KEY && f.filterable);
  const want = fields?.[EDUCATION_WANTED_KEY];
  if (!own || !Array.isArray(want) || want.includes(ANY_EDUCATION)) return [];
  return want.filter((v): v is string => typeof v === 'string' && !!own.options?.includes(v));
}

/** Order halfway between `after` and the next question, so a new question lands right behind it. */
export function orderAfter(site: Site, afterKeys: string[]): number {
  const after = afterKeys.map((k) => site.fields.find((f) => f.key === k)).find(Boolean);
  const all = site.fields.map((f) => f.order);
  if (!after) return Math.max(0, ...all) + 1;
  const next = all.filter((o) => o > after.order);
  return next.length ? (after.order + Math.min(...next)) / 2 : after.order + 1;
}

const MARK = 'education-v1';

/**
 * Once per mainstream site: Education and "Education I'd like in a partner", after the kids questions. On a site with
 * couple profiles where each partner gives their own height (AfterH), each partner gives their own education too.
 * Marked as done, so an admin who later renames, edits or deletes them keeps the change.
 */
export function upgradeEducationFields(site: Site): boolean {
  if (site.upgrades?.includes(MARK) || !EDUCATION_SITES.includes(site.slug)) return false;
  const perPerson = !!site.fields.find((f) => f.key === 'height')?.perPerson;
  if (!site.fields.some((f) => f.key === EDUCATION_KEY)) {
    site.fields.push(educationField(orderAfter(site, ['kids_plans', 'kids', 'body_type', 'height']), perPerson));
  }
  if (!site.fields.some((f) => f.key === EDUCATION_WANTED_KEY)) {
    site.fields.push(educationWantedField(orderAfter(site, [EDUCATION_KEY, 'kids_plans', 'kids'])));
  }
  site.upgrades = [...(site.upgrades ?? []), MARK];
  return true;
}
