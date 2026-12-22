// Keeping a niche site on-niche (DateALittle: dwarfism and short stature; HFriends: disability).
//
// 1. Browse and Discover show members inside the niche by default; a member can choose to include everyone.
// 2. Review flags for Owner Admin when a profile's answers don't add up (for example "average height"
//    with a height of 3'4", or a dwarfism type with an average height), or when wording suggests a
//    fetish/"gawker" account or a couple looking for a "third". Nothing here bans anyone: it only puts
//    the member in the moderation queue, and the site admin decides.
// Pure functions, unit tested in test/niche.test.ts.
import { formatHeight } from './rules';
import type { Gender, Member, NicheSettings, ProfileFieldDef, Site } from './types';

// ---------------- Field definitions ----------------

/** DateALittle "Type of dwarfism": the old site's list, tidied. One per member. */
export const DWARFISM_TYPES = [
  'Achondroplasia', 'Hypochondroplasia', 'Pseudoachondroplasia', 'Diastrophic dysplasia',
  'Spondyloepiphyseal dysplasia (SED)', 'Spondyloepimetaphyseal dysplasia (SEMD)', 'Spondylometaphyseal dysplasia (SMD)',
  'Multiple epiphyseal dysplasia (MED)', 'Metaphyseal chondrodysplasia', 'Acromesomelic dysplasia', 'Mesomelic dysplasia',
  'Campomelic dysplasia', 'Chondrodysplasia punctata', 'Cleidocranial dysplasia', 'Ellis-van Creveld syndrome',
  'Kniest dysplasia', 'Larsen syndrome', 'Leri-Weill dyschondrosteosis', 'Metatropic dysplasia',
  'Osteogenesis imperfecta (OI)', 'Morquio syndrome (MPS IV)', 'Other mucopolysaccharidosis (MPS)',
  'Primordial dwarfism (MOPD, Seckel)', 'Russell-Silver syndrome', 'Turner syndrome', 'Growth hormone deficiency',
  'Laron syndrome', 'Pituitary or hormonal', 'Hypophosphatemia or rickets', 'Another type',
  'Not sure / no diagnosis', 'Prefer not to say',
] as const;
const NOT_A_TYPE = new Set<string>(['Not sure / no diagnosis', 'Prefer not to say']);

export const STATURE_FIELD: ProfileFieldDef = {
  key: 'stature', label: 'Stature', type: 'select', options: ['Little person', 'Short stature', 'Average height', 'Prefer not to say'],
  required: true, filterable: true, showOnProfile: true, section: 'details', order: 1,
};
export const DWARFISM_TYPE_FIELD: ProfileFieldDef = {
  key: 'dwarfism_type', label: 'Type of dwarfism', type: 'select', options: [...DWARFISM_TYPES],
  showOnProfile: true, sensitive: true, section: 'details', order: 1.5,
};

/** HFriends: broad categories, no diagnosis needed. Pick all that apply. */
export const DISABILITY_CATEGORIES = [
  'Wheelchair user', 'Uses a mobility aid', 'Other physical disability', 'Limb difference or amputee',
  'Deaf or hard of hearing', 'Blind or low vision', 'Speech or communication', 'Learning or intellectual disability',
  'Neurodivergent', 'Chronic illness', 'Mental health', 'Other', 'No disability', 'Prefer not to say',
] as const;
export const ACCESSIBILITY_FIELD: ProfileFieldDef = {
  key: 'accessibility', label: 'About my disability', type: 'multiselect', options: [...DISABILITY_CATEGORIES],
  exclusive: ['No disability', 'Prefer not to say'], filterable: true, showOnProfile: true, sensitive: true, section: 'details', order: 1,
};
export const DISABILITY_DETAILS_FIELD: ProfileFieldDef = {
  key: 'disability_details', label: 'More about my disability (optional)', type: 'text', maxLength: 500, multiline: true,
  showOnProfile: true, sensitive: true, section: 'details', order: 1.5,
};

export const DATEALITTLE_NICHE: NicheSettings = {
  kind: 'dwarfism', field: 'stature', outside: ['Average height'],
  includeLabel: 'Include average-height members',
};
export const HFRIENDS_NICHE: NicheSettings = {
  kind: 'disability', field: 'accessibility', outside: ['No disability'],
  includeLabel: 'Include members without a disability',
};

