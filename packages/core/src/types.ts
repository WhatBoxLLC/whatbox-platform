// Domain types shared by the API, the member app and the public site.
// Control-plane records (sites, admins) live in the shared control database.
// Everything under "Per-site records" lives in that site's own database.
import type { StatureLook } from './stature-photo';
import type { SignupSource, SignupSourceView } from './signup-source';
import type { OutreachBurst, PhotoLook } from './fake-profile';
import type { MemberNetwork, RiskFlag, Suspension } from './network-risk';
import type { VetFlag } from './group-vetting';
import type { IdCheck, IdCheckView, IdVerificationSettings } from './id-check';
import type { ReachStats, ReachStyle, ReachStyleSettings } from './reach-style';
import type { HolidayCode, HolidayThemeSettings } from './holidays';

export type SiteMode = 'standard' | 'sensitive' | 'adult';
export type ClientPlatform = 'web' | 'ios' | 'android';

export interface SiteTheme {
  ground: string; // page background
  surface: string; // cards
  ink: string; // body text
  sub: string; // secondary text
  line: string; // borders
  accent: string; // primary brand color
  accentSoft: string; // tinted backgrounds behind accent text
  second: string; // secondary brand color (logo ring, highlights)
  alert: string; // badges, like heart
  headingFont: string;
  bodyFont: string;
  radius: number; // button radius, 999 = pill
  fontsHref?: string; // Google Fonts stylesheet for the web
  style?: SiteLandingStyle; // public site layout; sensitive sites are always 'discreet'
  heroImage?: string; // landing photo (https URL or a path on the public site); replaces the illustration. Never on sensitive sites.
  heroAlt?: string; // its description for screen readers
  /** The site's own logo, favicon and app icon. Set only through the brand uploads, never a theme patch. */
  brand?: SiteBrand;
}

/** A site's uploaded logo and icons, stored as PNGs in the site's own photo storage.
 *  The public site serves them (and every favicon and app-icon size made from them) at /brand/<file>. */
export interface SiteBrand {
  /** The full logo (wordmark), transparent PNG, shown in the site header and announcement emails. */
  logoKey?: string;
  /** Width / height of the logo. */
  logoAspect?: number;
  /** The square mark used for the app icon and large icons (home screen, PWA). Transparent PNG. */
  iconKey?: string;
  /** Optional simpler mark for the browser tab (16–48 px). Falls back to the icon. */
  faviconKey?: string;
  /** Color behind the mark on icons. Default white. */
  iconBackground?: string;
  /** Goes up on every change, so browsers and email clients fetch the new files. */
  v: number;
}

export type BrandKind = 'logo' | 'icon' | 'favicon';

/** What the public site and apps need to know about the brand files. */
export interface PublicBrand {
  v: number;
  /** A logo was uploaded: show /brand/logo.png instead of the text name. */
  logo?: { aspect: number };
  /** An icon (or favicon) was uploaded; otherwise icons are made from the site colors. */
  icon: boolean;
  iconBackground: string;
}

/** Public site layouts: discreet (sensitive sites), accessible (larger text, strong focus, plain shapes), warm (rounded, playful),
 * evening (adult sites: a dark night-out hero, no people pictured), arcade (Player2Dating: a game-night living room, original art only). */
export type SiteLandingStyle = 'discreet' | 'accessible' | 'warm' | 'evening' | 'arcade';

// Membership tiers. Each site owner edits what each tier can do. Pricing is by tier, never by gender.
export type Tier = 'free' | 'paid' | 'vip';
export const TIERS: Tier[] = ['free', 'paid', 'vip'];

export interface TierPerms {
  label: string;
  priceLabel: string; // '' for free
  seePublicPhotos: boolean; // the gallery beyond photo one
  requestPrivatePhotos: boolean;
  seeLikesFrom: Tier[]; // whose likes show up in "Liked you" (others are a count)
  seeWhoViewed: boolean;
  startConversations: boolean;
  readMessagesFrom: Tier[]; // a message from a sender outside this list stays sealed until upgrade
  priorityLikes: boolean; // likes go to the top of the recipient's list
  /** Browse sorting beyond Recently active (Closest, New members). Unset on sites saved before this
   *  existed: Free off, Paid and VIP on. Everyone has it while the paywall is off. */
  sortBrowse?: boolean;
}

export interface MembershipSettings {
  paywallEnabled: boolean; // off: everyone gets full access, as at launch
  tiers: Record<Tier, TierPerms>;
}

export interface SiteSettings {
  mode: SiteMode;
  publicTeasers: boolean; // public, crawlable member teasers (never on sensitive sites)
  explicitPhotosAllowed: boolean; // private photos may be marked explicit (web only)
  photoModeration: 'pre' | 'post'; // pre: hidden until approved; post: visible, reviewed after
  // Check each new photo with WhatBox AI (adult content, contact info, QR codes). Set by WhatBox in
  // Platform Admin. Unset means on for WhatBox's own sites and off for licensed sites, which pay per photo.
  aiPhotoCheck?: boolean;
  /** Sign-ins from these countries (ISO codes) suspend the account at once. Unset means
   *  DEFAULT_HIGH_RISK_COUNTRIES; an empty list turns the rule off. Set by WhatBox in Platform Admin. */
  highRiskCountries?: string[];
  membership: MembershipSettings;
  billingDescriptor: string;
  messageLimits: {
    newConversationsPerHour: number;
    messagesPerMinute: number;
    duplicateRecipientThreshold: number; // same text to this many people in 24h is held
  };
  paymentProvider: PaymentProvider;
  paymentPlans?: Partial<Record<'paid' | 'vip', string>>; // the provider's plan id for each paid tier
  units: Units; // default for members; each member can override
  discover: {
    newMemberDays: number; // how long a new member gets a visibility boost
    passCooldownDays: number; // a passed profile can reappear after this
  };
  /** Optional Google Analytics / Google Ads tags. Off unless the owner turns them on. */
  googleTags?: GoogleTags;
  /** Optional Meta (Facebook) Pixel. Off unless the owner turns it on. */
  metaPixel?: MetaPixel;
  /** Optional Reddit Pixel. Off unless the owner turns it on. */
  redditPixel?: RedditPixel;
  /** Cookie popup on the public pages (only shown when Google tags or the Meta Pixel are on).
   *  ask (unset): visitors choose first. paused: no popup, and Google tags + the Pixel stay off.
   *  auto: no popup, and they load for every visitor without asking. */
  cookieNotice?: CookieNotice;
  /** When an admin last chose the cookie popup setting (unset: chosen by a migration). */
  cookieNoticeSetAt?: string;
  /** Postal address printed in every announcement email (the US CAN-SPAM law requires one). */
  mailingAddress?: string;
  /** Niche sites (DateALittle, HFriends): who Browse shows by default, and which review checks run. */
  niche?: NicheSettings;
  /** Couple profiles: one account for two people (SwingAndScore). Off unless set. */
  couples?: boolean;
  /** Regional groups (e.g. AfterH's DFW Friends). Off unless set. */
  groups?: GroupSettings;
  /** Members may hide their profile from Dating and/or from Groups (visibility.ts). Off unless set; on for AfterH. */
  hideOptions?: boolean;
  /** "ID verified" badge (photo ID + selfie with an outside vendor, see id-check.ts). Off unless set. */
  idVerification?: IdVerificationSettings;
  /** "Reach-out style" on profiles (see reach-style.ts): shown to other members, never to the member. Off unless set. */
  reachStyle?: ReachStyleSettings;
  /** Holiday looks for signed-in members (holidays.ts). Unset means on, with every holiday. */
  holidayThemes?: HolidayThemeSettings;
}

export interface GroupSettings {
  enabled: boolean;
  /** Free members may read and post in group chats even when the paywall is on. Off: chat is a Paid/VIP feature. */
  freeChat: boolean;
  /** No longer used (Jeff, Dec 15: no contact details in group chat for anyone). Kept so saved settings still load. */
  paidShareContact?: boolean;
}

export interface NicheSettings {
  kind: 'dwarfism' | 'disability';
  /** The profile field that says whether a member is part of the niche. */
  field: string;
  /** Answers that mean "not part of the niche". No answer and "Prefer not to say" still count as inside. */
  outside: string[];
  /** Browse checkbox that includes everyone else. */
  includeLabel: string;
}

/**
 * Google tags for one site. They load only on the public pages (never in the member app or the
 * native apps), and only after the visitor accepts cookies on that site.
 */
export interface GoogleTags {
  enabled: boolean;
  ga4Id?: string; // Google Analytics 4 measurement ID, e.g. G-ABC123XYZ
  adsId?: string; // Google Ads tag ID, e.g. AW-123456789
  adsJoinLabel?: string; // conversion label fired when a visitor clicks Join on the public site
}

/**
 * Meta (Facebook) Pixel for one site. Same rules as Google tags: public pages only (never the member app
 * or the native apps), only after the visitor accepts cookies. It sends a PageView, plus a Lead when a
 * visitor clicks Join. On sensitive and niche sites, nothing else: no automatic events, no extra details.
 */
export type CookieNotice = 'ask' | 'paused' | 'auto';

export interface MetaPixel {
  enabled: boolean;
  pixelId?: string; // digits only, e.g. 123456789012345
  /** Count sign-ups from WhatBox's server (Meta Conversions API) instead of the browser: every finished sign-up,
   *  whatever the cookie choice, with no email, phone, IP, browser details or member id. The member app then
   *  loads no Pixel at all. The access token lives in Key Vault (META_CAPI_JSON), never in these settings. */
  serverSignups?: boolean;
}

