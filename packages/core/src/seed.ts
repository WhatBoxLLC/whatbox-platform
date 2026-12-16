// Placeholder seed data. No real member data is used anywhere in the prototype.
import { lookupPostal } from './geo';
import { DEFAULT_MEMBERSHIP } from './rules';
import { starterPages } from './starter-content';
import { ACCESSIBILITY_FIELD, DATEALITTLE_NICHE, DISABILITY_DETAILS_FIELD, DWARFISM_TYPE_FIELD, HFRIENDS_NICHE, STATURE_FIELD, upgradeNicheFields } from './niche';
import { DEFAULT_LICENSING, WHATBOX_ACCOUNT_ID } from './types';
import { LATER_COUPLE_SITES, lifestyleFields, upgradeCoupleSites } from './couples';
import { upgradeCommunityGroups, upgradeHideOptions, upgradeNudePrivate } from './visibility';
import { DEMO_GAMES, gamingFields } from './gaming';
import { goalField, MARITAL_KEY, maritalField, upgradeGoalField, upgradeMaritalField } from './goals';
import { FRIENDLY_420_KEY, friendly420Field, KIDS_KEY, KIDS_PLANS_KEY, currentKids, currentKidsPlans, kidsField, kidsPlansField, smokingField, upgradeKidsPlansField, upgradeLifestyleFields } from './lifestyle';
import { INCOME_KEY, INCOME_OPTIONS, incomeField, upgradeIncomeField } from './income';
import { EDUCATION_KEY, EDUCATION_LEVELS, EDUCATION_WANTED_KEY, ANY_EDUCATION, educationField, educationWantedField, upgradeEducationFields } from './education';
import { DEMO_SPANISH_ABOUT } from './language';
import { BODY_TYPE_KEY, bodyTypeField, currentBodyType, upgradeBodyTypeField } from './body';
import type {
  AdminUser, ContentPage, Gender, Member, Message, ModerationItem, Photo, PrivateAccess, ProfileFieldDef, Site,
  SiteSettings, Tier, View, Like, SiteEvent, NewsPost, EventRsvp, Group, GroupMembership, GroupPost,
} from './types';

export const DEMO_MEMBER_EMAIL = 'alex@example.com';
export const DEMO_OWNER_EMAIL = 'owner@whatbox.test';
export const DEMO_PLATFORM_EMAIL = 'admin@whatbox.test';

export const TONES: [string, string][] = [
  ['#E8D3C4', '#B98C70'], ['#CFE0DC', '#7FA39B'], ['#DDD6E8', '#9B8DB5'],
  ['#E9DEC5', '#B8A27A'], ['#D3DFEA', '#8CA3BA'], ['#E6D0D0', '#B48A8A'],
];

const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Figtree:wght@400;500;600;700&display=swap';

function settings(over: Partial<SiteSettings>): SiteSettings {
  return {
    mode: 'standard', publicTeasers: false, explicitPhotosAllowed: false, photoModeration: 'post',
    membership: JSON.parse(JSON.stringify(DEFAULT_MEMBERSHIP)),
    billingDescriptor: 'WBX MEMBERSHIP',
    messageLimits: { newConversationsPerHour: 10, messagesPerMinute: 8, duplicateRecipientThreshold: 3 },
    paymentProvider: 'paypal',
    units: 'imperial',
    discover: { newMemberDays: 14, passCooldownDays: 30 },
    ...over,
  };
}

// HFriends uses Atkinson Hyperlegible, a typeface made by the Braille Institute for low-vision readers.
const HFRIENDS_TYPE = {
  headingFont: 'Atkinson Hyperlegible', bodyFont: 'Atkinson Hyperlegible',
  fontsHref: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap',
};

/** Brings an older site's look up to date: sets the layout style, and HFriends' old default fonts. Returns true if anything changed. */
export function upgradeSiteTheme(site: Site): boolean {
  let changed = false;
  const tpl = seedSites(new Date()).find((t) => t.slug === site.slug);
  if (!site.theme.style) { site.theme.style = tpl?.theme.style ?? (site.settings.mode === 'sensitive' ? 'discreet' : 'warm'); changed = true; }
  // SwingAndScore first shipped with DateALittle's warm layout (and its meetup illustration of little people).
  if (site.slug === 'swingandscore' && site.theme.style === 'warm') { site.theme.style = 'evening'; changed = true; }
  if (site.slug === 'hfriends' && site.theme.headingFont === 'Libre Franklin' && site.theme.bodyFont === 'Figtree') { Object.assign(site.theme, HFRIENDS_TYPE); changed = true; }
  return changed;
}

const tierRoll = (x: number): Tier => (x < 0.1 ? 'vip' : x < 0.25 ? 'paid' : 'free');

// AfterH status: people often have more than one, so it's multi-select. "Other" warns viewers.
export const STATUS_FIELD: ProfileFieldDef = {
  key: 'hsv_status', label: 'Status', type: 'multiselect',
  options: ['HSV-1', 'HSV-2', 'Herpes (type unsure)', 'HPV', 'Other', 'None', 'Prefer not to say'],
  exclusive: ['None', 'Prefer not to say'],
  caution: { option: 'Other', message: 'This member also marked OTHER as their STD type. We suggest asking them for more details.' },
  required: true, filterable: true, showOnProfile: true, sensitive: true, section: 'details', order: 1,
};

/** Brings older site field definitions up to date. Returns true if anything changed. */
export function upgradeSiteFields(site: Site): boolean {
  const niche = upgradeNicheFields(site);
  const goals = upgradeGoalField(site);
  const marital = upgradeMaritalField(site);
  const lifestyle = upgradeLifestyleFields(site);
  const body = upgradeBodyTypeField(site); // before couples, so each AfterH partner answers it
  const plans = upgradeKidsPlansField(site);
  const education = upgradeEducationFields(site); // after Plans for kids, so it lands behind it
  const income = upgradeIncomeField(site); // after Education
  const i = site.fields.findIndex((f) => f.key === 'hsv_status' && f.type === 'select');
  if (i >= 0) site.fields[i] = { ...STATUS_FIELD, label: site.fields[i].label, order: site.fields[i].order };
  const couples = upgradeCoupleSites(site); // after the 420 question exists, so partners answer it too
  const hide = upgradeHideOptions(site);
  const groups = upgradeCommunityGroups(site);
  const nude = upgradeNudePrivate(site);
  return niche || goals || marital || lifestyle || body || plans || education || income || i >= 0 || couples || hide || groups || nude;
}

