// Heights no real person has (Jeff, Dec 5 2026). A profile height shorter than the shortest adult alive, or taller
// than the tallest, is a made-up answer: a joke, a bot filling the form, or a fake profile that never cared. It is a
// possible-scammer hint, scored with the others in network-risk.ts, so it is part of WhatBox AI's scam detection and
// can move with it into a separate metered service. Plain functions, no database. Unit tested in test/height-check.test.ts.
//
// Sources (Guinness World Records, checked Dec 2026):
//  - shortest woman living: Jyoti Amge, 62.8 cm (2' 7")
//  - shortest man living: Afshin Ghaderzadeh, 65.24 cm (2' 1.7")
//  - tallest woman living: Rumeysa Gelgi, 215.16 cm (7' 0.7")
//  - tallest man living: Sultan Kösen, 251 cm (8' 2.8")
// Heights are stored as whole cm, so each limit is the record rounded toward "possible" (the record holder passes).
import type { Gender } from './types';

export const HEIGHT_RECORDS = {
  /** Under this is shorter than anyone alive. Women 63 cm (62.8 rounded up), men 65 cm; other genders the lower one. */
  shortest: { woman: 63, man: 65, other: 63 },
  /** Over this is taller than anyone alive. Women 216 cm, men and other genders 251 cm. */
  tallest: { woman: 216, man: 251, other: 251 },
};

/**
 * Possible, but only a handful of people in the world are this short or tall, so on a dating profile it is far
 * more often a careless or made-up answer. A note on its own (weight 1); it counts when another hint agrees.
 *  - under 91 cm (3' 0"): below the usual adult range even for primordial dwarfism (about 100 cm)
 *  - women over 203 cm (6' 8"), everyone else over 213 cm (7' 0", the old sites' top choice)
 */
export const HEIGHT_RARE = {
  shortBelow: 91,
  tallAbove: { woman: 203, man: 213, other: 213 },
};

/** The smallest height a member can save (the shortest woman alive). The form refuses less. */
export const HEIGHT_MIN_CM = HEIGHT_RECORDS.shortest.woman;
/** The largest height a member can save. */
export const HEIGHT_MAX_CM = 250;

export type HeightCode = 'impossible_height' | 'rare_height';
export interface HeightInput {
  gender?: Gender;
  fields?: Record<string, unknown>;
  /** A couple's second person. */
  partner?: { gender?: Gender; fields?: Record<string, unknown> };
}

const pick = (g: Gender | undefined, t: { woman: number; man: number; other: number }) => (g === 'woman' ? t.woman : g === 'man' ? t.man : t.other);
function ftIn(cm: number) {
  const total = Math.round(cm / 2.54);
  return `${Math.floor(total / 12)}′ ${total % 12}″ (${cm} cm)`;
}
const WHO: Record<string, string> = { woman: 'woman', man: 'man' };
const PLURAL: Record<string, string> = { woman: 'women', man: 'men', person: 'people' };

/** One height's hint, or null. Exported for the sign-up form and tests. */
export function heightHint(cm: unknown, gender?: Gender, who = 'Profile'): { code: HeightCode; text: string } | null {
  if (typeof cm !== 'number' || !Number.isFinite(cm) || cm <= 0) return null;
  const h = ftIn(cm);
  const person = WHO[gender ?? ''] ?? 'person';
  const short = pick(gender, HEIGHT_RECORDS.shortest), tall = pick(gender, HEIGHT_RECORDS.tallest);
  if (cm < short) return { code: 'impossible_height', text: `${who} height ${h} is shorter than the shortest ${person} alive (${ftIn(short)}). Nobody is this short.` };
  if (cm > tall) return { code: 'impossible_height', text: `${who} height ${h} is taller than the tallest ${person} alive (${ftIn(tall)}). Nobody is this tall.` };
  if (cm < HEIGHT_RARE.shortBelow) return { code: 'rare_height', text: `${who} height ${h} is shorter than all but a handful of adults in the world.` };
  if (cm > pick(gender, HEIGHT_RARE.tallAbove)) return { code: 'rare_height', text: `${who} height ${h} is taller than all but a handful of ${PLURAL[person]} in the world.` };
  return null;
}

/** The height hints for a member (and a couple's partner). At most one per person. */
export function heightFlags(m: HeightInput): { code: HeightCode; text: string }[] {
  const out: { code: HeightCode; text: string }[] = [];
  const own = heightHint(m.fields?.height, m.gender, m.partner ? 'First person\'s' : 'Profile');
  if (own) out.push(own);
  if (m.partner) {
    const p = heightHint(m.partner.fields?.height, m.partner.gender, 'Second person\'s');
    if (p) out.push(p);
  }
  return out;
}
