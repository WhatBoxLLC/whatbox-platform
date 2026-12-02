// "Reach-out style": a friendly one-line read on how a member reaches out, shown to OTHER members on their
// profile so someone being liked or messaged gets a feel for the person. Computed from this site's own
// likes, passes and messages over the last 90 days. Never shows numbers to members, never shown to the
// member themselves, and only once there is enough activity to say something fair.
import type { Like, Message, Pass, Site } from './types';

export interface ReachStyleSettings {
  enabled: boolean;
  /** Reaching out to at least this many different people per 30 days counts as "a lot". */
  manyOut: number;
  /** Being reached by at least this many different people per 30 days counts as "a lot of attention". */
  popularIn: number;
}

export const DEFAULT_REACH_STYLE: ReachStyleSettings = { enabled: false, manyOut: 40, popularIn: 25 };
export const REACH_WINDOW_DAYS = 90;
/** Different people (reached out to plus reached out by) needed before any style shows. */
export const REACH_MIN_PEOPLE = 10;

export function reachSettings(site: Pick<Site, 'settings'>): ReachStyleSettings {
  return { ...DEFAULT_REACH_STYLE, ...site.settings.reachStyle };
}

export function validateReachSettings(patch: Partial<ReachStyleSettings>, cur?: ReachStyleSettings): ReachStyleSettings {
  const base = { ...DEFAULT_REACH_STYLE, ...cur };
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(500, Math.max(5, Math.round(v))) : d);
  return {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : base.enabled,
    manyOut: num(patch.manyOut, base.manyOut),
    popularIn: num(patch.popularIn, base.popularIn),
  };
}

export type ReachStyleCode = 'popular_outgoing' | 'wide_net' | 'popular_selective' | 'popular' | 'selective' | 'responsive';

/** What other members see. */
export interface ReachStyle { code: ReachStyleCode; label: string; text: string }

export const REACH_STYLES: Record<ReachStyleCode, { label: string; text: string }> = {
  popular_outgoing: { label: 'Popular and outgoing', text: 'Gets lots of attention and reaches out a lot too.' },
  wide_net: { label: 'Casts a wide net', text: 'Likes and messages a lot of people.' },
  popular_selective: { label: 'In demand and choosy', text: 'Gets lots of attention and answers only a few.' },
  popular: { label: 'Popular', text: 'Gets lots of attention here.' },
  selective: { label: 'Selective', text: 'Choosy about who they like and answer.' },
  responsive: { label: 'Responsive', text: 'Answers most people who reach out.' },
};

/** The counts behind a style. Admins see these; members never do. */
export interface ReachStats {
  /** Days of the window the member existed, at least 30 (so a burst on day one isn't scaled up). */
  days: number;
  /** Different people they reached out to first (a like or a first message). */
  outreach: number;
  /** Different people who reached out to them first. */
  incoming: number;
  /** Of those, how many they liked back or wrote to. */
  answered: number;
  likesSent: number;
  passes: number;
}

export interface ReachInput {
  memberId: string;
  createdAt: string;
  now: Date;
  likesFrom: Like[];
  likesTo: Like[];
  passes: Pass[];
  messages: Message[];
}

export function reachStats(i: ReachInput): ReachStats {
  const nowMs = i.now.getTime();
  const since = new Date(nowMs - REACH_WINDOW_DAYS * 86_400_000).toISOString();
  const start = i.createdAt > since ? i.createdAt : since;
  const days = Math.max(30, Math.ceil((nowMs - new Date(start).getTime()) / 86_400_000));
  // The first time each side reached the other: a like or a message, whichever came first.
  const firstMine = new Map<string, string>(), firstTheirs = new Map<string, string>();
  const note = (map: Map<string, string>, id: string, at: string) => { const cur = map.get(id); if (!cur || at < cur) map.set(id, at); };
  for (const l of i.likesFrom) note(firstMine, l.toId, l.at);
  for (const l of i.likesTo) note(firstTheirs, l.fromId, l.at);
  for (const m of i.messages) {
    if (m.fromId === i.memberId) note(firstMine, m.toId, m.at); // held messages still show how they reach out
    else if (m.toId === i.memberId && !m.held) note(firstTheirs, m.fromId, m.at); // a held message never reached them
  }
  let outreach = 0, incoming = 0, answered = 0;
  for (const id of new Set([...firstMine.keys(), ...firstTheirs.keys()])) {
    const mine = firstMine.get(id), theirs = firstTheirs.get(id);
    if (mine && (!theirs || mine <= theirs)) { if (mine >= since) outreach++; }
    else if (theirs && theirs >= since) { incoming++; if (mine) answered++; }
  }
  return {
    days, outreach, incoming, answered,
    likesSent: i.likesFrom.filter((l) => l.at >= since).length,
    passes: i.passes.filter((p) => p.at >= since).length,
  };
}

/** The one style that fits best, or none when there's too little to go on or nothing stands out. */
export function reachStyleOf(s: ReachStats, cfg: Pick<ReachStyleSettings, 'manyOut' | 'popularIn'> = DEFAULT_REACH_STYLE): ReachStyleCode | null {
  if (s.outreach + s.incoming < REACH_MIN_PEOPLE) return null;
  const per30 = (n: number) => (n * 30) / s.days;
  const manyOut = per30(s.outreach) >= cfg.manyOut;
  const popular = per30(s.incoming) >= cfg.popularIn;
  const replyShare = s.incoming ? s.answered / s.incoming : 0;
  const choosyReplies = s.incoming >= 8 && replyShare < 0.25;
  const decisions = s.likesSent + s.passes;
  const choosyPasses = decisions >= 20 && s.passes / decisions >= 0.75 && per30(s.outreach) < cfg.manyOut / 2;
  if (popular && manyOut) return 'popular_outgoing';
  if (manyOut) return 'wide_net';
  if (popular) return choosyReplies ? 'popular_selective' : 'popular';
  if (choosyReplies || choosyPasses) return 'selective';
  if (s.incoming >= 5 && replyShare >= 0.6) return 'responsive';
  return null;
}

export function reachStyleView(code: ReachStyleCode | null): ReachStyle | undefined {
  return code ? { code, ...REACH_STYLES[code] } : undefined;
}