/**
 * Reddit Pixel for one site. Same rules as the Meta Pixel: public pages only (never the member app or the
 * native apps), after the cookie choice. It sends a PageVisit, plus a Lead when a visitor clicks Join.
 * Never advanced matching: no email, phone, external id or device id goes to Reddit.
 */
export interface RedditPixel {
  enabled: boolean;
  pixelId?: string; // e.g. a2_abc123xyz (Reddit Ads → Events Manager)
  /** Count sign-ups from WhatBox's server (Reddit Conversions API): every finished sign-up, whatever the cookie
   *  choice, with no email, phone, IP, browser details or member id. The member app then sends no SignUp itself.
   *  The access token lives in Key Vault (REDDIT_CAPI_JSON), never in these settings. */
  serverSignups?: boolean;
}

export type Units = 'imperial' | 'metric';
export type PaymentProvider = 'none' | 'paypal' | 'stripe' | 'ccbill';

export type SubscriptionStatus = 'pending' | 'active' | 'past_due' | 'cancelled' | 'expired';
export interface Subscription {
  id: string; // ours
  memberId: string;
  provider: PaymentProvider | 'stub';
  providerRef: string; // the provider's subscription id
  tier: 'paid' | 'vip';
  status: SubscriptionStatus;
  currentPeriodEnd?: string;
  createdAt: string;
  updatedAt: string;
}

export type FieldType = 'select' | 'multiselect' | 'text' | 'number' | 'boolean' | 'height'; // height is stored in cm

export interface ProfileFieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
  filterable?: boolean; // appears as a browse filter
  showOnProfile?: boolean;
  sensitive?: boolean; // encrypted at rest, never in public teasers
  section?: 'details' | 'interests';
  order: number;
  /** multiselect only: options that can't be combined with any other, e.g. "None", "Prefer not to say" */
  exclusive?: string[];
  /** When a member picks this option, everyone viewing their profile sees this message in red. */
  caution?: { option: string; message: string };
  /** text only: longest answer (default 200), and whether it gets a multi-line box. */
  maxLength?: number;
  multiline?: boolean;
  /** Couple sites: each partner answers this one (height, body type...). Others are shared by the couple. */
  perPerson?: boolean;
}

export interface Site {
  id: string;
  slug: string;
  name: string;
  domains: string[];
  tagline: string;
  audience: string; // one line about who the site is for
  theme: SiteTheme;
  settings: SiteSettings;
  fields: ProfileFieldDef[];
  ownerIds: string[];
  /** The owner account (business) this site belongs to. Missing on older records: see accountOfSite. */
  accountId?: string;
  createdAt: string;
  status?: SiteStatus; // missing means active
  licensing?: SiteLicensing;
  starterPages?: string[]; // starter page slugs already added once (so an admin's deletion sticks)
  policyNotices?: string[]; // policy paragraphs already added to existing Privacy/Terms pages once (see addPolicyNotices)
  upgrades?: string[]; // one-time field upgrades already applied (e.g. 'goals-v1'), so an admin's later edits stick
}

export type SiteStatus = 'active' | 'suspended';
export type UsageKind = 'email' | 'sms' | 'storage_mb' | 'push' | 'ai_screen' | 'ai_photo' | 'id_check';
// WhatBox's own sites are free. Third-party sites pay a base fee plus metered usage.
export interface SiteLicensing {
  owned: boolean;
  baseMonthlyCents: number;
  ratesCents: Partial<Record<UsageKind, number>>; // per unit, may be fractional (e.g. 0.2 per email)
}
export const DEFAULT_LICENSING: SiteLicensing = { owned: false, baseMonthlyCents: 9900, ratesCents: { email: 0.2, sms: 2, storage_mb: 0.05, ai_screen: 0.5, ai_photo: 0.5, id_check: 60 } };

// An owner account is the business that owns one or more sites (WhatBox LLC, or a customer).
// Its owner logins can only ever reach sites in this account. WhatBox's own account is built in and free.
export interface OwnerAccount {
  id: string;
  name: string;
  free: boolean; // true: never billed (WhatBox's own sites)
  createdAt: string;
  notes?: string; // Platform Admin only
}
export const WHATBOX_ACCOUNT_ID = 'acct_whatbox';
export const WHATBOX_ACCOUNT: OwnerAccount = { id: WHATBOX_ACCOUNT_ID, name: 'WhatBox', free: true, createdAt: '2026-11-01T00:00:00.000Z' };
/** Which account a site belongs to. Older records without one: WhatBox's own (free) sites go to WhatBox. */
export function accountOfSite(site: Pick<Site, 'accountId' | 'licensing'>): string | undefined {
  return site.accountId ?? (site.licensing?.owned ? WHATBOX_ACCOUNT_ID : undefined);
}
export interface PlatformAccountRow extends OwnerAccount {
  builtIn: boolean; siteIds: string[]; ownerIds: string[]; members: number; estimateCents: number;
}

export interface PlatformSiteRow {
  id: string; slug: string; name: string; mode: SiteMode; status: SiteStatus; domains: string[]; ownerIds: string[]; accountId?: string;
  members: number; usage: Partial<Record<UsageKind, number>>; licensing: SiteLicensing; estimateCents: number;
  aiPhotoCheck: boolean; // WhatBox AI checks this site's new photos
  /** Sign-ins from these countries suspend the account (see countryRule). */
  highRiskCountries: string[];
  /** true while the site uses the built-in default list. */
  highRiskDefault: boolean;
}
// Who changed what in the admin tools. Ids only: no member names, contact details or message text.
export interface AuditEntry { id: string; at: string; actorId: string; actorEmail: string; siteId?: string; action: string; target?: string; detail?: string }

// WhatBox AI (shared photo checks). Read from the WhatBox AI service by Platform Admin.
export interface AiAccountUsage { account: string; checks: number; flaggedAdult: number; flaggedContact: number }
export interface AiCallerRow {
  id: string; name: string; keyHint: string; billable: boolean; rateCents: number; perMinute: number; enabled: boolean; createdAt: string;
  checks: number; flaggedAdult: number; flaggedContact: number; estimateCents: number; accounts: AiAccountUsage[];
}
export interface AiOverview { available: boolean; message?: string; url?: string; month: string; callers: AiCallerRow[]; totalChecks: number; totalCents: number }
export interface AiCallerPatch { name?: string; enabled?: boolean; billable?: boolean; rateCents?: number; perMinute?: number }

export interface PlatformOverview { month: string; accounts: PlatformAccountRow[]; sites: PlatformSiteRow[]; owners: AdminUser[] }
export interface NewSiteInput { slug: string; name: string; domains: string[]; mode: SiteMode; ownerIds: string[]; accountId?: string; templateSiteId?: string; tagline?: string; audience?: string }

export type AdminRole = 'platform' | 'owner';
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  siteIds: string[]; // ignored for platform admins (they see all)
  accountId?: string; // owners: the one account they belong to. They can only reach that account's sites.
}

// ---------- Per-site records ----------

export type Gender = 'woman' | 'man' | 'nonbinary' | 'trans_mtf' | 'trans_ftm';
/** Every gender, in the order the sign-up form shows them. */
export const GENDERS: { value: Gender; label: string; plural: string }[] = [
  { value: 'woman', label: 'Woman', plural: 'Women' },
  { value: 'man', label: 'Man', plural: 'Men' },
  { value: 'nonbinary', label: 'Non-Binary', plural: 'Non-Binary people' },
  { value: 'trans_mtf', label: 'Trans M2F', plural: 'Trans M2F' },
  { value: 'trans_ftm', label: 'Trans F2M', plural: 'Trans F2M' },
];
export const isGender = (v: unknown): v is Gender => GENDERS.some((g) => g.value === v);

/** A profile is one person, or (on couple sites) one account for two people. */
export type ProfileKind = 'single' | 'couple';
/** Couples grouped by who's in them, for seeking and Browse. Trans women count as women, trans men as men. */
export type CoupleMix = 'mf' | 'ff' | 'mm' | 'other';
export const COUPLE_MIXES: { value: CoupleMix; label: string; short: string }[] = [
  { value: 'mf', label: 'Couples (man + woman)', short: 'MF couple' },
  { value: 'ff', label: 'Couples (two women)', short: 'FF couple' },
  { value: 'mm', label: 'Couples (two men)', short: 'MM couple' },
  { value: 'other', label: 'Other couples', short: 'Couple' },
];
export const isCoupleMix = (v: unknown): v is CoupleMix => COUPLE_MIXES.some((c) => c.value === v);
/** The second person in a couple. The first person is the member's own gender, birth year and fields. */
export interface Partner {
  name?: string; // first name or nickname, optional
  gender: Gender;
  birthYear: number;
  fields: Record<string, string | string[] | number | boolean>; // answers to perPerson fields only
}
/** One person in a couple, as other members see them. */
export interface PersonView { name?: string; gender: Gender; age: number; details: ProfileDetail[] }
/** One answer on a profile. lang: written in a language the viewer doesn't read, so they're offered "See translation". */
export interface ProfileDetail { key: string; label: string; value: string; lang?: string }
/** deleted: the member deleted their account (or their email hard-bounced). Hidden from everyone at once,
 *  never emailed, kept for DELETED_RETENTION_DAYS so they can come back, then erased for good. */
export type MemberStatus = 'active' | 'suspended' | 'deleted';
export const DELETED_RETENTION_DAYS = 183; // about 6 months
/** Group moderators who don't moderate: reminded after this many quiet days... */
export const GROUP_MOD_NUDGE_DAYS = 30;
/** ...and stepped down to member after this many. Organizers are never stepped down automatically. */
export const GROUP_MOD_STEP_DOWN_DAYS = 60;
/** 'inactive': an imported member who never signed in during the come-back window after the relaunch email.
 *  'no_about': an account still without an About me NO_ABOUT_DAYS after joining. */