/** Reads a stored field value in the shape its definition now expects (older single answers become a list). */
export function normalizeFieldValue(def: ProfileFieldDef, v: unknown): unknown {
  if (def.key === KIDS_KEY && def.type === 'select') return currentKids(v);
  if (def.key === KIDS_PLANS_KEY && def.type === 'select') { const now = currentKidsPlans(v); return def.options?.includes(now as string) ? now : v; }
  if (def.key === BODY_TYPE_KEY && def.type === 'select') { const now = currentBodyType(v); return def.options?.includes(now as string) ? now : v; }
  if (def.type !== 'multiselect' || typeof v !== 'string' || !v) return v;
  if (def.key === 'hsv_status' && v === 'Both') return ['HSV-1', 'HSV-2'];
  return [v];
}

const commonFields = (start: number, slug: string): ProfileFieldDef[] => eachPartner(slug, [
  goalField(slug, start),
  maritalField(start + 0.25),
  { key: 'height', label: 'Height', type: 'height', showOnProfile: true, section: 'details', order: start + 1 },
  bodyTypeField(start + 1.5),
  kidsField(start + 2),
  kidsPlansField(start + 2.25),
  educationField(start + 2.5),
  educationWantedField(start + 2.75),
  incomeField(start + 2.875),
  smokingField(start + 3),
  friendly420Field(start + 3.5),
  { key: 'drinking', label: 'Drinking', type: 'select', options: ['Never', 'Socially', 'Regularly'], showOnProfile: true, section: 'details', order: start + 4 },
  { key: 'interests', label: 'Interests', type: 'multiselect', options: ['Hiking', 'Baking', 'Dogs', 'Cats', 'Podcasts', 'Camping', 'Live music', 'Board games', 'Cooking', 'Travel', 'Reading', 'Gardening', 'Fitness', 'Movies', 'Art', 'Faith', 'Volunteering', 'Gaming'], filterable: true, showOnProfile: true, section: 'interests', order: start + 5 },
]);

/** On a site with couple profiles, each partner answers these questions for themselves. */
const eachPartner = (slug: string, fields: ProfileFieldDef[]): ProfileFieldDef[] =>
  fields.map((f) => (LATER_COUPLE_SITES[slug]?.includes(f.key) ? { ...f, perPerson: true } : f));

export function seedSites(now: Date): Site[] {
  const created = new Date(now.getTime() - 400 * 86_400_000).toISOString();
  return [
    {
      id: 'site_afterh', slug: 'afterh', name: 'AfterH', domains: ['afterh.com', 'afterh.localhost'],
      tagline: 'The awkward conversation is already over.',
      audience: 'Dating for people living with HSV-1 or HSV-2',
      theme: {
        ground: '#F6F3EE', surface: '#FFFFFF', ink: '#1E2629', sub: '#46524F', line: '#E4DED5', accent: '#22655F',
        accentSoft: '#E3EFEC', second: '#D98A5F', alert: '#9A4A2E', headingFont: 'Bricolage Grotesque', bodyFont: 'Figtree',
        radius: 999, fontsHref: FONTS, style: 'discreet',
      },
      settings: settings({
        mode: 'sensitive', publicTeasers: false,
        billingDescriptor: 'WBX MEMBERSHIP',
        // Demo and preview only: real sites start with groups off.
        groups: { enabled: true, freeChat: false, paidShareContact: true },
        couples: true, // Jeff, Dec 12 2026
        hideOptions: true, // Jeff, Dec 12 2026: hide profile from Dating / from Groups
        // Demo and preview only: real sites start with reach-out style off. Low bar so the small demo shows labels.
        reachStyle: { enabled: true, manyOut: 5, popularIn: 25 },
      }),
      fields: [
        ...eachPartner('afterh', [STATUS_FIELD]),
        ...commonFields(2, 'afterh'),
      ],
      ownerIds: ['adm_owner'], accountId: WHATBOX_ACCOUNT_ID, createdAt: created, status: 'active', licensing: { ...DEFAULT_LICENSING, owned: true },
    },
    {
      id: 'site_hfriends', slug: 'hfriends', name: 'HFriends', domains: ['hfriends.com', 'hfriends.localhost'],
      tagline: 'Meet people who see you first.',
      audience: 'Dating and friendship for people with disabilities',
      theme: {
        ground: '#F2F6FA', surface: '#FFFFFF', ink: '#16263A', sub: '#43556B', line: '#DCE4EE', accent: '#2F5D8A',
        accentSoft: '#E1EBF5', second: '#E0B23C', alert: '#9A4A2E', ...HFRIENDS_TYPE, radius: 10, style: 'accessible',
      },
      settings: settings({ mode: 'standard', publicTeasers: true, niche: { ...HFRIENDS_NICHE }, groups: { enabled: true, freeChat: false, paidShareContact: true }, hideOptions: true }),
      fields: [
        ACCESSIBILITY_FIELD,
        DISABILITY_DETAILS_FIELD,
        ...commonFields(2, 'hfriends'),
      ],
      ownerIds: ['adm_owner'], accountId: WHATBOX_ACCOUNT_ID, createdAt: created, status: 'active', licensing: { ...DEFAULT_LICENSING, owned: true },
    },
    {
      id: 'site_datealittle', slug: 'datealittle', name: 'DateALittle', domains: ['datealittle.com', 'datealittle.localhost'],
      tagline: 'Big hearts welcome here.',
      audience: 'Dating for little people and the people who love them',
      theme: {
        ground: '#FBF5F8', surface: '#FFFFFF', ink: '#2B1E2E', sub: '#5C4A5F', line: '#EBDDE5', accent: '#7A4E8C',
        accentSoft: '#F0E6F4', second: '#3E9C8C', alert: '#9A4A2E', headingFont: 'Nunito', bodyFont: 'Figtree', radius: 16, style: 'warm',
        fontsHref: 'https://fonts.googleapis.com/css2?family=Nunito:wght@700;800&family=Figtree:wght@400;500;600;700&display=swap',
      },
      settings: settings({ mode: 'standard', publicTeasers: true, niche: { ...DATEALITTLE_NICHE }, groups: { enabled: true, freeChat: false, paidShareContact: true }, hideOptions: true }),
      fields: [
        STATURE_FIELD,
        DWARFISM_TYPE_FIELD,
        ...commonFields(2, 'datealittle'),
      ],
      ownerIds: ['adm_owner'], accountId: WHATBOX_ACCOUNT_ID, createdAt: created, status: 'active', licensing: { ...DEFAULT_LICENSING, owned: true },
    },
    {
      // Adult site: web only (the apps refuse it), couples and singles, no public teasers, photos reviewed before they show.
      id: 'site_swingandscore', slug: 'swingandscore', name: 'SwingAndScore', domains: ['swingandscore.com', 'swingandscore.localhost'],
      tagline: 'The lifestyle, minus the guesswork.',
      audience: 'For couples and singles in the swinger lifestyle. Adults 18+ only.',
      theme: {
        ground: '#F7F2F4', surface: '#FFFFFF', ink: '#221722', sub: '#5A4858', line: '#E7DAE2', accent: '#8E2459',
        accentSoft: '#F5E3EC', second: '#C8952E', alert: '#9A2E3A', headingFont: 'Fraunces', bodyFont: 'Figtree', radius: 999, style: 'evening',
        fontsHref: 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Figtree:wght@400;500;600;700&display=swap',
      },
      settings: settings({ mode: 'adult', publicTeasers: false, couples: true, photoModeration: 'pre', paymentProvider: 'none' }),
      fields: [goalField('swingandscore', 0.5), ...lifestyleFields(1)],
      ownerIds: ['adm_owner'], accountId: WHATBOX_ACCOUNT_ID, createdAt: created, status: 'active', licensing: { ...DEFAULT_LICENSING, owned: true },
    },
    {
      // Mainstream site for gamers. Gamer tags are contact details here: they are kept out of profiles and hidden in messages.
      id: 'site_player2dating', slug: 'player2dating', name: 'Player2Dating', domains: ['player2dating.com', 'player2dating.localhost'],
      tagline: 'Looking for your player 2?',
      audience: 'Dating for gamers',
      theme: {
        ground: '#F5F4FB', surface: '#FFFFFF', ink: '#1A1833', sub: '#4E4A6B', line: '#E2DFF0', accent: '#5B3FD9',
        accentSoft: '#ECE8FC', second: '#12A99B', alert: '#C2335B', headingFont: 'Chakra Petch', bodyFont: 'Figtree', radius: 12, style: 'arcade',
        fontsHref: 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=Figtree:wght@400;500;600;700&display=swap',
      },
      settings: settings({ mode: 'standard', publicTeasers: true }),
      fields: [
        ...gamingFields(1),
        ...commonFields(6, 'player2dating'),
      ],
      ownerIds: ['adm_owner'], accountId: WHATBOX_ACCOUNT_ID, createdAt: created, status: 'active', licensing: { ...DEFAULT_LICENSING, owned: true },
    },
  ];
}

