// Fake-profile hints from photos and behavior (Jeff, Dec 2 2026). Pure functions, like network-risk.ts, so
// they can ship as part of the licensable scam-moderation add-on.
//
// Jeff's experience from years on dating sites: the profiles that turn out fake usually
//  1. have every photo looking like a professional shoot (studio light, model poses, retouching), and
//  2. reach out to lots of people right after joining, which is far out of character for real women in
//     particular, who are outnumbered by men about 20 to 1 and rarely need to chase anyone.
// Neither is proof. Each is a hint for a person to review, and together they make a strong one.
// Attractiveness is deliberately not scored: AI beauty ratings are unreliable and biased, and would flag
// real members. The "professional shoot" look captures most of what a person notices.
import type { Gender } from './types';

/** A photo counts as professional-looking at this WhatBox AI score (0 to 1). */
export const PRO_PHOTO_SCORE = 0.7;
/** New accounts are watched for outreach bursts for this many days. */
export const OUTREACH_WATCH_DAYS = 14;

/** What the member's photos look like, as WhatBox AI scored them. Stored on member.risk.photos. */
export interface PhotoLook {
  /** Photos WhatBox AI scored (private photos included). */
  checked: number;
  /** How many of those look professional. */
  pro: number;
  /** The most common things the model saw on the professional ones, e.g. "studio lighting". */
  cues: string[];
}

/** The biggest burst of outreach seen in a new account's first days. Stored on member.risk.outreach. */
export interface OutreachBurst {
  at: string;
  /** Different people liked or sent a first message within 24 hours. */
  people: number;
  /** Of those: people they liked, and people they sent a first message (someone can be in both).
   *  Missing on bursts recorded before Dec 4 2026 until an admin opens them (then filled in). */
  likes?: number;
  messages?: number;
  /** What is normal for one day on this site for members of the same gender (95th percentile). */
  usual: number;
  /** The count at which it is flagged. */
  limit: number;
  gender: Gender;
  /** Day of the account's life it happened (1 = first day). */
  accountDay: number;
}

export function photoLook(photos: { aiPro?: { score: number; cues: string[] } }[]): PhotoLook | undefined {
  const scored = photos.filter((p) => p.aiPro);
  if (!scored.length) return undefined;
  const pro = scored.filter((p) => p.aiPro!.score >= PRO_PHOTO_SCORE);
  const count = new Map<string, number>();
  for (const p of pro) for (const c of p.aiPro!.cues) { const k = c.toLowerCase(); count.set(k, (count.get(k) ?? 0) + 1); }
  const cues = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c);
  return { checked: scored.length, pro: pro.length, cues };
}

/** Bits that may differ between two fingerprints of the same photo (re-saved, resized, recompressed).
 *  Matches are looked up by any equal 16-bit quarter, so up to 3 differing bits are always found. */
export const FINGERPRINT_MAX_BITS = 4;
/** Two 64-bit picture fingerprints (16 hex digits) close enough to be the same photo. */
export function sameFingerprint(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b || a.length !== 16 || b.length !== 16) return false;
  let x = BigInt('0x' + a) ^ BigInt('0x' + b), n = 0;
  while (x) { n += Number(x & 1n); x >>= 1n; }
  return n <= FINGERPRINT_MAX_BITS;
}

/** Defaults while a site is too new to know its own norms: people reached in a day. */
const DEFAULT_LIMIT: Record<string, number> = { woman: 15, man: 60 };
const DEFAULT_LIMIT_OTHER = 30;
/** Never flag below this, however quiet the site is. */
const FLOOR: Record<string, number> = { woman: 10, man: 30 };
const FLOOR_OTHER = 20;
/** Member-days of likes needed before a site's own numbers are trusted. */
export const NORM_MIN_DAYS = 50;

export interface OutreachNorm { gender: string; memberDays: number; p95: number }

/** How many people in 24 hours is out of character for this gender on this site: twice the site's own
 *  95th percentile, or the defaults until the site has enough history. */
export function outreachLimit(gender: Gender, norms: OutreachNorm[]): { usual: number; limit: number } {
  const n = norms.find((x) => x.gender === gender);
  const floor = FLOOR[gender] ?? FLOOR_OTHER;
  if (!n || n.memberDays < NORM_MIN_DAYS) {
    const limit = DEFAULT_LIMIT[gender] ?? DEFAULT_LIMIT_OTHER;
    return { usual: Math.round(limit / 2), limit };
  }
  const usual = Math.max(1, Math.round(n.p95));
  return { usual, limit: Math.max(floor, usual * 2) };
}

const GENDER_WORD: Record<string, string> = { woman: 'women', man: 'men' };
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export type FakeCode = 'pro_photos' | 'some_pro_photos' | 'outreach_burst' | 'fake_pattern' | 'photo_reused';
export interface FakeInput {
  gender?: Gender;
  risk?: { photos?: PhotoLook; outreach?: OutreachBurst; photoReused?: number };
}

/** The photo and behavior hints. riskFlags() in network-risk.ts adds them to the others and scores them together. */
export function fakeFlags(m: FakeInput): { code: FakeCode; text: string }[] {
  const out: { code: FakeCode; text: string }[] = [];
  const ph = m.risk?.photos;
  const why = ph?.cues.length ? ` (${ph.cues.join(', ')})` : '';
  let photoHint = false;
  if (ph && ph.checked >= 2 && ph.pro === ph.checked) {
    out.push({ code: 'pro_photos', text: `All ${ph.checked} photos look professionally shot${why}. Real members rarely have only professional photos.` });
    photoHint = true;
  } else if (ph && ph.pro >= 1 && (ph.checked === 1 || ph.pro / ph.checked >= 0.75)) {
    out.push({ code: 'some_pro_photos', text: `${ph.pro} of ${plural(ph.checked, 'photo')} look${ph.pro === 1 ? 's' : ''} professionally shot${why}.` });
    photoHint = true;
  }
  const o = m.risk?.outreach;
  if (o) {
    const who = GENDER_WORD[o.gender] ?? 'members of the same gender';
    const liked = `Liked ${plural(o.likes ?? 0, 'person', 'people')}`, wrote = `sent first messages to ${plural(o.messages ?? 0, 'person', 'people')}`;
    const what = o.likes === undefined ? `Liked or messaged ${o.people} people`
      : !o.messages ? liked
      : !o.likes ? wrote[0].toUpperCase() + wrote.slice(1)
      : `${liked} and ${wrote} (${o.people} different people)`;
    out.push({ code: 'outreach_burst', text: `${what} within 24 hours on day ${o.accountDay} of their account. On this site ${who} usually reach out to ${o.usual} or fewer in a day.` });
  }
  if (o && photoHint) {
    out.push({ code: 'fake_pattern', text: o.gender === 'woman'
      ? 'Professional-looking photos plus a burst of reaching out from a new account: the classic fake-profile pattern. Real women on dating sites rarely chase this many men.'
      : 'Professional-looking photos plus a burst of reaching out from a new account: the classic fake-profile pattern.' });
  }
  const r = m.risk?.photoReused ?? 0;
  if (r > 0) out.push({ code: 'photo_reused', text: `Uses a photo that is also on ${plural(r, 'other account')} on this site.` });
  return out;
}
