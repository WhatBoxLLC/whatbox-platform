// Kids, smoking and "420 Friendly" profile answers (Jeff, Dec 12 2026). Applies to every site.
//
// Kids: a fuller list so people at different life stages match better (part-time vs full-time parents, adult
// children). The old answers "Have kids" and blank answers are moved over once per site (see upgradeMemberAnswers).
// Dec 15 2026 (Jeff): split in two. "Kids" says which kids a member has; "Plans for kids" says what they want, including
// "Don't want more, but yours are OK". The combined answers ("None, open to it", "Have kids, want more") are split.
// Dec 16 2026 (Jeff): "Don't want my own, yours are welcome" read like not liking your own kids, so it and "Don't want
// more kids" became one choice, "Don't want more, but yours are OK" (answers moved once per site, upgradeKidsPlansAnswers).
// Smoking: adds Vaping. 420 Friendly: a new optional question, a Browse filter, shown on profiles.
import type { Member, ProfileFieldDef, Site } from './types';
import type { SiteRepo } from './repo';

export const KIDS_KEY = 'kids';
export const KIDS_OPTIONS = [
  'No kids', 'Have kids full-time', 'Have kids part-time', 'Have kids, not living with me', 'Adult children', 'Prefer not to say',
];
/** Older kids answers and the new choice each one becomes. */
export const OLD_KIDS: Record<string, string> = {
  'Have kids': 'Have kids full-time', None: 'No kids', 'None, open to it': 'No kids', 'Have kids, want more': 'Have kids full-time',
};
export const KIDS_PLANS_KEY = 'kids_plans';
export const KIDS_PLANS_OPTIONS = [
  'Want kids', 'Want more kids', 'Open to kids', 'Not sure yet', "Don't want more, but yours are OK", "Don't want kids", 'Prefer not to say',
];
/** Earlier Plans for kids wordings (Dec 15 2026) and the choice each one became. */
export const OLD_KIDS_PLANS_WORDING: Record<string, string> = {
  "Don't want my own, yours are welcome": "Don't want more, but yours are OK",
  "Don't want more kids": "Don't want more, but yours are OK",
};
/** A stored Plans for kids answer in today's wording. */
export const currentKidsPlans = (v: unknown): unknown => (typeof v === 'string' && OLD_KIDS_PLANS_WORDING[v]) || v;
/** The plans an older combined kids answer said. */
export const OLD_KIDS_PLANS: Record<string, string> = { 'None, open to it': 'Open to kids', 'Have kids, want more': 'Want more kids' };
/** Older sites' answers that are still choices, so an admin's list keeps them where they were. */
const RETIRED_KIDS = Object.keys(OLD_KIDS);

export const SMOKING_KEY = 'smoking';
export const SMOKING_OPTIONS = ['Never', 'Sometimes', 'Regularly', 'Vaping'];

export const FRIENDLY_420_KEY = 'friendly_420';
export const FRIENDLY_420_OPTIONS = ['No', "Yes - I don't partake", "Yes - I'll join you"];

export function kidsField(order: number): ProfileFieldDef {
  return { key: KIDS_KEY, label: 'Kids', type: 'select', options: [...KIDS_OPTIONS], filterable: true, showOnProfile: true, section: 'details', order };
}
export function kidsPlansField(order: number): ProfileFieldDef {
  return { key: KIDS_PLANS_KEY, label: 'Plans for kids', type: 'select', options: [...KIDS_PLANS_OPTIONS], filterable: true, showOnProfile: true, section: 'details', order };
}
export function smokingField(order: number, perPerson = false): ProfileFieldDef {
  return { key: SMOKING_KEY, label: 'Smoking', type: 'select', options: [...SMOKING_OPTIONS], filterable: true, showOnProfile: true, ...(perPerson ? { perPerson } : {}), section: 'details', order };
}
export function friendly420Field(order: number, perPerson = false): ProfileFieldDef {
  return { key: FRIENDLY_420_KEY, label: '420 Friendly', type: 'select', options: [...FRIENDLY_420_OPTIONS], filterable: true, showOnProfile: true, ...(perPerson ? { perPerson } : {}), section: 'details', order };
}

/** A stored kids answer in today's wording ("Have kids" becomes "Have kids full-time", "None" becomes "No kids"). */
export const currentKids = (v: unknown): unknown => (typeof v === 'string' && OLD_KIDS[v]) || v;

const FIELDS_MARK = 'lifestyle-v1';
export const KIDS_ANSWERS_MARK = 'kids-answers-v1';
const KIDS_PLANS_MARK = 'kids-plans-v1';
export const KIDS_SPLIT_MARK = 'kids-answers-v2';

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

/**
 * Once per site with a kids question (Dec 15 2026): the Kids list without the combined answers, and "Plans for kids"
 * right after it. Marked as done, so an admin's later edits stick.
 */