/** Brings DateALittle and HFriends up to the fields and niche settings above. Keeps options an admin added. Safe to re-run. */
export function upgradeNicheFields(site: Site): boolean {
  const before = JSON.stringify({ f: site.fields, n: site.settings.niche });
  const merge = (want: ProfileFieldDef, extra: ProfileFieldDef[] = []) => {
    const i = site.fields.findIndex((f) => f.key === want.key);
    if (i < 0) { site.fields.push({ ...want }); return; }
    const cur = site.fields[i];
    const options = [...(want.options ?? []), ...(cur.options ?? []).filter((o) => !want.options?.includes(o))];
    site.fields[i] = { ...cur, type: want.type, options, ...(want.exclusive ? { exclusive: want.exclusive } : {}) };
    for (const e of extra) if (!site.fields.some((f) => f.key === e.key)) site.fields.push({ ...e, order: cur.order + 0.5 });
  };
  if (site.slug === 'datealittle') {
    merge(STATURE_FIELD, [DWARFISM_TYPE_FIELD]);
    site.settings.niche ??= { ...DATEALITTLE_NICHE };
    // Jeff (Dec 21 2026): height is required on DateALittle; members without one are asked for it at sign-in.
    const hi = site.fields.findIndex((f) => f.key === 'height');
    if (hi >= 0 && !site.fields[hi].required) site.fields[hi] = { ...site.fields[hi], required: true };
  } else if (site.slug === 'hfriends') {
    merge(ACCESSIBILITY_FIELD, [DISABILITY_DETAILS_FIELD]);
    site.settings.niche ??= { ...HFRIENDS_NICHE };
  } else return false;
  return JSON.stringify({ f: site.fields, n: site.settings.niche }) !== before;
}

// ---------------- Browse default ----------------

/** True when the member's answer puts them outside the site's niche. No answer, or "Prefer not to say", stays inside. */
export function outsideNiche(site: Site, m: Pick<Member, 'fields'>): boolean {
  const n = site.settings.niche;
  if (!n) return false;
  const v = m.fields[n.field];
  if (Array.isArray(v)) return v.length > 0 && v.every((x) => n.outside.includes(x));
  return typeof v === 'string' && n.outside.includes(v);
}

// ---------------- Review flags ----------------

export interface NicheFlag {
  /** Stable code, so the same concern isn't raised twice. */
  code: 'stature_short' | 'stature_tall' | 'not_lp' | 'stature_borderline' | 'stature_mixed' | 'disability_mixed' | 'disability_all' | 'couple_third' | 'fetish' | 'ai_gawker' | 'group_chat_contact' | 'group_chat_scam' | 'id_age' | 'id_reuse' | 'taught' | 'photo_stature';
  reason: string;
  signals: string[];
}

const isWomanish = (g: Gender) => g === 'woman' || g === 'trans_ftm';
const isManish = (g: Gender) => g === 'man';

/** Heights in cm. "Average height" members this short, or little people this tall, get a second look. */
export const STATURE_LIMITS = {
  /** Says average height, but 4'6" or shorter. */
  averageMax: 137,
  /** Says little person (or names a dwarfism type), but at least this tall: women 4'11", men/everyone else 5'2".
   *  Taller than AUTO_STATURE_LIMITS is suspended instead (Dec 21 2026). */
  littleMin: { woman: 150, man: 158, other: 158 },
  /** Says short stature (no dwarfism), but at least: women 5'0", men/everyone else 5'5" (just above the medical
   *  short-stature line: about 4'11" women, 5'4" men). Taller than AUTO_STATURE_LIMITS is suspended instead. */
  shortMin: { woman: 152, man: 165, other: 165 },
  /** The medical cutoff for adult dwarfism, the same for men and women (4' 10"). Little people a little above it, and
   *  "average height" members at or below it, are a low-risk second look (Jeff, Dec 5 2026). */
  dwarfismMax: 147,
};
const forGender = (g: Gender, t: { woman: number; man: number; other: number }) => (isWomanish(g) ? t.woman : isManish(g) ? t.man : t.other);