export type DeletedReason = 'member' | 'bounced' | 'admin' | 'inactive' | 'off_niche' | 'country' | 'no_about';
/** About me is required on every site, at least this many characters (Jeff, Dec 4 2026). */
export const ABOUT_MIN = 25;
/** New accounts with an empty About me this many days after joining come off the site (soft delete). */
export const NO_ABOUT_DAYS = 2;
/** ...and not seen in the last this many hours, so nobody is taken off while they're writing it. */
export const NO_ABOUT_QUIET_HOURS = 24;
/** Housekeeping only applies that rule to accounts that joined from this date. Older ones are handled once,
 *  after an admin checks a dry run (import task "no-about"). */
export const NO_ABOUT_RULE_FROM = '2026-12-05T00:00:00.000Z';
/** Imported members get this long after a site's relaunch email starts to sign in once; then they come off the site. */
export const IMPORTED_COMEBACK_DAYS = 183; // about 6 months

export interface Member {
  id: string;
  displayName: string;
  emailHash?: string; // HMAC with the site's key, for lookup
  emailEnc?: string; // AES-GCM with the site's key
  phoneHash?: string;
  phoneEnc?: string;
  verifiedAt: string;
  profileComplete: boolean;
  birthYear: number;
  gender: Gender;
  /** Single people they want to meet, by gender. On couple sites this can be empty if seekingCouples isn't. */
  seeking: Gender[];
  /** Couple sites: missing means single. */
  kind?: ProfileKind;
  /** Couple sites: the second person, when kind is 'couple'. */
  partner?: Partner;
  /** Couple sites: which couples they want to meet. */
  seekingCouples?: CoupleMix[];
  ageMin: number;
  ageMax: number;
  city: string;
  region: string;
  /** ISO 3166 two-letter code. Older records may be empty (they were all US). */
  country?: string;
  postal: string;
  /** City-level coordinates only. A member's exact position is never stored. */
  lat: number;
  lng: number;
  /** Where their profile said they lived before each change (city level, the last 180 days, at most 6), so group
   *  organizers can see someone who moved their ZIP into a group's area just to get in (group-vetting.ts). */
  locationLog?: PlaceChange[];
  /** Search distance they chose at sign-up; Browse starts from it. null means anywhere. */
  maxMiles?: number | null;
  /** Which preferences are hard limits. Preferred ones widen when Discover runs out of people. */
  strict?: StrictPrefs;
  /** Push notification choices; defaults in DEFAULT_NOTIFY. */
  notify?: Partial<NotifyPrefs>;
  /** Preferences kept off their profile. They still decide who is suggested to them. */
  hiddenPrefs?: HiddenPrefs;
  /** Opt in to list the site events they're going to (or went to) on their profile. Off by default. */
  showEvents?: boolean;
  /** Opt in to show their Income range on their profile (Jeff, Dec 16 2026). Off by default: it's private, but it
   *  still counts when others filter Browse by income. */
  showIncome?: boolean;
  /** Times a group chat post of theirs was hidden for breaking the rules (the last 30 days count). */
  groupChatStrikes?: string[];
  /** Group chat is paused for this member until then. */
  groupChatPausedUntil?: string;
  /** Group chat posts of theirs hidden, ever (for the admin's Chat review). */
  groupChatHidden?: number;
  /** Niche sites: Browse and Discover also show members outside the niche (e.g. average height). Off by default. */
  showEveryone?: boolean;
  /** Off the dating side: not in Browse/Discover, can only reach people they've talked with (visibility.ts). Off by default. */
  hideFromDating?: boolean;
  /** Out of groups until they turn it off; moderators still see them (visibility.ts). Off by default. */
  hideFromGroups?: boolean;
  about: string;
  fields: Record<string, string | string[] | number | boolean>;
  /** Languages they read: main first, then an optional second. Missing means English. See language.ts. */
  languages?: string[];
  status: MemberStatus;
  tier: Tier;
  /** Blur suggestive and nude private photos until tapped (default on). Off = they show without a tap, on the website.
   *  (The name is older: it once hid explicit photos altogether.) See photoVisibleTo. */
  hideExplicit: boolean;
  /** When they last turned blurring off (a record of that choice). */
  unblurredAt?: string;
  units?: Units; // overrides the site default
  compTier?: Tier; // granted by an admin; billing never drops a member below it
  identityHashes?: string[]; // HMACs of "apple:<sub>" / "google:<sub>" for social sign-in
  /** Set on members brought over from an old site: which source systems and when. */
  imported?: { sources: string[]; at: string };
  /** Where they came from when they signed up (first page, referring site, ad tags). Admin only, first-party; see signup-source.ts. */
  signupSource?: SignupSource;
  /** Jeff, Dec 21 2026: network + device seen at sign-up and at sign-in attempts while suspended, so a troublemaker's
   *  device can be spotted again. IP and browser are encrypted; newest first, at most DEVICE_LOG_MAX. Platform Admin only. */
  deviceLog?: { at: string; event: 'signup' | 'suspended_signin'; ipEnc?: string; userAgentEnc?: string; country?: string }[];
  /** An admin restored this imported member after they were taken off for not coming back: never taken off again for that. */
  keepImported?: boolean;
  /** An admin restored this member after they were taken off for an empty About me: never taken off again for that. */
  keepNoAbout?: boolean;
  /** When the account was deleted (status 'deleted') and why. Purged DELETED_RETENTION_DAYS later. */
  deletedAt?: string;
  deletedReason?: DeletedReason;
  /** Email to this address hard-bounced: it never gets mail again until they sign in with a working one. */
  emailBouncedAt?: string;
  /** Said no to news and announcement emails (unsubscribe link or settings). Sign-in codes still go out. */
  marketingOptOutAt?: string;
  /** Countries and network types seen at sign-in, derived from the IP with a local database. The IP is never kept. */
  network?: MemberNetwork;
  /** Risk review state: the open moderation item, and the flags an admin last marked as fine. */
  risk?: {
    openItemId?: string; clearedKey?: string; /** accounts that signed up from the same address within weeks (old-site check) */ sharedSignup?: number;
    /** High-risk countries an admin allowed for this member (reinstated them, or marked a review fine). */
    allowCountries?: string[];
    /** A sign-in from a high-risk country that was put up for review instead of suspended (VPN or traveler). */
    countryReview?: { country: string; text: string; reasons: string[] };
    /** Fake-profile hints (fake-profile.ts): how professional their photos look, the biggest outreach burst
     *  in their first days, and how many other accounts here use one of their photos. */
    photos?: PhotoLook;
    outreach?: OutreachBurst;
    photoReused?: number;
  };
  /** Why the account is suspended: the high-risk country rule or an admin. Cleared on reinstate. */
  suspension?: Suspension;
  /** An admin's "keep an eye on this one" marker (gut feeling it's fake). Admins only: it changes nothing for the member. */
  watch?: MemberWatch;
  /** Niche sites (niche.ts): review flags that limit the account while they wait (hidden from Browse and Discover,
   *  first messages held), and the hard-rule evidence an admin reinstated, so it isn't suspended again for it. */
  nicheReview?: { hold?: string[]; holdAt?: string; allowKey?: string; ai?: { score: number; at: string } };
  /** ID check (photo ID + selfie). Results only: no images, names, numbers or birth dates. */
  idCheck?: IdCheck;
  createdAt: string;
  lastActiveAt: string;
  /** When contacts were last sent a safety notice about this member (sent once). */
  safetyNoticeAt?: string;
}

/** Why an admin is watching an account. */
export type WatchReason = 'famous' | 'photos' | 'fake' | 'scam' | 'other';
export const WATCH_REASONS: { value: WatchReason; label: string; hint: string }[] = [
  { value: 'famous', label: 'Looks like a famous person', hint: 'Photos or details of someone known from TV, film or social media.' },
  { value: 'photos', label: "Photos of someone else", hint: 'Stolen or stock photos, or a model.' },
  { value: 'fake', label: 'Gut feeling: fake', hint: "Nothing provable yet, it just doesn't add up." },
  { value: 'scam', label: 'Possible scammer', hint: 'Not enough to suspend yet.' },
  { value: 'other', label: 'Other', hint: '' },
];
/** An admin's watch marker on a member. Flag only: the member sees nothing and nothing is limited. */
export interface MemberWatch {
  reason: WatchReason;
  /** The admin's own words, e.g. "photos are of a reality-TV star". */
  note?: string;
  /** The admin who set it (email) and when. Updated when the note or reason changes. */
  by: string;
  at: string;
}

export type PhotoKind = 'main' | 'public' | 'private';
export type PhotoRating = 'safe' | 'suggestive' | 'explicit';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Photo {
  id: string;
  memberId: string;
  kind: PhotoKind;
  rating: PhotoRating;
  status: ReviewStatus;
  url?: string; // data URI in the preview only
  blobKey?: string; // object key in the site's photo store (production)
  aiRating?: PhotoRating; // what WhatBox AI found; the member can't mark the photo as less explicit
  aiFlags?: string[]; // e.g. "phone number in photo"; the photo stays hidden until a moderator approves it
  /** WhatBox AI: how professional the photo looks (0 to 1) and what it saw. A fake-profile hint, admins only. */
  aiPro?: { score: number; cues: string[] };
  /** WhatBox AI, DateALittle main/public photos only: does the person look like a little person (stature-photo.ts)? Admins only. */
  aiStature?: StatureLook;
  /** Picture fingerprint (64-bit difference hash, hex) to spot the same photo on two accounts of this site. */
  fingerprint?: string;
  /** A tiny, heavily blurred copy (JPEG data URI, ~1 KB): what a viewer sees of a blurred private photo until they
   *  tap to open it. Nothing of the photo can be made out from it. Made from the stored file (PhotoStore.blurred). */
  blur?: string;
  /** WhatBox AI or the member rated it nude while it was going to be public, so it became private (shown to the owner once). */
  movedPrivate?: string;
  tone?: [string, string]; // seeded placeholder silhouette colors
  sort: number;
  createdAt: string;
  /** Adult sites: the uploader confirmed everyone shown is 18+ and agreed to the photo being taken and posted here.
   *  Kept with the photo as a record (who and when; memberId is the uploader). */
  consent?: { at: string; statement: string };
}