export function seedAdmins(): AdminUser[] {
  return [
    { id: 'adm_platform', email: DEMO_PLATFORM_EMAIL, name: 'WhatBox Platform Admin', role: 'platform', siteIds: [] },
    { id: 'adm_owner', email: DEMO_OWNER_EMAIL, name: 'Site Owner', role: 'owner', accountId: WHATBOX_ACCOUNT_ID, siteIds: ['site_afterh', 'site_hfriends', 'site_datealittle', 'site_swingandscore', 'site_player2dating'] },
  ];
}

// Deterministic PRNG so every seed run produces the same people.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WOMEN = ['Rosa', 'Jen', 'Priya', 'Carla', 'Tess', 'Mei', 'Dana', 'Lena', 'Sam', 'Nora', 'Kayla', 'Imani', 'Beth', 'Lucia', 'Hana', 'Grace', 'Maya', 'Erin', 'Sofia', 'Tara', 'Joy', 'Ruth', 'Ana', 'Wren', 'Kim', 'Lia', 'Paige', 'Dee'];
const MEN = ['Marcus', 'Ben', 'Diego', 'Owen', 'Ravi', 'Tom', 'Eli', 'Chris', 'Jamal', 'Luke', 'Nate', 'Sean', 'Hugo', 'Kenji', 'Will', 'Andre', 'Pete', 'Gabe', 'Theo', 'Ray'];
const NB = ['River', 'Quinn', 'Rowan', 'Sky'];
const LINES = [
  'Weekend hiker, weekday baker.', 'Looking for my favorite person.', 'Live music and long breakfasts.',
  'Two kids, one dog, zero drama.', 'Ask me about my garden.', 'New here. Be kind!', 'Board games and bad puns.',
  'Teacher by day, salsa by night.', 'Road trips with good playlists.', 'Coffee first, adventures second.',
  'Happiest near a lake.', 'I make a mean green chile.', 'Bookstore wanderer.', 'Trying every taco truck in town.',
  'Ready for something real.', 'Sunday farmers market regular.', 'Learning guitar, slowly.', 'Dog park philosopher.',
];
const MORE = [
  'I was diagnosed a few years ago and it took a while to feel like myself again.',
  'Honest conversation matters more to me than a perfect first message.',
  'I like quiet mornings, loud concerts and people who laugh easily.',
  'Looking for someone kind, curious and up for a sunrise trail now and then.',
  'Family is big for me, and so is having my own space.',
];
const POSTALS = ['80202', '80203', '80205', '80210', '80226', '80012', '80301', '80401', '80110', '80002', '80120', '80031', '80134', '80501'];

function pick<T>(r: () => number, list: T[]): T { return list[Math.floor(r() * list.length)]; }
function some<T>(r: () => number, list: T[], n: number): T[] {
  const c = [...list]; const out: T[] = [];
  while (out.length < n && c.length) out.push(c.splice(Math.floor(r() * c.length), 1)[0]);
  return out;
}

