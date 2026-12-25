// The client-facing contract. The Expo app talks to `MemberApi` / `AdminApi` and never
// knows whether it is backed by HTTP (packages/core/src/http-client.ts -> apps/api)
// or by the in-browser Platform (createLocalApis, used for the clickable preview).
import type { AdminCodeSend, CodeStatus } from './code-delivery';
import { RuleError } from './rules';
import type { AccessRow, AdminLessons, AiLessonView, LessonPatch, LessonScan, Platform, ProfilePatch, TeachInput } from './services';
import type { LessonPattern } from './teach';
import type { AdminFeedbackRow, FeedbackView } from './feedback';
import type { ModerationCounts } from './moderation-level';
import type { RenderedMail } from './mail';
import type { VetFlag } from './group-vetting';
import type { SecurityInfo, SignInOptions } from './signin';
import type { BrandKind } from './types';
import type { MemberPlaceList, MemberPlaces } from './member-places';
import type { DemographicList, Demographics, DemographicsWho } from './demographics';
import type { OwnerAccount, PhotoView,
  ActivityKind, ActivityList, AdminConversationRow, AdminLikeRow, AdminMemberFilter, AdminMemberProfile, AdminMemberRow, ImportedComeback, MemberWatch, WatchReason, AdminMessageRow, SuspendReason, SuspendResult, ClientPlatform, MemberEvent, DiscoverCard, ContentPage, ConversationSummary, ConversationView, MemberProfile,
  MemberStatus, ModerationDecision, ModerationView, MyProfile, PhotoKind, PhotoRating, ProfileFieldDef, PublicSite, SearchFilters,
  Campaign, CampaignView, SearchResult, Site, EventView, RsvpStatus, SiteEvent, MemberHome, NewsItem, NewsPost, GeoCountry, GeoPlace, SiteMode, SiteStats, Tier, AdminUser, AuditEntry, NewSiteInput, PlatformOverview, SiteDashboard, NetworkDashboard, KpiDetail, KpiMetric,
  AiCallerPatch, AiCallerRow, AiOverview, TranslateRef, Translation,
  AdminGroupRow, Group, GroupChat, GroupPagePatch, AdminGroupPost, GroupJoinRequest, GroupMembership, GroupRole, GroupRosterRow, GroupSummary, GroupView, HiddenChatPost,
} from './types';

export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) { super(message); }
}

export interface AdminSiteSummary { id: string; slug: string; name: string; mode: SiteMode; accent: string; domain: string; account?: string /* owner account name, platform admins only */ }
export type SitePatch = Parameters<Platform['adminUpdateSite']>[2];

export interface MemberApi {
  readonly siteKey: string;
  setToken(token: string | null): void;
  site(): Promise<PublicSite>;
  pages(): Promise<ContentPage[]>;
  page(slug: string): Promise<ContentPage | null>;

  startVerification(channel: 'email' | 'phone', target: string): Promise<{ challengeId: string; sentTo: string; devCode?: string }>;
  /** While waiting for a code: whether it is known not to arrive (a typo, a full mailbox…). */
  codeStatus(challengeId: string): Promise<CodeStatus>;
  /** `password` (from the Join form) is set once the code is right; 'kept' means the account already had one, which is unchanged. */
  verify(challengeId: string, code: string, opts?: SignInOptions & { password?: string }): Promise<{ token: string; isNew: boolean; restored?: boolean; password?: 'set' | 'kept' }>;
  /** Optional password, for members who set one in Settings. */
  signInWithPassword(email: string, password: string, opts?: SignInOptions): Promise<{ token: string; isNew: boolean; restored?: boolean }>;
  /** Passkey (Face ID, fingerprint, device PIN): get a challenge, let the browser sign it, then send it back. */
  passkeyOptions(): Promise<{ options: unknown; ticket: string }>;
  signInWithPasskey(ticket: string, response: unknown, opts?: SignInOptions): Promise<{ token: string; isNew: boolean; restored?: boolean }>;
  signOut(): Promise<void>;
  /** Signs out every device, this one too. */
  signOutEverywhere(): Promise<void>;
  // Settings > Sign-in and security
  security(): Promise<SecurityInfo>;
  /** Sends a code to the member's own email so they can confirm it's them before adding a password or passkey. */
  reauthStart(): Promise<{ challengeId: string; sentTo: string; devCode?: string }>;
  reauth(input: { challengeId?: string; code?: string; password?: string }): Promise<{ ok: boolean }>;
  setPassword(password: string): Promise<SecurityInfo>;
  removePassword(): Promise<SecurityInfo>;
  passkeyRegisterOptions(): Promise<{ options: unknown; ticket: string }>;
  addPasskey(ticket: string, response: unknown, name?: string): Promise<SecurityInfo>;
  removePasskey(id: string): Promise<SecurityInfo>;
  signOutDevice(id: string): Promise<SecurityInfo>;
  signOutOthers(): Promise<SecurityInfo>;
  /** Lost the old email: ask an admin to move the account to a new address (confirmed with a code from startVerification). */
  requestEmailChange(input: { challengeId: string; code: string; oldEmail: string; details: string }): Promise<{ ok: boolean }>;
  /** From the link in an announcement email; no sign-in needed. */
  unsubscribe(memberId: string, sig: string): Promise<{ ok: boolean; site: string }>;

