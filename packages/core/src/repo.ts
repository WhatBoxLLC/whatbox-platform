// Storage interfaces. The API implements these on PostgreSQL (one database per site plus
// a control database); the clickable preview implements them in memory.
import type { CodeSend, CodeSendPatch } from './code-delivery';
import type { StatureLook } from './stature-photo';
import type { PlaceCountRaw } from './member-places';
import type { DemographicRow, DemographicsWho } from './demographics';
import type { Feedback } from './feedback';
import type { OutreachNorm } from './fake-profile';
import type { AiLesson, SharedPattern } from './teach';
import type { CachedTranslation, OwnerAccount,
  AdminUser, AiCallerPatch, AiCallerRow, AiOverview, AuditEntry, Campaign, MailSend, MailSendStatus, MemberStatus, EventRsvp, SiteEvent, NewsPost, Group, GroupMembership, GroupPost, Block, Favorite, MemberEvent, Pass, ContactOptIn, ContentPage, Gender, Like, Member, Message, ModerationItem,
  Photo, PhotoRating, PhotoReveal, PrivateAccess, PushToken, Report, Subscription, SubscriptionStatus, ReviewStatus, Site, SiteKpiRaw, TrafficHit, KpiDetailRaw, KpiMetric, UsageKind, VerificationChallenge, View,
} from './types';

export interface AdminSession { token: string; adminId: string; expiresAt: string; createdAt?: string; lastUsedAt?: string }
export interface AdminChallenge { id: string; adminId: string; codeHash: string; expiresAt: string; attempts: number }
export type SignInMethod = 'code' | 'password' | 'passkey' | 'apple' | 'google';
/** One signed-in device. Only the HMAC of the token is stored (as `token`); `id` is a separate random id
 *  that is safe to show the member so they can sign that device out. Sessions from before Nov 2026 have
 *  only token, memberId and expiresAt. */
