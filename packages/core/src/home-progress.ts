// How complete a member's profile is, for the home page tile. Counts the main photo, a few more
// photos, a real "about me", and every profile field the site has, so a field an owner adds later
// lowers the number until the member answers it. Required fields are enforced elsewhere; this only nudges.
// Once "Here for" (MyProfile.completion) lands, this tile can read that instead and this file can go.
import type { Member, Photo, HomeProfileProgress, Site } from './types';

const ABOUT_MIN = 60; // characters, same bar as a "serious" profile on Activity
const MORE_PHOTOS = 2; // public photos beyond the main one

export function homeProfileProgress(site: Pick<Site, 'fields'>, m: Pick<Member, 'about' | 'fields'>, photos: Pick<Photo, 'kind' | 'status'>[]): HomeProfileProgress {
  const live = photos.filter((p) => p.status !== 'rejected');
  const answered = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim().length > 0 : typeof v === 'number');
  // Yes/no fields can't tell "no" from "not answered yet", so they don't count either way.
  const fields = [...site.fields].filter((f) => f.type !== 'boolean').sort((a, b) => Number(!!b.required) - Number(!!a.required) || a.order - b.order);
  const items: { label: string; weight: number; done: boolean }[] = [
    { label: 'Add a main photo', weight: 25, done: live.some((p) => p.kind === 'main') },
    { label: `Write a bit more about yourself`, weight: 15, done: (m.about ?? '').trim().length >= ABOUT_MIN },
    { label: `Add ${MORE_PHOTOS} more photos`, weight: 10, done: live.filter((p) => p.kind === 'public').length >= MORE_PHOTOS },
    ...fields.map((f) => ({ label: f.label, weight: 50 / Math.max(1, fields.length), done: answered(m.fields?.[f.key]) })),
  ];
  const total = items.reduce((s, i) => s + i.weight, 0);
  const done = items.filter((i) => i.done).reduce((s, i) => s + i.weight, 0);
  const percent = Math.round((done / total) * 100);
  return { percent: percent === 100 && items.some((i) => !i.done) ? 99 : percent, missing: items.filter((i) => !i.done).map((i) => i.label) };
}