export interface SiteSeed {
  members: Member[]; photos: Photo[]; likes: Like[]; views: View[]; messages: Message[];
  access: PrivateAccess[]; moderation: ModerationItem[]; pages: ContentPage[];
  events: SiteEvent[]; rsvps: EventRsvp[]; news: NewsPost[];
  groups?: Group[]; groupMembers?: GroupMembership[]; groupPosts?: GroupPost[];
}

export function seedSite(site: Site, now: Date, opts: { demoMemberHash?: { emailHash: string; emailEnc: string } } = {}): SiteSeed {
  const r = rng(site.id.length * 7919 + site.slug.charCodeAt(0));
  const year = now.getUTCFullYear();
  const t = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000).toISOString();
  const members: Member[] = [];
  const photos: Photo[] = [];
  const fieldDefs = site.fields;
  const big = site.slug === 'afterh';
  const roster: [string, Gender][] = [
    ...WOMEN.slice(0, big ? 28 : 12).map((n) => [n, 'woman'] as [string, Gender]),
    ...MEN.slice(0, big ? 20 : 8).map((n) => [n, 'man'] as [string, Gender]),
    ...NB.slice(0, big ? 4 : 2).map((n) => [n, 'nonbinary'] as [string, Gender]),
  ];

  const mockAges: Record<string, number> = { Rosa: 36, Jen: 41, Priya: 33, Carla: 44, Tess: 38, Mei: 35, Dana: 42, Lena: 31, Sam: 39 };
  const mockPlaces: Record<string, string> = { Rosa: '80226', Jen: '80012', Priya: '80202', Carla: '80301', Tess: '80401', Mei: '80110', Dana: '80002', Lena: '80203', Sam: '80120' };

  roster.forEach(([name, gender], i) => {
    const postal = (big && mockPlaces[name]) || pick(r, POSTALS);
    const loc = lookupPostal(postal)!;
    const age = (big && mockAges[name]) || 26 + Math.floor(r() * 30);
    const seeking: Gender[] = gender === 'woman' ? ['man'] : gender === 'man' ? ['woman'] : ['woman', 'man', 'nonbinary'];
    const lineIdx = big && i < 9 ? i : Math.floor(r() * LINES.length);
    const fields: Member['fields'] = {};
    for (const f of fieldDefs) {
      // Marital status came later: chosen without the random stream, so the rest of the demo data stays the same.
      if (f.key === MARITAL_KEY) fields[f.key] = ['Single', 'Divorced', 'Single', 'Separated', 'Single', 'Widowed'][i % 6];
      // 420 Friendly came later too, same reason.
      else if (f.key === FRIENDLY_420_KEY) fields[f.key] = f.options![i % f.options!.length];
      // Body type too (Dec 15 2026).
      else if (f.key === BODY_TYPE_KEY && f.options) fields[f.key] = f.options[(i * 5) % f.options.length];
      // Plans for kids and Education too (Dec 15 2026).
      else if (f.key === KIDS_PLANS_KEY) {
        const parent = /^Have kids|^Adult/.test(String(fields[KIDS_KEY] ?? ''));
        const fit = parent ? ['Want more kids', "Don't want more, but yours are OK", 'Not sure yet', 'Open to kids'] : ['Want kids', 'Open to kids', 'Not sure yet', "Don't want more, but yours are OK", "Don't want kids"];
        fields[f.key] = fit[i % fit.length];
      }
      else if (f.key === EDUCATION_KEY && f.options) fields[f.key] = f.options[(i * 3) % f.options.length];
      // Income too (Dec 16 2026).
      else if (f.key === INCOME_KEY) fields[f.key] = INCOME_OPTIONS[(i * 2) % INCOME_OPTIONS.length];
      else if (f.key === EDUCATION_WANTED_KEY) fields[f.key] = i % 3 === 0 ? [ANY_EDUCATION] : EDUCATION_LEVELS.slice(i % 4, (i % 4) + 3);
      else if (f.key === 'hsv_status') fields[f.key] = pick(r, [['HSV-1'], ['HSV-2'], ['HSV-2'], ['HSV-1', 'HSV-2'], ['HSV-2', 'HPV'], ['HSV-2', 'Other'], ['Herpes (type unsure)'], ['Prefer not to say']]);
      else if (f.type === 'select' && f.options) fields[f.key] = pick(r, f.options);
      else if (f.type === 'height') fields[f.key] = (gender === 'man' ? 170 : 155) + ((i * 37) % 23);
      else if (f.type === 'multiselect' && f.options) fields[f.key] = some(r, f.options.filter((o) => o !== 'Prefer not to say'), f.key === 'interests' || f.key === 'game_genres' ? 3 + Math.floor(r() * 3) : 1);
      else if (f.key === 'favorite_games') fields[f.key] = pick(r, DEMO_GAMES);
    }
    // DateALittle demo people: height and type that match their stature, so the review checks stay quiet
    if (typeof fields.stature === 'string') {
      const base = fields.stature === 'Little person' ? 100 : fields.stature === 'Short stature' ? 142 : fields.stature === 'Average height' ? (gender === 'man' ? 170 : 158) : 0;
      if (base) fields.height = base + ((i * 37) % 15); else delete fields.height;
      if (fields.stature === 'Little person') fields.dwarfism_type = pick(r, ['Achondroplasia', 'Achondroplasia', 'Hypochondroplasia', 'Diastrophic dysplasia', 'Spondyloepiphyseal dysplasia (SED)', 'Prefer not to say']);
      else delete fields.dwarfism_type;
    }
    const online = r() < 0.3;
    const m: Member = {
      id: `m_${site.slug}_${i + 1}`, displayName: name, verifiedAt: t(60 * 24 * (20 + i)), profileComplete: true,
      birthYear: year - age, gender, seeking, ageMin: Math.max(18, age - 8), ageMax: age + 8,
      city: loc.city, region: loc.region, country: 'US', postal, lat: loc.lat + (r() - 0.5) * 0.02, lng: loc.lng + (r() - 0.5) * 0.02,
      about: `${LINES[lineIdx]} ${pick(r, MORE)} ${pick(r, MORE)}`,
      fields, status: 'active', tier: tierRoll(r()), hideExplicit: true,
      createdAt: t(60 * 24 * (3 + Math.floor(r() * 300))),
      lastActiveAt: online ? t(Math.floor(r() * 10)) : t(30 + Math.floor(r() * 60 * 24 * 6)),
    };
    if (site.settings.couples && !LATER_COUPLE_SITES[site.slug]) {
      // Demo couples: every third profile is two people, in a mix of combinations. Sites that added couples later
      // (AfterH) keep their demo people single.
      m.seekingCouples = gender === 'nonbinary' ? ['mf', 'ff', 'mm', 'other'] : ['mf'];
      if (i % 3 === 0) {
        const pg: Gender = i % 9 === 0 ? 'woman' : i % 9 === 3 ? (gender === 'woman' ? 'woman' : 'man') : gender === 'woman' ? 'man' : 'woman';
        const pf: Member['fields'] = {};
        for (const f of fieldDefs) {
          if (!f.perPerson) continue;
          if (f.type === 'select' && f.options) pf[f.key] = pick(r, f.options);
          else if (f.type === 'multiselect' && f.options) pf[f.key] = [f.options[0]];
          else if (f.type === 'height') pf[f.key] = (pg === 'man' ? 172 : 158) + ((i * 29) % 21);
        }
        m.kind = 'couple';
        m.partner = { name: pick(r, pg === 'man' ? MEN : WOMEN), gender: pg, birthYear: year - (age - 3 + Math.floor(r() * 7)), fields: pf };
        m.seeking = ['woman'];
        m.seekingCouples = ['mf', 'ff'];
      } else m.kind = 'single';
    }
    if (i % 7 === 5) { m.createdAt = t(60 * 24 * (1 + (i % 9))); m.verifiedAt = m.createdAt; } // a few new members
    if (name === 'Rosa' && big) {
      m.about = "Weekend hiker, weekday baker. I was diagnosed a few years ago and it took a while to feel like myself again. Now I'm ready to meet someone kind, curious and up for a sunrise trail now and then.";
      m.fields = { ...m.fields, hsv_status: ['HSV-2'], relationship_goal: ['Long-term'], height: 168, kids: 'No kids', kids_plans: 'Open to kids', smoking: 'Never', drinking: 'Socially', interests: ['Hiking', 'Baking', 'Dogs', 'Podcasts', 'Camping'] };
      m.ageMin = 34; m.ageMax = 45; m.lastActiveAt = t(3); m.tier = 'paid';
    }
    // One demo member writes in Spanish, to show "See translation" (no random draws, so the rest stays the same).
    if (name === 'Carla' && big) {
      m.about = DEMO_SPANISH_ABOUT;
      m.languages = ['es', 'en'];
    }
    members.push(m);
    const tone = TONES[i % TONES.length];
    const hasMain = r() > 0.12 || (big && i < 9);
    if (hasMain) photos.push({ id: `ph_${m.id}_main`, memberId: m.id, kind: 'main', rating: 'safe', status: 'approved', tone, sort: 0, createdAt: m.createdAt });
    const pubCount = name === 'Rosa' ? 5 : Math.floor(r() * 6);
    for (let k = 0; k < pubCount; k++) {
      photos.push({ id: `ph_${m.id}_pub${k}`, memberId: m.id, kind: 'public', rating: 'safe', status: 'approved', tone: TONES[(i + k + 1) % TONES.length], sort: k + 1, createdAt: m.createdAt });
    }
    const privCount = name === 'Rosa' ? 6 : r() < 0.4 ? 1 + Math.floor(r() * 5) : 0;
    for (let k = 0; k < privCount; k++) {
      photos.push({ id: `ph_${m.id}_priv${k}`, memberId: m.id, kind: 'private', rating: r() < 0.3 ? 'suggestive' : 'safe', status: 'approved', tone: TONES[(i + k + 3) % TONES.length], sort: 10 + k, createdAt: m.createdAt });
    }
  });

  // The demo member you sign in as.
  const demoLoc = lookupPostal('80202')!;
  const demo: Member = {
    id: `m_${site.slug}_demo`, displayName: 'Alex', verifiedAt: t(60 * 24 * 10), profileComplete: true,
    birthYear: year - 38, gender: 'man', seeking: ['woman'], ageMin: 30, ageMax: 45,
    city: demoLoc.city, region: demoLoc.region, country: 'US', postal: '80202', lat: demoLoc.lat, lng: demoLoc.lng,
    about: 'Denver transplant, weekend cyclist, and the friend who always brings snacks. Looking for something steady and fun.',
    fields: {}, status: 'active', tier: 'free', hideExplicit: true,
    createdAt: t(60 * 24 * 10), lastActiveAt: t(1),
    ...(opts.demoMemberHash ?? {}),
  };
  for (const f of fieldDefs) {
    if (f.key === 'hsv_status') demo.fields[f.key] = ['HSV-1'];
    else if (f.key === 'interests') demo.fields[f.key] = ['Hiking', 'Cooking', 'Live music', 'Dogs'];
    else if (f.key === 'relationship_goal') demo.fields[f.key] = [f.options?.[0] ?? 'Long-term'];
    else if (f.type === 'height') demo.fields[f.key] = fieldDefs.some((d) => d.key === 'stature') ? 122 : 180;
    else if (f.type === 'select' && f.options) demo.fields[f.key] = f.options[0];
    else if (f.type === 'multiselect' && f.options) demo.fields[f.key] = [f.options[0]];
  }
  members.push(demo);
  photos.push({ id: `ph_${demo.id}_main`, memberId: demo.id, kind: 'main', rating: 'safe', status: 'approved', tone: ['#CFE0DC', '#7FA39B'], sort: 0, createdAt: demo.createdAt });
  photos.push({ id: `ph_${demo.id}_pub0`, memberId: demo.id, kind: 'public', rating: 'safe', status: 'approved', tone: ['#E9DEC5', '#B8A27A'], sort: 1, createdAt: demo.createdAt });
  photos.push({ id: `ph_${demo.id}_priv0`, memberId: demo.id, kind: 'private', rating: 'safe', status: 'approved', tone: ['#D3DFEA', '#8CA3BA'], sort: 10, createdAt: demo.createdAt });

  const women = members.filter((m) => m.gender === 'woman');
  const byName = (n: string) => members.find((m) => m.displayName === n)!;

  // 12 likes and 31 views of Alex on AfterH, matching the mockup
  const likes: Like[] = some(r, women, Math.min(big ? 12 : 5, women.length)).map((m, i) => {
    if (i % 5 === 2) m.tier = 'vip';
    return { fromId: m.id, toId: demo.id, at: t(40 + i * 170), vip: m.tier === 'vip' || undefined };
  });
  const viewers = some(r, members.filter((m) => m.id !== demo.id), Math.min(big ? 31 : 9, members.length - 1));
  const views: View[] = viewers.map((m, i) => ({ viewerId: m.id, viewedId: demo.id, at: t(15 + i * 95) }));
  likes.push({ fromId: demo.id, toId: women[2].id, at: t(600) });

  const messages: Message[] = [];
  const access: PrivateAccess[] = [];
  const moderation: ModerationItem[] = [];
  if (big) {
    const rosa = byName('Rosa');
    const convo: [boolean, string, number][] = [
      [false, 'Hi! Your profile made me laugh. Is that really your dog in the kayak?', 52],
      [true, "Ha, yes. That's Biscuit. She tips us over about once a summer.", 47],
      [false, "Brave dog. I'm more of a dry-land hiker. Any favorite trails nearby?", 40],
      [true, 'A few! Want to compare notes over coffee this weekend?', 33],
    ];
    convo.forEach(([fromDemo, body, ago], i) => messages.push({
      id: `msg_seed_rosa_${i}`, fromId: fromDemo ? demo.id : rosa.id, toId: fromDemo ? rosa.id : demo.id,
      body, flags: [], held: false, at: t(ago), readAt: t(ago - 1),
    }));
    const priya = byName('Priya');
    messages.push({ id: 'msg_seed_priya_0', fromId: priya.id, toId: demo.id, body: 'Hey Alex, fellow live music fan here. Who was the last band you saw?', flags: [], held: false, at: t(95) });
    messages.push({ id: 'msg_seed_priya_1', fromId: priya.id, toId: demo.id, body: 'Also, I shared my private photos with you. No pressure!', flags: [], held: false, at: t(90) });
    access.push({ ownerId: priya.id, viewerId: demo.id, status: 'granted', updatedAt: t(90) });
    access.push({ ownerId: demo.id, viewerId: byName('Mei').id, status: 'requested', updatedAt: t(200) });

    // A held scam message and a report, so the moderation queue has work in it
    const marcus = byName('Marcus');
    marcus.about = 'Engineer on an oil rig, deployed overseas for a few more months. Honest and loyal.';
    messages.push({
      id: 'msg_seed_scam', fromId: marcus.id, toId: byName('Jen').id,
      body: "Hello dear, I'm stuck overseas and my bank card is blocked. Could you send a $200 Google Play gift card? I will pay you back when I land.",
      flags: ['scam_language'], held: true, at: t(25),
    });
    moderation.push({ id: 'mod_seed_scam', kind: 'message', refId: 'msg_seed_scam', memberId: marcus.id, summary: 'To Jen', reasons: ['gift cards', 'asking for money', 'common scam story'], status: 'pending', createdAt: t(25) });
    moderation.push({ id: 'mod_seed_report', kind: 'report', refId: 'rp_seed_1', memberId: marcus.id, summary: 'Asked me to move to WhatsApp right away and then asked about my bank.', reasons: ['reported by Carla', '1 report total'], status: 'pending', createdAt: t(70) });
    const tess = byName('Tess');
    photos.push({ id: 'ph_seed_pending', memberId: tess.id, kind: 'public', rating: 'safe', status: 'pending', tone: ['#E9DEC5', '#B8A27A'], sort: 9, createdAt: t(12) });
    moderation.push({ id: 'mod_seed_photo', kind: 'photo', refId: 'ph_seed_pending', memberId: tess.id, summary: 'New public photo, marked safe', reasons: ['new upload'], status: 'pending', createdAt: t(12) });
    // Profile text flagged for contact info: one real (late in a long About me), one the old, looser check got wrong
    const dana = byName('Dana');
    dana.about = 'I am a pretty simple person who loves live music, slow Sunday mornings and long walks with my dog. '
      + 'I try never to miss a concert and I can usually be talked into something fun or a little spontaneous. '
      + 'Friends say I am a good listener and a terrible cook, and both are true. I am looking for someone kind, curious and honest, '
      + 'who likes to laugh at themselves. If you want to skip the small talk, text me at 303-555-0144 and say hi.';
    moderation.push({ id: 'mod_seed_profile', kind: 'profile', refId: dana.id, memberId: dana.id, summary: dana.about.slice(0, 280), reasons: ['contact info in profile'], status: 'pending', createdAt: t(40) });
    const sam = byName('Sam');
    sam.about = "A giver at heart. more later\n\nWho I'd like to meet: Tallish, more latter";
    moderation.push({ id: 'mod_seed_profile_old', kind: 'profile', refId: sam.id, memberId: sam.id, summary: sam.about, reasons: ['contact info in profile'], status: 'pending', createdAt: t(45) });
  }

  // Reach-out style demo: Priya likes lots of people (Casts a wide net); Rosa answers most who like her (Responsive).
  if (big) {
    const priya = byName('Priya'), rosa = byName('Rosa');
    const rest = members.filter((m) => m.id !== demo.id && m.id !== priya.id && m.id !== rosa.id);
    rest.slice(0, 18).forEach((m, i) => likes.push({ fromId: priya.id, toId: m.id, at: t(300 + i * 60) }));
    rest.slice(12, 18).forEach((m, i) => likes.push({ fromId: m.id, toId: rosa.id, at: t(900 + i * 60) }));
    rest.slice(12, 17).forEach((m, i) => likes.push({ fromId: rosa.id, toId: m.id, at: t(500 + i * 60) }));
    rest.slice(18, 22).forEach((m, i) => likes.push({ fromId: rosa.id, toId: m.id, at: t(400 + i * 60) }));
  }

  // Priya is VIP in the demo: with the paywall on, her messages stay readable for free members.
  if (big) byName('Priya').tier = 'vip';
  for (const msg of messages) msg.senderTier = members.find((m) => m.id === msg.fromId)?.tier ?? 'free';
  const { events, rsvps } = seedEvents(site, now, members);
  const groups = seedGroups(site, now, members);
  events.push(...groups.events);
  // One Chat review item per member whose group chat posts were hidden
  for (const memberId of new Set(groups.groupPosts.filter((p) => p.hidden).map((p) => p.memberId))) {
    const posts = groups.groupPosts.filter((p) => p.hidden && p.memberId === memberId);
    const who = members.find((m) => m.id === memberId);
    if (who) who.groupChatHidden = posts.length;
    moderation.push({
      id: `mod_chat_${memberId}`, kind: 'chat', refId: memberId, memberId, status: 'pending', createdAt: posts[0].at,
      summary: posts.length === 1 ? '1 group chat post hidden' : `${posts.length} group chat posts hidden`,
      reasons: [...new Set(posts.flatMap((p) => p.hidden!.reasons))], chatPostIds: posts.map((p) => p.id),
    });
  }
  return { members, photos, likes, views, messages, access, moderation, pages: seedPages(site, now), events, rsvps, news: seedNews(site, now), groups: groups.groups, groupMembers: groups.groupMembers, groupPosts: groups.groupPosts };
}