/** What an uploader confirms for each photo on an adult site. Changing the wording means a new statement. */
export const PHOTO_CONSENT_STATEMENT =
  'Everyone in this photo is 18 or older, agreed to the photo being taken, and agreed to it being posted on this site. I have the right to post it.';

export type AccessStatus = 'requested' | 'granted' | 'denied' | 'revoked';
export interface PrivateAccess {
  ownerId: string;
  viewerId: string;
  status: AccessStatus;
  updatedAt: string;
}

/** A member tapped a blurred suggestive or nude private photo to open it: a deliberate choice, kept as a record. */
export interface PhotoReveal {
  id: string;
  viewerId: string;
  ownerId: string;
  photoId: string;
  rating: PhotoRating;
  at: string;
}

export interface Like { fromId: string; toId: string; at: string; vip?: boolean } // vip: sent with priority
export interface Pass { fromId: string; toId: string; at: string }
export interface Favorite { fromId: string; toId: string; at: string } // private bookmark, never shown to them
export interface View { viewerId: string; viewedId: string; at: string }
export interface Block { blockerId: string; blockedId: string; at: string }

export type MessageFlag = 'contact_info' | 'scam_language' | 'duplicate' | 'throttled' | 'taught';
export interface Message {
  id: string;
  fromId: string;
  toId: string;
  body: string; // stored as written
  flags: MessageFlag[];
  held: boolean; // held for moderation, not delivered
  senderTier?: Tier; // the sender's tier when sent; decides who can read it
  at: string;
  readAt?: string;
  /** Who deleted it from their own inbox (member id -> when). The message itself is kept for safety reviews and legal
   *  requests, and the other person still sees it. */
  deletedBy?: Record<string, string>;
}

export interface ContactOptIn { memberId: string; otherId: string; at: string }

export interface Report {
  id: string;
  reporterId: string;
  targetId: string;
  reason: string;
  at: string;
}

/** risk: where they sign in from doesn't fit their profile (see network-risk.ts).
 *  member: the account as a whole needs a look (answers that don't add up, fetish or "third" wording). refId is the member id.
 *  email: a member who lost their old email asks to move the account to a new one. */
export type ModerationKind = 'photo' | 'message' | 'report' | 'profile' | 'risk' | 'member' | 'email' | 'takedown' | 'chat';
export interface ModerationItem {
  id: string;
  /** Possible-scammer items: how sure the scoring is (see network-risk.ts). */
  confidence?: 'high' | 'medium' | 'low';
  kind: ModerationKind;
  refId: string;
  memberId: string; // member the item is about
  summary: string;
  reasons: string[];
  /** report items: the message or photo the member reported, when they reported one. */
  messageId?: string;
  photoId?: string;
  status: ReviewStatus;
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  /** kind 'email': a member who lost their old email asks to move their account to a new, verified one. */
  emailChange?: { newEmailHash: string; newEmailEnc: string; newEmailMasked: string; oldEmailMasked: string; details: string };
  /** kind 'takedown': a removal request from the public form (anyone, member or not). memberId is ''.
   *  The contact address is encrypted with the site's key; admins see it decrypted in the queue. */
  takedown?: TakedownRequest;
  /** member items: the evidence, one line each (e.g. "Stature: Average height", "Height: 3′ 4″ (102 cm)"). */
  signals?: string[];
  /** member items: a key of the evidence, so a concern marked "Looks fine" isn't raised again for the same answers. */
  evidenceKey?: string;
  /** chat items (one per member): the group chat posts hidden since the item was last decided. */
  chatPostIds?: string[];
}

// ---------------- Events ----------------
// Site-run gatherings (e.g. an AfterH regional meetup, a DateALittle convention). Members-only:
// events are never shown on the public site, so sensitive sites stay discreet.
export type EventStatus = 'draft' | 'published' | 'cancelled';
export interface SiteEvent {
  id: string;
  title: string;
  summary: string; // one line for cards
  details: string; // paragraphs, split on blank lines
  startsAt: string; // ISO
  endsAt?: string; // ISO
  timezone?: string; // IANA zone the times are shown in, e.g. America/Chicago
  online: boolean;
  venue?: string; // place name
  address?: string; // shown to signed-in members only
  city: string;
  region: string;
  country: string;
  link?: string; // tickets or more info, https only
  price: string; // free text for now ("Free", "$25 at the door"); paid listings come later
  featured: boolean; // pinned to the top and highlighted
  status: EventStatus;
  /** A regional group's event: only that group's approved members see it. */
  groupId?: string;
  /** The group moderator (member id) who posted it, when not posted in Owner Admin. */
  postedBy?: string;
  createdAt: string;
  updatedAt: string;
}
// ---------------- Site news ----------------
// Short posts on the member home page: site news, a reminder, or a word about a sister site.
// Members only, never on the public site. Each post can be aimed at some members only.
export type NewsStatus = 'draft' | 'published';
/** Who sees a post. Every part left empty means everyone; parts that are set must all match. */
export interface NewsAudience {
  genders?: Gender[];
  countries?: string[]; // ISO codes
  regions?: string[]; // states or regions as members' profiles hold them, e.g. TX, CO
  /** Within this many miles of a US ZIP code (its centre is looked up when the post is saved). */
  near?: { postal: string; miles: number; lat: number; lng: number; label: string };
  ageMin?: number;
  ageMax?: number;
  tiers?: Tier[];
}
export interface NewsPost {
  id: string;
  title: string;
  body: string; // paragraphs, split on blank lines
  link?: string; // https only: a page on this site, a sister site, an event
  linkLabel?: string; // the button text, e.g. "Visit DateALittle"
  pinned: boolean; // stays at the top of the list
  status: NewsStatus;
  /** Shows from this time (empty: as soon as it is published) until endsAt (empty: until unpublished). */
  startsAt?: string;
  endsAt?: string;
  audience: NewsAudience;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string; // first published; the date members see
}
/** What a member sees: no audience details, so nobody learns how they were picked. */
export type NewsItem = Pick<NewsPost, 'id' | 'title' | 'body' | 'link' | 'linkLabel' | 'pinned'> & { at: string; isNew: boolean };

/** The member's own numbers for the home page. Counts only; who it was is on Activity, by tier. */
export interface MyStats {
  days: number; // the "recent" window, e.g. 7
  views: number; // different people who looked at my profile in the window
  likes: number; // likes received in the window
  messages: number; // messages received in the window
  viewsTotal: number; // same as the Viewed tab count on Activity
  likesTotal: number; // same as the Liked you tab count on Activity
  messagesTotal: number; // messages received, all time (not the ones I deleted)
  matches: number; // mutual likes, all time
  /** Shown when the paywall is on and this member can't see who viewed or liked them: the level that can. */
  upgrade?: { tier: Tier; label: string; what: string };
}
export interface MemberHome { news: NewsItem[]; moreNews: number; stats: MyStats }