  me(): Promise<MyProfile>;
  updateMe(patch: ProfilePatch): Promise<MyProfile>;
  geoCountries(): Promise<GeoCountry[]>;
  geoSearch(country: string | undefined, q: string): Promise<GeoPlace[]>;
  geoNear(lat: number, lng: number): Promise<GeoPlace>;
  /** `replaces`: the photo (same kind) this one takes the place of. It is only removed once the new one is saved. */
  addPhoto(input: { kind: PhotoKind; rating?: PhotoRating; url?: string; tone?: [string, string]; consent?: boolean; replaces?: string }): Promise<MyProfile>;
  updatePhoto(id: string, patch: { kind?: PhotoKind; rating?: PhotoRating; consent?: boolean }): Promise<MyProfile>;
  deletePhoto(id: string): Promise<MyProfile>;
  setTier(tier: Tier): Promise<MyProfile>; // preview and dev only
  checkout(tier: 'paid' | 'vip', urls: { returnUrl: string; cancelUrl: string }): Promise<{ checkoutUrl: string; subscriptionId: string }>;
  cancelSubscription(): Promise<MyProfile>;
  /** Starts the ID check (photo ID + selfie) on the vendor's page; the member comes back to returnUrl. */
  startIdCheck(returnUrl: string): Promise<{ url: string }>;

  privateAccess(): Promise<{ incoming: AccessRow[]; outgoing: AccessRow[] }>;
  requestAccess(ownerId: string): Promise<'requested' | 'granted'>;
  decideAccess(viewerId: string, action: 'grant' | 'deny' | 'revoke'): Promise<{ incoming: AccessRow[]; outgoing: AccessRow[] }>;
  /** Opens one blurred private photo (website only); the opening is recorded. */
  revealPhoto(ownerId: string, photoId: string): Promise<PhotoView>;

  search(filters: SearchFilters): Promise<SearchResult>;
  profile(id: string): Promise<MemberProfile>;
  /** My own profile as other members see it. */
  previewProfile(): Promise<MemberProfile>;
  events(which?: 'upcoming' | 'past'): Promise<EventView[]>;
  event(id: string): Promise<EventView>;
  rsvp(id: string, status: RsvpStatus | null): Promise<EventView>;
  /** The home page: site news aimed at me and my own numbers. */
  home(): Promise<MemberHome>;
  /** Every news post aimed at me, pinned first then newest. */
  news(): Promise<NewsItem[]>;
  // Regional groups (when the site has them on)
  groups(): Promise<GroupSummary[]>;
  group(id: string): Promise<GroupView>;
  joinGroup(id: string, answers: string[]): Promise<GroupView>;
  leaveGroup(id: string): Promise<GroupView>;
  groupChat(id: string): Promise<GroupChat>;
  postGroupChat(id: string, body: string): Promise<GroupChat>;
  removeGroupPost(id: string, postId: string): Promise<{ ok: boolean }>;
  // group moderators
  postGroupAnnouncement(id: string, body: string): Promise<GroupView>;
  groupRequests(id: string): Promise<GroupJoinRequest[]>;
  decideGroupRequest(id: string, memberId: string, decision: 'approve' | 'decline'): Promise<GroupJoinRequest[]>;
  groupRoster(id: string): Promise<GroupRosterRow[]>;
  /** Moderators: chat posts hidden by the chat rules in the last 30 days. */
  groupHiddenPosts(id: string): Promise<HiddenChatPost[]>;
  removeGroupMember(id: string, memberId: string): Promise<GroupRosterRow[]>;
  setGroupModerator(id: string, memberId: string, on: boolean): Promise<GroupRosterRow[]>;
  updateGroupPage(id: string, patch: GroupPagePatch): Promise<GroupView>;
  /** Organizer: upload a logo (a data:, blob: or file:// URI), or null to remove it. clean clears a plain background. */
  setGroupLogo(id: string, uri: string | null, clean: boolean): Promise<GroupView>;
  saveGroupEvent(id: string, e: Partial<SiteEvent>): Promise<GroupView>;
  like(id: string, on: boolean): Promise<{ liked: boolean; mutual: boolean; vip: boolean }>;
  pass(id: string): Promise<{ ok: boolean }>;
  discover(): Promise<DiscoverCard[]>;
  block(id: string, on: boolean): Promise<{ blocked: boolean }>;
  /** Report a member, or one message they sent you, or one of their photos. */
  report(id: string, reason: string, about?: { messageId?: string; photoId?: string; groupPostId?: string }): Promise<{ ok: boolean }>;
  /** "See translation": a profile's About me / answer, or a message, in my main language. Changes nothing stored. */
  translate(ref: TranslateRef): Promise<Translation>;
  activity(kind: ActivityKind): Promise<ActivityList>;
  // Live updates while the app is open. onOpen runs each time the stream connects: anything sent while it was
  // down is not replayed, so that is when to load again. Returns an unsubscribe function.
  subscribe(onEvent: (ev: MemberEvent) => void, onOpen?: () => void): () => void;
  registerPush(token: string, platform: 'ios' | 'android' | 'web'): Promise<{ ok: boolean }>;
  favorite(id: string, on: boolean): Promise<{ favorite: boolean }>;
  deleteAccount(confirm: string): Promise<{ deleted: boolean; purgeAt?: string }>;
  signInWithProvider(provider: 'apple' | 'google', idToken: string, opts?: SignInOptions): Promise<{ token: string; isNew: boolean }>;