/** Answers that don't add up for this site's niche (height, gender and stated condition). */
export function profileFlags(site: Site, m: Pick<Member, 'fields' | 'gender'>): NicheFlag[] {
  const kind = site.settings.niche?.kind;
  const out: NicheFlag[] = [];
  const h = typeof m.fields.height === 'number' ? m.fields.height : undefined;
  const ht = (cm: number) => `${formatHeight(cm, 'imperial')} (${cm} cm)`;
  const gender = GENDER_LABEL[m.gender] ?? m.gender;
  if (kind === 'dwarfism') {
    const stature = typeof m.fields.stature === 'string' ? m.fields.stature : undefined;
    const type = typeof m.fields.dwarfism_type === 'string' ? m.fields.dwarfism_type : undefined;
    const namesType = !!type && !NOT_A_TYPE.has(type);
    const facts = [`Stature: ${stature ?? 'not answered'}`, ...(type ? [`Type of dwarfism: ${type}`] : []), ...(h ? [`Height: ${ht(h)}`] : []), `Gender: ${gender}`];
    if (stature === 'Average height' && h !== undefined && h <= STATURE_LIMITS.averageMax) {
      out.push({ code: 'stature_short', reason: 'Says average height, but is very short', signals: facts });
    }
    if (stature === 'Average height' && h !== undefined && h > STATURE_LIMITS.averageMax && h <= STATURE_LIMITS.dwarfismMax) {
      out.push({ code: 'stature_borderline', reason: 'Says average height, but is within the medical range for dwarfism (4′ 10″ or shorter)', signals: facts });
    }
    const little = stature === 'Little person' || (namesType && stature !== 'Average height');
    if (little && h !== undefined && h >= forGender(m.gender, STATURE_LIMITS.littleMin)) {
      out.push({ code: 'stature_tall', reason: 'Says little person, but height is average', signals: facts });
    } else if (little && h !== undefined && h > STATURE_LIMITS.dwarfismMax) {
      out.push({ code: 'stature_borderline', reason: 'Says little person, but is a little taller than the medical cutoff for dwarfism (4′ 10″, 147 cm)', signals: facts });
    } else if (stature === 'Short stature' && h !== undefined && h >= forGender(m.gender, STATURE_LIMITS.shortMin)) {
      out.push({ code: 'stature_tall', reason: 'Says short stature, but height is average', signals: facts });
    }
    if (stature === 'Average height' && namesType) {
      out.push({ code: 'stature_mixed', reason: 'Says average height, but also names a type of dwarfism', signals: facts });
    }
  }
  if (kind === 'disability') {
    const v = Array.isArray(m.fields.accessibility) ? (m.fields.accessibility as string[]) : [];
    const real = v.filter((x) => x !== 'No disability' && x !== 'Prefer not to say');
    if (v.includes('No disability') && real.length) {
      out.push({ code: 'disability_mixed', reason: 'Says no disability, but also picked disabilities', signals: [`About my disability: ${v.join(', ')}`] });
    }
    if (real.length >= DISABILITY_ALL_MIN) {
      out.push({ code: 'disability_all', reason: 'Picked almost every disability type', signals: [`About my disability: ${v.join(', ')}`] });
    }
  }
  return out;
}

/** Picking this many categories (of 12) looks like ticking every box, a pattern Jeff saw from gawkers on the old site. */
export const DISABILITY_ALL_MIN = 8;

export const GENDER_LABEL: Record<string, string> = { woman: 'Woman', man: 'Man', nonbinary: 'Non-Binary', trans_mtf: 'Trans M2F', trans_ftm: 'Trans F2M' };