export type RsvpStatus = 'going' | 'interested' | 'cant';
export interface EventRsvp { eventId: string; memberId: string; status: RsvpStatus; at: string }
export interface EventView extends SiteEvent {
  /** The group's name, for a group event. */
  groupName?: string;
  past: boolean;
  goingCount: number;
  interestedCount: number;
  myRsvp: RsvpStatus | null;
  /** The street address is only sent to members who said they're going (and to whoever posted it and the group's organizer and moderators). */
  addressHidden: boolean;
  /** Single event: a link to this event's calendar file (.ics) for Apple Calendar. */
  calendarFileUrl?: string;
  /** Members going who chose to show events on their profile. Others are only counted. */
  attendees: { id: string; displayName: string; mainPhoto?: PhotoView }[];
}
// ---------------- Regional groups ----------------
// A regional community inside a site, such as "DFW Friends" on AfterH. Anyone can find a group by
// region on the public site, but who is in it is never public. Members ask to join and a moderator
// approves. Events and announcements are free; the group chat is a Paid/VIP feature (see GroupSettings).
export interface Group {
  id: string;
  slug: string; // public page: /groups/{slug}
  name: string;
  area: string; // the area served, e.g. "Dallas-Fort Worth and North Texas"
  city: string;
  region: string;
  country: string;
  /** The main city's coordinates, looked up when the group is saved: the center of its area. */
  lat?: number;
  lng?: number;
  /** How far from the main city counts as the group's area, in miles (GROUP_DEFAULT_RADIUS_MILES when unset). */
  radiusMiles?: number;
  summary: string; // one line for cards
  description: string; // paragraphs, split on blank lines
  meets?: string; // e.g. "About twice a month"
  website?: string; // the group's own site, https only
  questions: string[]; // asked when someone requests to join (up to 3)
  /** The group's color, one of GROUP_COLORS. Shown on its card and page. */
  color?: string;
  /** The group's logo in photo storage: a PNG, at most 512 px on its longest side. */
  logoKey?: string;
  /** The logo's width divided by its height: wide images show as a banner. */
  logoAspect?: number;
  /** Listed in the public groups directory with its own page. Off: members of the site can still find it. */
  publicPage: boolean;
  status: 'active' | 'hidden';
  createdAt: string;
  updatedAt: string;
}
/** One profile location change: where they were before, and when they changed it. */
export interface PlaceChange { at: string; city: string; region: string; country: string; lat: number; lng: number }
export type GroupRole = 'member' | 'moderator' | 'owner';
/** Colors an organizer can pick for their group. Dark enough for white text on top. */
/** US states (plus DC) and Canadian provinces and territories, for event and group location pickers. */
export const STATES_PROVINCES: { code: string; name: string; country: 'US' | 'CA' }[] = [
  ...([['AL','Alabama'],['AK','Alaska'],['AZ','Arizona'],['AR','Arkansas'],['CA','California'],['CO','Colorado'],['CT','Connecticut'],['DE','Delaware'],['DC','District of Columbia'],['FL','Florida'],['GA','Georgia'],['HI','Hawaii'],['ID','Idaho'],['IL','Illinois'],['IN','Indiana'],['IA','Iowa'],['KS','Kansas'],['KY','Kentucky'],['LA','Louisiana'],['ME','Maine'],['MD','Maryland'],['MA','Massachusetts'],['MI','Michigan'],['MN','Minnesota'],['MS','Mississippi'],['MO','Missouri'],['MT','Montana'],['NE','Nebraska'],['NV','Nevada'],['NH','New Hampshire'],['NJ','New Jersey'],['NM','New Mexico'],['NY','New York'],['NC','North Carolina'],['ND','North Dakota'],['OH','Ohio'],['OK','Oklahoma'],['OR','Oregon'],['PA','Pennsylvania'],['PR','Puerto Rico'],['RI','Rhode Island'],['SC','South Carolina'],['SD','South Dakota'],['TN','Tennessee'],['TX','Texas'],['UT','Utah'],['VT','Vermont'],['VA','Virginia'],['WA','Washington'],['WV','West Virginia'],['WI','Wisconsin'],['WY','Wyoming']] as const)
    .map(([code, name]) => ({ code, name, country: 'US' as const })),
  ...([['AB','Alberta'],['BC','British Columbia'],['MB','Manitoba'],['NB','New Brunswick'],['NL','Newfoundland and Labrador'],['NS','Nova Scotia'],['NT','Northwest Territories'],['NU','Nunavut'],['ON','Ontario'],['PE','Prince Edward Island'],['QC','Quebec'],['SK','Saskatchewan'],['YT','Yukon']] as const)
    .map(([code, name]) => ({ code, name, country: 'CA' as const })),
];
/** Group logos: what the organizer is told to upload, and the size we keep. */
export const GROUP_LOGO = { recommended: 600, minimum: 128, stored: 1200, note: 'Best: a square logo at least 600 × 600 pixels, PNG or JPG, on a plain white or transparent background. A wide image (like a skyline photo, at least 1200 × 400) shows as a banner across the top of the group page. We resize it for the web and can clear a plain background for you.' };
export const GROUP_COLORS: { value: string; label: string }[] = [
  { value: '#22655F', label: 'Teal' }, { value: '#2D5E8C', label: 'Blue' }, { value: '#5B4B8A', label: 'Purple' },
  { value: '#9A3B5A', label: 'Rose' }, { value: '#A4512A', label: 'Rust' }, { value: '#3F6B35', label: 'Green' }, { value: '#3E4A52', label: 'Slate' },
];
/** What the organizer and moderators can change on their group's page. Only the organizer can rename it. */
/** Owner Admin's view of a group post. */
export interface AdminGroupPost {
  id: string; kind: 'chat' | 'announcement'; body: string; at: string; memberId: string; displayName: string; role: GroupRole | null;
  /** Hidden from the group by the chat rules: why. */
  hiddenReasons?: string[];
}
export interface GroupPagePatch { name?: string; summary?: string; description?: string; meets?: string; website?: string; questions?: string[]; color?: string }
export type GroupMemberStatus = 'pending' | 'approved' | 'declined';
export interface GroupMembership {
  groupId: string;
  memberId: string;
  role: GroupRole;
  status: GroupMemberStatus;
  answers: string[];
  at: string; // asked, or added
  decidedAt?: string;
  decidedBy?: string; // member id of the moderator, or "admin:{id}"
  /** Moderators and organizers: when they got the role, and their last moderation action (requests, posts, events, removals). */
  modSince?: string;
  modActiveAt?: string;
  /** Set when a quiet moderator was stepped down to member automatically. */
  steppedDownAt?: string;
}
export interface GroupPost {
  id: string;
  groupId: string;
  memberId: string;
  kind: 'chat' | 'announcement';
  body: string;
  at: string;
  removedAt?: string;
  removedBy?: string;
  /** Chat posts that broke the rules (chat-check.ts): saved but never shown to the group. reasons are the labels. */
  hidden?: { reasons: string[]; codes: string[] };
  /** An admin looked at a hidden post and let it show after all. */
  restoredAt?: string;
  restoredBy?: string;
}
/** A hidden group chat post, for the admin's Chat review and the organizer's Manage group page. */
export interface HiddenChatPost {
  id: string; groupId: string; groupName: string; memberId: string; displayName: string; body: string; at: string; reasons: string[];
  /** Shown to the group after all (admin), or taken down. */
  restoredAt?: string; removedAt?: string;
  /** Organizer's Manage page: the author's role in the group now (null = no longer in it). */
  authorRole?: GroupRole | null;
}
export interface GroupSummary {
  id: string;
  slug: string;
  name: string;
  area: string;
  city: string;
  region: string;
  country: string;
  summary: string;
  meets?: string;
  color?: string;
  /** Short-lived link to the group's logo, when it has one. */
  logoUrl?: string;
  /** Width / height of the logo, when known. */
  logoAspect?: number;
  myStatus: GroupMemberStatus | null;
  myRole: GroupRole | null;
  nextEvent?: { id: string; title: string; startsAt: string; timezone?: string };
}
export interface GroupChatAccess {
  allowed: boolean;
  /** Why not, in a sentence, when not allowed. */
  reason?: string;
  /** The tier label to upgrade to, when that would allow it. */
  upgradeTo?: string;
  /** This member may include contact details in chat posts. */
  contactAllowed: boolean;
  /** Chat is paused for this member until then, after repeated attempts to post contact details. */
  pausedUntil?: string;
  /** Contact-detail attempts in the last 30 days (3 pauses chat for 7 days). */
  strikes: number;
}
export interface GroupPostView {
  id: string;
  kind: 'chat' | 'announcement';
  body: string;
  at: string;
  mine: boolean;
  author: { id: string; displayName: string; mainPhoto?: PhotoView; role: GroupRole | null };
}
export interface GroupView extends GroupSummary {
  description: string;
  website?: string;
  questions: string[];
  /** Approved members only: the group's events. */
  events: EventView[];
  /** Approved members only. */
  announcements: GroupPostView[];
  chat: GroupChatAccess;
  /** Posts in the chat over the last 7 days, shown to members who can't open the chat. */
  chatRecent: number;
  isModerator: boolean;
  /** Moderators: join requests waiting. */
  pendingRequests: number;
  /** When a declined request can be sent again. */
  retryAfter?: string;
  /** Moderators who have been quiet for a while: the day they go back to being members unless they moderate. */
  modStepDownAt?: string;
}
export interface GroupChat { access: GroupChatAccess; posts: GroupPostView[] }
export interface GroupJoinRequest {
  memberId: string;
  displayName: string;
  mainPhoto?: PhotoView;
  age: number;
  city: string;
  answers: { question: string; answer: string }[];
  at: string;
  /** They hid their profile from Groups: they won't see the group until they turn Groups back on. */
  hiddenFromGroups?: boolean;
  /** Coarse vetting hints for the organizer (group-vetting.ts): area, sign-in country/state, VPN, new account... */
  vetting: VetFlag[];
}
export interface GroupRosterRow { memberId: string; displayName: string; mainPhoto?: PhotoView; role: GroupRole; since: string; /** Moderators and organizers: days since their last moderation action. */ quietDays?: number; /** They hid their profile from Groups (only moderators and admins see this row then). */ hiddenFromGroups?: boolean }
/** The public page: never who is in the group. */
export interface PublicGroup {
  slug: string;
  name: string;
  area: string;
  city: string;
  region: string;
  country: string;
  summary: string;
  description: string;
  meets?: string;
  website?: string;
  logoUrl?: string;
  logoAspect?: number;
  updatedAt: string;
}
export interface AdminGroupRow extends Group {
  logoUrl?: string; // logoAspect comes from Group
  members: number;
  pending: number;
  moderators: { memberId: string; displayName: string; role: GroupRole; quietDays: number }[];
}

/** On a profile, when the member chose to show their events. */
export interface ProfileEvent { id: string; title: string; startsAt: string; city: string; online: boolean; past: boolean }

export interface ContentPage {
  slug: string;
  kind: 'page' | 'article';
  title: string;
  summary: string;
  body: string; // markdown-ish plain text, paragraphs split on blank lines
  /** Guides: the topic. Search landing pages: the short link label used in the footer. */
  category?: string;
  seoTitle?: string;
  seoDescription?: string;
  published: boolean;
  /** landing = a search landing page, linked from the home page and the footer's search links.
   *  local = a state or city page, linked from the "near me" hub and from each other. */
  placement: 'footer' | 'guides' | 'landing' | 'local' | 'none';
  /** Keep this page out of search engines (noindex, left out of the sitemap), e.g. a local page still too thin. */
  noindex?: boolean;
  updatedAt: string;
  /** Date (YYYY-MM-DD) the facts were last checked. Shown as "Last reviewed" on articles. */
  reviewedAt?: string;
  /** Box shown above the article: 'medical' = not medical advice, 'products' = we are not paid by these sellers. */
  notice?: 'medical' | 'products';
  /** Where the facts come from, listed under the article. */
  sources?: { title: string; url: string }[];
  /** Slugs of articles to suggest at the end. Same-category articles fill the rest. */
  related?: string[];
}