  conversations(): Promise<ConversationSummary[]>;
  conversation(otherId: string): Promise<ConversationView>;
  send(otherId: string, body: string): Promise<ConversationView>;
  /** Removes the conversation from my inbox only. The other person keeps their copy; admins can still see it. */
  deleteConversation(otherId: string): Promise<{ ok: boolean }>;
  shareContact(otherId: string): Promise<ConversationView>;
  stopSharingContact(otherId: string): Promise<ConversationView>;
  unreadCount(): Promise<number>;
  /** My feedback to the site's team; opening it marks the team's replies read. */
  feedback(): Promise<FeedbackView[]>;
  sendFeedback(input: { topic?: string; body: string; feedbackId?: string }): Promise<FeedbackView[]>;
}

export interface AdminApi {
  setToken(token: string | null): void;
  start(email: string): Promise<{ challengeId: string; devCode?: string }>;
  verify(challengeId: string, code: string): Promise<{ token: string }>;
  /** everywhere: every device this admin is signed in on. */
  signOut(everywhere?: boolean): Promise<void>;
  me(): Promise<{ admin: { id: string; email: string; name: string; role: 'platform' | 'owner'; accountName?: string }; sites: AdminSiteSummary[] }>;
  site(siteId: string): Promise<Site>;
  updateSite(siteId: string, patch: SitePatch): Promise<Site>;
  /** Meta sign-ups sent from the server: is the access token set and is it on. With a test code from Events
   *  Manager → Test events, also sends one test sign-up and says how many events Meta received. */
  metaServer(siteId: string, testCode?: string): Promise<{ tokenSet: boolean; on: boolean; sent?: number }>;
  /** Reddit sign-ups sent from the server: is the access token set and is it on. test: also send one sign-up. */
  redditServer(siteId: string, test?: boolean): Promise<{ tokenSet: boolean; on: boolean; sent?: number }>;
  /** Upload the site's logo, app icon or tab icon (a data:, blob: or file:// URI), or null to remove it. clean clears a plain background. */
  setBrand(siteId: string, kind: BrandKind, uri: string | null, clean: boolean): Promise<Site>;
  saveField(siteId: string, def: ProfileFieldDef): Promise<Site>;
  deleteField(siteId: string, key: string): Promise<Site>;
  stats(siteId: string): Promise<SiteStats>;
  /** KPI charts for one site: traffic, sign-ups, active members, messages, photos, moderation. days: 7, 30 or 90. */
  dashboard(siteId: string, days: number): Promise<SiteDashboard>;
  /** The same, added up over every site this admin may see. */
  dashboardAll(days: number): Promise<NetworkDashboard>;
  /** The rows behind one number: one day (from) or a range (from..to), one site. */
  dashboardDetail(siteId: string, metric: KpiMetric, from: string, to?: string): Promise<KpiDetail>;
  /** Total members on one site by country, then state / province / region. */
  memberPlaces(siteId: string): Promise<MemberPlaces>;
  /** The members in a country (region left out) or one of its regions (key from memberPlaces), 50 a page. */
  memberPlaceList(siteId: string, country: string, region?: string, page?: number): Promise<MemberPlaceList>;
  /** Gender, age groups and profile answers on one site, counted for the graphs. */
  demographics(siteId: string, who: DemographicsWho): Promise<Demographics>;
  /** The members behind one bar (bar '' = not answered), 50 a page. */
  demographicList(siteId: string, who: DemographicsWho, group: string, bar: string, page?: number): Promise<DemographicList>;
  moderation(siteId: string, status: 'pending' | 'approved' | 'rejected' | 'all', opts?: { kind?: string; confidence?: string; level?: string; type?: string }): Promise<ModerationView[]>;
  /** Waiting items of every kind by risk level. */
  moderationLevels(siteId: string): Promise<Record<'high' | 'medium' | 'low', number>>;
  /** Waiting items by risk level ('all' too) and type: photos, profiles, messages, other. */
  moderationCounts(siteId: string): Promise<ModerationCounts>;
  /** Waiting possible-scammer items by confidence. */
  riskBuckets(siteId: string): Promise<Record<'high' | 'medium' | 'low' | 'unsorted', number>>;
  /** Looks fine (approve) or suspend (reject) every waiting possible-scammer item in one bucket. expected = the count the admin saw. */
  bulkRisk(siteId: string, confidence: 'high' | 'medium' | 'low', decision: 'approve' | 'reject', expected: number): Promise<{ done: number; buckets: Record<'high' | 'medium' | 'low' | 'unsorted', number> }>;
  decide(siteId: string, itemId: string, decision: ModerationDecision, text?: string): Promise<ModerationView[]>;
  /** Marks waiting "contact info in profile" items fine when today's check no longer finds contact details. */
  recheckModeration(siteId: string): Promise<{ cleared: number; items: ModerationView[] }>;
  runNicheChecks(siteId: string): Promise<{ checked: number; flagged: number; items: ModerationView[] }>;
  // "Missed by WhatBox AI": examples and words admins teach the checks (teach.ts)
  lessons(siteId: string): Promise<AdminLessons>;
  teach(siteId: string, input: TeachInput): Promise<{ lesson: AiLessonView; found: LessonScan }>;
  updateLesson(siteId: string, id: string, patch: LessonPatch): Promise<AiLessonView>;
  deleteLesson(siteId: string, id: string): Promise<{ ok: boolean }>;
  /** Members whose username or About me has these words now. apply (saved lessons only) puts them up for review. */
  scanLesson(siteId: string, input: { id?: string; pattern?: LessonPattern; apply?: boolean }): Promise<LessonScan>;
  members(siteId: string, opts: { search?: string; page?: number; status?: AdminMemberFilter }): Promise<{ total: number; page: number; rows: AdminMemberRow[]; comeback?: ImportedComeback; watched?: number }>;
  // Announcement emails (e.g. the relaunch note)
  campaigns(siteId: string): Promise<CampaignView[]>;
  saveCampaign(siteId: string, c: Partial<Campaign> & { notBack?: boolean }): Promise<CampaignView>;
  campaignPreview(siteId: string, id: string): Promise<{ mail: RenderedMail; problems: string[]; eligible: number; held: Record<string, number>; perHour: number }>;
  testCampaign(siteId: string, id: string): Promise<{ sentTo: string }>;
  startCampaign(siteId: string, id: string): Promise<CampaignView>;
  pauseCampaign(siteId: string, id: string): Promise<CampaignView>;
  memberProfile(siteId: string, memberId: string): Promise<AdminMemberProfile>;
  setMemberStatus(siteId: string, memberId: string, status: MemberStatus, opts?: { reason?: SuspendReason; notifyContacts?: boolean }): Promise<SuspendResult>;
  /** Platform Admin only: the member's full sign-in email/phone. Every call is written to the audit log. */
  memberContact(siteId: string, memberId: string): Promise<{ email?: string; phone?: string }>;
  /** Platform Admin only: what happened to the codes sent to one address, or the site's latest failures. Audited. */
  codeSends(siteId: string, address?: string): Promise<AdminCodeSend[]>;
  /** Read-only safety review of a member's messages. Every call is written to the audit log. */
  memberConversations(siteId: string, memberId: string): Promise<AdminConversationRow[]>;
  /** Everyone the member liked, newest first. Written to the audit log. */
  memberLikes(siteId: string, memberId: string): Promise<AdminLikeRow[]>;
  memberConversation(siteId: string, memberId: string, otherId: string): Promise<AdminMessageRow[]>;
  /** "See translation" in the admin's profile and message views (into English). */
  translate(siteId: string, ref: TranslateRef): Promise<Translation>;
  setMemberTier(siteId: string, memberId: string, tier: Tier): Promise<{ ok: boolean }>;
  /** Watch an account (gut feeling it's fake), update the reason/note, or stop watching (null). Admins only; the member sees nothing. */
  setMemberWatch(siteId: string, memberId: string, watch: { reason: WatchReason; note?: string } | null): Promise<{ ok: boolean; watch?: MemberWatch }>;
  /** ID badge: allow one more check, take the badge away, or give it back. */
  memberIdCheck(siteId: string, memberId: string, action: 'allow_retry' | 'revoke' | 'restore'): Promise<{ ok: boolean }>;
  /** Members can't change their display name or birth year once set; admins can. */
  updateMemberBasics(siteId: string, memberId: string, patch: { displayName?: string; birthYear?: number }): Promise<{ ok: boolean }>;
  /** Fix About me from the member's profile: remove only the contact details, or save corrected text. */
  updateMemberAbout(siteId: string, memberId: string, change: { redact: true } | { text: string }): Promise<{ ok: boolean; about: string; closed: number }>;
  /** Hide one of a member's photos (it becomes "not approved") and close queue items waiting on it. */
  removeMemberPhoto(siteId: string, memberId: string, photoId: string): Promise<{ ok: boolean; closed: number }>;
  pages(siteId: string): Promise<ContentPage[]>;
  savePage(siteId: string, page: ContentPage): Promise<ContentPage[]>;
  deletePage(siteId: string, slug: string): Promise<ContentPage[]>;
  events(siteId: string): Promise<AdminEventRow[]>;
  saveEvent(siteId: string, e: Partial<SiteEvent>): Promise<AdminEventRow[]>;
  deleteEvent(siteId: string, id: string): Promise<AdminEventRow[]>;
  /** Member feedback to the site's team. waiting = needs an answer. */
  feedbackList(siteId: string, status?: 'waiting' | 'answered' | 'closed' | 'all'): Promise<AdminFeedbackRow[]>;
  /** Opens one (clears its new mark; audited). */
  feedbackItem(siteId: string, id: string): Promise<AdminFeedbackRow>;
  replyFeedback(siteId: string, id: string, input: { body: string; email?: boolean; close?: boolean }): Promise<AdminFeedbackRow & { emailed: boolean }>;
  setFeedbackStatus(siteId: string, id: string, status: 'open' | 'closed'): Promise<{ ok: true }>;
  news(siteId: string): Promise<AdminNewsRow[]>;
  saveNews(siteId: string, p: Partial<NewsPost>): Promise<AdminNewsRow[]>;
  deleteNews(siteId: string, id: string): Promise<AdminNewsRow[]>;
  groups(siteId: string): Promise<AdminGroupRow[]>;
  saveGroup(siteId: string, g: Partial<Group>): Promise<AdminGroupRow[]>;
  deleteGroup(siteId: string, id: string): Promise<AdminGroupRow[]>;
  setGroupLogo(siteId: string, groupId: string, uri: string | null, clean: boolean): Promise<AdminGroupRow[]>;
  groupMembers(siteId: string, groupId: string): Promise<AdminGroupMember[]>;
  setGroupRole(siteId: string, groupId: string, memberId: string, role: GroupRole | null): Promise<AdminGroupMember[]>;
  groupPosts(siteId: string, groupId: string): Promise<AdminGroupPost[]>;
  removeGroupPost(siteId: string, groupId: string, postId: string): Promise<AdminGroupPost[]>;