export interface MemberSession {
  token: string; memberId: string; expiresAt: string;
  id?: string;
  createdAt?: string;
  lastUsedAt?: string;
  method?: SignInMethod;
  device?: string; // "iPhone app", "Chrome on Windows"
  remember?: boolean; // false: ends after 12 hours and never extends ("not my device")
  reauthAt?: string; // when the member last confirmed it's them (code or password) on this device
}
/** A password or a passkey. Kept apart from the member record so it can never be sent to a client by accident. */
export interface MemberCredential {
  id: string; // pw_<memberId> or pk_<credential id>
  memberId: string;
  kind: 'password' | 'passkey';
  createdAt: string;
  lastUsedAt?: string;
  // password
  hash?: string;
  fails?: number; // wrong tries in a row
  lockedUntil?: string;
  // passkey
  passkey?: { credentialId: string; publicKey: string; counter: number; transports?: string[]; name: string; backedUp?: boolean };
}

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
  // Owner accounts (businesses). WhatBox's own account is built in and never stored.
  listAccounts(): Promise<OwnerAccount[]>;
  getAccount(id: string): Promise<OwnerAccount | null>;
  saveAccount(a: OwnerAccount): Promise<void>;
  deleteAccount(id: string): Promise<void>;
  saveAdminSession(s: AdminSession): Promise<void>; // insert or update (sliding expiry)
  getAdminSession(token: string): Promise<AdminSession | null>;
  deleteAdminSession(token: string): Promise<void>;
  deleteAdminSessionsOf(adminId: string): Promise<void>;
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
  // "Missed by WhatBox AI" words a platform admin shared with every site (teach.ts). No examples or members.
  listSharedPatterns(): Promise<SharedPattern[]>;
  saveSharedPattern(p: SharedPattern): Promise<void>;
  deleteSharedPattern(id: string): Promise<void>;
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
  /** Newest join date first. notBack: only imported members who are active and haven't signed in since the import.
   *  noAbout: only members who joined here (not imported, unless includeImported) with an empty About me, joined before joinedBefore (and
   *  from joinedFrom), not seen since quietSince, and not kept by an admin (keepNoAbout). */
  listAllMembers(limit: number, offset: number, search?: string, status?: MemberStatus, opts?: ListMembersOpts): Promise<{ total: number; rows: Member[] }>;
  /** Accounts an admin is watching (any status). */
  countWatched(): Promise<number>;
  listDeletedBefore(beforeIso: string): Promise<string[]>; // ids of deleted accounts due to be erased
  /** Imported members: active and not back since the import, signed in since, and taken off for not coming back. */
  importedComeback(): Promise<{ waiting: number; cameBack: number; removed: number }>;
  deleteSessionsOf(memberId: string): Promise<void>;

  // photos
  listPhotos(memberId: string): Promise<Photo[]>;
  listPhotosFor(memberIds: string[]): Promise<Photo[]>;
  getPhoto(id: string): Promise<Photo | null>;
  savePhoto(p: Photo): Promise<void>;
  deletePhoto(id: string): Promise<void>;
  /** Photos on this site with the same or a near-identical picture fingerprint (any member): sameFingerprint(). */
  findPhotosByFingerprint(fingerprint: string): Promise<Photo[]>;

  // private photo access
  getAccess(ownerId: string, viewerId: string): Promise<PrivateAccess | null>;
  saveAccess(a: PrivateAccess): Promise<void>;
  listAccessForOwner(ownerId: string): Promise<PrivateAccess[]>;
  listAccessForViewer(viewerId: string): Promise<PrivateAccess[]>;
  /** Tapped-open blurred private photos (kept as a record; erased with either member). */
  saveReveal(r: PhotoReveal): Promise<void>;
  /** Newest first: what this member opened (as viewer) and whose opened theirs (as owner). */
  listReveals(memberId: string, limit: number): Promise<PhotoReveal[]>;

  // likes, views, blocks
  addLike(l: Like): Promise<void>; // upsert: a later priority like upgrades a plain one
  removeLike(fromId: string, toId: string): Promise<void>;
  listLikesTo(memberId: string): Promise<Like[]>;
  listLikesFrom(memberId: string): Promise<Like[]>;
  /** Per gender: how many people one member likes in a day, over member-days with at least one like since
   *  sinceIso (95th percentile). The site's own norm for the fake-profile outreach check. */
  likeNorms(sinceIso: string): Promise<OutreachNorm[]>;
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
  markRead(toId: string, fromId: string, at: string): Promise<void>; // skips messages toId deleted unread
  /** Marks every message between them that memberId can see as deleted by memberId. Nothing is erased. A held message
   *  still waiting to reach memberId is left alone, so it arrives normally if it's released. */
  markDeleted(memberId: string, otherId: string, at: string): Promise<void>;
  addOptIn(o: ContactOptIn): Promise<void>;
  removeOptIn(memberId: string, otherId: string): Promise<void>;
  listOptIns(a: string, b: string): Promise<ContactOptIn[]>;

  // safety
  saveReport(r: Report): Promise<void>;
  countReports(targetId: string): Promise<number>;
  listReportsAbout(targetId: string): Promise<Report[]>;
  saveModeration(item: ModerationItem): Promise<void>;
  getModeration(id: string): Promise<ModerationItem | null>;
  /** Newest first, at most 200 (or limit). kind/confidence narrow it to one kind of item or one confidence bucket. */
  listModeration(status: ReviewStatus | 'all', opts?: { kind?: string; kinds?: string[]; confidence?: string; limit?: number }): Promise<ModerationItem[]>;
  /** Waiting items of one kind, counted by confidence ('' for none). */
  countPendingByConfidence(kind: string): Promise<Record<string, number>>;
  // Members with something waiting in the moderation queue (all of them, not just the first page), by kind.
  pendingModerationMembers(): Promise<{ memberId: string; kind: string }[]>;
  // "Missed by WhatBox AI" lessons (teach.ts), newest first
  listLessons(): Promise<AiLesson[]>;
  // "See translation" cache (language.ts), keyed by an HMAC of the target language and text
  getTranslation(id: string): Promise<CachedTranslation | null>;
  saveTranslation(t: CachedTranslation): Promise<void>;
  getLesson(id: string): Promise<AiLesson | null>;
  saveLesson(l: AiLesson): Promise<void>;
  deleteLesson(id: string): Promise<void>;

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

  // member feedback to the site's team (newest first; one member's only when memberId is given)
  listFeedback(memberId?: string): Promise<Feedback[]>;
  getFeedback(id: string): Promise<Feedback | null>;
  saveFeedback(f: Feedback): Promise<void>;
  // site news (member home page)
  listNews(): Promise<NewsPost[]>;
  getNews(id: string): Promise<NewsPost | null>;
  saveNews(p: NewsPost): Promise<void>;
  deleteNews(id: string): Promise<void>;
  // regional groups
  listGroups(): Promise<Group[]>;
  getGroup(id: string): Promise<Group | null>;
  saveGroup(g: Group): Promise<void>;
  deleteGroup(id: string): Promise<void>; // and its memberships and posts
  listGroupMembers(groupId: string): Promise<GroupMembership[]>;
  listGroupMembershipsOf(memberId: string): Promise<GroupMembership[]>;
  saveGroupMember(m: GroupMembership): Promise<void>;
  deleteGroupMember(groupId: string, memberId: string): Promise<void>;
  /** Newest first. */
  listGroupPosts(groupId: string, kind: 'chat' | 'announcement', limit: number): Promise<GroupPost[]>;
  listGroupPostsSince(groupId: string, kind: 'chat' | 'announcement', sinceIso: string): Promise<GroupPost[]>;
  getGroupPost(id: string): Promise<GroupPost | null>;
  saveGroupPost(p: GroupPost): Promise<void>;

  // public content
  listPages(): Promise<ContentPage[]>;
  getPage(slug: string): Promise<ContentPage | null>;
  savePage(p: ContentPage): Promise<void>;
  deletePage(slug: string): Promise<void>;

  // auth
  saveChallenge(c: VerificationChallenge): Promise<void>;
  getChallenge(id: string): Promise<VerificationChallenge | null>;
  // What happened to each code (code-delivery.ts). Cleanup keeps 30 days.
  saveCodeSend(c: CodeSend): Promise<void>; // insert, or replace the row with the same id
  updateCodeSend(id: string, patch: CodeSendPatch): Promise<void>; // changes only the given fields
  getCodeSend(id: string): Promise<CodeSend | null>;
  findCodeSend(messageId: string): Promise<CodeSend | null>;
  listCodeSends(o: { targetHash?: string; failedOnly?: boolean; limit: number }): Promise<CodeSend[]>; // newest first
  saveSession(s: MemberSession): Promise<void>; // insert or update (sliding expiry)
  getSession(token: string): Promise<MemberSession | null>;
  deleteSession(token: string): Promise<void>;
  listSessionsOf(memberId: string): Promise<MemberSession[]>;
  // passwords and passkeys
  listCredentials(memberId: string): Promise<MemberCredential[]>;
  getCredential(id: string): Promise<MemberCredential | null>;
  saveCredential(c: MemberCredential): Promise<void>;
  deleteCredential(id: string): Promise<void>;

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
  noteSignIn(memberId: string, day: string): Promise<void>; // per member per day, for the sign-ins drill-down
  // The rows behind one number, from fromDay to toDay inclusive, at most `limit` of them.
  kpiDetail(metric: KpiMetric, fromDay: string, toDay: string, limit: number): Promise<KpiDetailRaw>;

  // Total members by place (deleted accounts left out): country and region exactly as stored on each member.
  memberPlaceCounts(): Promise<PlaceCountRaw[]>;
  // Members (not deleted) whose stored country is one of `countries` and, when given, region one of `regions`.
  // Last active first.
  listMembersInPlace(place: { countries: string[]; regions?: string[] }, limit: number, offset: number): Promise<{ total: number; rows: Member[] }>;

  // What the Demographics graphs count, for every member in `who` (deleted accounts left out), last active first.
  // activeSince applies to 'active30'. skipFields: answers not worth reading (free text).
  demographicRows(who: DemographicsWho, activeSince: string, skipFields: string[]): Promise<DemographicRow[]>;

  // admin stats
  stats(nowIso: string): Promise<{
    members: number; activeToday: number; newThisWeek: number; paid: number; messagesToday: number;
  }>;
}