export interface VerificationChallenge {
  id: string;
  channel: 'email' | 'phone';
  targetHash: string;
  targetEnc: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  consumed: boolean;
}

// ---------- Views returned to clients ----------

export interface PhotoView {
  id: string;
  kind: PhotoKind;
  rating: PhotoRating;
  status: ReviewStatus;
  url?: string;
  tone?: [string, string];
  /** Set when the image is withheld. app_safe: a private suggestive/nude photo in the phone apps (never sent there). */
  placeholder?: 'locked' | 'app_safe' | 'filtered';
  /** A suggestive or nude private photo shown blurred: url is only a tiny blurred copy. Tap → revealPhoto. */
  blurred?: boolean;
  /** Admin profile on DateALittle only: WhatBox AI's little-person look for this photo. */
  aiStature?: StatureLook;
}

export interface MemberCard {
  id: string;
  displayName: string;
  age: number;
  city: string;
  region: string;
  /** ISO two-letter code. */
  country: string;
  /** Ready to show: "Bushnell, FL, USA". See placeLabel. */
  place: string;
  miles: number | null;
  online: boolean;
  photoCount: number;
  mainPhoto?: PhotoView;
  headline: string;
  likedByMe: boolean;
  isNew: boolean; // joined recently
  vip: boolean; // on the VIP tier: marked so they stand out in Browse
  /** Proved who they are with a photo ID and a selfie (only on sites that offer it). */
  idVerified: boolean;
  /** Set on couples: e.g. { mix: 'mf', ages: [38, 35] }. age is the first person's. */
  couple?: { mix: CoupleMix; genders: [Gender, Gender]; ages: [number, number] };
}

export interface StrictPrefs { seeking: boolean; age: boolean; distance: boolean }
export const DEFAULT_STRICT: StrictPrefs = { seeking: true, age: false, distance: false };

export interface DiscoverCard extends MemberCard {
  /** Set when this person is outside a "preferred" limit, e.g. "Outside your age range". */
  stretch?: string;
  summary: string; // first lines of "about me"
  /** About me is in a language the viewer doesn't read (this one): the card offers "See translation". */
  aboutLang?: string;
  facts: string[]; // e.g. "5′ 6″ (168 cm)", "Long-term"
  interests: string[];
  publicPhotos: PhotoView[]; // up to 3 more photos to tap through
  vipLikedMe: boolean; // priority likes are visible on every tier
  score: number;
}

export interface HiddenPrefs { seeking?: boolean; ages?: boolean }

export interface MemberProfile extends MemberCard {
  about: string;
  /** About me is written in a language the viewer doesn't read (this one), so they're offered "See translation". */
  aboutLang?: string;
  gender: Gender;
  /** Left out when the member keeps who they're looking for private. */
  seeking?: Gender[];
  seekingCouples?: CoupleMix[];
  /** Couples: each partner's own details (height, body type...). Shared details stay in details. */
  people?: PersonView[];
  /** Left out when the member keeps their age range private. */
  ageMin?: number;
  ageMax?: number;
  /** Set only on your own preview ("view as others see me"). */
  preview?: boolean;
  /** Events they're going to or went to. Only when they chose to show them. */
  events?: ProfileEvent[];
  // No join date or last-active date here: members never see them. Admins get them on AdminMemberProfile.
  details: ProfileDetail[];
  /** Red notices for viewers, e.g. a member who marked "Other" as their status. */
  cautions: string[];
  interests: string[];
  publicPhotos: PhotoView[];
  privatePhotos: PhotoView[];
  privatePhotoCount: number;
  privateAccess: AccessStatus | 'none';
  publicPhotosLocked: number; // gallery photos hidden by my tier
  canRequestPrivate: boolean;
  upgradeHint?: string;
  tier: Tier; // their tier, shown as a VIP badge
  /** Confirmed an email or phone number (every member). See idVerified for the ID badge. */
  verified: boolean;
  blockedByMe: boolean;
  favoritedByMe: boolean;
  canMessage: boolean;
  messageLockReason?: string;
  /** How they reach out ("Selective", "Casts a wide net"...). Only for other members, never on their own
   *  profile or preview, and only when the site turns it on and there is enough recent activity. */
  reachStyle?: ReachStyle;
}

export interface CheckoutStart { checkoutUrl: string; subscriptionId: string }

export interface MyProfile {
  member: Omit<Member, 'emailHash' | 'emailEnc' | 'phoneHash' | 'phoneEnc' | 'network' | 'risk' | 'idCheck' | 'watch'> & { contact: string; unitsResolved: Units };
  perms: TierPerms; // what I can do right now (full access while the paywall is off)
  paywallEnabled: boolean;
  subscription?: { tier: 'paid' | 'vip'; status: SubscriptionStatus; currentPeriodEnd?: string; provider: string };
  photos: PhotoView[];
  limits: { main: number; public: number; private: number };
  /** How finished the profile is (home page tile), and required questions still unanswered (asked at sign-in). */
  completion: import('./completion').ProfileCompletion;
  /** "Get ID verified" in Settings. Absent when the site doesn't offer it. */
  idCheck?: IdCheckView;
  /** Replies from the site's team to my feedback that I haven't opened yet. */
  feedbackReplies?: number;
}

export interface ConversationSummary {
  other: MemberCard;
  last: { body: string; at: string; fromMe: boolean; sealed: boolean };
  unread: number;
  fromVip: boolean; // they're VIP, so I can always read and reply
}

export interface MessageView {
  id: string;
  fromMe: boolean;
  body: string; // contact info masked unless both opted in
  at: string;
  readAt?: string;
  held: boolean; // only the sender sees held messages, with a note
  sealed: boolean; // my tier can't read it yet
  fromVip: boolean;
  notice?: string;
  /** Written in a language I don't read (this one): offer "See translation". */
  lang?: string;
}

export interface ConversationView {
  other: MemberCard;
  messages: MessageView[];
  contactShared: { me: boolean; them: boolean };
  canSend: boolean;
  lockReason?: string;
  otherTier: Tier;
  sealedCount: number;
}

export interface ActivityPerson extends MemberCard {
  at: string;
  vip: boolean; // sent a priority (VIP) like
  fitsMe: boolean; // matches my age range, who I'm looking for and distance
  serious: boolean; // verified, has a main photo, wrote a real "about me"
  likedBack: boolean;
}

export type ActivityKind = 'likes' | 'views' | 'mine' | 'favorites';
export interface ActivityList {
  kind: ActivityKind;
  total: number;
  vipCount: number;
  hidden: number; // people my tier can't see yet (shown as a count)
  locked: boolean; // hidden > 0
  people: ActivityPerson[];
  upgradeLabel: string;
}

// Real-time events. Content-free on purpose: they say something happened, never what.
export type MemberEvent =
  | { type: 'message'; fromId: string }
  | { type: 'contact'; fromId: string; shared: boolean } // they started or stopped sharing contact info with me
  | { type: 'like'; fromId: string; vip: boolean }
  | { type: 'match'; otherId: string }
  | { type: 'access'; otherId: string; status: 'requested' | 'granted' }
  | { type: 'photo'; photoId: string; status: 'approved' | 'rejected' };

/** Which events reach a member's phone as push notifications. The in-app feed always shows everything. */
export interface NotifyPrefs { messages: boolean; matches: boolean; likes: boolean; photos: boolean; access: boolean }
export const DEFAULT_NOTIFY: NotifyPrefs = { messages: true, matches: true, likes: false, photos: true, access: true };
export function wantsPush(prefs: Partial<NotifyPrefs> | undefined, ev: MemberEvent): boolean {
  const p = { ...DEFAULT_NOTIFY, ...prefs };
  switch (ev.type) {
    case 'message': return p.messages;
    case 'contact': return false; // only refreshes an open conversation
    case 'match': return p.matches;
    case 'like': return p.likes;
    case 'photo': return p.photos;
    case 'access': return p.access;
  }
}

export interface PushToken { memberId: string; token: string; platform: 'ios' | 'android' | 'web'; at: string }

export interface PublicSite {
  id: string;
  slug: string;
  name: string;
  /** The public website's address, e.g. "afterh.com" (the phone apps open its Report content form). */
  webAddress?: string;
  tagline: string;
  audience: string;
  theme: SiteTheme;
  mode: SiteMode;
  fields: ProfileFieldDef[];
  membership: MembershipSettings;
  billingDescriptor: string;
  explicitPhotosAllowed: boolean;
  publicTeasers: boolean;
  units: Units;
  /** Niche sites: Browse shows this checkbox to include members outside the niche. */
  nicheIncludeLabel?: string;
  /** Couple profiles are on: sign-up asks single or couple, Browse can filter couples. */
  couples: boolean;
  /** Regional groups are on. */
  groups: boolean;
  /** Members can hide their profile from Dating and/or Groups. */
  hideOptions: boolean;
  /** ID verified badges are on; browseFilter: Browse can show only ID-verified members. */
  idVerification?: { browseFilter: boolean };
  /** Present only when the owner turned Google tags on. restricted: sensitive site, no ad personalization or Google signals. */
  googleTags?: { ga4Id?: string; adsId?: string; adsJoinLabel?: string; restricted: boolean };
  /** Present only when the owner turned the Meta Pixel on. restricted: sensitive/niche/adult site, PageView and Join-click Lead only.
   *  serverSignups: WhatBox's server counts sign-ups with no personal details, so the member app loads no Pixel. */
  metaPixel?: { pixelId: string; restricted: boolean; serverSignups?: boolean };
  /** Present only when the owner turned the Reddit Pixel on: PageVisit and Join-click Lead, no personal details. */
  redditPixel?: { pixelId: string; serverSignups?: boolean };
  /** auto: the cookie popup is off and the tags above load without asking. Unset: visitors choose first. */
  cookieConsent?: 'auto';
  /** Sign-in options besides the emailed code. Passkeys need server support (not in the preview).
   *  phone: text-message codes, offered only once an SMS number is set for the site. */
  signIn?: { password: boolean; passkeys: boolean; phone?: boolean };
  /** The uploaded logo and icons. Files are at /v1/brand/<slug>/<file> on the API and /brand/<file> on the public site. */
  brand: PublicBrand;
  /** Holidays this site celebrates inside the member app (holidays.ts); empty when turned off. */
  holidays?: HolidayCode[];
  /** St. Patrick's Day may show a leprechaun here (never on a dwarfism site). */
  leprechaun?: boolean;
}