// Sample events (clearly placeholders) so the Events page has something to show in the demo.
function seedEvents(site: Site, now: Date, members: Member[]): { events: SiteEvent[]; rsvps: EventRsvp[] } {
  const day = (d: number, h = 18) => { const x = new Date(now); x.setUTCDate(x.getUTCDate() + d); x.setUTCHours(h, 0, 0, 0); return x.toISOString(); };
  const at = now.toISOString();
  const base = { online: false, featured: false, status: 'published' as const, createdAt: at, updatedAt: at, country: 'US', timezone: 'America/Denver' };
  const samples: Record<string, SiteEvent[]> = {
    afterh: [
      { ...base, id: 'ev_seed_regional', title: 'Rocky Mountain regional gathering (sample)', summary: 'A relaxed weekend meetup for members in the region.', details: 'Sample event for the demo. Friday evening welcome, Saturday brunch and an afternoon hike, Saturday dinner.\n\nThe exact address is shared with members who say they are going.', startsAt: day(20, 23), endsAt: day(22, 18), venue: 'Downtown hotel (sample)', address: '100 Sample St, Denver, CO', city: 'Denver', region: 'CO', price: '$40 weekend pass', featured: true },
      { ...base, id: 'ev_seed_online', title: 'Monthly online chat (sample)', summary: 'An hour-long video chat to meet other members.', details: 'Sample event. Cameras optional.', startsAt: day(6, 2), online: true, city: '', region: '', price: 'Free' },
      { ...base, id: 'ev_seed_past', title: 'Fall picnic (sample)', summary: 'Picnic in the park.', details: 'Sample past event.', startsAt: day(-30, 18), city: 'Boulder', region: 'CO', price: 'Free' },
    ],
    datealittle: [
      { ...base, id: 'ev_seed_convention', title: 'National convention meetup (sample)', summary: 'Meet other members at this year\'s national convention.', details: 'Sample event. A members-only social on the first evening of the convention.', startsAt: day(45, 23), endsAt: day(49, 18), city: 'Denver', region: 'CO', price: 'Free for members', featured: true },
    ],
    hfriends: [
      { ...base, id: 'ev_seed_walk', title: 'Saturday walk and coffee (sample)', summary: 'An easy walk followed by coffee.', details: 'Sample event.', startsAt: day(9, 16), city: 'Denver', region: 'CO', price: 'Free' },
    ],
  };
  const events = samples[site.slug] ?? [];
  const rsvps: EventRsvp[] = [];
  const active = members.filter((m) => m.profileComplete);
  events.forEach((e, ei) => {
    active.filter((_, i) => (i + ei) % 3 === 0).slice(0, 9).forEach((m, i) => {
      rsvps.push({ eventId: e.id, memberId: m.id, status: i % 4 === 3 ? 'interested' : 'going', at });
      if (i % 2 === 0) m.showEvents = true;
    });
  });
  return { events, rsvps };
}

