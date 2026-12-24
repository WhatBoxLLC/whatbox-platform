// In-memory repositories. Used by tests and by the browser preview, where state is
// snapshotted to localStorage. Each site gets its own MemorySiteRepo instance, mirroring
// the one-database-per-site layout of production.
import { CODE_SENDS_KEEP_DAYS, type CodeSend, type CodeSendPatch } from './code-delivery';
import type { PlaceCountRaw } from './member-places';
import type { DemographicRow, DemographicsWho } from './demographics';
import type { Feedback } from './feedback';
import { sameFingerprint } from './fake-profile';
import type { AiLesson, SharedPattern } from './teach';
import { pruneNetwork } from './network-risk';
import { addDays, reportDay, reportDayStart } from './analytics';
import type { AdminChallenge, AdminSession, ControlRepo, MailKind, MailLogEntry, MemberCredential, MemberQuery, MemberSession, SiteRepo, ListMembersOpts } from './repo';
import type { CachedTranslation, Campaign, MailSend, MailSendStatus, MemberStatus, UsageKind, AuditEntry, EventRsvp, SiteEvent, NewsPost, Group, GroupMembership, GroupPost,
  AdminUser, OwnerAccount, Block, Favorite, Pass, ContactOptIn, ContentPage, Like, Member, Message, ModerationItem, Photo,
  PhotoReveal, PrivateAccess, SiteKpiRaw, TrafficDay, TrafficHit, KpiDetailRaw, KpiMetric, PushToken, Report, Subscription, ReviewStatus, Site, VerificationChallenge, View,
} from './types';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

export interface ControlSnapshot { sites: Site[]; admins: AdminUser[]; sessions: AdminSession[]; accounts?: OwnerAccount[]; patterns?: SharedPattern[] }

export class MemoryControlRepo implements ControlRepo {
  sites: Site[] = [];
  admins: AdminUser[] = [];
  sessions: AdminSession[] = [];
  accounts: OwnerAccount[] = [];
  patterns: SharedPattern[] = [];

  constructor(snap?: Partial<ControlSnapshot>) {
    if (snap) Object.assign(this, clone(snap));
  }
  snapshot(): ControlSnapshot {
    return clone({ sites: this.sites, admins: this.admins, sessions: this.sessions, accounts: this.accounts, patterns: this.patterns });
  }
  async listSites() { return clone(this.sites); }
  async getSite(id: string) { return clone(this.sites.find((s) => s.id === id) ?? null); }
  async findSite(h: string) {
    const host = h.toLowerCase().replace(/^www\./, '').split(':')[0];
    return clone(this.sites.find((s) => s.slug === host || s.domains.includes(host)) ?? null);
  }
  async saveSite(site: Site) {
    const i = this.sites.findIndex((s) => s.id === site.id);
    if (i >= 0) this.sites[i] = clone(site);
    else this.sites.push(clone(site));
  }
  async listAdmins() { return clone(this.admins); }
  async saveAdmin(a: AdminUser) { this.admins = [...this.admins.filter((x) => x.id !== a.id), clone(a)]; }
  async deleteAdmin(id: string) {
    this.admins = this.admins.filter((x) => x.id !== id);
    this.sessions = this.sessions.filter((x) => x.adminId !== id);
  }
  async listAccounts() { return clone([...this.accounts].sort((a, b) => a.name.localeCompare(b.name))); }
  async getAccount(id: string) { return clone(this.accounts.find((a) => a.id === id) ?? null); }
  async saveAccount(a: OwnerAccount) { this.accounts = [...this.accounts.filter((x) => x.id !== a.id), clone(a)]; }
  async deleteAccount(id: string) { this.accounts = this.accounts.filter((x) => x.id !== id); }
  async listSharedPatterns() { return clone(this.patterns ?? []); }
  async saveSharedPattern(p: SharedPattern) { this.patterns = [...(this.patterns ?? []).filter((x) => x.id !== p.id), clone(p)]; }
  async deleteSharedPattern(id: string) { this.patterns = (this.patterns ?? []).filter((x) => x.id !== id); }
  async getAdmin(id: string) { return clone(this.admins.find((a) => a.id === id) ?? null); }
  async getAdminByEmail(email: string) {
    return clone(this.admins.find((a) => a.email.toLowerCase() === email.toLowerCase()) ?? null);
  }
  async saveAdminSession(s: AdminSession) { this.sessions = this.sessions.filter((x) => x.token !== s.token).concat(clone(s)); }
  async deleteAdminSessionsOf(adminId: string) { this.sessions = this.sessions.filter((x) => x.adminId !== adminId); }
  async getAdminSession(token: string) { return clone(this.sessions.find((s) => s.token === token) ?? null); }
  async deleteAdminSession(token: string) { this.sessions = this.sessions.filter((s) => s.token !== token); }
  private challenges = new Map<string, AdminChallenge>();
  private counters = new Map<string, { window: number; n: number; at: string }>();
  async saveAdminChallenge(c: AdminChallenge) { this.challenges.set(c.id, clone(c)); }
  async getAdminChallenge(id: string) { return clone(this.challenges.get(id) ?? null); }
  async deleteAdminChallenge(id: string) { this.challenges.delete(id); }
  usage: { siteId: string; kind: UsageKind; qty: number; at: string }[] = [];
  async recordUsage(siteId: string, kind: UsageKind, qty: number, at: string) { this.usage.push({ siteId, kind, qty, at }); }
  async usageSummary(since: string, until = '9999') {
    const m = new Map<string, { siteId: string; kind: UsageKind; qty: number }>();
    for (const u of this.usage) if (u.at >= since && u.at < until) {
      const k = u.siteId + '|' + u.kind;
      const row = m.get(k) ?? { siteId: u.siteId, kind: u.kind, qty: 0 };
      row.qty += u.qty;
      m.set(k, row);
    }
    return [...m.values()];
  }
  async hit(key: string, windowSeconds: number, nowIso: string) {
    const window = Math.floor(Date.parse(nowIso) / 1000 / windowSeconds);
    const c = this.counters.get(key);
    const n = c && c.window === window ? c.n + 1 : 1;
    this.counters.set(key, { window, n, at: nowIso });
    return n;
  }
  mailLog: MailLogEntry[] = [];
  async logMail(e: MailLogEntry) {
    this.mailLog.push(clone(e));
    const cutoff = new Date(Date.parse(e.at) - 30 * 86400e3).toISOString();
    if (this.mailLog.length > 20000) this.mailLog = this.mailLog.filter((x) => x.at >= cutoff);
  }
  async countMailSince(since: string) { return this.mailLog.filter((x) => x.at >= since).length; }
  async findMailMessage(id: string): Promise<{ siteId: string; kind: MailKind } | null> {
    const e = this.mailLog.find((x) => x.messageId === id);
    return e ? { siteId: e.siteId, kind: e.kind } : null;
  }
  auditLog: AuditEntry[] = [];
  async audit(e: AuditEntry) { this.auditLog.push(clone(e)); if (this.auditLog.length > 5000) this.auditLog.shift(); }
  async listAudit(o: { siteIds?: string[]; limit: number }) {
    return clone(this.auditLog.filter((e) => !o.siteIds || (e.siteId && o.siteIds.includes(e.siteId))).slice(-o.limit).reverse());
  }
  async cleanup(now: string) {
    this.sessions = this.sessions.filter((s) => s.expiresAt > now);
    for (const [k, c] of this.challenges) if (c.expiresAt < now) this.challenges.delete(k);
    const cutoff = new Date(Date.parse(now) - 2 * 86400e3).toISOString();
    for (const [k, c] of this.counters) if (c.at < cutoff) this.counters.delete(k);
  }
}