export interface SearchFilters {
  seeking?: Gender[];
  /** Couple sites: couples to include. Defaults to the member's own choice (with seeking). */
  seekingCouples?: CoupleMix[];
  ageMin?: number;
  ageMax?: number;
  withinMiles?: number | null;
  withPhoto?: boolean;
  onlineNow?: boolean;
  /** Only members who verified their ID (sites that offer it). */
  idVerified?: boolean;
  /** Niche sites: also show members outside the niche. Defaults to the member's showEveryone choice. */
  everyone?: boolean;
  fields?: Record<string, string[]>; // field key -> any of these values
  /** Default 'recent' (last active first). Ordering only: no timestamps are sent to members. */
  sort?: 'best' | 'recent' | 'newest' | 'closest';
  page?: number;
  pageSize?: number;
}

export interface SearchResult {
  total: number;
  page: number;
  pageSize: number;
  people: MemberCard[];
}

export interface SiteStats {
  members: number;
  activeToday: number;
  newThisWeek: number;
  paid: number; // members on Paid or VIP
  messagesToday: number;
  openModeration: number;
  /** Member feedback waiting for the team's answer. */
  openFeedback?: number;
}

// ---------- Admin dashboard (KPIs) ----------

export interface DayCount { day: string; n: number } // day is YYYY-MM-DD in UTC
export interface TrafficDay { day: string; views: number; visitors: number; visits: number }

/** One public page view, already cleaned up. visitor is a salted hash that changes every day. */
export interface TrafficHit { day: string; at: string; path: string; refHost: string; visitor: string }

/** Raw daily counts from one site's own database. The service fills gaps and adds totals. */
export interface SiteKpiRaw {
  members: number;
  signups: DayCount[]; // new accounts made on this platform (imported members are left out)
  signupsCompleted: DayCount[]; // of those, the ones who finished their profile, by the day they joined
  imported: { total: number; returned: number; days: DayCount[] }; // by import day; returned = signed in since
  active: { day: number; week: number; month: number; period: number }; // members seen in the last 1 / 7 / 30 days, and since the first day shown
  activeDaily: DayCount[];
  signIns: DayCount[];
  messages: DayCount[];
  photos: DayCount[];
  moderationAdded: DayCount[];
  moderationWaiting: number;
  moderationWaitingPhotos?: number; // photos among them (Photos first in Moderation)
  traffic: TrafficDay[];
  topPages: { path: string; views: number }[];
  referrers: { host: string; views: number }[];
}

export type KpiMetric = 'views' | 'visitors' | 'visits' | 'signups' | 'signIns' | 'active' | 'messages' | 'photos' | 'moderation';
export interface KpiDay { day: string; views: number; visitors: number; visits: number; signups: number; signIns: number; active: number; messages: number; photos: number; moderation: number }

export interface SiteDashboard {
  siteId: string;
  name: string;
  slug: string;
  mode: SiteMode;
  days: number;
  from: string; // first day shown
  to: string; // today (UTC)
  series: KpiDay[];
  totals: Record<KpiMetric, { now: number; before: number }>; // this period vs the one before it
  members: number;
  active: { day: number; week: number; month: number; period: number }; // period: since the first day of the chosen range
  signupsCompleted: number;
  imported: { total: number; returned: number; days: DayCount[] };
  moderationWaiting: number;
  moderationWaitingPhotos?: number; // photos among them (Photos first in Moderation)
  topPages: { path: string; views: number }[];
  referrers: { host: string; views: number }[];
  trafficSince?: string; // first day with any page views counted
  error?: string; // the site's database could not be read
}

/** What one site's database returns for a drill-down. The service adds names and photos. */
export interface KpiDetailRaw {
  total: number; // all matching rows, even past the limit
  people?: { id: string; at: string; n: number }[]; // member, latest time in the range, how many days / sign-ins
  messagePairs?: { fromId: string; toId: string; n: number; held: number; flagged: number; lastAt: string }[];
  photos?: Photo[];
  moderation?: ModerationItem[];
  traffic?: { views: number; visitors: number; visits: number; pages: { path: string; views: number }[]; referrers: { host: string; views: number }[] };
}

export interface KpiDetailPerson {
  id: string; displayName: string; age: number; city: string; status: MemberStatus; tier: Tier;
  createdAt: string; lastActiveAt: string; profileComplete: boolean; imported: boolean;
  at: string; // when, within the range (joined, last active, last sign-in)
  n: number; // days active or sign-ins in the range (1 for sign-ups)
  /** Their sign-in email (or phone), masked like j•••@gmail.com, so rows with no name or photo can be told apart. */
  contact?: string;
  photo?: PhotoView;
  /** Where they came from when they signed up ("Unknown" for older accounts). */
  source?: SignupSourceView;
}

/** The rows behind one dashboard number, for one day or the whole period. Admin only, one site. */
export interface KpiDetail {
  metric: KpiMetric;
  from: string; // first day, YYYY-MM-DD (Central time, see REPORT_TIME_ZONE)
  to: string; // last day, inclusive
  total: number;
  shown: number;
  note?: string;
  people?: KpiDetailPerson[];
  messages?: { fromId: string; fromName: string; toId: string; toName: string; n: number; held: number; flagged: number; lastAt: string }[];
  photos?: { memberId: string; memberName: string; createdAt: string; photo: PhotoView }[];
  moderation?: { id: string; kind: ModerationKind; summary: string; reasons: string[]; status: ReviewStatus; createdAt: string; memberId: string; memberName: string }[];
  traffic?: KpiDetailRaw['traffic'];
}

export interface NetworkDashboard {
  days: number;
  from: string;
  to: string;
  series: KpiDay[];
  totals: Record<KpiMetric, { now: number; before: number }>;
  members: number;
  active: { day: number; week: number; month: number; period: number }; // period: since the first day of the chosen range
  moderationWaiting: number;
  moderationWaitingPhotos?: number; // photos among them (Photos first in Moderation)
  sites: SiteDashboard[];
}

export interface AdminMemberRow {
  /** The member's own Dating / Groups switches (visibility.ts). */
  hiddenFromDating?: boolean;
  hiddenFromGroups?: boolean;
  id: string;
  displayName: string;
  age: number;
  city: string;
  status: MemberStatus;
  deletedAt?: string;
  deletedReason?: DeletedReason;
  purgeAt?: string; // when a deleted account is erased for good
  emailBounced?: boolean;
  optedOut?: boolean;
  /** Brought over from an old site. */
  imported?: boolean;
  /** Where they came from when they signed up ("Unknown" for older accounts). */
  source?: SignupSourceView;
  /** Imported and hasn't signed in since: when they come off the site unless they do. */
  removeAt?: string;
  tier: Tier;
  createdAt: string;
  lastActiveAt: string;
  photoCount: number;
  reports: number;
  /** Hints from where they sign in (country mismatch, Tor, VPN or hosting). For review, never automatic. */
  flags: RiskFlag[];
  /** Why they are suspended, when they are. */
  suspension?: Suspension;
  /** An admin is watching this account. */
  watch?: MemberWatch;
}

/** Admin Members filter: a status, 'notback' for imported members who haven't signed in since the import,
 *  or 'watched' for accounts an admin is keeping an eye on. */
export type AdminMemberFilter = MemberStatus | 'notback' | 'watched';
/** Imported members and the relaunch come-back window (admin Members tab). */
export interface ImportedComeback {
  /** When the relaunch email started going out; the countdown starts then. Missing: no email has gone out yet. */
  startedAt?: string;
  /** Imported members who haven't signed in by then come off the site (soft-deleted, so signing in still brings them back). */
  deadline?: string;
  /** Imported, active, and not signed in since the import. */
  waiting: number;
  /** Imported members who have signed in on the new site. */
  cameBack: number;
  /** Taken off the site because they didn't come back (erased for good 6 months later). */
  removed: number;
}

