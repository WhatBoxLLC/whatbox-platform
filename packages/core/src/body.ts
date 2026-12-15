// Body type (Jeff, Dec 15 2026): one answer, shown on profiles and a Browse filter, optional. On every mainstream site.
//
// The old sites asked it too (Slender, Average, Muscular, Thick, A few extra pounds, Large). Those wordings stay where
// members liked them, kinder words are added for larger bodies, and "Large" becomes "Plus-size". Answers members gave on
// the old sites are brought back by the importer (legacyBodyType) and, for members already here, by `fill-answers`.
import type { ProfileFieldDef, Site } from './types';

export const BODY_TYPE_KEY = 'body_type';
export const BODY_TYPE_OPTIONS = [
  'Slender', 'Average', 'Athletic', 'Muscular', 'Curvy', 'Thick', 'A few extra pounds', 'Plus-size', 'Prefer not to say',
];
/** Older wordings and the choice each one becomes. */
export const OLD_BODY_TYPES: Record<string, string> = { Large: 'Plus-size', Slim: 'Slender' };
/** The sites that get the question. SwingAndScore already has its own per-partner body type. */
export const BODY_TYPE_SITES = ['afterh', 'hfriends', 'datealittle', 'player2dating'];

export function bodyTypeField(order: number, perPerson = false): ProfileFieldDef {
  return {
    key: BODY_TYPE_KEY, label: 'Body type', type: 'select', options: [...BODY_TYPE_OPTIONS],
    filterable: true, showOnProfile: true, ...(perPerson ? { perPerson } : {}), section: 'details', order,
  };
}

/** A stored body type in today's wording ("Large" becomes "Plus-size"). */
export const currentBodyType = (v: unknown): unknown => (typeof v === 'string' && OLD_BODY_TYPES[v]) || v;

const MARK = 'body-type-v1';

/**
 * Once per mainstream site: adds Body type right after Height. On a site with couple profiles where each partner gives
 * their own height (AfterH), each partner gives their own body type too. Marked as done, so an admin who later renames,
 * edits or deletes it keeps the change.
 */
export function upgradeBodyTypeField(site: Site): boolean {
  if (site.upgrades?.includes(MARK) || !BODY_TYPE_SITES.includes(site.slug)) return false;
  if (!site.fields.some((f) => f.key === BODY_TYPE_KEY)) {
    const height = site.fields.find((f) => f.key === 'height');
    const after = site.fields.filter((f) => height && f.order > height.order).map((f) => f.order);
    // halfway to the next question, so it lands between Height and whatever follows
    const order = height ? (after.length ? (height.order + Math.min(...after)) / 2 : height.order + 1) : Math.max(0, ...site.fields.map((f) => f.order)) + 1;
    site.fields.push(bodyTypeField(order, !!height?.perPerson));
  }
  site.upgrades = [...(site.upgrades ?? []), MARK];
  return true;
}
