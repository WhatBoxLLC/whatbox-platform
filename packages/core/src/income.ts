// Income (Jeff, Dec 16 2026): a member asked to filter men by income. One optional answer in yearly ranges, kept off
// the profile unless the member turns on "Show my income on my profile" (it's private), and a Browse filter that every member can use (not a Paid feature). "Prefer not to say" is always there,
// and it's never required. On every mainstream site.
//
// Sites are worldwide, so the ranges are US dollars and say so; members elsewhere pick the closest range.
import type { Member, ProfileFieldDef, Site } from './types';
import { orderAfter } from './education';

export const INCOME_KEY = 'income';
export const INCOME_RANGES = [
  'Under $25,000', '$25,000 to $50,000', '$50,000 to $75,000', '$75,000 to $100,000',
  '$100,000 to $150,000', '$150,000 to $250,000', '$250,000 or more',
];
export const INCOME_OPTIONS = [...INCOME_RANGES, 'Prefer not to say'];
/** The sites that get the question. SwingAndScore keeps its own lifestyle list. */
export const INCOME_SITES = ['afterh', 'hfriends', 'datealittle', 'player2dating'];

export function incomeField(order: number, perPerson = false): ProfileFieldDef {
  return {
    key: INCOME_KEY, label: 'Income (US$ a year)', type: 'select', options: [...INCOME_OPTIONS],
    filterable: true, showOnProfile: true, ...(perPerson ? { perPerson } : {}), section: 'details', order,
  };
}

const MARK = 'income-v1';

/**
 * Once per mainstream site: adds Income right after the education questions. On a site with couple profiles where each
 * partner gives their own height (AfterH), each partner gives their own income too. Marked as done, so an admin who
 * later renames, edits or deletes it keeps the change.
 */
export function upgradeIncomeField(site: Site): boolean {
  if (site.upgrades?.includes(MARK) || !INCOME_SITES.includes(site.slug)) return false;
  if (!site.fields.some((f) => f.key === INCOME_KEY)) {
    const perPerson = !!site.fields.find((f) => f.key === 'height')?.perPerson;
    site.fields.push(incomeField(orderAfter(site, ['education_wanted', 'education', 'kids_plans', 'kids']), perPerson));
  }
  site.upgrades = [...(site.upgrades ?? []), MARK];
  return true;
}

/** Income stays off the profile (and Discover cards) unless the member chose to show it. Browse filtering still uses it. */
export const keptPrivate = (def: Pick<ProfileFieldDef, 'key'>, m: Pick<Member, 'showIncome'>): boolean => def.key === INCOME_KEY && !m.showIncome;