export interface AdminMemberProfile {
  /** Platform Admin only: the full sign-in email/phone can be shown on request (audited). */
  canShowContact?: boolean;
  /** Platform Admin only: network and browser seen at sign-up and at sign-in attempts while suspended. */
  deviceLog?: { at: string; event: 'signup' | 'suspended_signin'; ip?: string; userAgent?: string; country?: string }[];
  /** Where they came from when they signed up ("Unknown" for older accounts). */
  source?: SignupSourceView;
  /** The member's own switches (visibility.ts), shown only while the site offers them. */
  hiddenFromDating?: boolean;
  hiddenFromGroups?: boolean;
  /** Niche sites: hidden from Browse/Discover with first messages held while a gawker/fetish review waits. */
  limited?: boolean;
  /** Exactly what other members see (approved photos only, private photos locked). */
  profile: MemberProfile;
  /** Every photo the member has, with its review status, for the admin. */
  photos: PhotoView[];
  status: MemberStatus;
  deletedAt?: string;
  deletedReason?: DeletedReason;
  purgeAt?: string;
  emailBounced?: boolean;
  optedOut?: boolean;
  profileComplete: boolean;
  createdAt: string;
  lastActiveAt: string;
  imported: boolean;
  /** Niche review flags (answers that don't add up, fetish or "third" wording). Empty on non-niche sites. */
  nicheFlags: { code: string; reason: string; signals: string[] }[];
  /** Every profile answer, including ones not shown on the profile (hidden: true), e.g. type of dwarfism or disability categories. */
  answers: { key: string; label: string; value: string; hidden: boolean; lang?: string }[];
  /** About me is not in English (this language): offer "See translation". */
  aboutLang?: string;
  /** Reports other members made about this person, newest first. */
  reports: { count: number; recent: { reason: string; at: string; reporterName: string; about?: 'message' | 'photo' }[] };
  /** Blurred suggestive/nude private photos opened on purpose: ones they opened, and ones of theirs others opened. Newest first. */
  photoOpens: { opened: boolean; otherId: string; otherName: string; rating: PhotoRating; at: string }[];
  /** When they turned off blurring of suggestive and nude private photos (still off). */
  unblurredAt?: string;
  /** Set once their contacts were sent a safety notice. */
  safetyNoticeAt?: string;
  /** Why they are suspended, when they are (the high-risk country rule or an admin). */
  suspension?: Suspension;
  /** An admin is watching this account (gut feeling it's fake). */
  watch?: MemberWatch;
  /** High-risk countries an admin allowed for this member. */
  allowCountries?: string[];
  flags: RiskFlag[];
  /** Where they sign in from, by country and network type (derived; the IP is never kept). */
  network?: { countries: { code: string; name: string; count: number; lastAt: string }[]; hosting?: { org: string; lastAt: string }; torAt?: string };
  /** The profile country, for comparing with the sign-in countries. */
  country?: string;
  /** Admin only, so an admin can correct it. Members never see each other's birth year. */
  birthYear?: number;
  /** ID check result, when the site offers it and the member started one. */
  /** Reach-out style with the counts behind it (admins only; members see just the label). */
  reach?: { style?: ReachStyle; stats: ReachStats; enabled: boolean };
  idCheck?: { status: IdCheck['status']; verified: boolean; startedAt: string; decidedAt?: string; triesLeft: number; ageGap?: number; sameIdAs?: { id: string; displayName: string }[]; revokedAt?: string; erased: boolean };
}

/** A request to remove content, from the public "Report content" form. */
export interface TakedownRequest {
  name: string; contactEnc: string; contactMasked: string; where: string; details: string; aboutMe: boolean;
  /** Why it looks like a bot filled the form (random letters...). Still queued; a person decides. */
  spam?: string[];
}
export interface TakedownInput {
  name?: string; contact: string; where?: string; details: string; aboutMe?: boolean;
  /** Hidden "website" field people never see. Bots fill it, and those requests are dropped. */
  honeypot?: string;
  /** How long the form was open before sending, in ms. Under 3 seconds is a bot. */
  elapsedMs?: number;
}
/** A member a removal request seems to be about, with their photos, so the admin sees what is claimed. */
export interface TakedownMatch {
  memberId: string;
  memberName: string;
  /** How it was found: "profile link", "photo link" or "display name". */
  matchedBy: string;
  status: MemberStatus;
  /** Every photo, public and private, removed ones included (status 'rejected'). */
  photos: PhotoView[];
  /** Photo ids the request linked to directly, shown first and outlined. */
  linkedPhotoIds: string[];
}

export interface ModerationView extends ModerationItem {
  memberName: string;
  /** takedown items: the requester's contact address, decrypted for the admin who will reply. */
  takedownContact?: string;
  /** takedown items: the members (and their photos) the request names or links to. */
  takedownMatches?: TakedownMatch[];
  photo?: PhotoView;
  /** photo items: the photo no longer exists (the member deleted it), so there is nothing to review. */
  photoGone?: boolean;
  messageBody?: string;
  /** Profile items: the member's whole About me as it is now (the summary is cut at 280 characters). */
  profileText?: string;
  /** Profile items: where the contact check finds contact details in profileText today. */
  contactMatches?: { start: number; end: number; kind: 'email' | 'url' | 'phone' | 'handle'; scattered?: boolean }[];
  /** Risk items: today's hints for the member (they can change after the item was raised). */
  flags?: RiskFlag[];
  /** Every item: how risky it is (moderation-level.ts), for sorting the queue. */
  level: 'high' | 'medium' | 'low';
  /** The member is on the watch list: shown on the item so the admin looks closer. */
  watch?: MemberWatch;
  /** chat items: the hidden posts this item is about, newest first. */
  chatPosts?: HiddenChatPost[];
  /** chat items: every group the member is in or asked to join, for "Remove from group". */
  chatGroups?: { groupId: string; name: string; role: GroupRole; status: GroupMemberStatus }[];
  /** chat items: hidden posts in all, ever, and when their group chat pause ends (if paused). */
  chatHiddenTotal?: number;
  chatPausedUntil?: string;
}

/** approve/reject as before; redact removes only the contact details; edit saves the admin's corrected text. */
/** chat items: group_remove takes the member out of one group (text = group id, or 'all'); chat_pause pauses their group
 *  chat (text = days); chat_restore shows a hidden post after all (text = post id). */
export type ModerationDecision = 'approve' | 'reject' | 'redact' | 'edit' | 'remove_photo' | 'group_remove' | 'chat_pause' | 'chat_restore';

/** Why an admin suspended someone. Scam and safety suggest telling their contacts. */
export type SuspendReason = 'scam' | 'safety' | 'other';

export interface SuspendResult { ok: boolean; notified: number; noEmail: number }

/** One conversation of a member, for the admin message review (read-only). */
export interface AdminConversationRow {
  otherId: string; otherName: string; sent: number; received: number; held: number; flagged: number; lastAt: string;
  /** This member deleted the whole conversation from their inbox. */
  deleted?: boolean;
}
/** One like a member sent, for the admin. likedBack: the other person liked them first. */
export interface AdminLikeRow {
  otherId: string; otherName: string; otherGender?: Gender; at: string; mutual?: boolean; likedBack?: boolean;
}
export interface AdminMessageRow {
  id: string; fromId: string; body: string; at: string; flags: MessageFlag[]; held: boolean; readAt?: string;
  /** Ids of the members who deleted it from their own inbox. */
  deletedBy?: string[];
  /** Not in English (this language): the admin is offered "See translation". */
  lang?: string;
}

/** What to translate: a profile's About me or answer ('about', a field key, or 'partner.<key>' on couple
 *  profiles), or a message. The server looks the text up itself, so only text the reader may see is translated. */
export type TranslateRef = { memberId: string; field: string } | { messageId: string };
/** A translation for one reader. The stored text never changes. */
export interface Translation { text: string; from: string; fromName: string; to: string; toName: string }
/** A cached translation, in the site's own database. Erased with the member who wrote the text. */
export interface CachedTranslation { id: string; memberId: string; at: string; from: string; to: string; text: string }

// ---------- Places (worldwide) ----------
export interface GeoPlace { id: string; name: string; region: string; country: string; lat: number; lng: number; postal?: string }
export interface GeoCountry { code: string; name: string; postal: boolean; units: Units }
/** Where members say they live. Precise enough for distance, never an address. */
export interface GeoProvider {
  countries(): Promise<GeoCountry[]>;
  postal(country: string, postal: string): Promise<GeoPlace | null>;
  search(country: string | undefined, q: string, limit?: number): Promise<GeoPlace[]>;
  place(id: string): Promise<GeoPlace | null>;
  nearest(lat: number, lng: number): Promise<GeoPlace | null>;
}
export interface LocationInput { country: string; postal?: string; placeId?: string; lat?: number; lng?: number }

// ---------- Announcement email (e.g. the relaunch note to members of the old site) ----------
export type CampaignStatus = 'draft' | 'sending' | 'paused' | 'done';
export interface Campaign {
  id: string;
  name: string; // for admins only
  subject: string;
  preheader: string; // the grey preview line next to the subject in most inboxes
  heading: string;
  body: string; // plain text; blank lines start new paragraphs; {name} becomes the member's display name
  buttonLabel: string; // the button signs them in on the site
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  finishedAt?: string;
  pausedReason?: string;
  queued?: number; // members it was addressed to when sending started
  /** Second relaunch email: only members with no activity since this time (when the site's first email started). */
  notBackSince?: string;
  /** Pause once after this many emails, so the delivery results can be checked before the rest go. */
  firstBatch?: number;
  firstBatchDone?: boolean;
  /** Counts when an admin last resumed, so a bounce pause looks only at what went out since. */
  resumedAt?: { out: number; bounced: number };
}
/** One member's copy of a campaign. Waiting rows go out a few at a time, within the hourly limit. */
export type MailSendStatus = 'waiting' | 'sent' | 'delivered' | 'bounced' | 'retry' | 'failed' | 'skipped';
export interface MailSend {
  campaignId: string;
  memberId: string;
  status: MailSendStatus;
  attempts: number;
  nextAt: string; // when a waiting or retry row may go out
  messageId?: string; // Azure's id, to match the delivery report
  sentAt?: string;
  detail?: string; // e.g. why it was skipped or bounced
}
export interface CampaignView extends Campaign { counts: Partial<Record<MailSendStatus, number>>; eligibleNow?: number }
