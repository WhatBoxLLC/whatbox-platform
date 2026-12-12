// Kids, smoking and "420 Friendly" profile answers (Jeff, Dec 12 2026). Applies to every site.
//
// Kids: a fuller list so people at different life stages match better (part-time vs full-time parents, adult
// children). The old answers "Have kids" and blank answers are moved over once per site (see upgradeMemberAnswers).
// Smoking: adds Vaping. 420 Friendly: a new optional question, a Browse filter, shown on profiles.
import type { Member, ProfileFieldDef, Site } from './types';
import type { SiteRepo } from './repo';

export const KIDS_KEY = 'kids';
export const KIDS_OPTIONS = [
  'None', 'None, open to it', 'Have kids part-time', 'Have kids full-time', 'Have kids, want more', 'Adult children', 'Prefer not to say',
];
/** Older kids answers and the new choice each one becomes. */
export const OLD_KIDS: Record<string, string> = { 'Have kids': 'Have kids full-time' };
/** Older sites' answers that are still choices, so an admin's list keeps them where they were. */
const RETIRED_KIDS = Object.keys(OLD_KIDS);

export const SMOKING_KEY = 'smoking';
export const SMOKING_OPTIONS = ['Never', 'Sometimes', 'Regularly', 'Vaping'];

export const FRIENDLY_420_KEY = 'friendly_420';
export const FRIENDLY_420_OPTIONS = ['No', "Yes - I don't partake", "Yes - I'll join you"];

export function kidsField(order: number): ProfileFieldDef {
  return { key: KIDS_KEY, label: 'Kids', type: 'select', options: [...KIDS_OPTIONS], filterable: true, showOnProfile: true, section: 'details', order };
}
export function smokingField(order: number, perPerson = false): ProfileFieldDef {
  return { key: SMOKING_KEY, label: 'Smoking', type: 'select', options: [...SMOKING_OPTIONS], filterable: true, showOnProfile: true, ...(perPerson ? { perPerson } : {}), section: 'details', order };
}
export function friendly420Field(order: number, perPerson = false): ProfileFieldDef {
  return { key: FRIENDLY_420_KEY, label: '420 Friendly', type: 'select', options: [...FRIENDLY_420_OPTIONS], filterable: true, showOnProfile: true, ...(perPerson ? { perPerson } : {}), section: 'details', order };
}

/** A stored kids answer in today's wording ("Have kids" becomes "Have kids full-time"). */
export const currentKids = (v: unknown): unknown => (typeof v === 'string' && OLD_KIDS[v]) || v;

const FIELDS_MARK = 'lifestyle-v1';
export const KIDS_ANSWERS_MARK = 'kids-answers-v1';

/** Puts the new choices first, keeps any an admin added, and drops the retired ones. */
const merged = (want: string[], cur: string[] | undefined, retired: string[] = []) =>
  [...want, ...(cur ?? []).filter((o) => !want.includes(o) && !retired.includes(o))];

/**
 * Once per site: the new kids list, Vaping under Smoking, and a "420 Friendly" question right after Smoking.
 * Marked as done on the site, so an admin who later edits or deletes any of them keeps the change.
 */
export function upgradeLifestyleFields(site: Site): boolean {
  if (site.upgrades?.includes(FIELDS_MARK)) return false;
  const kids = site.fields.find((f) => f.key === KIDS_KEY);
  if (kids?.type === 'select') kids.options = merged(KIDS_OPTIONS, kids.options, RETIRED_KIDS);
  const smoking = site.fields.find((f) => f.key === SMOKING_KEY);
  if (smoking?.type === 'select') smoking.options = merged(SMOKING_OPTIONS, smoking.options);
  if (!site.fields.some((f) => f.key === FRIENDLY_420_KEY)) {
    const after = smoking ?? kids;
    const order = after ? after.order + 0.5 : Math.max(0, ...site.fields.map((f) => f.order)) + 1;
    site.fields.push(friendly420Field(order, !!smoking?.perPerson));
  }
  site.upgrades = [...(site.upgrades ?? []), FIELDS_MARK];
  return true;
}

/** Moves one member's kids answer to the new list. Unanswered becomes "None" (Jeff: no missing data). */
export function upgradeKidsAnswer(m: Member): boolean {
  const cur = m.fields[KIDS_KEY];
  const next = cur === undefined || cur === '' ? 'None' : currentKids(cur);
  if (next === cur) return false;
  m.fields = { ...m.fields, [KIDS_KEY]: next as string };
  return true;
}

/**
 * Once per site with a kids question: every member's kids answer moves to the new wording, and members who never
 * answered get "None". Runs before the site is marked, so a run that stops part way is simply run again.
 * Members who join later and skip the question are left alone.
 */
export async function upgradeMemberAnswers(site: Site, repo: SiteRepo, batch = 500): Promise<number> {
  if (site.upgrades?.includes(KIDS_ANSWERS_MARK)) return 0;
  let changed = 0;
  if (site.fields.some((f) => f.key === KIDS_KEY)) {
    // Paging by join date can skip a member when several share a date, so go round again until nothing changes.
    for (let pass = 0; pass < 5; pass++) {
      let now = 0;
      for (let offset = 0; ; offset += batch) {
        const { rows } = await repo.listAllMembers(batch, offset);
        for (const m of rows) if (upgradeKidsAnswer(m)) { await repo.saveMember(m); now++; }
        if (rows.length < batch) break;
      }
      changed += now;
      if (!now) break;
    }
  }
  site.upgrades = [...(site.upgrades ?? []), KIDS_ANSWERS_MARK];
  return changed;
}