  audit(siteId?: string): Promise<AuditEntry[]>;

  // WhatBox platform admins only
  platform(month?: string): Promise<PlatformOverview>;
  createSite(input: NewSiteInput): Promise<Site>;
  platformUpdateSite(siteId: string, patch: PlatformSitePatch): Promise<Site>;
  saveOwner(input: { id?: string; email: string; name: string; siteIds: string[]; accountId?: string }): Promise<AdminUser>;
  deleteOwner(ownerId: string): Promise<{ ok: boolean }>;
  saveAccount(input: { id?: string; name: string; free?: boolean; notes?: string }): Promise<OwnerAccount>;
  deleteAccount(accountId: string): Promise<{ ok: boolean }>;
  // WhatBox AI: shared photo checks for every site and app
  ai(month?: string): Promise<AiOverview>;
  aiAddCaller(input: { name: string; billable: boolean; rateCents?: number }): Promise<{ caller: AiCallerRow; key: string }>;
  aiUpdateCaller(id: string, patch: AiCallerPatch): Promise<{ caller: AiCallerRow }>;
  aiReplaceKey(id: string): Promise<{ caller: AiCallerRow; key: string }>;
}
export type AdminEventRow = SiteEvent & { goingCount: number; interestedCount: number };
export type AdminNewsRow = NewsPost & { audienceLabel: string; live: boolean };
export type AdminGroupMember = GroupRosterRow & { status: GroupMembership['status']; /** Waiting requests: the same hints organizers see. */ vetting?: VetFlag[] };
export type PlatformSitePatch = Parameters<Platform['platformUpdateSite']>[2];

