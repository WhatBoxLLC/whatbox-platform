// How finished a member's profile is. Used two ways:
// 1. A required question the member hasn't answered (e.g. one an admin added after they joined) sends them to
//    a short "finish your profile" step when they sign in.
// 2. Everything else they skipped counts against a completion percentage for the home page tile.
import { isCouple } from './couples';
import { ABOUT_MIN, type Member, type ProfileFieldDef, type Site } from './types';

export interface CompletionItem { key: string; label: string; required: boolean; partner?: boolean }
export interface ProfileCompletion {
  /** 0 to 100, rounded down, so 100 means every item is done. */
  percent: number;
  done: number;
  total: number;
  /** Everything still missing, required items first. */
  missing: CompletionItem[];
  /** Required profile questions with no answer: the app asks for these at sign-in. */
  missingRequired: CompletionItem[];
}

export const answered = (v: unknown): boolean => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);

export function profileCompletion(
  site: Pick<Site, 'fields'>,
  m: Pick<Member, 'displayName' | 'about' | 'fields' | 'kind' | 'partner'>,
  opts: { hasMainPhoto: boolean },
): ProfileCompletion {
  const items: (CompletionItem & { ok: boolean })[] = [
    { key: 'displayName', label: 'Display name', required: true, ok: !!m.displayName },
    { key: 'mainPhoto', label: 'Main photo', required: false, ok: opts.hasMainPhoto },
    { key: 'about', label: 'About me', required: true, ok: (m.about?.trim().length ?? 0) >= ABOUT_MIN },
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
    missingRequired: missing.filter((i) => i.required && i.key !== 'displayName'),
  };
}
