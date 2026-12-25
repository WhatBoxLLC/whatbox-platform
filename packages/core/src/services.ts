// The platform's use cases. Both the HTTP API and the in-browser preview call these,
// so the rules a member hits are the same everywhere.
import { cleanDeliveryDetail, codeOutcome, codeProblemForMember, codeSendReason, type AdminCodeSend, type CodeSend, type CodeStatus } from './code-delivery';
import { LocalEventHub } from './events';
import { DevKeyProvider, hmacHex, type KeyProvider, randomCode, randomId, SiteCrypto } from './crypto';
import { builtinGeo, countryName, placeLabel, unitsForCountry } from './geo';
import { countDemographics, demographicMembers, DEMOGRAPHICS_WHO, type DemographicList, type Demographics, type DemographicsWho } from './demographics';
import { groupPlaces, type MemberPlaceList, type MemberPlaces, NO_REGION, placeListLabel, rawValuesFor } from './member-places';
import { moderationLevel, MODERATION_LEVELS, MODERATION_TYPES, MODERATION_TYPE_KINDS, moderationType, type ModerationLevel, type ModerationCounts } from './moderation-level';
import { HEIGHT_MAX_CM, HEIGHT_MIN_CM } from './height-check';
import { blockedSignupNetwork, COUNTRY_PRESETS, countryRule, DEFAULT_HIGH_RISK_COUNTRIES, type IpIntel, noteSignIn, riskConfidence, riskFlags, riskKey, riskReasons, type RiskConfidence, type Suspension } from './network-risk';
import { OUTREACH_WATCH_DAYS, type OutreachNorm, outreachLimit, photoLook, PRO_PHOTO_SCORE } from './fake-profile';
import { photoStatureFlag, STATURE_PHOTO, statureCheckOn, statureCheckPhotos } from './stature-photo';
import { type AdminFeedbackRow, type Feedback, FEEDBACK_MAX, FEEDBACK_MIN, FEEDBACK_PER_DAY, type FeedbackView, feedbackView, isFeedbackTopic, type FeedbackTopic } from './feedback';
import { audienceLabel, cleanAudience, HOME_NEWS_LIMIT, NEWS_NEW_DAYS, newsShowsTo } from './news';
import { takedownLookups, takedownSpamHints } from './takedown';
import { type AiLesson, aiExamples, findLessons, findPattern, hitSignal, issueLabel, LESSON_EXAMPLE_MAX, LESSON_ISSUES, LESSON_NOTE_MAX, LESSON_WHERE, type LessonHit, type LessonIssue,
  type LessonPattern, type LessonWhere, patternProblem, type SharedPattern } from './teach';
import { admissionFlags, autoSuspendKey, autoSuspendReasons, disabilityPick, notLittleAdmission, type NicheAutoSuspend, excerpt, GENDER_LABEL, inactiveKeep, lpMention, shownInches, TALL_MIN_INCHES, LIMITING_FLAGS, memberFlags, type NicheFlag, outsideNiche, textFlags } from './niche';
import { DATING_HIDDEN_CONTACT, DATING_HIDDEN_MESSAGE, GROUPS_HIDDEN_MESSAGE, hiddenFromDating, hiddenFromGroups, hideOptionsOn } from './visibility';
import { keptPrivate } from './income';
import { agesOf, couplesOn, coupleMix, fieldValues, fitsAges, isCouple, seeks, seeksBack } from './couples';
import { normalizeFieldValue } from './seed';
import { profileCompletion, requiredGaps } from './completion';
import { leprechaunOk, siteHolidays, validateHolidaySettings } from './holidays';
import { reachSettings, reachStats, reachStyleOf, reachStyleView, REACH_WINDOW_DAYS, validateReachSettings, type ReachStats } from './reach-style';
import { idCheckView, idRef, idSettings, idTriesLeft, isIdVerified, parseIdRef, type IdCheck, type IdResult, type IdVerifier, type IdVerificationSettings } from './id-check';
import {
  buildSiteDashboard, cleanHitPath, KPI_METRICS, combineDashboards, DASHBOARD_DAYS, emptySiteDashboard, isBotAgent, publicGoogleTags, publicMetaPixel, publicRedditPixel, validateRedditPixel, anonymousRedditSignup, anonymousSignupEvent, cookieNoticeOf, validateMetaPixel, referrerHost, reportDay, compareDays, addDays, validateGoogleTags,
} from './analytics';
import type { AiAdmin, ControlRepo, ConversionSender, Clock, EventSink, IdTokenVerifier, MailSender, MemberCredential, MemberSession, Notifier, PasskeyVerifier, PasswordHasher, PaymentGateway, PhotoCheck, PhotoChecker, PhotoStore, SecurityChange, TextChecker, SignInMethod, SiteProvisioner, SiteRepo, Translator, RedditConversionSender } from './repo';
import { checkLanguages, languageName, type LanguageDetector, memberLanguages, normalizeLanguage, offerTranslation, simpleDetector } from './language';
import type { TranslateRef, Translation } from './types';
import { noteLocationChange, vetFlags, type VetFlag } from './group-vetting';
import {
  ADMIN_SESSION_IDLE_MS, checkPasswordStrength, deviceLabel, MAX_SESSIONS, MEMBER_SESSION_IDLE_MS, PASSWORD_LOCK_AFTER, passwordLockMs,
  Pbkdf2Hasher, REAUTH_WINDOW_MS, SESSION_TOUCH_MS, SHORT_SESSION_MS, type SecurityInfo,
} from './signin';
import { campaignProblems, relaunchAgainCopy, relaunchCopy, renderCampaign, siteAppUrl, type RenderedMail } from './mail';
import { systemClock } from './repo';
import { BRAND_KINDS, publicBrand, publicTheme, validHex } from './brand';
import type { BrandKind, SiteBrand } from './types';
import { eventIcs } from './calendar';
import { DEFAULT_LICENSING, WHATBOX_ACCOUNT, WHATBOX_ACCOUNT_ID, accountOfSite, type OwnerAccount, type PlatformAccountRow, DELETED_RETENTION_DAYS, IMPORTED_COMEBACK_DAYS, ABOUT_MIN, NO_ABOUT_DAYS, NO_ABOUT_QUIET_HOURS, NO_ABOUT_RULE_FROM, GROUP_COLORS, type GroupPagePatch, type AdminGroupPost, GROUP_MOD_NUDGE_DAYS, GROUP_MOD_STEP_DOWN_DAYS, PHOTO_CONSENT_STATEMENT, DEFAULT_NOTIFY, DEFAULT_STRICT, isCoupleMix, isGender, type CoupleMix, type Partner, type PersonView, type ProfileKind, type HiddenPrefs, type NotifyPrefs, type StrictPrefs, WATCH_REASONS, type MemberWatch, type WatchReason } from './types';
import {
  ageFromBirthYear, checkPhotoAllowed, CODE_MAX_ATTEMPTS, CODE_TTL_MS, findContactInfo, formatHeight, maskContactInfo, milesBetween, redactContactInfo,
  ONLINE_WINDOW_MS, PHOTO_LIMITS, RATING_LABEL, effectivePerms, tierFor, photoVisibleTo, RuleError, scoreCandidate, screenMessage, findScamSignals, foldLookalikes,
} from './rules';
import { findHiddenContact } from './hidden-contact';
import { cleanSignupSource, describeSignupSource } from './signup-source';
import { CHAT_HIT_LABEL, type ChatHit, chatContentHits, chatHiddenMessage } from './chat-check';
import type {
  AccessStatus, ActivityKind, ActivityList, ActivityPerson, AdminConversationRow, AdminLikeRow, AdminMemberFilter, AdminMemberProfile, AdminMemberRow, ImportedComeback, AdminMessageRow, SuspendReason, SuspendResult, DiscoverCard, Units, Tier, TierPerms, MembershipSettings, Message, MemberEvent, Subscription,
  NewSiteInput, SiteMode, PlatformOverview, PlatformSiteRow, SiteLicensing, SiteStatus, UsageKind, AdminUser, ClientPlatform, ContentPage, ConversationSummary,
  ConversationView, Gender, GeoPlace, GeoProvider, LocationInput, Member, MemberCard, MemberProfile, MemberStatus, ModerationDecision, ModerationItem, ModerationView, MyProfile, Photo,
  PhotoKind, PhotoRating, PhotoView, TakedownInput, TakedownMatch, TakedownRequest, ProfileFieldDef, PublicSite, SearchFilters, SearchResult, Site,
  Campaign, CampaignView, MailSend, SiteSettings, SiteStats, SiteTheme, EventRsvp, NetworkDashboard, SiteDashboard, KpiDetail, KpiDetailPerson, KpiMetric, EventView, ProfileEvent, RsvpStatus, SiteEvent, MemberHome, MyStats, NewsItem, NewsPost,
  AiCallerPatch, AiOverview,
  AdminGroupRow, Group, GroupChat, GroupChatAccess, HiddenChatPost, GroupJoinRequest, GroupMembership, GroupPost, GroupPostView, GroupRole, GroupRosterRow, GroupSettings, GroupSummary, GroupView, PublicGroup,
} from './types';

export interface PlatformDeps {
  control: ControlRepo;
  siteRepo(siteId: string): SiteRepo | Promise<SiteRepo>;
  keys?: KeyProvider;
  notifier: Notifier;
  photos?: PhotoStore; // absent in the preview, which keeps data URIs
  textChecker?: TextChecker; // WhatBox AI gawker/fetish text check (niche sites); absent where not configured
  redditConversions?: RedditConversionSender; // Reddit Conversions API (sign-up counts with no personal details); absent where no token is set
  conversions?: ConversionSender; // Meta Conversions API (sign-up counts with no personal details); absent where no token is set
  translator?: Translator; // "See translation" (Azure AI Translator); absent where not set up, which hides the links
  languageDetector?: LanguageDetector; // which language a text is in; the small built-in one when absent
  photoChecker?: PhotoChecker; // WhatBox AI; absent where not configured (then photos are reviewed by people only)
  aiAdmin?: AiAdmin; // Platform Admin's view of WhatBox AI callers and usage
  idTokens?: IdTokenVerifier; // Apple and Google sign-in; absent where not configured
  passwords?: PasswordHasher; // argon2id in the API; PBKDF2 (WebCrypto) when absent
  passkeys?: PasskeyVerifier; // WebAuthn; absent in the preview, which then hides passkeys
  events?: EventSink;
  payments?: Partial<Record<string, PaymentGateway>>; // by provider: paypal, stripe, ccbill, stub
  idVerifiers?: Partial<Record<string, IdVerifier>>; // ID checks by vendor: didit, stripe (stub stands in for both in dev)
  allowSelfServeTier?: boolean;
  provisioner?: SiteProvisioner; // creates a new site's database // preview and local dev only: switch tier without paying
  clock?: Clock;
  exposeDevCodes?: boolean; // return codes to the client (dev and preview only)
  rateLimitScale?: number; // multiplies every rate limit; >1 only for local dev and test runs
  geo?: GeoProvider; // worldwide places; the preview uses a small built-in list
  ipIntel?: IpIntel; // local IP-to-country database for sign-in risk hints; absent in the preview
  onChange?: () => void; // preview persistence hook
  mailer?: MailSender; // announcement email; absent in the preview and where email isn't set up
  publicApiUrl?: string; // for one-click unsubscribe links in announcement emails
  // Azure's email service caps how many emails go out per hour. Announcements use at most
  // hourly - reserve, so sign-in codes always have room.
  mailLimits?: Partial<MailLimits>;
}
export interface MailLimits { hourly: number; reserve: number; perMinute: number }
export const DEFAULT_MAIL_LIMITS: MailLimits = { hourly: 100, reserve: 30, perMinute: 20 };
const MAIL_MAX_ATTEMPTS = 3;
const PHOTO_GONE_BY = 'automatic: the member deleted the photo';
/** Waiting items about a member who is off the site (suspended or deleted) need no decision: they're closed with these. */
const MEMBER_GONE_BY = { suspended: 'automatic: the member is suspended', deleted: 'automatic: the member\'s account was deleted' } as const;
/** Item kinds that are only about the member, so they close once the member is off the site. Removal requests
 *  and lost-email requests still need a person. */
const MEMBER_ITEM_KINDS = new Set(['photo', 'message', 'profile', 'risk', 'member', 'report', 'chat']);
/** Kinds reopened if the member is reinstated: their photos, held messages and profile text still need a decision.
 *  Scam and account-review items are settled by the reinstatement itself. */
const REOPEN_KINDS = new Set(['photo', 'message', 'profile']);
/** WhatBox AI gawker/fetish score (0-1) at which a profile or first message goes to review and the account is limited. */
export const AI_GAWKER_MIN = 0.7;
const BOUNCE_PAUSE_RATE = 0.08; // pause a campaign when more than 8% hard-bounce (Azure may block senders with high bounce rates)
const BOUNCE_PAUSE_MIN = 40;
const RELAUNCH_FIRST_BATCH = 50; // the second relaunch email pauses once after this many, to check they're arriving
// A hard bounce soft-removes the member unless they've used the site lately (then only their email is marked bad).
const BOUNCE_KEEP_ACTIVE_DAYS = 30;
// Waiting moderation items of these kinds keep a member out of announcement emails.
const MAIL_HOLD_KINDS = new Set(['report', 'message', 'profile', 'risk']);

export interface MemberCtx {
  site: Site;
  repo: SiteRepo;
  me: Member;
  platform: ClientPlatform;
}

export interface ProfilePatch {
  displayName?: string;
  birthYear?: number;
  gender?: Gender;
  seeking?: Gender[];
  ageMin?: number;
  ageMax?: number;
  /** @deprecated US ZIP only; use location. */
  postal?: string;
  /** Country plus a postal code, a place picked from search, or the device's position (snapped to the nearest city). */
  location?: LocationInput;
  /** Default search distance in miles; null means anywhere. */
  maxMiles?: number | null;
  strict?: Partial<StrictPrefs>;
  notify?: Partial<NotifyPrefs>;
  hiddenPrefs?: HiddenPrefs;
  showEvents?: boolean;
  showIncome?: boolean;
  /** Niche sites: Browse and Discover include members outside the niche too. */
  showEveryone?: boolean;
  /** Sites with hide options (visibility.ts): stay off the dating side, or out of groups. */
  hideFromDating?: boolean;
  hideFromGroups?: boolean;
  about?: string;
  fields?: Member['fields'];
  hideExplicit?: boolean;
  units?: Units;
  /** Couple sites: single or couple. */
  kind?: ProfileKind;
  /** Couple sites: the second person. fields holds their answers to per-person fields. */
  partner?: Partial<Partner>;
  /** Couple sites: which couples they want to meet. */
  seekingCouples?: CoupleMix[];
  /** News and announcement emails from the site. Sign-in codes go out either way. */
  emailNews?: boolean;
  /** Languages they read: main first, optional second. Decides when "See translation" shows. */
  languages?: string[];
}

export interface AccessRow { member: MemberCard; status: AccessStatus; updatedAt: string }

const NAME_MAX = 24;
const ABOUT_MAX = 2000;
const MESSAGE_MAX = 2000;
const TRANSLATE_MAX = 5000; // longer than any profile text or message
const TRANSLATE_PER_HOUR = 60; // per reader, for texts not yet translated
/** Admins read profiles and messages in English for now (no per-admin language setting yet). */
const ADMIN_READS = ['en'];
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
const RATING_RANK: Record<PhotoRating, number> = { safe: 0, suggestive: 1, explicit: 2 };
const AI_FLAG_LABEL: Record<string, string> = {
  phone: 'phone number in photo', email: 'email address in photo', url: 'web address in photo',
  handle: 'social media handle in photo', qr: 'QR code in photo',
};

// WhatBox's own sites check photos by default (free); licensed sites opt in and pay per photo.
/** Countries whose sign-ins suspend the account on this site. */
export function highRiskCountries(site: Site): string[] {
  return site.settings.highRiskCountries ?? DEFAULT_HIGH_RISK_COUNTRIES;
}

/** The risk review key: the flags' key plus a pending high-risk-country review, so "Looks fine" quiets both. */
function riskReviewKey(m: Member): string {
  const cr = m.risk?.countryReview;
  return [riskKey(m), cr ? `cr:${cr.country}` : ''].filter(Boolean).join('#');
}

/** "Looks fine" on a possible-scammer item: quiets these flags, and allows a reviewed high-risk country from now on. */
function riskCleared(m: Member): Member['risk'] {
  const cr = m.risk?.countryReview;
  const allow = cr ? [...new Set([...(m.risk?.allowCountries ?? []), cr.country])] : m.risk?.allowCountries;
  const risk = { ...m.risk, openItemId: undefined, countryReview: undefined, ...(allow ? { allowCountries: allow } : {}) };
  return { ...risk, clearedKey: riskKey({ ...m, risk }) };
}

/** What holds a photo for a person after WhatBox AI looked at it: contact details written on it, sexual
 *  solicitation written on it ("text me if you're DTF"), bad words on it, and a social app screenshot or hashtag
 *  (a way to find the member off the site). Adult sites allow sexual wording and swearing, but not slurs. */
export function aiFlagsFor(site: Site, ai: Pick<PhotoCheck, 'contactKinds' | 'sexualText' | 'profanity' | 'socialApp'>): string[] {
  const adult = site.settings.mode === 'adult';
  const flags = ai.contactKinds.map((k) => AI_FLAG_LABEL[k] ?? `${k} in photo`);
  if (ai.sexualText?.length && !adult) flags.push(`sexual wording in photo (${ai.sexualText.join(', ')})`);
  const bad = (ai.profanity ?? []).filter((l) => !adult || l === 'slur');
  if (bad.length) flags.push(`bad words in photo (${bad.join(', ')})`);
  const apps = (ai.socialApp ?? []).filter((a) => a !== 'hashtag');
  if (apps.length) flags.push(`social app screenshot in photo (${apps.join(', ')})`);
  if (ai.socialApp?.includes('hashtag')) flags.push('hashtag in photo');
  return flags;
}

/** A photo WhatBox AI checked goes live without a person when it found no contact info and it isn't
 *  adult content. Suggestive waits for a person except on adult sites; explicit always waits. */
function passesAi(site: Site, rating: PhotoRating, aiFlags: string[]): boolean {
  return !aiFlags.length && (rating === 'safe' || (rating === 'suggestive' && site.settings.mode === 'adult'));
}

/** What applyRulesToExisting did (or, in a dry run, would do). Counts only. */
export interface RulesReport {
  site: string;
  dryRun: boolean;
  members: Record<string, number>;
  /** Members suspended (or to be), by country code. */
  suspendedFrom: Record<string, number>;
  photos: Record<string, number>;
}

export function aiPhotoCheckOn(site: Site): boolean {
  return site.settings.aiPhotoCheck ?? (site.licensing?.owned ?? false);
}

/** Where a sign-in comes from: for the device list, "stay signed in" and the network check. */
export interface SignInMeta { ip?: string; userAgent?: string; platform?: ClientPlatform; remember?: boolean; /** Kept on new accounts only (signup-source.ts). */ source?: unknown; /** Chosen on the Join form; verifyCode sets it once the code is right. */ password?: string }

function maskTarget(channel: 'email' | 'phone', target: string): string {
  if (channel === 'email') {
    const [u, d] = target.split('@');
    return (u?.slice(0, 1) ?? '') + '•••@' + (d ?? '');
  }
  const digits = target.replace(/\D/g, '');
  return '(•••) ••• ••' + digits.slice(-2);
}

function normalizeTarget(channel: 'email' | 'phone', raw: string): string {
  const t = raw.trim();
  if (channel === 'email') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t)) throw new RuleError('bad_email', 'Enter a valid email address.');
    return t.toLowerCase();
  }
  const digits = t.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) throw new RuleError('bad_phone', 'Enter a valid mobile number.');
  return digits.length === 10 ? '+1' + digits : '+' + digits;
}

export class Platform {
  private keys: KeyProvider;
  private clock: Clock;
  /** Reach-out stats per site member, recomputed at most every 30 minutes. */
  private reachCache = new Map<string, { at: number; stats: ReachStats }>();

  constructor(private deps: PlatformDeps) {
    this.keys = deps.keys ?? new DevKeyProvider('dev-only-master-key');
    this.clock = deps.clock ?? systemClock;
  }

  private now() { return this.clock.now(); }
  private iso() { return this.now().toISOString(); }
  private changed() { this.deps.onChange?.(); }
  private async repo(site: Site) { return this.deps.siteRepo(site.id); }
  /** Lessons and shared patterns per site, for the checks that run on every profile save and message. */
  private lessonCache = new Map<string, { at: number; lessons: AiLesson[]; shared: SharedPattern[] }>();
  crypto(site: Site) { return new SiteCrypto(this.keys, site.id); }

  // ---------------- Sites and public content ----------------

  async resolveSite(hostOrSlug: string, opts: { allowSuspended?: boolean } = {}): Promise<Site> {
    const site = await this.deps.control.findSite(hostOrSlug);
    if (!site) throw new RuleError('site_not_found', 'Unknown site.', 404);
    if (site.status === 'suspended' && !opts.allowSuspended) throw new RuleError('site_unavailable', `${site.name} is not available right now.`, 503);
    return site;
  }

  publicSite(site: Site): PublicSite {
    return {
      id: site.id, slug: site.slug, name: site.name, tagline: site.tagline, audience: site.audience,
      ...(site.domains.find((d) => !d.endsWith('.localhost')) ? { webAddress: site.domains.find((d) => !d.endsWith('.localhost'))!.replace(/^www\./, '') } : {}),
      theme: publicTheme(site.theme), mode: site.settings.mode, fields: [...site.fields].sort((a, b) => a.order - b.order),
      membership: site.settings.membership,
      billingDescriptor: site.settings.billingDescriptor,
      explicitPhotosAllowed: site.settings.explicitPhotosAllowed,
      publicTeasers: site.settings.mode !== 'sensitive' && site.settings.publicTeasers,
      units: site.settings.units,
      nicheIncludeLabel: site.settings.niche?.includeLabel,
      couples: couplesOn(site),
      groups: this.groupsOn(site),
      hideOptions: hideOptionsOn(site),
      ...(idSettings(site).enabled ? { idVerification: { browseFilter: idSettings(site).browseFilter } } : {}),
      googleTags: publicGoogleTags(site),
      metaPixel: this.publicPixel(site),
      redditPixel: this.publicReddit(site),
      ...(cookieNoticeOf(site) === 'auto' ? { cookieConsent: 'auto' as const } : {}),
      signIn: { password: true, passkeys: !!this.deps.passkeys, phone: this.canText(site) },
      brand: publicBrand(site),
      holidays: siteHolidays(site),
      leprechaun: leprechaunOk(site),
    };
  }

  /** A short-lived link to one of the site's uploaded brand images, for the API's /v1/brand files. */
  brandSource(site: Site, kind: BrandKind): string | null {
    const b = site.theme.brand;
    const key = kind === 'logo' ? b?.logoKey : kind === 'icon' ? b?.iconKey : b?.faviconKey;
    if (!key || !this.deps.photos) return null;
    try { return this.deps.photos.readUrl(site, key); } catch { return null; }
  }

  // ---------------- Content removal requests (public form) ----------------

  /**
   * Anyone, member or not, can ask for content to be removed: someone pictured without consent, a
   * stolen photo, someone under 18. It goes to the moderation queue at once. The requester's contact
   * address is encrypted with the site's key and only shown to admins.
   */
  async submitTakedown(site: Site, input: TakedownInput, meta: { ip?: string } = {}) {
    const contact = String(input.contact ?? '').trim().toLowerCase();
    const details = String(input.details ?? '').trim();
    const where = String(input.where ?? '').trim().slice(0, 500);
    const name = String(input.name ?? '').trim().slice(0, 80);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact) || contact.length > 200) throw new RuleError('bad_contact', 'Enter an email address so we can reply.');
    if (details.length < 10) throw new RuleError('bad_details', 'Tell us a little about what should be removed and why.');
    if (details.length > 2000) throw new RuleError('bad_details', 'Keep it under 2,000 characters.');
    // Bots: the hidden field filled in, or sent faster than a person can type. They get the same
    // "thank you" so they learn nothing, and nothing is saved.
    if (String(input.honeypot ?? '').trim() || (typeof input.elapsedMs === 'number' && input.elapsedMs < 3000)) return { ok: true };
    if (meta.ip) await this.limit(`takedown:${site.id}:${meta.ip}`, 3600, 5, 'Too many requests. Try again in an hour, or contact us through the help link.');
    const spam = takedownSpamHints({ name, where, details });
    const crypto = this.crypto(site);
    const repo = await this.repo(site);
    const id = randomId('mod_');
    await repo.saveModeration({
      id, kind: 'takedown', refId: id, memberId: '',
      summary: `Removal request${input.aboutMe ? ' from someone pictured' : ''}: ${details.slice(0, 200)}`,
      reasons: [input.aboutMe ? 'about the requester' : 'reported by someone else', 'public form', ...(spam.length ? ['looks like spam'] : [])],
      status: 'pending', createdAt: this.iso(),
      takedown: { name, contactEnc: await crypto.encrypt(contact), contactMasked: maskTarget('email', contact), where, details, aboutMe: !!input.aboutMe, ...(spam.length ? { spam } : {}) },
    });
    this.changed();
    return { ok: true };
  }

  // ---------------- Public page views (cookieless) ----------------

  /**
   * Counts one view of a public page. Nothing about the visitor is stored except a hash of their
   * IP and browser with today's random salt, which is deleted after 2 days.
   */
  async recordPageView(site: Site, input: { path: unknown; referrer: unknown; ip?: string; userAgent?: string }) {
    if (isBotAgent(input.userAgent) || !input.ip) return { counted: false };
    const path = cleanHitPath(input.path);
    if (!path) return { counted: false };
    // A generous cap per network, so a script can't flood the counts.
    const n = await this.deps.control.hit(`hit:${site.id}:${input.ip}`, 3600, this.iso());
    if (n > 600) return { counted: false };
    const repo = await this.repo(site);
    const at = this.iso(), day = reportDay(at);
    const salt = await repo.trafficSalt(day, randomId() + randomId());
    const visitor = (await hmacHex(new TextEncoder().encode(salt), `${site.id}|${input.ip}|${input.userAgent}`)).slice(0, 32);
    await repo.recordHit({ day, at, path, refHost: referrerHost(input.referrer, site.domains), visitor });
    return { counted: true };
  }

  async publicPages(site: Site): Promise<ContentPage[]> {
    const repo = await this.repo(site);
    return (await repo.listPages()).filter((p) => p.published);
  }

  async publicPage(site: Site, slug: string): Promise<ContentPage | null> {
    const repo = await this.repo(site);
    const p = await repo.getPage(slug);
    return p && p.published ? p : null;
  }

  // ---------------- Verification and sessions ----------------

  /** Text-message codes need an SMS number for the site. Until one is bought, the phone option stays hidden. */
  private canText(site: Site): boolean {
    return this.deps.notifier.canText ? this.deps.notifier.canText(site) : true;
  }

  async startVerification(site: Site, channel: 'email' | 'phone', rawTarget: string, meta: { ip?: string } = {}) {
    if (channel === 'phone' && !this.canText(site)) throw new RuleError('phone_unavailable', 'Text-message codes are not available yet. Please use your email address.');
    const target = normalizeTarget(channel, rawTarget);
    const repo = await this.repo(site);
    const crypto = this.crypto(site);
    // Codes cost money (SMS especially) and invite pumping fraud, so cap them per address and per network.
    const targetHash = await crypto.lookupHash(target);
    const track = { channel, targetHash, maskedEnc: await crypto.encrypt(maskTarget(channel, target)) };
    try {
      await this.limit(`code:${site.id}:${targetHash}`, 3600, 5, 'Too many codes sent to this address. Try again in an hour.');
    } catch (e) { await this.noteBlockedCode(repo, track, 'too_many'); throw e; }
    if (meta.ip) {
      try {
        await this.limit(`code-ip:${meta.ip}`, 3600, channel === 'phone' ? 10 : 30, 'Too many sign-in attempts from this network. Try again later.');
      } catch (e) {
        // A script trying address after address from one network must not fill the table.
        if ((await this.deps.control.hit(`code-ip-log:${meta.ip}`, 3600, this.iso())) <= 20) await this.noteBlockedCode(repo, track, 'too_many_network');
        throw e;
      }
    }
    const code = randomCode();
    const id = randomId('vc_');
    await repo.saveChallenge({
      id, channel,
      targetHash,
      targetEnc: await crypto.encrypt(target),
      codeHash: await crypto.lookupHash('code:' + id + ':' + code),
      expiresAt: new Date(this.now().getTime() + CODE_TTL_MS).toISOString(),
      attempts: 0,
      consumed: false,
    });
    await this.trackCode(() => repo.saveCodeSend({ id, ...track, at: this.iso(), status: 'sending' }));
    let messageId: string | undefined;
    try {
      messageId = (await this.deps.notifier.sendCode({ site, channel, target, code }))?.messageId || undefined;
    } catch (e) {
      await this.trackCode(() => repo.updateCodeSend(id, { status: 'failed', problem: 'not_sent', detail: cleanDeliveryDetail((e as Error).message) }));
      throw e;
    }
    await this.trackCode(() => repo.updateCodeSend(id, { status: 'accepted', messageId }));
    if (channel === 'email') await this.deps.control.logMail({ siteId: site.id, kind: 'code', at: this.iso(), messageId }).catch(() => {});
    await this.deps.control.recordUsage(site.id, channel === 'phone' ? 'sms' : 'email', 1, this.iso()).catch(() => {});
    this.changed();
    return { challengeId: id, sentTo: maskTarget(channel, target), devCode: this.deps.exposeDevCodes ? code : undefined };
  }

  /** Keeping track of codes must never stop one from being sent or used. */
  private async trackCode(fn: () => Promise<void>) {
    try { await fn(); } catch (e) { console.error('[code] tracking failed', (e as Error).message); }
  }

  /** One row per address and hour, however often they press the button. */
  private async noteBlockedCode(repo: SiteRepo, track: Pick<CodeSend, 'channel' | 'targetHash' | 'maskedEnc'>, problem: 'too_many' | 'too_many_network') {
    const hour = Math.floor(this.now().getTime() / 3_600_000);
    await this.trackCode(() => repo.saveCodeSend({ id: `blk_${track.targetHash.slice(0, 32)}_${hour}`, ...track, at: this.iso(), status: 'blocked', problem }));
  }

  /** For the "Enter your code" screen: whether that code is known not to arrive. Only whoever asked for it has the id. */
  async codeStatus(site: Site, challengeId: string): Promise<CodeStatus> {
    const c = challengeId.startsWith('vc_') ? await (await this.repo(site)).getCodeSend(challengeId) : null;
    if (c?.status === 'failed') return { state: 'failed', problem: codeProblemForMember(c.problem) };
    return { state: c?.status === 'delivered' ? 'delivered' : 'sent' };
  }

  async verifyCode(site: Site, challengeId: string, code: string, meta: SignInMeta = {}) {
    const repo = await this.repo(site);
    // Checked before the code is used up, so a refused password doesn't cost them the code.
    if (meta.password) {
      const pending = await repo.getChallenge(challengeId);
      const email = pending?.channel === 'email' ? await this.crypto(site).decrypt(pending.targetEnc) : undefined;
      checkPasswordStrength(meta.password, { email, siteName: site.name });
    }
    const c = await this.consumeChallenge(site, challengeId, code);
    let member = await repo.findMemberByHash(c.channel, c.targetHash);
    const isNew = !member;
    if (!member) {
      member = this.newMember();
      if (c.channel === 'email') { member.emailHash = c.targetHash; member.emailEnc = c.targetEnc; }
      else { member.phoneHash = c.targetHash; member.phoneEnc = c.targetEnc; }
      this.noteSignupSource(site, member, meta.source);
      await this.logDevice(site, member, 'signup', meta);
      await repo.saveMember(member);
      await this.blockNetworkSignup(site, repo, member, meta.ip);
    } else if (c.channel === 'email' && member.emailBouncedAt) {
      member = { ...member, emailBouncedAt: undefined }; // the code arrived, so the address works again
      await repo.saveMember(member);
    }
    if (member.status !== 'suspended') await this.noteNetwork(site, repo, member, meta.ip);
    await this.clearPasswordLock(repo, member.id); // they proved they own the email, so let them try their password again
    const session = await this.startSession(site, member, isNew, { ...meta, method: 'code' });
    if (!meta.password || c.channel !== 'email') return session;
    return { ...session, password: await this.setSignupPassword(site, repo, member, isNew, meta.password) };
  }

  /** The password typed on the Join form. An account that already has one keeps it: joining again must not
   *  quietly replace a password (Settings does that, and signs the other devices out). */
  private async setSignupPassword(site: Site, repo: SiteRepo, member: Member, isNew: boolean, password: string): Promise<'set' | 'kept'> {
    const id = 'pw_' + member.id;
    if (await repo.getCredential(id)) return 'kept';
    await repo.saveCredential({ id, memberId: member.id, kind: 'password', createdAt: this.iso(), hash: await this.hasher().hash(password), fails: 0 });
    // Someone who just joined knows they picked a password; an older account gets the usual security email.
    if (!isNew) await this.securityNotice({ site, repo, me: member }, 'password_set');
    this.changed();
    return 'set';
  }

  private async consumeChallenge(site: Site, challengeId: string, code: string) {
    const repo = await this.repo(site);
    const crypto = this.crypto(site);
    const c = await repo.getChallenge(challengeId);
    if (!c || c.consumed) throw new RuleError('code_invalid', 'That code is no longer valid. Request a new one.');
    if (Date.parse(c.expiresAt) < this.now().getTime()) throw new RuleError('code_expired', 'That code expired. Request a new one.');
    if (c.attempts >= CODE_MAX_ATTEMPTS) throw new RuleError('code_locked', 'Too many tries. Request a new code.', 429);
    const ok = (await crypto.lookupHash('code:' + c.id + ':' + code.trim())) === c.codeHash;
    if (!ok) {
      c.attempts++;
      await repo.saveChallenge(c);
      this.changed();
      throw new RuleError('code_wrong', `That code doesn't match. ${CODE_MAX_ATTEMPTS - c.attempts} tries left.`);
    }
    c.consumed = true;
    await repo.saveChallenge(c);
    await this.trackCode(() => repo.updateCodeSend(c.id, { usedAt: this.iso() }));
    return c;
  }

  /** Looks the sign-in IP up in the local database and keeps only the country and network type.
   *  Never throws: a missing or broken database must not stop anyone signing in. */
  private async noteNetwork(site: Site, repo: SiteRepo, member: Member, ip?: string) {
    if (!ip || !this.deps.ipIntel) return;
    try {
      const info = await this.deps.ipIntel.lookup(ip);
      if (!info || (!info.country && !info.hosting && !info.tor)) return;
      const rule = countryRule(member, info, highRiskCountries(site), this.now());
      member.network = noteSignIn(member.network, info, this.now());
      if (rule?.action === 'suspend') {
        await this.autoSuspend(site, repo, member, rule.country, rule.text);
        return;
      }
      if (rule?.action === 'review' && member.risk?.countryReview?.country !== rule.country) {
        member.risk = { ...member.risk, countryReview: { country: rule.country, text: rule.text, reasons: rule.reasons } };
      }
      await this.checkRisk(site, repo, member);
      await repo.saveMember(member);
    } catch (e) { console.error('[network]', site.id, (e as Error).message); }
  }

  /** Adds the sign-in's network and browser to member.deviceLog (encrypted). Changes `member`; the caller saves it. */
  private async logDevice(site: Site, member: Member, event: 'signup' | 'suspended_signin', meta: SignInMeta) {
    try {
      const crypto = this.crypto(site);
      let country: string | undefined;
      if (meta.ip && this.deps.ipIntel) { try { country = (await this.deps.ipIntel.lookup(meta.ip))?.country; } catch { /* lookup is optional */ } }
      const entry = {
        at: this.iso(), event,
        ...(meta.ip ? { ipEnc: await crypto.encrypt(meta.ip) } : {}),
        ...(meta.userAgent ? { userAgentEnc: await crypto.encrypt(meta.userAgent) } : {}),
        ...(country ? { country } : {}),
      };
      member.deviceLog = [entry, ...(member.deviceLog ?? [])].slice(0, 20);
    } catch (e) { console.error('[device-log]', (e as Error).message); }
  }

  /** A brand-new account created from a blocked network (BLOCKED_SIGNUP_NETWORKS) is suspended at once and
   *  the sign-up refused. Existing accounts are never checked here. The IP itself is not stored. */
  private async blockNetworkSignup(site: Site, repo: SiteRepo, member: Member, ip?: string) {
    const range = blockedSignupNetwork(ip);
    if (!range) return;
    member.status = 'suspended';
    member.suspension = { at: this.iso(), by: 'auto', reason: 'network', text: `Suspended automatically: signed up from a blocked network (${range}).` };
    await repo.saveMember(member);
    await repo.deleteSessionsOf(member.id);
    try {
      await this.deps.control.audit({ id: randomId('aud_'), at: this.iso(), actorId: 'system', actorEmail: 'Automatic rule', siteId: site.id, action: 'member.auto_suspend', target: member.id, detail: `signed up from blocked network ${range}` });
    } catch (e) { console.error('[audit] write failed', (e as Error).message); }
    this.changed();
  }

  /** The high-risk country rule: suspends at sign-in, signs every device out, and records why for the admins.
   *  Changes `member` in place, so the sign-in that called it is refused. */
  private async autoSuspend(site: Site, repo: SiteRepo, member: Member, country: string, text: string) {
    member.status = 'suspended';
    member.suspension = { at: this.iso(), by: 'auto', reason: 'country', country, text };
    // a pending possible-scammer item is settled by this; nothing is left for a person to do
    if (member.risk?.openItemId) {
      const open = await repo.getModeration(member.risk.openItemId);
      if (open?.status === 'pending') await repo.saveModeration({ ...open, status: 'rejected', decidedAt: this.iso(), decidedBy: 'Automatic: high-risk country' });
      member.risk = { ...member.risk, openItemId: undefined };
    }
    await repo.saveMember(member);
    await repo.deleteSessionsOf(member.id);
    try {
      await this.deps.control.audit({ id: randomId('aud_'), at: this.iso(), actorId: 'system', actorEmail: 'Automatic rule', siteId: site.id, action: 'member.auto_suspend', target: member.id, detail: `signed in from ${countryName(country)} (${country})` });
    } catch (e) { console.error('[audit] write failed', (e as Error).message); }
    this.changed();
  }

  // ---------------- Fake-profile hints (fake-profile.ts) ----------------

  private likeNormCache = new Map<string, { at: number; norms: OutreachNorm[] }>();
  /** Each gender's usual likes per day on this site over the last 30 days. Cached for 6 hours per site. */
  private async likeNorms(site: Site, repo: SiteRepo): Promise<OutreachNorm[]> {
    const hit = this.likeNormCache.get(site.id);
    const now = this.now().getTime();
    if (hit && now - hit.at < 6 * 3_600_000) return hit.norms;
    const norms = await repo.likeNorms(new Date(now - 30 * 86_400_000).toISOString()).catch(() => [] as OutreachNorm[]);
    this.likeNormCache.set(site.id, { at: now, norms });
    return norms;
  }

  /**
   * A new account (first OUTREACH_WATCH_DAYS days) that likes or first-messages far more people in 24 hours
   * than is usual for its gender on this site. Liking back someone who liked them first, and replying, don't
   * count: a popular new member answering their inbox is normal. Keeps the biggest burst; never blocks anything.
   */
  private async checkOutreach(ctx: MemberCtx) {
    try {
      const now = this.now();
      const age = now.getTime() - Date.parse(ctx.me.createdAt);
      if (!(age >= 0 && age <= OUTREACH_WATCH_DAYS * 86_400_000)) return;
      const since = new Date(now.getTime() - 86_400_000).toISOString();
      const { usual, limit } = outreachLimit(ctx.me.gender, await this.likeNorms(ctx.site, ctx.repo));
      const likes = (await ctx.repo.listLikesFrom(ctx.me.id)).filter((l) => l.at >= since);
      const sent = await ctx.repo.listMessagesFromSince(ctx.me.id, since);
      if (likes.length + new Set(sent.map((m) => m.toId)).size < limit) return; // cheap way out for nearly everyone
      const { likeIds, msgIds } = await this.outreachIn(ctx.repo, ctx.me.id, since, this.iso());
      const people = new Set([...likeIds, ...msgIds]);
      const prev = ctx.me.risk?.outreach;
      if (people.size < limit || (prev && prev.people >= people.size)) return;
      const m = await ctx.repo.getMember(ctx.me.id);
      if (!m) return;
      m.risk = { ...m.risk, outreach: { at: this.iso(), people: people.size, likes: likeIds.size, messages: msgIds.size, usual, limit, gender: m.gender, accountDay: Math.floor(age / 86_400_000) + 1 } };
      await this.checkRisk(ctx.site, ctx.repo, m);
      await ctx.repo.saveMember(m);
      ctx.me.risk = m.risk;
    } catch (e) { console.error('[outreach]', ctx.site.id, (e as Error).message); }
  }

  /** Who a member reached out to first between two times: people they liked (not liking back someone who
   *  liked them first) and people they sent the first message of a conversation. */
  private async outreachIn(repo: SiteRepo, memberId: string, sinceIso: string, untilIso: string) {
    const inWindow = (at: string) => at >= sinceIso && at <= untilIso;
    const likedMeAt = new Map((await repo.listLikesTo(memberId)).map((l) => [l.fromId, l.at]));
    const likeIds = new Set((await repo.listLikesFrom(memberId))
      .filter((l) => inWindow(l.at) && !(likedMeAt.has(l.toId) && likedMeAt.get(l.toId)! <= l.at)).map((l) => l.toId));
    const first = new Map<string, { fromMe: boolean; at: string }>();
    for (const m of (await repo.listMessagesInvolving(memberId)).sort((a, b) => a.at.localeCompare(b.at))) {
      const other = m.fromId === memberId ? m.toId : m.fromId;
      if (!first.has(other)) first.set(other, { fromMe: m.fromId === memberId, at: m.at });
    }
    const msgIds = new Set([...first].filter(([, f]) => f.fromMe && inWindow(f.at)).map(([id]) => id));
    return { likeIds, msgIds };
  }

  /** Bursts recorded before likes and messages were counted separately: count them now from the 24 hours
   *  before the burst, and update the waiting queue item's wording. Changes `m` in place. */
  private async fillOutreachBreakdown(site: Site, repo: SiteRepo, m: Member) {
    const o = m.risk?.outreach;
    if (!o || o.likes !== undefined) return;
    try {
      const since = new Date(Date.parse(o.at) - 86_400_000).toISOString();
      const { likeIds, msgIds } = await this.outreachIn(repo, m.id, since, o.at);
      // likes they took back since are gone, so whatever is missing from the total counts as likes
      const likes = Math.max(likeIds.size, o.people - msgIds.size);
      m.risk = { ...m.risk, outreach: { ...o, likes, messages: msgIds.size } };
      await this.checkRisk(site, repo, m);
      await repo.saveMember(m);
    } catch (e) { console.error('[outreach]', site.id, (e as Error).message); }
  }

  /** Re-reads a member's photos: how many look professional, and how many other accounts here use one of them.
   *  Returns those other accounts. */
  private async refreshPhotoHints(site: Site, repo: SiteRepo, memberId: string): Promise<string[]> {
    const m = await repo.getMember(memberId);
    if (!m) return [];
    const photos = await repo.listPhotos(memberId);
    const others = new Set<string>();
    for (const p of photos) {
      if (!p.fingerprint) continue;
      for (const q of await repo.findPhotosByFingerprint(p.fingerprint)) if (q.memberId !== memberId) others.add(q.memberId);
    }
    const look = photoLook(photos);
    const reused = others.size || undefined;
    if (JSON.stringify(look) === JSON.stringify(m.risk?.photos) && reused === m.risk?.photoReused) return [...others];
    m.risk = { ...m.risk, photos: look, photoReused: reused };
    await this.checkRisk(site, repo, m);
    await repo.saveMember(m);
    return [...others];
  }

  /** After a photo is added or removed: this member's photo hints, and those of any account sharing the photo. */
  private async fakeHintsAfterPhotoChange(ctx: MemberCtx, fingerprint?: string) {
    try {
      const others = new Set(await this.refreshPhotoHints(ctx.site, ctx.repo, ctx.me.id));
      // a removed photo no longer counts against the accounts it matched
      if (fingerprint) for (const q of await ctx.repo.findPhotosByFingerprint(fingerprint)) others.add(q.memberId);
      others.delete(ctx.me.id);
      for (const id of others) await this.refreshPhotoHints(ctx.site, ctx.repo, id);
      const me = await ctx.repo.getMember(ctx.me.id);
      if (me) ctx.me.risk = me.risk;
    } catch (e) { console.error('[photo hints]', ctx.site.id, (e as Error).message); }
  }

  /** Puts a member in the moderation queue when their review flags are new. Saves the item, not the member. */
  private async checkRisk(site: Site, repo: SiteRepo, member: Member) {
    const key = riskReviewKey(member);
    if (!key || key === member.risk?.clearedKey) return;
    const cr = member.risk?.countryReview;
    const all = riskFlags(member), flags = all.filter((f) => f.review);
    const open = member.risk?.openItemId ? await repo.getModeration(member.risk.openItemId) : null;
    const reasons = [...new Set([...(cr?.reasons ?? []), ...riskReasons(all)])];
    const summary = [cr?.text, ...flags.map((f) => f.text)].filter(Boolean).join(' ');
    // a high-risk country sign-in that wasn't suspended (VPN or traveler) goes to the top of the queue
    const confidence = cr ? 'high' : riskConfidence(all) ?? 'low';
    if (open && open.status === 'pending') {
      if (open.summary !== summary || open.confidence !== confidence) await repo.saveModeration({ ...open, summary, reasons, confidence });
      return;
    }
    const id = randomId('mod_');
    await repo.saveModeration({ id, kind: 'risk', refId: member.id, memberId: member.id, summary, reasons, confidence, status: 'pending', createdAt: this.iso() });
    member.risk = { ...member.risk, openItemId: id };
  }

  /** New accounts only: where they came from, cleaned. Never shared outside this site's database. */
  private noteSignupSource(site: Site, member: Member, raw: unknown) {
    const src = cleanSignupSource(raw, site.domains);
    if (src) member.signupSource = src;
  }

  private newMember(): Member {
    const now = this.iso();
    return {
      id: randomId('m_'), displayName: '', verifiedAt: now, profileComplete: false,
      birthYear: this.now().getUTCFullYear() - 30, gender: 'woman', seeking: ['man'], ageMin: 25, ageMax: 50,
      city: '', region: '', postal: '', lat: 0, lng: 0, about: '', fields: {}, status: 'active',
      tier: 'free', hideExplicit: true, createdAt: now, lastActiveAt: now,
    };
  }

  // Tokens are random and only their HMAC is stored, so a database leak does not hand out live sessions.
  private async sessionKey(site: Site, token: string) {
    return this.crypto(site).lookupHash('session:' + token);
  }

  private async startSession(site: Site, member: Member, isNew: boolean, meta: SignInMeta & { method: SignInMethod }) {
    const repo = await this.repo(site);
    if (member.status === 'suspended') {
      if (!isNew) {
        try { await this.logDevice(site, member, 'suspended_signin', meta); await repo.saveMember(member); }
        catch (e) { console.error('[device-log]', (e as Error).message); }
      }
      throw new RuleError('suspended', 'This account is suspended.', 403);
    }
    // Signing in within the 6 months brings a deleted account back, just as it was.
    let restored = false;
    if (member.status === 'deleted') {
      member = { ...member, status: 'active', deletedAt: undefined, deletedReason: undefined };
      await repo.saveMember(member);
      restored = true;
    }
    const token = site.slug + '.' + randomId();
    const remember = meta.remember !== false || meta.platform === 'ios' || meta.platform === 'android'; // the app is always a member's own phone
    const now = this.iso();
    await repo.saveSession({
      token: await this.sessionKey(site, token), memberId: member.id,
      expiresAt: new Date(this.now().getTime() + (remember ? MEMBER_SESSION_IDLE_MS : SHORT_SESSION_MS)).toISOString(),
      id: randomId('ses_'), createdAt: now, lastUsedAt: now, method: meta.method, device: deviceLabel(meta.platform, meta.userAgent), remember,
    });
    await this.trimSessions(repo, member.id);
    const day = reportDay(this.now());
    await repo.bumpDaily('sign_ins', day).catch(() => {});
    await repo.noteSignIn(member.id, day).catch(() => {});
    await repo.markActive(member.id, day).catch(() => {});
    this.changed();
    return { token, isNew: isNew || !member.profileComplete, ...(restored ? { restored: true } : {}) };
  }

  // Apple or Google. Links to an existing account with the same verified email, otherwise creates one.
  async signInWithProvider(site: Site, provider: 'apple' | 'google', idToken: string, meta: SignInMeta = {}) {
    if (!this.deps.idTokens) throw new RuleError('provider_off', 'That sign-in option is not available yet.', 400);
    if (meta.ip) await this.limit(`idp-ip:${meta.ip}`, 3600, 60, 'Too many sign-in attempts from this network. Try again later.');
    let claims: Awaited<ReturnType<IdTokenVerifier['verify']>>;
    try { claims = await this.deps.idTokens.verify(site, provider, idToken); }
    catch { throw new RuleError('provider_invalid', 'We could not confirm that sign-in. Please try again.', 401); }
    const repo = await this.repo(site);
    const crypto = this.crypto(site);
    const idHash = await crypto.lookupHash(`${provider}:${claims.sub}`);
    let member = await repo.findMemberByHash('identity', idHash);
    let isNew = false;
    if (!member && claims.email && claims.emailVerified) {
      const email = claims.email.trim().toLowerCase();
      member = await repo.findMemberByHash('email', await crypto.lookupHash(email));
      if (!member) {
        member = this.newMember();
        member.emailHash = await crypto.lookupHash(email);
        member.emailEnc = await crypto.encrypt(email);
        isNew = true;
      }
    }
    if (!member) { member = this.newMember(); isNew = true; } // Apple "hide my email" without a relay address
    if (isNew) this.noteSignupSource(site, member, meta.source);
    member.identityHashes = [...new Set([...(member.identityHashes ?? []), idHash])];
    if (isNew) await this.logDevice(site, member, 'signup', meta);
    await repo.saveMember(member);
    if (isNew) await this.blockNetworkSignup(site, repo, member, meta.ip);
    if (member.status !== 'suspended') await this.noteNetwork(site, repo, member, meta.ip);
    return this.startSession(site, member, isNew, { ...meta, method: provider });
  }

  // Soft delete: hidden from every member at once and never emailed again. The account is kept for
  // about 6 months (signing in again brings it back), then cleanup erases it with its photos and messages.
  async deleteAccount(ctx: MemberCtx, confirm: string) {
    if (confirm.trim().toUpperCase() !== 'DELETE') throw new RuleError('confirm', 'Type DELETE to confirm.');
    for (const sub of await ctx.repo.listSubscriptions(ctx.me.id)) {
      if (sub.status === 'active' || sub.status === 'past_due') {
        await this.deps.payments?.[sub.provider]?.cancel(ctx.site, sub.providerRef).catch(() => {});
        await ctx.repo.saveSubscription({ ...sub, status: 'cancelled', updatedAt: this.iso() });
      }
    }
    const at = this.iso();
    await ctx.repo.saveMember({ ...ctx.me, status: 'deleted', deletedAt: at, deletedReason: 'member' });
    await ctx.repo.deleteSessionsOf(ctx.me.id);
    this.changed();
    return { deleted: true, purgeAt: this.purgeAt(at) };
  }

  private purgeAt(deletedAt: string) {
    return new Date(Date.parse(deletedAt) + DELETED_RETENTION_DAYS * 86_400_000).toISOString();
  }

  private async eraseMember(site: Site, repo: SiteRepo, id: string) {
    for (const p of await repo.listPhotos(id)) if (p.blobKey) await this.deps.photos?.delete(site, p.blobKey).catch(() => {});
    await repo.deleteMember(id);
  }

  async favorite(ctx: MemberCtx, id: string, on: boolean) {
    this.requireComplete(ctx);
    await this.other(ctx, id);
    await ctx.repo.setFavorite({ fromId: ctx.me.id, toId: id, at: this.iso() }, on);
    this.changed();
    return { favorite: on };
  }

  async memberCtx(site: Site, token: string | null | undefined, platform: ClientPlatform): Promise<MemberCtx> {
    // Adult sites are web only: the iOS and Android apps never open them, whatever a build is pointed at.
    if (site.settings.mode === 'adult' && platform !== 'web') throw new RuleError('web_only', `${site.name} is only available on the web.`, 403);
    if (!token || !token.startsWith(site.slug + '.')) throw new RuleError('signed_out', 'Please sign in.', 401);
    const repo = await this.repo(site);
    const s = await repo.getSession(await this.sessionKey(site, token));
    if (!s || Date.parse(s.expiresAt) < this.now().getTime()) throw new RuleError('signed_out', 'Please sign in.', 401);
    const me = await repo.getMember(s.memberId);
    if (!me || me.status === 'deleted') throw new RuleError('signed_out', 'Please sign in.', 401);
    if (me.status === 'suspended') throw new RuleError('suspended', 'This account is suspended.', 403);
    // Stay signed in: each day the device is used pushes the end back to 90 days from now.
    if (s.remember !== false && this.now().getTime() - Date.parse(s.lastUsedAt ?? '1970-01-01') > SESSION_TOUCH_MS) {
      s.lastUsedAt = this.iso();
      s.expiresAt = new Date(this.now().getTime() + MEMBER_SESSION_IDLE_MS).toISOString();
      if (!s.id) s.id = randomId('ses_'); // sessions from before devices were listed
      await repo.saveSession(s).catch(() => {});
    }
    // touch activity at most once a minute, and note each day they use the site
    const today = reportDay(this.now());
    const newDay = reportDay(me.lastActiveAt) !== today;
    if (newDay || this.now().getTime() - Date.parse(me.lastActiveAt) > 60_000) {
      me.lastActiveAt = this.iso();
      await repo.saveMember(me);
      if (newDay) await repo.markActive(me.id, today).catch(() => {});
    }
    return { site, repo, me, platform };
  }

  async signOut(site: Site, token: string) {
    const repo = await this.repo(site);
    await repo.deleteSession(await this.sessionKey(site, token));
    this.changed();
  }

  // ---------------- Passwords, passkeys and signed-in devices ----------------

  private hasher(): PasswordHasher { return this.deps.passwords ?? (this.fallbackHasher ??= new Pbkdf2Hasher()); }
  private fallbackHasher?: PasswordHasher;
  private dummyHash?: Promise<string>; // checked when an email has no password, so both cases take as long

  private async trimSessions(repo: SiteRepo, memberId: string) {
    const all = await repo.listSessionsOf(memberId);
    if (all.length <= MAX_SESSIONS) return;
    const oldest = [...all].sort((a, b) => (a.lastUsedAt ?? a.createdAt ?? '').localeCompare(b.lastUsedAt ?? b.createdAt ?? '')).slice(0, all.length - MAX_SESSIONS);
    for (const x of oldest) await repo.deleteSession(x.token);
  }

  private async clearPasswordLock(repo: SiteRepo, memberId: string) {
    const pw = await repo.getCredential('pw_' + memberId).catch(() => null);
    if (pw && (pw.fails || pw.lockedUntil)) await repo.saveCredential({ ...pw, fails: 0, lockedUntil: undefined });
  }

  private async currentSession(ctx: MemberCtx, token: string): Promise<MemberSession> {
    const s = await ctx.repo.getSession(await this.sessionKey(ctx.site, token));
    if (!s || s.memberId !== ctx.me.id) throw new RuleError('signed_out', 'Please sign in.', 401);
    return s;
  }

  private isRecent(s: MemberSession) {
    const at = Math.max(Date.parse(s.createdAt ?? '') || 0, Date.parse(s.reauthAt ?? '') || 0);
    return this.now().getTime() - at < REAUTH_WINDOW_MS;
  }

  private async requireRecent(ctx: MemberCtx, token: string) {
    if (!this.isRecent(await this.currentSession(ctx, token))) {
      throw new RuleError('reauth_needed', "For your security, confirm it's you first. We'll send a code to your email.", 403);
    }
  }

  private async contactOf(site: Site, m: Member): Promise<{ channel: 'email' | 'phone'; target: string } | null> {
    const crypto = this.crypto(site);
    if (m.emailEnc) return { channel: 'email', target: await crypto.decrypt(m.emailEnc) };
    if (m.phoneEnc) return { channel: 'phone', target: await crypto.decrypt(m.phoneEnc) };
    return null;
  }

  private async securityNotice(ctx: Pick<MemberCtx, 'site' | 'repo' | 'me'>, change: SecurityChange) {
    if (!ctx.me.emailEnc || ctx.me.emailBouncedAt || !this.deps.notifier.sendSecurityNotice) return;
    try {
      const email = await this.crypto(ctx.site).decrypt(ctx.me.emailEnc);
      await this.deps.notifier.sendSecurityNotice({ site: ctx.site, email, change });
      await this.deps.control.logMail({ siteId: ctx.site.id, kind: 'notice', at: this.iso() }).catch(() => {});
    } catch (e) { console.error('[security-notice]', ctx.site.id, (e as Error).message); }
  }

  async security(ctx: MemberCtx, token: string): Promise<SecurityInfo> {
    const cur = await this.currentSession(ctx, token);
    const creds = await ctx.repo.listCredentials(ctx.me.id);
    const pw = creds.find((c) => c.kind === 'password');
    const sessions = (await ctx.repo.listSessionsOf(ctx.me.id)).filter((s) => Date.parse(s.expiresAt) > this.now().getTime());
    return {
      hasPassword: !!pw, passwordSetAt: pw?.createdAt,
      passkeysAvailable: !!this.deps.passkeys,
      passkeys: creds.filter((c) => c.kind === 'passkey' && c.passkey).map((c) => ({ id: c.id, name: c.passkey!.name, createdAt: c.createdAt, lastUsedAt: c.lastUsedAt })),
      devices: sessions
        .sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? ''))
        .map((s) => ({ id: s.id ?? '', device: s.device ?? 'Signed in before November 2026', method: s.method, createdAt: s.createdAt, lastUsedAt: s.lastUsedAt, current: s.token === cur.token })),
      recent: this.isRecent(cur),
    };
  }

  /** Sends a code to the member's own email (or phone) so they can confirm it's them before changing sign-in options. */
  async reauthStart(ctx: MemberCtx, meta: { ip?: string } = {}) {
    const contact = await this.contactOf(ctx.site, ctx.me);
    if (!contact) throw new RuleError('no_contact', 'This account has no email or phone to send a code to.');
    return this.startVerification(ctx.site, contact.channel, contact.target, meta);
  }

  /** Confirms it's them with that code, or with their current password. Lasts 30 minutes on this device. */
  async reauth(ctx: MemberCtx, token: string, input: { challengeId?: string; code?: string; password?: string }, meta: { ip?: string } = {}) {
    const s = await this.currentSession(ctx, token);
    if (input.password) {
      await this.checkPassword(ctx.site, ctx.repo, ctx.me.id, input.password, meta);
    } else {
      const c = await this.consumeChallenge(ctx.site, String(input.challengeId ?? ''), String(input.code ?? ''));
      const mine = c.channel === 'email' ? ctx.me.emailHash : ctx.me.phoneHash;
      if (!mine || c.targetHash !== mine) throw new RuleError('code_invalid', 'That code was not sent to this account.');
    }
    await ctx.repo.saveSession({ ...s, reauthAt: this.iso() });
    return { ok: true };
  }

  async setPassword(ctx: MemberCtx, token: string, password: string) {
    await this.requireRecent(ctx, token);
    const contact = await this.contactOf(ctx.site, ctx.me);
    checkPasswordStrength(password, { email: contact?.channel === 'email' ? contact.target : undefined, siteName: ctx.site.name });
    const id = 'pw_' + ctx.me.id;
    const had = await ctx.repo.getCredential(id);
    await ctx.repo.saveCredential({ id, memberId: ctx.me.id, kind: 'password', createdAt: this.iso(), hash: await this.hasher().hash(password), fails: 0 });
    // A new password signs out every other device, in case someone else knew the old one.
    if (had) await this.signOutOthers(ctx, token);
    await this.securityNotice(ctx, had ? 'password_changed' : 'password_set');
    this.changed();
    return this.security(ctx, token);
  }

  async removePassword(ctx: MemberCtx, token: string) {
    const id = 'pw_' + ctx.me.id;
    if (await ctx.repo.getCredential(id)) {
      await ctx.repo.deleteCredential(id);
      await this.securityNotice(ctx, 'password_removed');
      this.changed();
    }
    return this.security(ctx, token);
  }

  /** Checks a member's password, counting wrong tries. Same error for "no password" and "wrong password". */
  private async checkPassword(site: Site, repo: SiteRepo, memberId: string | null, password: string, meta: { ip?: string }) {
    const pw = memberId ? await repo.getCredential('pw_' + memberId) : null;
    const wrong = new RuleError('password_wrong', "That email and password don't match. You can sign in with an emailed code instead.", 401);
    if (pw?.lockedUntil && Date.parse(pw.lockedUntil) > this.now().getTime()) {
      const mins = Math.max(1, Math.ceil((Date.parse(pw.lockedUntil) - this.now().getTime()) / 60_000));
      throw new RuleError('password_locked', `Too many wrong passwords. Sign in with an emailed code, or try your password again in ${mins} minute${mins === 1 ? '' : 's'}.`, 429);
    }
    if (!pw?.hash) {
      this.dummyHash ??= this.hasher().hash(randomId());
      await this.hasher().verify(await this.dummyHash, password).catch(() => false); // same time either way, so the form doesn't reveal who has a password
      throw wrong;
    }
    if (!(await this.hasher().verify(pw.hash, password))) {
      const fails = (pw.fails ?? 0) + 1;
      const lock = passwordLockMs(fails);
      await repo.saveCredential({ ...pw, fails, lockedUntil: lock ? new Date(this.now().getTime() + lock).toISOString() : pw.lockedUntil });
      if (lock && fails % PASSWORD_LOCK_AFTER === 0) console.warn('[password] locked after wrong tries', site.id, `${Math.round(lock / 60_000)} min`);
      throw wrong;
    }
    await repo.saveCredential({ ...pw, fails: 0, lockedUntil: undefined, lastUsedAt: this.iso() });
  }

  async signInWithPassword(site: Site, rawEmail: string, password: string, meta: SignInMeta = {}) {
    const email = normalizeTarget('email', rawEmail);
    const crypto = this.crypto(site);
    const emailHash = await crypto.lookupHash(email);
    if (meta.ip) await this.limit(`pw-ip:${meta.ip}`, 3600, 60, 'Too many sign-in attempts from this network. Try again later.');
    await this.limit(`pw:${site.id}:${emailHash}`, 3600, 20, 'Too many tries for this email. Sign in with an emailed code instead.');
    if (!password) throw new RuleError('password_wrong', 'Enter your password.', 400);
    const repo = await this.repo(site);
    const member = await repo.findMemberByHash('email', emailHash);
    await this.checkPassword(site, repo, member?.id ?? null, password, meta);
    if (member!.status !== 'suspended') await this.noteNetwork(site, repo, member!, meta.ip);
    return this.startSession(site, member!, false, { ...meta, method: 'password' });
  }

  // Passkey challenges are signed and short-lived instead of stored; each can be used once.
  private async passkeyTicket(site: Site, challenge: string, purpose: 'reg' | 'auth', memberId = '') {
    const exp = this.now().getTime() + 5 * 60_000;
    const body = `${purpose}.${exp}.${memberId}.${challenge}`;
    return `${body}.${await hmacHex(await this.keys.siteKey(site.id), 'passkey:' + body)}`;
  }
  private async openTicket(site: Site, ticket: string, purpose: 'reg' | 'auth', memberId = '') {
    const parts = String(ticket ?? '').split('.');
    const bad = new RuleError('passkey_expired', 'That took too long. Please try again.', 400);
    if (parts.length !== 5) throw bad;
    const [p, exp, mid, challenge, sig] = parts;
    const body = `${p}.${exp}.${mid}.${challenge}`;
    if (sig !== (await hmacHex(await this.keys.siteKey(site.id), 'passkey:' + body))) throw bad;
    if (p !== purpose || mid !== memberId || Number(exp) < this.now().getTime()) throw bad;
    if ((await this.deps.control.hit(`passkey-used:${site.id}:${challenge}`, 600, this.iso())) > 1) throw bad;
    return challenge;
  }
  private passkeysOn() {
    if (!this.deps.passkeys) throw new RuleError('passkeys_off', 'Passkeys are not available here yet.', 400);
    return this.deps.passkeys;
  }

  async passkeyRegisterStart(ctx: MemberCtx, token: string) {
    const pk = this.passkeysOn();
    await this.requireRecent(ctx, token);
    const existing = (await ctx.repo.listCredentials(ctx.me.id)).filter((c) => c.passkey);
    const contact = await this.contactOf(ctx.site, ctx.me);
    const { options, challenge } = await pk.registrationOptions(ctx.site, {
      userId: ctx.me.id,
      userName: contact?.target ?? (ctx.me.displayName || 'member'),
      exclude: existing.map((c) => ({ id: c.passkey!.credentialId, transports: c.passkey!.transports })),
    });
    return { options, ticket: await this.passkeyTicket(ctx.site, challenge, 'reg', ctx.me.id) };
  }

  async passkeyRegisterFinish(ctx: MemberCtx, token: string, ticket: string, response: unknown, name?: string) {
    const pk = this.passkeysOn();
    await this.requireRecent(ctx, token);
    const challenge = await this.openTicket(ctx.site, ticket, 'reg', ctx.me.id);
    let v: Awaited<ReturnType<PasskeyVerifier['verifyRegistration']>>;
    try { v = await pk.verifyRegistration(ctx.site, response, challenge); }
    catch { throw new RuleError('passkey_failed', "We couldn't save that passkey. Please try again.", 400); }
    const label = (name ?? '').trim().slice(0, 40) || 'Passkey';
    const cred: MemberCredential = {
      id: 'pk_' + v.credentialId, memberId: ctx.me.id, kind: 'passkey', createdAt: this.iso(),
      passkey: { credentialId: v.credentialId, publicKey: v.publicKey, counter: v.counter, transports: v.transports, name: label, backedUp: v.backedUp },
    };
    const clash = await ctx.repo.getCredential(cred.id);
    if (clash && clash.memberId !== ctx.me.id) throw new RuleError('passkey_failed', "We couldn't save that passkey. Please try again.", 400);
    await ctx.repo.saveCredential(cred);
    await this.securityNotice(ctx, 'passkey_added');
    this.changed();
    return this.security(ctx, token);
  }

  async removePasskey(ctx: MemberCtx, token: string, id: string) {
    const c = await ctx.repo.getCredential(id);
    if (c && c.memberId === ctx.me.id && c.kind === 'passkey') {
      await ctx.repo.deleteCredential(id);
      await this.securityNotice(ctx, 'passkey_removed');
      this.changed();
    }
    return this.security(ctx, token);
  }

  async passkeySignInStart(site: Site, meta: { ip?: string } = {}) {
    const pk = this.passkeysOn();
    if (meta.ip) await this.limit(`passkey-ip:${meta.ip}`, 3600, 120, 'Too many sign-in attempts from this network. Try again later.');
    const { options, challenge } = await pk.authenticationOptions(site);
    return { options, ticket: await this.passkeyTicket(site, challenge, 'auth') };
  }

  async signInWithPasskey(site: Site, ticket: string, response: unknown, meta: SignInMeta = {}) {
    const pk = this.passkeysOn();
    const challenge = await this.openTicket(site, ticket, 'auth');
    const credId = typeof (response as { id?: unknown })?.id === 'string' ? (response as { id: string }).id : '';
    const repo = await this.repo(site);
    const cred = credId ? await repo.getCredential('pk_' + credId) : null;
    const unknown = new RuleError('passkey_unknown', "We don't recognise that passkey here. Sign in with an emailed code, then add a passkey in Settings.", 401);
    if (!cred?.passkey) throw unknown;
    let v: { newCounter: number };
    try { v = await pk.verifyAuthentication(site, response, challenge, cred.passkey); }
    catch { throw new RuleError('passkey_failed', "That passkey didn't work. Try again, or sign in with an emailed code.", 401); }
    await repo.saveCredential({ ...cred, lastUsedAt: this.iso(), passkey: { ...cred.passkey, counter: v.newCounter } });
    const member = await repo.getMember(cred.memberId);
    if (!member) throw unknown;
    if (member.status !== 'suspended') await this.noteNetwork(site, repo, member, meta.ip);
    return this.startSession(site, member, false, { ...meta, method: 'passkey' });
  }

  async signOutDevice(ctx: MemberCtx, token: string, id: string) {
    const cur = await this.currentSession(ctx, token);
    for (const s of await ctx.repo.listSessionsOf(ctx.me.id)) if (s.id === id && s.token !== cur.token) await ctx.repo.deleteSession(s.token);
    this.changed();
    return this.security(ctx, token);
  }

  async signOutOthers(ctx: MemberCtx, token: string) {
    const cur = await this.currentSession(ctx, token);
    for (const s of await ctx.repo.listSessionsOf(ctx.me.id)) if (s.token !== cur.token) await ctx.repo.deleteSession(s.token);
    this.changed();
    return this.security(ctx, token);
  }

  /** Signs out every device, this one too. */
  async signOutEverywhere(ctx: MemberCtx) {
    await ctx.repo.deleteSessionsOf(ctx.me.id);
    this.changed();
    return { ok: true };
  }

  private requireComplete(ctx: MemberCtx) {
    if (!ctx.me.profileComplete) throw new RuleError('profile_incomplete', 'Finish your profile first.', 403);
    // Something required is missing or no longer valid (e.g. About me too short, a new required question): the app
    // shows the "Quick update" screen; this stops older app versions and direct calls from skipping it.
    const gaps = requiredGaps(ctx.site, ctx.me).filter((i) => !i.partner);
    if (gaps.length) throw new RuleError('profile_update_needed', `Please update your profile first: ${gaps.map((i) => i.label).join(', ')}.`, 403);
  }

  // ---------------- Views ----------------

  private photoView(ctx: MemberCtx, p: Photo, opts: { owner: boolean; unlocked?: boolean }): PhotoView {
    const base: PhotoView = { id: p.id, kind: p.kind, rating: p.rating, status: p.status };
    if (!opts.owner && p.kind === 'private' && !opts.unlocked) return { ...base, placeholder: 'locked' };
    // The owner sees their own photos as they are (nude ones still never in the apps).
    const vis = opts.owner
      ? photoVisibleTo({ rating: p.rating, platform: ctx.platform, viewerHidesExplicit: false })
      : photoVisibleTo({ rating: p.rating, platform: ctx.platform, viewerHidesExplicit: ctx.me.hideExplicit, kind: p.kind });
    // Blurred: only the tiny pre-blurred copy goes out; the real file comes from revealPhoto after a tap.
    if (vis === 'blurred') return { ...base, blurred: true, ...(p.blur ? { url: p.blur } : { tone: p.tone }) };
    if (vis !== 'show') return { ...base, placeholder: vis };
    return { ...base, url: this.fileUrl(ctx.site, p), tone: p.tone };
  }

  private fileUrl(site: Site, p: Photo): string | undefined {
    if (p.blobKey) return this.deps.photos?.readUrl(site, p.blobKey);
    return p.url;
  }

  private visibleToOthers(site: Site, p: Photo) {
    if (p.status === 'rejected') return false;
    // Explicit photos are always reviewed before anyone else sees them, whatever the site's setting.
    if (p.rating === 'explicit' && p.status !== 'approved') return false;
    if (p.status === 'pending' && site.settings.photoModeration === 'pre') return false;
    if (p.status === 'pending' && p.aiFlags?.length) return false; // contact info found: held for a person to look at
    return true;
  }

  private headline(site: Site, m: Member): string {
    const firstLine = m.about.split(/(?<=[.!?])\s/)[0] ?? '';
    return firstLine.length > 70 ? firstLine.slice(0, 67) + '…' : firstLine;
  }

  private async cards(ctx: MemberCtx, members: Member[]): Promise<MemberCard[]> {
    if (!members.length) return [];
    const photos = await ctx.repo.listPhotosFor(members.map((m) => m.id));
    const liked = new Set((await ctx.repo.listLikesFrom(ctx.me.id)).map((l) => l.toId));
    const now = this.now();
    return members.map((m) => {
      const mine = photos.filter((p) => p.memberId === m.id && this.visibleToOthers(ctx.site, p));
      const main = mine.find((p) => p.kind === 'main');
      return {
        id: m.id, displayName: m.displayName, age: ageFromBirthYear(m.birthYear, now), city: m.city, region: m.region,
        country: m.country || 'US', place: placeLabel(m),
        miles: ctx.me.lat || ctx.me.lng ? Math.round(milesBetween(ctx.me, m)) : null,
        online: now.getTime() - Date.parse(m.lastActiveAt) < ONLINE_WINDOW_MS,
        photoCount: mine.filter((p) => p.kind !== 'private').length,
        mainPhoto: main ? this.photoView(ctx, main, { owner: false }) : undefined,
        headline: this.headline(ctx.site, m),
        likedByMe: liked.has(m.id),
        isNew: now.getTime() - Date.parse(m.createdAt) < ctx.site.settings.discover.newMemberDays * 86_400_000,
        vip: this.tierOf(m) === 'vip',
        idVerified: isIdVerified(ctx.site, m),
        ...(isCouple(m) ? { couple: {
          mix: coupleMix(m.gender, m.partner!.gender), genders: [m.gender, m.partner!.gender] as [Gender, Gender],
          ages: [ageFromBirthYear(m.birthYear, now), ageFromBirthYear(m.partner!.birthYear, now)] as [number, number],
        } } : {}),
      };
    });
  }

  private async card(ctx: MemberCtx, m: Member) { return (await this.cards(ctx, [m]))[0]; }

  private async blockedIds(ctx: MemberCtx): Promise<Set<string>> {
    const blocks = await ctx.repo.listBlocksInvolving(ctx.me.id);
    return new Set(blocks.map((b) => (b.blockerId === ctx.me.id ? b.blockedId : b.blockerId)));
  }

  private async other(ctx: MemberCtx, id: string): Promise<Member> {
    const m = await ctx.repo.getMember(id);
    if (!m || m.status !== 'active' || !m.profileComplete || m.id === ctx.me.id) throw new RuleError('not_found', 'Member not found.', 404);
    const blocked = await ctx.repo.listBlocksInvolving(ctx.me.id);
    if (blocked.some((b) => b.blockerId === id && b.blockedId === ctx.me.id)) throw new RuleError('not_found', 'Member not found.', 404);
    return m;
  }

  // ---------------- My profile and photos ----------------

  async myProfile(ctx: MemberCtx): Promise<MyProfile> {
    // network and risk are for admins only; showing them would tell a scammer what gave them away
    const { emailHash, emailEnc, phoneHash, phoneEnc, network, risk, idCheck, watch, ...rest } = ctx.me;
    const crypto = this.crypto(ctx.site);
    const contactRaw = emailEnc ? await crypto.decrypt(emailEnc) : phoneEnc ? await crypto.decrypt(phoneEnc) : '';
    const photos = await ctx.repo.listPhotos(ctx.me.id);
    return {
      member: {
        ...rest, contact: contactRaw ? maskTarget(emailEnc ? 'email' : 'phone', contactRaw) : '',
        unitsResolved: this.units(ctx),
      },
      perms: this.perms(ctx), paywallEnabled: ctx.site.settings.membership.paywallEnabled,
      subscription: await this.currentSub(ctx),
      photos: photos.map((p) => this.photoView(ctx, p, { owner: true })),
      limits: PHOTO_LIMITS,
      completion: profileCompletion(ctx.site, ctx.me, { hasMainPhoto: photos.some((p) => p.kind === 'main' && p.status !== 'rejected') }),
      ...(idSettings(ctx.site).enabled ? { idCheck: idCheckView(ctx.site, { idCheck, tier: this.tierOf(ctx.me) }) } : {}),
      ...await (async () => { const n = (await ctx.repo.listFeedback(ctx.me.id)).filter((f) => f.memberUnread).length; return n ? { feedbackReplies: n } : {}; })(),
    };
  }

  // ---------------- Feedback to the site's team (feedback.ts) ----------------

  /** My feedback, newest first. Opening the page marks the team's replies as read. */
  async myFeedback(ctx: MemberCtx): Promise<FeedbackView[]> {
    const list = await ctx.repo.listFeedback(ctx.me.id);
    const views = list.map(feedbackView);
    for (const f of list) if (f.memberUnread) await ctx.repo.saveFeedback({ ...f, memberUnread: false });
    return views;
  }

  /**
   * New feedback, or a follow-up on one of mine (feedbackId). Never blocked for its content: the chat checks and
   * taught words only flag the note for the admin. Ten notes a day at most.
   */
  async sendFeedback(ctx: MemberCtx, input: { topic?: string; body?: string; feedbackId?: string }): Promise<FeedbackView[]> {
    const body = String(input.body ?? '').trim();
    if (body.length < FEEDBACK_MIN) throw new RuleError('too_short', 'Tell us a little more first.');
    if (body.length > FEEDBACK_MAX) throw new RuleError('too_long', `Please keep it under ${FEEDBACK_MAX.toLocaleString('en-US')} characters.`);
    let f: Feedback | null = null;
    if (input.feedbackId) {
      f = await ctx.repo.getFeedback(String(input.feedbackId));
      if (!f || f.memberId !== ctx.me.id) throw new RuleError('not_found', 'That conversation is gone.', 404);
    } else if (!isFeedbackTopic(input.topic)) throw new RuleError('bad_topic', 'Pick what it is about.');
    await this.limit(`feedback:${ctx.site.id}:${ctx.me.id}`, 86_400, FEEDBACK_PER_DAY, 'You’ve sent a lot of feedback today. Please try again tomorrow.');
    const hits = chatContentHits(ctx.site, body).map((h) => h.label);
    for (const t of await this.taughtHits(ctx.site, ctx.repo, body)) hits.push(`taught: ${t.issues.map(issueLabel).join(', ')}`);
    const now = this.iso();
    const note = { id: randomId('fbn_'), from: 'member' as const, body, at: now, ...(hits.length ? { flags: [...new Set(hits)] } : {}) };
    const saved: Feedback = f
      ? { ...f, notes: [...f.notes, note].slice(-100), status: 'open', updatedAt: now, teamUnread: true }
      : { id: randomId('fb_'), memberId: ctx.me.id, topic: input.topic as FeedbackTopic, status: 'open', createdAt: now, updatedAt: now, notes: [note], teamUnread: true, platform: ctx.platform };
    await ctx.repo.saveFeedback(saved);
    this.changed();
    return this.myFeedback(ctx);
  }

  async updateProfile(ctx: MemberCtx, patch: ProfilePatch): Promise<MyProfile> {
    const m = ctx.me;
    const wasComplete = m.profileComplete;
    const year = this.now().getUTCFullYear();
    // Display name and birth year are set once (sign-up, or first sign-in for imported members). After that only an
    // admin can change them, so nobody can reinvent themselves to dodge reports or blocks. Re-sending the same value is fine.
    const locked = m.profileComplete;
    // My profile sends every answer on each save. Something stored that today's rules wouldn't accept (a long name from
    // the old site, a choice an admin removed) must not stop the member changing something else, so what they didn't
    // change is not checked again.
    if (patch.displayName !== undefined && !(m.displayName && patch.displayName === m.displayName)) {
      const n = checkDisplayName(patch.displayName);
      if (locked && m.displayName && n !== m.displayName) throw new RuleError('name_locked', "Your display name can't be changed once it's set. If it's wrong, the site's team can fix it for you.");
      m.displayName = n;
    }
    if (patch.birthYear !== undefined) {
      checkBirthYear(patch.birthYear, year);
      if (locked && m.birthYear && patch.birthYear !== m.birthYear) throw new RuleError('birth_locked', "Your birth year can't be changed once it's set. If it's wrong, the site's team can fix it for you.");
      m.birthYear = patch.birthYear;
    }
    if (patch.gender) {
      if (!isGender(patch.gender)) throw new RuleError('bad_gender', 'Choose one of the listed options.');
      m.gender = patch.gender;
    }
    if (patch.seeking) {
      if (!patch.seeking.length && !couplesOn(ctx.site)) throw new RuleError('bad_seeking', 'Choose who you want to meet.');
      if (!patch.seeking.every(isGender)) throw new RuleError('bad_seeking', 'Choose from the listed options.');
      m.seeking = [...new Set(patch.seeking)];
    }
    if (patch.kind !== undefined || patch.partner !== undefined || patch.seekingCouples !== undefined) this.applyCouple(ctx, m, patch, year);
    if (patch.ageMin !== undefined) m.ageMin = Math.max(18, patch.ageMin);
    if (patch.ageMax !== undefined) m.ageMax = Math.min(99, patch.ageMax);
    if (m.ageMin > m.ageMax) [m.ageMin, m.ageMax] = [m.ageMax, m.ageMin];
    if (patch.location || (patch.postal !== undefined && patch.postal.trim() !== m.postal)) {
      const place = await this.resolveLocation(patch.location ?? { country: 'US', postal: patch.postal });
      const first = !m.country && !m.city;
      if (!first && (m.lat || m.lng) && (place.country !== (m.country || 'US') || milesBetween(m, place) > 10)) m.locationLog = noteLocationChange(m, this.now());
      Object.assign(m, { country: place.country, postal: place.postal ?? '', lat: place.lat, lng: place.lng, city: place.name, region: place.region });
      if (first && !m.units && !patch.units) m.units = unitsForCountry(place.country);
    }
    if (patch.strict) {
      const cur = { ...DEFAULT_STRICT, ...m.strict };
      for (const k of ['seeking', 'age', 'distance'] as const) if (typeof patch.strict[k] === 'boolean') cur[k] = patch.strict[k]!;
      m.strict = cur;
    }
    if (typeof patch.showEvents === 'boolean') m.showEvents = patch.showEvents;
    if (typeof patch.showIncome === 'boolean') m.showIncome = patch.showIncome;
    if (typeof patch.showEveryone === 'boolean') m.showEveryone = patch.showEveryone;
    if (typeof patch.hideFromDating === 'boolean') { if (patch.hideFromDating) m.hideFromDating = true; else delete m.hideFromDating; }
    if (typeof patch.hideFromGroups === 'boolean') { if (patch.hideFromGroups) m.hideFromGroups = true; else delete m.hideFromGroups; }
    if (patch.hiddenPrefs) {
      const cur = { ...m.hiddenPrefs };
      for (const k of ['seeking', 'ages'] as const) if (typeof patch.hiddenPrefs[k] === 'boolean') cur[k] = patch.hiddenPrefs[k];
      m.hiddenPrefs = cur;
    }
    if (patch.notify) {
      const cur = { ...DEFAULT_NOTIFY, ...m.notify };
      for (const k of Object.keys(DEFAULT_NOTIFY) as (keyof NotifyPrefs)[]) if (typeof patch.notify[k] === 'boolean') cur[k] = patch.notify[k]!;
      m.notify = cur;
    }
    if (patch.maxMiles !== undefined) m.maxMiles = patch.maxMiles === null ? null : Math.min(500, Math.max(5, Math.round(patch.maxMiles)));
    if (patch.about !== undefined) {
      if (patch.about.length > ABOUT_MAX) throw new RuleError('about_long', `Keep it under ${ABOUT_MAX} characters.`);
      const about = patch.about.trim();
      if (about.length < ABOUT_MIN) throw new RuleError('about_short', `Write at least ${ABOUT_MIN} characters in About me so people know a little about you.`);
      m.about = about;
      if (m.profileComplete && m.about) await this.flagProfileText(ctx, m.about);
    }
    const nicheCheck = patch.about !== undefined || patch.fields !== undefined || patch.gender !== undefined;
    if (patch.fields) {
      for (const [key, raw] of Object.entries(patch.fields)) {
        if (raw === undefined || raw === null) { delete m.fields[key]; continue; } // a cleared answer
        if (sameAnswer(raw, m.fields[key])) continue; // not changed, even if the question or choice is gone now
        const def = ctx.site.fields.find((f) => f.key === key);
        if (!def) throw new RuleError('bad_field', `Unknown field ${key}.`);
        const value = changedAnswer(def, raw, m.fields[key]);
        validateField(def, value);
        // Short answers (favorite games, details) can't hold contact details or gamer tags: refused, not queued,
        // so nothing leaks while it waits. About me is longer and goes to the moderation queue instead.
        if (def.type === 'text' && findContactInfo(value as string).length) {
          throw new RuleError('contact_in_field', `Please keep contact details, gamer tags and usernames out of ${def.label}. You can share them in messages once you both choose to.`);
        }
        m.fields[key] = value;
      }
    }
    if (patch.hideExplicit !== undefined) {
      // Turning blurring off is the member's own deliberate choice to see suggestive and nude private photos: keep when.
      if (m.hideExplicit && !patch.hideExplicit) m.unblurredAt = this.iso();
      m.hideExplicit = patch.hideExplicit;
    }
    if (patch.emailNews !== undefined) m.marketingOptOutAt = patch.emailNews ? undefined : (m.marketingOptOutAt ?? this.iso());
    if (patch.units === 'imperial' || patch.units === 'metric') m.units = patch.units;
    if (patch.languages !== undefined) m.languages = checkLanguages(patch.languages);

    if (!m.profileComplete) {
      const missing = ctx.site.fields.filter((f) => f.required && (m.fields[f.key] === undefined || m.fields[f.key] === ''));
      const partnerMissing = isCouple(m) && ctx.site.fields.some((f) => f.required && f.perPerson && (m.partner!.fields[f.key] === undefined || m.partner!.fields[f.key] === ''));
      const seeksSomeone = m.seeking.length > 0 || (couplesOn(ctx.site) && !!m.seekingCouples?.length);
      if (m.displayName && m.city && !missing.length && !partnerMissing && seeksSomeone && (m.kind !== 'couple' || isCouple(m))) m.profileComplete = true;
    }
    // Sign-up sets the country after the first sign-in, so compare again whenever it or the profile text changes.
    // A changed height (or gender, which sets the height records it is compared with) is checked too.
    if (patch.location || patch.postal !== undefined || patch.about !== undefined || patch.displayName !== undefined
      || patch.fields?.height !== undefined || patch.gender !== undefined || patch.partner !== undefined) await this.checkRisk(ctx.site, ctx.repo, m);
    await ctx.repo.saveMember(m);
    if (nicheCheck && m.profileComplete) await this.nicheCheckMember(ctx.site, ctx.repo, m, { ai: patch.about !== undefined });
    if (m.profileComplete && (patch.about !== undefined || patch.displayName !== undefined)) await this.taughtCheckMember(ctx.site, ctx.repo, m);
    // A new member just finished sign-up (imported members coming back don't count).
    if (!wasComplete && m.profileComplete && !m.imported) { this.countSignupOnServer(ctx.site); this.countRedditSignupOnServer(ctx.site); }
    this.changed();
    return this.myProfile(ctx);
  }

  /** Single or couple, the second person's details, and which couples they want to meet. Couple sites only. */
  private applyCouple(ctx: MemberCtx, m: Member, patch: ProfilePatch, year: number) {
    if (!couplesOn(ctx.site)) throw new RuleError('no_couples', 'This site has no couple profiles.');
    if (patch.kind !== undefined) {
      if (patch.kind !== 'single' && patch.kind !== 'couple') throw new RuleError('bad_kind', 'Choose single or couple.');
      m.kind = patch.kind;
      if (patch.kind === 'single') delete m.partner;
    }
    if (patch.partner !== undefined) {
      if (m.kind !== 'couple') throw new RuleError('bad_kind', 'Only couples have a partner on their profile.');
      const cur: Partial<Partner> = { fields: {}, ...m.partner };
      const p = patch.partner;
      if (p.name !== undefined && p.name !== cur.name) {
        const n = String(p.name).trim();
        if (n.length > NAME_MAX) throw new RuleError('bad_name', `Keep names under ${NAME_MAX} characters.`);
        if (/\d{3,}|@|#\d|https?:/i.test(n) || findContactInfo(n).length) throw new RuleError('bad_name', 'Names cannot contain contact details.');
        cur.name = n || undefined;
      }
      if (p.gender !== undefined) {
        if (!isGender(p.gender)) throw new RuleError('bad_gender', 'Choose one of the listed options.');
        cur.gender = p.gender;
      }
      if (p.birthYear !== undefined) {
        if (m.profileComplete && m.partner?.birthYear && p.birthYear !== m.partner.birthYear) {
          throw new RuleError('birth_locked', "Your partner's birth year can't be changed once it's set. If it's wrong, the site's team can fix it for you.");
        }
        // Both people on a couple account must be adults.
        if (year - p.birthYear < 18) throw new RuleError('too_young', 'Both partners must be 18 or older.');
        if (year - p.birthYear > 100) throw new RuleError('bad_age', "Check your partner's birth year.");
        cur.birthYear = p.birthYear;
      }
      for (const [key, value] of Object.entries(p.fields ?? {})) {
        if (value === undefined || value === null) { delete cur.fields![key]; continue; } // a cleared answer
        if (sameAnswer(value, cur.fields?.[key])) continue; // not changed
        const def = ctx.site.fields.find((f) => f.key === key && f.perPerson);
        if (!def) throw new RuleError('bad_field', `Unknown field ${key}.`);
        const next = changedAnswer(def, value, cur.fields?.[key]);
        validateField(def, next);
        cur.fields![key] = next;
      }
      if (!cur.gender || !cur.birthYear) throw new RuleError('bad_partner', "Add your partner's gender and birth year.");
      m.partner = cur as Partner;
    }
    if (patch.seekingCouples !== undefined) {
      if (!Array.isArray(patch.seekingCouples) || !patch.seekingCouples.every(isCoupleMix)) throw new RuleError('bad_seeking', 'Choose from the listed options.');
      m.seekingCouples = [...new Set(patch.seekingCouples)];
    }
    if (m.kind === 'couple' && !m.partner) throw new RuleError('bad_partner', "Add your partner's gender and birth year.");
    if (!m.seeking.length && !m.seekingCouples?.length) throw new RuleError('bad_seeking', 'Choose who you want to meet.');
  }

  private async flagProfileText(ctx: MemberCtx, text: string) {
    const screen = screenMessage({ body: text, site: ctx.site, isNewConversation: false, recentFromSender: [], now: this.now() });
    const reasons = [...screen.reasons];
    if (screen.flags.includes('contact_info')) reasons.push('contact info in profile');
    if (reasons.length) {
      await ctx.repo.saveModeration({
        id: randomId('mod_'), kind: 'profile', refId: ctx.me.id, memberId: ctx.me.id,
        summary: text.slice(0, 280), reasons, status: 'pending', createdAt: this.iso(),
      });
    }
  }

  async addPhoto(ctx: MemberCtx, input: { kind: PhotoKind; rating?: PhotoRating; url?: string; tone?: [string, string]; file?: { data: Uint8Array; contentType: string }; consent?: boolean; /** picture fingerprint from the API */ fingerprint?: string; /** id of the photo this one takes the place of */ replaces?: string }) {
    const marked = input.rating ?? 'safe';
    let rating = marked;
    const all = await ctx.repo.listPhotos(ctx.me.id);
    // Replacing a public or private photo: its spot counts as free. A new main photo has its own rule below.
    const old = input.replaces && input.kind !== 'main' ? all.find((p) => p.id === input.replaces) : undefined;
    if (input.replaces && input.kind !== 'main' && old?.kind !== input.kind) throw new RuleError('not_found', 'Photo not found.', 404);
    const existing = all.filter((p) => p !== old);
    // Nudity is never public: a photo marked (or found) nude goes to the private photos instead, where the site allows them.
    let kind = input.kind;
    let moved = false;
    const toPrivate = () => {
      if (existing.filter((p) => p.kind === 'private').length >= PHOTO_LIMITS.private) {
        throw new RuleError('photo_limit', `This photo is rated nude, so it can only be a private photo, and your ${PHOTO_LIMITS.private} private photos are full. Delete one to add it.`);
      }
      kind = 'private'; moved = true;
    };
    if (marked === 'explicit' && kind !== 'private' && ctx.site.settings.explicitPhotosAllowed) toPrivate();
    checkPhotoAllowed(ctx.site, kind, rating, existing);
    const consent = this.photoConsent(ctx, input.consent);
    const id = randomId('ph_');
    let blobKey: string | undefined;
    let ai: PhotoCheck | null = null;
    let aiNote: string | undefined;
    if (input.file) {
      if (!this.deps.photos) throw new RuleError('no_storage', 'Photo storage is not configured.', 500);
      if (input.file.data.byteLength > PHOTO_MAX_BYTES) throw new RuleError('too_big', 'Photos can be up to 10 MB.', 413);
      // WhatBox AI looks at the photo before it is stored, so a refused photo is never kept.
      if (this.deps.photoChecker && aiPhotoCheckOn(ctx.site)) {
        try {
          // DateALittle: also whether the person looks like a little person (main and public photos only)
          ai = await this.deps.photoChecker.check(ctx.site, input.file.data,
            statureCheckOn(ctx.site) && kind !== 'private' ? ['adult', 'contact', 'pro', 'stature'] : undefined);
          await this.deps.control.recordUsage(ctx.site.id, 'ai_photo', 1, this.iso()).catch(() => {});
        } catch {
          aiNote = 'WhatBox AI check unavailable'; // people still review it
        }
        if (ai && RATING_RANK[ai.rating] > RATING_RANK[rating]) {
          if (ai.rating === 'explicit' && !ctx.site.settings.explicitPhotosAllowed) {
            throw new RuleError('ai_explicit', `This photo looks like it shows nudity, and ${ctx.site.name} does not allow nude photos. Try a different photo.`);
          }
          if (ai.rating === 'explicit' && kind !== 'private') toPrivate();
          rating = ai.rating;
        }
      }
      blobKey = `${ctx.me.id}/${id}`;
      await this.deps.photos.put(ctx.site, blobKey, input.file.data, input.file.contentType);
      await this.deps.control.recordUsage(ctx.site.id, 'storage_mb', Math.max(1, Math.ceil(input.file.data.byteLength / 1_048_576)), this.iso()).catch(() => {});
    } else if (this.deps.photos && input.url) {
      throw new RuleError('upload_required', 'Upload the photo file.', 400);
    }
    if (kind === 'main') {
      const oldMain = existing.find((p) => p.kind === 'main');
      if (oldMain) {
        if (existing.filter((p) => p.kind === 'public').length >= PHOTO_LIMITS.public) {
          await ctx.repo.deletePhoto(oldMain.id);
          await this.closePhotoItems(ctx.repo, oldMain.id);
        }
        else await ctx.repo.savePhoto({ ...oldMain, kind: 'public', sort: Date.now() });
      }
    }
    const aiFlags = ai ? aiFlagsFor(ctx.site, ai) : [];
    // Passed WhatBox AI: checked (not an outage), no contact info, and not adult content (suggestive is fine
    // only on adult sites; explicit always waits for a person). These go live without the queue.
    const passed = !!ai && passesAi(ctx.site, rating, aiFlags);
    // Suggestive and nude private photos are blurred for viewers until tapped: keep the tiny blurred copy ready.
    const blur = blobKey && kind === 'private' && rating !== 'safe'
      ? await this.deps.photos?.blurred?.(ctx.site, blobKey).catch(() => null) : null;
    const photo: Photo = {
      id, memberId: ctx.me.id, kind, rating, status: passed ? 'approved' : 'pending',
      ...(blur ? { blur } : {}), ...(moved ? { movedPrivate: this.iso() } : {}),
      url: blobKey ? undefined : input.url, blobKey, tone: input.tone, sort: old && !moved ? old.sort : Date.now(), createdAt: this.iso(),
      ...(consent ? { consent } : {}),
      ...(ai ? { aiRating: ai.rating } : {}), ...(aiFlags.length ? { aiFlags } : {}),
      ...(ai?.pro ? { aiPro: ai.pro } : {}),
      ...(ai?.stature && kind !== 'private' ? { aiStature: ai.stature } : {}),
      ...(input.fingerprint && /^[0-9a-f]{16}$/.test(input.fingerprint) ? { fingerprint: input.fingerprint } : {}),
    };
    await ctx.repo.savePhoto(photo);
    const reasons = ['new upload', ...aiFlags];
    if (moved) reasons.push(`rated nude, so moved from ${input.kind} to private`);
    if (ai && ai.rating !== marked) reasons.push(`WhatBox AI rated it ${ai.rating}`);
    if (aiNote) reasons.push(aiNote);
    if (passed) reasons.push('passed WhatBox AI');
    if (ai?.pro && ai.pro.score >= PRO_PHOTO_SCORE) reasons.push('looks professionally shot');
    // Passed photos are recorded as already approved, so admins can still find and remove them later.
    await ctx.repo.saveModeration({
      id: randomId('mod_'), kind: 'photo', refId: photo.id, memberId: ctx.me.id,
      summary: `New ${kind} photo, marked ${marked}${ai ? `; WhatBox AI: ${ai.rating}${aiFlags.length ? `, ${aiFlags.join(', ')}` : ''}` : ''}`,
      reasons, status: passed ? 'approved' : 'pending', createdAt: this.iso(),
      ...(passed ? { decidedAt: this.iso(), decidedBy: 'WhatBox AI' } : {}),
    });
    // Only now is the old photo removed, so a refused upload never costs the member a photo. A nude photo that went to
    // the private photos didn't take the public one's place, so that one stays.
    if (old && !moved) await this.removePhoto(ctx, old);
    await this.fakeHintsAfterPhotoChange(ctx, photo.fingerprint);
    if (photo.aiStature) await this.statureCheckMember(ctx.site, ctx.repo, ctx.me).catch((e) => console.error('[stature]', ctx.site.id, (e as Error).message));
    this.changed();
    return this.myProfile(ctx);
  }

  /**
   * DateALittle (stature-photo.ts): puts the member up for review when their public photos show an average-height
   * person and none look like a little person. Review only. Returns what happened (dry run: what would).
   */
  private async statureCheckMember(site: Site, repo: SiteRepo, m: Member, opts: { dryRun?: boolean } = {}): Promise<'raised' | 'waiting' | 'decided' | null> {
    if (!statureCheckOn(site) || m.status !== 'active') return null;
    const f = photoStatureFlag(site, m, await repo.listPhotos(m.id));
    if (!f) return null;
    const cur = await repo.getModeration(`mod_niche_${f.code}_${m.id}`);
    if (opts.dryRun) return cur?.status === 'pending' ? 'waiting' : cur ? 'decided' : 'raised';
    if (await flagMember(repo, m.id, f, this.iso())) return 'raised';
    return cur?.status === 'pending' ? 'waiting' : 'decided';
  }

  async updatePhoto(ctx: MemberCtx, id: string, patch: { kind?: PhotoKind; rating?: PhotoRating; consent?: boolean }) {
    const photos = await ctx.repo.listPhotos(ctx.me.id);
    const p = photos.find((x) => x.id === id);
    if (!p) throw new RuleError('not_found', 'Photo not found.', 404);
    const rating = patch.rating ?? p.rating;
    // Marking a public or main photo nude moves it to the private photos (nudity is never public).
    const kind = patch.kind ?? (rating === 'explicit' && p.kind !== 'private' && ctx.site.settings.explicitPhotosAllowed ? 'private' : p.kind);
    if (p.aiRating && RATING_RANK[rating] < RATING_RANK[p.aiRating]) {
      throw new RuleError('ai_rating', `WhatBox AI rated this photo ${RATING_LABEL[p.aiRating].toLowerCase()}, so it can't be marked ${RATING_LABEL[rating].toLowerCase()}.`);
    }
    if (kind !== p.kind || rating !== p.rating) {
      const others = photos.filter((x) => x.id !== id);
      checkPhotoAllowed(ctx.site, kind, rating, others);
      const blur = kind === 'private' && rating !== 'safe' && !p.blur && p.blobKey
        ? await this.deps.photos?.blurred?.(ctx.site, p.blobKey).catch(() => null) : null;
      if (blur) p.blur = blur;
      if (rating === 'explicit' && p.rating !== 'explicit') {
        // Newly marked explicit: needs the uploader's confirmation (on adult sites) and a fresh review.
        const consent = p.consent ?? this.photoConsent(ctx, patch.consent);
        await ctx.repo.savePhoto({ ...p, kind, rating, status: 'pending', ...(consent ? { consent } : {}) });
        await ctx.repo.saveModeration({
          id: randomId('mod_'), kind: 'photo', refId: p.id, memberId: ctx.me.id,
          summary: `Photo re-marked nude${kind !== p.kind ? `, moved from ${p.kind} to private` : ''}`, reasons: ['marked nude'], status: 'pending', createdAt: this.iso(),
        });
        this.changed();
        return this.myProfile(ctx);
      }
      if (kind === 'main') {
        const oldMain = others.find((x) => x.kind === 'main');
        if (oldMain) await ctx.repo.savePhoto({ ...oldMain, kind: p.kind === 'private' ? 'public' : p.kind });
      }
      await ctx.repo.savePhoto({ ...p, kind, rating });
      this.changed();
    }
    return this.myProfile(ctx);
  }

  /** Adult sites: every upload needs the uploader to confirm age and consent for everyone shown. */
  private photoConsent(ctx: MemberCtx, given: boolean | undefined): Photo['consent'] | undefined {
    if (ctx.site.settings.mode !== 'adult') return undefined;
    if (given !== true) throw new RuleError('consent_required', 'Confirm that everyone in the photo is 18 or older and agreed to it being posted.');
    return { at: this.iso(), statement: PHOTO_CONSENT_STATEMENT };
  }

  /**
   * Closes waiting queue items about members who are suspended or deleted, whichever way that happened (Suspend
   * on a profile or queue item, the country rule, niche rules, the clean-up job). Runs when the queue or its count
   * loads, so existing items for members suspended earlier are cleaned up too. A report counts as acted on
   * (approved); everything else is closed as rejected, which changes no photo, message or profile text.
   */
  private async closeItemsOfGoneMembers(repo: SiteRepo, onlyIds?: string[]): Promise<number> {
    const waiting = (await repo.pendingModerationMembers()).filter((x) => MEMBER_ITEM_KINDS.has(x.kind) && (!onlyIds || onlyIds.includes(x.memberId)));
    if (!waiting.length) return 0;
    const gone = new Map<string, 'suspended' | 'deleted'>();
    for (const m of await repo.getMembers([...new Set(waiting.map((x) => x.memberId))])) {
      if (m.status === 'suspended' || m.status === 'deleted') gone.set(m.id, m.status);
    }
    if (!gone.size) return 0;
    let n = 0;
    for (const kind of new Set(waiting.filter((x) => gone.has(x.memberId)).map((x) => x.kind))) {
      for (const it of await repo.listModeration('pending', { kind, limit: 1000 })) {
        const st = gone.get(it.memberId);
        if (!st) continue;
        await repo.saveModeration({ ...it, status: it.kind === 'report' ? 'approved' : 'rejected', decidedAt: this.iso(), decidedBy: MEMBER_GONE_BY[st] });
        n++;
      }
    }
    if (n) this.changed();
    return n;
  }

  /** Reinstated: put back the member's photos, held messages and profile text that were closed only because they were away. */
  private async reopenItemsOf(repo: SiteRepo, memberId: string) {
    const auto = new Set<string>(Object.values(MEMBER_GONE_BY));
    for (const kind of REOPEN_KINDS) {
      for (const it of await repo.listModeration('rejected', { kind, limit: 1000 })) {
        if (it.memberId !== memberId || !auto.has(it.decidedBy ?? '')) continue;
        if (kind === 'photo' && !(await repo.getPhoto(it.refId))) continue;
        await repo.saveModeration({ ...it, status: 'pending', decidedAt: undefined, decidedBy: undefined });
      }
    }
  }

  /** A deleted photo has nothing left to review: close its waiting queue items so they don't sit there with no photo. */
  private async closePhotoItems(repo: SiteRepo, photoId: string) {
    for (const it of await repo.listModeration('pending', { kind: 'photo', limit: 1000 })) {
      if (it.refId === photoId) await repo.saveModeration({ ...it, status: 'rejected', decidedAt: this.iso(), decidedBy: PHOTO_GONE_BY });
    }
  }

  async deletePhoto(ctx: MemberCtx, id: string) {
    const p = await ctx.repo.getPhoto(id);
    if (!p || p.memberId !== ctx.me.id) throw new RuleError('not_found', 'Photo not found.', 404);
    await this.removePhoto(ctx, p);
    this.changed();
    return this.myProfile(ctx);
  }

  private async removePhoto(ctx: MemberCtx, p: Photo) {
    await ctx.repo.deletePhoto(p.id);
    await this.closePhotoItems(ctx.repo, p.id);
    if (p.blobKey) await this.deps.photos?.delete(ctx.site, p.blobKey);
    await this.fakeHintsAfterPhotoChange(ctx, p.fingerprint);
  }

  // ---------------- Private photo access ----------------

  async requestAccess(ctx: MemberCtx, ownerId: string) {
    this.requireComplete(ctx);
    await this.other(ctx, ownerId);
    await this.requireTalkedBefore(ctx, ownerId);
    if (!this.perms(ctx).requestPrivatePhotos) throw this.upgradeError(ctx, (p) => p.requestPrivatePhotos, 'request private photos');
    const existing = await ctx.repo.getAccess(ownerId, ctx.me.id);
    if (existing?.status === 'granted') return 'granted' as const;
    if (existing?.status === 'denied' || existing?.status === 'revoked') {
      throw new RuleError('access_closed', 'This member has not shared their private photos with you.');
    }
    await ctx.repo.saveAccess({ ownerId, viewerId: ctx.me.id, status: 'requested', updatedAt: this.iso() });
    this.emit(ctx, ownerId, { type: 'access', otherId: ctx.me.id, status: 'requested' });
    this.changed();
    return 'requested' as const;
  }

  async decideAccess(ctx: MemberCtx, viewerId: string, action: 'grant' | 'deny' | 'revoke') {
    const existing = await ctx.repo.getAccess(ctx.me.id, viewerId);
    if (action !== 'grant' && !existing) throw new RuleError('not_found', 'No request from this member.', 404);
    const status: AccessStatus = action === 'grant' ? 'granted' : action === 'deny' ? 'denied' : 'revoked';
    await ctx.repo.saveAccess({ ownerId: ctx.me.id, viewerId, status, updatedAt: this.iso() });
    if (status === 'granted') this.emit(ctx, viewerId, { type: 'access', otherId: ctx.me.id, status: 'granted' });
    this.changed();
    return this.accessLists(ctx);
  }

  /**
   * Tap to open one blurred suggestive or nude private photo, once. Only with access granted, only on the
   * website, and every opening is recorded (who, whose photo, its rating, when) as a deliberate choice.
   */
  async revealPhoto(ctx: MemberCtx, ownerId: string, photoId: string): Promise<PhotoView> {
    this.requireComplete(ctx);
    const owner = await this.other(ctx, ownerId);
    const p = await ctx.repo.getPhoto(photoId);
    if (!p || p.memberId !== owner.id || p.kind !== 'private' || !this.visibleToOthers(ctx.site, p)) throw new RuleError('not_found', 'Photo not found.', 404);
    if ((await ctx.repo.getAccess(owner.id, ctx.me.id))?.status !== 'granted') {
      throw new RuleError('access_closed', 'This member has not shared their private photos with you.', 403);
    }
    if (p.rating !== 'safe' && ctx.platform !== 'web') throw new RuleError('web_only', 'This photo can only be opened on the website.', 403);
    if (p.rating !== 'safe') {
      await ctx.repo.saveReveal({ id: randomId('rv_'), viewerId: ctx.me.id, ownerId: owner.id, photoId: p.id, rating: p.rating, at: this.iso() });
    }
    return { id: p.id, kind: p.kind, rating: p.rating, status: p.status, url: this.fileUrl(ctx.site, p), tone: p.tone };
  }

  /** Makes the tiny blurred copy for suggestive and nude private photos that don't have one yet (older uploads). */
  private async ensureBlurs(site: Site, repo: SiteRepo, photos: Photo[]) {
    const make = this.deps.photos?.blurred;
    if (!make) return;
    for (const p of photos) {
      if (p.kind !== 'private' || p.rating === 'safe' || p.blur || !p.blobKey) continue;
      const blur = await make.call(this.deps.photos, site, p.blobKey).catch(() => null);
      if (!blur) continue;
      p.blur = blur;
      const cur = await repo.getPhoto(p.id);
      if (cur) await repo.savePhoto({ ...cur, blur });
    }
  }

  async accessLists(ctx: MemberCtx): Promise<{ incoming: AccessRow[]; outgoing: AccessRow[] }> {
    const inc = await ctx.repo.listAccessForOwner(ctx.me.id);
    const out = await ctx.repo.listAccessForViewer(ctx.me.id);
    const ids = [...inc.map((a) => a.viewerId), ...out.map((a) => a.ownerId)];
    const members = (await ctx.repo.getMembers(ids)).filter((m) => m.status === 'active');
    const cards = new Map((await this.cards(ctx, members)).map((c) => [c.id, c]));
    const row = (id: string, a: { status: AccessStatus; updatedAt: string }) =>
      cards.get(id) ? { member: cards.get(id)!, status: a.status, updatedAt: a.updatedAt } : null;
    return {
      incoming: inc.map((a) => row(a.viewerId, a)).filter(Boolean).sort(byUpdated) as AccessRow[],
      outgoing: out.map((a) => row(a.ownerId, a)).filter(Boolean).sort(byUpdated) as AccessRow[],
    };
  }

  // ---------------- Places ----------------

  private get geo(): GeoProvider { return this.deps.geo ?? builtinGeo; }

  geoCountries() { return this.geo.countries(); }

  async geoSearch(country: string | undefined, q: string): Promise<GeoPlace[]> {
    if (q.trim().length < 2) return [];
    return this.geo.search(country ? country.toUpperCase().slice(0, 2) : undefined, q.slice(0, 60), 8);
  }

  async geoNear(lat: number, lng: number): Promise<GeoPlace> {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new RuleError('bad_location', 'That location looks wrong.');
    const p = await this.geo.nearest(lat, lng);
    if (!p) throw new RuleError('bad_location', 'We could not find a town near you. Search for your city instead.');
    return p;
  }

  // Everything resolves to a known place, so we keep a city's coordinates and never a member's exact position.
  private async resolveLocation(loc: LocationInput): Promise<GeoPlace> {
    const country = String(loc.country ?? '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) throw new RuleError('bad_location', 'Choose your country.');
    let p: GeoPlace | null = null;
    if (loc.placeId) p = await this.geo.place(String(loc.placeId));
    else if (loc.postal?.trim()) {
      p = await this.geo.postal(country, loc.postal);
      if (!p) throw new RuleError('bad_postal', 'We could not find that postal code. Try searching for your city instead.');
    } else if (loc.lat !== undefined && loc.lng !== undefined) p = await this.geoNear(Number(loc.lat), Number(loc.lng));
    if (!p) throw new RuleError('bad_location', 'Choose your city.');
    if (p.country !== country && !loc.lat) throw new RuleError('bad_location', 'That place is in a different country.');
    return p;
  }

  // ---------------- Browse ----------------

  async search(ctx: MemberCtx, f: SearchFilters): Promise<SearchResult> {
    this.requireComplete(ctx);
    this.requireDating(ctx);
    const now = this.now();
    const year = now.getUTCFullYear();
    const ageMin = f.ageMin ?? ctx.me.ageMin;
    const ageMax = f.ageMax ?? ctx.me.ageMax;
    const within = f.withinMiles === undefined ? 50 : f.withinMiles;
    const blocked = await this.blockedIds(ctx);
    let bbox;
    if (within && (ctx.me.lat || ctx.me.lng)) {
      const dLat = within / 69;
      const dLng = within / (69 * Math.max(0.2, Math.cos((ctx.me.lat * Math.PI) / 180)));
      bbox = { minLat: ctx.me.lat - dLat, maxLat: ctx.me.lat + dLat, minLng: ctx.me.lng - dLng, maxLng: ctx.me.lng + dLng };
    }
    // Couple sites filter gender and age here instead: a couple matches on either partner.
    const couples = couplesOn(ctx.site);
    const want = { seeking: f.seeking ?? ctx.me.seeking, seekingCouples: f.seekingCouples ?? ctx.me.seekingCouples };
    let rows = await ctx.repo.queryMembers({
      excludeIds: [ctx.me.id, ...blocked],
      genders: couples ? undefined : want.seeking,
      birthYearMin: couples ? undefined : year - ageMax,
      birthYearMax: couples ? undefined : year - ageMin,
      activeSince: f.onlineNow ? new Date(now.getTime() - ONLINE_WINDOW_MS).toISOString() : undefined,
      bbox,
      onlyComplete: true,
    });
    if (couples) rows = rows.filter((m) => seeks(want, m) && fitsAges(m, year, ageMin, ageMax));
    rows = rows.filter((m) => seeksBack(m, ctx.me)); // only people who'd want to meet someone like me too
    if (within && bbox) rows = rows.filter((m) => milesBetween(ctx.me, m) <= within);
    if (!(f.everyone ?? ctx.me.showEveryone)) rows = rows.filter((m) => !outsideNiche(ctx.site, m));
    rows = rows.filter((m) => !m.nicheReview?.hold?.length); // waiting for a gawker/fetish review
    rows = rows.filter((m) => !hiddenFromDating(ctx.site, m)); // chose to stay off the dating side
    if (f.fields) {
      for (const [key, wanted] of Object.entries(f.fields)) {
        if (!wanted?.length) continue;
        const def = ctx.site.fields.find((d) => d.key === key && d.filterable);
        if (!def) continue;
        rows = rows.filter((m) => fieldValues(def, m).some((v) => (Array.isArray(v) ? v.some((x) => wanted.includes(x)) : wanted.includes(String(v)))));
      }
    }
    let cards = await this.cards(ctx, rows);
    if (f.withPhoto) cards = cards.filter((c) => c.mainPhoto);
    if (f.idVerified && idSettings(ctx.site).browseFilter) cards = cards.filter((c) => c.idVerified);
    const byId = new Map(rows.map((m) => [m.id, m]));

    const sort = f.sort ?? 'recent';
    if (sort !== 'recent' && !this.perms(ctx).sortBrowse) throw this.upgradeError(ctx, (p) => p.sortBrowse !== false, 'sort by distance or new members');
    const vipFrom = new Set((await ctx.repo.listLikesTo(ctx.me.id)).filter((l) => l.vip).map((l) => l.fromId));
    const score = new Map(cards.map((c) => [c.id, this.score(ctx, byId.get(c.id)!, !!c.mainPhoto, vipFrom.has(c.id))]));
    cards.sort((a, b) => {
      if (sort === 'best') return score.get(b.id)! - score.get(a.id)!;
      if (sort === 'closest') return (a.miles ?? 1e9) - (b.miles ?? 1e9);
      const ma = byId.get(a.id)!, mb = byId.get(b.id)!;
      if (sort === 'newest') return mb.createdAt.localeCompare(ma.createdAt);
      return mb.lastActiveAt.localeCompare(ma.lastActiveAt);
    });
    const pageSize = Math.min(48, f.pageSize ?? 12);
    const page = Math.max(1, f.page ?? 1);
    return { total: cards.length, page, pageSize, people: cards.slice((page - 1) * pageSize, page * pageSize) };
  }

  async profile(ctx: MemberCtx, id: string): Promise<MemberProfile> {
    this.requireComplete(ctx);
    const m = await this.other(ctx, id);
    // Off the dating side (e.g. opened from a group): no "viewed you" that would point someone back to them.
    if (!hiddenFromDating(ctx.site, ctx.me)) await ctx.repo.recordView({ viewerId: ctx.me.id, viewedId: m.id, at: this.iso() });
    return this.buildProfile(ctx, m, false);
  }

  /** My own profile exactly as another member sees it: approved photos only, private photos locked,
   *  hidden preferences left out. Nothing is recorded. */
  async previewProfile(ctx: MemberCtx): Promise<MemberProfile> {
    this.requireComplete(ctx);
    return this.buildProfile(ctx, ctx.me, true);
  }

  /** reads: the viewer's languages, for "See translation" (default: the signed-in member's). */
  private async buildProfile(ctx: MemberCtx, m: Member, preview: boolean, reads = memberLanguages(ctx.me)): Promise<MemberProfile> {
    const lang = (def: ProfileFieldDef, v: unknown) => (def.type === 'text' && typeof v === 'string' ? this.translationOffer(v, reads) : undefined);
    const card = { ...(await this.card(ctx, m)), ...(preview ? { miles: null } : {}) };
    const photos = (await ctx.repo.listPhotos(m.id)).filter((p) => this.visibleToOthers(ctx.site, p));
    const access = preview ? null : await ctx.repo.getAccess(m.id, ctx.me.id);
    const unlocked = access?.status === 'granted';
    if (unlocked && ctx.platform === 'web' && ctx.me.hideExplicit) await this.ensureBlurs(ctx.site, ctx.repo, photos);
    const blocks = await ctx.repo.listBlocksInvolving(ctx.me.id);
    const details: MemberProfile['details'] = [];
    const cautions: string[] = [];
    let interests: string[] = [];
    const couple = isCouple(m);
    const people: PersonView[] = [];
    if (couple) {
      const now = this.now();
      for (const [i, who] of [{ name: undefined as string | undefined, gender: m.gender, birthYear: m.birthYear, fields: m.fields }, m.partner!].entries()) {
        const pd: PersonView['details'] = [];
        for (const def of [...ctx.site.fields].sort((a, b) => a.order - b.order)) {
          if (!def.perPerson) continue;
          const v = who.fields[def.key];
          if (v === undefined || v === '') continue;
          // e.g. AfterH: either partner's status marked Other shows the caution
          if (def.caution && (Array.isArray(v) ? v.includes(def.caution.option) : v === def.caution.option) && !cautions.includes(def.caution.message)) cautions.push(def.caution.message);
          if (def.showOnProfile === false || keptPrivate(def, m)) continue;
          pd.push({ key: def.key, label: def.label, value: this.fieldText(ctx, def, v), ...this.langOf(lang(def, v)) });
        }
        people.push({ ...(i === 1 && who.name ? { name: who.name } : {}), gender: who.gender, age: ageFromBirthYear(who.birthYear, now), details: pd });
      }
    }
    for (const def of [...ctx.site.fields].sort((a, b) => a.order - b.order)) {
      if (couple && def.perPerson) continue;
      const v = m.fields[def.key];
      if (v === undefined || v === '') continue;
      if (def.caution && (Array.isArray(v) ? v.includes(def.caution.option) : v === def.caution.option)) cautions.push(def.caution.message);
      if (def.showOnProfile === false || keptPrivate(def, m)) continue;
      if (def.section === 'interests' && Array.isArray(v)) { interests = interests.concat(v); continue; }
      details.push({ key: def.key, label: def.label, value: this.fieldText(ctx, def, v), ...this.langOf(lang(def, v)) });
    }
    const lock = preview ? 'This is a preview of your own profile.' : await this.messageLock(ctx, m.id);
    const privatePhotos = photos.filter((p) => p.kind === 'private');
    // A preview shows what a full member sees, so nothing looks missing because of my own level.
    const perms = preview ? { ...this.perms(ctx), seePublicPhotos: true, requestPrivatePhotos: true } : this.perms(ctx);
    const gallery = photos.filter((p) => p.kind === 'public');
    const ms = ctx.site.settings.membership;
    const hintTier = !perms.seePublicPhotos ? tierFor(ms, (p) => p.seePublicPhotos) : !perms.requestPrivatePhotos ? tierFor(ms, (p) => p.requestPrivatePhotos) : null;
    this.changed();
    return {
      ...card,
      about: m.about, gender: m.gender, ...(() => { const l = this.translationOffer(m.about, reads); return l ? { aboutLang: l } : {}; })(),
      ...(m.hiddenPrefs?.seeking ? {} : { seeking: m.seeking, ...(couplesOn(ctx.site) ? { seekingCouples: m.seekingCouples ?? [] } : {}) }),
      ...(couple ? { people } : {}),
      ...(m.hiddenPrefs?.ages ? {} : { ageMin: m.ageMin, ageMax: m.ageMax }),
      ...(preview ? { preview: true } : {}),
      ...(m.showEvents ? { events: await this.profileEvents(ctx, m.id) } : {}),
      details, cautions, interests,
      publicPhotos: perms.seePublicPhotos ? gallery.map((p) => this.photoView(ctx, p, { owner: false })) : [],
      publicPhotosLocked: perms.seePublicPhotos ? 0 : gallery.length,
      canRequestPrivate: perms.requestPrivatePhotos,
      upgradeHint: hintTier ? `Upgrade to ${ms.tiers[hintTier].label} to see all of ${m.displayName}'s photos and request private ones.` : undefined,
      tier: this.tierOf(m),
      privatePhotos: privatePhotos.map((p) => this.photoView(ctx, p, { owner: false, unlocked })),
      privatePhotoCount: privatePhotos.length,
      privateAccess: access?.status ?? 'none',
      verified: !!m.verifiedAt,
      blockedByMe: !preview && blocks.some((b) => b.blockerId === ctx.me.id && b.blockedId === m.id),
      favoritedByMe: !preview && (await ctx.repo.listFavoritesFrom(ctx.me.id)).some((f) => f.toId === m.id),
      canMessage: !lock,
      messageLockReason: lock,
      ...(!preview && m.id !== ctx.me.id && reachSettings(ctx.site).enabled ? this.reachStyleField(ctx.site, await this.reachStatsFor(ctx.site, ctx.repo, m)) : {}),
    };
  }

  /** Admins always see the counts, and the style it would show even while the site has it off. */
  private async adminReach(site: Site, repo: SiteRepo, m: Member): Promise<NonNullable<AdminMemberProfile['reach']>> {
    const stats = await this.reachStatsFor(site, repo, m);
    const style = reachStyleView(reachStyleOf(stats, reachSettings(site)));
    return { ...(style ? { style } : {}), stats, enabled: reachSettings(site).enabled };
  }

  private reachStyleField(site: Site, stats: ReachStats) {
    const style = reachStyleView(reachStyleOf(stats, reachSettings(site)));
    return style ? { reachStyle: style } : {};
  }

  private async reachStatsFor(site: Site, repo: SiteRepo, m: Member): Promise<ReachStats> {
    const key = `${site.id}:${m.id}`, nowMs = this.now().getTime();
    const hit = this.reachCache.get(key);
    if (hit && nowMs - hit.at < 30 * 60_000) return hit.stats;
    const since = new Date(nowMs - REACH_WINDOW_DAYS * 86_400_000).toISOString();
    const [likesFrom, likesTo, passes, messages] = await Promise.all([
      repo.listLikesFrom(m.id), repo.listLikesTo(m.id), repo.listPassesFrom(m.id, since), repo.listMessagesInvolving(m.id),
    ]);
    const stats = reachStats({ memberId: m.id, createdAt: m.createdAt, now: this.now(), likesFrom, likesTo, passes, messages });
    if (this.reachCache.size > 5000) this.reachCache.clear();
    this.reachCache.set(key, { at: nowMs, stats });
    return stats;
  }

  // ---------------- Events ----------------

  private eventEnd(e: SiteEvent) { return e.endsAt ?? new Date(new Date(e.startsAt).getTime() + 4 * 3600_000).toISOString(); }

  private async canSeeEvent(ctx: MemberCtx, e: SiteEvent) {
    return !e.groupId || (await this.approvedGroupIds(ctx)).has(e.groupId);
  }

  private async eventViews(ctx: MemberCtx, events: SiteEvent[]): Promise<EventView[]> {
    const rsvps = await ctx.repo.listRsvpsFor(events.map((e) => e.id));
    const groupNames = new Map<string, string>();
    for (const gid of new Set(events.map((e) => e.groupId).filter((x): x is string => !!x))) {
      const g = await ctx.repo.getGroup(gid);
      if (g) groupNames.set(gid, g.name);
    }
    const blocked = await this.blockedIds(ctx);
    const goingIds = [...new Set(rsvps.filter((r) => r.status === 'going' && r.memberId !== ctx.me.id && !blocked.has(r.memberId)).map((r) => r.memberId))];
    const shown = (await ctx.repo.getMembers(goingIds)).filter((m) => m.showEvents && m.status === 'active' && m.profileComplete);
    const cards = new Map((await this.cards(ctx, shown)).map((c) => [c.id, c]));
    const outOfGroups = new Set(shown.filter((m) => hiddenFromGroups(ctx.site, m)).map((m) => m.id)); // not listed on group events
    const now = this.iso();
    // Whoever posted a group event, and that group's organizer and moderators, always see the address.
    const modOf = new Set((await ctx.repo.listGroupMembershipsOf(ctx.me.id)).filter((m) => this.isGroupMod(m)).map((m) => m.groupId));
    return events.map((e) => {
      const mine = rsvps.filter((r) => r.eventId === e.id);
      const myRsvp = mine.find((r) => r.memberId === ctx.me.id)?.status ?? null;
      const runsIt = e.postedBy === ctx.me.id || (!!e.groupId && modOf.has(e.groupId));
      const addressHidden = !!e.address && myRsvp !== 'going' && !runsIt;
      return {
        ...e,
        ...(e.groupId && groupNames.has(e.groupId) ? { groupName: groupNames.get(e.groupId) } : {}),
        address: addressHidden ? undefined : e.address,
        addressHidden,
        past: this.eventEnd(e) < now,
        goingCount: mine.filter((r) => r.status === 'going').length,
        interestedCount: mine.filter((r) => r.status === 'interested').length,
        myRsvp,
        attendees: mine.filter((r) => r.status === 'going' && cards.has(r.memberId) && !(e.groupId && outOfGroups.has(r.memberId))).slice(0, 24)
          .map((r) => { const c = cards.get(r.memberId)!; return { id: c.id, displayName: c.displayName, mainPhoto: c.mainPhoto }; }),
      };
    });
  }

  /** Upcoming events (cancelled ones stay listed so members see the change), or recent past ones. */
  async events(ctx: MemberCtx, which: 'upcoming' | 'past' = 'upcoming'): Promise<EventView[]> {
    this.requireComplete(ctx);
    const now = this.iso();
    const mine = await this.approvedGroupIds(ctx);
    let list = (await ctx.repo.listEvents()).filter((e) => e.status !== 'draft' && (!e.groupId || mine.has(e.groupId)));
    if (which === 'upcoming') {
      list = list.filter((e) => this.eventEnd(e) >= now)
        .sort((a, b) => Number(b.featured && b.status === 'published') - Number(a.featured && a.status === 'published') || a.startsAt.localeCompare(b.startsAt));
    } else {
      list = list.filter((e) => e.status === 'published' && this.eventEnd(e) < now).sort((a, b) => b.startsAt.localeCompare(a.startsAt)).slice(0, 30);
    }
    return this.eventViews(ctx, list);
  }

  async event(ctx: MemberCtx, id: string): Promise<EventView> {
    this.requireComplete(ctx);
    const e = await ctx.repo.getEvent(id);
    if (!e || e.status === 'draft' || !(await this.canSeeEvent(ctx, e))) throw new RuleError('not_found', 'Event not found.', 404);
    const v = (await this.eventViews(ctx, [e]))[0];
    const api = this.deps.publicApiUrl?.replace(/\/$/, '');
    if (api && v.status !== 'draft') {
      v.calendarFileUrl = `${api}/v1/calendar/${ctx.site.slug}/${e.id}.ics?m=${encodeURIComponent(ctx.me.id)}&t=${await this.calendarSig(ctx.site, ctx.me.id, e.id)}`;
    }
    return v;
  }

  private async calendarSig(site: Site, memberId: string, eventId: string) {
    return (await this.crypto(site).lookupHash(`calendar:${memberId}:${eventId}`)).slice(0, 32);
  }

  /** The .ics behind calendarFileUrl, opened by Apple Calendar (and Outlook on a computer) without signing in.
   *  The link is the member's own: it still checks they can see the event and its address now. */
  async eventCalendarFile(site: Site, eventId: string, memberId: string, sig: string): Promise<{ ics: string; name: string }> {
    if (!memberId || !sig || sig !== (await this.calendarSig(site, memberId, eventId))) throw new RuleError('bad_link', 'This calendar link is not valid.', 404);
    const repo = await this.repo(site);
    const [e, m] = [await repo.getEvent(eventId), await repo.getMember(memberId)];
    if (!e || e.status === 'draft' || !m || m.status !== 'active') throw new RuleError('not_found', 'Event not found.', 404);
    const groups = await repo.listGroupMembershipsOf(memberId);
    if (e.groupId && !groups.some((g) => g.groupId === e.groupId && g.status === 'approved')) throw new RuleError('not_found', 'Event not found.', 404);
    const going = (await repo.listRsvpsFor([e.id])).some((r) => r.memberId === memberId && r.status === 'going');
    const runsIt = e.postedBy === memberId || groups.some((g) => g.groupId === e.groupId && this.isGroupMod(g));
    const shown = going || runsIt ? e : { ...e, address: undefined };
    const name = e.title.replace(/[^A-Za-z0-9 -]+/g, '').trim().slice(0, 60) || 'event';
    return { ics: eventIcs(shown, `${siteAppUrl(site)}/events/${e.id}`), name };
  }

  async rsvp(ctx: MemberCtx, id: string, status: RsvpStatus | null): Promise<EventView> {
    this.requireComplete(ctx);
    const e = await ctx.repo.getEvent(id);
    if (!e || e.status === 'draft' || !(await this.canSeeEvent(ctx, e))) throw new RuleError('not_found', 'Event not found.', 404);
    if (status !== null && status !== 'going' && status !== 'interested' && status !== 'cant') throw new RuleError('bad_rsvp', 'Choose going, interested or can\'t go.');
    if (status && status !== 'cant' && e.status === 'cancelled') throw new RuleError('cancelled', 'This event was cancelled.');
    if (status && this.eventEnd(e) < this.iso()) throw new RuleError('past', 'This event has already happened.');
    await ctx.repo.setRsvp({ eventId: id, memberId: ctx.me.id, status, at: this.iso() } as EventRsvp);
    this.changed();
    return this.event(ctx, id);
  }

  // ---------------- Member home: site news and my numbers ----------------

  /** Published, in date, and aimed at this member: pinned first, then newest. */
  private async newsFor(ctx: MemberCtx): Promise<NewsItem[]> {
    const now = this.now();
    const newSince = new Date(now.getTime() - NEWS_NEW_DAYS * 86400_000).toISOString();
    return (await ctx.repo.listNews())
      .filter((p) => newsShowsTo(p, ctx.me, now))
      .map((p) => {
        const at = [p.startsAt, p.publishedAt, p.createdAt].filter(Boolean).sort().reverse()[0]!;
        return { id: p.id, title: p.title, body: p.body, link: p.link, linkLabel: p.linkLabel, pinned: p.pinned, at, isNew: at >= newSince };
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at.localeCompare(a.at));
  }

  async home(ctx: MemberCtx): Promise<MemberHome> {
    this.requireComplete(ctx);
    const news = await this.newsFor(ctx);
    return { news: news.slice(0, HOME_NEWS_LIMIT), moreNews: Math.max(0, news.length - HOME_NEWS_LIMIT), stats: await this.myStats(ctx) };
  }

  async news(ctx: MemberCtx): Promise<NewsItem[]> {
    this.requireComplete(ctx);
    return this.newsFor(ctx);
  }

  /** Counts only, for everyone. They match the totals on Activity (active, unblocked members). */
  private async myStats(ctx: MemberCtx): Promise<MyStats> {
    const DAYS = 7;
    const since = new Date(this.now().getTime() - DAYS * 86400_000).toISOString();
    const blocked = await this.blockedIds(ctx);
    const [views, likesIn, likesOut, msgs] = await Promise.all([
      ctx.repo.listViewsOf(ctx.me.id), ctx.repo.listLikesTo(ctx.me.id), ctx.repo.listLikesFrom(ctx.me.id), ctx.repo.listMessagesInvolving(ctx.me.id),
    ]);
    const ids = [...new Set([...views.map((v) => v.viewerId), ...likesIn.map((l) => l.fromId)])];
    const active = new Set((await ctx.repo.getMembers(ids)).filter((m) => m.status === 'active' && !blocked.has(m.id)).map((m) => m.id));
    const v = views.filter((x) => active.has(x.viewerId));
    const l = likesIn.filter((x) => active.has(x.fromId));
    const iLike = new Set(likesOut.map((x) => x.toId));
    const inbox = msgs.filter((m) => m.toId === ctx.me.id && !m.held && !m.deletedBy?.[ctx.me.id] && !blocked.has(m.fromId));
    const stats: MyStats = {
      days: DAYS,
      views: v.filter((x) => x.at >= since).length,
      likes: l.filter((x) => x.at >= since).length,
      messages: inbox.filter((m) => m.at >= since).length,
      viewsTotal: v.length, likesTotal: l.length, messagesTotal: inbox.length,
      matches: l.filter((x) => iLike.has(x.fromId)).length,
    };
    const ms = ctx.site.settings.membership;
    const perms = this.perms(ctx);
    if (ms.paywallEnabled && (stats.viewsTotal || stats.likesTotal)) {
      const what = !perms.seeWhoViewed && stats.viewsTotal ? 'see who viewed you' : perms.seeLikesFrom.length < 3 && stats.likesTotal ? 'see everyone who liked you' : '';
      const tier = what ? tierFor(ms, (p) => (what.includes('viewed') ? p.seeWhoViewed : p.seeLikesFrom.length === 3)) : null;
      if (tier) stats.upgrade = { tier, label: ms.tiers[tier].label, what };
    }
    return stats;
  }
  // ---------------- Regional groups ----------------
  // A regional community inside a site (AfterH's DFW Friends). The public page shows the group, never
  // its members. Inside: events and announcements are free; the chat is a Paid/VIP feature unless the
  // site opens it to everyone. Free members can never post contact details in chat: each try is blocked
  // before it posts, the first two are warnings, the third pauses their group chat for 7 days.

  private groupsOn(site: Site) { return !!site.settings.groups?.enabled; }
  private groupSettings(site: Site): GroupSettings {
    return { enabled: false, freeChat: false, paidShareContact: true, ...site.settings.groups };
  }

  private requireGroups(ctx: MemberCtx) {
    this.requireComplete(ctx);
    if (!this.groupsOn(ctx.site)) throw new RuleError('not_found', 'Groups are not available on this site.', 404);
    if (hiddenFromGroups(ctx.site, ctx.me)) throw new RuleError('groups_hidden', GROUPS_HIDDEN_MESSAGE, 403);
  }

  private async approvedGroupIds(ctx: MemberCtx): Promise<Set<string>> {
    if (!this.groupsOn(ctx.site) || hiddenFromGroups(ctx.site, ctx.me)) return new Set();
    return new Set((await ctx.repo.listGroupMembershipsOf(ctx.me.id)).filter((m) => m.status === 'approved').map((m) => m.groupId));
  }

  private async activeGroup(ctx: MemberCtx, id: string): Promise<Group> {
    this.requireGroups(ctx);
    const key = String(id ?? '');
    // Links from the public page use the group's web address (slug) instead of its id.
    const g = (await ctx.repo.getGroup(key)) ?? (await ctx.repo.listGroups()).find((x) => x.slug === key) ?? null;
    if (!g || g.status !== 'active') throw new RuleError('not_found', 'Group not found.', 404);
    return g;
  }

  private async myMembership(ctx: MemberCtx, groupId: string): Promise<GroupMembership | null> {
    return (await ctx.repo.listGroupMembershipsOf(ctx.me.id)).find((m) => m.groupId === groupId) ?? null;
  }

  private isGroupMod(m: GroupMembership | null | undefined) {
    return !!m && m.status === 'approved' && (m.role === 'moderator' || m.role === 'owner');
  }

  /** The center of a group's area: its main city, looked up once and kept on the group. Null when the city isn't found. */
  private async groupCenter(repo: SiteRepo, g: Group): Promise<Group> {
    if (g.lat != null && g.lng != null) return g;
    const at = await this.findGroupCity(g);
    if (!at) return g;
    const next = { ...g, lat: at.lat, lng: at.lng };
    await repo.saveGroup(next);
    return next;
  }

  private async findGroupCity(g: Pick<Group, 'city' | 'region' | 'country'>): Promise<{ lat: number; lng: number } | null> {
    if (!g.city) return null;
    try {
      const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const hits = await this.geo.search(g.country || undefined, g.city, 20);
      const same = hits.filter((h) => fold(h.name) === fold(g.city));
      const best = same.find((h) => !g.region || h.region.toUpperCase() === g.region.toUpperCase()) ?? same[0] ?? hits[0];
      return best ? { lat: best.lat, lng: best.lng } : null;
    } catch { return null; }
  }

  /** Vetting hints for waiting join requests (group-vetting.ts), by member id. Coarse by design: no emails,
   *  IPs, network names, counts or moderation detail ever reach organizers. */
  private async groupVetting(site: Site, repo: SiteRepo, group: Group, pending: GroupMembership[]): Promise<Map<string, VetFlag[]>> {
    const out = new Map<string, VetFlag[]>();
    if (!pending.length) return out;
    const g = await this.groupCenter(repo, group);
    const members = await repo.getMembers(pending.map((p) => p.memberId));
    const photos = await repo.listPhotosFor(members.map((m) => m.id));
    const withPhoto = new Set(photos.filter((p) => p.kind === 'main' && this.visibleToOthers(site, p)).map((p) => p.memberId));
    const answers = new Map(pending.map((p) => [p.memberId, p.answers]));
    for (const m of members) {
      out.set(m.id, vetFlags(g, {
        city: m.city, region: m.region, country: m.country, lat: m.lat, lng: m.lng, network: m.network, createdAt: m.createdAt,
        hasPhoto: withPhoto.has(m.id), idVerified: isIdVerified(site, m),
        underReview: !!m.risk?.openItemId || !!m.nicheReview?.hold?.length,
        answers: answers.get(m.id) ?? [], locationLog: m.locationLog, askedAt: pending.find((p) => p.memberId === m.id)?.at,
      }, this.now()));
    }
    return out;
  }

  private async requireGroupMod(ctx: MemberCtx, groupId: string): Promise<{ g: Group; mem: GroupMembership }> {
    const g = await this.activeGroup(ctx, groupId);
    const mem = await this.myMembership(ctx, g.id);
    if (!this.isGroupMod(mem)) throw new RuleError('forbidden', 'Only the group’s moderators can do that.', 403);
    return { g, mem: mem! };
  }

  /** Days since a moderator's last moderation action (or since they got the role). */
  private modQuietDays(m: GroupMembership): number {
    const last = [m.modActiveAt, m.modSince, m.decidedAt, m.at].filter((x): x is string => !!x).sort().pop()!;
    return Math.max(0, Math.floor((this.now().getTime() - Date.parse(last)) / 86_400_000));
  }

  /** Counts as moderating: deciding requests, announcements, events, taking posts down, removing members, naming moderators. */
  private async touchMod(ctx: MemberCtx, groupId: string) {
    const mem = await this.myMembership(ctx, groupId);
    if (this.isGroupMod(mem)) await ctx.repo.saveGroupMember({ ...mem!, modActiveAt: this.iso() });
  }

  /** Steps down moderators (never organizers) who have been quiet for GROUP_MOD_STEP_DOWN_DAYS. */
  private async stepDownQuietModerators(site: Site, repo: SiteRepo): Promise<number> {
    if (!this.groupsOn(site)) return 0;
    let n = 0;
    for (const g of await repo.listGroups()) {
      for (const m of await repo.listGroupMembers(g.id)) {
        if (m.role !== 'moderator' || m.status !== 'approved' || this.modQuietDays(m) < GROUP_MOD_STEP_DOWN_DAYS) continue;
        await repo.saveGroupMember({ ...m, role: 'member', steppedDownAt: this.iso() });
        n++;
      }
    }
    return n;
  }

  private recentChatStrikes(m: Member): string[] {
    const since = new Date(this.now().getTime() - 30 * 86_400_000).toISOString();
    return (m.groupChatStrikes ?? []).filter((s) => s >= since);
  }

  private groupChatAccess(ctx: MemberCtx, mem: GroupMembership | null): GroupChatAccess {
    const gs = this.groupSettings(ctx.site);
    const ms = ctx.site.settings.membership;
    const paying = this.tierOf(ctx.me) !== 'free';
    // Nobody shares contact details in group chat, whatever their membership (Jeff, Dec 15).
    const contactAllowed = false;
    const strikes = this.recentChatStrikes(ctx.me).length;
    const base = { contactAllowed, strikes };
    if (!mem || mem.status !== 'approved') return { ...base, allowed: false, reason: 'Join the group to see its chat.' };
    const paused = ctx.me.groupChatPausedUntil && ctx.me.groupChatPausedUntil > this.iso() ? ctx.me.groupChatPausedUntil : undefined;
    if (paused) return { ...base, allowed: false, pausedUntil: paused, reason: 'Your group chat is paused because posts of yours broke the group chat rules.' };
    // While the paywall is off everyone has full access, chat included.
    if (paying || this.isGroupMod(mem) || gs.freeChat || !ms.paywallEnabled) return { ...base, allowed: true };
    const label = ms.tiers.paid.label;
    return { ...base, allowed: false, upgradeTo: label, reason: `Group chat is part of ${label}.` };
  }

  private async groupPostViews(ctx: MemberCtx, groupId: string, posts: GroupPost[]): Promise<GroupPostView[]> {
    const live = posts.filter((p) => !p.removedAt && !this.chatHidden(p));
    if (!live.length) return [];
    const blocked = await this.blockedIds(ctx);
    const ids = [...new Set(live.map((p) => p.memberId))].filter((id) => !blocked.has(id));
    // Members who hid from Groups drop out of the group's posts; its moderators still see them.
    const mod = this.isGroupMod(await this.myMembership(ctx, groupId));
    const members = (await ctx.repo.getMembers(ids)).filter((m) => (m.status === 'active' && (mod || !hiddenFromGroups(ctx.site, m))) || m.id === ctx.me.id);
    const cards = new Map((await this.cards(ctx, members)).map((c) => [c.id, c]));
    const roles = new Map((await ctx.repo.listGroupMembers(groupId)).filter((m) => m.status === 'approved').map((m) => [m.memberId, m.role]));
    return live.filter((p) => cards.has(p.memberId)).map((p) => {
      const c = cards.get(p.memberId)!;
      return {
        id: p.id, kind: p.kind, body: p.body, at: p.at, mine: p.memberId === ctx.me.id,
        author: { id: c.id, displayName: c.displayName, mainPhoto: c.mainPhoto, role: roles.get(c.id) ?? null },
      };
    });
  }

  private nearRank(ctx: MemberCtx, g: Group) {
    const country = ctx.me.country || 'US';
    if (g.country === country && g.region && g.region === ctx.me.region) return 0;
    return g.country === country ? 1 : 2;
  }

  /** Every active group: mine first, then the ones in my state or region, then my country. */
  async groups(ctx: MemberCtx): Promise<GroupSummary[]> {
    this.requireGroups(ctx);
    const groups = (await ctx.repo.listGroups()).filter((g) => g.status === 'active');
    const mine = new Map((await ctx.repo.listGroupMembershipsOf(ctx.me.id)).map((m) => [m.groupId, m]));
    const now = this.iso();
    const events = (await ctx.repo.listEvents())
      .filter((e) => e.groupId && e.status === 'published' && this.eventEnd(e) >= now && mine.get(e.groupId)?.status === 'approved')
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const rank = (g: Group) => { const s = mine.get(g.id)?.status; return s === 'approved' ? 0 : s === 'pending' ? 1 : 2; };
    return groups
      .sort((a, b) => rank(a) - rank(b) || this.nearRank(ctx, a) - this.nearRank(ctx, b) || a.name.localeCompare(b.name))
      .map((g) => this.groupSummary(ctx.site, g, mine.get(g.id) ?? null, events.find((e) => e.groupId === g.id)));
  }

  private groupLogoUrl(site: Site, g: Pick<Group, 'logoKey' | 'logoAspect'>): { logoUrl?: string; logoAspect?: number } {
    if (!g.logoKey || !this.deps.photos) return {};
    try { return { logoUrl: this.deps.photos.readUrl(site, g.logoKey), ...(g.logoAspect ? { logoAspect: g.logoAspect } : {}) }; } catch { return {}; }
  }

  private groupSummary(site: Site, g: Group, mem: GroupMembership | null, next?: SiteEvent): GroupSummary {
    return {
      id: g.id, slug: g.slug, name: g.name, area: g.area, city: g.city, region: g.region, country: g.country, summary: g.summary,
      ...(g.meets ? { meets: g.meets } : {}),
      ...(g.color ? { color: g.color } : {}),
      ...this.groupLogoUrl(site, g),
      myStatus: mem?.status ?? null, myRole: mem?.status === 'approved' ? mem.role : null,
      ...(next ? { nextEvent: { id: next.id, title: next.title, startsAt: next.startsAt, ...(next.timezone ? { timezone: next.timezone } : {}) } } : {}),
    };
  }

  async group(ctx: MemberCtx, id: string): Promise<GroupView> {
    const g = await this.activeGroup(ctx, id);
    const mem = await this.myMembership(ctx, g.id);
    const approved = mem?.status === 'approved';
    const isModerator = this.isGroupMod(mem);
    const now = this.iso();
    let events: EventView[] = [];
    let announcements: GroupPostView[] = [];
    let chatRecent = 0;
    if (approved) {
      const list = (await ctx.repo.listEvents())
        .filter((e) => e.groupId === g.id && e.status !== 'draft' && this.eventEnd(e) >= now)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      events = await this.eventViews(ctx, list);
      announcements = await this.groupPostViews(ctx, g.id, await ctx.repo.listGroupPosts(g.id, 'announcement', 10));
      const weekAgo = new Date(this.now().getTime() - 7 * 86_400_000).toISOString();
      chatRecent = (await ctx.repo.listGroupPostsSince(g.id, 'chat', weekAgo)).filter((p) => !p.removedAt && !this.chatHidden(p)).length;
    }
    const pendingRequests = isModerator ? (await ctx.repo.listGroupMembers(g.id)).filter((m) => m.status === 'pending').length : 0;
    const retryAfter = mem?.status === 'declined' && mem.decidedAt ? new Date(Date.parse(mem.decidedAt) + 30 * 86_400_000).toISOString() : undefined;
    return {
      ...this.groupSummary(ctx.site, g, mem, events.find((e) => e.status === 'published')),
      description: g.description, ...(g.website ? { website: g.website } : {}), questions: g.questions,
      events, announcements, chat: this.groupChatAccess(ctx, mem), chatRecent, isModerator, pendingRequests,
      ...(retryAfter && retryAfter > now ? { retryAfter } : {}),
      ...(mem?.role === 'moderator' && mem.status === 'approved' && this.modQuietDays(mem) >= GROUP_MOD_NUDGE_DAYS
        ? { modStepDownAt: new Date(this.now().getTime() + (GROUP_MOD_STEP_DOWN_DAYS - this.modQuietDays(mem)) * 86_400_000).toISOString() } : {}),
    };
  }

  /** Ask to join. A moderator approves. A declined request can be sent again after 30 days. */
  async joinGroup(ctx: MemberCtx, id: string, answers: string[] = []): Promise<GroupView> {
    const g = await this.activeGroup(ctx, id);
    const mem = await this.myMembership(ctx, g.id);
    if (mem?.status === 'approved' || mem?.status === 'pending') return this.group(ctx, g.id);
    if (mem?.status === 'declined' && mem.decidedAt && Date.parse(mem.decidedAt) + 30 * 86_400_000 > this.now().getTime()) {
      throw new RuleError('declined', 'The moderators declined your request. You can ask again 30 days after that.');
    }
    const clean = g.questions.map((_, i) => String(answers?.[i] ?? '').trim().slice(0, 500));
    if (clean.some((a) => !a)) throw new RuleError('answers', 'Answer each question so the moderators know a little about you.');
    if (clean.some((a) => findContactInfo(a).length)) throw new RuleError('contact', 'Leave contact details out of your answers.');
    await ctx.repo.saveGroupMember({ groupId: g.id, memberId: ctx.me.id, role: 'member', status: 'pending', answers: clean, at: this.iso() });
    this.changed();
    return this.group(ctx, g.id);
  }

  /** Leave a group, or take back a request. Owners hand the group over in Owner Admin first. */
  async leaveGroup(ctx: MemberCtx, id: string): Promise<GroupView> {
    const g = await this.activeGroup(ctx, id);
    const mem = await this.myMembership(ctx, g.id);
    if (mem?.role === 'owner' && mem.status === 'approved') throw new RuleError('owner', 'Ask the site admin to hand the group to someone else before you leave.');
    if (mem && mem.status !== 'declined') await ctx.repo.deleteGroupMember(g.id, ctx.me.id);
    this.changed();
    return this.group(ctx, g.id);
  }

  async groupChat(ctx: MemberCtx, id: string): Promise<GroupChat> {
    const g = await this.activeGroup(ctx, id);
    const access = this.groupChatAccess(ctx, await this.myMembership(ctx, g.id));
    if (!access.allowed) return { access, posts: [] };
    const posts = (await ctx.repo.listGroupPosts(g.id, 'chat', 100)).reverse();
    return { access, posts: await this.groupPostViews(ctx, g.id, posts) };
  }

  async postGroupChat(ctx: MemberCtx, id: string, raw: string): Promise<GroupChat> {
    const g = await this.activeGroup(ctx, id);
    const mem = await this.myMembership(ctx, g.id);
    const access = this.groupChatAccess(ctx, mem);
    if (!access.allowed) throw new RuleError(access.upgradeTo ? 'upgrade_required' : 'chat_closed', access.reason ?? 'You can’t post here.', access.upgradeTo ? 402 : 403);
    const body = String(raw ?? '').trim();
    if (!body) throw new RuleError('empty', 'Write something first.');
    if (body.length > 1000) throw new RuleError('too_long', 'Chat posts can be up to 1,000 characters.');
    const minuteAgo = new Date(this.now().getTime() - 60_000).toISOString();
    const lastMinute = (await ctx.repo.listGroupPostsSince(g.id, 'chat', minuteAgo)).filter((p) => p.memberId === ctx.me.id);
    if (lastMinute.length >= ctx.site.settings.messageLimits.messagesPerMinute) throw new RuleError('throttled', 'You are posting too quickly. Please wait a minute.', 429);
    // The same rules as profiles (chat-check.ts), plus taught words and, on niche sites, WhatBox AI's gawker score.
    // A post that breaks them is saved hidden: the group never sees it and the author goes to Moderation → Chat.
    const hits = chatContentHits(ctx.site, body);
    const taught = await this.taughtHits(ctx.site, ctx.repo, body);
    if (taught.length) hits.push({ code: 'taught', label: CHAT_HIT_LABEL.taught, found: taught.map((h) => `"${h.found}" (${h.issues.map(issueLabel).join(', ')})`).join('; ') });
    if (!hits.length) {
      const ai = await this.aiGawker(ctx.site, body);
      if (ai) hits.push({ code: 'ai_gawker', label: CHAT_HIT_LABEL.ai_gawker, found: `${Math.round(ai.score * 100)}%` });
    }
    if (hits.length) throw await this.hideChatPost(ctx, g, body, hits);
    await ctx.repo.saveGroupPost({ id: randomId('gp_'), groupId: g.id, memberId: ctx.me.id, kind: 'chat', body, at: this.iso() });
    this.changed();
    return this.groupChat(ctx, g.id);
  }

  /** Hidden by the chat rules and not shown after all by an admin. */
  private chatHidden(p: GroupPost) { return !!p.hidden && !p.restoredAt; }

  /**
   * A post that broke the chat rules: saved hidden (the group never sees it), the member's Chat review item gets it,
   * and it counts as a warning. Two warnings, then their group chat pauses for 7 days.
   */
  private async hideChatPost(ctx: MemberCtx, g: Group, body: string, hits: ChatHit[]): Promise<RuleError> {
    const now = this.iso();
    const post: GroupPost = {
      id: randomId('gp_'), groupId: g.id, memberId: ctx.me.id, kind: 'chat', body, at: now,
      hidden: { reasons: hits.map((h) => h.label), codes: hits.map((h) => h.code) },
    };
    await ctx.repo.saveGroupPost(post);
    const strikes = [...this.recentChatStrikes(ctx.me), now];
    const pause = strikes.length >= 3;
    ctx.me = {
      ...ctx.me, groupChatHidden: (ctx.me.groupChatHidden ?? 0) + 1,
      ...(pause ? { groupChatStrikes: [], groupChatPausedUntil: new Date(this.now().getTime() + 7 * 86_400_000).toISOString() } : { groupChatStrikes: strikes }),
    };
    await ctx.repo.saveMember(ctx.me);
    await this.queueChatReview(ctx.repo, ctx.me.id, post, hits, pause);
    this.changed();
    const why = chatHiddenMessage(hits);
    if (pause) return new RuleError('chat_paused', `${why} Your group chat is now paused for 7 days because posts of yours keep breaking the group chat rules.`, 403);
    const upgrade = hits.some((h) => h.code === 'contact') && this.tierOf(ctx.me) === 'free' && ctx.site.settings.membership.paywallEnabled
      ? ` With ${ctx.site.settings.membership.tiers.paid.label} you can share contact details in private messages.` : '';
    return new RuleError('contact_blocked', strikes.length === 1
      ? `${why} This is warning 1 of 2.${upgrade}`
      : `${why} This is your last warning: one more and your group chat pauses for 7 days.`, 422);
  }

  /** One Chat review item per member: while it waits, new hidden posts are added to it; once decided, the next one reopens it. */
  private async queueChatReview(repo: SiteRepo, memberId: string, post: GroupPost, hits: ChatHit[], paused: boolean) {
    const id = `mod_chat_${memberId}`;
    const cur = await repo.getModeration(id);
    const waiting = cur?.status === 'pending';
    const postIds = [...(waiting ? cur!.chatPostIds ?? [] : []), post.id].slice(-50);
    const reasons = [...new Set([...(waiting ? cur!.reasons : []), ...hits.map((h) => h.label), ...(paused ? ['group chat paused 7 days'] : [])])];
    const signals = [...(waiting ? cur!.signals ?? [] : []), ...hits.filter((h) => h.found).map((h) => `${h.label}: ${h.found}`)];
    await repo.saveModeration({
      id, kind: 'chat', refId: memberId, memberId, status: 'pending', createdAt: waiting ? cur!.createdAt : this.iso(),
      summary: postIds.length === 1 ? '1 group chat post hidden' : `${postIds.length} group chat posts hidden`,
      reasons, signals: [...new Set(signals)].slice(-8), chatPostIds: postIds,
    });
  }

  /** Moderators: the group's hidden chat posts from the last 30 days (contact details blanked), to see who is misusing the chat. */
  async groupHiddenPosts(ctx: MemberCtx, id: string): Promise<HiddenChatPost[]> {
    const { g } = await this.requireGroupMod(ctx, id);
    const since = new Date(this.now().getTime() - 30 * 86_400_000).toISOString();
    const posts = (await ctx.repo.listGroupPostsSince(g.id, 'chat', since)).filter((p) => p.hidden).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100);
    const names = new Map((await ctx.repo.getMembers([...new Set(posts.map((p) => p.memberId))])).map((m) => [m.id, m]));
    const roles = new Map((await ctx.repo.listGroupMembers(g.id)).filter((m) => m.status === 'approved').map((m) => [m.memberId, m.role]));
    return posts.filter((p) => names.get(p.memberId)?.status === 'active')
      .map((p) => ({ ...this.hiddenPostView(p, g.name, names.get(p.memberId)!.displayName), authorRole: roles.get(p.memberId) ?? null }));
  }

  private hiddenPostView(p: GroupPost, groupName: string, displayName: string, opts: { full?: boolean } = {}): HiddenChatPost {
    // Organizers are members too: they see why, never the phone number or email itself. Admins see the post as written.
    const body = opts.full ? p.body : redactContactInfo(foldLookalikes(p.body), '[contact info]');
    return {
      id: p.id, groupId: p.groupId, groupName, memberId: p.memberId, displayName: displayName || 'Unnamed member', body, at: p.at, reasons: p.hidden?.reasons ?? [],
      ...(p.restoredAt ? { restoredAt: p.restoredAt } : {}), ...(p.removedAt ? { removedAt: p.removedAt } : {}),
    };
  }

  /** The author or a moderator takes a post down. */
  async removeGroupPost(ctx: MemberCtx, id: string, postId: string): Promise<{ ok: boolean }> {
    const g = await this.activeGroup(ctx, id);
    const p = await ctx.repo.getGroupPost(String(postId ?? ''));
    if (!p || p.groupId !== g.id || p.removedAt) throw new RuleError('not_found', 'Post not found.', 404);
    const myMem = await this.myMembership(ctx, g.id);
    if (p.memberId !== ctx.me.id && !this.isGroupMod(myMem)) throw new RuleError('forbidden', 'Only the author or a moderator can remove this.', 403);
    if (p.memberId !== ctx.me.id && myMem?.role !== 'owner') {
      const authorRole = (await ctx.repo.listGroupMembers(g.id)).find((m) => m.memberId === p.memberId && m.status === 'approved')?.role;
      if (authorRole === 'owner') throw new RuleError('forbidden', 'Only the organizer or the site admin can remove the organizer’s posts.', 403);
    }
    await ctx.repo.saveGroupPost({ ...p, removedAt: this.iso(), removedBy: ctx.me.id });
    if (p.memberId !== ctx.me.id) await this.touchMod(ctx, g.id);
    this.changed();
    return { ok: true };
  }

  async postGroupAnnouncement(ctx: MemberCtx, id: string, raw: string): Promise<GroupView> {
    const { g } = await this.requireGroupMod(ctx, id);
    const body = String(raw ?? '').trim();
    if (body.length < 3) throw new RuleError('empty', 'Write the announcement first.');
    if (body.length > 2000) throw new RuleError('too_long', 'Announcements can be up to 2,000 characters.');
    if (findContactInfo(body).length) throw new RuleError('contact', 'Leave contact details out of announcements. Members can reach you through the site.');
    await ctx.repo.saveGroupPost({ id: randomId('gp_'), groupId: g.id, memberId: ctx.me.id, kind: 'announcement', body, at: this.iso() });
    await this.touchMod(ctx, g.id);
    this.changed();
    return this.group(ctx, g.id);
  }

  async groupRequests(ctx: MemberCtx, id: string): Promise<GroupJoinRequest[]> {
    const { g } = await this.requireGroupMod(ctx, id);
    const pending = (await ctx.repo.listGroupMembers(g.id)).filter((m) => m.status === 'pending').sort((a, b) => a.at.localeCompare(b.at));
    const members = (await ctx.repo.getMembers(pending.map((p) => p.memberId))).filter((m) => m.status === 'active');
    const cards = new Map((await this.cards(ctx, members)).map((c) => [c.id, c]));
    const hidden = new Set(members.filter((m) => hiddenFromGroups(ctx.site, m)).map((m) => m.id));
    const vet = await this.groupVetting(ctx.site, ctx.repo, g, pending);
    return pending.filter((p) => cards.has(p.memberId)).map((p) => {
      const c = cards.get(p.memberId)!;
      return {
        memberId: c.id, displayName: c.displayName, mainPhoto: c.mainPhoto, age: c.age, city: c.place, at: p.at,
        ...(hidden.has(c.id) ? { hiddenFromGroups: true } : {}),
        answers: g.questions.map((q, i) => ({ question: q, answer: p.answers[i] ?? '' })),
        vetting: vet.get(p.memberId) ?? [],
      };
    });
  }

  async decideGroupRequest(ctx: MemberCtx, id: string, memberId: string, decision: 'approve' | 'decline'): Promise<GroupJoinRequest[]> {
    const { g } = await this.requireGroupMod(ctx, id);
    if (decision !== 'approve' && decision !== 'decline') throw new RuleError('bad_decision', 'Approve or decline.');
    const m = (await ctx.repo.listGroupMembers(g.id)).find((x) => x.memberId === memberId && x.status === 'pending');
    if (!m) throw new RuleError('not_found', 'That request was already handled.', 404);
    await ctx.repo.saveGroupMember({ ...m, status: decision === 'approve' ? 'approved' : 'declined', decidedAt: this.iso(), decidedBy: ctx.me.id });
    await this.touchMod(ctx, g.id);
    this.changed();
    return this.groupRequests(ctx, g.id);
  }

  async groupRoster(ctx: MemberCtx, id: string): Promise<GroupRosterRow[]> {
    const { g } = await this.requireGroupMod(ctx, id);
    const rows = (await ctx.repo.listGroupMembers(g.id)).filter((m) => m.status === 'approved');
    const members = (await ctx.repo.getMembers(rows.map((r) => r.memberId))).filter((m) => m.status === 'active');
    const cards = new Map((await this.cards(ctx, members)).map((c) => [c.id, c]));
    // Only moderators get here, so members who hid from Groups stay listed for them, marked.
    const hidden = new Set(members.filter((m) => hiddenFromGroups(ctx.site, m)).map((m) => m.id));
    const order: Record<GroupRole, number> = { owner: 0, moderator: 1, member: 2 };
    return rows.filter((r) => cards.has(r.memberId))
      .map((r) => ({
        memberId: r.memberId, displayName: cards.get(r.memberId)!.displayName, mainPhoto: cards.get(r.memberId)!.mainPhoto, role: r.role, since: r.decidedAt ?? r.at,
        ...(r.role !== 'member' ? { quietDays: this.modQuietDays(r) } : {}),
        ...(hidden.has(r.memberId) ? { hiddenFromGroups: true } : {}),
      }))
      .sort((a, b) => order[a.role] - order[b.role] || a.displayName.localeCompare(b.displayName));
  }

  /** Moderators remove ordinary members; the organizer can also remove moderators. The organizer is changed in Owner Admin. */
  async removeGroupMember(ctx: MemberCtx, id: string, memberId: string): Promise<GroupRosterRow[]> {
    const { g, mem } = await this.requireGroupMod(ctx, id);
    const m = (await ctx.repo.listGroupMembers(g.id)).find((x) => x.memberId === memberId);
    if (!m) throw new RuleError('not_found', 'Not in this group.', 404);
    if (m.role === 'owner') throw new RuleError('forbidden', 'The organizer is changed by the site admin.', 403);
    if (m.role === 'moderator' && mem.role !== 'owner') throw new RuleError('forbidden', 'Only the organizer can remove a moderator.', 403);
    await ctx.repo.deleteGroupMember(g.id, memberId);
    await this.touchMod(ctx, g.id);
    this.changed();
    return this.groupRoster(ctx, g.id);
  }

  /** The organizer and moderators edit the group's page. Only the organizer renames it; its web address stays the same. */
  async updateGroupPage(ctx: MemberCtx, id: string, patch: GroupPagePatch): Promise<GroupView> {
    const { g, mem } = await this.requireGroupMod(ctx, id);
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
    if (mem.role !== 'owner') {
      // Moderators edit the words; the name, look, link and join questions are the organizer's.
      const changes = (k: 'website' | 'color') => patch[k] !== undefined && (str(patch[k], 300) || undefined) !== g[k];
      if (changes('website') || changes('color') || (Array.isArray(patch.questions) && JSON.stringify(patch.questions.map((q) => String(q).trim()).filter(Boolean)) !== JSON.stringify(g.questions)))
        throw new RuleError('forbidden', 'Only the organizer can change the color, website or join questions.', 403);
    }
    const next: Group = { ...g };
    const name = str(patch.name, 80);
    if (name !== undefined && name !== g.name) {
      if (mem.role !== 'owner') throw new RuleError('forbidden', 'Only the organizer can rename the group.', 403);
      if (name.length < 3) throw new RuleError('bad_name', 'Give the group a name.');
      next.name = name;
    }
    const summary = str(patch.summary, 200); if (summary !== undefined) next.summary = summary;
    const description = str(patch.description, 5000); if (description !== undefined) next.description = description;
    const meets = str(patch.meets, 80);
    if (meets !== undefined) { if (meets) next.meets = meets; else delete next.meets; }
    const website = str(patch.website, 300);
    if (website !== undefined) {
      if (website && !/^https:\/\/[^\s]+$/i.test(website)) throw new RuleError('bad_link', 'The website must start with https://');
      if (website) next.website = website; else delete next.website;
    }
    if (Array.isArray(patch.questions)) next.questions = patch.questions.map((q) => str(q, 200) ?? '').filter(Boolean).slice(0, 3);
    if (patch.color !== undefined) {
      if (patch.color && !GROUP_COLORS.some((c) => c.value === patch.color)) throw new RuleError('bad_color', 'Pick one of the colors shown.');
      if (patch.color) next.color = patch.color; else delete next.color;
    }
    for (const text of [next.name, next.summary, next.description, next.meets ?? '', ...next.questions]) {
      if (findContactInfo(text).length) throw new RuleError('contact', 'Leave phone numbers, emails and social handles out of the group page. Members can message you on the site, and the website link is for your group\'s own site.');
    }
    next.updatedAt = this.iso();
    await ctx.repo.saveGroup(next);
    await this.touchMod(ctx, g.id);
    this.changed();
    return this.group(ctx, g.id);
  }

  /** The organizer adds, replaces or removes the group's logo. The API has already resized it to a PNG
   *  (and cleared a plain background when asked). Moderators can't: the look is the organizer's, like the color. */
  async setGroupLogo(ctx: MemberCtx, id: string, file: { data: Uint8Array; contentType: string; width?: number; height?: number } | null): Promise<GroupView> {
    const { g, mem } = await this.requireGroupMod(ctx, id);
    if (mem.role !== 'owner') throw new RuleError('forbidden', 'Only the organizer can change the logo.', 403);
    await this.storeGroupLogo(ctx.site, ctx.repo, g, file, false);
    await this.touchMod(ctx, g.id);
    this.changed();
    return this.group(ctx, g.id);
  }

  /** Shared by organizers and the Owner Admin. The logo is public on the group's page, so WhatBox AI must
   *  find it safe: no adult content, no phone numbers, emails, social handles or QR codes (a web address is
   *  fine, the group's page links its own site anyway). If WhatBox AI is down, members are asked to try
   *  later; admins are trusted to have looked at it. */
  private async storeGroupLogo(site: Site, repo: SiteRepo, g: Group, file: { data: Uint8Array; contentType: string; width?: number; height?: number } | null, byAdmin: boolean) {
    const old = g.logoKey;
    const next: Group = { ...g, updatedAt: this.iso() };
    if (file) {
      if (!this.deps.photos) throw new RuleError('no_storage', 'Photo storage is not configured.', 500);
      if (file.data.byteLength > PHOTO_MAX_BYTES) throw new RuleError('too_big', 'Logos can be up to 10 MB.', 413);
      if (this.deps.photoChecker && aiPhotoCheckOn(site)) {
        let ai: PhotoCheck | null = null;
        try {
          ai = await this.deps.photoChecker.check(site, file.data, ['adult', 'contact']);
          await this.deps.control.recordUsage(site.id, 'ai_photo', 1, this.iso()).catch(() => {});
        } catch {
          if (!byAdmin) throw new RuleError('ai_unavailable', 'We could not check the logo just now. Try again in a few minutes.', 503);
        }
        if (ai) {
          if (ai.rating !== 'safe') throw new RuleError('ai_explicit', 'This image looks too adult for a group logo. Groups are shown on the public site, so try a different image.');
          const contact = ai.contactKinds.filter((k) => k !== 'url');
          if (contact.length) throw new RuleError('contact', 'The logo seems to have contact details on it (a phone number, email, social handle or QR code). Use a version without them.');
          if (ai.sexualText?.length) throw new RuleError('ai_explicit', 'The logo has wording that isn\'t allowed. Try a different image.');
        }
      }
      if (file.width && file.height) next.logoAspect = Math.round((file.width / file.height) * 100) / 100; else delete next.logoAspect;
      next.logoKey = `groups/${g.id.replace(/[^A-Za-z0-9_-]/g, '')}-${randomId('logo_').replace(/[^A-Za-z0-9_-]/g, '')}`;
      await this.deps.photos.put(site, next.logoKey, file.data, file.contentType);
      await this.deps.control.recordUsage(site.id, 'storage_mb', Math.max(1, Math.ceil(file.data.byteLength / 1_048_576)), this.iso()).catch(() => {});
    } else {
      delete next.logoKey;
      delete next.logoAspect;
    }
    await repo.saveGroup(next);
    if (old && old !== next.logoKey) await this.deps.photos?.delete(site, old).catch(() => {});
    return next;
  }

  /** The organizer makes an approved member a moderator, or a moderator a member again. */
  async setGroupModerator(ctx: MemberCtx, id: string, memberId: string, on: boolean): Promise<GroupRosterRow[]> {
    const { g, mem } = await this.requireGroupMod(ctx, id);
    if (mem.role !== 'owner') throw new RuleError('forbidden', 'Only the organizer can choose moderators.', 403);
    const m = (await ctx.repo.listGroupMembers(g.id)).find((x) => x.memberId === memberId && x.status === 'approved');
    if (!m) throw new RuleError('not_found', 'Not in this group.', 404);
    if (m.role === 'owner') throw new RuleError('forbidden', 'The organizer is changed by the site admin.', 403);
    const now = this.iso();
    if (on && m.role === 'member') await ctx.repo.saveGroupMember({ ...m, role: 'moderator', modSince: now, modActiveAt: undefined, steppedDownAt: undefined });
    if (!on && m.role === 'moderator') await ctx.repo.saveGroupMember({ ...m, role: 'member' });
    await this.touchMod(ctx, g.id);
    this.changed();
    return this.groupRoster(ctx, g.id);
  }

  /** Moderators post (or cancel) their group's events. Only the group's members see them. */
  async saveGroupEvent(ctx: MemberCtx, id: string, input: Partial<SiteEvent>): Promise<GroupView> {
    const { g } = await this.requireGroupMod(ctx, id);
    const prev = input.id ? await ctx.repo.getEvent(input.id) : null;
    if (input.id && (!prev || prev.groupId !== g.id)) throw new RuleError('not_found', 'Event not found.', 404);
    const status = input.status === 'cancelled' ? 'cancelled' : 'published';
    for (const k of ['title', 'summary', 'details', 'venue'] as const) {
      if (typeof input[k] === 'string' && findContactInfo(input[k] as string).length) throw new RuleError('contact', 'Leave contact details out of the event. Members can message you on the site.');
    }
    const e = this.buildEvent({ ...input, status, featured: false }, prev);
    await ctx.repo.saveEvent({ ...e, groupId: g.id, postedBy: prev?.postedBy ?? ctx.me.id });
    await this.touchMod(ctx, g.id);
    this.changed();
    return this.group(ctx, g.id);
  }

  // Public site: groups by region, never who is in them.
  async publicGroups(site: Site): Promise<PublicGroup[]> {
    if (!this.groupsOn(site)) return [];
    const r = await this.repo(site);
    return (await r.listGroups()).filter((g) => g.status === 'active' && g.publicPage)
      .sort((a, b) => a.country.localeCompare(b.country) || a.region.localeCompare(b.region) || a.name.localeCompare(b.name))
      .map((g) => ({
        slug: g.slug, name: g.name, area: g.area, city: g.city, region: g.region, country: g.country, summary: g.summary,
        description: g.description, ...(g.meets ? { meets: g.meets } : {}), ...(g.website ? { website: g.website } : {}),
        ...this.groupLogoUrl(site, g), updatedAt: g.updatedAt,
      }));
  }

  private async profileEvents(ctx: MemberCtx, memberId: string): Promise<ProfileEvent[]> {
    const going = (await ctx.repo.listRsvpsOf(memberId)).filter((r) => r.status === 'going');
    if (!going.length) return [];
    const now = this.iso();
    // A group's events show only to members of that group, so a profile never reveals a group to outsiders.
    const groups = await this.approvedGroupIds(ctx);
    const evs = (await ctx.repo.listEvents()).filter((e) => e.status === 'published' && going.some((r) => r.eventId === e.id) && (!e.groupId || groups.has(e.groupId)));
    return evs
      .map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt, city: e.city, online: e.online, past: this.eventEnd(e) < now }))
      .sort((a, b) => Number(a.past) - Number(b.past) || (a.past ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt)))
      .slice(0, 12);
  }

  // ---------------- Likes, views, blocks, reports ----------------

  async like(ctx: MemberCtx, id: string, on: boolean) {
    this.requireComplete(ctx);
    await this.other(ctx, id);
    if (on) await this.requireTalkedBefore(ctx, id);
    // Priority comes from the sender's tier (VIP by default), not from a per-like purchase.
    const vip = on && this.isPriority(ctx);
    if (on) await ctx.repo.addLike({ fromId: ctx.me.id, toId: id, at: this.iso(), vip: vip || undefined });
    else await ctx.repo.removeLike(ctx.me.id, id);
    if (on) await this.checkOutreach(ctx);
    this.changed();
    const mutual = on && (await ctx.repo.listLikesFrom(id)).some((l) => l.toId === ctx.me.id);
    if (on) {
      if (mutual) { this.emit(ctx, id, { type: 'match', otherId: ctx.me.id }); this.emit(ctx, ctx.me.id, { type: 'match', otherId: id }); }
      else this.emit(ctx, id, { type: 'like', fromId: ctx.me.id, vip });
    }
    return { liked: on, mutual, vip };
  }

  async pass(ctx: MemberCtx, id: string) {
    this.requireComplete(ctx);
    await ctx.repo.addPass({ fromId: ctx.me.id, toId: id, at: this.iso() });
    this.changed();
    return { ok: true };
  }

  private tierOf(m: Member): Tier {
    return m.tier ?? ((m as { premium?: boolean }).premium ? 'paid' : 'free');
  }

  private perms(ctx: MemberCtx): TierPerms {
    return effectivePerms(ctx.site.settings.membership, this.tierOf(ctx.me));
  }

  private isPriority(ctx: MemberCtx) {
    return ctx.site.settings.membership.tiers[this.tierOf(ctx.me)].priorityLikes;
  }

  private upgradeError(ctx: MemberCtx, test: (p: TierPerms) => boolean, what: string) {
    const t = tierFor(ctx.site.settings.membership, test);
    return new RuleError('upgrade_required', t ? `Upgrade to ${ctx.site.settings.membership.tiers[t].label} to ${what}.` : `Your membership can't ${what}.`, 402);
  }

  private canRead(ctx: MemberCtx, msg: Message) {
    return msg.fromId === ctx.me.id || this.perms(ctx).readMessagesFrom.includes(msg.senderTier ?? 'free');
  }

  // The preview's in-memory hub, so the local client can subscribe without a server.
  localEvents(): LocalEventHub | undefined {
    return this.deps.events instanceof LocalEventHub ? this.deps.events : undefined;
  }

  private async currentSub(ctx: MemberCtx) {
    const subs = (await ctx.repo.listSubscriptions(ctx.me.id)).filter((s) => s.status !== 'pending' && s.status !== 'expired')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const s = subs[0];
    return s ? { tier: s.tier, status: s.status, currentPeriodEnd: s.currentPeriodEnd, provider: s.provider } : undefined;
  }

  private emit(ctx: MemberCtx, memberId: string, ev: MemberEvent) {
    try { this.deps.events?.emit(ctx.site, memberId, ev); } catch { /* delivery is best effort */ }
  }

  async registerPush(ctx: MemberCtx, token: string, platform: 'ios' | 'android' | 'web') {
    if (!/^[\w\[\]:.\-]{10,300}$/.test(token)) throw new RuleError('bad_token', 'Invalid push token.');
    await ctx.repo.savePushToken({ memberId: ctx.me.id, token, platform, at: this.iso() });
    return { ok: true };
  }

  private units(ctx: MemberCtx): Units {
    return ctx.me.units ?? ctx.site.settings.units;
  }

  // ---------------- "See translation" (language.ts) ----------------

  /** The language to offer a translation from, when the text isn't in one the reader reads. Never offered
   *  where translation isn't set up. Detection runs locally; nothing is sent anywhere until someone taps. */
  private translationOffer(text: string | undefined, reads: string[]): string | undefined {
    if (!this.deps.translator) return undefined;
    return offerTranslation(this.deps.languageDetector ?? simpleDetector, text, reads);
  }
  private langOf(lang: string | undefined) { return lang ? { lang } : {}; }

  /** A profile's text as the reader may see it: About me, or an answer shown on the profile (admins: any answer). */
  private profileText(site: Site, m: Member, field: string, admin: boolean): string {
    if (field === 'about') return m.about;
    const partner = field.startsWith('partner.');
    const key = partner ? field.slice(8) : field;
    const def = site.fields.find((f) => f.key === key);
    if (!def || def.type !== 'text' || (!admin && def.showOnProfile === false)) throw new RuleError('not_found', 'Nothing to translate.', 404);
    const v = (partner ? m.partner?.fields : m.fields)?.[key];
    if (typeof v !== 'string' || !v) throw new RuleError('not_found', 'Nothing to translate.', 404);
    return v;
  }

  /** Translates a profile's text or a message for the signed-in member, into their main language. */
  async translate(ctx: MemberCtx, ref: TranslateRef): Promise<Translation> {
    this.requireComplete(ctx);
    const to = memberLanguages(ctx.me)[0];
    if ('messageId' in ref) {
      const msg = await ctx.repo.getMessage(String(ref.messageId));
      const mine = msg?.fromId === ctx.me.id;
      if (!msg || (!mine && msg.toId !== ctx.me.id) || (msg.held && !mine) || msg.deletedBy?.[ctx.me.id]) throw new RuleError('not_found', 'Message not found.', 404);
      const otherId = mine ? msg.toId : msg.fromId;
      await this.other(ctx, otherId);
      if (!mine && !this.canRead(ctx, msg)) throw new RuleError('sealed', 'Upgrade to read this message first.', 403);
      // The reader's own view of it: contact details stay hidden unless both chose to share.
      const shared = await this.contactShared(ctx, otherId);
      const body = mine ? msg.body : this.renderBody(msg.body, shared.me && shared.them);
      return this.translateText(ctx.site, ctx.repo, msg.fromId, body, to, ctx.me.id);
    }
    const m = ref.memberId === ctx.me.id ? ctx.me : await this.other(ctx, String(ref.memberId));
    return this.translateText(ctx.site, ctx.repo, m.id, this.profileText(ctx.site, m, String(ref.field), false), to, ctx.me.id);
  }

  /** Admin profile and message views: translates into English. */
  async adminTranslate(admin: AdminUser, siteId: string, ref: TranslateRef): Promise<Translation> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    if ('messageId' in ref) {
      const msg = await repo.getMessage(String(ref.messageId));
      if (!msg) throw new RuleError('not_found', 'Message not found.', 404);
      return this.translateText(site, repo, msg.fromId, msg.body, ADMIN_READS[0], 'admin:' + admin.id);
    }
    const m = await repo.getMember(String(ref.memberId));
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    return this.translateText(site, repo, m.id, this.profileText(site, m, String(ref.field), true), ADMIN_READS[0], 'admin:' + admin.id);
  }

  /** Each text is translated once per language and kept in the site's own database (erased with its writer). */
  private async translateText(site: Site, repo: SiteRepo, writerId: string, text: string, to: string, readerKey: string): Promise<Translation> {
    const translator = this.deps.translator;
    if (!translator) throw new RuleError('no_translation', "Translation isn't available here yet.", 503);
    const trimmed = text.trim().slice(0, TRANSLATE_MAX);
    if (!trimmed) throw new RuleError('not_found', 'Nothing to translate.', 404);
    const id = 'tr_' + (await hmacHex(await this.keys.siteKey(site.id), `translate:${to}:${trimmed}`)).slice(0, 48);
    const view = (t: { text: string; from: string }): Translation => ({ text: t.text, from: t.from, fromName: languageName(t.from), to, toName: languageName(to) });
    const hit = await repo.getTranslation(id);
    if (hit) return view(hit);
    await this.limit(`translate:${site.id}:${readerKey}`, 3600, TRANSLATE_PER_HOUR, "You've translated a lot in the last hour. Please try again a little later.");
    let r: { text: string; from: string };
    try { r = await translator.translate(trimmed, to); }
    catch (e) {
      if (e instanceof RuleError) throw e;
      console.error('[translate]', (e as Error).message);
      throw new RuleError('translate_failed', "Translation isn't available right now. Please try again later.", 503);
    }
    const from = normalizeLanguage(r.from) ?? 'und';
    // Already in the reader's language: show the original as it is.
    const out = { text: from === to ? trimmed : r.text, from };
    await repo.saveTranslation({ id, memberId: writerId, at: this.iso(), from: out.from, to, text: out.text });
    return view(out);
  }

  private fieldText(ctx: MemberCtx, def: ProfileFieldDef, v: Member['fields'][string]): string {
    if (def.type === 'height' && typeof v === 'number') return formatHeight(v, this.units(ctx));
    return Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v);
  }

  private score(ctx: MemberCtx, m: Member, hasPhoto: boolean, vipLikedMe: boolean) {
    return scoreCandidate({
      viewer: ctx.me, cand: m, hasPhoto, vipLikedViewer: vipLikedMe, now: this.now(),
      newMemberDays: ctx.site.settings.discover.newMemberDays,
    });
  }

  // Quick review stack: photo one plus a short summary, best candidates first.
  async discover(ctx: MemberCtx, limit = 20): Promise<DiscoverCard[]> {
    this.requireComplete(ctx);
    this.requireDating(ctx);
    const now = this.now();
    const year = now.getUTCFullYear();
    const since = new Date(now.getTime() - ctx.site.settings.discover.passCooldownDays * 86_400_000).toISOString();
    const skip = new Set<string>([
      ctx.me.id,
      ...(await this.blockedIds(ctx)),
      ...(await ctx.repo.listLikesFrom(ctx.me.id)).map((l) => l.toId),
      ...(await ctx.repo.listPassesFrom(ctx.me.id, since)).map((p) => p.toId),
    ]);
    // Pass 1 uses every preference. If that runs short, pass 2 relaxes only the ones the member marked
    // "preferred", and those people are labelled so it's clear why they're showing up.
    const strict = { ...DEFAULT_STRICT, ...ctx.me.strict };
    const miles = ctx.me.maxMiles === undefined ? 100 : ctx.me.maxMiles;
    const hasLoc = !!(ctx.me.lat || ctx.me.lng);
    const box = (within: number | null) => {
      if (!within || !hasLoc) return undefined;
      const dLat = within / 69, dLng = within / (69 * Math.max(0.2, Math.cos((ctx.me.lat * Math.PI) / 180)));
      return { minLat: ctx.me.lat - dLat, maxLat: ctx.me.lat + dLat, minLng: ctx.me.lng - dLng, maxLng: ctx.me.lng + dLng };
    };
    // seeksBack: never show someone who isn't looking for the viewer's gender (or couple mix), even when stretching.
    const inNiche = (m: Member) => (!!ctx.me.showEveryone || !outsideNiche(ctx.site, m)) && !m.nicheReview?.hold?.length && !hiddenFromDating(ctx.site, m) && seeksBack(m, ctx.me);
    const couples = couplesOn(ctx.site);
    const inPrefs = (m: Member) => seeks(ctx.me, m) && fitsAges(m, year, ctx.me.ageMin, ctx.me.ageMax) && (!miles || !hasLoc || milesBetween(ctx.me, m) <= miles);
    let rows = (await ctx.repo.queryMembers({
      excludeIds: [...skip], genders: couples ? undefined : ctx.me.seeking,
      birthYearMin: couples ? undefined : year - ctx.me.ageMax, birthYearMax: couples ? undefined : year - ctx.me.ageMin,
      bbox: box(miles), onlyComplete: true,
    })).filter(inPrefs).filter(inNiche);
    const stretched = new Map<string, string>();
    if (rows.length < limit && !(strict.seeking && strict.age && strict.distance)) {
      const more = (await ctx.repo.queryMembers({
        excludeIds: [...skip, ...rows.map((r) => r.id)],
        genders: strict.seeking && !couples ? ctx.me.seeking : undefined,
        birthYearMin: strict.age && !couples ? year - ctx.me.ageMax : undefined, birthYearMax: strict.age && !couples ? year - ctx.me.ageMin : undefined,
        bbox: strict.distance ? box(miles) : undefined, onlyComplete: true,
      })).filter((m) => !strict.distance || !miles || !hasLoc || milesBetween(ctx.me, m) <= miles).filter(inNiche)
        .filter((m) => (!strict.seeking || seeks(ctx.me, m)) && (!strict.age || fitsAges(m, year, ctx.me.ageMin, ctx.me.ageMax)));
      for (const m of more) {
        const why = !seeks(ctx.me, m) ? 'Outside who you said you want to meet'
          : !fitsAges(m, year, ctx.me.ageMin, ctx.me.ageMax) ? 'Outside your age range'
          : 'Farther than your distance';
        stretched.set(m.id, why);
      }
      rows = rows.concat(more);
    }
    const vipFrom = new Set((await ctx.repo.listLikesTo(ctx.me.id)).filter((l) => l.vip).map((l) => l.fromId));
    const cards = await this.cards(ctx, rows);
    const photos = await ctx.repo.listPhotosFor(rows.map((r) => r.id));
    const byId = new Map(rows.map((m) => [m.id, m]));
    const seeGallery = this.perms(ctx).seePublicPhotos;
    const reads = memberLanguages(ctx.me);
    const out: DiscoverCard[] = cards.map((c) => {
      const m = byId.get(c.id)!;
      const facts: string[] = [];
      let interests: string[] = [];
      for (const def of [...ctx.site.fields].sort((a, b) => a.order - b.order)) {
        const v = m.fields[def.key];
        if (v === undefined || v === '' || def.showOnProfile === false || keptPrivate(def, m)) continue;
        if (def.section === 'interests' && Array.isArray(v)) interests = v.slice(0, 4);
        else if (facts.length < 3 && !def.sensitive) facts.push(this.fieldText(ctx, def, v));
      }
      return {
        ...c,
        summary: m.about.length > 180 ? m.about.slice(0, 177) + '…' : m.about,
        ...(() => { const l = this.translationOffer(m.about, reads); return l ? { aboutLang: l } : {}; })(),
        facts, interests,
        publicPhotos: !seeGallery ? [] : photos.filter((p) => p.memberId === m.id && p.kind === 'public' && this.visibleToOthers(ctx.site, p)).slice(0, 3)
          .map((p) => this.photoView(ctx, p, { owner: false })),
        vipLikedMe: vipFrom.has(m.id),
        score: this.score(ctx, m, !!c.mainPhoto, vipFrom.has(m.id)),
        stretch: stretched.get(m.id),
      };
    });
    // Everyone inside the preferences first, then the stretch picks.
    out.sort((a, b) => Number(!!a.stretch) - Number(!!b.stretch) || b.score - a.score);
    return out.slice(0, limit);
  }

  async block(ctx: MemberCtx, id: string, on: boolean) {
    if (on) {
      await ctx.repo.addBlock({ blockerId: ctx.me.id, blockedId: id, at: this.iso() });
      await ctx.repo.removeLike(ctx.me.id, id);
      const a = await ctx.repo.getAccess(ctx.me.id, id);
      if (a?.status === 'granted') await ctx.repo.saveAccess({ ...a, status: 'revoked', updatedAt: this.iso() });
    } else await ctx.repo.removeBlock(ctx.me.id, id);
    this.changed();
    return { blocked: on };
  }

  /** Report a member, or one message they sent me, one of their photos, or one of their group chat posts. Lands in the moderation queue. */
  async report(ctx: MemberCtx, id: string, reason: string, about?: { messageId?: string; photoId?: string; groupPostId?: string }) {
    const target = await ctx.repo.getMember(id);
    if (!target || target.id === ctx.me.id) throw new RuleError('not_found', 'Member not found.', 404);
    let what = '';
    if (about?.messageId) {
      const msg = await ctx.repo.getMessage(about.messageId);
      // only the person a message was sent to can report it
      if (!msg || msg.fromId !== id || msg.toId !== ctx.me.id) throw new RuleError('not_found', 'Message not found.', 404);
      what = 'reported a message';
    } else if (about?.photoId) {
      const ph = await ctx.repo.getPhoto(about.photoId);
      if (!ph || ph.memberId !== id) throw new RuleError('not_found', 'Photo not found.', 404);
      what = `reported a ${ph.kind} photo`;
    } else if (about?.groupPostId) {
      // only members of the group (or its moderators) can report a post in its chat
      const post = await ctx.repo.getGroupPost(about.groupPostId);
      if (!post || post.memberId !== id || post.removedAt) throw new RuleError('not_found', 'Post not found.', 404);
      const mem = await this.myMembership(ctx, post.groupId);
      if (mem?.status !== 'approved') throw new RuleError('not_found', 'Post not found.', 404);
      what = `reported a group chat post: "${post.body.slice(0, 200)}"`;
    }
    const r = { id: randomId('rp_'), reporterId: ctx.me.id, targetId: id, reason: ((what ? `[${what}] ` : '') + reason.trim()).slice(0, 500), at: this.iso() };
    await ctx.repo.saveReport(r);
    const count = await ctx.repo.countReports(id);
    await ctx.repo.saveModeration({
      id: randomId('mod_'), kind: 'report', refId: r.id, memberId: id,
      summary: reason.trim().slice(0, 280) || 'No reason given',
      reasons: [`reported by ${ctx.me.displayName}`, ...(what ? [what] : []), `${count} report${count === 1 ? '' : 's'} total`],
      ...(about?.messageId ? { messageId: about.messageId } : {}),
      ...(about?.photoId ? { photoId: about.photoId } : {}),
      status: 'pending', createdAt: this.iso(),
    });
    this.changed();
    return { ok: true };
  }

  async activity(ctx: MemberCtx, kind: ActivityKind): Promise<ActivityList> {
    if (!['likes', 'views', 'mine', 'favorites'].includes(kind)) throw new RuleError('bad_kind', 'Unknown list.', 404);
    this.requireComplete(ctx);
    const blocked = await this.blockedIds(ctx);
    let entries: { id: string; at: string; vip: boolean }[];
    if (kind === 'likes') entries = (await ctx.repo.listLikesTo(ctx.me.id)).map((l) => ({ id: l.fromId, at: l.at, vip: !!l.vip }));
    else if (kind === 'views') entries = (await ctx.repo.listViewsOf(ctx.me.id)).map((v) => ({ id: v.viewerId, at: v.at, vip: false }));
    else if (kind === 'favorites') entries = (await ctx.repo.listFavoritesFrom(ctx.me.id)).map((f) => ({ id: f.toId, at: f.at, vip: false }));
    else entries = (await ctx.repo.listLikesFrom(ctx.me.id)).map((l) => ({ id: l.toId, at: l.at, vip: !!l.vip }));
    const members = (await ctx.repo.getMembers(entries.map((e) => e.id))).filter((m) => m.status === 'active' && !blocked.has(m.id));
    const byId = new Map(members.map((m) => [m.id, m]));
    entries = entries.filter((e) => byId.has(e.id));
    const perms = this.perms(ctx);
    // A priority like counts as coming from a VIP, so the default Free tier still sees it.
    const canSee = (e: { id: string; vip: boolean }) =>
      kind === 'mine' || kind === 'favorites' || (kind === 'views' ? perms.seeWhoViewed : perms.seeLikesFrom.includes(e.vip ? 'vip' : this.tierOf(byId.get(e.id)!)));
    const visible = entries.filter(canSee);
    const hidden = entries.length - visible.length;
    const ms = ctx.site.settings.membership;
    const up = tierFor(ms, (p) => (kind === 'views' ? p.seeWhoViewed : p.seeLikesFrom.length === 3));
    const cards = new Map((await this.cards(ctx, visible.map((e) => byId.get(e.id)!))).map((c) => [c.id, c]));
    const myLikes = new Set((await ctx.repo.listLikesFrom(ctx.me.id)).map((l) => l.toId));
    const year = this.now().getUTCFullYear();
    const people: ActivityPerson[] = visible.map((e) => {
      const m = byId.get(e.id)!;
      const c = cards.get(e.id)!;
      return {
        ...c, at: e.at, vip: e.vip,
        fitsMe: seeks(ctx.me, m) && fitsAges(m, year, ctx.me.ageMin, ctx.me.ageMax) && (c.miles === null || c.miles <= 100),
        serious: !!m.verifiedAt && !!c.mainPhoto && m.about.length >= 60,
        likedBack: myLikes.has(e.id),
      };
    });
    // Busy inboxes: VIP first, then people who fit what I asked for, then serious profiles, newest first within each.
    const rank = (p: ActivityPerson) => (p.vip ? 4 : 0) + (p.fitsMe ? 2 : 0) + (p.serious ? 1 : 0);
    people.sort((a, b) => (kind === 'mine' || kind === 'favorites' ? 0 : rank(b) - rank(a)) || b.at.localeCompare(a.at));
    return {
      kind, total: entries.length, vipCount: entries.filter((e) => e.vip).length, hidden, locked: hidden > 0, people,
      upgradeLabel: up ? `${ms.tiers[up].label}${ms.tiers[up].priceLabel ? ' · ' + ms.tiers[up].priceLabel : ''}` : '',
    };
  }

  // Preview and dev only. Real members change tier through checkout and the provider's webhook.
  async setTier(ctx: MemberCtx, tier: Tier) {
    if (!this.deps.allowSelfServeTier) throw new RuleError('forbidden', 'Upgrade through checkout.', 403);
    if (!['free', 'paid', 'vip'].includes(tier)) throw new RuleError('bad_tier', 'Unknown membership level.');
    ctx.me.tier = tier;
    delete (ctx.me as { premium?: boolean }).premium;
    await ctx.repo.saveMember(ctx.me);
    this.changed();
    return this.myProfile(ctx);
  }

  // ---------------- Billing ----------------

  private gateway(site: Site): PaymentGateway {
    const prov = site.settings.paymentProvider;
    const g = (prov !== 'none' && this.deps.payments?.[prov]) || this.deps.payments?.['stub'];
    if (!g) throw new RuleError('payments_off', `${site.name} is not taking payments yet.`, 400);
    return g;
  }

  async startCheckout(ctx: MemberCtx, tier: 'paid' | 'vip', urls: { returnUrl: string; cancelUrl: string }) {
    this.requireComplete(ctx);
    if (tier !== 'paid' && tier !== 'vip') throw new RuleError('bad_tier', 'Choose a membership level.');
    if (this.tierOf(ctx.me) === tier) throw new RuleError('already', `You're already on ${ctx.site.settings.membership.tiers[tier].label}.`);
    const g = this.gateway(ctx.site);
    const planId = ctx.site.settings.paymentPlans?.[tier];
    if (g.provider !== 'stub' && !planId) throw new RuleError('no_plan', 'This level is not on sale yet.', 400);
    const now = this.iso();
    const sub: Subscription = { id: randomId('sub_'), memberId: ctx.me.id, provider: g.provider, providerRef: '', tier, status: 'pending', createdAt: now, updatedAt: now };
    const { checkoutUrl, providerRef } = await g.startCheckout(ctx.site, { subscriptionId: sub.id, memberId: ctx.me.id, tier, planId, ...urls });
    sub.providerRef = providerRef;
    await ctx.repo.saveSubscription(sub);
    this.changed();
    return { checkoutUrl, subscriptionId: sub.id };
  }

  async cancelSubscription(ctx: MemberCtx) {
    const subs = (await ctx.repo.listSubscriptions(ctx.me.id)).filter((x) => x.status === 'active' || x.status === 'past_due');
    if (!subs.length) throw new RuleError('none', 'You have no active membership to cancel.');
    for (const sub of subs) {
      await this.deps.payments?.[sub.provider]?.cancel(ctx.site, sub.providerRef);
      // Access continues to the end of the paid period.
      await ctx.repo.saveSubscription({ ...sub, status: 'cancelled', updatedAt: this.iso() });
    }
    await this.recomputeTier(ctx.site, ctx.repo, ctx.me.id);
    this.changed();
    return this.myProfile({ ...ctx, me: (await ctx.repo.getMember(ctx.me.id))! });
  }

  // Called by the API for each provider webhook. Unknown or unverifiable events are ignored.
  async handlePaymentWebhook(site: Site, provider: string, headers: Record<string, string | undefined>, body: unknown, raw: string) {
    const g = this.deps.payments?.[provider];
    if (!g) throw new RuleError('not_found', 'Unknown provider.', 404);
    const up = await g.parseWebhook(site, headers, body, raw);
    if (!up) return { ok: true, ignored: true };
    const repo = await this.repo(site);
    if (up.eventId && !(await repo.claimWebhookEvent(g.provider, up.eventId))) return { ok: true, duplicate: true };
    let sub = await repo.findSubscriptionByRef(g.provider, up.providerRef);
    if (!sub && up.customId) {
      const byId = await repo.getSubscription(up.customId);
      if (byId && byId.provider === g.provider) sub = { ...byId, providerRef: up.providerRef };
    }
    if (!sub) return { ok: true, ignored: true };
    await repo.saveSubscription({ ...sub, status: up.status, currentPeriodEnd: up.currentPeriodEnd ?? sub.currentPeriodEnd, updatedAt: this.iso() });
    await this.recomputeTier(site, repo, sub.memberId);
    this.changed();
    return { ok: true };
  }

  // Tier = best of: admin comp, active subscriptions, cancelled ones still inside their paid period.
  private async recomputeTier(site: Site, repo: SiteRepo, memberId: string) {
    const m = await repo.getMember(memberId);
    if (!m) return;
    const now = this.now().getTime();
    const rank = { free: 0, paid: 1, vip: 2 } as const;
    let best: Tier = m.compTier ?? 'free';
    for (const s of await repo.listSubscriptions(memberId)) {
      const live = s.status === 'active' || s.status === 'past_due'
        || (s.status === 'cancelled' && !!s.currentPeriodEnd && Date.parse(s.currentPeriodEnd) > now);
      if (live && rank[s.tier] > rank[best]) best = s.tier;
    }
    if (m.tier !== best) {
      const next: Member = { ...m, tier: best };
      delete (next as { premium?: boolean }).premium;
      await repo.saveMember(next);
    }
    void site;
  }

  // ---------------- ID verification ----------------
  // See id-check.ts. One check per member on the chosen tiers; only the result is kept.

  private idVerifier(site: Site): IdVerifier {
    const s = idSettings(site);
    const v = this.deps.idVerifiers?.[s.provider] ?? this.deps.idVerifiers?.stub;
    if (!v) throw new RuleError('id_unavailable', 'ID verification is not available right now. Please try again later.', 503);
    return v;
  }

  /** Starts a check and returns the vendor's page. The member comes back to returnUrl when done. */
  async startIdCheck(ctx: MemberCtx, returnUrl: string): Promise<{ url: string }> {
    this.requireComplete(ctx);
    const view = idCheckView(ctx.site, { idCheck: ctx.me.idCheck, tier: this.tierOf(ctx.me) });
    if (!view) throw new RuleError('not_found', 'ID verification is not offered on this site.', 404);
    if (!view.canStart) throw new RuleError(view.verified ? 'already_verified' : 'id_not_allowed', view.blockedReason!, view.verified ? 409 : 402);
    await this.limit(`idv:${ctx.site.id}:${ctx.me.id}`, 3600, 5, 'Too many tries. Try again in an hour.');
    const v = this.idVerifier(ctx.site);
    const prev = ctx.me.idCheck;
    const { url, sessionRef } = await v.start(ctx.site, { ref: idRef(ctx.site, ctx.me.id), returnUrl });
    // An unfinished earlier session is left for the vendor to expire (Didit hands back the same one).
    const next: IdCheck = { status: 'started', provider: v.provider, sessionRef, startedAt: this.iso(), used: prev?.used ?? 0, ...(prev?.extra ? { extra: prev.extra } : {}) };
    await ctx.repo.saveMember({ ...ctx.me, idCheck: next });
    this.changed();
    return { url };
  }

  /** The vendor's signed result. Keeps the outcome, compares the age, checks the same ID isn't on another account, then has the vendor delete everything. */
  async handleIdWebhook(provider: string, headers: Record<string, string | undefined>, body: unknown, raw: string) {
    const v = this.deps.idVerifiers?.[provider];
    if (!v) throw new RuleError('not_found', 'Unknown provider.', 404);
    const r = await v.parseWebhook(headers, body, raw);
    if (!r) return { ok: true, ignored: true };
    const ref = parseIdRef(r.ref);
    if (!ref) return { ok: true, ignored: true };
    let site: Site;
    try { site = await this.resolveSite(ref.slug, { allowSuspended: true }); } catch { return { ok: true, ignored: true }; }
    const repo = await this.repo(site);
    if (r.eventId && !(await repo.claimWebhookEvent('idv_' + v.provider, r.eventId))) return { ok: true, duplicate: true };
    const m = await repo.getMember(ref.memberId);
    const c = m?.idCheck;
    // Only the member's current session counts; anything else is erased and forgotten.
    if (!m || !c || c.sessionRef !== r.sessionRef) {
      if (r.outcome !== 'open') await v.erase(r.sessionRef).catch(() => {});
      return { ok: true, ignored: true };
    }
    if (r.outcome === 'open') return { ok: true };
    if (r.outcome === 'review') {
      await repo.saveMember({ ...m, idCheck: { ...c, status: 'review' } });
      this.changed();
      return { ok: true };
    }
    const now = this.iso();
    const next: IdCheck = { ...c, status: r.outcome, ...(r.outcome === 'expired' ? {} : { decidedAt: now, used: c.used + 1 }) };
    delete next.ageGap; delete next.sameIdAs;
    let saved: Member = { ...m, idCheck: next };
    if (r.outcome !== 'expired') {
      await this.deps.control.recordUsage(site.id, 'id_check', 1, now).catch(() => {});
      const year = this.now().getUTCFullYear();
      if (r.birthYear && r.birthYear > 1900 && r.birthYear <= year) {
        const gap = m.birthYear - r.birthYear; // positive: older than the profile says
        if (Math.abs(gap) >= 2 || year - r.birthYear < 18) {
          next.ageGap = gap;
          const signals = [`Profile age: ${year - m.birthYear}`, `Age on ID: about ${year - r.birthYear}`];
          await flagMember(repo, m.id, {
            code: 'id_age', reason: year - r.birthYear < 18 ? 'The ID check says this member is under 18' : `The age on their ID is ${Math.abs(gap)} years ${gap > 0 ? 'older' : 'younger'} than their profile`, signals,
          }, now);
        }
      }
      if (r.documentKey) {
        const hash = await this.crypto(site).lookupHash('iddoc:' + r.documentKey.toUpperCase().replace(/[^A-Z0-9:]/g, ''));
        const other = await repo.findMemberByHash('identity', hash);
        if (other && other.id !== m.id) {
          next.sameIdAs = [other.id];
          const sig = (x: Member) => [`Same ID as ${x.displayName || 'another account'} (${x.id})`];
          await flagMember(repo, m.id, { code: 'id_reuse', reason: 'The same ID was used on another account', signals: sig(other) }, now);
          await flagMember(repo, other.id, { code: 'id_reuse', reason: 'The same ID was used on another account', signals: sig(m) }, now);
          if (other.idCheck) await repo.saveMember({ ...other, idCheck: { ...other.idCheck, sameIdAs: [...new Set([...(other.idCheck.sameIdAs ?? []), m.id])] } });
        }
        if (r.outcome === 'verified') saved = { ...saved, identityHashes: [...new Set([...(m.identityHashes ?? []), hash])] };
      }
    }
    // Results only: the vendor deletes the session, its images and the selfie.
    try {
      await v.erase(r.sessionRef);
      delete next.sessionRef; next.erasedAt = now;
    } catch (e) { console.warn('[idv] could not erase session at vendor', (e as Error).message); }
    saved = { ...saved, idCheck: next };
    await repo.saveMember(saved);
    this.changed();
    return { ok: true };
  }

  // ---------------- Messaging ----------------

  /** Hidden from Dating: Browse and Discover are off for them too. */
  private requireDating(ctx: MemberCtx) {
    if (hiddenFromDating(ctx.site, ctx.me)) throw new RuleError('dating_hidden', DATING_HIDDEN_MESSAGE, 403);
  }

  /** Hidden from Dating: likes and private photo requests only go to people they've had a conversation with. */
  private async requireTalkedBefore(ctx: MemberCtx, otherId: string) {
    if (!hiddenFromDating(ctx.site, ctx.me)) return;
    if (!(await ctx.repo.listMessagesBetween(ctx.me.id, otherId)).length) throw new RuleError('dating_hidden', DATING_HIDDEN_CONTACT, 403);
  }

  private async messageLock(ctx: MemberCtx, otherId: string): Promise<string | undefined> {
    const blocks = await ctx.repo.listBlocksInvolving(ctx.me.id);
    if (blocks.some((b) => (b.blockerId === ctx.me.id && b.blockedId === otherId) || (b.blockerId === otherId && b.blockedId === ctx.me.id))) {
      return 'You cannot message this member.';
    }
    if (hiddenFromDating(ctx.site, ctx.me) && !(await ctx.repo.listMessagesBetween(ctx.me.id, otherId)).length) return DATING_HIDDEN_CONTACT;
    if (!this.perms(ctx).startConversations) {
      // Free members can reply to anyone whose messages they can read (VIPs by default).
      const thread = await ctx.repo.listMessagesBetween(ctx.me.id, otherId);
      const incoming = thread.filter((m) => m.fromId === otherId && !m.held);
      if (!incoming.some((m) => this.canRead(ctx, m))) {
        const t = tierFor(ctx.site.settings.membership, (p) => p.startConversations);
        const label = t ? ctx.site.settings.membership.tiers[t].label : 'a paid membership';
        return incoming.some((m) => !m.deletedBy?.[ctx.me.id])
          ? `Upgrade to ${label} to read and answer this message.`
          : `Upgrade to ${label} to start conversations. When a VIP member writes to you, you can always reply free.`;
      }
    }
    return undefined;
  }

  async conversations(ctx: MemberCtx): Promise<ConversationSummary[]> {
    this.requireComplete(ctx);
    const msgs = await ctx.repo.listMessagesInvolving(ctx.me.id);
    const blocked = await this.blockedIds(ctx);
    const byOther = new Map<string, typeof msgs>();
    for (const m of msgs) {
      if ((m.held && m.fromId !== ctx.me.id) || m.deletedBy?.[ctx.me.id]) continue;
      const other = m.fromId === ctx.me.id ? m.toId : m.fromId;
      if (blocked.has(other)) continue;
      if (!byOther.has(other)) byOther.set(other, []);
      byOther.get(other)!.push(m);
    }
    const members = (await ctx.repo.getMembers([...byOther.keys()])).filter((m) => m.status === 'active');
    const cards = await this.cards(ctx, members);
    const out: ConversationSummary[] = [];
    for (const c of cards) {
      const list = byOther.get(c.id)!;
      const last = list[list.length - 1];
      const shared = await this.contactShared(ctx, c.id);
      const sealed = !this.canRead(ctx, last);
      out.push({
        other: c,
        last: { body: sealed ? this.sealedText(ctx) : this.renderBody(last.body, shared.me && shared.them), at: last.at, fromMe: last.fromId === ctx.me.id, sealed },
        unread: list.filter((m) => m.toId === ctx.me.id && !m.readAt).length,
        fromVip: this.tierOf(members.find((m) => m.id === c.id)!) === 'vip',
      });
    }
    return out.sort((a, b) => b.last.at.localeCompare(a.last.at));
  }

  async unreadCount(ctx: MemberCtx) {
    if (!ctx.me.profileComplete) return 0;
    return (await this.conversations(ctx)).reduce((n, c) => n + c.unread, 0);
  }

  private sealedText(ctx: MemberCtx) {
    const t = tierFor(ctx.site.settings.membership, (p) => p.readMessagesFrom.length === 3);
    return `New message. Upgrade to ${t ? ctx.site.settings.membership.tiers[t].label : 'read it'} to read it.`;
  }

  private renderBody(body: string, bothShared: boolean) {
    return bothShared ? body : maskContactInfo(body);
  }

  private async contactShared(ctx: MemberCtx, otherId: string) {
    const opts = await ctx.repo.listOptIns(ctx.me.id, otherId);
    return { me: opts.some((o) => o.memberId === ctx.me.id), them: opts.some((o) => o.memberId === otherId) };
  }

  async conversation(ctx: MemberCtx, otherId: string): Promise<ConversationView> {
    this.requireComplete(ctx);
    const other = await this.other(ctx, otherId);
    const visible = async () => (await ctx.repo.listMessagesBetween(ctx.me.id, otherId)).filter((m) => !m.deletedBy?.[ctx.me.id]);
    let msgs = await visible();
    // Sealed messages stay unread, so the sender never sees a read receipt for a message that wasn't read.
    if (!msgs.some((m) => m.fromId === otherId && !this.canRead(ctx, m))) {
      await ctx.repo.markRead(ctx.me.id, otherId, this.iso());
      msgs = await visible();
    }
    const shared = await this.contactShared(ctx, otherId);
    const both = shared.me && shared.them;
    const lock = await this.messageLock(ctx, otherId);
    const reads = memberLanguages(ctx.me);
    this.changed();
    return {
      other: await this.card(ctx, other),
      messages: msgs
        .filter((m) => !m.held || m.fromId === ctx.me.id)
        .map((m) => {
          const mine = m.fromId === ctx.me.id;
          const sealed = !this.canRead(ctx, m);
          const fromVip = !mine && m.senderTier === 'vip';
          let notice: string | undefined;
          if (m.held) notice = 'Delivery is paused while our safety team takes a look.';
          else if (mine && !both && m.flags.includes('contact_info')) notice = `Contact details are hidden from ${other.displayName} until you both tap Share contact info.`;
          else if (fromVip && !this.perms(ctx).startConversations) notice = `${other.displayName} is a VIP member, so you can read and reply free.`;
          const body = mine ? m.body : sealed ? this.sealedText(ctx) : this.renderBody(m.body, both);
          return {
            id: m.id, fromMe: mine, at: m.at, readAt: m.readAt, held: m.held, notice, sealed, fromVip, body,
            ...this.langOf(mine || sealed ? undefined : this.translationOffer(body, reads)),
          };
        }),
      contactShared: shared,
      canSend: !lock,
      lockReason: lock,
      otherTier: this.tierOf(other),
      sealedCount: msgs.filter((m) => m.fromId === otherId && !m.held && !this.canRead(ctx, m)).length,
    };
  }

  async send(ctx: MemberCtx, otherId: string, rawBody: string): Promise<ConversationView> {
    this.requireComplete(ctx);
    const body = rawBody.trim();
    if (!body) throw new RuleError('empty', 'Write a message first.');
    if (body.length > MESSAGE_MAX) throw new RuleError('too_long', `Messages can be up to ${MESSAGE_MAX} characters.`);
    const other = await this.other(ctx, otherId);
    const lock = await this.messageLock(ctx, otherId);
    if (lock) throw new RuleError('locked', lock, 403);
    const since = new Date(this.now().getTime() - 86_400_000).toISOString();
    const recent = await ctx.repo.listMessagesFromSince(ctx.me.id, since);
    const thread = await ctx.repo.listMessagesBetween(ctx.me.id, otherId);
    const screen = screenMessage({
      body, site: ctx.site, isNewConversation: !thread.length, recentFromSender: recent, now: this.now(),
    });
    if (screen.reject) throw screen.reject;
    // Niche sites: wording that suggests a fetish puts the sender up for review and limits the account; while it
    // waits, the first message to someone new is held for an admin.
    const nicheTo = `Message to ${other.displayName}`;
    // DateALittle (Jeff, Dec 21 2026): "I'm not a little person, but..." or "I'm 6'1"" in a message suspends the
    // sender at once; the message isn't delivered. Short-statured members and LP partners/parents go to review.
    if (ctx.site.settings.niche?.kind === 'dwarfism') {
      const a = notLittleAdmission(body, ctx.me.fields);
      if (a?.suspend) {
        const hit: NicheAutoSuspend = { code: 'admits_not_lp', text: `Suspended automatically: ${a.what} (in a message).`, signals: [`${nicheTo}: "${a.excerpt}"`] };
        if (autoSuspendKey([hit]) !== ctx.me.nicheReview?.allowKey) {
          await this.suspendNiche(ctx.site, ctx.repo, ctx.me, [hit]);
          throw new RuleError('suspended', 'This account is suspended.', 403);
        }
      }
    }
    const nicheHits = [...textFlags(ctx.site, body, nicheTo), ...admissionFlags(ctx.site, body, nicheTo, ctx.me.fields)];
    if (!thread.length && ctx.site.settings.niche) {
      const ai = await this.aiGawker(ctx.site, body);
      if (ai) nicheHits.push(ai.flag(nicheTo));
    }
    for (const f of nicheHits) {
      await flagMember(ctx.repo, ctx.me.id, f, this.iso());
      if (LIMITING_FLAGS.includes(f.code)) this.holdNiche(ctx.me, f.code);
    }
    if (nicheHits.length) await ctx.repo.saveMember(ctx.me);
    // Words an admin taught ("Missed by WhatBox AI"): a first message, or contact/scam wording anywhere, waits for an
    // admin; sexual or gawker wording later in a conversation is only marked for review.
    const taught = await this.taughtHits(ctx.site, ctx.repo, body);
    if (taught.length) {
      screen.flags.push('taught');
      if (!thread.length || taught.some((h) => h.issues.some((i) => i === 'contact' || i === 'scam' || i === 'underage'))) {
        screen.hold = true;
        for (const h of taught) screen.reasons.push(`Matches what you taught WhatBox AI: "${h.found}" (${h.issues.map(issueLabel).join(', ')})`);
      }
    }
    if (!thread.length && ctx.me.nicheReview?.hold?.length && !screen.hold) {
      screen.hold = true;
      screen.reasons.push('Sender is waiting for an account review (possible gawker or fetish account)');
    }
    const msg = {
      id: randomId('msg_'), fromId: ctx.me.id, toId: other.id, body, flags: screen.flags, held: screen.hold, at: this.iso(),
      senderTier: this.tierOf(ctx.me),
    };
    await ctx.repo.saveMessage(msg);
    if (!thread.length) await this.checkOutreach(ctx);
    if (!screen.hold) this.emit(ctx, other.id, { type: 'message', fromId: ctx.me.id });
    if (screen.hold) {
      await ctx.repo.saveModeration({
        id: randomId('mod_'), kind: 'message', refId: msg.id, memberId: ctx.me.id,
        summary: `To ${other.displayName}`, reasons: screen.reasons, status: 'pending', createdAt: this.iso(),
      });
    }
    this.changed();
    return this.conversation(ctx, otherId);
  }

  /**
   * Delete a conversation from my own inbox (Jeff, Dec 22 2026). The messages are only marked deleted: the other
   * person keeps their copy and isn't told, and admins still see them in case of a safety or legal question. A new
   * message from either side shows up as a fresh conversation.
   */
  async deleteConversation(ctx: MemberCtx, otherId: string): Promise<{ ok: boolean }> {
    this.requireComplete(ctx);
    await ctx.repo.markDeleted(ctx.me.id, otherId, this.iso());
    this.changed();
    return { ok: true };
  }

  async shareContact(ctx: MemberCtx, otherId: string) {
    await this.other(ctx, otherId);
    if (!(await this.contactShared(ctx, otherId)).me) {
      await ctx.repo.addOptIn({ memberId: ctx.me.id, otherId, at: this.iso() });
      this.emit(ctx, otherId, { type: 'contact', fromId: ctx.me.id, shared: true });
      this.changed();
    }
    return this.conversation(ctx, otherId);
  }

  /** Takes back shareContact: contact details in this conversation are hidden again for both of us. */
  async stopSharingContact(ctx: MemberCtx, otherId: string) {
    await this.other(ctx, otherId);
    if ((await this.contactShared(ctx, otherId)).me) {
      await ctx.repo.removeOptIn(ctx.me.id, otherId);
      this.emit(ctx, otherId, { type: 'contact', fromId: ctx.me.id, shared: false });
      this.changed();
    }
    return this.conversation(ctx, otherId);
  }

  // ---------------- Owner Admin ----------------

  async adminStart(email: string, meta: { ip?: string } = {}) {
    const clean = email.trim().toLowerCase();
    await this.limit(`admin-code:${clean}`, 3600, 5, 'Too many codes requested. Try again in an hour.');
    if (meta.ip) await this.limit(`admin-ip:${meta.ip}`, 3600, 20, 'Too many sign-in attempts from this network. Try again later.');
    const admin = await this.deps.control.getAdminByEmail(clean);
    // same response either way so the form does not reveal which emails are admins
    const id = randomId('ac_');
    const code = randomCode();
    if (admin) {
      await this.deps.control.saveAdminChallenge({
        id, adminId: admin.id, codeHash: await this.adminCodeHash(id, code),
        expiresAt: new Date(this.now().getTime() + CODE_TTL_MS).toISOString(), attempts: 0,
      });
      await this.deps.notifier.sendAdminCode?.({ email: admin.email, code });
      await this.deps.control.logMail({ siteId: 'admin', kind: 'admin_code', at: this.iso() }).catch(() => {});
    }
    return { challengeId: id, devCode: this.deps.exposeDevCodes && admin ? code : undefined };
  }

  private async adminSessionKey(token: string) {
    return hmacHex(await this.keys.siteKey('__admin__'), `admin-session:${token}`);
  }

  private async adminCodeHash(id: string, code: string) {
    return hmacHex(await this.keys.siteKey('__admin__'), `admin-code:${id}:${code}`);
  }

  private async limit(key: string, windowSeconds: number, max: number, message: string) {
    const n = await this.deps.control.hit(key, windowSeconds, this.iso());
    if (n > max * (this.deps.rateLimitScale ?? 1)) throw new RuleError('rate_limited', message, 429);
  }

  async adminVerify(challengeId: string, code: string) {
    const c = await this.deps.control.getAdminChallenge(challengeId);
    if (!c || Date.parse(c.expiresAt) < this.now().getTime() || c.attempts >= CODE_MAX_ATTEMPTS) {
      throw new RuleError('code_wrong', 'That code has expired. Ask for a new one.');
    }
    if (c.codeHash !== (await this.adminCodeHash(challengeId, code.trim()))) {
      await this.deps.control.saveAdminChallenge({ ...c, attempts: c.attempts + 1 });
      throw new RuleError('code_wrong', 'That code does not match.');
    }
    await this.deps.control.deleteAdminChallenge(challengeId);
    const token = 'adm.' + randomId();
    const now = this.iso();
    await this.deps.control.saveAdminSession({ token: await this.adminSessionKey(token), adminId: c.adminId, expiresAt: new Date(this.now().getTime() + ADMIN_SESSION_IDLE_MS).toISOString(), createdAt: now, lastUsedAt: now });
    const who = await this.deps.control.getAdmin(c.adminId);
    if (who) await this.audit(who, 'admin.sign_in');
    this.changed();
    return { token };
  }

  async adminFromToken(token: string | null | undefined): Promise<AdminUser> {
    if (!token) throw new RuleError('signed_out', 'Please sign in.', 401);
    const s = await this.deps.control.getAdminSession(await this.adminSessionKey(token));
    if (!s || Date.parse(s.expiresAt) < this.now().getTime()) throw new RuleError('signed_out', 'Please sign in.', 401);
    const a = await this.deps.control.getAdmin(s.adminId);
    if (!a) throw new RuleError('signed_out', 'Please sign in.', 401);
    // Admins stay signed in while they use the admin at least once every 30 days.
    if (this.now().getTime() - Date.parse(s.lastUsedAt ?? '1970-01-01') > SESSION_TOUCH_MS) {
      await this.deps.control.saveAdminSession({ ...s, lastUsedAt: this.iso(), expiresAt: new Date(this.now().getTime() + ADMIN_SESSION_IDLE_MS).toISOString() }).catch(() => {});
    }
    return a;
  }

  async adminSignOut(token: string | null | undefined, everywhere = false) {
    if (!token) return { ok: true };
    const key = await this.adminSessionKey(token);
    const s = await this.deps.control.getAdminSession(key);
    if (s && everywhere) await this.deps.control.deleteAdminSessionsOf(s.adminId);
    else await this.deps.control.deleteAdminSession(key);
    this.changed();
    return { ok: true };
  }

  /**
   * Whether an admin may open a site. WhatBox platform admins reach every site. An owner login reaches a
   * site only when it is on their list AND belongs to their own owner account, so a site moved to another
   * account (or a stray id on their list) is never reachable, listed or shown.
   */
  private canReach(admin: AdminUser, site: Site) {
    if (admin.role === 'platform') return true;
    return !!admin.accountId && admin.siteIds.includes(site.id) && accountOfSite(site) === admin.accountId;
  }

  /** The owner login's account name, for the admin header. */
  async adminAccountName(admin: AdminUser): Promise<string | undefined> {
    if (admin.role === 'platform' || !admin.accountId) return undefined;
    return (await this.account(admin.accountId))?.name;
  }

  async adminSites(admin: AdminUser) {
    const all = await this.deps.control.listSites();
    const sites = all.filter((s) => this.canReach(admin, s));
    // Platform admins see every site grouped by owner account (WhatBox's own first). Owners see only theirs.
    const accounts = admin.role === 'platform' ? await this.allAccounts() : [];
    const rank = (s: Site) => { const i = accounts.findIndex((a) => a.id === accountOfSite(s)); return i < 0 ? accounts.length : i; };
    if (accounts.length) sites.sort((a, b) => rank(a) - rank(b));
    return sites.map((s) => ({
      id: s.id, slug: s.slug, name: s.name, mode: s.settings.mode, accent: s.theme.accent, domain: s.domains[0],
      ...(accounts.length ? { account: accounts[rank(s)]?.name ?? 'No owner account yet' } : {}),
    }));
  }

  async adminSite(admin: AdminUser, siteId: string): Promise<Site> {
    if (admin.role !== 'platform' && !admin.siteIds.includes(siteId)) throw new RuleError('forbidden', 'You do not manage this site.', 403);
    const s = await this.deps.control.getSite(siteId);
    if (!s) throw new RuleError(admin.role === 'platform' ? 'not_found' : 'forbidden', admin.role === 'platform' ? 'Site not found.' : 'You do not manage this site.', admin.role === 'platform' ? 404 : 403);
    if (!this.canReach(admin, s)) throw new RuleError('forbidden', 'You do not manage this site.', 403);
    return s;
  }

  async adminStats(admin: AdminUser, siteId: string): Promise<SiteStats> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const base = await repo.stats(this.iso());
    await this.closeItemsOfGoneMembers(repo);
    return { ...base, openModeration: (await repo.listModeration('pending')).length, openFeedback: (await repo.listFeedback()).filter((f) => f.status === 'open').length };
  }

  /** KPI dashboard for one site, from that site's own database only. */
  async adminDashboard(admin: AdminUser, siteId: string, days?: number): Promise<SiteDashboard> {
    const site = await this.adminSite(admin, siteId);
    return this.siteDashboard(site, this.dashboardDays(days));
  }

  /** Every site this admin may see, added up: all sites for WhatBox, only their own for an owner. */
  async adminDashboardAll(admin: AdminUser, days?: number): Promise<NetworkDashboard> {
    const n = this.dashboardDays(days);
    const all = await this.deps.control.listSites();
    const mine = all.filter((s) => this.canReach(admin, s));
    const sites = await Promise.all(mine.map((s) => this.siteDashboard(s, n)));
    return combineDashboards(sites, n, reportDay(this.now()));
  }

  /**
   * The rows behind a dashboard number, for one day or a range of days on one site. Member lists show
   * names and main photos like the Members tab; messages show who wrote to whom and how many, never the text
   * (reading messages stays in the member's audited message review).
   */
  async adminKpiDetail(admin: AdminUser, siteId: string, metric: KpiMetric, fromDay: string, toDay?: string): Promise<KpiDetail> {
    const site = await this.adminSite(admin, siteId);
    if (!KPI_METRICS.includes(metric)) throw new RuleError('bad_metric', 'Unknown chart.');
    const day = /^\d{4}-\d{2}-\d{2}$/;
    const to = toDay ?? fromDay;
    if (!day.test(fromDay) || !day.test(to) || to < fromDay) throw new RuleError('bad_range', 'Pick a day or a range of days.');
    if (Date.parse(to) - Date.parse(fromDay) > 120 * 86_400_000) throw new RuleError('bad_range', 'Pick at most 120 days.');
    const repo = await this.repo(site);
    const LIMIT = 200;
    const raw = await repo.kpiDetail(metric, fromDay, to, LIMIT);
    const out: KpiDetail = { metric, from: fromDay, to, total: raw.total, shown: 0 };
    const ids = new Set<string>([
      ...(raw.people ?? []).map((p) => p.id),
      ...(raw.messagePairs ?? []).flatMap((p) => [p.fromId, p.toId]),
      ...(raw.photos ?? []).map((p) => p.memberId),
      ...(raw.moderation ?? []).map((i) => i.memberId),
    ]);
    const members = new Map((await repo.getMembers([...ids])).map((m) => [m.id, m]));
    const name = (id: string) => members.get(id)?.displayName || 'A former member';
    const ctxFor = (m: Member): MemberCtx => ({ site, repo, me: m, platform: 'web' });
    if (raw.people) {
      out.people = await this.adminPeopleRows(site, repo, raw.people.flatMap((p) => { const m = members.get(p.id); return m ? [{ m, at: p.at, n: p.n }] : []; }));
      out.shown = out.people.length;
      if (metric === 'signIns') out.note = 'Sign-ins by member are recorded from this update on; earlier days show the total only.';
    }
    if (raw.messagePairs) {
      out.messages = raw.messagePairs.map((p) => ({ ...p, fromName: name(p.fromId), toName: name(p.toId) }));
      out.shown = out.messages.reduce((t, r) => t + r.n, 0);
      out.note = 'Who wrote to whom. Tap a row to read that conversation (read-only; each one you open is recorded in the audit log).';
    }
    if (raw.photos) {
      out.photos = raw.photos.flatMap((p) => {
        const m = members.get(p.memberId);
        return m ? [{ memberId: m.id, memberName: name(m.id), createdAt: p.createdAt, photo: this.photoView(ctxFor(m), p, { owner: true }) }] : [];
      });
      out.shown = out.photos.length;
    }
    if (raw.moderation) {
      out.moderation = raw.moderation.map((i) => ({ id: i.id, kind: i.kind, summary: i.summary, reasons: i.reasons, status: i.status, createdAt: i.createdAt, memberId: i.memberId, memberName: name(i.memberId) }));
      out.shown = out.moderation.length;
    }
    if (raw.traffic) {
      out.traffic = raw.traffic; out.shown = raw.total;
      out.note = 'Visitors are counted without cookies or IP addresses, so they can\'t be named. Members who use the site are listed under Active members.';
    }
    return out;
  }

  /** Member rows for admin lists: name, age, main photo, masked sign-in contact, badges. */
  private async adminPeopleRows(site: Site, repo: SiteRepo, rows: { m: Member; at: string; n: number }[]): Promise<KpiDetailPerson[]> {
    const now = this.now();
    const ctxFor = (m: Member): MemberCtx => ({ site, repo, me: m, platform: 'web' });
    const mains = new Map((await repo.listPhotosFor(rows.map((r) => r.m.id))).filter((p) => p.kind === 'main').map((p) => [p.memberId, p]));
    // Masked like the member sees it on their own settings, so a row with no name or photo can still be told apart.
    const crypto = this.crypto(site);
    const contactOf = async (m: Member) => {
      try {
        if (m.emailEnc) return maskTarget('email', await crypto.decrypt(m.emailEnc));
        if (m.phoneEnc) return maskTarget('phone', await crypto.decrypt(m.phoneEnc));
      } catch { /* unreadable: fall back to no contact */ }
      return '';
    };
    const out: KpiDetailPerson[] = [];
    for (const { m, at, n } of rows) {
      const main = mains.get(m.id);
      const contact = await contactOf(m);
      out.push({
        id: m.id, displayName: m.displayName || '(no name yet)', age: ageFromBirthYear(m.birthYear, now), city: m.city, status: m.status, tier: m.tier,
        createdAt: m.createdAt, lastActiveAt: m.lastActiveAt, profileComplete: m.profileComplete, imported: !!m.imported, at, n,
        ...(contact ? { contact } : {}),
        source: describeSignupSource(m.signupSource, { imported: !!m.imported }),
        ...(main ? { photo: this.photoView(ctxFor(m), main, { owner: true }) } : {}),
      });
    }
    return out;
  }

  /** Total members on one site (deleted accounts left out) by country, then state / province / region. */
  async adminMemberPlaces(admin: AdminUser, siteId: string): Promise<MemberPlaces> {
    const site = await this.adminSite(admin, siteId);
    return groupPlaces(await (await this.repo(site)).memberPlaceCounts());
  }

  /** The members in one country, or one state / province / region of it (regionKey from adminMemberPlaces), last active first. */
  async adminMemberPlaceList(admin: AdminUser, siteId: string, country: string, regionKey?: string, page = 1): Promise<MemberPlaceList> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const code = String(country ?? '').trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) throw new RuleError('bad_place', 'Pick a country.');
    const PER = 50;
    const p = Math.max(1, Math.floor(Number(page) || 1));
    const raw = rawValuesFor(await repo.memberPlaceCounts(), code, regionKey);
    const label = placeListLabel(code, regionKey === undefined ? undefined : raw.regionName ?? (regionKey === '' ? NO_REGION : regionKey));
    if (!raw.countries.length) return { country: code, ...(regionKey !== undefined ? { region: regionKey } : {}), label, total: 0, page: p, perPage: PER, people: [] };
    const { total, rows } = await repo.listMembersInPlace({ countries: raw.countries, regions: raw.regions }, PER, (p - 1) * PER);
    const people = await this.adminPeopleRows(site, repo, rows.map((m) => ({ m, at: m.lastActiveAt, n: 1 })));
    return { country: code, ...(regionKey !== undefined ? { region: regionKey } : {}), label, total, page: p, perPage: PER, people };
  }

  private async demographicRows(site: Site, who: DemographicsWho) {
    if (!DEMOGRAPHICS_WHO.includes(who)) throw new RuleError('bad_who', 'Pick which members to count.');
    const since = new Date(this.now().getTime() - 30 * 86_400_000).toISOString();
    return (await this.repo(site)).demographicRows(who, since, site.fields.filter((f) => f.type === 'text').map((f) => f.key));
  }

  /** Who a site's members are: gender, age groups, and every pick-from-a-list profile question (demographics.ts). */
  async adminDemographics(admin: AdminUser, siteId: string, who: DemographicsWho = 'current'): Promise<Demographics> {
    const site = await this.adminSite(admin, siteId);
    return countDemographics(site, await this.demographicRows(site, who), who, this.now());
  }

  /** The members behind one bar of one graph ('' = not answered), last active first, 50 a page. */
  async adminDemographicList(admin: AdminUser, siteId: string, who: DemographicsWho, group: string, bar: string, page = 1): Promise<DemographicList> {
    const site = await this.adminSite(admin, siteId);
    const found = demographicMembers(site, await this.demographicRows(site, who), group, bar, this.now());
    if (!found) throw new RuleError('bad_group', 'That graph is not on this site any more.', 404);
    const PER = 50;
    const p = Math.max(1, Math.floor(Number(page) || 1));
    const ids = found.ids.slice((p - 1) * PER, p * PER);
    const repo = await this.repo(site);
    const members = new Map((await repo.getMembers(ids)).map((m) => [m.id, m]));
    const people = await this.adminPeopleRows(site, repo, ids.flatMap((id) => { const m = members.get(id); return m ? [{ m, at: m.lastActiveAt, n: 1 }] : []; }));
    return { label: found.label, total: found.ids.length, page: p, perPage: PER, people };
  }

  private dashboardDays(days?: number) {
    return (DASHBOARD_DAYS as readonly number[]).includes(Number(days)) ? Number(days) : 30;
  }

  private async siteDashboard(site: Site, days: number): Promise<SiteDashboard> {
    const today = reportDay(this.now());
    try {
      const repo = await this.repo(site);
      const raw = await repo.kpis(addDays(today, -(days + compareDays(days) - 1)), addDays(today, -(days - 1)), this.iso());
      return buildSiteDashboard(site, raw, days, today);
    } catch (e) {
      console.error(`dashboard ${site.slug}`, e);
      return emptySiteDashboard(site, days, today, 'This site\'s numbers could not be loaded right now.');
    }
  }

  async adminModeration(admin: AdminUser, siteId: string, status: 'pending' | 'approved' | 'rejected' | 'all', opts: { kind?: string; confidence?: string; level?: string; type?: string } = {}): Promise<ModerationView[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    await this.closeItemsOfGoneMembers(repo);
    const level = MODERATION_LEVELS.find((l) => l === opts.level);
    if (opts.level && !level) throw new RuleError('bad_level', 'Choose high, medium or low.');
    const type = MODERATION_TYPES.find((x) => x === opts.type);
    if (opts.type && !type) throw new RuleError('bad_type', 'Choose photos, profiles, messages, chat or other.');
    // A level is worked out from each item, so look further back and keep the newest 200 at that level.
    const items = (await repo.listModeration(status, { kind: opts.kind || undefined, kinds: type ? MODERATION_TYPE_KINDS[type] : undefined, confidence: opts.confidence || undefined, ...(level ? { limit: 1000 } : {}) }))
      .filter((i) => !level || moderationLevel(i) === level).slice(0, 200);
    const members = new Map((await repo.getMembers(items.map((i) => i.memberId))).map((m) => [m.id, m]));
    const out: ModerationView[] = [];
    for (const i of items) {
      const who = members.get(i.memberId);
      const v: ModerationView = { ...i, memberName: who?.displayName || 'New member', level: moderationLevel(i), ...(who?.watch ? { watch: who.watch } : {}) };
      if (i.kind === 'photo') {
        const p = await repo.getPhoto(i.refId);
        if (p) v.photo = { id: p.id, kind: p.kind, rating: p.rating, status: p.status, url: this.fileUrl(site, p), tone: p.tone };
        else {
          // The member deleted it (or a new main photo pushed it out) before anyone decided: nothing left to review.
          v.photoGone = true;
          if (i.status === 'pending') {
            await repo.saveModeration({ ...i, status: 'rejected', decidedAt: this.iso(), decidedBy: PHOTO_GONE_BY });
            if (status === 'pending') continue;
            Object.assign(v, { status: 'rejected', decidedAt: this.iso(), decidedBy: PHOTO_GONE_BY });
          }
        }
      }
      if (i.kind === 'message') v.messageBody = (await repo.getMessage(i.refId))?.body;
      if (i.kind === 'email') { delete v.emailChange; if (!i.memberId) v.memberName = 'someone with no matching account'; } // never send the new address' ciphertext
      if (i.kind === 'report' && i.messageId) v.messageBody = (await repo.getMessage(i.messageId))?.body;
      if (i.kind === 'report' && i.photoId) {
        const p = await repo.getPhoto(i.photoId);
        if (p) v.photo = { id: p.id, kind: p.kind, rating: p.rating, status: p.status, url: this.fileUrl(site, p), tone: p.tone };
      }
      if (i.kind === 'profile') {
        const about = members.get(i.memberId)?.about ?? '';
        v.profileText = about;
        v.contactMatches = findContactInfo(about);
      }
      if (i.kind === 'risk') {
        const m = members.get(i.memberId);
        if (m?.risk?.outreach && m.risk.outreach.likes === undefined) {
          await this.fillOutreachBreakdown(site, repo, m);
          if (i.status === 'pending') { const fresh = await repo.getModeration(i.id); if (fresh) { v.summary = fresh.summary; v.reasons = fresh.reasons; } }
        }
        v.flags = m ? riskFlags(m) : [];
        v.confidence ??= riskConfidence(v.flags) ?? 'low';
        v.level = v.confidence;
      }
      if (i.kind === 'chat') Object.assign(v, await this.chatReviewView(repo, i, members.get(i.memberId)));
      if (i.kind === 'takedown' && i.takedown) {
        v.memberName = i.takedown.name || 'someone using the public form';
        v.takedownContact = await this.crypto(site).decrypt(i.takedown.contactEnc).catch(() => i.takedown!.contactMasked);
        // Requests from before the spam check get it now, so an old bot request is marked too.
        const spam = i.takedown.spam ?? takedownSpamHints(i.takedown);
        v.takedown = { ...i.takedown, contactEnc: '', ...(spam.length ? { spam } : {}) }; // ciphertext stays on the server
        v.takedownMatches = await this.takedownMatches(site, repo, i.takedown);
      }
      out.push(v);
    }
    return out;
  }

  /**
   * The members a removal request points at, with all their photos, so the admin can see the photo
   * being claimed. Links (profile or photo) are exact; display names match whole names only.
   */
  private async takedownMatches(site: Site, repo: SiteRepo, t: TakedownRequest): Promise<TakedownMatch[]> {
    const look = takedownLookups(t.where, t.details);
    const found = new Map<string, { m: Member; by: string }>();
    const linked: string[] = [];
    for (const pid of look.photoIds) {
      const p = await repo.getPhoto(pid);
      if (!p) continue;
      linked.push(p.id);
      const m = found.get(p.memberId)?.m ?? await repo.getMember(p.memberId);
      if (m && !found.has(m.id)) found.set(m.id, { m, by: 'photo link' });
    }
    for (const m of await repo.getMembers(look.memberIds)) if (!found.has(m.id)) found.set(m.id, { m, by: 'profile link' });
    for (const n of look.names) {
      if (found.size >= 5) break;
      const want = n.toLowerCase();
      const { rows } = await repo.listAllMembers(100, 0, n);
      for (const m of rows) if (m.displayName.toLowerCase() === want && !found.has(m.id)) found.set(m.id, { m, by: 'display name' });
    }
    const list = [...found.values()].slice(0, 5);
    const photos = list.length ? await repo.listPhotosFor(list.map((x) => x.m.id)) : [];
    return list.map(({ m, by }) => {
      const mine = photos.filter((p) => p.memberId === m.id)
        .sort((a, b) => Number(linked.includes(b.id)) - Number(linked.includes(a.id)) || a.sort - b.sort);
      return {
        memberId: m.id, memberName: m.displayName || 'Unnamed member', matchedBy: by, status: m.status,
        photos: mine.map((p) => ({ id: p.id, kind: p.kind, rating: p.rating, status: p.status, url: this.fileUrl(site, p), tone: p.tone })),
        linkedPhotoIds: linked.filter((id) => mine.some((p) => p.id === id)),
      };
    });
  }

  /** A Chat review item's hidden posts (as written: admins see the contact details), the member's groups and pause. */
  private async chatReviewView(repo: SiteRepo, i: ModerationItem, m: Member | undefined): Promise<Partial<ModerationView>> {
    const posts: HiddenChatPost[] = [];
    const groupNames = new Map<string, string>();
    const nameOf = async (gid: string) => {
      if (!groupNames.has(gid)) groupNames.set(gid, (await repo.getGroup(gid))?.name ?? 'Deleted group');
      return groupNames.get(gid)!;
    };
    for (const pid of [...(i.chatPostIds ?? [])].reverse()) {
      const p = await repo.getGroupPost(pid);
      if (p) posts.push(this.hiddenPostView(p, await nameOf(p.groupId), m?.displayName ?? '', { full: true }));
    }
    const chatGroups: NonNullable<ModerationView['chatGroups']> = [];
    for (const mem of await repo.listGroupMembershipsOf(i.memberId)) {
      if (mem.status === 'declined') continue;
      chatGroups.push({ groupId: mem.groupId, name: await nameOf(mem.groupId), role: mem.role, status: mem.status });
    }
    const paused = m?.groupChatPausedUntil && m.groupChatPausedUntil > this.iso() ? m.groupChatPausedUntil : undefined;
    return { chatPosts: posts, chatGroups, chatHiddenTotal: m?.groupChatHidden ?? posts.length, ...(paused ? { chatPausedUntil: paused } : {}) };
  }

  /** Chat review actions: take the member out of a group (or all), pause their group chat, or show a hidden post after all. */
  private async adminChatAction(admin: AdminUser, site: Site, repo: SiteRepo, item: ModerationItem, decision: ModerationDecision, text?: string) {
    if (item.kind !== 'chat') throw new RuleError('bad_decision', 'That action is only for group chat reviews.');
    const m = await repo.getMember(item.memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    let note = '';
    if (decision === 'group_remove') {
      // Admins (site owner, platform admin) outrank organizers, so they can take anyone out, organizers included.
      // Marked declined, so the member can't simply ask to join again for 30 days.
      const mine = (await repo.listGroupMembershipsOf(m.id)).filter((x) => x.status !== 'declined' && (text === 'all' || x.groupId === text));
      if (!mine.length) throw new RuleError('not_found', 'They are not in that group.', 404);
      for (const x of mine) await repo.saveGroupMember({ ...x, role: 'member', status: 'declined', decidedAt: this.iso(), decidedBy: `admin:${admin.id}` });
      note = text === 'all' ? `removed from all groups (${mine.length})` : `removed from ${(await repo.getGroup(text!))?.name ?? 'group'}`;
    } else if (decision === 'chat_pause') {
      const days = Number(text);
      if (!Number.isInteger(days) || days < 1 || days > 365) throw new RuleError('bad_days', 'Pause for 1 to 365 days.');
      await repo.saveMember({ ...m, groupChatStrikes: [], groupChatPausedUntil: new Date(this.now().getTime() + days * 86_400_000).toISOString() });
      note = `group chat paused ${days} days`;
    } else if (decision === 'chat_restore') {
      const p = text ? await repo.getGroupPost(text) : null;
      if (!p || p.memberId !== m.id || !p.hidden) throw new RuleError('not_found', 'Post not found.', 404);
      // contact details never reach the group, even by an admin's hand
      if (p.hidden.codes.includes('contact')) throw new RuleError('contact', 'Posts with contact details stay hidden.');
      if (!p.restoredAt) await repo.saveGroupPost({ ...p, restoredAt: this.iso(), restoredBy: `admin:${admin.id}` });
      note = 'hidden post shown to the group';
    }
    await this.audit(admin, `moderation.${decision}`, site.id, item.memberId, note);
    this.changed();
    return this.adminModeration(admin, site.id, 'pending');
  }

  async adminDecide(admin: AdminUser, siteId: string, itemId: string, decision: ModerationDecision, text?: string) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const item = await repo.getModeration(itemId);
    if (!item) throw new RuleError('not_found', 'Item not found.', 404);
    if (decision === 'group_remove' || decision === 'chat_pause' || decision === 'chat_restore') return this.adminChatAction(admin, site, repo, item, decision, text);
    if (decision === 'redact' || decision === 'edit') return this.adminFixProfileText(admin, site, repo, item, decision, text);
    if (decision === 'remove_photo') {
      // Removal requests name the photo in `text` (it can be any of the matched members' photos) and
      // stay open, so the admin can remove more than one and then mark the request done.
      const photoId = item.kind === 'photo' ? item.refId : item.kind === 'takedown' ? text : item.photoId;
      const p = photoId ? await repo.getPhoto(photoId) : null;
      if (!p) throw new RuleError('not_found', 'Photo not found.', 404);
      await repo.savePhoto({ ...p, status: 'rejected' });
      if (p.status !== 'rejected') { try { this.deps.events?.emit(site, p.memberId, { type: 'photo', photoId: p.id, status: 'rejected' }); } catch { /* best effort */ } }
      if (item.kind !== 'takedown') await repo.saveModeration({ ...item, status: 'approved', decidedAt: this.iso(), decidedBy: admin.email });
      await this.audit(admin, 'moderation.remove_photo', site.id, item.kind === 'takedown' ? p.memberId : item.memberId, item.kind);
      this.changed();
      return this.adminModeration(admin, siteId, 'pending');
    }
    if (decision !== 'approve' && decision !== 'reject') throw new RuleError('bad_decision', 'Unknown decision.');
    const status = decision === 'approve' ? 'approved' : 'rejected';
    if (item.kind === 'email') {
      if (decision === 'approve') await this.applyEmailChange(site, repo, item);
    } else if (item.kind === 'photo') {
      const p = await repo.getPhoto(item.refId);
      if (p) {
        await repo.savePhoto({ ...p, status });
        if (p.status !== status) {
          try { this.deps.events?.emit(site, p.memberId, { type: 'photo', photoId: p.id, status }); } catch { /* best effort */ }
        }
      }
    } else if (item.kind === 'message') {
      const m = await repo.getMessage(item.refId);
      // approve releases the message to the recipient; reject keeps it held forever
      if (m && decision === 'approve') await repo.saveMessage({ ...m, held: false, at: this.iso() });
    } else if (item.kind === 'member') {
      // "Suspend account" (reject) or "Looks fine" (approve). Either way this concern no longer limits the account.
      const m = await repo.getMember(item.memberId);
      const tail = `_${item.memberId}`;
      const code = item.id.startsWith('mod_niche_') && item.id.endsWith(tail) ? item.id.slice('mod_niche_'.length, -tail.length) : '';
      if (m) {
        const hold = (m.nicheReview?.hold ?? []).filter((c) => c !== code);
        const nicheReview = m.nicheReview ? { ...m.nicheReview, hold: hold.length ? hold : undefined, holdAt: hold.length ? m.nicheReview.holdAt : undefined } : undefined;
        await repo.saveMember({ ...m, nicheReview, ...(decision === 'reject' ? { status: 'suspended' as const, suspension: this.adminSuspension(admin, 'other', 'Suspended from the moderation queue (account review).') } : {}) });
        if (decision === 'reject') await repo.deleteSessionsOf(m.id);
      }
    } else if (item.kind === 'report' && decision === 'approve') {
      const m = await repo.getMember(item.memberId);
      if (m) await repo.saveMember({ ...m, status: 'suspended', suspension: this.adminSuspension(admin, 'safety', 'Suspended from the moderation queue (member report).') });
    } else if (item.kind === 'profile' && decision === 'reject') {
      const m = await repo.getMember(item.memberId);
      if (m) await repo.saveMember({ ...m, about: '' });
    } else if (item.kind === 'chat' && decision === 'reject') {
      // "Remove from all groups": out of every group, and they can't ask to join again for 30 days.
      for (const x of (await repo.listGroupMembershipsOf(item.memberId)).filter((x) => x.status !== 'declined')) {
        await repo.saveGroupMember({ ...x, role: 'member', status: 'declined', decidedAt: this.iso(), decidedBy: `admin:${admin.id}` });
      }
    } else if (item.kind === 'risk') {
      // approve = looks fine: these flags stay quiet until something new shows up. reject = suspend.
      const m = await repo.getMember(item.memberId);
      if (m) {
        const risk = decision === 'approve' ? riskCleared(m) : { ...m.risk, openItemId: undefined };
        await repo.saveMember({ ...m, risk, ...(decision === 'reject' ? { status: 'suspended' as const, suspension: this.adminSuspension(admin, 'scam', 'Suspended from the moderation queue (possible scammer).') } : {}) });
      }
    }
    await repo.saveModeration({ ...item, status, decidedAt: this.iso(), decidedBy: admin.email });
    await this.audit(admin, `moderation.${decision}`, site.id, item.memberId, item.kind);
    this.changed();
    return this.adminModeration(admin, siteId, 'pending');
  }

  /** Waiting items of every kind by risk level, for the High / Medium / Low filter at the top of Moderation. */
  async adminModerationLevels(admin: AdminUser, siteId: string): Promise<Record<ModerationLevel, number>> {
    const site = await this.adminSite(admin, siteId);
    const out: Record<ModerationLevel, number> = { high: 0, medium: 0, low: 0 };
    for (const i of await (await this.repo(site)).listModeration('pending', { limit: 1000 })) out[moderationLevel(i)]++;
    return out;
  }

  /** Waiting items by risk level and type (Photos / Profiles / Messages / Other), for the two filter rows at the top of Moderation. */
  async adminModerationCounts(admin: AdminUser, siteId: string): Promise<ModerationCounts> {
    const site = await this.adminSite(admin, siteId);
    const zero = () => ({ photos: 0, profiles: 0, messages: 0, chat: 0, other: 0 });
    const out: ModerationCounts = { all: zero(), high: zero(), medium: zero(), low: zero() };
    for (const i of await (await this.repo(site)).listModeration('pending', { limit: 1000 })) {
      const ty = moderationType(i.kind);
      out.all[ty]++;
      out[moderationLevel(i)][ty]++;
    }
    return out;
  }

  /** Waiting possible-scammer items by confidence, for the bucket chips. */
  async adminRiskBuckets(admin: AdminUser, siteId: string): Promise<Record<RiskConfidence | 'unsorted', number>> {
    const site = await this.adminSite(admin, siteId);
    const c = await (await this.repo(site)).countPendingByConfidence('risk');
    return { high: c.high ?? 0, medium: c.medium ?? 0, low: c.low ?? 0, unsorted: c[''] ?? 0 };
  }

  /**
   * One click for a whole confidence bucket of waiting possible-scammer items, after the admin has looked:
   * approve = "Looks fine" for all of them; reject = suspend all of them. Only ever run by an admin's click.
   */
  async adminBulkRisk(admin: AdminUser, siteId: string, confidence: RiskConfidence, decision: 'approve' | 'reject', expected?: number) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    if (!['high', 'medium', 'low'].includes(confidence)) throw new RuleError('bad_bucket', 'Choose high, medium or low.');
    if (decision !== 'approve' && decision !== 'reject') throw new RuleError('bad_decision', 'Unknown decision.');
    // the admin saw a count; refuse if the bucket grew since, so nobody is suspended unseen
    const before = (await repo.countPendingByConfidence('risk'))[confidence] ?? 0;
    if (expected === undefined || before > expected) throw new RuleError('bucket_changed', `This group now has ${before} members, not ${expected}. Look again before deciding.`, 409);
    let done = 0;
    for (let round = 0; round < 100; round++) {
      const items = await repo.listModeration('pending', { kind: 'risk', confidence, limit: 500 });
      if (!items.length) break;
      for (const item of items) {
        const m = await repo.getMember(item.memberId);
        if (m) {
          const risk = decision === 'approve' ? riskCleared(m) : { ...m.risk, openItemId: undefined };
          await repo.saveMember({ ...m, risk, ...(decision === 'reject' && m.status === 'active' ? { status: 'suspended' as const, suspension: this.adminSuspension(admin, 'scam', `Suspended with the ${confidence}-confidence possible-scammer group.`) } : {}) });
        }
        await repo.saveModeration({ ...item, status: decision === 'approve' ? 'approved' : 'rejected', decidedAt: this.iso(), decidedBy: `${admin.email} (bulk)` });
        done++;
      }
    }
    await this.audit(admin, decision === 'approve' ? 'moderation.bulk_fine' : 'moderation.bulk_suspend', site.id, undefined, `${done} possible-scammer items, ${confidence} confidence`);
    this.changed();
    return { done, buckets: await this.adminRiskBuckets(admin, siteId) };
  }

  /** Keeps the rest of About me: removes only the contact details (redact), or saves the admin's corrected text (edit). */
  private async adminFixProfileText(admin: AdminUser, site: Site, repo: SiteRepo, item: ModerationItem, decision: 'redact' | 'edit', text?: string) {
    if (item.kind !== 'profile') throw new RuleError('bad_decision', 'Only profile text can be edited here.');
    const m = await repo.getMember(item.memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    let about: string;
    if (decision === 'redact') about = redactContactInfo(m.about);
    else {
      if (typeof text !== 'string') throw new RuleError('bad_text', 'Send the corrected text.');
      about = text.trim();
      // imported profiles can be longer than today's limit; an edit may keep that length but not grow past it
      const max = Math.max(ABOUT_MAX, m.about.length);
      if (about.length > max) throw new RuleError('about_long', `Keep it under ${max} characters.`);
    }
    await repo.saveMember({ ...m, about });
    await repo.saveModeration({ ...item, status: 'approved', decidedAt: this.iso(), decidedBy: admin.email });
    await this.audit(admin, `moderation.${decision}`, site.id, item.memberId, item.kind);
    this.changed();
    return this.adminModeration(admin, site.id, 'pending');
  }

  /** Imported items were flagged by an older, looser check. Marks them fine when today's check finds no contact details. */
  async adminRecheckModeration(admin: AdminUser, siteId: string): Promise<{ cleared: number; items: ModerationView[] }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    let cleared = 0;
    // listModeration returns at most 200, so keep going while a full page still yields clears
    for (let round = 0; round < 50; round++) {
      const items = (await repo.listModeration('pending')).filter((i) => i.kind === 'profile' && i.reasons.length === 1 && i.reasons[0] === 'contact info in profile');
      const members = new Map((await repo.getMembers(items.map((i) => i.memberId))).map((m) => [m.id, m]));
      let now = 0;
      for (const i of items) {
        const m = members.get(i.memberId);
        if (m && findContactInfo(m.about).length) continue;
        await repo.saveModeration({ ...i, status: 'approved', decidedAt: this.iso(), decidedBy: `${admin.email} (re-check)` });
        now++;
      }
      cleared += now;
      if (!now) break;
    }
    if (cleared) await this.audit(admin, 'moderation.recheck', site.id, undefined, `${cleared} cleared`);
    this.changed();
    return { cleared, items: await this.adminModeration(admin, siteId, 'pending') };
  }

  // ---------------- "Missed by WhatBox AI": admins teach the checks (teach.ts) ----------------

  private async lessonsFor(site: Site, repo?: SiteRepo): Promise<{ lessons: AiLesson[]; shared: SharedPattern[] }> {
    const hit = this.lessonCache.get(site.id);
    if (hit && this.now().getTime() - hit.at < 60_000) return hit;
    try {
      const [lessons, shared] = await Promise.all([(repo ?? await this.repo(site)).listLessons(), this.deps.control.listSharedPatterns()]);
      const v = { at: this.now().getTime(), lessons, shared };
      this.lessonCache.set(site.id, v);
      return v;
    } catch (e) {
      console.error('[lessons]', site.id, (e as Error).message); // never block a profile save or a message
      return { lessons: [], shared: [] };
    }
  }

  /** Taught words found in a text. Counts the hits on each lesson (best effort). */
  private async taughtHits(site: Site, repo: SiteRepo, text: string): Promise<LessonHit[]> {
    const { lessons, shared } = await this.lessonsFor(site, repo);
    if (!lessons.length && !shared.length) return [];
    const hits = findLessons(lessons, shared, text);
    for (const h of hits.filter((x) => !x.shared)) {
      try {
        const l = await repo.getLesson(h.lessonId);
        if (l) await repo.saveLesson({ ...l, hits: (l.hits ?? 0) + 1, lastHitAt: this.iso() });
      } catch { /* counting is best effort */ }
    }
    return hits;
  }

  /** Username and About me against the taught words: a match puts the account up for review (never suspends). */
  private async taughtCheckMember(site: Site, repo: SiteRepo, m: Member, opts: { only?: AiLesson } = {}): Promise<{ hits: LessonHit[]; raised: boolean }> {
    const texts: [string, string][] = [['Username', m.displayName], ['About me', m.about]];
    const out: { where: string; h: LessonHit }[] = [];
    for (const [where, text] of texts) {
      if (!text) continue;
      const hits = opts.only ? findLessons([{ ...opts.only, active: true }], [], text) : await this.taughtHits(site, repo, text);
      for (const h of hits) out.push({ where, h });
    }
    let raised = false;
    if (out.length) {
      const issues = [...new Set(out.flatMap((x) => x.h.issues))];
      raised = await flagMember(repo, m.id, {
        code: 'taught', reason: `Matches what you taught WhatBox AI (${issues.map(issueLabel).join(', ')})`,
        signals: out.map((x) => hitSignal(x.where, x.h)),
      }, this.iso());
    }
    return { hits: out.map((x) => x.h), raised };
  }

  private lessonsChanged(site: Site) { this.lessonCache.delete(site.id); }

  private async lessonView(site: Site, repo: SiteRepo, l: AiLesson): Promise<AiLessonView> {
    const m = l.memberId ? await repo.getMember(l.memberId) : null;
    const p = l.photoId ? await repo.getPhoto(l.photoId) : null;
    return {
      ...l, memberName: m ? m.displayName || 'Unnamed member' : l.memberId ? 'Deleted member' : undefined, memberStatus: m?.status,
      ...(p ? { photo: { id: p.id, kind: p.kind, rating: p.rating, status: p.status, url: this.fileUrl(site, p), tone: p.tone } } : {}),
    };
  }

  /** The site's lessons, newest first, plus the words WhatBox shares with every site. */
  async adminLessons(admin: AdminUser, siteId: string): Promise<AdminLessons> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const lessons = await repo.listLessons();
    const views: AiLessonView[] = [];
    for (const l of lessons) views.push(await this.lessonView(site, repo, l));
    const mine = new Set(lessons.map((l) => l.id));
    return {
      lessons: views,
      // the site a shared pattern came from is never named to other sites' owners
      shared: (await this.deps.control.listSharedPatterns()).filter((s) => !mine.has(s.id)).map((s) => ({ id: s.id, pattern: s.pattern, issues: s.issues, createdAt: s.createdAt })),
      canShare: admin.role === 'platform',
      aiExamples: !!this.deps.textChecker && !!site.settings.niche,
    };
  }

  /**
   * "Missed by WhatBox AI": saves what the admin reported (a member's username or About me, a photo, a message),
   * what is wrong with it and, optionally, words to look for from now on.
   */
  async adminTeach(admin: AdminUser, siteId: string, input: TeachInput): Promise<{ lesson: AiLessonView; found: LessonScan }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const where = LESSON_WHERE.some((w) => w.value === input.where) ? input.where : null;
    if (!where) throw new RuleError('bad_where', 'Choose what was missed: username, About me, photo or message.');
    const issues = cleanIssues(input.issues);
    const note = String(input.note ?? '').trim().slice(0, LESSON_NOTE_MAX);
    if (!note) throw new RuleError('bad_note', 'Say in a sentence what is wrong, so the checks (and the next admin) learn from it.');
    const m = input.memberId ? await repo.getMember(input.memberId) : null;
    if (input.memberId && !m) throw new RuleError('not_found', 'Member not found.', 404);
    let example = String(input.example ?? '').trim();
    const lesson: AiLesson = { id: randomId('les_'), createdAt: this.iso(), createdBy: admin.email, where, issues, note, active: true, hits: 0 };
    if (m) lesson.memberId = m.id;
    if (where === 'photo') {
      const p = input.photoId ? await repo.getPhoto(input.photoId) : null;
      if (!p || (m && p.memberId !== m.id)) throw new RuleError('not_found', 'Photo not found.', 404);
      lesson.photoId = p.id; lesson.memberId = p.memberId;
    } else if (where === 'message') {
      const msg = input.messageId ? await repo.getMessage(input.messageId) : null;
      if (!msg || (m && msg.fromId !== m.id)) throw new RuleError('not_found', 'Message not found.', 404);
      lesson.messageId = msg.id; lesson.memberId = msg.fromId;
      example ||= msg.body;
    } else if (where === 'name') {
      if (!m) throw new RuleError('not_found', 'Member not found.', 404);
      example = m.displayName;
    } else if (where === 'about') {
      if (!m) throw new RuleError('not_found', 'Member not found.', 404);
      example ||= m.about;
    }
    if (example) lesson.example = example.slice(0, LESSON_EXAMPLE_MAX);
    if (input.pattern) lesson.pattern = cleanPattern(input.pattern);
    await repo.saveLesson(lesson);
    this.lessonsChanged(site);
    await this.audit(admin, 'ai.teach', site.id, lesson.memberId, `${where}: ${issues.join(',')}${lesson.pattern ? ` · looks for "${lesson.pattern.text}"` : ''}`);
    // the reported member goes up for review with the admin's words as the reason
    if (m && lesson.pattern) await this.taughtCheckMember(site, repo, m, { only: lesson });
    this.changed();
    return { lesson: await this.lessonView(site, repo, lesson), found: lesson.pattern ? await this.scanPattern(site, repo, lesson.pattern, false) : { checked: 0, count: 0, sample: [] } };
  }

  async adminUpdateLesson(admin: AdminUser, siteId: string, id: string, patch: LessonPatch): Promise<AiLessonView> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const l = await repo.getLesson(id);
    if (!l) throw new RuleError('not_found', 'Lesson not found.', 404);
    if (patch.note !== undefined) {
      const note = String(patch.note).trim().slice(0, LESSON_NOTE_MAX);
      if (!note) throw new RuleError('bad_note', 'Keep a short note about what is wrong.');
      l.note = note;
    }
    if (patch.issues !== undefined) l.issues = cleanIssues(patch.issues);
    if (patch.pattern !== undefined) l.pattern = patch.pattern === null ? undefined : cleanPattern(patch.pattern);
    if (typeof patch.active === 'boolean') l.active = patch.active;
    if (patch.shared !== undefined) {
      if (admin.role !== 'platform') throw new RuleError('forbidden', 'Only WhatBox can share words with every site.', 403);
      l.shared = !!patch.shared;
    }
    if (l.shared && !l.pattern) l.shared = false;
    l.updatedAt = this.iso();
    await repo.saveLesson(l);
    // shared: only the words and their labels leave this site
    if (l.shared && l.active && l.pattern) await this.deps.control.saveSharedPattern({ id: l.id, pattern: l.pattern, issues: l.issues, createdAt: l.createdAt, createdBy: admin.email });
    else await this.deps.control.deleteSharedPattern(l.id);
    for (const s of await this.deps.control.listSites()) this.lessonsChanged(s);
    await this.audit(admin, 'ai.lesson.update', site.id, undefined, `${id}: ${Object.keys(patch).join(', ')}`);
    this.changed();
    return this.lessonView(site, repo, l);
  }

  async adminDeleteLesson(admin: AdminUser, siteId: string, id: string) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const l = await repo.getLesson(id);
    if (!l) throw new RuleError('not_found', 'Lesson not found.', 404);
    await repo.deleteLesson(id);
    if (l.shared) await this.deps.control.deleteSharedPattern(id);
    for (const s of await this.deps.control.listSites()) this.lessonsChanged(s);
    await this.audit(admin, 'ai.lesson.delete', site.id, undefined, id);
    this.changed();
    return { ok: true };
  }

  /** Who on this site has these words in their username or About me now. apply = put them up for review. */
  async adminScanLesson(admin: AdminUser, siteId: string, input: { id?: string; pattern?: LessonPattern; apply?: boolean }): Promise<LessonScan> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const l = input.id ? await repo.getLesson(input.id) : null;
    if (input.id && !l) throw new RuleError('not_found', 'Lesson not found.', 404);
    const pattern = l?.pattern ?? (input.pattern ? cleanPattern(input.pattern) : null);
    if (!pattern) throw new RuleError('no_pattern', 'Add words to look for first.');
    if (input.apply && !l) throw new RuleError('bad_scan', 'Save the lesson before flagging members.');
    const r = await this.scanPattern(site, repo, pattern, !!input.apply, l ?? undefined);
    if (input.apply) { await this.audit(admin, 'ai.lesson.scan', site.id, undefined, `${l!.id}: ${r.flagged ?? 0} flagged of ${r.count}`); this.changed(); }
    return r;
  }

  private async scanPattern(site: Site, repo: SiteRepo, pattern: LessonPattern, apply: boolean, lesson?: AiLesson): Promise<LessonScan> {
    const out: LessonScan = { checked: 0, count: 0, sample: [], ...(apply ? { flagged: 0 } : {}) };
    for (let offset = 0; offset < 200_000; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset, undefined, 'active');
      if (!rows.length) break;
      for (const m of rows) {
        out.checked++;
        const where = findPattern(pattern, m.displayName).length ? 'Username' : findPattern(pattern, m.about).length ? 'About me' : null;
        if (!where) continue;
        out.count++;
        if (out.sample.length < 12) out.sample.push({ memberId: m.id, name: m.displayName || 'Unnamed member', where, found: findPattern(pattern, where === 'Username' ? m.displayName : m.about)[0] });
        if (apply && lesson) {
          if ((await this.taughtCheckMember(site, repo, m, { only: lesson })).raised) out.flagged!++;
        }
      }
      if (rows.length < 500) break;
    }
    return out;
  }

  // ---------------- Niche sites: gawker and fetish accounts (niche.ts) ----------------

  /** Marks the account as limited by one review concern (hidden from Browse/Discover, first messages held). In place. */
  private holdNiche(m: Member, code: string) {
    const hold = m.nicheReview?.hold ?? [];
    if (hold.includes(code)) return;
    m.nicheReview = { ...m.nicheReview, hold: [...hold, code], holdAt: m.nicheReview?.holdAt ?? this.iso() };
  }

  /** WhatBox AI's gawker/fetish score for a text on a niche site, as a review flag when it is high enough. Never throws. */
  private async aiGawker(site: Site, text: string): Promise<{ score: number; flag: (where: string) => NicheFlag } | null> {
    const kind = site.settings.niche?.kind;
    if (!kind || !this.deps.textChecker || text.trim().length < 15) return null;
    try {
      const examples = aiExamples((await this.lessonsFor(site)).lessons.filter((l) => l.issues.some((i) => i === 'gawker' || i === 'sexual')));
      const r = await this.deps.textChecker.gawker(site, text.slice(0, 2000), kind, examples);
      await this.deps.control.recordUsage(site.id, 'ai_screen', 1, this.iso()).catch(() => {});
      if (!r || r.score < AI_GAWKER_MIN) return null;
      return {
        score: r.score,
        flag: (where) => ({
          code: 'ai_gawker', reason: 'WhatBox AI: reads like a gawker or fetish account',
          signals: [`${where}: WhatBox AI ${Math.round(r.score * 100)}% (${r.category})${r.cues.length ? ': ' + r.cues.join('; ') : ''}`,
            `${where}: "${excerpt(text, 0, 0, 160)}"`],
        }),
      };
    } catch (e) { console.error('[ai-text]', site.id, (e as Error).message); return null; }
  }

  /**
   * After a profile change on a niche site: the hard rules suspend at once (unless an admin reinstated the member
   * for the same evidence); otherwise the review flags go to the queue, and fetish/"third"/AI concerns limit the
   * account while they wait. opts.ai sends About me to WhatBox AI. Saves the member when anything changed.
   */
  private async suspendNiche(site: Site, repo: SiteRepo, m: Member, hits: NicheAutoSuspend[]) {
    m.status = 'suspended';
    m.suspension = { at: this.iso(), by: 'auto', reason: 'niche', text: hits.map((h) => h.text).join(' '), key: autoSuspendKey(hits) };
    await repo.saveMember(m);
    await repo.deleteSessionsOf(m.id);
    try {
      await this.deps.control.audit({ id: randomId('aud_'), at: this.iso(), actorId: 'system', actorEmail: 'Automatic rule', siteId: site.id, action: 'member.auto_suspend', target: m.id, detail: `niche: ${hits.map((h) => `${h.code} (${h.signals.join('; ')})`).join(', ')}`.slice(0, 900) });
    } catch (e) { console.error('[audit] write failed', (e as Error).message); }
    await this.closeItemsOfGoneMembers(repo, [m.id]).catch(() => {});
    this.changed();
  }

  private async nicheCheckMember(site: Site, repo: SiteRepo, m: Member, opts: { ai?: boolean; dryRun?: boolean; messages?: boolean } = {}): Promise<{ suspended?: string; flagged: string[] }> {
    const out: { suspended?: string; flagged: string[] } = { flagged: [] };
    if (!site.settings.niche || m.status !== 'active') return out;
    const hits = autoSuspendReasons(site, m);
    const key = autoSuspendKey(hits);
    if (hits.length && key !== m.nicheReview?.allowKey) {
      out.suspended = hits.map((h) => h.code).join('+');
      if (!opts.dryRun) await this.suspendNiche(site, repo, m, hits);
      return out;
    }
    // DateALittle: messages already sent that say "I'm not a little person, but..." (one-time clean-up only).
    if (opts.messages && site.settings.niche.kind === 'dwarfism') {
      for (const msg of await repo.listMessagesFromSince(m.id, '1970-01-01T00:00:00.000Z')) {
        const a = notLittleAdmission(msg.body, m.fields);
        if (!a?.suspend) continue;
        const hit: NicheAutoSuspend = { code: 'admits_not_lp', text: `Suspended automatically: ${a.what} (in a message).`, signals: [`Message: "${a.excerpt}"`] };
        if (autoSuspendKey([hit]) === m.nicheReview?.allowKey) continue;
        out.suspended = 'admits_not_lp (message)';
        if (!opts.dryRun) await this.suspendNiche(site, repo, m, [hit]);
        return out;
      }
    }
    const flags = memberFlags(site, m);
    if (opts.ai && m.about) {
      const ai = await this.aiGawker(site, m.about);
      if (ai) {
        flags.push(ai.flag('About me'));
        if (!opts.dryRun) m.nicheReview = { ...m.nicheReview, ai: { score: ai.score, at: this.iso() } };
      }
    }
    let changed = false;
    for (const f of flags) {
      const raised = opts.dryRun ? !(await repo.getModeration(`mod_niche_${f.code}_${m.id}`)) : await flagMember(repo, m.id, f, this.iso());
      if (raised) out.flagged.push(f.code);
      if (!opts.dryRun && LIMITING_FLAGS.includes(f.code) && (raised || (await repo.getModeration(`mod_niche_${f.code}_${m.id}`))?.status === 'pending')) {
        const before = m.nicheReview?.hold?.length ?? 0;
        this.holdNiche(m, f.code);
        changed ||= (m.nicheReview?.hold?.length ?? 0) !== before;
      }
    }
    if ((changed || out.flagged.includes('ai_gawker')) && !opts.dryRun) await repo.saveMember(m);
    return out;
  }

  /**
   * One-time clean-up for niche sites (Dec 2026): the hard rules and review flags over every active member, and
   * (opts.ai) WhatBox AI over each About me. Dry run changes nothing; with AI it still sends the texts to score them.
   * Counts only.
   */
  async applyNicheRules(site: Site, opts: { dryRun: boolean; ai?: boolean; maxAi?: number; messages?: boolean }) {
    if (!site.settings.niche) throw new RuleError('no_niche', 'This site has no niche checks.');
    const repo = await this.repo(site);
    const r = { site: site.slug, dryRun: opts.dryRun, ai: !!opts.ai && !!this.deps.textChecker, checked: 0, suspended: {} as Record<string, number>, suspendedNewThisMonth: 0,
      flagged: {} as Record<string, number>, limited: 0, aiChecked: 0, aiSkipped: 0, messagesChecked: !!opts.messages,
      /** DateALittle: active members with no height (asked for it at their next sign-in) and the stature answers of
       *  members who stay, so the owner can see who is left (counts only). */
      noHeight: 0, staying: {} as Record<string, number> };
    const bump = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1; };
    const month = new Date(this.now().getTime() - 30 * 86_400_000).toISOString();
    let sent = 0;
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      for (const m of rows) {
        if (m.status !== 'active' || !m.profileComplete) continue;
        r.checked++;
        const useAi = !!opts.ai && !!m.about && m.about.trim().length >= 15 && sent < (opts.maxAi ?? 5000);
        if (useAi) sent++;
        else if (opts.ai && m.about) r.aiSkipped++;
        const res = await this.nicheCheckMember(site, repo, m, { ai: useAi, dryRun: opts.dryRun, messages: opts.messages });
        if (res.suspended) { bump(r.suspended, res.suspended); if (!m.imported && m.createdAt >= month) r.suspendedNewThisMonth++; }
        else if (site.settings.niche.kind === 'dwarfism') {
          if (shownInches(m.fields.height) === undefined) r.noHeight++;
          bump(r.staying, typeof m.fields.stature === 'string' ? m.fields.stature : 'not answered');
        }
        for (const c of res.flagged) bump(r.flagged, c);
        if (res.flagged.some((c) => LIMITING_FLAGS.includes(c as NicheFlag['code']))) r.limited++;
      }
      if (rows.length < 500) break;
    }
    r.aiChecked = sent;
    return r;
  }

  /** Where a site's recent sign-ups come from, for the owner (counts only, no member details). */
  async signupReport(site: Site, days = 30) {
    const repo = await this.repo(site);
    const now = this.now();
    const since = new Date(now.getTime() - days * 86_400_000);
    const sinceIso = since.toISOString();
    const count = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1; };
    const top = (o: Record<string, number>, n = 12) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n));
    const r = {
      site: site.slug, days, signups: 0, finishedProfile: 0, byDay: {} as Record<string, number>, byStatus: {} as Record<string, number>,
      byGender: {} as Record<string, number>, byNiche: {} as Record<string, number>, profileCountry: {} as Record<string, number>,
      signInCountry: {} as Record<string, number>, signInCountryDiffers: 0, vpnOrHosting: 0, nicheConcerns: {} as Record<string, number>,
      wouldAutoSuspend: {} as Record<string, number>, referrers: [] as { host: string; views: number }[], topPages: [] as { path: string; views: number }[],
      visitors: 0, views: 0,
    };
    const field = site.settings.niche?.field;
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      for (const m of rows) {
        if (m.imported || m.createdAt < sinceIso) continue;
        r.signups++;
        if (m.profileComplete) r.finishedProfile++;
        count(r.byDay, m.createdAt.slice(0, 10));
        count(r.byStatus, m.status);
        count(r.byGender, m.gender);
        if (field) { const v = m.fields[field]; count(r.byNiche, Array.isArray(v) ? (v.length ? v.join(' + ') : 'not answered') : String(v ?? 'not answered')); }
        count(r.profileCountry, (m.country || '??').toUpperCase());
        const seen = (m.network?.countries ?? []).map((c) => c.code);
        for (const c of new Set(seen)) count(r.signInCountry, c);
        if (seen.length && m.country && !seen.includes(m.country.toUpperCase())) r.signInCountryDiffers++;
        if (m.network?.hosting) r.vpnOrHosting++;
        for (const f of memberFlags(site, m)) count(r.nicheConcerns, f.code);
        for (const h of autoSuspendReasons(site, m)) count(r.wouldAutoSuspend, h.code);
      }
      if (rows.length < 500) break;
    }
    r.profileCountry = top(r.profileCountry); r.signInCountry = top(r.signInCountry);
    const k = await repo.kpis(reportDay(since), reportDay(since), now.toISOString());
    r.referrers = k.referrers.slice(0, 15);
    r.topPages = k.topPages.slice(0, 10);
    r.views = k.traffic.reduce((a, t) => a + t.views, 0);
    r.visitors = k.traffic.reduce((a, t) => a + t.visitors, 0);
    return r;
  }

  /** Niche sites: runs the profile checks (stature vs. height and gender, disability answers, wording) over every
   *  member, e.g. after an import. Raises only new concerns; ones marked "Looks fine" stay closed for the same answers. */
  async adminRunNicheChecks(admin: AdminUser, siteId: string): Promise<{ checked: number; flagged: number; items: ModerationView[] }> {
    const site = await this.adminSite(admin, siteId);
    if (!site.settings.niche) throw new RuleError('no_niche', 'This site has no niche checks.');
    const repo = await this.repo(site);
    let checked = 0, flagged = 0;
    for (let offset = 0; ; offset += 200) {
      const { rows } = await repo.listAllMembers(200, offset);
      for (const m of rows) {
        checked++;
        for (const f of memberFlags(site, m)) if (await flagMember(repo, m.id, f, this.iso())) flagged++;
      }
      if (rows.length < 200) break;
    }
    await this.audit(admin, 'moderation.niche_checks', site.id, undefined, `${checked} checked, ${flagged} flagged`);
    this.changed();
    return { checked, flagged, items: await this.adminModeration(admin, siteId, 'pending') };
  }

  /** The member's profile as other members see it, plus every photo (pending, private, rejected) for the admin.
   *  Nothing is recorded: no profile view, no notification. Contact details stay encrypted and are not included. */
  async adminMemberProfile(admin: AdminUser, siteId: string, memberId: string): Promise<AdminMemberProfile> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    await this.fillOutreachBreakdown(site, repo, m);
    const ctx: MemberCtx = { site, repo, me: m, platform: 'web' };
    const profile = await this.buildProfile(ctx, m, true, ADMIN_READS);
    const photos = (await repo.listPhotos(m.id)).map((p) => ({ ...this.photoView(ctx, p, { owner: true }), ...(p.aiStature && statureCheckOn(site) ? { aiStature: p.aiStature } : {}) }));
    const reports = await repo.listReportsAbout(m.id);
    const reporters = new Map((await repo.getMembers([...new Set(reports.map((r) => r.reporterId))])).map((x) => [x.id, x.displayName]));
    const recent = reports.slice(0, 20).map((r) => {
      const about = r.reason.startsWith('[reported a message]') ? 'message' as const : r.reason.startsWith('[reported a') ? 'photo' as const : undefined;
      return { reason: r.reason.replace(/^\[reported an? [^\]]*\]\s*/, '') || 'No reason given', at: r.at, reporterName: reporters.get(r.reporterId) || 'A former member', ...(about ? { about } : {}) };
    });
    const network = m.network ? {
      countries: m.network.countries.map((c) => ({ ...c, name: countryName(c.code) })), hosting: m.network.hosting, torAt: m.network.torAt,
    } : undefined;
    return {
      profile, photos, status: m.status, ...this.deletionInfo(m), profileComplete: m.profileComplete, createdAt: m.createdAt, lastActiveAt: m.lastActiveAt, imported: !!m.imported,
      ...(admin.role === 'platform' && (m.emailEnc || m.phoneEnc) ? { canShowContact: true } : {}),
      ...(admin.role === 'platform' && m.deviceLog?.length ? { deviceLog: await this.readDeviceLog(site, m) } : {}),
      source: describeSignupSource(m.signupSource, { imported: !!m.imported }),
      flags: riskFlags(m), network, country: m.country, birthYear: m.birthYear || undefined,
      nicheFlags: memberFlags(site, m),
      ...(m.nicheReview?.hold?.length ? { limited: true } : {}),
      ...(hiddenFromDating(site, m) ? { hiddenFromDating: true } : {}),
      ...(hiddenFromGroups(site, m) ? { hiddenFromGroups: true } : {}),
      answers: [...site.fields].sort((x, y) => x.order - y.order)
        .filter((def) => m.fields[def.key] !== undefined && m.fields[def.key] !== '')
        .map((def) => {
          const v = m.fields[def.key];
          return { key: def.key, label: def.label, value: this.fieldText(ctx, def, v), hidden: def.showOnProfile === false || keptPrivate(def, m), ...this.langOf(def.type === 'text' && typeof v === 'string' ? this.translationOffer(v, ADMIN_READS) : undefined) };
        }),
      ...(profile.aboutLang ? { aboutLang: profile.aboutLang } : {}),
      reports: { count: await repo.countReports(m.id), recent },
      photoOpens: await (async () => {
        const rv = await repo.listReveals(m.id, 30);
        const names = new Map((await repo.getMembers([...new Set(rv.map((r) => (r.viewerId === m.id ? r.ownerId : r.viewerId)))])).map((x) => [x.id, x.displayName]));
        return rv.map((r) => {
          const opened = r.viewerId === m.id, otherId = opened ? r.ownerId : r.viewerId;
          return { opened, otherId, otherName: names.get(otherId) ?? 'A former member', rating: r.rating, at: r.at };
        });
      })(),
      ...(!m.hideExplicit && m.unblurredAt ? { unblurredAt: m.unblurredAt } : {}),
      ...(m.safetyNoticeAt ? { safetyNoticeAt: m.safetyNoticeAt } : {}),
      ...(m.status === 'suspended' && m.suspension ? { suspension: m.suspension } : {}),
      ...(m.watch ? { watch: m.watch } : {}),
      ...(m.risk?.allowCountries?.length ? { allowCountries: m.risk.allowCountries } : {}),
      ...(m.idCheck && idSettings(site).enabled ? { idCheck: await this.adminIdCheckView(site, repo, m, m.idCheck) } : {}),
      reach: await this.adminReach(site, repo, m),
    };
  }

  private async adminIdCheckView(site: Site, repo: SiteRepo, m: Member, c: IdCheck): Promise<NonNullable<AdminMemberProfile['idCheck']>> {
    const same = c.sameIdAs?.length ? await repo.getMembers(c.sameIdAs) : [];
    return {
      status: c.status, verified: isIdVerified(site, m), startedAt: c.startedAt, triesLeft: idTriesLeft(site, m), erased: !c.sessionRef,
      ...(c.decidedAt ? { decidedAt: c.decidedAt } : {}), ...(c.ageGap !== undefined ? { ageGap: c.ageGap } : {}), ...(c.revokedAt ? { revokedAt: c.revokedAt } : {}),
      ...(c.sameIdAs?.length ? { sameIdAs: c.sameIdAs.map((id) => ({ id, displayName: same.find((x) => x.id === id)?.displayName || 'A former member' })) } : {}),
    };
  }

  /** Admin: allow one more ID check (a blurry photo, an expired ID), or take the badge away. */
  async adminIdCheckAction(admin: AdminUser, siteId: string, memberId: string, action: 'allow_retry' | 'revoke' | 'restore'): Promise<{ ok: boolean }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    const c = m.idCheck;
    if (action === 'allow_retry') {
      if (isIdVerified(site, m)) throw new RuleError('already_verified', 'This member is already ID verified.');
      m.idCheck = c ? { ...c, extra: (c.extra ?? 0) + 1 } : { status: 'expired', provider: idSettings(site).provider, startedAt: this.iso(), used: 0, extra: 1 };
    } else if (action === 'revoke') {
      if (c?.status !== 'verified' || c.revokedAt) throw new RuleError('not_verified', 'This member has no ID badge.');
      m.idCheck = { ...c, revokedAt: this.iso() };
    } else if (action === 'restore') {
      if (c?.status !== 'verified' || !c.revokedAt) throw new RuleError('not_revoked', 'Nothing to restore.');
      const { revokedAt, ...rest } = c; void revokedAt;
      m.idCheck = rest;
    } else throw new RuleError('bad_action', 'Unknown action.');
    await repo.saveMember(m);
    await this.audit(admin, 'member.id_check.' + action, site.id, m.id);
    this.changed();
    return { ok: true };
  }

  /** A member's conversations, for a safety review. Read-only: nothing is marked read. Every look is in the audit log. */
  async adminMemberConversations(admin: AdminUser, siteId: string, memberId: string): Promise<AdminConversationRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    const msgs = await repo.listMessagesInvolving(m.id);
    const rows = new Map<string, AdminConversationRow>();
    const kept = new Set<string>(); // conversations still in this member's inbox
    for (const x of msgs) {
      const otherId = x.fromId === m.id ? x.toId : x.fromId;
      const r = rows.get(otherId) ?? { otherId, otherName: '', sent: 0, received: 0, held: 0, flagged: 0, lastAt: x.at };
      if (x.fromId === m.id) r.sent++; else r.received++;
      if (x.held) r.held++;
      if (x.flags.length) r.flagged++;
      if (x.at > r.lastAt) r.lastAt = x.at;
      if (!x.deletedBy?.[m.id] && !(x.held && x.toId === m.id)) kept.add(otherId);
      if (x.deletedBy?.[m.id]) r.deleted = true;
      rows.set(otherId, r);
    }
    const names = new Map((await repo.getMembers([...rows.keys()])).map((x) => [x.id, x.displayName]));
    await this.audit(admin, 'member.messages.list', site.id, m.id, `${rows.size} conversations`);
    for (const id of kept) delete rows.get(id)!.deleted;
    return [...rows.values()].map((r) => ({ ...r, otherName: names.get(r.otherId) || 'A former member' })).sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }

  /**
   * The email (or phone) a member signs in with, in full. Platform Admin only: owners never see it. Used to find
   * the address behind an account (for example an old test account) so the right person can sign in to it.
   * Every look is written to the audit log.
   */
  async adminMemberContact(admin: AdminUser, siteId: string, memberId: string): Promise<{ email?: string; phone?: string }> {
    if (admin.role !== 'platform') throw new RuleError('forbidden', 'Only a WhatBox Platform Admin can see sign-in emails.', 403);
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    const crypto = this.crypto(site);
    const out: { email?: string; phone?: string } = {};
    if (m.emailEnc) out.email = await crypto.decrypt(m.emailEnc);
    if (m.phoneEnc) out.phone = await crypto.decrypt(m.phoneEnc);
    if (!out.email && !out.phone) throw new RuleError('no_contact', 'This account has no sign-in email or phone on file.', 404);
    await this.audit(admin, 'member.contact.view', site.id, m.id, out.email ? 'email' + (out.phone ? ' and phone' : '') : 'phone');
    return out;
  }

  /**
   * "My code never arrived": the last 30 days of codes for one address, or (with no address) the latest that
   * failed on this site. Platform Admin only, because it tells whether an address has ever tried to join.
   * Each look is in the audit log, without the address.
   */
  async adminCodeSends(admin: AdminUser, siteId: string, address?: string): Promise<AdminCodeSend[]> {
    if (admin.role !== 'platform') throw new RuleError('forbidden', 'Only a WhatBox Platform Admin can look up sign-in codes.', 403);
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const crypto = this.crypto(site);
    const typed = (address ?? '').trim();
    const targetHash = typed ? await crypto.lookupHash(normalizeTarget(typed.includes('@') ? 'email' : 'phone', typed)) : undefined;
    const rows = await repo.listCodeSends(targetHash ? { targetHash, limit: 50 } : { failedOnly: true, limit: 50 });
    await this.audit(admin, 'codes.view', site.id, undefined, targetHash ? 'one address' : 'latest failures');
    return Promise.all(rows.map(async (c) => ({
      id: c.id, channel: c.channel, at: c.at, status: c.status, used: !!c.usedAt, reason: codeSendReason(c),
      sentTo: await crypto.decrypt(c.maskedEnc), ...(c.detail && c.status === 'failed' ? { detail: c.detail } : {}),
    })));
  }

  /** The site's Feedback inbox, newest first. Owners reach only their own sites (adminSite). */
  async adminFeedbackList(admin: AdminUser, siteId: string, status: 'waiting' | 'answered' | 'closed' | 'all' = 'waiting'): Promise<AdminFeedbackRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const all = await repo.listFeedback();
    const list = all.filter((f) => status === 'all' || (status === 'waiting' ? f.status === 'open' : f.status === status));
    const members = new Map((await repo.getMembers([...new Set(list.map((f) => f.memberId))])).map((m) => [m.id, m]));
    return list.map((f) => {
      const m = members.get(f.memberId);
      return { ...f, memberName: m?.displayName || 'A former member', ...(m ? { memberStatus: m.status } : {}), flagged: f.notes.some((n) => n.flags?.length) };
    });
  }

  /** One feedback conversation. Opening it clears its "new" mark and is recorded in the audit log. */
  async adminFeedback(admin: AdminUser, siteId: string, id: string): Promise<AdminFeedbackRow> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const f = await repo.getFeedback(id);
    if (!f) throw new RuleError('not_found', 'Feedback not found.', 404);
    if (f.teamUnread) await repo.saveFeedback({ ...f, teamUnread: false });
    await this.audit(admin, 'feedback.view', site.id, f.memberId, f.id);
    const m = await repo.getMember(f.memberId);
    return { ...f, teamUnread: false, memberName: m?.displayName || 'A former member', ...(m ? { memberStatus: m.status } : {}), flagged: f.notes.some((n) => n.flags?.length) };
  }

  /** The team's answer: shown on the member's Feedback page, and emailed to them unless email is false. */
  async adminFeedbackReply(admin: AdminUser, siteId: string, id: string, input: { body?: string; email?: boolean; close?: boolean }): Promise<AdminFeedbackRow & { emailed: boolean }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const f = await repo.getFeedback(id);
    if (!f) throw new RuleError('not_found', 'Feedback not found.', 404);
    const body = String(input.body ?? '').trim();
    if (!body) throw new RuleError('empty', 'Write a reply first.');
    if (body.length > FEEDBACK_MAX) throw new RuleError('too_long', `Please keep it under ${FEEDBACK_MAX.toLocaleString('en-US')} characters.`);
    const m = await repo.getMember(f.memberId);
    let emailed = false;
    if (input.email !== false && m?.emailEnc && !m.emailBouncedAt && m.status !== 'deleted' && this.deps.notifier.sendFeedbackReply) {
      try {
        await this.deps.notifier.sendFeedbackReply({ site, email: await this.crypto(site).decrypt(m.emailEnc), reply: body, url: siteAppUrl(site) ? `${siteAppUrl(site)}/feedback` : '' });
        await this.deps.control.logMail({ siteId: site.id, kind: 'notice', at: this.iso() }).catch(() => {});
        emailed = true;
      } catch (e) { console.error('[feedback] reply email failed', (e as Error).message); }
    }
    const now = this.iso();
    const saved: Feedback = {
      ...f, notes: [...f.notes, { id: randomId('fbn_'), from: 'team' as const, body, at: now, byEmail: admin.email, ...(emailed ? { emailed } : {}) }].slice(-100),
      status: input.close ? 'closed' : 'answered', updatedAt: now, memberUnread: true, teamUnread: false,
    };
    await repo.saveFeedback(saved);
    await this.audit(admin, 'feedback.reply', site.id, f.memberId, `${f.id}${emailed ? ', emailed' : ''}`);
    this.changed();
    return { ...saved, memberName: m?.displayName || 'A former member', ...(m ? { memberStatus: m.status } : {}), flagged: saved.notes.some((n) => n.flags?.length), emailed };
  }

  /** Close a conversation that needs nothing more (or open it again). The member can still write a follow-up. */
  async adminFeedbackStatus(admin: AdminUser, siteId: string, id: string, status: 'open' | 'closed'): Promise<{ ok: true }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const f = await repo.getFeedback(id);
    if (!f) throw new RuleError('not_found', 'Feedback not found.', 404);
    if (status !== 'open' && status !== 'closed') throw new RuleError('bad_status', 'Unknown status.');
    await repo.saveFeedback({ ...f, status, teamUnread: false });
    await this.audit(admin, 'feedback.' + (status === 'closed' ? 'close' : 'reopen'), site.id, f.memberId, f.id);
    this.changed();
    return { ok: true };
  }

  /** Everyone a member liked, newest first, for the admin (mass-liking reviews). Recorded in the audit log. */
  async adminMemberLikes(admin: AdminUser, siteId: string, memberId: string): Promise<AdminLikeRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    const likes = (await repo.listLikesFrom(m.id)).sort((a, b) => b.at.localeCompare(a.at));
    const likedMe = new Map((await repo.listLikesTo(m.id)).map((l) => [l.fromId, l.at]));
    const others = new Map((await repo.getMembers(likes.map((l) => l.toId))).map((x) => [x.id, x]));
    await this.audit(admin, 'member.likes.list', site.id, m.id, `${likes.length} likes`);
    return likes.map((l) => {
      const o = others.get(l.toId);
      const theirs = likedMe.get(l.toId);
      return {
        otherId: l.toId, otherName: o?.displayName || 'A former member', at: l.at,
        ...(o?.gender ? { otherGender: o.gender } : {}),
        // who went first: liking back someone who liked them first isn't reaching out
        ...(theirs ? { mutual: true, likedBack: theirs <= l.at } : {}),
      };
    });
  }

  async adminMemberConversation(admin: AdminUser, siteId: string, memberId: string, otherId: string): Promise<AdminMessageRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    const msgs = await repo.listMessagesBetween(m.id, otherId);
    await this.audit(admin, 'member.messages.view', site.id, m.id, `with ${otherId}, ${msgs.length} messages`);
    return msgs.map((x) => ({ id: x.id, fromId: x.fromId, body: x.body, at: x.at, flags: x.flags, held: x.held, ...(x.readAt ? { readAt: x.readAt } : {}), ...(x.deletedBy ? { deletedBy: Object.keys(x.deletedBy) } : {}), ...this.langOf(this.translationOffer(x.body, ADMIN_READS)) }));
  }

  private deletionInfo(m: Member) {
    return {
      ...(m.status === 'deleted' && m.deletedAt ? { deletedAt: m.deletedAt, deletedReason: m.deletedReason, purgeAt: this.purgeAt(m.deletedAt) } : {}),
      ...(m.emailBouncedAt ? { emailBounced: true } : {}),
      ...(m.marketingOptOutAt ? { optedOut: true } : {}),
    };
  }

  private async readDeviceLog(site: Site, m: Member) {
    const crypto = this.crypto(site);
    const dec = async (v?: string) => (v ? await crypto.decrypt(v).catch(() => undefined) : undefined);
    return Promise.all((m.deviceLog ?? []).map(async (d) => ({ at: d.at, event: d.event, ip: await dec(d.ipEnc), userAgent: await dec(d.userAgentEnc), country: d.country ? countryName(d.country) : undefined })));
  }

  async adminMembers(admin: AdminUser, siteId: string, opts: { search?: string; page?: number; status?: AdminMemberFilter }) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const page = Math.max(1, opts.page ?? 1);
    const notBack = opts.status === 'notback';
    const watched = opts.status === 'watched';
    const status = !notBack && !watched && opts.status && ['active', 'suspended', 'deleted'].includes(opts.status) ? opts.status as MemberStatus : undefined;
    const { total, rows } = await repo.listAllMembers(25, (page - 1) * 25, opts.search, status, { notBack, watched });
    const photos = await repo.listPhotosFor(rows.map((r) => r.id));
    const counts = await repo.importedComeback();
    const window = await this.comebackWindow(repo);
    const comeback: ImportedComeback | undefined = counts.waiting + counts.cameBack + counts.removed ? { ...window, ...counts } : undefined;
    const out: AdminMemberRow[] = [];
    for (const m of rows) {
      const waiting = m.status === 'active' && !!m.imported && m.lastActiveAt <= m.imported.at && !m.keepImported;
      out.push({
        ...(m.imported ? { imported: true } : {}),
        source: describeSignupSource(m.signupSource, { imported: !!m.imported }),
        ...(waiting && window.deadline ? { removeAt: window.deadline } : {}),
        id: m.id, displayName: m.displayName || '(unfinished signup)', age: ageFromBirthYear(m.birthYear, this.now()),
        city: m.city, status: m.status, ...this.deletionInfo(m), tier: this.tierOf(m), createdAt: m.createdAt, lastActiveAt: m.lastActiveAt,
        photoCount: photos.filter((p) => p.memberId === m.id).length, reports: await repo.countReports(m.id), flags: riskFlags(m),
        ...(m.status === 'suspended' && m.suspension ? { suspension: m.suspension } : {}),
        ...(m.watch ? { watch: m.watch } : {}),
        ...(hiddenFromDating(site, m) ? { hiddenFromDating: true } : {}),
        ...(hiddenFromGroups(site, m) ? { hiddenFromGroups: true } : {}),
      });
    }
    const watchedCount = await repo.countWatched();
    return { total, page, rows: out, watched: watchedCount, ...(comeback ? { comeback } : {}) };
  }

  /**
   * Suspend or reinstate. When suspending, the admin can send a safety notice to everyone who exchanged
   * delivered messages with the member. It is sent once per member and names only their display name.
   */
  async adminSetMemberStatus(admin: AdminUser, siteId: string, memberId: string, status: MemberStatus, opts: { reason?: SuspendReason; notifyContacts?: boolean } = {}): Promise<SuspendResult> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    let notified = 0;
    let noEmail = 0;
    if (status !== 'active' && status !== 'suspended' && status !== 'deleted') throw new RuleError('bad_status', 'Unknown status.');
    let saved: Member = status === 'deleted'
      ? { ...m, status, deletedAt: m.deletedAt ?? this.iso(), deletedReason: m.deletedReason ?? 'admin' }
      // restoring someone taken off for not coming back keeps them on the site from now on
      : { ...m, status, deletedAt: undefined, deletedReason: undefined, ...(m.deletedReason === 'inactive' ? { keepImported: true } : {}), ...(m.deletedReason === 'no_about' ? { keepNoAbout: true } : {}) };
    if (status === 'suspended' && m.status !== 'suspended') {
      const label = { scam: 'possible scammer', safety: 'safety', other: 'other' }[opts.reason ?? 'other'] ?? 'other';
      saved.suspension = this.adminSuspension(admin, opts.reason ?? 'other', `Suspended by an admin (${label}).`);
    }
    if (status === 'active' && m.status === 'suspended') {
      // Reinstating someone the country rule suspended means they're genuine: that country is allowed for them from now on.
      const c = m.suspension?.reason === 'country' ? m.suspension.country : undefined;
      // ...and reinstating someone a niche hard rule suspended keeps them from being suspended again for the same words
      if (m.suspension?.reason === 'niche' && m.suspension.key) saved.nicheReview = { ...m.nicheReview, allowKey: m.suspension.key };
      saved.suspension = undefined;
      if (c) saved.risk = { ...m.risk, allowCountries: [...new Set([...(m.risk?.allowCountries ?? []), c])] };
    }
    if (status === 'suspended' && opts.notifyContacts && !m.safetyNoticeAt) {
      const msgs = (await repo.listMessagesInvolving(m.id)).filter((x) => !x.held);
      const ids = [...new Set(msgs.map((x) => (x.fromId === m.id ? x.toId : x.fromId)))];
      const crypto = this.crypto(site);
      for (const c of await repo.getMembers(ids)) {
        if (c.status !== 'active' || !c.emailEnc || c.emailBouncedAt || !this.deps.notifier.sendSafetyNotice) { noEmail++; continue; }
        try {
          await this.deps.notifier.sendSafetyNotice({ site, email: await crypto.decrypt(c.emailEnc), displayName: m.displayName });
          await this.deps.control.logMail({ siteId: site.id, kind: 'notice', at: this.iso() }).catch(() => {});
          notified++;
        } catch (e) { noEmail++; console.error('[safety-notice] send failed', (e as Error).message); }
      }
      saved = { ...saved, safetyNoticeAt: this.iso() };
    }
    await repo.saveMember(saved);
    if (status !== 'active') await repo.deleteSessionsOf(m.id);
    // off the site: their waiting queue items need no decision. Back: their photos etc. wait for one again.
    if (status !== 'active') await this.closeItemsOfGoneMembers(repo, [m.id]);
    else if (m.status !== 'active') await this.reopenItemsOf(repo, m.id);
    await this.audit(admin, 'member.status', site.id, memberId, [status, opts.reason, m.suspension?.reason === 'country' && status === 'active' ? `allowed ${m.suspension.country}` : '', opts.notifyContacts ? `notice sent to ${notified}, ${noEmail} without email` : ''].filter(Boolean).join(', '));
    this.changed();
    return { ok: true, notified, noEmail };
  }

  // ---------------- Re-check the possible-scammer hints of members already here ----------------

  /**
   * Runs today's possible-scammer hints (riskFlags) over every active member, so a new rule (a new scam
   * phrase, say) reaches profiles written before it. Queues the ones that now qualify and refreshes the
   * wording of waiting items. Respects "Looks fine". No AI calls. A dry run only counts. Clean-up job task recheck-flags.
   */
  async recheckRiskFlags(site: Site, opts: { dryRun: boolean }): Promise<{ site: string; dryRun: boolean; members: Record<string, number>; names: Record<string, string[]> }> {
    const repo = await this.repo(site);
    const members: Record<string, number> = {};
    const bump = (k: string) => { members[k] = (members[k] ?? 0) + 1; };
    // Name hints (Dec 21 2026): display names listed so Jeff can judge the rule (up to 60 per group, admins only).
    const names: Record<string, string[]> = {};
    const note = (k: string, n: string) => { const l = (names[k] ??= []); if (l.length < 60) l.push(n); };
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      for (const m of rows) {
        if (m.status !== 'active') continue;
        bump('active members checked');
        const all0 = riskFlags(m), queued = all0.some((f) => f.review);
        for (const f of all0) {
          if (f.code !== 'full_name' && f.code !== 'full_name_note' && f.code !== 'old_name') continue;
          const label = f.code === 'full_name' ? 'first + last name (woman)' : f.code === 'full_name_note' ? 'first + last name (not a woman)' : 'old-fashioned name';
          bump(`has ${label}`);
          note(`${label}: ${queued ? 'with enough other hints to queue' : 'note only'}`, `${m.displayName}${queued ? ` [${riskReasons(all0).join(', ')}]` : ''}`);
        }
        const key = riskReviewKey(m);
        if (!key || key === m.risk?.clearedKey) continue;
        const open = m.risk?.openItemId ? await repo.getModeration(m.risk.openItemId) : null;
        if (open?.status === 'pending') { bump('already waiting in the queue'); if (!opts.dryRun) await this.checkRisk(site, repo, m); continue; }
        const all = riskFlags(m);
        bump(`newly queued (${riskConfidence(all) ?? 'low'})`);
        for (const f of all) if (f.code === 'scam_phrases') bump('with scam wording');
        for (const f of all) if (f.code === 'impossible_height' || f.code === 'rare_height') bump(`with ${f.code === 'impossible_height' ? 'an impossible' : 'an extremely rare'} height`);
        if (all.some((f) => f.code === 'full_name' || f.code === 'full_name_note' || f.code === 'old_name')) bump('newly queued with a name hint');
        if (!opts.dryRun) { await this.checkRisk(site, repo, m); await repo.saveMember(m); }
      }
      if (rows.length < 500) break;
    }
    if (!opts.dryRun) this.changed();
    return { site: site.slug, dryRun: opts.dryRun, members, names };
  }

  // ---------------- One-time clean-up: professional-photo score and fingerprints for photos already here ----------------

  /**
   * Scores photos uploaded before the fake-profile checks (Dec 2026): sends each photo without a
   * professional-photo score to WhatBox AI (that check only), adds its picture fingerprint, then re-reads the
   * fake-profile hints of every member touched, which queues the ones that now look fake. A dry run only counts.
   * Deleted and suspended members' photos are skipped. Run by the clean-up job (task score-photos).
   */
  async scorePhotosOnSite(site: Site, opts: {
    dryRun: boolean; maxPhotos?: number;
    fetchPhoto: (url: string) => Promise<Uint8Array | null>;
    fingerprintOf?: (data: Uint8Array) => Promise<string | undefined>;
  }): Promise<{ site: string; dryRun: boolean; photos: Record<string, number>; members: Record<string, number> }> {
    const repo = await this.repo(site);
    const photos: Record<string, number> = {}, members: Record<string, number> = {};
    const bump = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const all: Member[] = [];
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      all.push(...rows.filter((m) => m.status === 'active'));
      if (rows.length < 500) break;
    }
    const touched = new Set<string>();
    let sent = 0;
    for (let i = 0; i < all.length; i += 200) {
      for (const p of await repo.listPhotosFor(all.slice(i, i + 200).map((m) => m.id))) {
        if (p.status === 'rejected') continue;
        bump(photos, 'photos checked');
        const needPro = !p.aiPro, needFp = !p.fingerprint && !!opts.fingerprintOf;
        if (!needPro && !needFp) { bump(photos, 'already scored'); continue; }
        if (!p.blobKey || !this.deps.photos) { bump(photos, 'no photo file (demo or missing)'); continue; }
        if (opts.dryRun) { bump(photos, 'to score now'); continue; }
        if (sent >= (opts.maxPhotos ?? 20_000)) { bump(photos, 'over this run\'s limit (run again)'); continue; }
        sent++;
        try {
          const data = await opts.fetchPhoto(this.deps.photos.readUrl(site, p.blobKey));
          if (!data) { bump(photos, 'photo file missing'); continue; }
          const next: Photo = { ...p };
          if (needFp) { const fp = await opts.fingerprintOf!(data).catch(() => undefined); if (fp) next.fingerprint = fp; }
          if (needPro && this.deps.photoChecker) {
            const ai = await this.deps.photoChecker.check(site, data, ['pro']);
            await this.deps.control.recordUsage(site.id, 'ai_photo', 1, this.iso()).catch(() => {});
            if (ai.pro) { next.aiPro = ai.pro; bump(photos, ai.pro.score >= PRO_PHOTO_SCORE ? 'scored: looks professional' : 'scored: looks personal'); }
            else bump(photos, 'WhatBox AI declined (left unscored)');
          }
          await repo.savePhoto({ ...(await repo.getPhoto(p.id) ?? p), aiPro: next.aiPro, fingerprint: next.fingerprint });
          touched.add(p.memberId);
        } catch (e) {
          bump(photos, 'WhatBox AI check failed');
          console.error('[score-photos]', site.id, (e as Error).message);
        }
      }
    }
    if (opts.dryRun) {
      photos['estimated cost (USD, about)'] = Math.round((photos['to score now'] ?? 0) * 0.002 * 100) / 100;
      return { site: site.slug, dryRun: true, photos, members };
    }
    const before = new Set((await repo.listModeration('pending', { kind: 'risk', limit: 100_000 })).map((x) => x.memberId));
    for (const id of touched) await this.refreshPhotoHints(site, repo, id);
    for (const x of await repo.listModeration('pending', { kind: 'risk', limit: 100_000 })) {
      if (!touched.has(x.memberId)) continue;
      bump(members, before.has(x.memberId) ? 'already in the queue (reasons updated)' : `newly queued (${x.confidence ?? 'low'})`);
      for (const r of x.reasons) if (['all photos professional', 'professional photos', 'photo on another account'].includes(r)) bump(members, `with: ${r}`);
    }
    members['members with photos scored'] = touched.size;
    this.changed();
    return { site: site.slug, dryRun: false, photos, members };
  }

  // ---------------- One-time clean-up: DateALittle photos that don't look like a little person ----------------

  /**
   * Dec 2026 (Jeff). Sends each active member's main and public photos that WhatBox AI hasn't looked at for short
   * stature yet (recheck: all of them), saves the answer on the photo (admins only), then puts members whose photos
   * show an average-height person, and none a little person, in the review queue. The dry run also sends and saves
   * the photo answers (so apply doesn't pay twice; members and the queue see nothing) and counts who would be flagged.
   */
  async statureCheckOnSite(site: Site, opts: {
    dryRun: boolean; recheck?: boolean; maxPhotos?: number;
    fetchPhoto: (url: string) => Promise<Uint8Array | null>;
  }) {
    if (!statureCheckOn(site)) throw new RuleError('no_niche', 'This check is for sites for little people (DateALittle).');
    const repo = await this.repo(site);
    const photos: Record<string, number> = {}, members: Record<string, number> = {};
    const bump = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const all: Member[] = [];
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      all.push(...rows.filter((m) => m.status === 'active'));
      if (rows.length < 500) break;
    }
    let sent = 0;
    for (let i = 0; i < all.length; i += 200) {
      for (const p of statureCheckPhotos(await repo.listPhotosFor(all.slice(i, i + 200).map((m) => m.id)))) {
        bump(photos, 'main and public photos');
        if (p.aiStature && !opts.recheck) { bump(photos, 'already looked at'); continue; }
        if (!p.blobKey || !this.deps.photos || !this.deps.photoChecker) { bump(photos, 'no photo file (demo or missing)'); continue; }
        if (sent >= (opts.maxPhotos ?? 20_000)) { bump(photos, "over this run's limit (run again)"); continue; }
        sent++;
        try {
          const data = await opts.fetchPhoto(this.deps.photos.readUrl(site, p.blobKey));
          if (!data) { bump(photos, 'photo file missing'); continue; }
          const ai = await this.deps.photoChecker.check(site, data, ['stature']);
          await this.deps.control.recordUsage(site.id, 'ai_photo', 1, this.iso()).catch(() => {});
          if (!ai.stature) { bump(photos, 'WhatBox AI declined (left unscored)'); continue; }
          await repo.savePhoto({ ...(await repo.getPhoto(p.id) ?? p), aiStature: ai.stature });
          bump(photos, ai.stature.score >= STATURE_PHOTO.SHOWS ? 'looks like a little person'
            : ai.stature.view === 'upper' || ai.stature.view === 'full' ? (ai.stature.score <= STATURE_PHOTO.NOT_SHOWN ? 'average-height look' : "body shows, can't tell")
            : ai.stature.view === 'face' ? "face only, can't tell" : "no person or a group, can't tell");
        } catch (e) {
          bump(photos, 'WhatBox AI check failed');
          console.error('[stature-photos]', site.id, (e as Error).message);
        }
      }
    }
    for (const m of all) {
      const r = await this.statureCheckMember(site, repo, m, { dryRun: opts.dryRun });
      if (!r) continue;
      const stature = typeof m.fields.stature === 'string' ? m.fields.stature : 'not answered';
      const label = r === 'raised' ? (opts.dryRun ? 'would be queued' : 'queued') : r === 'waiting' ? 'already waiting in the queue' : 'an admin already marked fine';
      bump(members, label);
      if (r === 'raised') bump(members, `${label}, stature: ${stature}`);
    }
    photos['estimated cost (USD, about)'] = Math.round(sent * 0.003 * 100) / 100;
    if (!opts.dryRun) this.changed();
    // counts only: the report is printed in the workflow log, which the public can read. Admins see who in the queue.
    return { site: site.slug, dryRun: opts.dryRun, activeMembers: all.length, photos, members };
  }

  // ---------------- One-time clean-up: sexual usernames/About me, and photos never checked by WhatBox AI ----------------

  /**
   * Dec 2026. Members: a sexual username ("7in19YO") or sexual solicitation in About me ("DTF") puts them in the
   * review queue (the same flag new profiles get). Photos: ones that came over from the old sites already approved
   * were never looked at by WhatBox AI, so a phone number or "DTF" written on a selfie went live. Each is checked
   * now (adult + contact + sexual text); a hit hides the photo and queues it for a person, the same as a new upload.
   * recheck: also re-check photos WhatBox AI already passed (to apply the newer text rules). A dry run only counts.
   */
  /**
   * Join dates of imported members (Dec 2026). They should be the date they joined the OLD site, never the import
   * day, so they don't count or show as new sign-ups. Reports how the dates look (counts and years only) and, unless
   * dryRun, repairs any that look new or were never known: the earliest old-site date we have for them (photo dates,
   * their last visit on the old site). Saving also brings the database's join-date column in line with the profile.
   */
  /**
   * Who would be stopped on the "Quick update" screen at their next sign-in, and why (counts only, changes nothing).
   * Active members who finished sign-up; those who never did already go to sign-up's steps instead.
   */
  async profileGapsReport(site: Site): Promise<{ site: string; activeMembers: number; wouldBeStopped: number; byReason: Record<string, number>; stoppedImported: number; stoppedSeenLast90Days: number; signUpNotFinished: number; outdated: { members: number; seenLast90Days: number; byReason: Record<string, number> } }> {
    const repo = await this.repo(site);
    const byReason: Record<string, number> = {};
    let active = 0, stopped = 0, imported = 0, recent = 0, unfinished = 0;
    const outdated = { members: 0, seenLast90Days: 0, byReason: {} as Record<string, number> };
    const since = this.now().getTime() - 90 * 86_400_000;
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      for (const m of rows) {
        if (m.status !== 'active') continue;
        active++;
        if (!m.profileComplete) { unfinished++; continue; }
        const old = new Set(outdatedAnswers(site, m));
        if (old.size) {
          outdated.members++;
          if (Date.parse(m.lastActiveAt) >= since) outdated.seenLast90Days++;
          for (const why of old) outdated.byReason[why] = (outdated.byReason[why] ?? 0) + 1;
        }
        const gaps = requiredGaps(site, m).filter((i) => !i.partner);
        if (!gaps.length) continue;
        stopped++;
        if (m.imported) imported++;
        if (Date.parse(m.lastActiveAt) >= since) recent++;
        for (const g of gaps) {
          const why = g.key === 'about' ? (m.about?.trim() ? 'About me under 25 characters' : 'About me empty') : `${g.label}: ${g.problem ? 'answer no longer a choice' : 'missing'}`;
          byReason[why] = (byReason[why] ?? 0) + 1;
        }
      }
      if (rows.length < 500) break;
    }
    return { site: site.slug, activeMembers: active, wouldBeStopped: stopped, byReason, stoppedImported: imported, stoppedSeenLast90Days: recent, signUpNotFinished: unfinished, outdated };
  }

  /**
   * Clean-up task contact-text (Dec 2026): About me read with the hidden-contact checks (digits scattered through the
   * text, broken-up email addresses). Active members caught only by those new checks go to the queue as
   * "contact info in profile" (flag for review, nothing is changed or suspended). Dry run counts only.
   * Names are display names, which members see on the site anyway, so admins can find them.
   */
  async checkContactTextOnSite(site: Site, opts: { dryRun: boolean }): Promise<{ site: string; dryRun: boolean; activeChecked: number; foundNow: number; newlyFound: number; alreadyQueued: number; queued: number; byKind: Record<string, number>; names: string[] }> {
    const repo = await this.repo(site);
    const byKind: Record<string, number> = {};
    const names: string[] = [];
    let checked = 0, foundNow = 0, newly = 0, already = 0, queued = 0;
    const waiting = new Set((await repo.listModeration('pending', { kind: 'profile', limit: 100_000 }))
      .filter((i) => i.reasons.includes('contact info in profile')).map((i) => i.memberId));
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      for (const m of rows) {
        if (m.status !== 'active' || !m.about?.trim()) continue;
        checked++;
        const now = findContactInfo(m.about);
        if (!now.length) continue;
        foundNow++;
        if (findContactInfo(m.about, { hidden: false }).length) continue; // the old check already saw this one
        newly++;
        const kinds = new Set(findHiddenContact(m.about).map((h) => h.scattered ? 'phone, scattered digits' : h.kind === 'email' ? 'email, broken up or spelled out' : 'phone, digits and number words'));
        for (const k of kinds) byKind[k] = (byKind[k] ?? 0) + 1;
        if (names.length < 50) names.push(m.displayName || '(no name)');
        if (waiting.has(m.id)) { already++; continue; }
        if (!opts.dryRun) {
          await repo.saveModeration({
            id: randomId('mod_'), kind: 'profile', refId: m.id, memberId: m.id,
            summary: m.about.slice(0, 280), reasons: ['contact info in profile'], status: 'pending', createdAt: this.iso(),
          });
        }
        queued++;
      }
      if (rows.length < 500) break;
    }
    if (!opts.dryRun && queued) this.changed();
    return { site: site.slug, dryRun: opts.dryRun, activeChecked: checked, foundNow, newlyFound: newly, alreadyQueued: already, queued, byKind, names };
  }

  async fixImportedJoinDates(site: Site, opts: { dryRun: boolean }): Promise<{ site: string; dryRun: boolean; members: Record<string, number>; joinYears: Record<string, number> }> {
    const repo = await this.repo(site);
    const members: Record<string, number> = {}, joinYears: Record<string, number> = {};
    const bump = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const all: Member[] = [];
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      all.push(...rows.filter((m) => !!m.imported));
      if (rows.length < 500) break;
    }
    bump(members, 'imported members', all.length);
    const DAY = 86_400_000;
    // re-read just before saving, so a member using the site right now keeps everything else as it is
    const save = async (id: string, createdAt?: string) => { const cur = await repo.getMember(id); if (cur) await repo.saveMember(createdAt ? { ...cur, createdAt } : cur); };
    for (let i = 0; i < all.length; i += 200) {
      const chunk = all.slice(i, i + 200);
      const photos = await repo.listPhotosFor(chunk.map((m) => m.id));
      for (const m of chunk) {
        const firstImport = Date.parse(m.imported!.at);
        const joined = Date.parse(m.createdAt);
        const unknown = !Number.isFinite(joined) || joined < Date.UTC(1996, 0, 1); // 1970 means the old site had no date
        const looksNew = Number.isFinite(joined) && joined >= firstImport - 2 * DAY;
        if (!unknown && !looksNew) {
          bump(members, 'join date is from the old site');
          bump(joinYears, new Date(joined).getUTCFullYear().toString());
          if (!opts.dryRun) await save(m.id); // brings the join-date column the lists sort by in line
          continue;
        }
        bump(members, unknown ? 'join date missing (shows 1970)' : 'join date looks new (import day or later)');
        const old = [m.lastActiveAt, ...photos.filter((p) => p.memberId === m.id).map((p) => p.createdAt)]
          .map((x) => Date.parse(x)).filter((t) => Number.isFinite(t) && t >= Date.UTC(1996, 0, 1) && t < firstImport - 2 * DAY);
        if (!old.length) { bump(members, 'no old-site date to use (left as is)'); if (!opts.dryRun) await save(m.id); continue; }
        const at = new Date(Math.min(...old)).toISOString();
        bump(joinYears, at.slice(0, 4));
        bump(members, opts.dryRun ? 'would get their old-site date' : 'given their old-site date');
        if (!opts.dryRun) await save(m.id, at);
      }
    }
    return { site: site.slug, dryRun: opts.dryRun, members, joinYears: Object.fromEntries(Object.entries(joinYears).sort()) };
  }

  /**
   * One-time clean-up (Jeff, Dec 6 2026): active members who haven't used the site for `months` come off it, the same
   * soft delete as imported members who never came back (reason 'inactive': hidden, never emailed, erased for good
   * DELETED_RETENTION_DAYS later, signing in again brings them back). Their waiting queue items close.
   * "Last used" is lastActiveAt: for members brought over from the old site that is the old site's last-online date
   * (else its last sign-in, else its join date); here it moves every day the member uses the site.
   * Kept: paid/VIP members; on DateALittle, members who state dwarfism or short stature and are 5'6" or shorter,
   * on HFriends members who select a specific disability, not the 8+ boxes gawker pattern (inactiveKeep); those who state it but gave no height unless removeNoHeight. Suspended members are left alone
   * (signing in brings a deleted account back, so deleting would undo the suspension). Counts only.
   */
  async removeInactiveMembers(site: Site, opts: { dryRun: boolean; months: number; removeNoHeight?: boolean }): Promise<{
    site: string; dryRun: boolean; cutoff: string; members: Record<string, number>; lastUsedYears: Record<string, number>; queueItems: Record<string, number>;
  }> {
    if (!(opts.months >= 1)) throw new Error('months must be 1 or more');
    const repo = await this.repo(site);
    const members: Record<string, number> = {}, lastUsedYears: Record<string, number> = {}, queueItems: Record<string, number> = {};
    const bump = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const now = this.now();
    const cutoffDate = new Date(now.getTime()); cutoffDate.setUTCMonth(cutoffDate.getUTCMonth() - opts.months);
    const cutoff = cutoffDate.toISOString();
    const all: Member[] = [];
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      all.push(...rows);
      if (rows.length < 500) break;
    }
    const lastUsed = (m: Member) => { const t = Date.parse(m.lastActiveAt); return Number.isFinite(t) && t >= Date.UTC(1996, 0, 1) ? t : undefined; };
    const inactive = (m: Member) => { const t = lastUsed(m); return t === undefined || t < cutoffDate.getTime(); };
    const remove: Member[] = [];
    for (const m of all) {
      if (m.status === 'deleted') { bump(members, 'already deleted (not counted below)'); continue; }
      if (!inactive(m)) { bump(members, m.status === 'active' ? 'active: used the site since the cutoff (kept)' : 'suspended: used the site since the cutoff'); continue; }
      if (m.status !== 'active') { bump(members, 'inactive but suspended (left suspended)'); continue; }
      bump(members, 'inactive (not used since the cutoff)');
      if (this.tierOf(m) !== 'free') { bump(members, 'kept: paid or VIP member'); continue; }
      const keep = inactiveKeep(site, m);
      if (keep === 'short') { bump(members, `kept: states dwarfism or short stature, 5'6" or shorter`); continue; }
      if (keep === 'disability') { bump(members, 'kept: selects a disability'); continue; }
      if (keep === 'short_no_height') {
        bump(members, 'states dwarfism or short stature but gave no height');
        if (!opts.removeNoHeight) { bump(members, 'kept: states dwarfism or short stature, no height'); continue; }
      }
      remove.push(m);
      bump(members, opts.dryRun ? 'would be removed' : 'removed');
      bump(members, m.imported ? 'of those removed: came over from the old site' : 'of those removed: joined on the new site');
      if (site.settings.niche?.kind === 'disability') {
        const pick = disabilityPick(m);
        bump(members, `of those removed: ${({ nothing: 'selected nothing', no_disability: 'said no disability', prefer_not: 'only prefer not to say', gawker_all: 'ticked 8+ disability boxes (gawker pattern)', gawker_mixed: 'no disability plus others (gawker pattern)', specific: 'selects a disability' } as const)[pick]}`);
      }
      const t = lastUsed(m);
      if (t === undefined) bump(members, 'of those removed: no last-used date at all (old site had none)');
      bump(lastUsedYears, t === undefined ? 'none' : new Date(t).getUTCFullYear().toString());
    }
    const ids = new Set(remove.map((m) => m.id));
    for (const x of await repo.listModeration('pending', { limit: 100_000 })) {
      bump(queueItems, 'waiting items on the site (all members)');
      if (MEMBER_ITEM_KINDS.has(x.kind) && ids.has(x.memberId)) { bump(queueItems, `${opts.dryRun ? 'would close' : 'closed'}: ${x.kind}`); bump(queueItems, `${opts.dryRun ? 'would close' : 'closed'}: total`); }
    }
    if (!opts.dryRun && remove.length) {
      const at = this.iso();
      for (const m of remove) {
        const cur = await repo.getMember(m.id); // re-read: someone signing in right now stays
        if (!cur || cur.status !== 'active' || !inactive(cur)) { bump(members, 'skipped: used the site during the run'); continue; }
        await repo.saveMember({ ...cur, status: 'deleted', deletedAt: at, deletedReason: 'inactive' });
        await repo.deleteSessionsOf(cur.id);
      }
      await this.closeItemsOfGoneMembers(repo);
      this.changed();
    }
    return { site: site.slug, dryRun: opts.dryRun, cutoff, members, lastUsedYears: Object.fromEntries(Object.entries(lastUsedYears).sort()), queueItems };
  }

  /**
   * One-time clean-up (Jeff, Dec 12 2026; taller than 5'8" since Dec 21), DateALittle only: active members whose height shows as at least TALL_MIN_INCHES
   * are suspended (the same hard rule new sign-ups now meet, 'too_tall'), so the account and its email stay known and
   * blocked for good; members the first version soft-deleted (reason 'off_niche') are suspended too, so signing in
   * can't bring them back and they're never erased. Their waiting queue items close. Suspended members are left alone.
   * The report breaks them down so Jeff can decide the edge cases: by gender, stature answer, last used, paid/VIP,
   * ID verified, couples, and About me mentions of little people (partners/family). keep* options keep those groups.
   * Samples carry no names, ids or text. Counts only otherwise.
   */
  async removeTallMembers(site: Site, opts: { dryRun: boolean; minInches?: number; keepPaid?: boolean; keepVerified?: boolean; keepClose?: boolean; keepMentions?: boolean; keepShortPartner?: boolean }): Promise<{
    site: string; dryRun: boolean; minHeight: string; members: Record<string, number>; removed: Record<string, Record<string, number>>; queueItems: Record<string, number>; samples: Record<string, string>[];
  }> {
    if (site.settings.niche?.kind !== 'dwarfism') throw new Error('This clean-up is for DateALittle only.');
    const min = opts.minInches ?? TALL_MIN_INCHES;
    const repo = await this.repo(site);
    const members: Record<string, number> = {}, queueItems: Record<string, number> = {};
    const removed: Record<string, Record<string, number>> = { gender: {}, stature: {}, height: {}, lastUsed: {}, joined: {}, aboutMe: {}, tier: {}, other: {} };
    const bump = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const ftIn = (i: number) => `${Math.floor(i / 12)}'${i % 12}"`;
    const all: Member[] = [];
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      all.push(...rows);
      if (rows.length < 500) break;
    }
    const now = this.now().getTime(), month = 30.44 * 86_400_000;
    const usedLabel = (m: Member) => {
      const t = Date.parse(m.lastActiveAt);
      if (!Number.isFinite(t) || t < Date.UTC(1996, 0, 1)) return 'no date';
      const mo = (now - t) / month;
      return mo <= 1 ? 'in the last month' : mo <= 12 ? '1-12 months ago' : mo <= 24 ? '12-24 months ago' : '24+ months ago';
    };
    const tall = (m: Member) => { const i = shownInches(m.fields.height); return i !== undefined && i >= min; };
    const partnerShort = (m: Member) => { if (!isCouple(m)) return false; const i = shownInches(m.partner!.fields.height); return i !== undefined && i < min; };
    const remove: Member[] = [];
    const samples: Record<string, string>[] = [];
    const sampleKinds = new Map<string, number>();
    const earlier: Member[] = [];
    for (const m of all) {
      if (m.status === 'deleted' && m.deletedReason === 'off_niche') { earlier.push(m); bump(members, opts.dryRun ? 'removed earlier for height: would be suspended instead' : 'removed earlier for height: suspended instead'); continue; }
      if (m.status === 'deleted') { bump(members, 'already deleted (not counted)'); continue; }
      const i = shownInches(m.fields.height);
      if (i === undefined) { bump(members, m.status === 'active' ? 'active, no height given (kept)' : 'suspended, no height given'); continue; }
      if (!tall(m) && !(isCouple(m) && shownInches(m.partner!.fields.height)! >= min)) { bump(members, m.status === 'active' ? `active, under ${ftIn(min)} (kept)` : `suspended, under ${ftIn(min)}`); continue; }
      if (m.status !== 'active') { bump(members, `${ftIn(min)} or taller but suspended (left suspended)`); continue; }
      if (!tall(m)) { bump(members, `couple: partner ${ftIn(min)}+ but the main profile is shorter (kept)`); continue; }
      bump(members, `active, ${ftIn(min)} or taller`);
      const tier = this.tierOf(m);
      const mention = lpMention(m.about);
      const verified = isIdVerified(site, m);
      if (opts.keepPaid && tier !== 'free') { bump(members, 'kept: paid or VIP'); continue; }
      if (opts.keepVerified && verified) { bump(members, 'kept: ID verified'); continue; }
      if (opts.keepShortPartner && partnerShort(m)) { bump(members, `kept: couple, partner under ${ftIn(min)}`); continue; }
      if (opts.keepClose && mention === 'close') { bump(members, 'kept: About me names a partner/family member and little people'); continue; }
      if (opts.keepMentions && mention === 'mentions') { bump(members, 'kept: About me mentions little people'); continue; }
      remove.push(m);
      bump(members, opts.dryRun ? 'would be suspended' : 'suspended');
      bump(removed.gender, GENDER_LABEL[m.gender] ?? String(m.gender));
      const stature = typeof m.fields.stature === 'string' ? m.fields.stature : 'not answered';
      const type = typeof m.fields.dwarfism_type === 'string' ? m.fields.dwarfism_type : undefined;
      bump(removed.stature, stature);
      if (type && type !== 'Not sure / no diagnosis' && type !== 'Prefer not to say') bump(removed.stature, 'names a type of dwarfism (contradicts the height)');
      bump(removed.height, i <= 71 ? `5'9"-5'11"` : i <= 74 ? `6'0"-6'2"` : `6'3" or taller`);
      const used = usedLabel(m);
      bump(removed.lastUsed, used);
      bump(removed.joined, m.imported ? 'came over from the old site' : 'joined on the new site');
      if (m.imported && Date.parse(m.lastActiveAt) > Date.parse(m.imported.at)) bump(removed.joined, 'old-site member who came back since the relaunch');
      bump(removed.aboutMe, mention === 'close' ? 'names a partner/family member and little people' : mention === 'mentions' ? 'mentions little people' : 'no mention of little people');
      bump(removed.tier, tier);
      if (verified) bump(removed.other, 'ID verified');
      if (isCouple(m)) bump(removed.other, partnerShort(m) ? `couple, partner under ${ftIn(min)}` : 'couple');
      if (m.watch) bump(removed.other, 'marked Watching by an admin');
      if (hiddenFromDating(site, m)) bump(removed.other, 'hid their profile from Dating');
      // A few anonymous examples per kind (no names, ids or text), so the groups can be judged.
      const kind = mention ?? (tier !== 'free' ? 'paid' : stature);
      if ((sampleKinds.get(kind) ?? 0) < 3 && samples.length < 15) {
        sampleKinds.set(kind, (sampleKinds.get(kind) ?? 0) + 1);
        const age = m.birthYear ? new Date(now).getUTCFullYear() - m.birthYear : undefined;
        samples.push({ gender: GENDER_LABEL[m.gender] ?? String(m.gender), age: age ? String(age) : '?', height: ftIn(i), stature, ...(type ? { dwarfismType: type } : {}),
          lastUsed: used, from: m.imported ? 'old site' : 'new site', tier, aboutMe: mention ?? 'no mention', ...(isCouple(m) ? { couple: 'yes' } : {}) });
      }
    }
    const ids = new Set(remove.map((m) => m.id));
    for (const x of await repo.listModeration('pending', { limit: 100_000 })) {
      bump(queueItems, 'waiting items on the site (all members)');
      if (MEMBER_ITEM_KINDS.has(x.kind) && ids.has(x.memberId)) { bump(queueItems, `${opts.dryRun ? 'would close' : 'closed'}: ${x.kind}`); bump(queueItems, `${opts.dryRun ? 'would close' : 'closed'}: total`); }
    }
    if (!opts.dryRun && (remove.length || earlier.length)) {
      const at = this.iso();
      const suspend = async (cur: Member) => {
        const hits = autoSuspendReasons(site, cur).filter((h) => h.code === 'too_tall');
        const text = hits[0]?.text ?? `Suspended automatically: height is taller than 5'8". DateALittle is for little people and short-statured people.`;
        await repo.saveMember({ ...cur, status: 'suspended', deletedAt: undefined, deletedReason: undefined, suspension: { at, by: 'auto', reason: 'niche', text, key: autoSuspendKey(autoSuspendReasons(site, cur)) } });
        await repo.deleteSessionsOf(cur.id);
        try {
          await this.deps.control.audit({ id: randomId('aud_'), at, actorId: 'system', actorEmail: 'Automatic rule', siteId: site.id, action: 'member.auto_suspend', target: cur.id, detail: 'niche: too_tall (height clean-up)' });
        } catch (e) { console.error('[audit] write failed', (e as Error).message); }
      };
      for (const m of remove) {
        const cur = await repo.getMember(m.id); // re-read: someone who changed their height just now is checked again
        if (!cur || cur.status !== 'active' || !tall(cur)) { bump(members, 'skipped: changed during the run'); continue; }
        await suspend(cur);
      }
      for (const m of earlier) {
        const cur = await repo.getMember(m.id);
        if (!cur || cur.status !== 'deleted' || cur.deletedReason !== 'off_niche') { bump(members, 'skipped: changed during the run'); continue; }
        await suspend(cur);
      }
      await this.closeItemsOfGoneMembers(repo);
      this.changed();
    }
    return { site: site.slug, dryRun: opts.dryRun, minHeight: ftIn(min), members, removed, queueItems, samples };
  }

  async checkContentOnSite(site: Site, opts: {
    dryRun: boolean; recheck?: boolean; maxPhotos?: number;
    fetchPhoto: (url: string) => Promise<Uint8Array | null>;
  }): Promise<{ site: string; dryRun: boolean; members: Record<string, number>; photos: Record<string, number> }> {
    const repo = await this.repo(site);
    const members: Record<string, number> = {}, photos: Record<string, number> = {};
    const bump = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const all: Member[] = [];
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      all.push(...rows.filter((m) => m.status === 'active'));
      if (rows.length < 500) break;
    }
    bump(members, 'active members', all.length);
    // Queue items raised by sexual-wording rules that have since been made smarter (Dec 2026: "hook up with ... the
    // beauty of love" is romantic, not a request). Drop the stale reason; close the item if nothing else is left.
    const byId = new Map(all.map((m) => [m.id, m]));
    for (const item of await repo.listModeration('pending', { kind: 'risk', limit: 100_000 })) {
      if (!item.reasons.some((r) => r === 'sexual wording' || r === 'sexual username')) continue;
      const m = byId.get(item.memberId);
      if (!m) continue;
      const all2 = riskFlags(m), codes = all2.map((f) => f.code);
      const stale = (item.reasons.includes('sexual wording') && !codes.includes('sexual_text')) || (item.reasons.includes('sexual username') && !codes.includes('sexual_name'));
      if (!stale) continue;
      const review = all2.filter((f) => f.review);
      if (!review.length && !m.risk?.countryReview) {
        bump(members, opts.dryRun ? 'sexual flag no longer applies: would clear from the queue' : 'sexual flag no longer applies: cleared from the queue');
        if (!opts.dryRun) {
          await repo.saveModeration({ ...item, status: 'approved', decidedAt: this.iso(), decidedBy: 'automatic re-check' });
          if (m.risk?.openItemId === item.id) { m.risk = { ...m.risk, openItemId: undefined }; await repo.saveMember(m); }
        }
      } else {
        bump(members, opts.dryRun ? 'sexual flag no longer applies: would update (other hints remain)' : 'sexual flag no longer applies: updated (other hints remain)');
        if (!opts.dryRun) {
          const cr = m.risk?.countryReview;
          await repo.saveModeration({ ...item, reasons: [...new Set([...(cr?.reasons ?? []), ...riskReasons(all2)])], summary: [cr?.text, ...review.map((f) => f.text)].filter(Boolean).join(' '), confidence: cr ? 'high' : riskConfidence(all2) ?? 'low' });
        }
      }
    }
    for (const m of all) {
      const codes = riskFlags(m).map((f) => f.code);
      const name = codes.includes('sexual_name'), text = codes.includes('sexual_text');
      if (!name && !text) continue;
      if (name) bump(members, 'sexual username');
      if (text) bump(members, 'sexual wording in About me');
      if (riskReviewKey(m) === m.risk?.clearedKey) { bump(members, 'already marked fine by an admin'); continue; }
      bump(members, opts.dryRun ? 'would go to the review queue' : 'sent to the review queue');
      if (!opts.dryRun) { await this.checkRisk(site, repo, m); await repo.saveMember(m); }
    }

    const waiting = new Set((await repo.listModeration('pending', { kind: 'photo', limit: 100_000 })).map((x) => x.refId));
    let sent = 0;
    for (let i = 0; i < all.length; i += 200) {
      const batch = await repo.listPhotosFor(all.slice(i, i + 200).map((m) => m.id));
      const privCount = new Map<string, number>();
      for (const x of batch) if (x.kind === 'private') privCount.set(x.memberId, (privCount.get(x.memberId) ?? 0) + 1);
      for (const p of batch) {
        if (p.status !== 'approved') continue; // waiting ones are handled by the "rules" clean-up; rejected ones are gone
        bump(photos, 'live photos');
        if (p.aiRating && !opts.recheck) { bump(photos, 'already checked by WhatBox AI'); continue; }
        if (!p.blobKey || !this.deps.photos || !this.deps.photoChecker) { bump(photos, 'no photo file (demo or missing)'); continue; }
        if (opts.dryRun) { bump(photos, 'to check now'); continue; }
        if (sent >= (opts.maxPhotos ?? 20_000)) { bump(photos, "over this run's limit (run again)"); continue; }
        sent++;
        try {
          const data = await opts.fetchPhoto(this.deps.photos.readUrl(site, p.blobKey));
          if (!data) { bump(photos, 'photo file missing'); continue; }
          const ai = await this.deps.photoChecker.check(site, data, ['adult', 'contact']);
          await this.deps.control.recordUsage(site.id, 'ai_photo', 1, this.iso()).catch(() => {});
          const flags = aiFlagsFor(site, ai);
          let rating = p.rating;
          if (RATING_RANK[ai.rating] > RATING_RANK[rating]) rating = ai.rating;
          // Nude on a public or main photo: moved to the member's private photos where the site allows nudity and
          // there is room (a person still reviews it); otherwise hidden for review.
          const move = rating === 'explicit' && p.kind !== 'private' && site.settings.explicitPhotosAllowed
            && (privCount.get(p.memberId) ?? 0) < PHOTO_LIMITS.private;
          if (move) privCount.set(p.memberId, (privCount.get(p.memberId) ?? 0) + 1);
          const explicitNotAllowed = rating === 'explicit' && !move && (p.kind !== 'private' || !site.settings.explicitPhotosAllowed);
          const hold = flags.length > 0 || explicitNotAllowed || move;
          const cur = (await repo.getPhoto(p.id)) ?? p;
          const blur = (move || (cur.kind === 'private' && rating !== 'safe')) && !cur.blur && cur.blobKey ? await this.deps.photos.blurred?.(site, cur.blobKey).catch(() => null) : null;
          await repo.savePhoto({ ...cur, rating, aiRating: ai.rating, ...(flags.length ? { aiFlags: flags } : {}), ...(hold ? { status: 'pending' } : {}),
            ...(move ? { kind: 'private' as const, movedPrivate: this.iso() } : {}), ...(blur ? { blur } : {}) });
          if (move) bump(photos, `nude: moved from ${p.kind} to private`);
          if (!hold) { bump(photos, rating !== p.rating ? `passed (now rated ${rating})` : 'passed'); continue; }
          for (const f of flags) bump(photos, `held: ${f.replace(/ \(.*\)$/, '')}`);
          if (explicitNotAllowed) bump(photos, 'held: nude');
          if (!waiting.has(p.id)) {
            await repo.saveModeration({
              id: randomId('mod_'), kind: 'photo', refId: p.id, memberId: p.memberId,
              summary: move ? `Live ${p.kind} photo rated nude by WhatBox AI: moved to private, waiting for review${flags.length ? `; ${flags.join(', ')}` : ''}`
                : `Live ${p.kind} photo hidden after a WhatBox AI check: ${[...flags, ...(explicitNotAllowed ? ['nude'] : [])].join(', ')}`,
              reasons: ['checked after import', ...flags, ...(ai.rating !== p.rating ? [`WhatBox AI rated it ${ai.rating}`] : [])],
              status: 'pending', createdAt: this.iso(),
            });
            waiting.add(p.id);
          }
        } catch (e) {
          bump(photos, 'WhatBox AI check failed (left as is)');
          console.error('[check-content]', site.id, (e as Error).message);
        }
      }
    }
    if (opts.dryRun) photos['estimated cost (USD, about)'] = Math.round((photos['to check now'] ?? 0) * 0.0025 * 100) / 100;
    else this.changed();
    return { site: site.slug, dryRun: opts.dryRun, members, photos };
  }

  /**
   * Jeff (Dec 12 2026): no members from Africa (except South Africa) or China on AfterH and DateALittle. Adds the named
   * presets (COUNTRY_PRESETS) to the site's high-risk country list, so new sign-ins from there are suspended
   * automatically from now on (countryRule: VPN users and possible travelers go to the queue instead), then runs the
   * country rule over members already here: sign-ins on the new site, old-site records, and profile country.
   * Suspended, not soft deleted: signing in would bring a deleted account back. A dry run changes neither.
   */
  async blockCountries(site: Site, opts: { dryRun: boolean; presets: string[] }): Promise<RulesReport & { listBefore: string[]; added: string[] }> {
    const unknown = opts.presets.filter((p) => !COUNTRY_PRESETS[p]);
    if (unknown.length || !opts.presets.length) throw new Error(`Unknown country list: ${unknown.join(', ') || '(none)'}. Use ${Object.keys(COUNTRY_PRESETS).join(', ')}.`);
    const before = highRiskCountries(site);
    const add = [...new Set(opts.presets.flatMap((p) => COUNTRY_PRESETS[p]))].filter((c) => !before.includes(c)).sort();
    const list = [...before, ...add].sort();
    if (!opts.dryRun && add.length) {
      site.settings = { ...site.settings, highRiskCountries: list };
      await this.deps.control.saveSite(site);
    }
    const report = await this.applyRulesToExisting(site, { dryRun: opts.dryRun, profileCountry: true, countries: list, membersOnly: true });
    return { ...report, listBefore: before, added: add };
  }

  // ---------------- One-time clean-up: today's rules on members and photos already here ----------------

  /**
   * Applies the high-risk country rule and the WhatBox AI photo rule to what is already on a site.
   * Members (active only; an admin's earlier "Looks fine" or reinstate is respected):
   * - signed in here from a high-risk country: suspended, or queued high when they may be traveling or used a VPN;
   * - waiting in the queue because the old site's records show sign-ins from a high-risk country: suspended;
   * - profile country is a high-risk country (opts.profileCountry): suspended.
   * Photos waiting for review: ones WhatBox AI already passed are approved; ones never checked are sent to
   * WhatBox AI now (not in a dry run) and approved if they pass. Flagged ones stay. Run by the clean-up job.
   */
  async applyRulesToExisting(site: Site, opts: { dryRun: boolean; profileCountry?: boolean; maxPhotos?: number; fetchPhoto?: (url: string) => Promise<Uint8Array | null>; countries?: string[]; membersOnly?: boolean }): Promise<RulesReport> {
    const repo = await this.repo(site);
    const report: RulesReport = { site: site.slug, dryRun: opts.dryRun, members: {}, suspendedFrom: {}, photos: {} };
    const bump = (o: Record<string, number>, k: string, n = 1) => { o[k] = (o[k] ?? 0) + n; };
    const list = opts.countries ?? highRiskCountries(site);
    const now = this.now();
    const all: Member[] = [];
    for (let offset = 0; ; offset += 500) {
      const { rows } = await repo.listAllMembers(500, offset);
      all.push(...rows);
      if (rows.length < 500) break;
    }
    const pendingRisk = new Map((await repo.listModeration('pending', { kind: 'risk', limit: 100_000 })).map((i) => [i.memberId, i]));
    for (const m of all) {
      if (m.status !== 'active') continue;
      bump(report.members, 'active members checked');
      if (!list.length) continue;
      const allowed = new Set(m.risk?.allowCountries ?? []);
      // 1. sign-ins on the new site (only those are kept on the member)
      const seen = (m.network?.countries ?? []).map((c) => c.code).filter((c) => list.includes(c) && !allowed.has(c));
      let verdict: { action: 'suspend' | 'review'; country: string; text: string; reasons?: string[]; why: string } | null = null;
      for (const c of seen) {
        // judged as if this were their latest sign-in, with the rest of the record as history
        const others = m.network ? { ...m.network, countries: m.network.countries.filter((x) => x.code !== c) } : undefined;
        const r = countryRule({ ...m, network: others }, { country: c, ...(m.network?.hosting ? { hosting: true, org: m.network.hosting.org } : {}) }, list, now);
        if (r) { verdict = { ...r, why: r.action === 'suspend' ? 'signed in here from a high-risk country' : r.reasons.includes('possible traveler') ? 'possible traveler (queued, not suspended)' : 'used a VPN (queued, not suspended)' }; if (r.action === 'suspend') break; }
      }
      // 2. queued from the old site's records with a high-risk country
      const item = pendingRisk.get(m.id);
      if (verdict?.action !== 'suspend' && item?.reasons.includes('scam-hub country')) {
        const c = list.find((x) => countryName(x) && item.summary.includes(countryName(x)) && !allowed.has(x));
        if (c) verdict = { action: 'suspend', country: c, why: 'old site records show sign-ins from a high-risk country',
          text: `Suspended automatically: the old site's records show sign-ins from ${countryName(c)}, a high-risk country for romance scams.` };
      }
      // 3. profile says they live in a high-risk country
      const home = (m.country ?? '').toUpperCase();
      if (verdict?.action !== 'suspend' && opts.profileCountry && list.includes(home) && !allowed.has(home)) {
        verdict = { action: 'suspend', country: home, why: 'profile country is a high-risk country',
          text: `Suspended automatically: their profile says ${countryName(home)}, a high-risk country for romance scams.` };
      }
      if (!verdict) continue;
      if (verdict.action === 'review') {
        if (m.risk?.countryReview?.country === verdict.country) { bump(report.members, 'already queued as a possible traveler or VPN'); continue; }
        bump(report.members, verdict.why);
        if (!opts.dryRun) {
          m.risk = { ...m.risk, countryReview: { country: verdict.country, text: verdict.text, reasons: verdict.reasons ?? ['high-risk country'] } };
          await this.checkRisk(site, repo, m);
          await repo.saveMember(m);
        }
        continue;
      }
      bump(report.members, `suspended: ${verdict.why}`);
      bump(report.suspendedFrom, verdict.country);
      if (!opts.dryRun) await this.autoSuspend(site, repo, m, verdict.country, verdict.text);
    }

    if (opts.membersOnly) return report;
    // Photos waiting for review
    const items = await repo.listModeration('pending', { kind: 'photo', limit: 100_000 });
    bump(report.photos, 'waiting for review', items.length);
    let sent = 0;
    for (const item of items) {
      const p = await repo.getPhoto(item.refId);
      if (!p || p.status !== 'pending') {
        bump(report.photos, 'photo already decided or gone (item closed)');
        if (!opts.dryRun) await repo.saveModeration({ ...item, status: p?.status === 'rejected' ? 'rejected' : 'approved', decidedAt: this.iso(), decidedBy: 'automatic clean-up' });
        continue;
      }
      let rating = p.rating, flags = p.aiFlags ?? [], checked = !!p.aiRating;
      if (!checked) {
        if (opts.dryRun || !this.deps.photoChecker || !p.blobKey || !opts.fetchPhoto || sent >= (opts.maxPhotos ?? 5000)) {
          bump(report.photos, opts.dryRun ? 'not checked by WhatBox AI yet (will be checked now)' : 'not checked by WhatBox AI (left for a person)');
          continue;
        }
        sent++;
        try {
          const data = await opts.fetchPhoto(this.deps.photos!.readUrl(site, p.blobKey));
          if (!data) { bump(report.photos, 'photo file missing (left for a person)'); continue; }
          const ai = await this.deps.photoChecker.check(site, data);
          await this.deps.control.recordUsage(site.id, 'ai_photo', 1, this.iso()).catch(() => {});
          flags = aiFlagsFor(site, ai);
          if (RATING_RANK[ai.rating] > RATING_RANK[rating]) rating = ai.rating;
          await repo.savePhoto({ ...p, rating, aiRating: ai.rating, ...(flags.length ? { aiFlags: flags } : {}) });
          const reasons = [...new Set([...item.reasons, ...flags, ...(ai.rating !== p.rating ? [`WhatBox AI rated it ${ai.rating}`] : [])])];
          item.reasons = reasons;
          checked = true;
        } catch {
          bump(report.photos, 'WhatBox AI check failed (left for a person)');
          continue;
        }
      }
      if (rating !== 'explicit' && passesAi(site, rating, flags)) {
        bump(report.photos, 'passed WhatBox AI: approved');
        if (!opts.dryRun) {
          await repo.savePhoto({ ...(await repo.getPhoto(p.id))!, status: 'approved' });
          await repo.saveModeration({ ...item, reasons: [...new Set([...item.reasons, 'passed WhatBox AI'])], status: 'approved', decidedAt: this.iso(), decidedBy: 'WhatBox AI' });
        }
      } else {
        bump(report.photos, flags.length ? 'text on photo (contact, sexual, bad words or social app): stays for a person' : rating === 'explicit' ? 'explicit: stays for a person' : 'suggestive: stays for a person');
        if (!opts.dryRun && item.reasons !== undefined) await repo.saveModeration(item);
      }
    }
    this.changed();
    return report;
  }

  // ---------------- Lost access to the old email ----------------
  // Sign-in is by emailed code, so someone whose old address is gone asks to move the account to a new
  // one. They prove they own the new address with a code; an admin compares the details and approves.
  // The answer never says whether the old address has an account.

  async requestEmailChange(site: Site, input: { challengeId: string; code: string; oldEmail: string; details: string }, meta: { ip?: string } = {}) {
    if (meta.ip) await this.limit(`email-change-ip:${meta.ip}`, 86_400, 5, 'Too many requests from this network. Try again tomorrow.');
    const oldEmail = normalizeTarget('email', String(input.oldEmail ?? ''));
    const details = String(input.details ?? '').trim().slice(0, 600);
    if (details.length < 10) throw new RuleError('details', 'Tell us a little about your profile so we can find it (name on the profile, city, roughly when you joined).');
    const c = await this.consumeChallenge(site, input.challengeId, input.code);
    if (c.channel !== 'email') throw new RuleError('bad_channel', 'Use an email address.');
    const crypto = this.crypto(site);
    const repo = await this.repo(site);
    const newEmail = await crypto.decrypt(c.targetEnc);
    if (newEmail === oldEmail) throw new RuleError('same_email', 'The new email is the same as the old one. Just sign in with it.');
    const m = await repo.findMemberByHash('email', await crypto.lookupHash(oldEmail));
    const usable = m && m.status !== 'suspended' ? m : null;
    const newMasked = maskTarget('email', newEmail), oldMasked = maskTarget('email', oldEmail);
    await repo.saveModeration({
      id: randomId('mod_'), kind: 'email', refId: randomId('ec_'), memberId: usable?.id ?? '',
      summary: usable
        ? `Lost access to ${oldMasked} and asks to move this account to ${newMasked} (they confirmed the new address with a code). They wrote: "${details}"`
        : `Asked to move the account for ${oldMasked} to ${newMasked}, but no active account uses ${oldMasked}. They wrote: "${details}"`,
      reasons: ['lost access to old email'], status: 'pending', createdAt: this.iso(),
      emailChange: { newEmailHash: c.targetHash, newEmailEnc: c.targetEnc, newEmailMasked: newMasked, oldEmailMasked: oldMasked, details },
    });
    this.changed();
    return { ok: true };
  }

  private async applyEmailChange(site: Site, repo: SiteRepo, item: ModerationItem) {
    const ec = item.emailChange;
    const m = item.memberId ? await repo.getMember(item.memberId) : null;
    if (!ec || !m) throw new RuleError('not_found', 'There is no account to move. Decline this request.', 404);
    const other = await repo.findMemberByHash('email', ec.newEmailHash);
    if (other && other.id !== m.id) {
      // Common case: they gave up and started a new sign-up with the new address. An unfinished or deleted
      // one is removed so the old profile can take the address; a finished profile needs the member to choose.
      if (other.profileComplete && other.status === 'active') {
        throw new RuleError('email_in_use', `${ec.newEmailMasked} already has its own finished profile (${other.displayName || 'unnamed'}). Ask the member which profile to keep and delete the other one first.`, 409);
      }
      await this.eraseMember(site, repo, other.id);
    }
    const restore = m.status === 'deleted' && m.deletedReason === 'bounced';
    await repo.saveMember({
      ...m, emailHash: ec.newEmailHash, emailEnc: ec.newEmailEnc, emailBouncedAt: undefined,
      ...(restore ? { status: 'active', deletedAt: undefined, deletedReason: undefined } : {}),
    });
    await repo.deleteSessionsOf(m.id); // anyone still signed in with the old access is signed out
    if (this.deps.mailer) {
      try {
        const to = await this.crypto(site).decrypt(ec.newEmailEnc);
        const url = siteAppUrl(site);
        const r = await this.deps.mailer.send({
          site, to, subject: `Your ${site.name} account now uses this email`,
          text: `Your ${site.name} account now signs in with this email address. Go to ${url} and enter it, and we'll send you a one-time code. If you didn't ask for this, reply to this email.`,
          html: `<p style="font:16px/1.5 sans-serif">Your ${site.name} account now signs in with this email address.</p><p style="font:16px/1.5 sans-serif"><a href="${url}">Sign in</a> with it and we'll send you a one-time code.</p>`,
        });
        await this.deps.control.logMail({ siteId: site.id, kind: 'notice', at: this.iso(), messageId: r.messageId }).catch(() => {});
      } catch (e) { console.error('[email-change] notice failed', (e as Error).message); }
    }
  }

  // ---------------- Unsubscribe ----------------

  private async unsubscribeSig(site: Site, memberId: string) {
    return (await this.crypto(site).lookupHash('unsubscribe:' + memberId)).slice(0, 32);
  }

  async unsubscribeLinks(site: Site, memberId: string) {
    const q = `m=${encodeURIComponent(memberId)}&t=${await this.unsubscribeSig(site, memberId)}`;
    const api = this.deps.publicApiUrl?.replace(/\/$/, '');
    return {
      page: `${siteAppUrl(site)}/unsubscribe?${q}`,
      oneClick: api ? `${api}/v1/unsubscribe/${site.slug}?${q}` : undefined,
    };
  }

  /** From the email's link or the inbox's one-click button. Always succeeds for a valid link, even twice. */
  async unsubscribe(site: Site, memberId: string, sig: string) {
    if (!memberId || !sig || sig !== (await this.unsubscribeSig(site, memberId))) throw new RuleError('bad_link', 'This unsubscribe link is not valid. Sign in and turn off emails under Settings.', 400);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (m && !m.marketingOptOutAt) { await repo.saveMember({ ...m, marketingOptOutAt: this.iso() }); this.changed(); }
    return { ok: true, site: site.name };
  }

  // ---------------- Announcement email ----------------

  private campaignView = async (repo: SiteRepo, c: Campaign): Promise<CampaignView> => ({ ...c, counts: await repo.mailCounts(c.id) });

  async adminCampaigns(admin: AdminUser, siteId: string): Promise<CampaignView[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const out: CampaignView[] = [];
    for (const c of await repo.listCampaigns()) out.push(await this.campaignView(repo, c));
    return out;
  }

  /** notBack: a new second relaunch email, only to members who haven't been back since the site's first email. */
  async adminSaveCampaign(admin: AdminUser, siteId: string, input: Partial<Campaign> & { notBack?: boolean }): Promise<CampaignView> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const now = this.iso();
    const prev = input.id ? await repo.getCampaign(input.id) : null;
    if (input.id && !prev) throw new RuleError('not_found', 'Email not found.', 404);
    if (prev && prev.status === 'sending') throw new RuleError('sending', 'Pause sending before you change the email.', 409);
    if (prev && prev.status === 'done') throw new RuleError('done', 'This email has already gone out. Start a new one.', 409);
    const notBackSince = !prev && input.notBack ? (await this.comebackWindow(repo)).startedAt : undefined;
    if (!prev && input.notBack && !notBackSince) throw new RuleError('no_first', 'This site has not sent its first relaunch email yet.', 409);
    const fresh = { id: randomId('cmp_'), status: 'draft' as const, createdAt: now, updatedAt: now };
    const base: Campaign = prev ?? (notBackSince
      ? { ...fresh, name: 'Relaunch again: members who haven\'t been back', ...relaunchAgainCopy(site), notBackSince, firstBatch: RELAUNCH_FIRST_BATCH }
      : { ...fresh, name: 'Relaunch: come back and see the new site', ...relaunchCopy(site) });
    const str = (v: unknown, max: number, fallback: string) => typeof v === 'string' ? v.slice(0, max) : fallback;
    const c: Campaign = {
      ...base,
      name: str(input.name, 120, base.name), subject: str(input.subject, 150, base.subject), preheader: str(input.preheader, 200, base.preheader),
      heading: str(input.heading, 150, base.heading), body: str(input.body, 5000, base.body), buttonLabel: str(input.buttonLabel, 60, base.buttonLabel),
      updatedAt: now,
    };
    await repo.saveCampaign(c);
    await this.audit(admin, prev ? 'campaign.save' : 'campaign.create', site.id, c.id, c.name);
    this.changed();
    return this.campaignView(repo, c);
  }

  /** The email as a member would get it, what still blocks sending, and how many members would get it now. */
  async adminCampaignPreview(admin: AdminUser, siteId: string, id: string): Promise<{ mail: RenderedMail; problems: string[]; eligible: number; held: Record<string, number>; perHour: number }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const c = await repo.getCampaign(id);
    if (!c) throw new RuleError('not_found', 'Email not found.', 404);
    const links = await this.unsubscribeLinks(site, 'preview');
    const mail = renderCampaign(site, c, { name: 'Alex', signInUrl: siteAppUrl(site), unsubscribeUrl: links.page, oneClickUrl: links.oneClick });
    const { eligible, held } = await this.mailAudience(repo, c);
    const lim = { ...DEFAULT_MAIL_LIMITS, ...this.deps.mailLimits };
    return { mail, problems: campaignProblems(site, c), eligible: eligible.length, held, perHour: Math.max(0, lim.hourly - lim.reserve) };
  }

  /** Sends one copy to the admin's own address so they can see it in a real inbox. */
  async adminCampaignTest(admin: AdminUser, siteId: string, id: string) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const c = await repo.getCampaign(id);
    if (!c) throw new RuleError('not_found', 'Email not found.', 404);
    if (!this.deps.mailer) throw new RuleError('no_mailer', 'Email sending is not set up here.', 400);
    await this.limit(`campaign-test:${admin.id}`, 3600, 10, 'Ten test emails an hour at most.');
    const links = await this.unsubscribeLinks(site, 'preview');
    const mail = renderCampaign(site, c, { name: admin.name.split(' ')[0] || 'there', signInUrl: siteAppUrl(site), unsubscribeUrl: links.page });
    const r = await this.deps.mailer.send({ site, to: admin.email, subject: '[Test] ' + mail.subject, html: mail.html, text: mail.text });
    await this.deps.control.logMail({ siteId: site.id, kind: 'notice', at: this.iso(), messageId: r.messageId }).catch(() => {});
    return { sentTo: maskTarget('email', admin.email) };
  }

  /** Starts (or resumes) sending. Members are queued once, most recently active first. */
  async adminCampaignStart(admin: AdminUser, siteId: string, id: string): Promise<CampaignView> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const c = await repo.getCampaign(id);
    if (!c) throw new RuleError('not_found', 'Email not found.', 404);
    if (c.status === 'sending' || c.status === 'done') return this.campaignView(repo, c);
    const problems = campaignProblems(site, c);
    if (problems.length) throw new RuleError('not_ready', problems.join(' '));
    if (!this.deps.mailer) throw new RuleError('no_mailer', 'Email sending is not set up here.', 400);
    const now = this.now();
    if (c.status === 'draft') {
      const { eligible } = await this.mailAudience(repo, c);
      eligible.sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
      // nextAt keeps the order (the queue is read oldest nextAt first), and every row is due now.
      const rows: MailSend[] = eligible.map((m, i) => ({ campaignId: c.id, memberId: m.id, status: 'waiting', attempts: 0, nextAt: new Date(now.getTime() - eligible.length + i).toISOString() }));
      c.queued = await repo.addMailSends(rows);
      c.startedAt = now.toISOString();
    }
    if (c.status === 'paused') {
      const n = await repo.mailCounts(c.id);
      c.resumedAt = { out: (n.sent ?? 0) + (n.delivered ?? 0) + (n.bounced ?? 0), bounced: n.bounced ?? 0 };
    }
    c.status = 'sending'; c.pausedReason = undefined; c.updatedAt = now.toISOString();
    await repo.saveCampaign(c);
    await this.audit(admin, 'campaign.start', site.id, c.id, `${c.queued ?? 0} members`);
    this.changed();
    return this.campaignView(repo, c);
  }

  async adminCampaignPause(admin: AdminUser, siteId: string, id: string): Promise<CampaignView> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const c = await repo.getCampaign(id);
    if (!c) throw new RuleError('not_found', 'Email not found.', 404);
    if (c.status === 'sending') {
      c.status = 'paused'; c.pausedReason = `Paused by ${admin.email}`; c.updatedAt = this.iso();
      await repo.saveCampaign(c);
      await this.audit(admin, 'campaign.pause', site.id, c.id);
      this.changed();
    }
    return this.campaignView(repo, c);
  }

  /** Who may get an announcement: active, with a working email, not unsubscribed, nothing waiting in moderation. */
  private async mailAudience(repo: SiteRepo, c: Campaign) {
    const holds = new Set((await repo.pendingModerationMembers()).filter((x) => MAIL_HOLD_KINDS.has(x.kind)).map((x) => x.memberId));
    const eligible: Member[] = [];
    const held: Record<string, number> = {};
    const bump = (k: string) => { held[k] = (held[k] ?? 0) + 1; };
    for (let off = 0; ; off += 500) {
      const { rows } = await repo.listAllMembers(500, off, undefined, 'active');
      for (const m of rows) {
        const why = this.mailHoldReason(m, holds, c);
        if (why) bump(why); else eligible.push(m);
      }
      if (rows.length < 500) break;
    }
    return { eligible, held };
  }

  private mailHoldReason(m: Member, holds: Set<string>, c: Campaign): string | null {
    if (m.status !== 'active') return m.status;
    if (!m.emailEnc) return 'no email';
    if (m.emailBouncedAt) return 'email bounced';
    if (m.marketingOptOutAt) return 'unsubscribed';
    if (holds.has(m.id)) return 'waiting in moderation';
    if (c.notBackSince && (m.createdAt > c.notBackSince || m.lastActiveAt > c.notBackSince)) return 'on the site since the first email';
    return null;
  }

  /**
   * Sends the next few announcement emails, within the hourly limit (codes always keep their reserve).
   * Run about once a minute by one API instance. Safe to run repeatedly.
   */
  async mailTick(): Promise<{ sent: number; skipped: number; budget: number }> {
    const mailer = this.deps.mailer;
    if (!mailer) return { sent: 0, skipped: 0, budget: 0 };
    const lim = { ...DEFAULT_MAIL_LIMITS, ...this.deps.mailLimits };
    const now = this.now();
    const lastHour = await this.deps.control.countMailSince(new Date(now.getTime() - 3_600_000).toISOString());
    const lastMinute = await this.deps.control.countMailSince(new Date(now.getTime() - 60_000).toISOString());
    let budget = Math.min(lim.hourly - lim.reserve - lastHour, lim.perMinute - lastMinute);
    const start = budget;
    let sent = 0, skipped = 0;
    if (budget <= 0) return { sent, skipped, budget: Math.max(0, budget) };
    const work: { site: Site; repo: SiteRepo; c: Campaign }[] = [];
    for (const site of await this.deps.control.listSites()) {
      if (site.status === 'suspended') continue;
      try {
        const repo = await this.repo(site);
        for (const c of await repo.listCampaigns()) if (c.status === 'sending') work.push({ site, repo, c });
      } catch (e) { console.error('[mail]', site.id, (e as Error).message); }
    }
    if (!work.length) return { sent, skipped, budget };
    const share = Math.max(1, Math.ceil(budget / work.length)); // sites take turns, so one big list doesn't starve the others
    let throttled = false;
    for (const { site, repo, c } of work) {
      if (budget <= 0 || throttled) break;
      const holds = new Set((await repo.pendingModerationMembers()).filter((x) => MAIL_HOLD_KINDS.has(x.kind)).map((x) => x.memberId));
      const rows = await repo.dueMailSends(c.id, this.iso(), Math.min(share, budget, await this.firstBatchLeft(repo, c)));
      const crypto = this.crypto(site);
      for (const row of rows) {
        const m = await repo.getMember(row.memberId);
        const why = m ? this.mailHoldReason(m, holds, c) : 'account erased';
        if (why || !m) { await repo.saveMailSend({ ...row, status: 'skipped', detail: why ?? 'account erased' }); skipped++; continue; }
        try {
          const links = await this.unsubscribeLinks(site, m.id);
          const mail = renderCampaign(site, c, { name: m.displayName, signInUrl: siteAppUrl(site), unsubscribeUrl: links.page, oneClickUrl: links.oneClick });
          const to = await crypto.decrypt(m.emailEnc!);
          const r = await mailer.send({ site, to, ...mail });
          await this.deps.control.logMail({ siteId: site.id, kind: 'campaign', at: this.iso(), messageId: r.messageId });
          await this.deps.control.recordUsage(site.id, 'email', 1, this.iso()).catch(() => {});
          await repo.saveMailSend({ ...row, status: 'sent', attempts: row.attempts + 1, messageId: r.messageId, sentAt: this.iso(), detail: undefined });
          sent++; budget--;
        } catch (e) {
          const err = e as { statusCode?: number; code?: string; message?: string };
          if (err.statusCode === 429 || /throttl|too many/i.test(err.message ?? '')) { throttled = true; break; } // Azure says slow down: leave it waiting
          const attempts = row.attempts + 1;
          await repo.saveMailSend({ ...row, attempts, status: attempts >= MAIL_MAX_ATTEMPTS ? 'failed' : 'retry', nextAt: new Date(this.now().getTime() + attempts * 3_600_000).toISOString(), detail: String(err.message ?? e).slice(0, 200) });
        }
      }
      await this.settleCampaign(repo, c);
    }
    if (sent || skipped) this.changed();
    return { sent, skipped, budget: start };
  }

  /** How many more may go before the one-time pause that lets an admin check the first batch. */
  private async firstBatchLeft(repo: SiteRepo, c: Campaign): Promise<number> {
    if (!c.firstBatch || c.firstBatchDone) return Infinity;
    const n = await repo.mailCounts(c.id);
    return Math.max(0, c.firstBatch - (n.sent ?? 0) - (n.delivered ?? 0) - (n.bounced ?? 0) - (n.retry ?? 0) - (n.failed ?? 0));
  }

  /** Marks a campaign done when nothing is left, or pauses it when too many addresses bounce. */
  private async settleCampaign(repo: SiteRepo, c: Campaign) {
    const n = await repo.mailCounts(c.id);
    const out = (n.sent ?? 0) + (n.delivered ?? 0) + (n.bounced ?? 0);
    const newOut = out - (c.resumedAt?.out ?? 0), newBounced = (n.bounced ?? 0) - (c.resumedAt?.bounced ?? 0);
    if (c.status === 'sending' && newOut >= BOUNCE_PAUSE_MIN && newBounced / newOut > BOUNCE_PAUSE_RATE) {
      await repo.saveCampaign({ ...c, status: 'paused', updatedAt: this.iso(), pausedReason: `Paused automatically: ${n.bounced} of ${out} emails bounced. Many old addresses no longer work, and a high bounce rate can get the sender blocked. Resume to keep going (bounced addresses are skipped from now on).` });
      return;
    }
    if (c.status === 'sending' && (n.waiting ?? 0) && (await this.firstBatchLeft(repo, c)) <= 0) {
      await repo.saveCampaign({ ...c, status: 'paused', firstBatchDone: true, updatedAt: this.iso(), pausedReason: `The first ${c.firstBatch} emails have gone out. Give them about an hour, check that most say delivered, then resume to send the rest.` });
      return;
    }
    if (c.status === 'sending' && !(n.waiting ?? 0) && !(n.retry ?? 0)) {
      await repo.saveCampaign({ ...c, status: 'done', finishedAt: this.iso(), updatedAt: this.iso() });
    }
  }

  /**
   * Azure's delivery report for one email (through Event Grid). Hard bounces mark the address bad and
   * soft-remove members who haven't been around lately; temporary failures are retried a couple of times.
   */
  async handleMailDelivery(ev: { messageId: string; status: string; detail?: string }) {
    if (!ev.messageId) return { handled: false };
    const rec = await this.deps.control.findMailMessage(ev.messageId);
    if (!rec || (rec.kind !== 'campaign' && rec.kind !== 'code')) return { handled: false };
    const site = await this.deps.control.getSite(rec.siteId);
    if (!site) return { handled: false };
    const repo = await this.repo(site);
    if (rec.kind === 'code') {
      const c = await repo.findCodeSend(ev.messageId);
      const outcome = codeOutcome(ev.status, ev.detail);
      if (!c || !outcome) return { handled: false };
      await repo.updateCodeSend(c.id, { ...outcome, detail: cleanDeliveryDetail(ev.detail), reportedAt: this.iso() });
      return { handled: true };
    }
    const row = await repo.findMailSend(ev.messageId);
    if (!row) return { handled: false };
    const detail = ev.detail?.slice(0, 200);
    const st = ev.status.toLowerCase();
    if (st === 'delivered') await repo.saveMailSend({ ...row, status: 'delivered', detail: undefined });
    else if (st === 'bounced' || st === 'suppressed') {
      await repo.saveMailSend({ ...row, status: 'bounced', detail: detail ?? ev.status });
      const m = await repo.getMember(row.memberId);
      if (m) await this.markEmailBounced(repo, m);
    } else if (st === 'failed') {
      const done = row.attempts >= MAIL_MAX_ATTEMPTS;
      await repo.saveMailSend({ ...row, status: done ? 'failed' : 'retry', nextAt: new Date(this.now().getTime() + row.attempts * 6 * 3_600_000).toISOString(), detail });
      if (!done) { const c = await repo.getCampaign(row.campaignId); if (c?.status === 'done') await repo.saveCampaign({ ...c, status: 'sending', finishedAt: undefined }); }
    } else if (st === 'quarantined' || st === 'filteredspam') await repo.saveMailSend({ ...row, status: 'failed', detail: detail ?? ev.status });
    else return { handled: false }; // e.g. Expanded (a distribution list): nothing to do
    const c = await repo.getCampaign(row.campaignId);
    if (c) await this.settleCampaign(repo, c);
    this.changed();
    return { handled: true };
  }

  private async markEmailBounced(repo: SiteRepo, m: Member) {
    const now = this.now();
    const recentlyActive = now.getTime() - Date.parse(m.lastActiveAt) < BOUNCE_KEEP_ACTIVE_DAYS * 86_400_000;
    const remove = m.status === 'active' && !recentlyActive;
    await repo.saveMember({
      ...m, emailBouncedAt: m.emailBouncedAt ?? now.toISOString(),
      ...(remove ? { status: 'deleted', deletedAt: now.toISOString(), deletedReason: 'bounced' } : {}),
    });
  }

  // ---------------- Audit log ----------------

  private adminSuspension(admin: AdminUser, reason: Suspension['reason'], text: string): Suspension {
    return { at: this.iso(), by: admin.email, reason, text };
  }

  private async audit(admin: AdminUser, action: string, siteId?: string, target?: string, detail?: string) {
    try {
      await this.deps.control.audit({ id: randomId('aud_'), at: this.iso(), actorId: admin.id, actorEmail: admin.email, siteId, action, target, detail: detail?.slice(0, 300) });
    } catch (e) { console.error('[audit] write failed', (e as Error).message); }
  }

  async adminAudit(admin: AdminUser, siteId?: string) {
    if (siteId) await this.adminSite(admin, siteId);
    const siteIds = siteId ? [siteId] : admin.role === 'platform' ? undefined : (await this.adminSites(admin)).map((x) => x.id);
    return this.deps.control.listAudit({ siteIds, limit: 100 });
  }

  // ---------------- Housekeeping ----------------

  // Run every few minutes by one API instance (or a scheduled job). Safe to run repeatedly.
  async cleanup() {
    const now = this.iso();
    await this.deps.control.cleanup(now);
    let lapsed = 0, purged = 0, steppedDown = 0, retired = 0, noAbout = 0;
    for (const site of await this.deps.control.listSites()) {
      try {
        const repo = await this.repo(site);
        const r = await repo.cleanup(now);
        for (const id of r.lapsedMemberIds) await this.recomputeTier(site, repo, id);
        lapsed += r.lapsedMemberIds.length;
        const cutoff = new Date(this.now().getTime() - DELETED_RETENTION_DAYS * 86_400_000).toISOString();
        for (const id of await repo.listDeletedBefore(cutoff)) { await this.eraseMember(site, repo, id); purged++; }
        retired += await this.retireImportedNotBack(repo);
        noAbout += await this.removeNoAbout(repo, { from: NO_ABOUT_RULE_FROM }).then((r) => r.removed);
        steppedDown += await this.stepDownQuietModerators(site, repo);
      } catch (e) { console.error('[cleanup]', site.id, (e as Error).message); }
    }
    if (lapsed || purged || steppedDown || retired || noAbout) this.changed();
    return { lapsed, purged, steppedDown, retired, noAbout };
  }

  /**
   * New accounts (not imported from an old site) with an empty About me NO_ABOUT_DAYS after joining come off the
   * site: a soft delete (reason 'no_about'), erased DELETED_RETENTION_DAYS later, and signing in brings them back,
   * where they're asked for an About me before anything else. Anyone seen in the last NO_ABOUT_QUIET_HOURS is left
   * alone for now. `from` limits it to accounts that joined since then (housekeeping); a dry run only counts.
   */
  async removeNoAbout(repo: SiteRepo, opts: { from?: string; dryRun?: boolean; includeImported?: boolean } = {}) {
    const now = this.now().getTime();
    const filter = {
      joinedBefore: new Date(now - NO_ABOUT_DAYS * 86_400_000).toISOString(),
      quietSince: new Date(now - NO_ABOUT_QUIET_HOURS * 3_600_000).toISOString(),
      ...(opts.from ? { joinedFrom: opts.from } : {}),
      ...(opts.includeImported ? { includeImported: true } : {}),
    };
    const at = this.iso();
    let removed = 0, finishedSignUp = 0, imported = 0;
    const joinedByMonth: Record<string, number> = {};
    for (;;) {
      // A dry run changes nothing, so it pages; a real run takes the first page again each time.
      const { rows } = await repo.listAllMembers(500, opts.dryRun ? removed : 0, undefined, 'active', { noAbout: filter });
      if (!rows.length) break;
      for (const m of rows) {
        removed++;
        if (m.profileComplete) finishedSignUp++;
        if (m.imported) imported++;
        const month = m.createdAt.slice(0, 7);
        joinedByMonth[month] = (joinedByMonth[month] ?? 0) + 1;
        if (opts.dryRun) continue;
        await repo.saveMember({ ...m, status: 'deleted', deletedAt: at, deletedReason: 'no_about' });
        await repo.deleteSessionsOf(m.id);
      }
      if (rows.length < 500) break;
    }
    return { removed, finishedSignUp, imported, joinedByMonth, dryRun: !!opts.dryRun };
  }

  /** The "no-about" import task: every account on the site with no About me, whenever it joined; imported ones too
   *  with includeImported (Jeff, Dec 4: clean up prior members as well). */
  async removeNoAboutOnSite(site: Site, opts: { dryRun: boolean; includeImported?: boolean }) {
    const r = await this.removeNoAbout(await this.repo(site), { dryRun: opts.dryRun, includeImported: opts.includeImported });
    if (r.removed && !opts.dryRun) this.changed();
    return { site: site.slug, ...r };
  }

  /**
   * The come-back window for imported members starts when the site's first email to members (the relaunch email)
   * starts going out, and lasts IMPORTED_COMEBACK_DAYS. No email yet: no countdown, nobody is taken off.
   */
  private async comebackWindow(repo: SiteRepo): Promise<{ startedAt?: string; deadline?: string }> {
    const startedAt = (await repo.listCampaigns()).map((c) => c.startedAt).filter((x): x is string => !!x).sort()[0];
    if (!startedAt) return {};
    return { startedAt, deadline: new Date(Date.parse(startedAt) + IMPORTED_COMEBACK_DAYS * 86_400_000).toISOString() };
  }

  /**
   * Past the deadline, imported members who never signed in come off the site: a soft delete (reason 'inactive'),
   * so they're hidden and never emailed, erased for good DELETED_RETENTION_DAYS later, and signing in brings them back.
   */
  private async retireImportedNotBack(repo: SiteRepo, batch = 500): Promise<number> {
    const { deadline } = await this.comebackWindow(repo);
    if (!deadline || this.iso() < deadline) return 0;
    const { rows } = await repo.listAllMembers(batch, 0, undefined, undefined, { notBack: true });
    const at = this.iso();
    for (const m of rows) {
      await repo.saveMember({ ...m, status: 'deleted', deletedAt: at, deletedReason: 'inactive' });
      await repo.deleteSessionsOf(m.id);
    }
    return rows.length;
  }

  // ---------------- Platform Admin (WhatBox staff only) ----------------

  private requirePlatform(admin: AdminUser) {
    if (admin.role !== 'platform') throw new RuleError('forbidden', 'Only WhatBox can do this.', 403);
  }

  private normDomains(list: unknown): string[] {
    if (!Array.isArray(list)) throw new RuleError('bad_domain', 'Domains must be a list.');
    const out = [...new Set(list.map((d) => String(d).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '')).filter(Boolean))];
    for (const d of out) if (!/^(?=.{3,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/.test(d) && d !== 'localhost') throw new RuleError('bad_domain', `"${d}" is not a valid domain.`);
    return out;
  }

  private async assertDomainsFree(domains: string[], siteId: string) {
    for (const other of await this.deps.control.listSites()) {
      if (other.id === siteId) continue;
      const clash = domains.find((d) => other.domains.includes(d) || other.slug === d);
      if (clash) throw new RuleError('domain_taken', `${clash} already belongs to ${other.name}.`, 409);
    }
  }

  static estimateCents(lic: SiteLicensing, usage: Partial<Record<UsageKind, number>>) {
    if (lic.owned) return 0;
    let c = lic.baseMonthlyCents;
    for (const [k, q] of Object.entries(usage)) c += (lic.ratesCents[k as UsageKind] ?? 0) * (q ?? 0);
    return Math.round(c);
  }

  /** Every owner account: WhatBox's own (built in, free) first, then customers by name. */
  private async allAccounts(): Promise<OwnerAccount[]> {
    return [WHATBOX_ACCOUNT, ...(await this.deps.control.listAccounts()).filter((a) => a.id !== WHATBOX_ACCOUNT_ID)];
  }

  private async account(id: string | undefined): Promise<OwnerAccount | null> {
    if (!id) return null;
    if (id === WHATBOX_ACCOUNT_ID) return WHATBOX_ACCOUNT;
    return this.deps.control.getAccount(id);
  }

  private async requireAccount(id: string | undefined): Promise<OwnerAccount> {
    const a = await this.account(id);
    if (!a) throw new RuleError('bad_account', 'Pick an owner account.', 400);
    return a;
  }

  async platformOverview(admin: AdminUser, month?: string): Promise<PlatformOverview> {
    this.requirePlatform(admin);
    const now = this.now();
    const m = month && /^\d{4}-\d{2}$/.test(month) ? month : now.toISOString().slice(0, 7);
    const since = m + '-01T00:00:00.000Z';
    const [y, mo] = m.split('-').map(Number);
    const until = new Date(Date.UTC(y, mo, 1)).toISOString();
    const usage = (await this.deps.control.usageSummary(since, until));
    const sites: PlatformSiteRow[] = [];
    for (const site of await this.deps.control.listSites()) {
      const u: Partial<Record<UsageKind, number>> = {};
      for (const r of usage) if (r.siteId === site.id) u[r.kind] = r.qty;
      let members = 0;
      try { members = (await (await this.repo(site)).stats(this.iso())).members; } catch { /* database not reachable */ }
      const licensing = site.licensing ?? DEFAULT_LICENSING;
      sites.push({
        id: site.id, slug: site.slug, name: site.name, mode: site.settings.mode, status: site.status ?? 'active',
        domains: site.domains, ownerIds: site.ownerIds, accountId: accountOfSite(site), members, usage: u, licensing, estimateCents: Platform.estimateCents(licensing, u),
        aiPhotoCheck: aiPhotoCheckOn(site),
        highRiskCountries: highRiskCountries(site), highRiskDefault: site.settings.highRiskCountries === undefined,
      });
    }
    const owners = (await this.deps.control.listAdmins()).sort((a, b) => a.email.localeCompare(b.email));
    const accounts: PlatformAccountRow[] = (await this.allAccounts()).map((acc) => {
      const mine = sites.filter((x) => x.accountId === acc.id);
      return {
        ...acc, builtIn: acc.id === WHATBOX_ACCOUNT_ID, siteIds: mine.map((x) => x.id),
        ownerIds: owners.filter((o) => o.role === 'owner' && o.accountId === acc.id).map((o) => o.id),
        members: mine.reduce((n, x) => n + x.members, 0), estimateCents: mine.reduce((n, x) => n + x.estimateCents, 0),
      };
    });
    return { month: m, accounts, sites, owners };
  }

  /** Add or rename a customer account. WhatBox's own account is built in and can't be changed here. */
  async platformSaveAccount(admin: AdminUser, input: { id?: string; name: string; free?: boolean; notes?: string }): Promise<OwnerAccount> {
    this.requirePlatform(admin);
    const name = String(input?.name ?? '').trim();
    if (!name) throw new RuleError('bad_name', 'Give the owner account a name.');
    if (input.id === WHATBOX_ACCOUNT_ID) throw new RuleError('built_in', 'The WhatBox account is built in.', 409);
    const all = await this.allAccounts();
    if (all.some((a) => a.id !== input.id && a.name.toLowerCase() === name.toLowerCase())) throw new RuleError('name_taken', 'Another owner account already has that name.', 409);
    let acc: OwnerAccount;
    if (input.id) {
      const cur = await this.deps.control.getAccount(input.id);
      if (!cur) throw new RuleError('not_found', 'Owner account not found.', 404);
      acc = { ...cur, name, free: input.free ?? cur.free, notes: input.notes !== undefined ? String(input.notes).slice(0, 500) : cur.notes };
    } else {
      acc = { id: randomId('acct_'), name, free: !!input.free, createdAt: this.iso(), ...(input.notes ? { notes: String(input.notes).slice(0, 500) } : {}) };
    }
    await this.deps.control.saveAccount(acc);
    // A free account's sites are never billed; turning it off bills them again.
    for (const site of await this.deps.control.listSites()) {
      if (accountOfSite(site) !== acc.id) continue;
      const lic = site.licensing ?? DEFAULT_LICENSING;
      if (lic.owned !== acc.free) await this.deps.control.saveSite({ ...site, licensing: { ...lic, owned: acc.free } });
    }
    await this.audit(admin, input.id ? 'platform.account_update' : 'platform.account_create', undefined, acc.id, `${acc.name}${acc.free ? ' (free)' : ''}`);
    this.changed();
    return acc;
  }

  /** Remove an empty customer account (no sites, no owner logins). */
  async platformDeleteAccount(admin: AdminUser, accountId: string) {
    this.requirePlatform(admin);
    if (accountId === WHATBOX_ACCOUNT_ID) throw new RuleError('built_in', 'The WhatBox account is built in.', 409);
    const acc = await this.deps.control.getAccount(accountId);
    if (!acc) throw new RuleError('not_found', 'Owner account not found.', 404);
    if ((await this.deps.control.listSites()).some((s) => accountOfSite(s) === accountId)) throw new RuleError('account_in_use', 'Move or remove this account\'s sites first.', 409);
    if ((await this.deps.control.listAdmins()).some((a) => a.accountId === accountId)) throw new RuleError('account_in_use', 'Remove this account\'s owner logins first.', 409);
    await this.deps.control.deleteAccount(accountId);
    await this.audit(admin, 'platform.account_delete', undefined, accountId, acc.name);
    this.changed();
    return { ok: true };
  }

  async platformCreateSite(admin: AdminUser, input: NewSiteInput): Promise<Site> {
    this.requirePlatform(admin);
    const slug = String(input.slug ?? '').trim().toLowerCase();
    if (!/^[a-z][a-z0-9]{1,29}$/.test(slug)) throw new RuleError('bad_slug', 'Short name: 2 to 30 lowercase letters or digits, starting with a letter.');
    const id = 'site_' + slug;
    const all = await this.deps.control.listSites();
    if (all.some((x) => x.id === id || x.slug === slug)) throw new RuleError('slug_taken', 'That short name is taken.', 409);
    const name = String(input.name ?? '').trim();
    if (!name) throw new RuleError('bad_name', 'Give the site a name.');
    const domains = this.normDomains(input.domains ?? []);
    await this.assertDomainsFree(domains, id);
    const mode: SiteMode = ['standard', 'sensitive', 'adult'].includes(input.mode) ? input.mode : 'standard';
    const tpl = all.find((x) => x.id === input.templateSiteId) ?? all.find((x) => x.settings.mode === mode) ?? all[0];
    if (!tpl) throw new RuleError('no_template', 'Create the first site from the seed.');
    const admins = await this.deps.control.listAdmins();
    const picked = (input.ownerIds ?? []).map((oid) => admins.find((a) => a.id === oid && a.role === 'owner')).filter((a): a is AdminUser => !!a);
    // The site's account: the one picked, else its first owner login's, else WhatBox's own.
    const account = await this.requireAccount(input.accountId || picked[0]?.accountId || WHATBOX_ACCOUNT_ID);
    const strays = picked.filter((a) => a.accountId !== account.id);
    if (strays.length) throw new RuleError('wrong_account', `${strays.map((a) => a.name).join(', ')} belongs to another owner account.`, 409);
    const ownerIds = picked.map((a) => a.id);
    // Fail early if this site has no encryption key yet (production keys live in Key Vault).
    try { await this.keys.siteKey(id); } catch {
      throw new RuleError('no_key', `Add an encryption key for ${id} to Key Vault (SITE_KEYS_JSON), then try again.`, 409);
    }
    const settings: SiteSettings = {
      ...structuredClone(tpl.settings), mode,
      paymentProvider: 'none', paymentPlans: undefined,
      billingDescriptor: name.toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 22) || 'WHATBOX',
      publicTeasers: mode === 'sensitive' ? false : tpl.settings.publicTeasers,
      explicitPhotosAllowed: false,
      membership: { ...structuredClone(tpl.settings.membership), paywallEnabled: false },
    };
    const site: Site = {
      id, slug, name, domains, tagline: String(input.tagline ?? '').trim() || tpl.tagline, audience: String(input.audience ?? '').trim() || tpl.audience,
      theme: structuredClone(tpl.theme), settings, fields: structuredClone(tpl.fields), ownerIds, accountId: account.id, createdAt: this.iso(),
      status: 'active', licensing: { ...DEFAULT_LICENSING, owned: account.free },
    };
    await this.deps.provisioner?.provision(site);
    await this.deps.control.saveSite(site);
    await this.audit(admin, 'platform.site_create', site.id, slug, `${mode}; ${domains.join(', ')}; ${account.name}`);
    for (const oid of ownerIds) {
      const a = admins.find((x) => x.id === oid)!;
      if (!a.siteIds.includes(id)) await this.deps.control.saveAdmin({ ...a, siteIds: [...a.siteIds, id] });
    }
    this.changed();
    return site;
  }

  async platformUpdateSite(admin: AdminUser, siteId: string, patch: { name?: string; domains?: string[]; status?: SiteStatus; licensing?: Partial<SiteLicensing>; aiPhotoCheck?: boolean; accountId?: string; highRiskCountries?: string[] | null }): Promise<Site> {
    this.requirePlatform(admin);
    const site = await this.deps.control.getSite(siteId);
    if (!site) throw new RuleError('not_found', 'Site not found.', 404);
    if (patch.accountId !== undefined && patch.accountId !== accountOfSite(site)) {
      // Move the site to another owner account. Logins of the old account lose it right away.
      const to = await this.requireAccount(patch.accountId);
      site.accountId = to.id;
      site.licensing = { ...(site.licensing ?? DEFAULT_LICENSING), owned: to.free };
      for (const a of await this.deps.control.listAdmins()) {
        if (a.role === 'owner' && a.accountId !== to.id && a.siteIds.includes(site.id)) await this.deps.control.saveAdmin({ ...a, siteIds: a.siteIds.filter((x) => x !== site.id) });
      }
      const keep = new Set((await this.deps.control.listAdmins()).filter((a) => a.accountId === to.id).map((a) => a.id));
      site.ownerIds = site.ownerIds.filter((x) => keep.has(x));
    }
    if (patch.name !== undefined) { const n = String(patch.name).trim(); if (!n) throw new RuleError('bad_name', 'Give the site a name.'); site.name = n; }
    if (patch.domains !== undefined) {
      const d = this.normDomains(patch.domains);
      await this.assertDomainsFree(d, site.id);
      site.domains = d;
    }
    if (patch.status !== undefined) {
      if (patch.status !== 'active' && patch.status !== 'suspended') throw new RuleError('bad_status', 'Unknown status.');
      site.status = patch.status;
    }
    if (patch.licensing) {
      const cur = site.licensing ?? DEFAULT_LICENSING;
      const base = patch.licensing.baseMonthlyCents ?? cur.baseMonthlyCents;
      if (!Number.isFinite(base) || base < 0) throw new RuleError('bad_fee', 'Base fee must be zero or more.');
      const rates: Partial<Record<UsageKind, number>> = { ...cur.ratesCents };
      for (const [k, v] of Object.entries(patch.licensing.ratesCents ?? {})) {
        if (!Number.isFinite(v) || (v as number) < 0) throw new RuleError('bad_rate', 'Rates must be zero or more.');
        rates[k as UsageKind] = v as number;
      }
      site.licensing = { owned: patch.licensing.owned ?? cur.owned, baseMonthlyCents: Math.round(base), ratesCents: rates };
    }
    if (patch.aiPhotoCheck !== undefined) site.settings = { ...site.settings, aiPhotoCheck: !!patch.aiPhotoCheck };
    if (patch.highRiskCountries !== undefined) {
      // null: back to the default list. [] turns the rule off for this site.
      if (patch.highRiskCountries === null) {
        const { highRiskCountries: _drop, ...rest } = site.settings;
        site.settings = rest;
      } else {
        if (!Array.isArray(patch.highRiskCountries)) throw new RuleError('bad_countries', 'Give a list of country codes.');
        const codes = [...new Set(patch.highRiskCountries.map((c) => String(c).trim().toUpperCase()).filter(Boolean))];
        const bad = codes.filter((c) => !/^[A-Z]{2}$/.test(c) || countryName(c) === c || ['ZZ', 'EU', 'EZ', 'UN', 'UK', 'QO'].includes(c));
        if (bad.length) throw new RuleError('bad_countries', `Not a country code: ${bad.join(', ')}. Use two-letter codes like NG, GH, TG.`);
        site.settings = { ...site.settings, highRiskCountries: codes.sort() };
      }
    }
    await this.deps.control.saveSite(site);
    await this.audit(admin, patch.status ? `platform.site_${patch.status === 'suspended' ? 'suspend' : 'resume'}` : 'platform.site_update', site.id, undefined, describePatch(patch));
    this.changed();
    return site;
  }

  // ---------------- WhatBox AI (shared photo checks) ----------------

  async platformAi(admin: AdminUser, month?: string): Promise<AiOverview> {
    this.requirePlatform(admin);
    const m = month && /^\d{4}-\d{2}$/.test(month) ? month : this.iso().slice(0, 7);
    const empty = { month: m, callers: [], totalChecks: 0, totalCents: 0 };
    const ai = this.deps.aiAdmin;
    if (!ai) return { available: false, message: 'WhatBox AI is not connected in this environment.', ...empty };
    try {
      return { available: true, url: ai.url, ...(await ai.overview(m)) };
    } catch (e) {
      return { available: false, url: ai.url, message: `WhatBox AI did not answer (${(e as Error).message}).`, ...empty };
    }
  }

  private aiAdmin() {
    if (!this.deps.aiAdmin) throw new RuleError('ai_off', 'WhatBox AI is not connected in this environment.', 409);
    return this.deps.aiAdmin;
  }

  async platformAiAddCaller(admin: AdminUser, input: { name: string; billable: boolean; rateCents?: number }) {
    this.requirePlatform(admin);
    const name = String(input?.name ?? '').trim();
    if (!name) throw new RuleError('bad_name', 'Give the app or site a name.');
    const out = await this.aiAdmin().addCaller({ name, billable: input.billable !== false, rateCents: input.rateCents });
    await this.audit(admin, 'ai.caller_add', undefined, out.caller.id, `billable=${out.caller.billable}`);
    return out;
  }

  async platformAiUpdateCaller(admin: AdminUser, id: string, patch: AiCallerPatch) {
    this.requirePlatform(admin);
    const out = await this.aiAdmin().updateCaller(id, patch ?? {});
    await this.audit(admin, 'ai.caller_update', undefined, id, describePatch(patch ?? {}));
    return out;
  }

  async platformAiReplaceKey(admin: AdminUser, id: string) {
    this.requirePlatform(admin);
    const out = await this.aiAdmin().replaceKey(id);
    await this.audit(admin, 'ai.caller_key', undefined, id);
    return out;
  }

  /**
   * Add or edit an owner login. Every owner login belongs to one owner account and can only be given that
   * account's sites. With no account given, a new owner gets a new account of their own (named after them).
   */
  async platformSaveOwner(admin: AdminUser, input: { id?: string; email: string; name: string; siteIds: string[]; accountId?: string }): Promise<AdminUser> {
    this.requirePlatform(admin);
    const email = String(input.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new RuleError('bad_email', 'Enter a valid email address.');
    const name = String(input.name ?? '').trim() || email.split('@')[0];
    const sites = await this.deps.control.listSites();
    const siteIds = [...new Set(input.siteIds ?? [])].filter((sid) => sites.some((x) => x.id === sid));
    const byEmail = await this.deps.control.getAdminByEmail(email);
    const cur = input.id ? await this.deps.control.getAdmin(input.id) : null;
    if (input.id) {
      if (!cur) throw new RuleError('not_found', 'Owner not found.', 404);
      if (cur.role !== 'owner') throw new RuleError('forbidden', 'Platform admins are managed separately.', 403);
      if (byEmail && byEmail.id !== cur.id) throw new RuleError('email_taken', 'Another admin already uses that email.', 409);
    } else if (byEmail) throw new RuleError('email_taken', 'Another admin already uses that email.', 409);
    let account = input.accountId || cur?.accountId ? await this.requireAccount(input.accountId || cur?.accountId) : null;
    const strays = siteIds.map((sid) => sites.find((x) => x.id === sid)!).filter((x) => accountOfSite(x) !== (account?.id ?? null));
    if (account && strays.length) throw new RuleError('wrong_account', `${strays.map((x) => x.name).join(', ')} belongs to another owner account. Move it to ${account.name} first.`, 409);
    if (!account && siteIds.length) throw new RuleError('wrong_account', 'Pick the owner account these sites belong to.', 400);
    if (!account) {
      account = { id: randomId('acct_'), name: name, free: false, createdAt: this.iso() };
      if ((await this.allAccounts()).some((x) => x.name.toLowerCase() === account!.name.toLowerCase())) account.name = `${name} (${email})`;
      await this.deps.control.saveAccount(account);
      await this.audit(admin, 'platform.account_create', undefined, account.id, account.name);
    }
    const a: AdminUser = cur ? { ...cur, email, name, siteIds, accountId: account.id } : { id: randomId('adm_'), email, name, role: 'owner', siteIds, accountId: account.id };
    await this.deps.control.saveAdmin(a);
    await this.audit(admin, input.id ? 'platform.owner_update' : 'platform.owner_create', undefined, a.id, `${a.email}: ${siteIds.join(', ') || 'no sites'}`);
    // Keep each site's owner list in step.
    for (const site of sites) {
      const has = site.ownerIds.includes(a.id), should = siteIds.includes(site.id);
      if (has !== should) await this.deps.control.saveSite({ ...site, ownerIds: should ? [...site.ownerIds, a.id] : site.ownerIds.filter((x) => x !== a.id) });
    }
    this.changed();
    return a;
  }

  async platformDeleteOwner(admin: AdminUser, ownerId: string) {
    this.requirePlatform(admin);
    const a = await this.deps.control.getAdmin(ownerId);
    if (!a) throw new RuleError('not_found', 'Owner not found.', 404);
    if (a.role !== 'owner') throw new RuleError('forbidden', 'Platform admins are managed separately.', 403);
    for (const site of await this.deps.control.listSites()) {
      if (site.ownerIds.includes(a.id)) await this.deps.control.saveSite({ ...site, ownerIds: site.ownerIds.filter((x) => x !== a.id) });
    }
    await this.deps.control.deleteAdmin(a.id);
    await this.audit(admin, 'platform.owner_delete', undefined, a.id, a.email);
    this.changed();
    return { ok: true };
  }

  /**
   * Watch an account an admin has a feeling about (e.g. photos of a reality-TV star), or stop watching it.
   * Flag only: the member sees nothing, nothing is limited, and the account stays in Browse. Saving again
   * updates the reason or note. Written to the audit log.
   */
  async adminSetWatch(admin: AdminUser, siteId: string, memberId: string, input: { reason: WatchReason; note?: string } | null): Promise<{ ok: boolean; watch?: MemberWatch }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    if (!input) {
      if (!m.watch) return { ok: true };
      const { watch, ...rest } = m; void watch;
      await repo.saveMember(rest);
      await this.audit(admin, 'member.unwatch', site.id, m.id);
      this.changed();
      return { ok: true };
    }
    if (!WATCH_REASONS.some((r) => r.value === input.reason)) throw new RuleError('bad_reason', 'Choose why you are watching this account.');
    const note = (input.note ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
    const watch: MemberWatch = { reason: input.reason, ...(note ? { note } : {}), by: admin.email, at: this.iso() };
    await repo.saveMember({ ...m, watch });
    await this.audit(admin, m.watch ? 'member.watch_update' : 'member.watch', site.id, m.id, [input.reason, note].filter(Boolean).join(': '));
    this.changed();
    return { ok: true, watch };
  }

  /** Fix a member's display name or birth year. Members can't change these once set; admins can. */
  async adminUpdateMemberBasics(admin: AdminUser, siteId: string, memberId: string, patch: { displayName?: string; birthYear?: number }) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    const changes: string[] = [];
    if (patch.displayName !== undefined) {
      const n = checkDisplayName(patch.displayName);
      if (n !== m.displayName) { changes.push(`name: ${m.displayName || '(none)'} -> ${n}`); m.displayName = n; }
    }
    if (patch.birthYear !== undefined) {
      checkBirthYear(Number(patch.birthYear), this.now().getUTCFullYear());
      if (patch.birthYear !== m.birthYear) { changes.push(`birth year: ${m.birthYear || '(none)'} -> ${patch.birthYear}`); m.birthYear = Number(patch.birthYear); }
    }
    if (changes.length) {
      await repo.saveMember(m);
      await this.audit(admin, 'member.basics', site.id, memberId, changes.join('; '));
      this.changed();
    }
    return { ok: true };
  }

  /**
   * Admin: fix About me from the member's profile, without a queue item. 'redact' removes only the contact details
   * (scattered digits are just dropped); 'edit' saves the admin's text. Open "contact info" queue items for this
   * member are closed once the new text is clean.
   */
  async adminUpdateMemberAbout(admin: AdminUser, siteId: string, memberId: string, change: { redact: true } | { text: string }): Promise<{ ok: boolean; about: string; closed: number }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    let about: string;
    if ('redact' in change && change.redact) {
      if (!findContactInfo(m.about).length) throw new RuleError('no_contact', 'No contact info found in About me.');
      about = redactContactInfo(m.about);
    } else {
      const text = (change as { text?: unknown }).text;
      if (typeof text !== 'string') throw new RuleError('bad_text', 'Send the corrected text.');
      about = text.trim();
      const max = Math.max(ABOUT_MAX, m.about.length);
      if (about.length > max) throw new RuleError('about_long', `Keep it under ${max} characters.`);
    }
    let closed = 0;
    if (about !== m.about) {
      await repo.saveMember({ ...m, about });
      if (!findContactInfo(about).length) {
        const open = (await repo.listModeration('pending', { kind: 'profile', limit: 100_000 })).filter((i) => i.memberId === m.id && i.kind === 'profile' && i.reasons.includes('contact info in profile'));
        for (const i of open) {
          await repo.saveModeration({ ...i, status: 'approved', decidedAt: this.iso(), decidedBy: `${admin.email} (About me fixed on profile)` });
          closed++;
        }
      }
      await this.audit(admin, 'redact' in change ? 'member.about.redact' : 'member.about.edit', site.id, m.id, closed ? `${closed} queue item(s) closed` : undefined);
      this.changed();
    }
    return { ok: true, about, closed };
  }

  /** Admin "Remove photo" on a member's profile: hides the photo (rejected, like Remove photo in the queue) and
   *  closes any queue item waiting on it. The member sees it as not approved and can upload another. */
  async adminRemoveMemberPhoto(admin: AdminUser, siteId: string, memberId: string, photoId: string): Promise<{ ok: boolean; closed: number }> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const p = await repo.getPhoto(photoId);
    if (!p || p.memberId !== memberId) throw new RuleError('not_found', 'Photo not found.', 404);
    if (p.status !== 'rejected') {
      await repo.savePhoto({ ...p, status: 'rejected' });
      try { this.deps.events?.emit(site, p.memberId, { type: 'photo', photoId: p.id, status: 'rejected' }); } catch { /* best effort */ }
    }
    let closed = 0;
    const open = (await repo.listModeration('pending', { kinds: ['photo', 'report'], limit: 100_000 }))
      .filter((i) => (i.kind === 'photo' && i.refId === p.id) || (i.kind === 'report' && i.photoId === p.id));
    for (const i of open) {
      // the photo item is turned down; a member's report about the photo was right
      await repo.saveModeration({ ...i, status: i.kind === 'photo' ? 'rejected' : 'approved', decidedAt: this.iso(), decidedBy: `${admin.email} (photo removed on profile)` });
      closed++;
    }
    await this.audit(admin, 'member.photo.remove', site.id, memberId, `${p.kind} photo${closed ? `, ${closed} queue item(s) closed` : ''}`);
    this.changed();
    return { ok: true, closed };
  }

  // Comp a member onto a tier (support, testing, or a promo).
  async adminSetMemberTier(admin: AdminUser, siteId: string, memberId: string, tier: Tier) {
    const site = await this.adminSite(admin, siteId);
    if (!['free', 'paid', 'vip'].includes(tier)) throw new RuleError('bad_tier', 'Unknown membership level.');
    const repo = await this.repo(site);
    const m = await repo.getMember(memberId);
    if (!m) throw new RuleError('not_found', 'Member not found.', 404);
    await repo.saveMember({ ...m, compTier: tier === 'free' ? undefined : tier });
    await this.recomputeTier(site, repo, memberId);
    await this.audit(admin, 'member.comp_tier', site.id, memberId, tier);
    this.changed();
    return { ok: true };
  }

  // ---------------- Meta Conversions API (server-side sign-up counts) ----------------

  /** Sign-ups go to Meta from the server: the owner turned it on and the site's access token is set. */
  serverSignupsOn(site: Site): boolean {
    const m = site.settings.metaPixel;
    return !!(m?.enabled && m.pixelId && m.serverSignups && this.deps.conversions?.ready(site.id));
  }

  private publicPixel(site: Site) {
    const px = publicMetaPixel(site);
    return px && this.serverSignupsOn(site) ? { ...px, serverSignups: true } : px;
  }

  /** One anonymous CompleteRegistration, whatever the visitor's cookie choice. Never holds up or breaks sign-up. */
  private countSignupOnServer(site: Site) {
    if (!this.serverSignupsOn(site)) return;
    const ev = anonymousSignupEvent(this.now(), () => randomId());
    this.deps.conversions!.send(site.id, site.settings.metaPixel!.pixelId!, [ev])
      .catch((e) => console.warn(`meta sign-up count for ${site.slug} failed: ${(e as Error).message}`));
  }

  /** Sign-ups go to Reddit from the server: the owner turned it on and the site's access token is set. */
  redditServerSignupsOn(site: Site): boolean {
    const r = site.settings.redditPixel;
    return !!(r?.enabled && r.pixelId && r.serverSignups && this.deps.redditConversions?.ready(site.id));
  }

  private publicReddit(site: Site) {
    const px = publicRedditPixel(site);
    return px && this.redditServerSignupsOn(site) ? { ...px, serverSignups: true } : px;
  }

  /** One anonymous SIGN_UP to Reddit, whatever the visitor's cookie choice. Never holds up or breaks sign-up. */
  private countRedditSignupOnServer(site: Site) {
    if (!this.redditServerSignupsOn(site)) return;
    this.deps.redditConversions!.send(site.id, site.settings.redditPixel!.pixelId!, [anonymousRedditSignup(this.now(), () => randomId())])
      .catch((e) => console.warn(`reddit sign-up count for ${site.slug} failed: ${(e as Error).message}`));
  }

  /** Owner Admin: is the Reddit access token set; with test=true, also send one sign-up (it counts in Reddit). */
  async adminRedditServer(admin: AdminUser, siteId: string, test?: boolean): Promise<{ tokenSet: boolean; on: boolean; sent?: number }> {
    const site = await this.adminSite(admin, siteId);
    const tokenSet = !!this.deps.redditConversions?.ready(site.id);
    const out = { tokenSet, on: this.redditServerSignupsOn(site) };
    if (!test) return out;
    const px = site.settings.redditPixel?.pixelId;
    if (!px) throw new RuleError('no_reddit_pixel', 'Add the Reddit Pixel ID first.');
    if (!tokenSet) throw new RuleError('no_token', 'The Reddit access token for this site isn\'t set yet.');
    try {
      const r = await this.deps.redditConversions!.send(site.id, px, [anonymousRedditSignup(this.now(), () => 'test-' + randomId())]);
      return { ...out, sent: r.received };
    } catch (e) {
      throw new RuleError('reddit_error', `Reddit didn't accept the test: ${(e as Error).message}`, 502);
    }
  }

  /** Owner Admin: is the access token set, and (with a code from Events Manager → Test events) send a test sign-up. */
  async adminMetaServer(admin: AdminUser, siteId: string, testCode?: string): Promise<{ tokenSet: boolean; on: boolean; sent?: number }> {
    const site = await this.adminSite(admin, siteId);
    const tokenSet = !!this.deps.conversions?.ready(site.id);
    const out = { tokenSet, on: this.serverSignupsOn(site) };
    const code = testCode?.trim();
    if (!code) return out;
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(code)) throw new RuleError('bad_test_code', 'The test code looks like TEST12345 (Events Manager → Test events).');
    const px = site.settings.metaPixel?.pixelId;
    if (!px) throw new RuleError('no_pixel', 'Add the Meta Pixel ID first.');
    if (!tokenSet) throw new RuleError('no_token', 'The access token for this site isn\'t set yet.');
    try {
      const r = await this.deps.conversions!.send(site.id, px, [anonymousSignupEvent(this.now(), () => randomId())], code);
      return { ...out, sent: r.received };
    } catch (e) {
      throw new RuleError('meta_error', `Meta didn't accept the test: ${(e as Error).message}`, 502);
    }
  }

  async adminUpdateSite(
    admin: AdminUser,
    siteId: string,
    patch: { name?: string; tagline?: string; theme?: Partial<Omit<SiteTheme, 'brand'>> & { brand?: { iconBackground?: string } }; settings?: Partial<Omit<SiteSettings, 'membership'>> & { membership?: MembershipPatch } },
  ): Promise<Site> {
    const site = await this.adminSite(admin, siteId);
    if (patch.name) site.name = patch.name;
    if (patch.tagline) site.tagline = patch.tagline;
    if (patch.theme) {
      const img = patch.theme.heroImage;
      if (img && !/^(https:\/\/|\/(?!\/))\S+$/.test(img)) throw new RuleError('bad_image', 'Use an https:// address for the home page photo.');
      // The logo and icons change only through their uploads; a theme patch may set just the icon background.
      const { brand, ...rest } = patch.theme;
      site.theme = { ...site.theme, ...rest };
      if (brand && 'iconBackground' in brand) {
        const bg = brand.iconBackground;
        if (bg !== undefined && !validHex(bg)) throw new RuleError('bad_color', 'Use a hex color like #FFFFFF.');
        site.theme.brand = { ...(site.theme.brand ?? { v: 0 }), iconBackground: bg, v: (site.theme.brand?.v ?? 0) + 1 };
        if (bg === undefined) delete site.theme.brand.iconBackground;
      }
    }
    if (patch.settings) {
      const { membership, mode, googleTags, metaPixel, redditPixel, idVerification, reachStyle, holidayThemes, ...rest } = patch.settings;
      if (googleTags) site.settings.googleTags = validateGoogleTags(googleTags, site.settings.googleTags);
      if (metaPixel) site.settings.metaPixel = validateMetaPixel(metaPixel, site.settings.metaPixel);
      if (redditPixel) site.settings.redditPixel = validateRedditPixel(redditPixel, site.settings.redditPixel);
      if ('cookieNotice' in rest && rest.cookieNotice !== undefined && !['ask', 'paused', 'auto'].includes(rest.cookieNotice)) {
        throw new RuleError('bad_cookie_notice', 'Choose ask, paused or auto for the cookie popup.');
      }
      if (rest.cookieNotice !== undefined) rest.cookieNoticeSetAt = this.iso();
      if (reachStyle) site.settings.reachStyle = validateReachSettings(reachStyle, site.settings.reachStyle);
      if (holidayThemes) site.settings.holidayThemes = validateHolidaySettings(holidayThemes, site.settings.holidayThemes);
      if (idVerification) site.settings.idVerification = validateIdSettings(idVerification, site.settings.idVerification);
      if (mode && mode !== site.settings.mode && admin.role !== 'platform') {
        throw new RuleError('forbidden', 'Only WhatBox can change a site mode.', 403);
      }
      site.settings = { ...site.settings, ...rest, ...(mode ? { mode } : {}), membership: mergeMembership(site.settings.membership, membership) };
      if (site.settings.mode === 'sensitive') site.settings.publicTeasers = false;
      // PayPal and Stripe do not accept adult content; adult sites bill through CCBill.
      if (site.settings.mode === 'adult' && (site.settings.paymentProvider === 'paypal' || site.settings.paymentProvider === 'stripe')) {
        throw new RuleError('provider_not_allowed', 'Adult sites need an adult-friendly processor such as CCBill.');
      }
      if (site.settings.mode !== 'adult' && rest.explicitPhotosAllowed && admin.role !== 'platform') {
        throw new RuleError('forbidden', 'Only WhatBox can allow nude photos on a non-adult site.', 403);
      }
    }
    await this.deps.control.saveSite(site);
    await this.audit(admin, 'site.update', site.id, undefined, describePatch(patch));
    this.changed();
    return site;
  }

  async adminSaveField(admin: AdminUser, siteId: string, def: ProfileFieldDef): Promise<Site> {
    const site = await this.adminSite(admin, siteId);
    if (!/^[a-z][a-z0-9_]{1,30}$/.test(def.key)) throw new RuleError('bad_key', 'Field keys are lower case letters, digits and underscores.');
    if ((def.type === 'select' || def.type === 'multiselect') && !def.options?.length) {
      throw new RuleError('no_options', 'Choice fields need at least one option.');
    }
    if (def.exclusive) def.exclusive = def.exclusive.filter((o) => def.options?.includes(o));
    if (def.caution && (!def.options?.includes(def.caution.option) || !def.caution.message?.trim())) delete def.caution;
    if (def.caution) def.caution = { option: def.caution.option, message: def.caution.message.trim().slice(0, 240) };
    const i = site.fields.findIndex((f) => f.key === def.key);
    if (i >= 0) site.fields[i] = def;
    else site.fields.push({ ...def, order: def.order ?? site.fields.length + 1 });
    await this.deps.control.saveSite(site);
    await this.audit(admin, 'field.save', site.id, def.key);
    this.changed();
    return site;
  }

  async adminDeleteField(admin: AdminUser, siteId: string, key: string): Promise<Site> {
    const site = await this.adminSite(admin, siteId);
    site.fields = site.fields.filter((f) => f.key !== key);
    await this.deps.control.saveSite(site);
    await this.audit(admin, 'field.delete', site.id, key);
    this.changed();
    return site;
  }

  async adminEvents(admin: AdminUser, siteId: string): Promise<(SiteEvent & { goingCount: number; interestedCount: number })[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const events = (await repo.listEvents()).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
    const rsvps = await repo.listRsvpsFor(events.map((e) => e.id));
    return events.map((e) => ({
      ...e,
      goingCount: rsvps.filter((r) => r.eventId === e.id && r.status === 'going').length,
      interestedCount: rsvps.filter((r) => r.eventId === e.id && r.status === 'interested').length,
    }));
  }

  async adminSaveEvent(admin: AdminUser, siteId: string, input: Partial<SiteEvent>) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const prev = input.id ? await repo.getEvent(input.id) : null;
    const e = this.buildEvent(input, prev);
    // Owner Admin can post an event for a group, or move it back to the whole site ('' clears it).
    if (typeof input.groupId === 'string') {
      if (!input.groupId) delete e.groupId;
      else if (await repo.getGroup(input.groupId)) e.groupId = input.groupId;
      else throw new RuleError('not_found', 'Group not found.', 404);
    }
    await repo.saveEvent(e);
    await this.audit(admin, prev ? (prev.status !== e.status ? `event.${e.status}` : 'event.save') : 'event.create', site.id, e.id, e.title);
    this.changed();
    return this.adminEvents(admin, siteId);
  }

  /** Checks an event form (Owner Admin, or a group moderator) and builds the event. */
  private buildEvent(input: Partial<SiteEvent>, prev: SiteEvent | null): SiteEvent {
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const title = str(input.title, 120);
    if (title.length < 3) throw new RuleError('bad_title', 'Give the event a title.');
    const starts = new Date(String(input.startsAt ?? ''));
    if (isNaN(starts.getTime())) throw new RuleError('bad_start', 'Pick a start date and time.');
    let endsAt: string | undefined;
    if (input.endsAt) {
      const end = new Date(String(input.endsAt));
      if (isNaN(end.getTime()) || end < starts) throw new RuleError('bad_end', 'The end has to be after the start.');
      endsAt = end.toISOString();
    }
    const online = !!input.online;
    const city = str(input.city, 80);
    if (!online && !city) throw new RuleError('no_city', 'Add the city, or mark the event as online.');
    const link = str(input.link, 300);
    if (link && !/^https:\/\/[^\s]+$/i.test(link)) throw new RuleError('bad_link', 'Links must start with https://');
    let timezone = str(input.timezone, 60) || undefined;
    if (timezone) { try { new Intl.DateTimeFormat('en-US', { timeZone: timezone }); } catch { throw new RuleError('bad_tz', 'Unknown time zone.'); } }
    const status = (['draft', 'published', 'cancelled'] as const).includes(input.status as any) ? input.status! : 'draft';
    const now = this.iso();
    const e: SiteEvent = {
      id: prev?.id ?? randomId('ev_'),
      title, summary: str(input.summary, 200), details: str(input.details, 5000),
      startsAt: starts.toISOString(), endsAt, timezone, online,
      venue: str(input.venue, 120) || undefined, address: str(input.address, 200) || undefined,
      city, region: str(input.region, 60), country: str(input.country, 2).toUpperCase(),
      link: link || undefined, price: str(input.price, 60) || 'Free', featured: !!input.featured, status,
      ...(prev?.groupId ? { groupId: prev.groupId } : {}), ...(prev?.postedBy ? { postedBy: prev.postedBy } : {}),
      createdAt: prev?.createdAt ?? now, updatedAt: now,
    };
    return e;
  }

  async adminDeleteEvent(admin: AdminUser, siteId: string, id: string) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const e = await repo.getEvent(id);
    if (e && e.status !== 'draft' && (await repo.listRsvpsFor([id])).length) {
      throw new RuleError('has_rsvps', 'Members have replied to this event. Cancel it instead so they see the change.');
    }
    await repo.deleteEvent(id);
    await this.audit(admin, 'event.delete', site.id, id, e?.title);
    this.changed();
    return this.adminEvents(admin, siteId);
  }
  // ---------------- Regional groups (Owner Admin) ----------------

  async adminGroups(admin: AdminUser, siteId: string): Promise<AdminGroupRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const groups = (await repo.listGroups()).sort((a, b) => a.name.localeCompare(b.name));
    const out: AdminGroupRow[] = [];
    for (const g of groups) {
      const rows = await repo.listGroupMembers(g.id);
      const mods = rows.filter((r) => r.status === 'approved' && r.role !== 'member');
      const names = new Map((await repo.getMembers(mods.map((m) => m.memberId))).map((m) => [m.id, m.displayName]));
      out.push({
        ...g,
        ...this.groupLogoUrl(site, g),
        members: rows.filter((r) => r.status === 'approved').length,
        pending: rows.filter((r) => r.status === 'pending').length,
        moderators: mods.map((m) => ({ memberId: m.memberId, displayName: names.get(m.memberId) ?? '(gone)', role: m.role, quietDays: this.modQuietDays(m) }))
          .sort((a, b) => (a.role === 'owner' ? -1 : 0) - (b.role === 'owner' ? -1 : 0) || a.displayName.localeCompare(b.displayName)),
      });
    }
    return out;
  }

  async adminSaveGroup(admin: AdminUser, siteId: string, input: Partial<Group>): Promise<AdminGroupRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const prev = input.id ? await repo.getGroup(input.id) : null;
    if (input.id && !prev) throw new RuleError('not_found', 'Group not found.', 404);
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const name = str(input.name, 80);
    if (name.length < 3) throw new RuleError('bad_name', 'Give the group a name.');
    const slug = (str(input.slug, 60) || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (slug.length < 2) throw new RuleError('bad_slug', 'The web address needs letters or numbers.');
    const all = await repo.listGroups();
    if (all.some((g) => g.slug === slug && g.id !== prev?.id)) throw new RuleError('slug_taken', 'Another group already uses that web address.');
    const city = str(input.city, 80);
    const country = str(input.country, 2).toUpperCase();
    if (!city || !/^[A-Z]{2}$/.test(country)) throw new RuleError('no_place', 'Add the main city and pick the country.');
    const website = str(input.website, 300);
    if (website && !/^https:\/\/[^\s]+$/i.test(website)) throw new RuleError('bad_link', 'The website must start with https://');
    const questions = (Array.isArray(input.questions) ? input.questions : []).map((q) => str(q, 200)).filter(Boolean).slice(0, 3);
    const region = str(input.region, 60);
    const r = Number(input.radiusMiles);
    const radiusMiles = input.radiusMiles == null || (input.radiusMiles as unknown) === '' ? prev?.radiusMiles : Number.isFinite(r) && r >= 5 && r <= 1000 ? Math.round(r) : NaN;
    if (Number.isNaN(radiusMiles)) throw new RuleError('bad_radius', 'The area size must be between 5 and 1,000 miles.');
    // the area's center: kept while the city stays the same, looked up again when it changes
    const samePlace = prev && prev.city === city && prev.region === region && prev.country === country && prev.lat != null;
    const center = samePlace ? { lat: prev.lat!, lng: prev.lng! } : await this.findGroupCity({ city, region, country });
    const now = this.iso();
    const g: Group = {
      id: prev?.id ?? randomId('grp_'), slug, name,
      area: str(input.area, 120) || city, city, region, country,
      ...(center ? { lat: center.lat, lng: center.lng } : {}),
      ...(radiusMiles ? { radiusMiles } : {}),
      summary: str(input.summary, 200), description: str(input.description, 5000),
      ...(str(input.meets, 80) ? { meets: str(input.meets, 80) } : {}),
      ...(website ? { website } : {}),
      questions, publicPage: input.publicPage !== false, status: input.status === 'hidden' ? 'hidden' : 'active',
      ...(() => { const c = input.color !== undefined ? input.color : prev?.color; return c && GROUP_COLORS.some((x) => x.value === c) ? { color: c } : {}; })(),
      ...(prev?.logoKey ? { logoKey: prev.logoKey, ...(prev.logoAspect ? { logoAspect: prev.logoAspect } : {}) } : {}), // the logo has its own upload
      createdAt: prev?.createdAt ?? now, updatedAt: now,
    };
    await repo.saveGroup(g);
    await this.audit(admin, prev ? 'group.save' : 'group.create', site.id, g.id, g.name);
    this.changed();
    return this.adminGroups(admin, siteId);
  }

  /** Owner Admin and Platform Admin: upload (or remove, with null) the site's logo, app icon or favicon.
   *  The file is already a trimmed PNG (the API's makeLogo). Every icon size is made from it on request. */
  async adminSetBrand(admin: AdminUser, siteId: string, kind: BrandKind, file: { data: Uint8Array; contentType: string; width?: number; height?: number } | null): Promise<Site> {
    const site = await this.adminSite(admin, siteId);
    if (!BRAND_KINDS.includes(kind)) throw new RuleError('bad_kind', 'Unknown image type.');
    if (file && !this.deps.photos) throw new RuleError('no_storage', 'Logos can be uploaded on the live site.', 400);
    const brand: SiteBrand = { ...(site.theme.brand ?? { v: 0 }) };
    const field = kind === 'logo' ? 'logoKey' : kind === 'icon' ? 'iconKey' : 'faviconKey';
    const old = brand[field];
    if (file) {
      if (kind !== 'logo' && file.width && file.height && Math.max(file.width, file.height) / Math.min(file.width, file.height) > 1.6) {
        throw new RuleError('not_square', 'Icons are square. This image is much wider than it is tall: use only the symbol part of the logo, not the whole wordmark.');
      }
      const key = `brand/${kind}-${randomId('').replace(/[^A-Za-z0-9_-]/g, '')}`;
      await this.deps.photos!.put(site, key, file.data, file.contentType);
      brand[field] = key;
      if (kind === 'logo') {
        if (file.width && file.height) brand.logoAspect = Math.round((file.width / file.height) * 1000) / 1000;
        else delete brand.logoAspect;
      }
    } else {
      delete brand[field];
      if (kind === 'logo') delete brand.logoAspect;
    }
    brand.v = (brand.v ?? 0) + 1;
    site.theme = { ...site.theme, brand };
    await this.deps.control.saveSite(site);
    if (old && old !== brand[field]) await this.deps.photos?.delete(site, old).catch(() => {});
    await this.audit(admin, file ? `site.brand_${kind}` : `site.brand_${kind}_remove`, site.id);
    this.changed();
    return site;
  }

  /** Owner Admin and Platform Admin: the same logo upload organizers have. */
  async adminSetGroupLogo(admin: AdminUser, siteId: string, id: string, file: { data: Uint8Array; contentType: string; width?: number; height?: number } | null): Promise<AdminGroupRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const g = await repo.getGroup(id);
    if (!g) throw new RuleError('not_found', 'Group not found.', 404);
    await this.storeGroupLogo(site, repo, g, file, true);
    await this.audit(admin, file ? 'group.logo' : 'group.logo_remove', site.id, g.id, g.name);
    this.changed();
    return this.adminGroups(admin, siteId);
  }

  async adminDeleteGroup(admin: AdminUser, siteId: string, id: string): Promise<AdminGroupRow[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const g = await repo.getGroup(id);
    if (!g) throw new RuleError('not_found', 'Group not found.', 404);
    const members = (await repo.listGroupMembers(id)).filter((m) => m.status === 'approved' && m.role === 'member');
    if (members.length) throw new RuleError('has_members', 'This group has members. Hide it instead, so nothing is lost.');
    for (const e of (await repo.listEvents()).filter((e) => e.groupId === id)) await repo.deleteEvent(e.id);
    await repo.deleteGroup(id);
    await this.audit(admin, 'group.delete', site.id, id, g.name);
    this.changed();
    return this.adminGroups(admin, siteId);
  }

  /** Everyone in or waiting for a group, with their role. */
  async adminGroupMembers(admin: AdminUser, siteId: string, groupId: string): Promise<(GroupRosterRow & { status: GroupMembership['status']; vetting?: VetFlag[] })[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const rows = await repo.listGroupMembers(groupId);
    const people = await repo.getMembers(rows.map((r) => r.memberId));
    const names = new Map(people.map((m) => [m.id, m.displayName]));
    const hidden = new Set(people.filter((m) => hiddenFromGroups(site, m)).map((m) => m.id));
    const order: Record<GroupRole, number> = { owner: 0, moderator: 1, member: 2 };
    const group = await repo.getGroup(groupId);
    const vet = group ? await this.groupVetting(site, repo, group, rows.filter((r) => r.status === 'pending')) : new Map<string, VetFlag[]>();
    return rows.filter((r) => names.has(r.memberId))
      .map((r) => ({
        memberId: r.memberId, displayName: names.get(r.memberId)!, role: r.role, status: r.status, since: r.decidedAt ?? r.at, ...(hidden.has(r.memberId) ? { hiddenFromGroups: true } : {}),
        ...(vet.has(r.memberId) ? { vetting: vet.get(r.memberId)! } : {}),
      }))
      .sort((a, b) => order[a.role] - order[b.role] || a.status.localeCompare(b.status) || a.displayName.localeCompare(b.displayName));
  }

  /** Recent chat posts and announcements, for site admins to review and take down. */
  async adminGroupPosts(admin: AdminUser, siteId: string, groupId: string): Promise<AdminGroupPost[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    if (!(await repo.getGroup(groupId))) throw new RuleError('not_found', 'Group not found.', 404);
    const posts = [...await repo.listGroupPosts(groupId, 'announcement', 20), ...await repo.listGroupPosts(groupId, 'chat', 100)]
      .filter((p) => !p.removedAt).sort((a, b) => b.at.localeCompare(a.at));
    const names = new Map((await repo.getMembers([...new Set(posts.map((p) => p.memberId))])).map((m) => [m.id, m.displayName]));
    const roles = new Map((await repo.listGroupMembers(groupId)).filter((m) => m.status === 'approved').map((m) => [m.memberId, m.role]));
    return posts.map((p) => ({
      id: p.id, kind: p.kind, body: p.body, at: p.at, memberId: p.memberId, displayName: names.get(p.memberId) ?? '(gone)', role: roles.get(p.memberId) ?? null,
      ...(this.chatHidden(p) ? { hiddenReasons: p.hidden!.reasons } : {}),
    }));
  }

  async adminRemoveGroupPost(admin: AdminUser, siteId: string, groupId: string, postId: string): Promise<AdminGroupPost[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const p = await repo.getGroupPost(postId);
    if (!p || p.groupId !== groupId) throw new RuleError('not_found', 'Post not found.', 404);
    if (!p.removedAt) await repo.saveGroupPost({ ...p, removedAt: this.iso(), removedBy: `admin:${admin.id}` });
    await this.audit(admin, 'group.post.remove', site.id, groupId, p.kind);
    this.changed();
    return this.adminGroupPosts(admin, siteId, groupId);
  }

  /** Make a member the group's owner or a moderator (adding them to the group), back to a member, or out (null). */
  async adminSetGroupRole(admin: AdminUser, siteId: string, groupId: string, memberId: string, role: GroupRole | null) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const g = await repo.getGroup(groupId);
    if (!g) throw new RuleError('not_found', 'Group not found.', 404);
    const m = await repo.getMember(memberId);
    if (!m || m.status !== 'active') throw new RuleError('not_found', 'Member not found.', 404);
    if (role !== null && role !== 'member' && role !== 'moderator' && role !== 'owner') throw new RuleError('bad_role', 'Unknown role.');
    const rows = await repo.listGroupMembers(groupId);
    const cur = rows.find((r) => r.memberId === memberId);
    const now = this.iso();
    if (role === null) await repo.deleteGroupMember(groupId, memberId);
    else {
      // One owner per group: the old owner stays on as a moderator.
      if (role === 'owner') for (const o of rows.filter((r) => r.role === 'owner' && r.memberId !== memberId)) await repo.saveGroupMember({ ...o, role: 'moderator' });
      const becomesMod = role !== 'member' && (!cur || cur.role === 'member' || cur.status !== 'approved');
      await repo.saveGroupMember({
        ...(cur ?? {}), groupId, memberId, role, status: 'approved', answers: cur?.answers ?? [], at: cur?.at ?? now,
        decidedAt: cur?.status === 'approved' ? cur.decidedAt : now, decidedBy: cur?.status === 'approved' ? cur.decidedBy : `admin:${admin.id}`,
        ...(becomesMod ? { modSince: now, modActiveAt: undefined, steppedDownAt: undefined } : {}),
      });
    }
    await this.audit(admin, 'group.role', site.id, groupId, `${m.displayName}: ${role ?? 'removed'}`);
    this.changed();
    return this.adminGroupMembers(admin, siteId, groupId);
  }


  async adminNews(admin: AdminUser, siteId: string): Promise<(NewsPost & { audienceLabel: string; live: boolean })[]> {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const now = this.iso();
    const labels = Object.fromEntries(Object.entries(site.settings.membership.tiers).map(([k, v]) => [k, v.label]));
    return (await repo.listNews())
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
      .map((p) => ({ ...p, audienceLabel: audienceLabel(p.audience, labels), live: p.status === 'published' && (!p.startsAt || p.startsAt <= now) && (!p.endsAt || p.endsAt > now) }));
  }

  async adminSaveNews(admin: AdminUser, siteId: string, input: Partial<NewsPost>) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const prev = input.id ? await repo.getNews(input.id) : null;
    if (input.id && !prev) throw new RuleError('not_found', 'That news post is gone.', 404);
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const title = str(input.title, 120);
    if (title.length < 3) throw new RuleError('bad_title', 'Give the post a title.');
    const body = str(input.body, 3000);
    const link = str(input.link, 300);
    if (link && !/^https:\/\/[^\s]+$/i.test(link)) throw new RuleError('bad_link', 'Links must start with https://');
    const when = (v: unknown, what: string) => {
      if (!v) return undefined;
      const d = new Date(String(v));
      if (isNaN(d.getTime())) throw new RuleError('bad_date', `The ${what} date isn't a date.`);
      return d.toISOString();
    };
    const startsAt = when(input.startsAt, 'start');
    const endsAt = when(input.endsAt, 'end');
    if (startsAt && endsAt && endsAt <= startsAt) throw new RuleError('bad_end', 'The end has to be after the start.');
    const status = input.status === 'published' ? 'published' : 'draft';
    const now = this.iso();
    const p: NewsPost = {
      id: prev?.id ?? randomId('news_'),
      title, body, link: link || undefined, linkLabel: link ? str(input.linkLabel, 40) || undefined : undefined,
      pinned: !!input.pinned, status, startsAt, endsAt, audience: cleanAudience(input.audience),
      createdAt: prev?.createdAt ?? now, updatedAt: now,
      publishedAt: prev?.publishedAt ?? (status === 'published' ? now : undefined),
    };
    await repo.saveNews(p);
    await this.audit(admin, prev ? (prev.status !== p.status ? `news.${p.status === 'published' ? 'publish' : 'unpublish'}` : 'news.save') : 'news.create', site.id, p.id, p.title);
    this.changed();
    return this.adminNews(admin, siteId);
  }

  async adminDeleteNews(admin: AdminUser, siteId: string, id: string) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    const p = await repo.getNews(id);
    await repo.deleteNews(id);
    await this.audit(admin, 'news.delete', site.id, id, p?.title);
    this.changed();
    return this.adminNews(admin, siteId);
  }

  async adminPages(admin: AdminUser, siteId: string) {
    const site = await this.adminSite(admin, siteId);
    return (await this.repo(site)).listPages();
  }

  async adminSavePage(admin: AdminUser, siteId: string, page: ContentPage) {
    const site = await this.adminSite(admin, siteId);
    if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(page.slug)) throw new RuleError('bad_slug', 'Use lower case letters, digits and dashes.');
    const repo = await this.repo(site);
    await repo.savePage({ ...page, updatedAt: this.iso() });
    await this.audit(admin, 'page.save', site.id, page.slug);
    this.changed();
    return repo.listPages();
  }

  async adminDeletePage(admin: AdminUser, siteId: string, slug: string) {
    const site = await this.adminSite(admin, siteId);
    const repo = await this.repo(site);
    await repo.deletePage(slug);
    await this.audit(admin, 'page.delete', site.id, slug);
    this.changed();
    return repo.listPages();
  }
}

// "settings.paywallEnabled=true, theme.accent" style summary of what an admin changed.
function describePatch(patch: object): string {
  const out: string[] = [];
  const walk = (o: unknown, path: string) => {
    if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k);
    else out.push(typeof o === 'boolean' || typeof o === 'number' ? `${path}=${o}` : path);
  };
  walk(patch, '');
  return out.join(', ');
}

export interface MembershipPatch {
  paywallEnabled?: boolean;
  tiers?: Partial<Record<Tier, Partial<TierPerms>>>;
}

function mergeMembership(cur: MembershipSettings, patch?: MembershipPatch): MembershipSettings {
  if (!patch) return cur;
  const tiers = { ...cur.tiers };
  for (const t of ['free', 'paid', 'vip'] as Tier[]) {
    const p = patch.tiers?.[t];
    if (!p) continue;
    const next = { ...tiers[t], ...p };
    for (const k of ['seeLikesFrom', 'readMessagesFrom'] as const) {
      next[k] = next[k].filter((x) => x === 'free' || x === 'paid' || x === 'vip');
    }
    tiers[t] = next;
  }
  return { paywallEnabled: patch.paywallEnabled ?? cur.paywallEnabled, tiers };
}

function byUpdated(a: { updatedAt: string } | null, b: { updatedAt: string } | null) {
  return (b?.updatedAt ?? '').localeCompare(a?.updatedAt ?? '');
}

const sameAnswer = (a: unknown, b: unknown): boolean => b !== undefined && JSON.stringify(a) === JSON.stringify(b);

/**
 * A new answer, in the shape the question expects now (a single answer to what became a pick-several question becomes a
 * list). Choices the member had picked before an admin removed them aren't on their screen to untick, so they drop out.
 */
function changedAnswer<T>(def: ProfileFieldDef, raw: T, stored: unknown): T {
  const value = normalizeFieldValue(def, raw);
  if (def.type !== 'multiselect' || !Array.isArray(value)) return value as T;
  const had = normalizeFieldValue(def, stored);
  return value.filter((v) => def.options?.includes(v) || !(Array.isArray(had) && had.includes(v))) as T;
}

/**
 * Stored things today's rules wouldn't accept, by question. Until Dec 24 2026 any one of these refused every save on
 * My profile. Labels only, never the answer, so it can go in a report.
 */
function outdatedAnswers(site: Site, m: Member): string[] {
  const out: string[] = [];
  try { checkDisplayName(m.displayName); } catch { out.push('Display name'); }
  const check = (fields: Member['fields'], partner: boolean) => {
    for (const [key, raw] of Object.entries(fields)) {
      if (raw === undefined || raw === null) continue;
      const def = site.fields.find((f) => f.key === key && (!partner || f.perPerson));
      if (!def) { out.push(`${key}: question removed`); continue; }
      if (def.type === 'height') continue; // an unchanged height was never checked again
      const value = normalizeFieldValue(def, raw);
      try { validateField(def, value); } catch { out.push(`${def.label}: answer not accepted now`); continue; }
      if (def.type === 'text' && findContactInfo(value as string).length) out.push(`${def.label}: contact details`);
    }
  };
  check(m.fields, false);
  if (isCouple(m)) check(m.partner!.fields, true);
  return out;
}

function validateField(def: ProfileFieldDef, value: unknown) {
  const bad = () => { throw new RuleError('bad_field', `Check the value for ${def.label}.`); };
  switch (def.type) {
    case 'select': if (typeof value !== 'string' || (value && !def.options?.includes(value))) bad(); break;
    case 'multiselect':
      if (!Array.isArray(value) || value.some((v) => !def.options?.includes(v))) bad();
      if ((value as string[]).length > 1 && (value as string[]).some((v) => def.exclusive?.includes(v))) {
        throw new RuleError('bad_field', `For ${def.label}, "${(value as string[]).find((v) => def.exclusive?.includes(v))}" can't be combined with other choices.`);
      }
      break;
    case 'number': if (typeof value !== 'number' || !Number.isFinite(value)) bad(); break;
    case 'boolean': if (typeof value !== 'boolean') bad(); break;
    case 'text': if (typeof value !== 'string' || value.length > (def.maxLength ?? 200)) bad(); break;
    // DateALittle members can be under 3 feet, but nobody alive is under 2' 1" (63 cm, the shortest woman: height-check.ts)
    case 'height':
      if (typeof value !== 'number' || value > HEIGHT_MAX_CM) bad();
      if ((value as number) < HEIGHT_MIN_CM) throw new RuleError('bad_field', `Check your ${def.label.toLowerCase()}: the shortest adult in the world is 2′ 7″ (63 cm).`);
      break;
  }
}

/**
 * Puts a member up for review for one niche concern. One item per member and concern: while it's waiting, new
 * evidence is added to it; once decided, it opens again only if the evidence has changed (so "Looks fine" sticks
 * for the same answers). Returns true when an item was created or reopened.
 */
export async function flagMember(repo: SiteRepo, memberId: string, f: NicheFlag, nowIso: string): Promise<boolean> {
  const id = `mod_niche_${f.code}_${memberId}`;
  const key = f.signals.slice().sort().join('|');
  const cur = await repo.getModeration(id);
  if (cur?.status === 'pending') {
    const signals = [...new Set([...(cur.signals ?? []), ...f.signals])].slice(-8);
    if (signals.length !== (cur.signals ?? []).length) await repo.saveModeration({ ...cur, signals, evidenceKey: key });
    return false;
  }
  if (cur && cur.evidenceKey === key) return false;
  // a decided profile-answer concern reopens only when the answers changed; wording concerns reopen on new wording
  if (cur && f.signals.every((x) => cur.signals?.includes(x))) return false;
  await repo.saveModeration({
    id, kind: 'member', refId: memberId, memberId, summary: f.reason, reasons: [f.reason], signals: f.signals, evidenceKey: key,
    status: 'pending', createdAt: nowIso,
  });
  return true;
}

function validateIdSettings(p: Partial<IdVerificationSettings>, cur?: IdVerificationSettings): IdVerificationSettings {
  const base = { ...idSettings({ settings: { idVerification: cur } } as Site) };
  const tiers = Array.isArray(p.tiers) ? [...new Set(p.tiers.filter((t): t is Tier => t === 'free' || t === 'paid' || t === 'vip'))] : base.tiers;
  if (p.provider !== undefined && p.provider !== 'didit' && p.provider !== 'stripe') throw new RuleError('bad_provider', 'Choose Didit or Stripe Identity.');
  const attempts = p.attempts === undefined ? base.attempts : Number(p.attempts);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 5) throw new RuleError('bad_attempts', 'Checks per member must be 1 to 5.');
  return {
    enabled: p.enabled ?? base.enabled, provider: p.provider ?? base.provider, tiers, attempts,
    browseFilter: p.browseFilter ?? base.browseFilter,
  };
}

function checkDisplayName(raw: string): string {
  const n = String(raw ?? '').trim();
  if (n.length < 2 || n.length > NAME_MAX) throw new RuleError('bad_name', `Display name must be 2 to ${NAME_MAX} characters.`);
  if (/\d{3,}|@|#\d|https?:/i.test(n) || findContactInfo(n).length) throw new RuleError('bad_name', 'Display names cannot contain contact details.');
  return n;
}

function checkBirthYear(y: number, year: number) {
  if (!Number.isInteger(y)) throw new RuleError('bad_age', 'Check the birth year.');
  if (year - y < 18) throw new RuleError('too_young', 'You must be 18 or older.');
  if (year - y > 100) throw new RuleError('bad_age', 'Check your birth year.');
}

// ---------------- "Missed by WhatBox AI" (teach.ts) ----------------

export interface TeachInput {
  where: LessonWhere;
  issues: LessonIssue[];
  note: string;
  memberId?: string;
  photoId?: string;
  messageId?: string;
  /** About me: the part that was missed. Photo: the words the admin read in it. Name and message come from the record. */
  example?: string;
  pattern?: LessonPattern;
}
export interface LessonPatch { note?: string; issues?: LessonIssue[]; pattern?: LessonPattern | null; active?: boolean; shared?: boolean }
export interface AiLessonView extends AiLesson { memberName?: string; memberStatus?: MemberStatus; photo?: PhotoView }
export interface LessonScan { checked: number; count: number; flagged?: number; sample: { memberId: string; name: string; where: string; found: string }[] }
export interface AdminLessons {
  lessons: AiLessonView[];
  shared: Omit<SharedPattern, 'createdBy'>[];
  /** Platform admins can share words with every site. */
  canShare: boolean;
  /** This site's text lessons are also sent to WhatBox AI's text check as examples. */
  aiExamples: boolean;
}

function cleanIssues(raw: unknown): LessonIssue[] {
  const list = Array.isArray(raw) ? [...new Set(raw.filter((i): i is LessonIssue => LESSON_ISSUES.some((x) => x.value === i)))] : [];
  if (!list.length) throw new RuleError('bad_issue', 'Choose what is wrong (contact info, sexual wording, gawker, scammer...).');
  return list;
}
function cleanPattern(raw: LessonPattern): LessonPattern {
  const p: LessonPattern = { text: String(raw?.text ?? '').trim(), mode: raw?.mode === 'shape' ? 'shape' : 'words' };
  const problem = patternProblem(p);
  if (problem) throw new RuleError('bad_pattern', problem);
  return p;
}