// Wording. Written to catch the obvious cases; an admin reviews every hit, so a false positive costs a click.
const PARTNER = '(?:wife|husband|hubby|partner|girlfriend|boyfriend|gf|bf|fianc[eé]e?)';
const COUPLE_THIRD: RegExp[] = [
  /\bunicorns?\b/i,
  /\b(?:looking for|seeking|searching for|want|need|find|for) (?:a|our) (?:third|3rd)\b(?! (?:date|time|year|grade|shift|job|child|kid|son|daughter|place))/i,
  /\bour (?:third|3rd)\b(?! (?:date|time|year|anniversary|child|kid|son|daughter))/i,
  /\b(?:threesomes?|three[- ]?somes?|3[- ]?somes?|ffm|mfm|mmf|fmf)\b/i,
  new RegExp(`\\bjoin (?:us|me and my ${PARTNER}|my ${PARTNER} and (?:me|i))\\b`, 'i'),
  new RegExp(`\\b(?:my|our) ${PARTNER} and i (?:are|want|would|like|love|enjoy|both|have been)\\b`, 'i'),
  new RegExp(`\\bme and my ${PARTNER} (?:are|want|would|like|love|enjoy)\\b`, 'i'),
  /\bwe(?:'re| are) an? (?:(?:happily|open|married|fun|attractive|loving|young|bi|bisexual)[ ,]+)*couple\b/i,
  /\b(?:couple|we(?:'re| are)) (?:looking|seeking|searching) for (?:a |another )?(?:woman|girl|lady|man|guy|female|male|playmate|friend to (?:play|join))\b/i,
  /\b(?:hot ?wife|cuckold|cuck|swingers?|lifestyle couple|for us both|to share with my (?:wife|husband))\b/i,
];
const SMALL = '(?:little|small|short|tiny|petite|dwarf|midget)';
const SMALL_PERSON = `(?:midgets?|dwarfs?|${SMALL} (?:people|persons?|women|woman|girls?|ladies|lady|men|man|guys?))`;
const FETISH_COMMON: RegExp[] = [
  /\bfetish\w*/i,
  /\bkink(?:s|y)?\b/i,
];
const FETISH_DWARFISM: RegExp[] = [
  /\bmidgets?\b/i,
  new RegExp(`\\b(?:always|never) (?:wanted|been curious|had the chance) to (?:try|be with|date|sleep with|have sex with|f\\w*k|hook up with) (?:a |an )?${SMALL}`, 'i'),
  new RegExp(`\\b(?:curious about|obsessed with|attracted only to|only into|turned on by) ${SMALL} (?:people|persons?|women|woman|girls?|ladies|men|guys?)\\b`, 'i'),
  new RegExp(`\\b${SMALL} (?:people|women|woman|girls?|ladies|men|guys?) (?:turn me on|are (?:so )?(?:hot|sexy))\\b`, 'i'),
  /\b(?:dwarf|midget) (?:porn|sex|lover|lovers|chaser)\b/i,
  /\b(?:size difference|pocket[- ]sized?)\b/i,
  new RegExp(`${SMALL_PERSON}[^.!?\\n]{0,40}\\bbucket list|\\bbucket list[^.!?\\n]{0,40}${SMALL_PERSON}`, 'i'),
];
const FETISH_DISABILITY: RegExp[] = [
  /\bdevotees?\b/i,
  /\bpretenders?\b/i,
  /\b(?:amputee|stump|wheelchair|brace|cast|crutch) (?:lover|admirer|fan|chaser|fetish)s?\b/i,
  /\b(?:stumps|amputees|wheelchairs|leg braces|crutches) (?:turn me on|are (?:so )?(?:hot|sexy))\b/i,
  /\b(?:always|never) (?:wanted|been curious) to (?:try|be with|date|sleep with|have sex with) (?:a |an )?(?:amputee|disabled|paraplegic|quadriplegic|wheelchair)/i,
];

/** Where in a text the wording checks hit, with a short excerpt around each hit. */
export function textFlags(site: Site, text: string, where: string): NicheFlag[] {
  const kind = site.settings.niche?.kind;
  if (!kind || !text) return [];
  const out: NicheFlag[] = [];
  // "No devotees", "not into kink": a hit right after a negation is the member setting a boundary, not a red flag.
  const negated = (h: RegExpExecArray) =>
    /\b(?:no|not|non|don'?t|do not|never|without|anti|zero|nor|aren'?t|isn'?t)\b[^.!?\n]{0,20}$/i.test(text.slice(Math.max(0, h.index - 30), h.index))
    || /^[\s,:-]{0,3}(?:are |is |need )?(?:not welcome|not allowed|need not apply|not apply|unwelcome|not wanted|stay away|keep away|go away|move on|keep scrolling|swipe left)/i.test(text.slice(h.index + h[0].length, h.index + h[0].length + 30));
  const first = (re: RegExp) => {
    for (const h of text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) if (!negated(h as RegExpExecArray)) return h as RegExpExecArray;
    return null;
  };
  const hits = (res: RegExp[]) => res.map(first).filter((x): x is RegExpExecArray => !!x);
  const couple = hits(COUPLE_THIRD);
  if (couple.length) out.push({ code: 'couple_third', reason: 'May be a couple looking for a "third"', signals: [...new Set(couple.map((h) => `${where}: "${excerpt(text, h.index, h[0].length)}"`))].slice(0, 3) });
  const fetish = hits([...FETISH_COMMON, ...(kind === 'dwarfism' ? FETISH_DWARFISM : FETISH_DISABILITY)]);
  if (fetish.length) out.push({ code: 'fetish', reason: 'Wording suggests a fetish or "gawker" interest', signals: [...new Set(fetish.map((h) => `${where}: "${excerpt(text, h.index, h[0].length)}"`))].slice(0, 3) });
  return out;
}

export function excerpt(text: string, at: number, len: number, pad = 60): string {
  const s = Math.max(0, at - pad), e = Math.min(text.length, at + len + pad);
  return (s > 0 ? '…' : '') + text.slice(s, e).replace(/\s+/g, ' ').trim() + (e < text.length ? '…' : '');
}

/** Every flag for a member's profile: answers plus the wording of About me and any free-text fields. */
export function memberFlags(site: Site, m: Pick<Member, 'fields' | 'gender' | 'about'>): NicheFlag[] {
  if (!site.settings.niche) return [];
  const flags = profileFlags(site, m);
  const texts: [string, string][] = [['About me', m.about]];
  for (const def of site.fields) if (def.type === 'text' && typeof m.fields[def.key] === 'string') texts.push([def.label, m.fields[def.key] as string]);
  for (const [where, t] of texts) mergeFlags(flags, textFlags(site, t, where));
  if (site.settings.niche.kind === 'dwarfism') for (const [where, t] of texts) mergeFlags(flags, admissionFlags(site, t, where, m.fields));
  return flags;
}

/** Review flag for a text that says the writer isn't a little person, when it isn't clear enough to suspend
 *  (short-statured members, partners and parents of little people, "I'm average height"). DateALittle only. */
export function admissionFlags(site: Site, text: string, where: string, fields: Record<string, unknown> = {}): NicheFlag[] {
  if (site.settings.niche?.kind !== 'dwarfism') return [];
  const a = notLittleAdmission(text, fields);
  return a && !a.suspend ? [{ code: 'not_lp', reason: 'Says they are not a little person', signals: [`${where}: "${a.excerpt}"`] }] : [];
}

export function mergeFlags(into: NicheFlag[], more: NicheFlag[]) {
  for (const f of more) {
    const cur = into.find((x) => x.code === f.code);
    if (cur) cur.signals = [...new Set([...cur.signals, ...f.signals])].slice(0, 6);
    else into.push({ ...f, signals: [...f.signals] });
  }
  return into;
}

// ---------------- Automatic suspension (Dec 2026) ----------------
//
// Jeff: gawkers and fetish accounts have no value on these sites. The few cases that are clear enough are
// suspended at once, with the reason shown to admins; a reinstate sticks for the same answers and wording.
// Everything else above stays a review flag.

/** Flags (review) whose account is limited while it waits: hidden from Browse/Discover, first messages held. */
export const LIMITING_FLAGS: NicheFlag['code'][] = ['fetish', 'couple_third', 'ai_gawker'];

/**
 * Heights (whole inches, as the profile shows them) at which the stated condition can't be true, so DateALittle
 * suspends at once (Jeff, Dec 21 2026: "if they say they are a little person and their height is 6'1", kick them off").
 * Medical basis:
 * - Dwarfism: adult height 4'10" (147 cm) or less (LPA, Mayo Clinic). The tallest common type, hypochondroplasia,
 *   reaches about 5'5" (165 cm) in men and 4'11" (151 cm) in women (MedlinePlus). So "little person" or a named
 *   type is suspended from women 5'1", men (and everyone else) 5'6".
 * - Short stature: an adult more than two standard deviations below average, about 5'4" (163 cm) for men and
 *   4'11" (150 cm) for women in the US. Suspended from women 5'3", men (and everyone else) 5'7", which leaves a
 *   couple of inches for countries with shorter averages; the gap between the line and these is a review flag.
 */
export const AUTO_STATURE_LIMITS = {
  littleMinInches: { woman: 61, man: 66, other: 66 },
  shortMinInches: { woman: 63, man: 67, other: 67 },
};

export interface NicheAutoSuspend {
  code: 'slur' | 'stature_far' | 'devotee' | 'too_tall' | 'admits_not_lp';
  /** Shown to admins on the member and in the audit log. */
  text: string;
  signals: string[];
}

const SLUR = /\bmidg[ie]ts?\b|\bmidgit+s?\b|\bm[i1!]dg[e3]ts?\b/i;
// "Don't call me a midget", "I hate the word midget": a little person setting a boundary goes to review instead.
const SLUR_BOUNDARY = /\b(?:no|not|don'?t|do not|never|stop|hate|hates|offensive|word|term|called|call me|calling|say|said|aren'?t|isn'?t|nor)\b[^.!?\n]{0,25}$/i;
const DEVOTEE: Record<'dwarfism' | 'disability', RegExp[]> = {
  dwarfism: [
    /\b(?:dwarf|midget|little person|little people|lp|short people|small people) (?:fetish|chaser|porn|lover|lovers)\b/i,
    /\bfetish (?:for|about|with) (?:dwarfs?|midgets?|little (?:people|persons?|women|men)|short (?:people|women|men))\b/i,
  ],
  disability: [
    /\bdevotees?\b(?! (?:of|to) (?:god|christ|jesus|the lord|music|jazz|yoga))/i,
    /\b(?:amputee|amputees|stump|stumps|wheelchair|disability|disabled|paraplegic|quadriplegic|brace|cast) (?:fetish|chaser|chasers|lover|lovers|admirer|admirers)\b/i,
    /\bfetish (?:for|about|with) (?:amputees?|stumps?|wheelchairs?|disabled (?:people|women|men|girls|guys)|disabilities)\b/i,
  ],
};

/** Hard rules: what is clear enough to suspend without a person looking first. Empty when nothing applies. */
export function autoSuspendReasons(site: Site, m: Pick<Member, 'fields' | 'gender' | 'about' | 'displayName'>): NicheAutoSuspend[] {
  const kind = site.settings.niche?.kind;
  if (!kind) return [];
  const out: NicheAutoSuspend[] = [];
  const texts: [string, string][] = [['Display name', m.displayName ?? ''], ['About me', m.about ?? '']];
  for (const def of site.fields) if (def.type === 'text' && typeof m.fields[def.key] === 'string') texts.push([def.label, m.fields[def.key] as string]);
  const negatedAt = (text: string, at: number, len: number) =>
    /\b(?:no|not|non|don'?t|do not|never|without|anti|zero|nor|aren'?t|isn'?t)\b[^.!?\n]{0,20}$/i.test(text.slice(Math.max(0, at - 30), at))
    || /^[\s,:-]{0,3}(?:are |is |need )?(?:not welcome|not allowed|need not apply|not apply|unwelcome|not wanted|stay away|keep away|go away|move on|keep scrolling|swipe left)/i.test(text.slice(at + len, at + len + 30));
  const find = (re: RegExp, boundary: (t: string, at: number, len: number) => boolean) => {
    const sig: string[] = [];
    for (const [where, t] of texts) {
      for (const h of t.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
        if (boundary(t, h.index!, h[0].length)) continue;
        sig.push(`${where}: "${excerpt(t, h.index!, h[0].length)}"`);
        break;
      }
    }
    return sig;
  };
  if (kind === 'dwarfism') {
    const slur = find(SLUR, (t, at, len) => negatedAt(t, at, len) || SLUR_BOUNDARY.test(t.slice(Math.max(0, at - 40), at)) || /["“'‘]$/.test(t.slice(0, at)));
    if (slur.length) out.push({ code: 'slur', text: 'Suspended automatically: used the word "midget" on their profile.', signals: slur.slice(0, 3) });
    const h = typeof m.fields.height === 'number' ? m.fields.height : undefined;
    const stature = typeof m.fields.stature === 'string' ? m.fields.stature : undefined;
    const type = typeof m.fields.dwarfism_type === 'string' ? m.fields.dwarfism_type : undefined;
    const namesType = !!type && !NOT_A_TYPE.has(type);
    if (h !== undefined && Math.round(h / 2.54) >= TALL_MIN_INCHES) {
      // Jeff (Dec 12 2026): DateALittle is for little people and short-statured people while it grows. Members
      // 5'10" or taller can join, but are suspended at once, so the account (and its email) stays known and blocked.
      out.push({ code: 'too_tall', text: `Suspended automatically: height ${formatHeight(h, 'imperial')} is taller than 5'8". DateALittle is for little people and short-statured people.`,
        signals: [`Height: ${formatHeight(h, 'imperial')} (${h} cm)`, `Stature: ${stature ?? 'not answered'}`, `Gender: ${GENDER_LABEL[m.gender] ?? m.gender}`] });
    } else if (h !== undefined) {
      const ht = `${formatHeight(h, 'imperial')} (${h} cm)`;
      const facts = [`Stature: ${stature ?? 'not answered'}`, ...(type ? [`Type of dwarfism: ${type}`] : []), `Height: ${ht}`, `Gender: ${GENDER_LABEL[m.gender] ?? m.gender}`];
      const inches = Math.round(h / 2.54);
      if ((stature === 'Little person' || (namesType && stature !== 'Average height')) && inches >= forGender(m.gender, AUTO_STATURE_LIMITS.littleMinInches)) {
        out.push({ code: 'stature_far', text: `Suspended automatically: says ${namesType ? type : 'little person'}, but gives a height of ${ht}.`, signals: facts });
      } else if (stature === 'Short stature' && inches >= forGender(m.gender, AUTO_STATURE_LIMITS.shortMinInches)) {
        out.push({ code: 'stature_far', text: `Suspended automatically: says short stature, but gives a height of ${ht}.`, signals: facts });
      }
    }
  }
  if (kind === 'dwarfism') {
    for (const [where, t] of texts.slice(1)) {
      const a = notLittleAdmission(t, m.fields);
      if (a?.suspend) { out.push({ code: 'admits_not_lp', text: `Suspended automatically: ${a.what}.`, signals: [`${where}: "${a.excerpt}"`] }); break; }
    }
  }
  const dev = DEVOTEE[kind].flatMap((re) => find(re, negatedAt));
  if (dev.length) out.push({ code: 'devotee', text: kind === 'dwarfism' ? 'Suspended automatically: profile wording shows a fetish for little people.' : 'Suspended automatically: profile wording shows a disability fetish ("devotee").', signals: [...new Set(dev)].slice(0, 3) });
  return out;
}

// ---------------- "I'm not a little person, but..." (Dec 21 2026) ----------------
//
// Jeff: members who admit in About me or a message that they aren't little people ("I'm not a little person but...",
// "I'm average height", "I'm 6'1"") are gawkers and go at once. Short-statured members (who aren't little people
// but belong on the site) and members who name a little-person partner or family member go to review instead.

const NOT_LP = /\b(?:i'?m|i am|im|i'm)\s+(?:not|nt)\s+(?:a\s+|an\s+)?(?:little\s+(?:person|people|man|woman|guy|girl|lady)|lp|dwarf|midget|short\s+person)\b|\bnot\s+(?:a\s+|an\s+)?(?:little\s+person|lp|dwarf)\s+(?:myself|me)\b/i;
// "I'm average height" agrees with the "Average height" answer, so it is only a review hint, never a suspension.
const SAYS_AVERAGE = /\b(?:i'?m|i am|im)\s+(?:of\s+)?(?:an?\s+)?(?:average|normal|regular)[- ](?:height|sized?|stature)\b/i;
const SAYS_HEIGHT = /\b(?:i'?m|i am|im)\s+(?:about\s+|around\s+|almost\s+|nearly\s+|only\s+|just\s+)?([3-7])\s*(?:'|’|′|ft\.?|foot|feet)\s*(?:(1[01]|[0-9])\s*(?:"|”|″|''|in\.?|inch(?:es)?)?)?(?=[\s,.!?)]|$)|\b(?:i'?m|i am|im)\s+(?:about\s+|around\s+)?(1[0-9]{2}|2[0-2][0-9])\s*cm\b/i;

/** Whether a text admits the writer isn't a little person, and whether that is clear enough to suspend.
 *  fields: the member's profile answers (a short-stature answer turns "I'm not a little person" into review). */
export function notLittleAdmission(text: string, fields: Record<string, unknown> = {}): { suspend: boolean; what: string; excerpt: string } | null {
  if (!text) return null;
  const stature = typeof fields.stature === 'string' ? fields.stature : undefined;
  const type = typeof fields.dwarfism_type === 'string' ? fields.dwarfism_type : undefined;
  const statesCondition = stature === 'Little person' || stature === 'Short stature' || (!!type && !NOT_A_TYPE.has(type));
  const close = CLOSE_WORDS.test(text);
  const h = SAYS_HEIGHT.exec(text);
  if (h) {
    const inches = h[3] ? Math.round(Number(h[3]) / 2.54) : Number(h[1]) * 12 + Number(h[2] ?? 0);
    if (inches > 68 && inches <= 90) {
      return { suspend: true, what: `says in their own words they are ${h[3] ? `${h[3]} cm` : `${h[1]}'${h[2] ?? 0}"`}, taller than 5'8"`, excerpt: excerpt(text, h.index, h[0].length) };
    }
  }
  const n = NOT_LP.exec(text);
  if (!n) {
    const avg = SAYS_AVERAGE.exec(text);
    return avg ? { suspend: false, what: 'says in their own words they are average height', excerpt: excerpt(text, avg.index, avg[0].length) } : null;
  }
  // "I'm not a little person, I have short stature" is a short-statured member describing themselves.
  const shortSelf = /\bshort[- ]?stature|\bi'?m (?:short|small|petite)\b|\bi am (?:short|small|petite)\b/i.test(text);
  return { suspend: !statesCondition && !close && !shortSelf, what: 'says in their own words they are not a little person', excerpt: excerpt(text, n.index, n[0].length) };
}

/** Stable key for a set of hard-rule hits, so a reinstate holds until the profile says something new. */
export const autoSuspendKey = (hits: NicheAutoSuspend[]) => hits.flatMap((h) => [h.code, ...h.signals]).sort().join('|');

// ---------------- Inactive clean-up exception (Dec 2026) ----------------

/** Jeff (Dec 6 2026): the inactive clean-up on DateALittle keeps members who state dwarfism or short stature AND are 5'6" or shorter. */
export const INACTIVE_KEEP_MAX_INCHES = 66;

const NOT_A_DISABILITY = new Set<string>(['No disability', 'Prefer not to say']);

/** How an HFriends member answered "About my disability", for the inactive clean-up. Gawker patterns as in profileFlags. */
export function disabilityPick(m: Pick<Member, 'fields'>): 'specific' | 'gawker_all' | 'gawker_mixed' | 'no_disability' | 'prefer_not' | 'nothing' {
  const a = m.fields.accessibility;
  const v = Array.isArray(a) ? (a as string[]) : typeof a === 'string' ? [a] : [];
  const real = v.filter((c) => !NOT_A_DISABILITY.has(c));
  if (!v.length) return 'nothing';
  if (v.includes('No disability') && real.length) return 'gawker_mixed';
  if (real.length >= DISABILITY_ALL_MIN) return 'gawker_all';
  if (real.length) return 'specific';
  return v.includes('No disability') ? 'no_disability' : 'prefer_not';
}

/**
 * Whether an inactive member is kept by the niche exception.
 * DateALittle: 'short' when they say little person or short stature, or name a type of dwarfism, and the height shows
 * as 5'6" or less; 'short_no_height' when they say so but gave no height.
 * HFriends (Jeff, Dec 6 2026): 'disability' when they select a specific disability (disabilityPick 'specific'); the
 * gawker patterns (8+ boxes, or "No disability" plus others), "Prefer not to say" and nothing selected are not kept. Otherwise null; other sites have no exception.
 */
export function inactiveKeep(site: Site, m: Pick<Member, 'fields'>, maxInches = INACTIVE_KEEP_MAX_INCHES): 'short' | 'short_no_height' | 'disability' | null {
  const kind = site.settings.niche?.kind;
  if (kind === 'disability') return disabilityPick(m) === 'specific' ? 'disability' : null;
  if (kind !== 'dwarfism') return null;
  const stature = typeof m.fields.stature === 'string' ? m.fields.stature : undefined;
  const type = typeof m.fields.dwarfism_type === 'string' ? m.fields.dwarfism_type : undefined;
  const says = stature === 'Little person' || stature === 'Short stature' || (!!type && !NOT_A_TYPE.has(type));
  if (!says) return null;
  const h = typeof m.fields.height === 'number' && m.fields.height > 0 ? m.fields.height : undefined;
  if (h === undefined) return 'short_no_height';
  return Math.round(h / 2.54) <= maxInches ? 'short' : null;
}

// ---------------- Tall members clean-up (Dec 2026) ----------------

/** Jeff (Dec 12 2026, tightened Dec 21 2026): DateALittle only. Members whose height shows as taller than 5'8" come off
 *  the site, so it really caters to little people and short-statured people. Height shows rounded to the inch. */
export const TALL_MIN_INCHES = 69;

/** Height in whole inches as the profile shows it, or undefined when none was given. */
export function shownInches(cm: unknown): number | undefined {
  return typeof cm === 'number' && cm > 0 ? Math.round(cm / 2.54) : undefined;
}

const LP_WORDS = /\b(?:little (?:people|person|ladies|lady|guys?|men|women)|LPs?|dwarf(?:s|ism)?|achondroplasia|short[- ]stature|midgets?)\b/i;
const CLOSE_WORDS = /\b(?:my|our) (?:late |ex[- ]?)?(?:wife|husband|hubby|partner|girlfriend|boyfriend|fianc[eé]e?|spouse|son|daughter|kids?|child(?:ren)?|mom|mother|dad|father|brother|sister|sibling|nephew|niece|grand(?:son|daughter|kids?|children))\b/i;

/** What a tall member's About me says about little people: 'close' when it also names a partner or family member
 *  (maybe the partner or parent of someone with dwarfism), 'mentions' otherwise, null when it says nothing. */
export function lpMention(about: unknown): 'close' | 'mentions' | null {
  if (typeof about !== 'string' || !LP_WORDS.test(about)) return null;
  return CLOSE_WORDS.test(about) ? 'close' : 'mentions';
}