// Sample news (clearly placeholders): one for everyone, one pinned, one aimed at women only,
// and a word about a sister site, so the home page and News admin have something to show.
function seedNews(site: Site, now: Date): NewsPost[] {
  const ago = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();
  const post = (id: string, d: number, p: Partial<NewsPost>): NewsPost => ({
    id: `news_seed_${id}`, title: '', body: '', pinned: false, status: 'published', audience: {},
    createdAt: ago(d), updatedAt: ago(d), publishedAt: ago(d), ...p,
  });
  const sister = site.slug === 'datealittle'
    ? { name: 'HFriends', url: 'https://hfriends.com', what: 'dating for people with disabilities' }
    : { name: 'DateALittle', url: 'https://datealittle.com', what: 'dating for little people and those who love them' };
  return [
    post('welcome', 2, { title: `Welcome to the new ${site.name} (sample)`, pinned: true,
      body: `We rebuilt ${site.name} from the ground up: faster sign-in, better photos, and Discover to meet people one at a time.\n\nTell us what you think from the Me tab.` }),
    post('women', 4, { title: "Women's dinner in Denver (sample)", audience: { genders: ['woman', 'trans_mtf'], regions: ['CO'] },
      body: 'A relaxed dinner for women members in Colorado. Only women in Colorado see this post.', link: 'https://example.com/dinner', linkLabel: 'Save a seat' }),
    post('safety', 9, { title: 'Staying safe when you meet (sample)',
      body: 'Meet in public, tell a friend where you are going, and never send money to someone you have not met. Report anyone who asks.' }),
    post('sister', 20, { title: `Meet ${sister.name} (sample)`, body: `Our sister site ${sister.name} is ${sister.what}. Same team, same care.`, link: sister.url, linkLabel: `Visit ${sister.name}` }),
  ];
}
// Sample regional groups (AfterH demo): Alex organizes one, one member is waiting to be let in.
function seedGroups(site: Site, now: Date, members: Member[]) {
  const out = { groups: [] as Group[], groupMembers: [] as GroupMembership[], groupPosts: [] as GroupPost[], events: [] as SiteEvent[] };
  if (site.slug !== 'afterh') return out;
  const at = (minsAgo: number) => new Date(now.getTime() - minsAgo * 60_000).toISOString();
  const day = (d: number, h = 18) => { const x = new Date(now); x.setUTCDate(x.getUTCDate() + d); x.setUTCHours(h, 0, 0, 0); return x.toISOString(); };
  const g = (id: string, slug: string, name: string, area: string, city: string, region: string, summary: string, description: string, meets: string): Group => ({
    id, slug, name, area, city, region, country: 'US', summary, description, meets, questions: ['How did you hear about the group?'],
    publicPage: true, status: 'active', createdAt: at(60 * 24 * 90), updatedAt: at(60 * 24 * 3),
  });
  out.groups.push(
    g('grp_seed_frontrange', 'front-range-friends', 'Front Range Friends (sample)', 'Denver, Boulder and the Front Range', 'Denver', 'CO',
      'Brunches, hikes and game nights for singles living with herpes.',
      'A sample group for the demo. We meet a couple of times a month for brunch, hikes and game nights. Most of us are single; partners and friends are welcome at some events.\n\nNobody can see who is in the group, and an organizer lets each new person in.', 'About twice a month'),
    g('grp_seed_dfw', 'dfw-friends', 'DFW Friends (sample)', 'Dallas-Fort Worth and North Texas', 'Dallas', 'TX',
      'The long-running social group for Dallas-Fort Worth.',
      'A sample listing for the demo. Monthly dinners, bowling and holiday parties across the Metroplex.', 'Monthly'),
  );
  const alex = members.find((m) => m.displayName === 'Alex');
  const active = members.filter((m) => m.profileComplete && m !== alex);
  if (!alex) return out;
  const mem = (memberId: string, role: GroupMembership['role'], status: GroupMembership['status'], mins: number, answers: string[] = []): GroupMembership =>
    ({ groupId: 'grp_seed_frontrange', memberId, role, status, answers, at: at(mins), ...(status === 'approved' ? { decidedAt: at(mins - 30), decidedBy: alex.id } : {}) });
  out.groupMembers.push(mem(alex.id, 'owner', 'approved', 60 * 24 * 90));
  active.slice(0, 8).forEach((m, i) => out.groupMembers.push(mem(m.id, i === 0 ? 'moderator' : 'member', 'approved', 60 * 24 * (40 - i))));
  active.slice(8, 10).forEach((m, i) => out.groupMembers.push(mem(m.id, 'member', 'pending', 60 * (5 + i * 20), [i ? 'Saw the group on the AfterH groups page.' : 'A friend from the last brunch told me about it.'])));
  // Sample vetting hints (group-vetting.ts) on the waiting requests: one local, one who moved their ZIP in from Ohio,
  // one with one-word answers.
  out.groups[0] = { ...out.groups[0], lat: 39.7392, lng: -104.9847, radiusMiles: 60 };
  const [local, mover, abroad] = [active[8], active[9], active[10]];
  const net = (country: string, count: number, mins: number) => ({ code: country, count, lastAt: at(mins) });
  if (local) local.network = { countries: [net('US', 6, 300)], regions: [{ country: 'US', code: 'CO', count: 6, lastAt: at(300) }] };
  if (mover) {
    mover.locationLog = [{ at: at(60 * 24 * 2), city: 'Columbus', region: 'OH', country: 'US', lat: 39.9612, lng: -82.9988 }];
    mover.network = { countries: [net('US', 4, 90)], regions: [{ country: 'US', code: 'OH', count: 4, lastAt: at(90) }] };
  }
  if (abroad) {
    out.groupMembers.push(mem(abroad.id, 'member', 'pending', 60 * 3, ['ok']));
  }
  out.groupPosts.push({ id: 'gp_seed_ann', groupId: 'grp_seed_frontrange', memberId: alex.id, kind: 'announcement', at: at(60 * 26),
    body: 'Welcome to our new home on AfterH! Events and announcements are here now, so nobody has to find us through Facebook.\n\nDecember brunch is posted below. Say you are going to get the address.' });
  const chat = [
    [active[0], 'Who is up for the hike on Saturday if the weather holds?', 300], [active[1], 'Count me in. Bringing my dog if that is ok!', 280],
    [alex, 'Dogs welcome. Meet at the trailhead at 9.', 260], [active[2], 'Just joined. Nice to meet everyone here instead of on Facebook.', 45],
  ] as const;
  chat.forEach(([m, body, mins], i) => out.groupPosts.push({ id: `gp_seed_chat_${i}`, groupId: 'grp_seed_frontrange', memberId: m.id, kind: 'chat', body, at: at(mins) }));
  // Posts the chat rules hid (the group never saw them): they show under Moderation → Chat and Manage group → Chat.
  const hidden = [
    [active[4], 'Text me instead 3️⃣0️⃣3️⃣ 5️⃣5️⃣5️⃣ 0️⃣1️⃣4️⃣2️⃣ 😉', 200, ['contact info'], ['contact']],
    [active[4], 'anyone DTF after the hike? 😈', 150, ['sexual wording'], ['sexual']],
    [active[6], 'Can someone send me a gift card, I am stuck at the airport 🙏', 90, ['scam wording'], ['scam']],
  ] as const;
  hidden.forEach(([m, body, mins, reasons, codes], i) => out.groupPosts.push({
    id: `gp_seed_hidden_${i}`, groupId: 'grp_seed_frontrange', memberId: m.id, kind: 'chat', body, at: at(mins), hidden: { reasons: [...reasons], codes: [...codes] },
  }));
  out.events.push({
    id: 'ev_seed_group_brunch', title: 'December brunch (sample)', summary: 'Our monthly brunch. New faces always welcome.', details: 'Sample group event. Only Front Range Friends members see it.',
    startsAt: day(10, 17), timezone: 'America/Denver', online: false, venue: 'Cafe on Larimer (sample)', address: '1500 Sample St, Denver, CO', city: 'Denver', region: 'CO', country: 'US',
    price: 'Pay your own way', featured: false, status: 'published', groupId: 'grp_seed_frontrange', postedBy: alex.id, createdAt: at(60 * 26), updatedAt: at(60 * 26),
  });
  return out;
}

function seedPages(site: Site, now: Date): ContentPage[] {
  return starterPages(site, now);
}
