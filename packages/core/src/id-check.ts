// "ID verified" badge: a member proves they are a real person by photographing a government ID and
// taking a selfie with an outside vendor (Didit by default, Stripe Identity as an alternative).
//
// - Per site, off unless turned on. Only members on the chosen tiers (Paid and VIP by default) can
//   start a check, by their real tier, even while the paywall is off. Each member gets one check
//   (the vendor bills per finished check); an admin can allow another try.
// - WhatBox keeps only the result: status, when, and a few derived signals (the age on the ID differs
//   from the profile; the same ID is on another account). No ID images, names, ID numbers or birth dates.
//   Once a check is decided, the vendor session and everything in it is deleted at the vendor.
// - Kept apart from the rest of the platform (pure helpers here, one small interface per vendor) so it can
//   ship with the scam tooling as a licensable add-on later.
import type { Member, Site, Tier } from './types';

export type IdProvider = 'didit' | 'stripe' | 'stub';
export const ID_PROVIDERS: { value: Exclude<IdProvider, 'stub'>; label: string; note: string }[] = [
  { value: 'didit', label: 'Didit', note: 'About $0.33 a check, 220+ countries, no monthly fee' },
  { value: 'stripe', label: 'Stripe Identity', note: 'About $1.50 a check, 100+ countries, first 50 free' },
];

export interface IdVerificationSettings {
  enabled: boolean;
  provider: Exclude<IdProvider, 'stub'>;
  /** Who may start a check, by their real tier (not the free-for-all access while the paywall is off). */
  tiers: Tier[];
  /** Finished checks each member gets. The vendor bills each one. */
  attempts: number;
  /** Members can filter Browse to ID-verified people. */
  browseFilter: boolean;
}
export const DEFAULT_ID_VERIFICATION: IdVerificationSettings = { enabled: false, provider: 'didit', tiers: ['paid', 'vip'], attempts: 1, browseFilter: true };

export function idSettings(site: Site): IdVerificationSettings {
  const s = { ...DEFAULT_ID_VERIFICATION, ...site.settings.idVerification };
  return { ...s, tiers: s.tiers.filter((t) => t === 'free' || t === 'paid' || t === 'vip'), attempts: Math.max(1, Math.min(5, Math.round(s.attempts) || 1)) };
}

/** started: sent to the vendor. review: the vendor's staff are looking at it. expired: walked away (not billed, can start again). */
export type IdCheckStatus = 'started' | 'review' | 'verified' | 'declined' | 'expired';

/** Stored on the member. Results only. */
export interface IdCheck {
  status: IdCheckStatus;
  provider: IdProvider;
  /** The vendor's session id while it exists there. Cleared once the vendor deleted it. */
  sessionRef?: string;
  startedAt: string;
  decidedAt?: string;
  /** Finished (billed) checks so far. */
  used: number;
  /** More tries an admin allowed. */
  extra?: number;
  /** Age on the ID minus the age on the profile, when it differs by 2 years or more. */
  ageGap?: number;
  /** The same ID document is on another account on this site. */
  sameIdAs?: string[];
  /** The vendor's session and files were deleted. */
  erasedAt?: string;
  /** An admin took the badge away. */
  revokedAt?: string;
}

/** What a member sees about their own check (Settings). Absent when the site doesn't offer it. */
export interface IdCheckView {
  status: IdCheckStatus | 'none';
  verified: boolean;
  canStart: boolean;
  /** Why they can't start, in words. */
  blockedReason?: string;
  /** Tiers that can start, e.g. "Paid and VIP". */
  tiersLabel: string;
  triesLeft: number;
  provider: Exclude<IdProvider, 'stub'>;
}

export function isIdVerified(site: Site, m: Pick<Member, 'idCheck'>): boolean {
  return idSettings(site).enabled && m.idCheck?.status === 'verified' && !m.idCheck.revokedAt;
}