async function wrap<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof RuleError) throw new ApiError(e.code, e.message, e.status);
    throw e;
  }
}

export function createLocalMemberApi(platform: Platform, siteKey: string, clientPlatform: ClientPlatform): MemberApi {
  let token: string | null = null;
  const site = () => platform.resolveSite(siteKey);
  const ctx = async () => platform.memberCtx(await site(), token, clientPlatform);
  return {
    siteKey,
    setToken: (t) => { token = t; },
    site: () => wrap(async () => platform.publicSite(await site())),
    pages: () => wrap(async () => platform.publicPages(await site())),
    page: (slug) => wrap(async () => platform.publicPage(await site(), slug)),
    startVerification: (ch, t) => wrap(async () => platform.startVerification(await site(), ch, t)),
    codeStatus: (id) => wrap(async () => platform.codeStatus(await site(), id)),
    verify: (id, code, o) => wrap(async () => platform.verifyCode(await site(), id, code, { platform: clientPlatform, remember: o?.remember, source: o?.source, password: o?.password })),
    signInWithPassword: (email, pw, o) => wrap(async () => platform.signInWithPassword(await site(), email, pw, { platform: clientPlatform, remember: o?.remember })),
    passkeyOptions: () => wrap(async () => platform.passkeySignInStart(await site())),
    signInWithPasskey: (ticket, r, o) => wrap(async () => platform.signInWithPasskey(await site(), ticket, r, { platform: clientPlatform, remember: o?.remember })),
    signOut: () => wrap(async () => { if (token) await platform.signOut(await site(), token); token = null; }),
    signOutEverywhere: () => wrap(async () => { await platform.signOutEverywhere(await ctx()); token = null; }),
    security: () => wrap(async () => platform.security(await ctx(), token!)),
    reauthStart: () => wrap(async () => platform.reauthStart(await ctx())),
    reauth: (input) => wrap(async () => platform.reauth(await ctx(), token!, input)),
    setPassword: (pw) => wrap(async () => platform.setPassword(await ctx(), token!, pw)),
    removePassword: () => wrap(async () => platform.removePassword(await ctx(), token!)),
    passkeyRegisterOptions: () => wrap(async () => platform.passkeyRegisterStart(await ctx(), token!)),
    addPasskey: (ticket, r, name) => wrap(async () => platform.passkeyRegisterFinish(await ctx(), token!, ticket, r, name)),
    removePasskey: (id) => wrap(async () => platform.removePasskey(await ctx(), token!, id)),
    signOutDevice: (id) => wrap(async () => platform.signOutDevice(await ctx(), token!, id)),
    signOutOthers: () => wrap(async () => platform.signOutOthers(await ctx(), token!)),
    me: () => wrap(async () => platform.myProfile(await ctx())),
    updateMe: (p) => wrap(async () => platform.updateProfile(await ctx(), p)),
    geoCountries: () => wrap(async () => { await ctx(); return platform.geoCountries(); }),
    geoSearch: (c, q) => wrap(async () => { await ctx(); return platform.geoSearch(c, q); }),
    geoNear: (lat, lng) => wrap(async () => { await ctx(); return platform.geoNear(lat, lng); }),
    addPhoto: (i) => wrap(async () => platform.addPhoto(await ctx(), i)),
    updatePhoto: (id, p) => wrap(async () => platform.updatePhoto(await ctx(), id, p)),
    deletePhoto: (id) => wrap(async () => platform.deletePhoto(await ctx(), id)),
    setTier: (tier) => wrap(async () => platform.setTier(await ctx(), tier)),
    checkout: (tier, urls) => wrap(async () => platform.startCheckout(await ctx(), tier, urls)),
    cancelSubscription: () => wrap(async () => platform.cancelSubscription(await ctx())),
    startIdCheck: (returnUrl) => wrap(async () => platform.startIdCheck(await ctx(), returnUrl)),
    privateAccess: () => wrap(async () => platform.accessLists(await ctx())),
    requestAccess: (id) => wrap(async () => platform.requestAccess(await ctx(), id)),
    decideAccess: (id, a) => wrap(async () => platform.decideAccess(await ctx(), id, a)),
    revealPhoto: (o, ph) => wrap(async () => platform.revealPhoto(await ctx(), o, ph)),
    search: (f) => wrap(async () => platform.search(await ctx(), f)),
    profile: (id) => wrap(async () => platform.profile(await ctx(), id)),
    previewProfile: () => wrap(async () => platform.previewProfile(await ctx())),
    events: (which) => wrap(async () => platform.events(await ctx(), which)),
    event: (id) => wrap(async () => platform.event(await ctx(), id)),
    rsvp: (id, status) => wrap(async () => platform.rsvp(await ctx(), id, status)),
    home: () => wrap(async () => platform.home(await ctx())),
    news: () => wrap(async () => platform.news(await ctx())),
    groups: () => wrap(async () => platform.groups(await ctx())),
    group: (id) => wrap(async () => platform.group(await ctx(), id)),
    joinGroup: (id, answers) => wrap(async () => platform.joinGroup(await ctx(), id, answers)),
    leaveGroup: (id) => wrap(async () => platform.leaveGroup(await ctx(), id)),
    groupChat: (id) => wrap(async () => platform.groupChat(await ctx(), id)),
    postGroupChat: (id, body) => wrap(async () => platform.postGroupChat(await ctx(), id, body)),
    removeGroupPost: (id, postId) => wrap(async () => platform.removeGroupPost(await ctx(), id, postId)),
    postGroupAnnouncement: (id, body) => wrap(async () => platform.postGroupAnnouncement(await ctx(), id, body)),
    groupRequests: (id) => wrap(async () => platform.groupRequests(await ctx(), id)),
    decideGroupRequest: (id, memberId, decision) => wrap(async () => platform.decideGroupRequest(await ctx(), id, memberId, decision)),
    groupRoster: (id) => wrap(async () => platform.groupRoster(await ctx(), id)),
    groupHiddenPosts: (id) => wrap(async () => platform.groupHiddenPosts(await ctx(), id)),
    removeGroupMember: (id, memberId) => wrap(async () => platform.removeGroupMember(await ctx(), id, memberId)),
    setGroupModerator: (id, memberId, on) => wrap(async () => platform.setGroupModerator(await ctx(), id, memberId, on)),
    updateGroupPage: (id, patch) => wrap(async () => platform.updateGroupPage(await ctx(), id, patch)),
    // The preview has no image processing or storage; removing works, uploading needs the real API.
    setGroupLogo: (id, uri) => wrap(async () => {
      if (uri) throw new RuleError('no_storage', 'Logos can be uploaded on the live site.', 400);
      return platform.setGroupLogo(await ctx(), id, null);
    }),
    saveGroupEvent: (id, e) => wrap(async () => platform.saveGroupEvent(await ctx(), id, e)),
    like: (id, on) => wrap(async () => platform.like(await ctx(), id, on)),
    pass: (id) => wrap(async () => platform.pass(await ctx(), id)),
    discover: () => wrap(async () => platform.discover(await ctx())),
    block: (id, on) => wrap(async () => platform.block(await ctx(), id, on)),
    report: (id, r, about) => wrap(async () => platform.report(await ctx(), id, r, about)),
    translate: (ref) => wrap(async () => platform.translate(await ctx(), ref)),
    activity: (k) => wrap(async () => platform.activity(await ctx(), k)),
    favorite: (id, on) => wrap(async () => platform.favorite(await ctx(), id, on)),
    subscribe: (onEvent, onOpen) => {
      let off: (() => void) | null = null;
      let closed = false;
      ctx().then((c) => {
        const hub = platform.localEvents();
        if (!closed && hub) { off = hub.subscribe(c.site.id, c.me.id, onEvent); onOpen?.(); }
      }).catch(() => {});
      return () => { closed = true; off?.(); };
    },
    registerPush: (t, p) => wrap(async () => platform.registerPush(await ctx(), t, p)),
    requestEmailChange: (input) => wrap(async () => platform.requestEmailChange(await site(), input)),
    unsubscribe: (m, sig) => wrap(async () => platform.unsubscribe(await site(), m, sig)),
    deleteAccount: (c) => wrap(async () => { const r = await platform.deleteAccount(await ctx(), c); token = null; return r; }),
    signInWithProvider: (p, t, o) => wrap(async () => platform.signInWithProvider(await site(), p, t, { platform: clientPlatform, source: o?.source })),
    conversations: () => wrap(async () => platform.conversations(await ctx())),
    conversation: (id) => wrap(async () => platform.conversation(await ctx(), id)),
    send: (id, b) => wrap(async () => platform.send(await ctx(), id, b)),
    deleteConversation: (id) => wrap(async () => platform.deleteConversation(await ctx(), id)),
    shareContact: (id) => wrap(async () => platform.shareContact(await ctx(), id)),
    stopSharingContact: (id) => wrap(async () => platform.stopSharingContact(await ctx(), id)),
    unreadCount: () => wrap(async () => platform.unreadCount(await ctx())),
    feedback: () => wrap(async () => platform.myFeedback(await ctx())),
    sendFeedback: (i) => wrap(async () => platform.sendFeedback(await ctx(), i)),
  };
}