export interface SiteSnapshot {
  members: Member[]; photos: Photo[]; access: PrivateAccess[]; likes: Like[]; views: View[];
  blocks: Block[]; passes: Pass[]; favorites: Favorite[]; messages: Message[]; optins: ContactOptIn[]; reports: Report[];
  moderation: ModerationItem[]; pages: ContentPage[]; challenges: VerificationChallenge[];
  sessions: MemberSession[]; credentials?: MemberCredential[]; push?: PushToken[]; subscriptions?: Subscription[];
  events?: SiteEvent[]; rsvps?: EventRsvp[]; news?: NewsPost[];
  groups?: Group[]; groupMembers?: GroupMembership[]; groupPosts?: GroupPost[];
  analytics?: MemoryAnalytics;
  campaigns?: Campaign[]; mailSends?: MailSend[];
  lessons?: AiLesson[];
  translations?: CachedTranslation[];
  reveals?: PhotoReveal[];
  feedback?: Feedback[];
  codeSends?: CodeSend[];
}
export interface MemoryAnalytics {
  activeDays: string[]; // "day|memberId"
  daily: Record<string, number>; // "metric|day" -> count
  salts: { day: string; salt: string }[];
  visitors: { day: string; visitor: string; lastAt: string }[];
  traffic: TrafficDay[];
  pages: { day: string; path: string; views: number }[];
  refs: { day: string; host: string; views: number }[];
  signIns?: { day: string; memberId: string; n: number }[];
}
const emptyAnalytics = (): MemoryAnalytics => ({ activeDays: [], daily: {}, salts: [], visitors: [], traffic: [], pages: [], refs: [] });
const dayOf = (iso: string) => reportDay(iso);
function countByDay<T>(rows: T[], day: (r: T) => string | undefined, since: string): { day: string; n: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) { const d = day(r); if (d && d >= since) m.set(d, (m.get(d) ?? 0) + 1); }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, n]) => ({ day: d, n }));
}

/** Imported, active, and hasn't signed in on the new site since the import (and no admin chose to keep them). */
const notBack = (m: Member) => m.status === 'active' && !!m.imported && m.lastActiveAt <= m.imported.at && !m.keepImported;

export class MemorySiteRepo implements SiteRepo {
  d: SiteSnapshot = {
    members: [], photos: [], access: [], likes: [], views: [], blocks: [], passes: [], favorites: [], messages: [], optins: [],
    reports: [], moderation: [], pages: [], challenges: [], sessions: [],
  };
  constructor(snap?: Partial<SiteSnapshot>) {
    if (snap) Object.assign(this.d, clone(snap));
    this.d.passes ??= [];
    this.d.events ??= [];
    this.d.rsvps ??= [];
    this.d.news ??= [];
    this.d.lessons ??= [];
    this.d.groups ??= [];
    this.d.groupMembers ??= [];
    this.d.groupPosts ??= [];
    this.d.favorites ??= [];
    this.d.analytics ??= emptyAnalytics();
  }
  snapshot(): SiteSnapshot { return clone(this.d); }

  private upsert<T>(list: T[], item: T, match: (x: T) => boolean) {
    const i = list.findIndex(match);
    if (i >= 0) list[i] = clone(item);
    else list.push(clone(item));
  }