export function idTriesLeft(site: Site, m: Pick<Member, 'idCheck'>): number {
  const c = m.idCheck;
  return Math.max(0, idSettings(site).attempts + (c?.extra ?? 0) - (c?.used ?? 0));
}

export function idCheckView(site: Site, m: Pick<Member, 'idCheck' | 'tier'>): IdCheckView | undefined {
  const s = idSettings(site);
  if (!s.enabled) return undefined;
  const tiers = site.settings.membership.tiers;
  const tiersLabel = joinWords(s.tiers.map((t) => tiers[t].label));
  const c = m.idCheck;
  const verified = isIdVerified(site, m);
  const left = idTriesLeft(site, m);
  let blockedReason: string | undefined;
  if (verified) blockedReason = 'You are already ID verified.';
  else if (c?.status === 'review') blockedReason = 'Your check is being reviewed. This usually takes less than a day.';
  else if (!s.tiers.includes(m.tier ?? 'free')) blockedReason = `ID verification comes with ${tiersLabel} membership.`;
  else if (left <= 0) blockedReason = 'You have used your ID check. Contact support if something went wrong.';
  return { status: c ? (c.revokedAt ? 'none' : c.status) : 'none', verified, canStart: !blockedReason, blockedReason, tiersLabel, triesLeft: left, provider: s.provider };
}

function joinWords(xs: string[]) {
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

// ---------- Vendors ----------

/** The vendor's answer, reduced to what we keep. */
export interface IdResult {
  /** The vendor's session id. */
  sessionRef: string;
  /** What we sent as the reference: "<site slug>.<member id>". */
  ref?: string;
  outcome: 'open' | 'review' | 'verified' | 'declined' | 'expired';
  /** For de-duplicating retried webhooks. */
  eventId?: string;
  /** Year of birth on the ID. Compared with the profile, then dropped. */
  birthYear?: number;
  /** Document country + number, hashed by the platform with the site's key and then dropped. */
  documentKey?: string;
}

export interface IdVerifier {
  readonly provider: IdProvider;
  /** Creates a session at the vendor and returns the page to send the member to. */
  start(site: Site, a: { ref: string; returnUrl: string }): Promise<{ url: string; sessionRef: string }>;
  /** Checks the vendor's signature. Returns null for anything unsigned or not about a session. */
  parseWebhook(headers: Record<string, string | undefined>, body: unknown, raw: string): Promise<IdResult | null>;
  /** Deletes the session and every image in it at the vendor. */
  erase(sessionRef: string): Promise<void>;
}

export function idRef(site: Pick<Site, 'slug'>, memberId: string) { return `${site.slug}.${memberId}`; }
export function parseIdRef(ref: string | undefined): { slug: string; memberId: string } | null {
  const m = /^([a-z][a-z0-9]{1,29})\.([A-Za-z0-9_-]{3,80})$/.exec(ref ?? '');
  return m ? { slug: m[1], memberId: m[2] } : null;
}

/** Local development, tests and the clickable preview: a page that says "approve" or "decline". */
export class StubIdVerifier implements IdVerifier {
  readonly provider = 'stub' as const;
  erased: string[] = [];
  private n = 0;
  constructor(private pageBase = '/dev/id-check') {}
  async start(_site: Site, a: { ref: string; returnUrl: string }) {
    const sessionRef = `stubidv_${Date.now().toString(36)}${(this.n++).toString(36)}`;
    return { url: `${this.pageBase}?${new URLSearchParams({ session: sessionRef, ref: a.ref, return: a.returnUrl })}`, sessionRef };
  }
  async parseWebhook(_h: Record<string, string | undefined>, body: unknown): Promise<IdResult | null> {
    const b = body as { session?: string; ref?: string; outcome?: IdResult['outcome']; birthYear?: number; documentKey?: string };
    if (!b?.session || !b.outcome) return null;
    return { sessionRef: b.session, ref: b.ref, outcome: b.outcome, birthYear: b.birthYear, documentKey: b.documentKey };
  }
  async erase(ref: string) { this.erased.push(ref); }
}
