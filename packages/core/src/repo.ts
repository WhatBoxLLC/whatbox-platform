// Storage interfaces. The API implements these on PostgreSQL (one database per site plus
// a control database); the clickable preview implements them in memory.
import type {
  AdminUser, AuditEntry, Campaign, MailSend, MailSendStatus, MemberStatus, EventRsvp, SiteEvent, Block, Favorite, MemberEvent, Pass, ContactOptIn, ContentPage, Gender, Like, Member, Message, ModerationItem,
  Photo, PrivateAccess, PushToken, Report, Subscription, SubscriptionStatus, ReviewStatus, Site, SiteKpiRaw, TrafficHit, UsageKind, VerificationChallenge, View,
} from './types';

export interface AdminSession { token: string; adminId: string; expiresAt: string }
export interface AdminChallenge { id: string; adminId: string; codeHash: string; expiresAt: string; attempts: number }
export interface MemberSession { token: string; memberId: string; expiresAt: string }

export interface ControlRepo {
  listSites(): Promise<Site[]>;
  getSite(id: string): Promise<Site | null>;
  findSite(hostOrSlug: string): Promise<Site | null>;
  saveSite(site: Site): Promise<void>;
  getAdmin(id: string): Promise<AdminUser | null>;
  getAdminByEmail(email: string): Promise<AdminUser | null>;
  listAdmins(): Promise<AdminUser[]>;
  saveAdmin(a: AdminUser): Promise<void>;
  deleteAdmin(id: string): Promise<void>;
  saveAdminSession(s: AdminSession): Promise<void>;
  getAdminSession(token: string): Promise<AdminSession | null>;
  deleteAdminSession(token: string): Promise<void>;
  saveAdminChallenge(c: AdminChallenge): Promise<void>;
  getAdminChallenge(id: string): Promise<AdminChallenge | null>;
  deleteAdminChallenge(id: string): Promise<void>;
  // Fixed-window counter shared by every API instance: returns the count including this hit.
  hit(key: string, windowSeconds: number, nowIso: string): Promise<number>;
  // Metering for licensing: counts only, no content.
  recordUsage(siteId: string, kind: UsageKind, qty: number, atIso: string): Promise<void>;
  audit(e: AuditEntry): Promise<void>;
  listAudit(opts: { siteIds?: string[]; limit: number }): Promise<AuditEntry[]>; // siteIds undefined = everything
  // Deletes expired admin sessions and codes, and old rate-limit windows.
  cleanup(nowIso: string): Promise<void>;
  usageSummary(sinceIso: string, untilIso?: string): Promise<{ siteId: string; kind: UsageKind; qty: number }[]>;
  // Every email sent through the shared Azure email service (codes and announcements), so announcements
  // stay under its hourly limit and leave room for sign-in codes. No addresses: site, kind and Azure's id only.
  logMail(e: MailLogEntry): Promise<void>;
  countMailSince(sinceIso: string): Promise<number>;
  findMailMessage(messageId: string): Promise<{ siteId: string; kind: MailKind } | null>;
}
export type MailKind = 'code' | 'admin_code' | 'campaign' | 'notice';
export interface MailLogEntry { siteId: string; kind: MailKind; at: string; messageId?: string }
// Creates a new site's own database and schema. The preview's in-memory store needs nothing.
export interface SiteProvisioner { provision(site: Site): Promise<void> }

// Coarse prefilter. Distance, custom fields, sorting and paging happen in the service.
export interface MemberQuery {
  excludeIds: string[];
  genders?: Gender[];
  birthYearMin?: number;
  birthYearMax?: number;
  activeSince?: string;
  bbox?: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  onlyComplete: boolean;
}

export interface SiteRepo {
  // members
  getMember(id: string): Promise<Member | null>;
  getMembers(ids: string[]): Promise<Member[]>;
  findMemberByHash(kind: 'email' | 'phone' | 'identity', hash: string): Promise<Member | null>;
  deleteMember(id: string): Promise<void>; // the member and everything that references them
  saveMember(m: Member): Promise<void>;
  queryMembers(q: MemberQuery): Promise<Member[]>;
  listAllMembers(limit: number, offset: number, search?: string, status?: MemberStatus): Promise<{ total: number; rows: Member[] }>;
  listDeletedBefore(beforeIso: string): Promise<string[]>; // ids of deleted accounts due to be erased
  deleteSessionsOf(memberId: string): Promise<void>;