export interface Notifier {
  // Sends a verification code. Dev/preview implementations just record it.
  sendCode(args: { site: Site; channel: 'email' | 'phone'; target: string; code: string }): Promise<{ messageId?: string } | void>;
  /** Whether text-message codes can go out for this site (an SMS number is set). Missing means yes (dev and preview). */
  canText?(site: Site): boolean;
  sendAdminCode?(args: { email: string; code: string }): Promise<void>;
  /** "A password was added to your account": sent whenever sign-in options change. */
  sendSecurityNotice?(args: { site: Site; email: string; change: SecurityChange }): Promise<void>;
  /** Tells a member that someone they messaged was removed for breaking the safety guidelines. Sent regardless of email preferences. */
  sendSafetyNotice?(args: { site: Site; email: string; displayName: string }): Promise<void>;
  /** The team's answer to a member's feedback, through the site's own sender. */
  sendFeedbackReply?(args: { site: Site; email: string; reply: string; url: string }): Promise<void>;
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
  /** A tiny, heavily blurred copy of the stored photo as a JPEG data URI (null if the file is gone). */
  blurred?(site: Site, key: string): Promise<string | null>;
}

// WhatBox AI photo check (adult content, contact info, QR codes). The photo is not kept by the service.
export interface PhotoCheck {
  rating: PhotoRating; contactKinds: string[];
  /** sexual solicitation written on the photo ("DTF", "FWB"), as labels; absent from older WhatBox AI versions */
  sexualText?: string[];
  /** swearing or slurs written on the photo ("f-word", "slur"); absent from older WhatBox AI versions */
  profanity?: string[];
  /** looks like a social app screenshot or has a hashtag: the apps ("Snapchat") and/or "hashtag" */
  socialApp?: string[];
  /** professional-photo score, when WhatBox AI ran it */ pro?: { score: number; cues: string[] };
  /** little-person look (dwarfism sites), when WhatBox AI ran it */ stature?: StatureLook;
}
export type PhotoCheckKind = 'adult' | 'contact' | 'pro' | 'stature';
export interface PhotoChecker {
  /** only: run just these checks (default: all). The photo clean-up sends 'pro' alone for photos already rated. */
  check(site: Site, data: Uint8Array, only?: PhotoCheckKind[]): Promise<PhotoCheck>;
}
// WhatBox AI text check: how likely a profile or message is from a gawker or fetish account for this site's
// niche (dwarfism or disability). Nothing is stored by the service. Null when the check isn't set up there.
export interface TextCheck { score: number; category: string; cues: string[] }
export interface TextChecker {
  /** examples: what this site's admins taught (teach.ts aiExamples), so the model learns what they mean. */
  gawker(site: Site, text: string, niche: 'dwarfism' | 'disability', examples?: { text: string; label: string; note: string }[]): Promise<TextCheck | null>;
}
// Platform Admin's view of the shared WhatBox AI service: every caller, usage and keys.
export interface AiAdmin {
  url?: string;
  overview(month: string): Promise<Omit<AiOverview, 'available' | 'url'>>;
  addCaller(input: { name: string; billable: boolean; rateCents?: number }): Promise<{ caller: AiCallerRow; key: string }>;
  updateCaller(id: string, patch: AiCallerPatch): Promise<{ caller: AiCallerRow }>;
  replaceKey(id: string): Promise<{ caller: AiCallerRow; key: string }>;
}