  async getMember(id: string) { return clone(this.d.members.find((m) => m.id === id) ?? null); }
  async getMembers(ids: string[]) {
    const set = new Set(ids);
    return clone(this.d.members.filter((m) => set.has(m.id)));
  }
  async findMemberByHash(kind: 'email' | 'phone' | 'identity', hash: string) {
    const m = this.d.members.find((x) => (kind === 'identity' ? x.identityHashes?.includes(hash) : (kind === 'email' ? x.emailHash : x.phoneHash) === hash));
    return clone(m ?? null);
  }
  async deleteMember(id: string) {
    const d = this.d;
    const pair = (a: string, b: string) => a === id || b === id;
    d.members = d.members.filter((m) => m.id !== id);
    d.translations = (d.translations ?? []).filter((t) => t.memberId !== id);
    d.photos = d.photos.filter((p) => p.memberId !== id);
    d.access = d.access.filter((x) => !pair(x.ownerId, x.viewerId));
    d.reveals = (d.reveals ?? []).filter((x) => !pair(x.ownerId, x.viewerId));
    d.feedback = (d.feedback ?? []).filter((x) => x.memberId !== id);
    d.likes = d.likes.filter((x) => !pair(x.fromId, x.toId));
    d.passes = d.passes.filter((x) => !pair(x.fromId, x.toId));
    d.favorites = d.favorites.filter((x) => !pair(x.fromId, x.toId));
    d.rsvps = (d.rsvps ?? []).filter((x) => x.memberId !== id);
    d.groupMembers = (d.groupMembers ?? []).filter((x) => x.memberId !== id);
    d.groupPosts = (d.groupPosts ?? []).filter((x) => x.memberId !== id);
    d.views = d.views.filter((x) => !pair(x.viewerId, x.viewedId));
    d.blocks = d.blocks.filter((x) => !pair(x.blockerId, x.blockedId));
    d.messages = d.messages.filter((x) => !pair(x.fromId, x.toId));
    d.optins = d.optins.filter((x) => !pair(x.memberId, x.otherId));
    d.reports = d.reports.filter((x) => !pair(x.reporterId, x.targetId));
    d.moderation = d.moderation.filter((x) => x.memberId !== id);
    // lessons keep the words and the note, not the erased member's example
    d.lessons = (d.lessons ?? []).map((l) => (l.memberId === id ? { ...l, memberId: undefined, photoId: undefined, messageId: undefined, example: undefined } : l));
    d.sessions = d.sessions.filter((x) => x.memberId !== id);
    d.credentials = (d.credentials ?? []).filter((x) => x.memberId !== id);
    d.subscriptions = (d.subscriptions ?? []).filter((x) => x.memberId !== id);
    d.push = (d.push ?? []).filter((x) => x.memberId !== id);
    d.mailSends = (d.mailSends ?? []).filter((x) => x.memberId !== id);
  }
  async saveMember(m: Member) { this.upsert(this.d.members, m, (x) => x.id === m.id); }
  async queryMembers(q: MemberQuery) {
    const ex = new Set(q.excludeIds);
    return clone(
      this.d.members.filter((m) =>
        m.status === 'active' &&
        !ex.has(m.id) &&
        (!q.onlyComplete || m.profileComplete) &&
        (!q.genders?.length || q.genders.includes(m.gender)) &&
        (q.birthYearMin == null || m.birthYear >= q.birthYearMin) &&
        (q.birthYearMax == null || m.birthYear <= q.birthYearMax) &&
        (!q.activeSince || m.lastActiveAt >= q.activeSince) &&
        (!q.bbox || (m.lat >= q.bbox.minLat && m.lat <= q.bbox.maxLat && m.lng >= q.bbox.minLng && m.lng <= q.bbox.maxLng)),
      ),
    );
  }
  async importedComeback() {
    const imp = this.d.members.filter((m) => !!m.imported);
    return {
      waiting: imp.filter(notBack).length,
      cameBack: imp.filter((m) => m.lastActiveAt > m.imported!.at).length,
      removed: imp.filter((m) => m.status === 'deleted' && m.deletedReason === 'inactive').length,
    };
  }
  async listDeletedBefore(before: string) {
    return this.d.members.filter((m) => m.status === 'deleted' && !!m.deletedAt && m.deletedAt < before).map((m) => m.id);
  }
  async deleteSessionsOf(memberId: string) { this.d.sessions = this.d.sessions.filter((x) => x.memberId !== memberId); }
  async pendingModerationMembers() {
    return this.d.moderation.filter((m) => m.status === 'pending' && m.memberId).map((m) => ({ memberId: m.memberId, kind: m.kind as string }));
  }
  async saveCampaign(c: Campaign) { this.upsert((this.d.campaigns ??= []), c, (x) => x.id === c.id); }
  async getCampaign(id: string) { return clone((this.d.campaigns ?? []).find((c) => c.id === id) ?? null); }
  async listCampaigns() { return clone([...(this.d.campaigns ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))); }
  async addMailSends(rows: MailSend[]) {
    const list = (this.d.mailSends ??= []);
    const have = new Set(list.map((r) => r.campaignId + '|' + r.memberId));
    let n = 0;
    for (const r of rows) if (!have.has(r.campaignId + '|' + r.memberId)) { list.push(clone(r)); have.add(r.campaignId + '|' + r.memberId); n++; }
    return n;
  }
  async dueMailSends(campaignId: string, now: string, limit: number) {
    return clone((this.d.mailSends ?? []).filter((r) => r.campaignId === campaignId && (r.status === 'waiting' || r.status === 'retry') && r.nextAt <= now)
      .sort((a, b) => a.nextAt.localeCompare(b.nextAt)).slice(0, limit));
  }
  async saveMailSend(r: MailSend) { this.upsert((this.d.mailSends ??= []), r, (x) => x.campaignId === r.campaignId && x.memberId === r.memberId); }
  async findMailSend(messageId: string) { return clone((this.d.mailSends ?? []).find((r) => r.messageId === messageId) ?? null); }
  async mailCounts(campaignId: string) {
    const out: Partial<Record<MailSendStatus, number>> = {};
    for (const r of this.d.mailSends ?? []) if (r.campaignId === campaignId) out[r.status] = (out[r.status] ?? 0) + 1;
    return out;
  }
  async listAllMembers(limit: number, offset: number, search?: string, status?: MemberStatus, opts: ListMembersOpts = {}) {
    let rows = [...this.d.members].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (status) rows = rows.filter((m) => m.status === status);
    if (opts.notBack) rows = rows.filter(notBack);
    const na = opts.noAbout;
    if (na) rows = rows.filter((m) => (na.includeImported || !m.imported) && !m.keepNoAbout && !(m.about ?? '').trim() && m.createdAt < na.joinedBefore
      && (!na.joinedFrom || m.createdAt >= na.joinedFrom) && m.lastActiveAt < na.quietSince);
    // newest marker first, so the account just flagged is at the top
    if (opts.watched) rows = rows.filter((m) => !!m.watch).sort((a, b) => b.watch!.at.localeCompare(a.watch!.at));
    if (search) {
      const s = search.toLowerCase();
      rows = rows.filter((m) => m.displayName.toLowerCase().includes(s) || m.city.toLowerCase().includes(s));
    }
    return { total: rows.length, rows: clone(rows.slice(offset, offset + limit)) };
  }