  // photos
  listPhotos(memberId: string): Promise<Photo[]>;
  listPhotosFor(memberIds: string[]): Promise<Photo[]>;
  getPhoto(id: string): Promise<Photo | null>;
  savePhoto(p: Photo): Promise<void>;
  deletePhoto(id: string): Promise<void>;

  // private photo access
  getAccess(ownerId: string, viewerId: string): Promise<PrivateAccess | null>;
  saveAccess(a: PrivateAccess): Promise<void>;
  listAccessForOwner(ownerId: string): Promise<PrivateAccess[]>;
  listAccessForViewer(viewerId: string): Promise<PrivateAccess[]>;

  // likes, views, blocks
  addLike(l: Like): Promise<void>; // upsert: a later priority like upgrades a plain one
  removeLike(fromId: string, toId: string): Promise<void>;
  listLikesTo(memberId: string): Promise<Like[]>;
  listLikesFrom(memberId: string): Promise<Like[]>;
  addPass(p: Pass): Promise<void>;
  setFavorite(f: Favorite, on: boolean): Promise<void>;
  listFavoritesFrom(memberId: string): Promise<Favorite[]>;
  listPassesFrom(memberId: string, sinceIso: string): Promise<Pass[]>;
  recordView(v: View): Promise<void>; // keeps the latest view per pair
  listViewsOf(memberId: string): Promise<View[]>;
  addBlock(b: Block): Promise<void>;
  removeBlock(blockerId: string, blockedId: string): Promise<void>;
  listBlocksInvolving(memberId: string): Promise<Block[]>;

  // messaging
  saveMessage(m: Message): Promise<void>;
  getMessage(id: string): Promise<Message | null>;
  listMessagesInvolving(memberId: string): Promise<Message[]>;
  listMessagesBetween(a: string, b: string): Promise<Message[]>;
  listMessagesFromSince(fromId: string, sinceIso: string): Promise<Message[]>;
  markRead(toId: string, fromId: string, at: string): Promise<void>;
  addOptIn(o: ContactOptIn): Promise<void>;
  listOptIns(a: string, b: string): Promise<ContactOptIn[]>;

  // safety
  saveReport(r: Report): Promise<void>;
  countReports(targetId: string): Promise<number>;
  listReportsAbout(targetId: string): Promise<Report[]>;
  saveModeration(item: ModerationItem): Promise<void>;
  getModeration(id: string): Promise<ModerationItem | null>;
  /** Newest first, at most 200 (or limit). kind/confidence narrow it to one kind of item or one confidence bucket. */
  listModeration(status: ReviewStatus | 'all', opts?: { kind?: string; confidence?: string; limit?: number }): Promise<ModerationItem[]>;
  /** Waiting items of one kind, counted by confidence ('' for none). */
  countPendingByConfidence(kind: string): Promise<Record<string, number>>;
  // Members with something waiting in the moderation queue (all of them, not just the first page), by kind.
  pendingModerationMembers(): Promise<{ memberId: string; kind: string }[]>;

  // announcement emails
  saveCampaign(c: Campaign): Promise<void>;
  getCampaign(id: string): Promise<Campaign | null>;
  listCampaigns(): Promise<Campaign[]>;
  addMailSends(rows: MailSend[]): Promise<number>; // skips members already queued for that campaign
  dueMailSends(campaignId: string, nowIso: string, limit: number): Promise<MailSend[]>;
  saveMailSend(row: MailSend): Promise<void>;
  findMailSend(messageId: string): Promise<MailSend | null>;
  mailCounts(campaignId: string): Promise<Partial<Record<MailSendStatus, number>>>;

  // site events
  listEvents(): Promise<SiteEvent[]>;
  getEvent(id: string): Promise<SiteEvent | null>;
  saveEvent(e: SiteEvent): Promise<void>;
  deleteEvent(id: string): Promise<void>; // and its RSVPs
  setRsvp(r: EventRsvp | { eventId: string; memberId: string; status: null }): Promise<void>;
  listRsvpsFor(eventIds: string[]): Promise<EventRsvp[]>;
  listRsvpsOf(memberId: string): Promise<EventRsvp[]>;

  // public content
  listPages(): Promise<ContentPage[]>;
  getPage(slug: string): Promise<ContentPage | null>;
  savePage(p: ContentPage): Promise<void>;
  deletePage(slug: string): Promise<void>;

