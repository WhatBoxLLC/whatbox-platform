// How finished a member's profile is. Used two ways:
// 1. Anything required that's missing or no longer valid (About me under 25 characters, no gender or birth year, a
//    required question an admin added after they joined, an answer that's no longer one of the choices) sends them
//    to a short "Quick update" screen when they sign in or open the app. They can't use the site until it's fixed,
//    and the server refuses member actions until then too (requireComplete in services.ts).
// 2. Everything else they skipped counts against a completion percentage for the home page tile.
import { isCouple } from './couples';
import { ABOUT_MIN, isGender, type Member, type ProfileFieldDef, type Site } from './types';

/** problem: what's wrong, in words for the member ("At least 25 characters, yours has 12"); missing answers have none. */
export interface CompletionItem { key: string; label: string; required: boolean; partner?: boolean; problem?: string }
export interface ProfileCompletion {
  /** 0 to 100, rounded down, so 100 means every item is done. */
  percent: number;
  done: number;
  total: number;
  /** Everything still missing, required items first. */
  missing: CompletionItem[];
  /** Required things missing or not valid: the app stops the member on a "Quick update" screen until they're fixed. */
  missingRequired: CompletionItem[];
}

export const answered = (v: unknown): boolean => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);

/** Basics every profile needs (on top of the site's required questions). Keys match ProfilePatch. */
export const BASIC_REQUIRED = ['about', 'gender', 'birthYear', 'location', 'seeking'] as const;
export type BasicRequiredKey = (typeof BASIC_REQUIRED)[number];

type CompletionMember = Pick<Member, 'displayName' | 'about' | 'fields' | 'kind' | 'partner'>
  & Partial<Pick<Member, 'gender' | 'birthYear' | 'city' | 'country' | 'seeking' | 'seekingCouples'>>;

export function aboutProblem(about: string | undefined): string | undefined {
  const n = about?.trim().length ?? 0;
  if (n >= ABOUT_MIN) return undefined;
  return n ? `At least ${ABOUT_MIN} characters. Yours has ${n}.` : `At least ${ABOUT_MIN} characters.`;
}

/**
 * A stored answer that no longer fits the question: a choice that was removed from the list. Heights, numbers and
 * text from the old sites are left alone (they can't be wrong in a way the member could see or fix).
 */
export function answerProblem(def: ProfileFieldDef, v: unknown): string | undefined {
  if (def.type === 'select' && typeof v === 'string' && def.options?.length && !def.options.includes(v)) return `"${v}" is no longer one of the choices. Please pick again.`;
  if (def.type === 'multiselect' && def.options?.length) {
    const list = Array.isArray(v) ? v : typeof v === 'string' ? [v] : [];
    const gone = list.filter((x) => !def.options!.includes(x));
    if (gone.length && gone.length === list.length) return `${gone.map((x) => `"${x}"`).join(', ')} ${gone.length === 1 ? 'is' : 'are'} no longer one of the choices. Please pick again.`;
  }
  return undefined;
}

/**
 * Everything required that the member must fix before using the site. Basics are only checked when the member
 * record carries them (a full Member always does). Partner items (couple sites) are listed with partner: true.
 */
export function requiredGaps(site: Pick<Site, 'fields'>, m: CompletionMember): CompletionItem[] {
  const gaps: CompletionItem[] = [];
  const couple = isCouple(m);
  const about = aboutProblem(m.about);
  if (about) gaps.push({ key: 'about', label: couple ? 'About us' : 'About me', required: true, problem: m.about?.trim() ? about : undefined });
  if ('gender' in m && !isGender(m.gender)) gaps.push({ key: 'gender', label: 'Gender', required: true });
  // Only a missing birth year: a stored one is locked (an admin fixes it), so the member couldn't change it here.
  if ('birthYear' in m && !(Number.isInteger(m.birthYear) && m.birthYear! > 1900)) gaps.push({ key: 'birthYear', label: 'Birth year', required: true });
  if ('city' in m && !m.city) gaps.push({ key: 'location', label: 'Where you live', required: true });
  if ('seeking' in m && !m.seeking?.length && !m.seekingCouples?.length) gaps.push({ key: 'seeking', label: 'Who you want to meet', required: true });
  for (const f of [...site.fields].sort((a, b) => a.order - b.order) as ProfileFieldDef[]) {
    if (!f.required) continue;
    const check = (v: unknown, partner?: boolean) => {
      if (!answered(v)) gaps.push({ key: f.key, label: f.label, required: true, ...(partner ? { partner } : {}) });
      else { const problem = answerProblem(f, v); if (problem) gaps.push({ key: f.key, label: f.label, required: true, problem, ...(partner ? { partner } : {}) }); }
    };
    check(m.fields[f.key]);
    if (couple && f.perPerson) check(m.partner!.fields[f.key], true);
  }
  return gaps;
}

export function profileCompletion(
  site: Pick<Site, 'fields'>,
  m: CompletionMember,
  opts: { hasMainPhoto: boolean },
): ProfileCompletion {
  const items: (CompletionItem & { ok: boolean })[] = [
    { key: 'displayName', label: 'Display name', required: true, ok: !!m.displayName },
    { key: 'mainPhoto', label: 'Main photo', required: false, ok: opts.hasMainPhoto },
    { key: 'about', label: 'About me', required: true, ok: !aboutProblem(m.about) },
  ];
  const couple = isCouple(m);
  for (const f of [...site.fields].sort((a, b) => a.order - b.order) as ProfileFieldDef[]) {
    items.push({ key: f.key, label: f.label, required: !!f.required, ok: answered(m.fields[f.key]) });
    if (couple && f.perPerson) items.push({ key: f.key, label: f.label, required: !!f.required, partner: true, ok: answered(m.partner!.fields[f.key]) });
  }
  const missing = items.filter((i) => !i.ok).map(({ ok: _ok, ...i }) => i).sort((a, b) => Number(b.required) - Number(a.required));
  const done = items.length - missing.length;
  return {
    percent: Math.floor((done / items.length) * 100), done, total: items.length, missing,
    missingRequired: requiredGaps(site, m),
  };
}