export function createLocalAdminApi(platform: Platform): AdminApi {
  let token: string | null = null;
  const admin = () => platform.adminFromToken(token);
  return {
    setToken: (t) => { token = t; },
    start: (email) => wrap(() => platform.adminStart(email)),
    verify: (id, code) => wrap(() => platform.adminVerify(id, code)),
    signOut: (everywhere) => wrap(async () => { await platform.adminSignOut(token, everywhere); token = null; }),
    me: () => wrap(async () => {
      const a = await admin();
      return { admin: { id: a.id, email: a.email, name: a.name, role: a.role, accountName: await platform.adminAccountName(a) }, sites: await platform.adminSites(a) };
    }),
    site: (s) => wrap(async () => platform.adminSite(await admin(), s)),
    updateSite: (s, p) => wrap(async () => platform.adminUpdateSite(await admin(), s, p)),
    metaServer: (s, code) => wrap(async () => platform.adminMetaServer(await admin(), s, code)),
    redditServer: (s, test) => wrap(async () => platform.adminRedditServer(await admin(), s, test)),
    setBrand: (s, kind, uri) => wrap(async () => {
      if (uri) throw new RuleError('no_storage', 'Logos can be uploaded on the live site.', 400);
      return platform.adminSetBrand(await admin(), s, kind, null);
    }),
    saveField: (s, d) => wrap(async () => platform.adminSaveField(await admin(), s, d)),
    deleteField: (s, k) => wrap(async () => platform.adminDeleteField(await admin(), s, k)),
    stats: (s) => wrap(async () => platform.adminStats(await admin(), s)),
    dashboard: (s, d) => wrap(async () => platform.adminDashboard(await admin(), s, d)),
    dashboardAll: (d) => wrap(async () => platform.adminDashboardAll(await admin(), d)),
    dashboardDetail: (s, m, f, t) => wrap(async () => platform.adminKpiDetail(await admin(), s, m, f, t)),
    demographics: (s, w) => wrap(async () => platform.adminDemographics(await admin(), s, w)),
    demographicList: (s, w, g, b, p) => wrap(async () => platform.adminDemographicList(await admin(), s, w, g, b, p)),
    memberPlaces: (s) => wrap(async () => platform.adminMemberPlaces(await admin(), s)),
    memberPlaceList: (s, c, r, p) => wrap(async () => platform.adminMemberPlaceList(await admin(), s, c, r, p)),
    moderation: (s, st, o) => wrap(async () => platform.adminModeration(await admin(), s, st, o)),
    riskBuckets: (s) => wrap(async () => platform.adminRiskBuckets(await admin(), s)),
    moderationLevels: (s) => wrap(async () => platform.adminModerationLevels(await admin(), s)),
    moderationCounts: (s) => wrap(async () => platform.adminModerationCounts(await admin(), s)),
    bulkRisk: (s, c, d, n) => wrap(async () => platform.adminBulkRisk(await admin(), s, c, d, n)),
    decide: (s, i, d, text) => wrap(async () => platform.adminDecide(await admin(), s, i, d, text)),
    recheckModeration: (s) => wrap(async () => platform.adminRecheckModeration(await admin(), s)),
    runNicheChecks: (s) => wrap(async () => platform.adminRunNicheChecks(await admin(), s)),
    lessons: (s) => wrap(async () => platform.adminLessons(await admin(), s)),
    teach: (s, i) => wrap(async () => platform.adminTeach(await admin(), s, i)),
    updateLesson: (s, id, p) => wrap(async () => platform.adminUpdateLesson(await admin(), s, id, p)),
    deleteLesson: (s, id) => wrap(async () => platform.adminDeleteLesson(await admin(), s, id)),
    scanLesson: (s, i) => wrap(async () => platform.adminScanLesson(await admin(), s, i)),
    members: (s, o) => wrap(async () => platform.adminMembers(await admin(), s, o)),
    memberProfile: (s, m) => wrap(async () => platform.adminMemberProfile(await admin(), s, m)),
    campaigns: (s) => wrap(async () => platform.adminCampaigns(await admin(), s)),
    saveCampaign: (s, c) => wrap(async () => platform.adminSaveCampaign(await admin(), s, c)),
    campaignPreview: (s, id) => wrap(async () => platform.adminCampaignPreview(await admin(), s, id)),
    testCampaign: (s, id) => wrap(async () => platform.adminCampaignTest(await admin(), s, id)),
    startCampaign: (s, id) => wrap(async () => platform.adminCampaignStart(await admin(), s, id)),
    pauseCampaign: (s, id) => wrap(async () => platform.adminCampaignPause(await admin(), s, id)),
    setMemberStatus: (s, m, st, o) => wrap(async () => platform.adminSetMemberStatus(await admin(), s, m, st, o)),
    codeSends: (s, address) => wrap(async () => platform.adminCodeSends(await admin(), s, address)),
    memberContact: (s, m) => wrap(async () => platform.adminMemberContact(await admin(), s, m)),
    memberConversations: (s, m) => wrap(async () => platform.adminMemberConversations(await admin(), s, m)),
    memberLikes: (s, m) => wrap(async () => platform.adminMemberLikes(await admin(), s, m)),
    memberConversation: (s, m, o) => wrap(async () => platform.adminMemberConversation(await admin(), s, m, o)),
    translate: (s, ref) => wrap(async () => platform.adminTranslate(await admin(), s, ref)),
    setMemberTier: (s, m, t) => wrap(async () => platform.adminSetMemberTier(await admin(), s, m, t)),
    setMemberWatch: (s, m, w) => wrap(async () => platform.adminSetWatch(await admin(), s, m, w)),
    memberIdCheck: (s, m, a) => wrap(async () => platform.adminIdCheckAction(await admin(), s, m, a)),
    updateMemberBasics: (s, m, p) => wrap(async () => platform.adminUpdateMemberBasics(await admin(), s, m, p)),
    updateMemberAbout: (s, m, c) => wrap(async () => platform.adminUpdateMemberAbout(await admin(), s, m, c)),
    removeMemberPhoto: (s, m, ph) => wrap(async () => platform.adminRemoveMemberPhoto(await admin(), s, m, ph)),
    audit: (siteId) => wrap(async () => platform.adminAudit(await admin(), siteId)),
    platform: (month) => wrap(async () => platform.platformOverview(await admin(), month)),
    createSite: (input) => wrap(async () => platform.platformCreateSite(await admin(), input)),
    platformUpdateSite: (id, patch) => wrap(async () => platform.platformUpdateSite(await admin(), id, patch)),
    saveOwner: (input) => wrap(async () => platform.platformSaveOwner(await admin(), input)),
    deleteOwner: (id) => wrap(async () => platform.platformDeleteOwner(await admin(), id)),
    saveAccount: (input) => wrap(async () => platform.platformSaveAccount(await admin(), input)),
    deleteAccount: (id) => wrap(async () => platform.platformDeleteAccount(await admin(), id)),
    ai: (month) => wrap(async () => platform.platformAi(await admin(), month)),
    aiAddCaller: (input) => wrap(async () => platform.platformAiAddCaller(await admin(), input)),
    aiUpdateCaller: (id, patch) => wrap(async () => platform.platformAiUpdateCaller(await admin(), id, patch)),
    aiReplaceKey: (id) => wrap(async () => platform.platformAiReplaceKey(await admin(), id)),
    pages: (s) => wrap(async () => platform.adminPages(await admin(), s)),
    savePage: (s, p) => wrap(async () => platform.adminSavePage(await admin(), s, p)),
    deletePage: (s, slug) => wrap(async () => platform.adminDeletePage(await admin(), s, slug)),
    events: (s) => wrap(async () => platform.adminEvents(await admin(), s)),
    saveEvent: (s, e) => wrap(async () => platform.adminSaveEvent(await admin(), s, e)),
    deleteEvent: (s, id) => wrap(async () => platform.adminDeleteEvent(await admin(), s, id)),
    feedbackList: (s, st) => wrap(async () => platform.adminFeedbackList(await admin(), s, st)),
    feedbackItem: (s, id) => wrap(async () => platform.adminFeedback(await admin(), s, id)),
    replyFeedback: (s, id, i) => wrap(async () => platform.adminFeedbackReply(await admin(), s, id, i)),
    setFeedbackStatus: (s, id, st) => wrap(async () => platform.adminFeedbackStatus(await admin(), s, id, st)),
    news: (s) => wrap(async () => platform.adminNews(await admin(), s)),
    saveNews: (s, p) => wrap(async () => platform.adminSaveNews(await admin(), s, p)),
    deleteNews: (s, id) => wrap(async () => platform.adminDeleteNews(await admin(), s, id)),
    groups: (s) => wrap(async () => platform.adminGroups(await admin(), s)),
    saveGroup: (s, g) => wrap(async () => platform.adminSaveGroup(await admin(), s, g)),
    deleteGroup: (s, id) => wrap(async () => platform.adminDeleteGroup(await admin(), s, id)),
    setGroupLogo: (s, id, uri) => wrap(async () => {
      if (uri) throw new RuleError('no_storage', 'Logos can be uploaded on the live site.', 400);
      return platform.adminSetGroupLogo(await admin(), s, id, null);
    }),
    groupMembers: (s, g) => wrap(async () => platform.adminGroupMembers(await admin(), s, g)),
    setGroupRole: (s, g, m, role) => wrap(async () => platform.adminSetGroupRole(await admin(), s, g, m, role)),
    groupPosts: (s, g) => wrap(async () => platform.adminGroupPosts(await admin(), s, g)),
    removeGroupPost: (s, g, p) => wrap(async () => platform.adminRemoveGroupPost(await admin(), s, g, p)),
  };
}