  async countWatched() { return this.d.members.filter((m) => !!m.watch).length; }

  async listPhotos(memberId: string) {
    return clone(this.d.photos.filter((p) => p.memberId === memberId).sort((a, b) => a.sort - b.sort));
  }
  async listPhotosFor(ids: string[]) {
    const set = new Set(ids);
    return clone(this.d.photos.filter((p) => set.has(p.memberId)).sort((a, b) => a.sort - b.sort));
  }
  async getPhoto(id: string) { return clone(this.d.photos.find((p) => p.id === id) ?? null); }
  async savePhoto(p: Photo) { this.upsert(this.d.photos, p, (x) => x.id === p.id); }
  async deletePhoto(id: string) { this.d.photos = this.d.photos.filter((p) => p.id !== id); }
  async findPhotosByFingerprint(fp: string) { return clone(this.d.photos.filter((p) => sameFingerprint(p.fingerprint, fp))); }

  async getAccess(o: string, v: string) {
    return clone(this.d.access.find((a) => a.ownerId === o && a.viewerId === v) ?? null);
  }
  async saveAccess(a: PrivateAccess) {
    this.upsert(this.d.access, a, (x) => x.ownerId === a.ownerId && x.viewerId === a.viewerId);
  }
  async listAccessForOwner(o: string) { return clone(this.d.access.filter((a) => a.ownerId === o)); }
  async listAccessForViewer(v: string) { return clone(this.d.access.filter((a) => a.viewerId === v)); }
  async saveReveal(r: PhotoReveal) { (this.d.reveals ??= []).push(clone(r)); }
  async listReveals(memberId: string, limit: number) {
    return clone((this.d.reveals ?? []).filter((r) => r.viewerId === memberId || r.ownerId === memberId)
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit));
  }

  async addLike(l: Like) {
    const i = this.d.likes.findIndex((x) => x.fromId === l.fromId && x.toId === l.toId);
    if (i < 0) this.d.likes.push(clone(l));
    else if (l.vip && !this.d.likes[i].vip) this.d.likes[i] = clone(l);
  }
  async addPass(p: Pass) {
    this.upsert(this.d.passes, p, (x) => x.fromId === p.fromId && x.toId === p.toId);
  }
  async setFavorite(f: Favorite, on: boolean) {
    this.d.favorites = this.d.favorites.filter((x) => !(x.fromId === f.fromId && x.toId === f.toId));
    if (on) this.d.favorites.push(clone(f));
  }
  async listFavoritesFrom(id: string) { return clone(this.d.favorites.filter((f) => f.fromId === id)); }
  async listPassesFrom(id: string, since: string) {
    return clone(this.d.passes.filter((p) => p.fromId === id && p.at >= since));
  }
  async removeLike(f: string, t: string) {
    this.d.likes = this.d.likes.filter((x) => !(x.fromId === f && x.toId === t));
  }
  async listLikesTo(id: string) { return clone(this.d.likes.filter((l) => l.toId === id)); }
  async listLikesFrom(id: string) { return clone(this.d.likes.filter((l) => l.fromId === id)); }
  async likeNorms(since: string) {
    const perDay = new Map<string, number>();
    for (const l of this.d.likes) if (l.at >= since) { const k = l.fromId + '|' + l.at.slice(0, 10); perDay.set(k, (perDay.get(k) ?? 0) + 1); }
    const byGender = new Map<string, number[]>();
    for (const [k, n] of perDay) {
      const g = this.d.members.find((m) => m.id === k.split('|')[0])?.gender;
      if (g) byGender.set(g, [...(byGender.get(g) ?? []), n]);
    }
    return [...byGender.entries()].map(([gender, ns]) => {
      // same as Postgres percentile_cont(0.95): linear between the two nearest ranks
      const s = ns.sort((a, b) => a - b), r = 0.95 * (s.length - 1), lo = Math.floor(r);
      return { gender, memberDays: s.length, p95: s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (r - lo) };
    });
  }
  async recordView(v: View) {
    this.upsert(this.d.views, v, (x) => x.viewerId === v.viewerId && x.viewedId === v.viewedId);
  }
  async listViewsOf(id: string) { return clone(this.d.views.filter((v) => v.viewedId === id)); }
  async addBlock(b: Block) {
    if (!this.d.blocks.some((x) => x.blockerId === b.blockerId && x.blockedId === b.blockedId)) this.d.blocks.push(clone(b));
  }
  async removeBlock(a: string, b: string) {
    this.d.blocks = this.d.blocks.filter((x) => !(x.blockerId === a && x.blockedId === b));
  }
  async listBlocksInvolving(id: string) {
    return clone(this.d.blocks.filter((b) => b.blockerId === id || b.blockedId === id));
  }

  async saveMessage(m: Message) { this.upsert(this.d.messages, m, (x) => x.id === m.id); }
  async getMessage(id: string) { return clone(this.d.messages.find((m) => m.id === id) ?? null); }
  async listMessagesInvolving(id: string) {
    return clone(this.d.messages.filter((m) => m.fromId === id || m.toId === id).sort((a, b) => a.at.localeCompare(b.at)));
  }
  async listMessagesBetween(a: string, b: string) {
    return clone(
      this.d.messages
        .filter((m) => (m.fromId === a && m.toId === b) || (m.fromId === b && m.toId === a))
        .sort((x, y) => x.at.localeCompare(y.at)),
    );
  }
  async listMessagesFromSince(f: string, since: string) {
    return clone(this.d.messages.filter((m) => m.fromId === f && m.at >= since));
  }
  async markRead(toId: string, fromId: string, at: string) {
    for (const m of this.d.messages) if (m.toId === toId && m.fromId === fromId && !m.readAt && !m.held && !m.deletedBy?.[toId]) m.readAt = at;
  }
  async markDeleted(memberId: string, otherId: string, at: string) {
    for (const m of this.d.messages) {
      const pair = (m.fromId === memberId && m.toId === otherId) || (m.fromId === otherId && m.toId === memberId && !m.held);
      if (pair && !m.deletedBy?.[memberId]) m.deletedBy = { ...m.deletedBy, [memberId]: at };
    }
  }
  async addOptIn(o: ContactOptIn) {
    if (!this.d.optins.some((x) => x.memberId === o.memberId && x.otherId === o.otherId)) this.d.optins.push(clone(o));
  }
  async removeOptIn(memberId: string, otherId: string) {
    this.d.optins = this.d.optins.filter((x) => !(x.memberId === memberId && x.otherId === otherId));
  }
  async listOptIns(a: string, b: string) {
    return clone(this.d.optins.filter((o) => (o.memberId === a && o.otherId === b) || (o.memberId === b && o.otherId === a)));
  }

  async saveReport(r: Report) { this.d.reports.push(clone(r)); }
  async listReportsAbout(t: string) { return clone(this.d.reports.filter((r) => r.targetId === t).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100)); }
  async countReports(t: string) { return this.d.reports.filter((r) => r.targetId === t).length; }
  async saveModeration(i: ModerationItem) { this.upsert(this.d.moderation, i, (x) => x.id === i.id); }
  async getModeration(id: string) { return clone(this.d.moderation.find((m) => m.id === id) ?? null); }
  async listModeration(status: ReviewStatus | 'all', opts: { kind?: string; kinds?: string[]; confidence?: string; limit?: number } = {}) {
    return clone(
      this.d.moderation
        .filter((m) => (status === 'all' || m.status === status) && (!opts.kind || m.kind === opts.kind) && (!opts.kinds || opts.kinds.includes(m.kind)) && (opts.confidence === undefined || (m.confidence ?? '') === opts.confidence))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, opts.limit ?? 200),
    );
  }
  async countPendingByConfidence(kind: string) {
    const out: Record<string, number> = {};
    for (const m of this.d.moderation) if (m.status === 'pending' && m.kind === kind) out[m.confidence ?? ''] = (out[m.confidence ?? ''] ?? 0) + 1;
    return out;
  }

  async listEvents() { return clone(this.d.events!); }
  async getEvent(id: string) { return clone(this.d.events!.find((e) => e.id === id) ?? null); }
  async saveEvent(e: SiteEvent) { this.upsert(this.d.events!, e, (x) => x.id === e.id); }
  async deleteEvent(id: string) { this.d.events = this.d.events!.filter((e) => e.id !== id); this.d.rsvps = this.d.rsvps!.filter((r) => r.eventId !== id); }
  async setRsvp(r: EventRsvp | { eventId: string; memberId: string; status: null }) {
    this.d.rsvps = this.d.rsvps!.filter((x) => !(x.eventId === r.eventId && x.memberId === r.memberId));
    if (r.status) this.d.rsvps.push(clone(r as EventRsvp));
  }
  async listRsvpsFor(ids: string[]) { return clone(this.d.rsvps!.filter((r) => ids.includes(r.eventId))); }
  async listLessons() { return clone([...(this.d.lessons ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))); }
  async getLesson(id: string) { return clone((this.d.lessons ?? []).find((l) => l.id === id) ?? null); }
  async saveLesson(l: AiLesson) { this.d.lessons ??= []; this.upsert(this.d.lessons, l, (x) => x.id === l.id); }
  async deleteLesson(id: string) { this.d.lessons = (this.d.lessons ?? []).filter((l) => l.id !== id); }
  async getTranslation(id: string) { return clone((this.d.translations ?? []).find((t) => t.id === id) ?? null); }
  async saveTranslation(t: CachedTranslation) { this.d.translations ??= []; this.upsert(this.d.translations, t, (x) => x.id === t.id); }
  async listFeedback(memberId?: string) {
    return clone((this.d.feedback ?? []).filter((f) => !memberId || f.memberId === memberId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }
  async getFeedback(id: string) { return clone((this.d.feedback ?? []).find((f) => f.id === id) ?? null); }
  async saveFeedback(f: Feedback) { this.upsert(this.d.feedback ??= [], f, (x) => x.id === f.id); }
  async listNews() { return clone(this.d.news!); }
  async getNews(id: string) { return clone(this.d.news!.find((p) => p.id === id) ?? null); }
  async saveNews(p: NewsPost) { this.upsert(this.d.news!, p, (x) => x.id === p.id); }
  async deleteNews(id: string) { this.d.news = this.d.news!.filter((p) => p.id !== id); }
  async listRsvpsOf(memberId: string) { return clone(this.d.rsvps!.filter((r) => r.memberId === memberId)); }

  async listGroups() { return clone(this.d.groups!); }
  async getGroup(id: string) { return clone(this.d.groups!.find((g) => g.id === id) ?? null); }
  async saveGroup(g: Group) { this.upsert(this.d.groups!, g, (x) => x.id === g.id); }
  async deleteGroup(id: string) {
    this.d.groups = this.d.groups!.filter((g) => g.id !== id);
    this.d.groupMembers = this.d.groupMembers!.filter((m) => m.groupId !== id);
    this.d.groupPosts = this.d.groupPosts!.filter((p) => p.groupId !== id);
  }
  async listGroupMembers(groupId: string) { return clone(this.d.groupMembers!.filter((m) => m.groupId === groupId)); }
  async listGroupMembershipsOf(memberId: string) { return clone(this.d.groupMembers!.filter((m) => m.memberId === memberId)); }
  async saveGroupMember(m: GroupMembership) { this.upsert(this.d.groupMembers!, m, (x) => x.groupId === m.groupId && x.memberId === m.memberId); }
  async deleteGroupMember(groupId: string, memberId: string) {
    this.d.groupMembers = this.d.groupMembers!.filter((x) => !(x.groupId === groupId && x.memberId === memberId));
  }
  async listGroupPosts(groupId: string, kind: 'chat' | 'announcement', limit: number) {
    return clone(this.d.groupPosts!.filter((p) => p.groupId === groupId && p.kind === kind).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit));
  }
  async listGroupPostsSince(groupId: string, kind: 'chat' | 'announcement', sinceIso: string) {
    return clone(this.d.groupPosts!.filter((p) => p.groupId === groupId && p.kind === kind && p.at >= sinceIso));
  }
  async getGroupPost(id: string) { return clone(this.d.groupPosts!.find((p) => p.id === id) ?? null); }
  async saveGroupPost(p: GroupPost) { this.upsert(this.d.groupPosts!, p, (x) => x.id === p.id); }

  async listPages() { return clone(this.d.pages); }
  async getPage(slug: string) { return clone(this.d.pages.find((p) => p.slug === slug) ?? null); }
  async savePage(p: ContentPage) { this.upsert(this.d.pages, p, (x) => x.slug === p.slug); }
  async deletePage(slug: string) { this.d.pages = this.d.pages.filter((p) => p.slug !== slug); }

  async saveChallenge(c: VerificationChallenge) { this.upsert(this.d.challenges, c, (x) => x.id === c.id); }
  async getChallenge(id: string) { return clone(this.d.challenges.find((c) => c.id === id) ?? null); }
  async saveCodeSend(c: CodeSend) { this.upsert((this.d.codeSends ??= []), c, (x) => x.id === c.id); }
  async updateCodeSend(id: string, patch: CodeSendPatch) { const c = this.d.codeSends?.find((x) => x.id === id); if (c) Object.assign(c, clone(patch)); }
  async getCodeSend(id: string) { return clone(this.d.codeSends?.find((c) => c.id === id) ?? null); }
  async findCodeSend(messageId: string) { return clone(this.d.codeSends?.find((c) => c.messageId === messageId) ?? null); }
  async listCodeSends(o: { targetHash?: string; failedOnly?: boolean; limit: number }) {
    return clone((this.d.codeSends ?? []).filter((c) => (!o.targetHash || c.targetHash === o.targetHash) && (!o.failedOnly || c.status === 'failed'))
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, o.limit));
  }
  async saveSession(s: MemberSession) { this.upsert(this.d.sessions, s, (x) => x.token === s.token); }
  async listSessionsOf(memberId: string) { return clone(this.d.sessions.filter((s) => s.memberId === memberId)); }
  async listCredentials(memberId: string) { return clone((this.d.credentials ?? []).filter((c) => c.memberId === memberId)); }
  async getCredential(id: string) { return clone((this.d.credentials ?? []).find((c) => c.id === id) ?? null); }
  async saveCredential(c: MemberCredential) { this.upsert((this.d.credentials ??= []), c, (x) => x.id === c.id); }
  async deleteCredential(id: string) { this.d.credentials = (this.d.credentials ?? []).filter((c) => c.id !== id); }
  async getSession(t: string) { return clone(this.d.sessions.find((s) => s.token === t) ?? null); }
  async deleteSession(t: string) { this.d.sessions = this.d.sessions.filter((s) => s.token !== t); }

  async saveSubscription(s: Subscription) {
    this.d.subscriptions = (this.d.subscriptions ?? []).filter((x) => x.id !== s.id).concat(clone(s));
  }
  async getSubscription(id: string) { return clone((this.d.subscriptions ?? []).find((s) => s.id === id) ?? null); }
  private seenEvents = new Set<string>();
  async claimWebhookEvent(provider: string, eventId: string) {
    const k = provider + ':' + eventId;
    if (this.seenEvents.has(k)) return false;
    this.seenEvents.add(k);
    return true;
  }
  async findSubscriptionByRef(provider: string, ref: string) {
    return clone((this.d.subscriptions ?? []).find((s) => s.provider === provider && s.providerRef === ref) ?? null);
  }
  async cleanup(now: string) {
    const d = this.d;
    d.sessions = d.sessions.filter((s) => s.expiresAt > now);
    d.challenges = d.challenges.filter((c) => c.expiresAt > now);
    const oldCodes = new Date(Date.parse(now) - CODE_SENDS_KEEP_DAYS * 86400e3).toISOString();
    d.codeSends = (d.codeSends ?? []).filter((c) => c.at >= oldCodes);
    // Visitor hashes and their salts are only needed for today's counts; daily totals stay.
    const a = (d.analytics ??= emptyAnalytics());
    const keep = new Date(Date.parse(now) - 2 * 86400e3).toISOString().slice(0, 10);
    a.salts = a.salts.filter((x) => x.day >= keep);
    a.visitors = a.visitors.filter((x) => x.day >= keep);
    const stale = new Date(Date.parse(now) - 2 * 86400e3).toISOString();
    d.subscriptions = (d.subscriptions ?? []).filter((s) => !(s.status === 'pending' && s.createdAt < stale));
    for (const m of d.members) if (m.network) { const n = pruneNetwork(m.network, new Date(now)); if (n) m.network = n; else delete m.network; }
    const lapsed: string[] = [];
    for (const s of d.subscriptions) {
      if (s.status === 'cancelled' && s.currentPeriodEnd && s.currentPeriodEnd < now) { s.status = 'expired'; s.updatedAt = now; lapsed.push(s.memberId); }
    }
    return { lapsedMemberIds: [...new Set(lapsed)] };
  }
  async listSubscriptions(memberId: string) { return clone((this.d.subscriptions ?? []).filter((s) => s.memberId === memberId)); }
  async savePushToken(t: PushToken) {
    this.d.push = (this.d.push ?? []).filter((x) => x.token !== t.token).concat(clone(t));
  }
  async listPushTokens(id: string) { return clone((this.d.push ?? []).filter((x) => x.memberId === id)); }
  async deletePushToken(token: string) { this.d.push = (this.d.push ?? []).filter((x) => x.token !== token); }

  async markActive(memberId: string, day: string) {
    const a = this.d.analytics!, k = day + '|' + memberId;
    if (!a.activeDays.includes(k)) a.activeDays.push(k);
  }
  async bumpDaily(metric: 'sign_ins', day: string, n = 1) {
    const a = this.d.analytics!, k = metric + '|' + day;
    a.daily[k] = (a.daily[k] ?? 0) + n;
  }
  async trafficSalt(day: string, fresh: string) {
    const a = this.d.analytics!;
    const hit = a.salts.find((x) => x.day === day);
    if (hit) return hit.salt;
    a.salts.push({ day, salt: fresh });
    return fresh;
  }
  async recordHit(h: TrafficHit) {
    const a = this.d.analytics!;
    let t = a.traffic.find((x) => x.day === h.day);
    if (!t) { t = { day: h.day, views: 0, visitors: 0, visits: 0 }; a.traffic.push(t); }
    t.views++;
    const v = a.visitors.find((x) => x.day === h.day && x.visitor === h.visitor);
    if (!v) { a.visitors.push({ day: h.day, visitor: h.visitor, lastAt: h.at }); t.visitors++; t.visits++; }
    else { if (Date.parse(h.at) - Date.parse(v.lastAt) > 30 * 60_000) t.visits++; v.lastAt = h.at; }
    const p = a.pages.find((x) => x.day === h.day && x.path === h.path);
    if (p) p.views++; else a.pages.push({ day: h.day, path: h.path, views: 1 });
    const r = a.refs.find((x) => x.day === h.day && x.host === h.refHost);
    if (r) r.views++; else a.refs.push({ day: h.day, host: h.refHost, views: 1 });
  }
  async noteSignIn(memberId: string, day: string) {
    const list = (this.d.analytics!.signIns ??= []);
    const hit = list.find((x) => x.day === day && x.memberId === memberId);
    if (hit) hit.n++; else list.push({ day, memberId, n: 1 });
  }
  async kpiDetail(metric: KpiMetric, fromDay: string, toDay: string, limit: number): Promise<KpiDetailRaw> {
    const d = this.d, a = d.analytics!;
    const lo = reportDayStart(fromDay), hi = reportDayStart(addDays(toDay, 1));
    const inRange = (iso?: string) => !!iso && iso >= lo && iso < hi;
    const inDays = (day: string) => day >= fromDay && day <= toDay;
    const people = (rows: { id: string; day: string; n: number }[]) => {
      const m = new Map<string, { id: string; at: string; n: number }>();
      for (const r of rows) {
        const x = m.get(r.id) ?? { id: r.id, at: r.day, n: 0 };
        x.n += r.n; if (r.day > x.at) x.at = r.day;
        m.set(r.id, x);
      }
      const all = [...m.values()].map((x) => ({ ...x, at: x.at.length === 10 ? x.at + 'T12:00:00.000Z' : x.at }))
        .sort((p, q) => q.n - p.n || q.at.localeCompare(p.at));
      return { total: all.length, people: all.slice(0, limit) };
    };
    switch (metric) {
      case 'signups': {
        const rows = d.members.filter((m) => !m.imported && inRange(m.createdAt)).sort((p, q) => q.createdAt.localeCompare(p.createdAt));
        return { total: rows.length, people: rows.slice(0, limit).map((m) => ({ id: m.id, at: m.createdAt, n: 1 })) };
      }
      case 'active':
        return people(a.activeDays.map((k) => ({ day: k.slice(0, 10), id: k.slice(11), n: 1 })).filter((r) => inDays(r.day)));
      case 'signIns':
        return people((a.signIns ?? []).filter((r) => inDays(r.day)).map((r) => ({ id: r.memberId, day: r.day, n: r.n })));
      case 'messages': {
        const m = new Map<string, NonNullable<KpiDetailRaw['messagePairs']>[number]>();
        for (const x of d.messages) {
          if (x.id.startsWith('msg_imp_') || !inRange(x.at)) continue;
          const k = x.fromId + '>' + x.toId;
          const r = m.get(k) ?? { fromId: x.fromId, toId: x.toId, n: 0, held: 0, flagged: 0, lastAt: x.at };
          r.n++; if (x.held) r.held++; if (x.flags.length) r.flagged++; if (x.at > r.lastAt) r.lastAt = x.at;
          m.set(k, r);
        }
        const all = [...m.values()].sort((p, q) => q.n - p.n || q.lastAt.localeCompare(p.lastAt));
        return { total: all.reduce((t, r) => t + r.n, 0), messagePairs: all.slice(0, limit) };
      }
      case 'photos': {
        const rows = d.photos.filter((p) => !p.id.startsWith('ph_imp_') && inRange(p.createdAt)).sort((p, q) => q.createdAt.localeCompare(p.createdAt));
        return { total: rows.length, photos: clone(rows.slice(0, limit)) };
      }
      case 'moderation': {
        const rows = d.moderation.filter((i) => !i.id.startsWith('mod_imp_') && inRange(i.createdAt)).sort((p, q) => q.createdAt.localeCompare(p.createdAt));
        return { total: rows.length, moderation: clone(rows.slice(0, limit)) };
      }
      default: {
        const t = a.traffic.filter((x) => inDays(x.day));
        const sum = <T,>(rows: T[], key: (r: T) => string, val: (r: T) => number) => {
          const m = new Map<string, number>();
          for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + val(r));
          return [...m.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, limit);
        };
        const pages = sum(a.pages.filter((p) => inDays(p.day)), (p) => p.path, (p) => p.views).map(([path, views]) => ({ path, views }));
        return {
          total: t.reduce((n, x) => n + x.views, 0),
          traffic: {
            views: t.reduce((n, x) => n + x.views, 0), visitors: t.reduce((n, x) => n + x.visitors, 0), visits: t.reduce((n, x) => n + x.visits, 0),
            pages, referrers: sum(a.refs.filter((r) => inDays(r.day)), (r) => r.host, (r) => r.views).map(([host, views]) => ({ host, views })),
          },
        };
      }
    }
  }
  async kpis(since: string, topSince: string, nowIso: string): Promise<SiteKpiRaw> {
    const d = this.d, a = d.analytics!;
    const now = Date.parse(nowIso);
    const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
    const native = d.members.filter((m) => !m.imported);
    // An imported member counts as active only once they use the new site.
    const seen = d.members.filter((m) => !m.imported || m.lastActiveAt > m.imported.at);
    const sum = <T,>(rows: T[], key: (r: T) => string, val: (r: T) => number, limit: number) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + val(r));
      return [...m.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, limit);
    };
    const imported = d.members.filter((m) => m.imported);
    return {
      members: d.members.filter((m) => m.status !== 'deleted').length,
      signups: countByDay(native, (m) => dayOf(m.createdAt), since),
      signupsCompleted: countByDay(native.filter((m) => m.profileComplete), (m) => dayOf(m.createdAt), since),
      imported: {
        total: imported.length,
        returned: imported.filter((m) => m.lastActiveAt > m.imported!.at).length,
        days: countByDay(imported, (m) => dayOf(m.imported!.at), '0000'),
      },
      active: {
        day: seen.filter((m) => m.lastActiveAt >= ago(1)).length,
        week: seen.filter((m) => m.lastActiveAt >= ago(7)).length,
        month: seen.filter((m) => m.lastActiveAt >= ago(30)).length,
        period: seen.filter((m) => m.lastActiveAt >= reportDayStart(topSince)).length,
      },
      activeDaily: countByDay(a.activeDays, (k) => k.slice(0, 10), since),
      signIns: Object.entries(a.daily).filter(([k]) => k.startsWith('sign_ins|') && k.slice(9) >= since)
        .map(([k, n]) => ({ day: k.slice(9), n })).sort((x, y) => x.day.localeCompare(y.day)),
      messages: countByDay(d.messages.filter((m) => !m.id.startsWith('msg_imp_')), (m) => dayOf(m.at), since),
      photos: countByDay(d.photos.filter((p) => !p.id.startsWith('ph_imp_')), (p) => p.createdAt && dayOf(p.createdAt), since),
      moderationAdded: countByDay(d.moderation.filter((i) => !i.id.startsWith('mod_imp_')), (i) => dayOf(i.createdAt), since),
      moderationWaiting: d.moderation.filter((i) => i.status === 'pending').length,
      moderationWaitingPhotos: d.moderation.filter((i) => i.status === 'pending' && i.kind === 'photo').length,
      traffic: a.traffic.filter((t) => t.day >= since).sort((x, y) => x.day.localeCompare(y.day)).map((t) => ({ ...t })),
      topPages: sum(a.pages.filter((p) => p.day >= topSince), (p) => p.path, (p) => p.views, 10).map(([path, views]) => ({ path, views })),
      referrers: sum(a.refs.filter((r) => r.day >= topSince), (r) => r.host, (r) => r.views, 10).map(([host, views]) => ({ host, views })),
    };
  }

  async memberPlaceCounts(): Promise<PlaceCountRaw[]> {
    const m = new Map<string, PlaceCountRaw>();
    for (const x of this.d.members) {
      if (x.status === 'deleted') continue;
      const country = x.country ?? '', region = x.region ?? '';
      const k = country + '|' + region;
      const r = m.get(k) ?? { country, region, n: 0 };
      r.n++;
      m.set(k, r);
    }
    return [...m.values()];
  }
  async listMembersInPlace(place: { countries: string[]; regions?: string[] }, limit: number, offset: number) {
    const rows = this.d.members.filter((x) => x.status !== 'deleted' && place.countries.includes(x.country ?? '') && (!place.regions || place.regions.includes(x.region ?? '')))
      .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt) || a.id.localeCompare(b.id));
    return { total: rows.length, rows: clone(rows.slice(offset, offset + limit)) };
  }

  async demographicRows(who: DemographicsWho, activeSince: string, skipFields: string[]): Promise<DemographicRow[]> {
    return this.d.members
      .filter((x) => x.status !== 'deleted' && (who === 'all' || x.status === 'active') && (who !== 'active30' || x.lastActiveAt >= activeSince))
      .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt) || a.id.localeCompare(b.id))
      .map((x) => clone({
        id: x.id, gender: x.gender, birthYear: x.birthYear, seeking: x.seeking, seekingCouples: x.seekingCouples, kind: x.kind, partner: x.partner,
        fields: Object.fromEntries(Object.entries(x.fields).filter(([k]) => !skipFields.includes(k))),
        profileComplete: x.profileComplete, displayName: x.displayName, imported: x.imported,
      }));
  }

  async stats(nowIso: string) {
    const now = Date.parse(nowIso);
    const day = new Date(now - 86_400_000).toISOString();
    const week = new Date(now - 7 * 86_400_000).toISOString();
    return {
      members: this.d.members.filter((m) => m.status !== 'deleted').length,
      activeToday: this.d.members.filter((m) => m.lastActiveAt >= day).length,
      newThisWeek: this.d.members.filter((m) => m.createdAt >= week).length,
      paid: this.d.members.filter((m) => m.tier === 'paid' || m.tier === 'vip').length,
      messagesToday: this.d.messages.filter((m) => m.at >= day).length,
    };
  }
}