export function upgradeKidsPlansField(site: Site): boolean {
  if (site.upgrades?.includes(KIDS_PLANS_MARK)) return false;
  const kids = site.fields.find((f) => f.key === KIDS_KEY);
  if (kids?.type === 'select') kids.options = merged(KIDS_OPTIONS, kids.options, RETIRED_KIDS);
  if (kids && !site.fields.some((f) => f.key === KIDS_PLANS_KEY)) {
    const next = site.fields.map((f) => f.order).filter((o) => o > kids.order);
    site.fields.push(kidsPlansField(next.length ? (kids.order + Math.min(...next)) / 2 : kids.order + 1));
  }
  site.upgrades = [...(site.upgrades ?? []), KIDS_PLANS_MARK];
  return true;
}

/**
 * Moves one member's kids answer to the current list, and a combined answer's plans to "Plans for kids" when they
 * haven't answered that. `fillBlank`: unanswered becomes "No kids" (Jeff, Dec 12: no missing data; first pass only).
 */
export function upgradeKidsAnswer(m: Member, fillBlank = true): boolean {
  const cur = m.fields[KIDS_KEY];
  const blank = cur === undefined || cur === '';
  if (blank && !fillBlank) return false;
  const next = blank ? 'No kids' : currentKids(cur);
  const plan = typeof cur === 'string' ? OLD_KIDS_PLANS[cur] : undefined;
  const plans = m.fields[KIDS_PLANS_KEY];
  const addPlan = !!plan && (plans === undefined || plans === '');
  if (next === cur && !addPlan) return false;
  m.fields = { ...m.fields, [KIDS_KEY]: next as string, ...(addPlan ? { [KIDS_PLANS_KEY]: plan } : {}) };
  return true;
}

/**
 * Once per site with a kids question: every member's kids answer moves to the current wording ("None, open to it"
 * becomes "No kids" + "Open to kids"), and on the first pass (Dec 12) members who never answered get "No kids". Runs
 * before the site is marked, so a run that stops part way is simply run again. Members who join later and skip the
 * question are left alone.
 */
export async function upgradeMemberAnswers(site: Site, repo: SiteRepo, batch = 500): Promise<number> {
  const firstPass = !site.upgrades?.includes(KIDS_ANSWERS_MARK);
  if (!firstPass && site.upgrades?.includes(KIDS_SPLIT_MARK)) return 0;
  let changed = 0;
  if (site.fields.some((f) => f.key === KIDS_KEY)) {
    // Paging by join date can skip a member when several share a date, so go round again until nothing changes.
    for (let pass = 0; pass < 5; pass++) {
      let now = 0;
      for (let offset = 0; ; offset += batch) {
        const { rows } = await repo.listAllMembers(batch, offset);
        for (const m of rows) if (upgradeKidsAnswer(m, firstPass)) { await repo.saveMember(m); now++; }
        if (rows.length < batch) break;
      }
      changed += now;
      if (!now) break;
    }
  }
  site.upgrades = [...(site.upgrades ?? []).filter((u) => u !== KIDS_ANSWERS_MARK && u !== KIDS_SPLIT_MARK), KIDS_ANSWERS_MARK, KIDS_SPLIT_MARK];
  return changed;
}

const PLANS_WORDING_MARK = 'kids-plans-v2';

/**
 * Once per site (Dec 16 2026): Plans for kids gets the merged "Don't want more, but yours are OK" choice in place of the
 * two older ones, and every member's answer moves with it. Choices an admin added are kept. Runs before the site is
 * marked, so a run that stops part way is simply run again.
 */
export async function upgradeKidsPlansAnswers(site: Site, repo: SiteRepo, batch = 500): Promise<number> {
  if (site.upgrades?.includes(PLANS_WORDING_MARK)) return 0;
  const def = site.fields.find((f) => f.key === KIDS_PLANS_KEY);
  let changed = 0;
  if (def?.type === 'select') {
    def.options = merged(KIDS_PLANS_OPTIONS, def.options, Object.keys(OLD_KIDS_PLANS_WORDING));
    for (let pass = 0; pass < 5; pass++) {
      let now = 0;
      for (let offset = 0; ; offset += batch) {
        const { rows } = await repo.listAllMembers(batch, offset);
        for (const m of rows) {
          const cur = m.fields[KIDS_PLANS_KEY];
          const next = currentKidsPlans(cur);
          if (next === cur) continue;
          m.fields = { ...m.fields, [KIDS_PLANS_KEY]: next as string };
          await repo.saveMember(m); now++;
        }
        if (rows.length < batch) break;
      }
      changed += now;
      if (!now) break;
    }
  }
  site.upgrades = [...(site.upgrades ?? []), PLANS_WORDING_MARK];
  return changed;
}