  // auth
  saveChallenge(c: VerificationChallenge): Promise<void>;
  getChallenge(id: string): Promise<VerificationChallenge | null>;
  saveSession(s: MemberSession): Promise<void>;
  getSession(token: string): Promise<MemberSession | null>;
  deleteSession(token: string): Promise<void>;

  // billing
  saveSubscription(s: Subscription): Promise<void>;
  getSubscription(id: string): Promise<Subscription | null>;
  findSubscriptionByRef(provider: string, ref: string): Promise<Subscription | null>;
  claimWebhookEvent(provider: string, eventId: string): Promise<boolean>;
  // Deletes expired sessions and codes and abandoned checkouts; marks cancelled subscriptions
  // whose paid period has ended as expired. Returns those members so their tier can be recomputed.
  cleanup(nowIso: string): Promise<{ lapsedMemberIds: string[] }>; // false if already applied
  listSubscriptions(memberId: string): Promise<Subscription[]>;

  // push notification tokens
  savePushToken(t: PushToken): Promise<void>;
  listPushTokens(memberId: string): Promise<PushToken[]>;
  deletePushToken(token: string): Promise<void>;

  // dashboard counters. Everything stays in this site's own database.
  markActive(memberId: string, day: string): Promise<void>; // once per member per day
  bumpDaily(metric: 'sign_ins', day: string, n?: number): Promise<void>;
  // Today's random salt for visitor hashes: returns the stored one, or stores `fresh`. Deleted after 2 days.
  trafficSalt(day: string, fresh: string): Promise<string>;
  // Counts a public page view. A new visit starts when the visitor is new today or was idle 30 minutes.
  recordHit(h: TrafficHit): Promise<void>;
  // Raw daily counts from sinceDay on (inclusive); top pages and referrers from topSinceDay on.
  kpis(sinceDay: string, topSinceDay: string, nowIso: string): Promise<SiteKpiRaw>;

  // admin stats
  stats(nowIso: string): Promise<{
    members: number; activeToday: number; newThisWeek: number; paid: number; messagesToday: number;
  }>;
}

export interface Notifier {
  // Sends a verification code. Dev/preview implementations just record it.
  sendCode(args: { site: Site; channel: 'email' | 'phone'; target: string; code: string }): Promise<void>;
  sendAdminCode?(args: { email: string; code: string }): Promise<void>;
  /** Tells a member that someone they messaged was removed for breaking the safety guidelines. Sent regardless of email preferences. */
  sendSafetyNotice?(args: { site: Site; email: string; displayName: string }): Promise<void>;
}

// Announcement email through the site's own sender. Returns Azure's message id for the delivery report.
export interface MailSender {
  send(args: { site: Site; to: string; subject: string; html: string; text: string; headers?: Record<string, string> }): Promise<{ messageId: string }>;
}

// Photo files. Each site has its own container, so a key from one site can never be read on another.
export interface PhotoStore {
  put(site: Site, key: string, data: Uint8Array, contentType: string): Promise<void>;
  delete(site: Site, key: string): Promise<void>;
  readUrl(site: Site, key: string): string; // short-lived signed URL
}

// Verifies an Apple or Google ID token for one site (its own client IDs) and returns the stable user id.
export interface IdTokenVerifier {
  verify(site: Site, provider: 'apple' | 'google', idToken: string): Promise<{ sub: string; email?: string; emailVerified: boolean }>;
}

// One per payment provider. Credentials are per site (each owner can bring their own account).
export interface PaymentGateway {
  provider: Subscription['provider'];
  startCheckout(site: Site, a: { subscriptionId: string; memberId: string; tier: 'paid' | 'vip'; planId?: string; returnUrl: string; cancelUrl: string }): Promise<{ checkoutUrl: string; providerRef: string }>;
  cancel(site: Site, providerRef: string): Promise<void>;
  // Verifies the webhook really came from the provider, then says what changed.
  parseWebhook(site: Site, headers: Record<string, string | undefined>, body: unknown, raw: string): Promise<WebhookUpdate | null>;
}
export interface WebhookUpdate { providerRef: string; status: SubscriptionStatus; currentPeriodEnd?: string; customId?: string; eventId?: string }

// Fans events out to open app sessions (and, in the API, to push notifications).
export interface EventSink {
  emit(site: Site, memberId: string, event: MemberEvent): void;
}

export interface Clock { now(): Date }
export const systemClock: Clock = { now: () => new Date() };