// Machine translation for "See translation" (Azure AI Translator in the API). Nothing is kept by the service.
export interface Translator {
  /** to: one of LANGUAGES' codes. Returns the translation and the language it found. */
  translate(text: string, to: string): Promise<{ text: string; from: string }>;
}

// Meta Conversions API: sends one site's sign-up count to its Pixel from the server (the API holds the tokens).
export interface ConversionSender {
  /** An access token is set for this site. */
  ready(siteId: string): boolean;
  /** Sends the events to the Pixel. testCode: shows them under Events Manager → Test events instead. */
  send(siteId: string, pixelId: string, events: MetaServerEvent[], testCode?: string): Promise<{ received: number }>;
}
/** Reddit Conversions API (v3): one site's Pixel, events sent from WhatBox's server. */
export interface RedditConversionSender {
  /** An access token is set for this site. */
  ready(siteId: string): boolean;
  send(siteId: string, pixelId: string, events: RedditServerEvent[]): Promise<{ received: number }>;
}
export interface RedditServerEvent {
  event_at: number; // Unix time in milliseconds
  action_source: 'WEBSITE';
  type: { tracking_type: 'SIGN_UP' };
  metadata: { conversion_id: string };
}
export interface MetaServerEvent {
  event_name: 'CompleteRegistration';
  event_time: number;
  event_id: string;
  action_source: 'other';
  user_data: { external_id: string };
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

export type SecurityChange = 'password_set' | 'password_changed' | 'password_removed' | 'passkey_added' | 'passkey_removed';

/** Slow, salted password hashing. The API uses argon2id; the preview and tests use PBKDF2 from WebCrypto. */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(stored: string, password: string): Promise<boolean>;
}

/** WebAuthn (passkeys: Face ID, fingerprint, Windows Hello, a phone or a security key). The API implements
 *  it with @simplewebauthn/server; it is absent in the preview, which then hides passkeys. */
export interface PasskeyVerifier {
  registrationOptions(site: Site, a: { userId: string; userName: string; exclude: { id: string; transports?: string[] }[] }): Promise<{ options: unknown; challenge: string }>;
  verifyRegistration(site: Site, response: unknown, challenge: string): Promise<{ credentialId: string; publicKey: string; counter: number; transports?: string[]; backedUp?: boolean }>;
  authenticationOptions(site: Site): Promise<{ options: unknown; challenge: string }>;
  verifyAuthentication(site: Site, response: unknown, challenge: string, cred: { credentialId: string; publicKey: string; counter: number; transports?: string[] }): Promise<{ newCounter: number }>;
}

export interface Clock { now(): Date }
export const systemClock: Clock = { now: () => new Date() };

export interface ListMembersOpts {
  notBack?: boolean;
  /** Only accounts an admin is watching, newest marker first. */
  watched?: boolean;
  noAbout?: { joinedBefore: string; joinedFrom?: string; quietSince: string; includeImported?: boolean };
}
