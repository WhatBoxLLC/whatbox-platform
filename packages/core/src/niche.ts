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
  code: 'stature_short' | 'stature_tall' | 'stature_borderline' | 'stature_mixed' | 'disability_mixed' | 'disability_all' | 'couple_third' | 'fetish' | 'ai_gawker' | 'group_chat_contact' | 'group_chat_scam' | 'id_age' | 'id_reuse' | 'taught' | 'photo_stature';
  reason: string;
  signals: string[];
}

const isWomanish = (g: Gender) => g === 'woman' || g === 'trans_ftm';
const isManish = (g: Gender) => g === 'man';

/** Heights in cm. "Average height" members this short, or little people this tall, get a second look. */
export const STATURE_LIMITS = {
  /** Says average height, but 4'6" or shorter. */
  averageMax: 137,
  /** Says little person (or names a dwarfism type), but at least this tall: women 5'2", men 5'4", everyone else 5'3". */
  littleMin: { woman: 157, man: 163, other: 160 },
  /** Says short stature (no dwarfism), but at least: women 5'5", men 5'9", everyone else 5'7". */
  shortMin: { woman: 165, man: 175, other: 170 },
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
  return flags;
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

/** Heights far enough above the condition that it can't be a typo of a real answer (cm). */
export const AUTO_STATURE_LIMITS = {
  /** Little person or a named dwarfism type, at 5'8" or taller: nobody with dwarfism is that tall. */
  littleMin: 173,
  /** Short stature at women 5'8", men 6'0", everyone else 5'10" or taller. */
  shortMin: { woman: 173, man: 183, other: 178 },
};

export interface NicheAutoSuspend {
  code: 'slur' | 'stature_far' | 'devotee' | 'too_tall';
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
      out.push({ code: 'too_tall', text: `Suspended automatically: height ${formatHeight(h, 'imperial')} is 5'10" or taller. DateALittle is for little people and short-statured people.`,
        signals: [`Height: ${formatHeight(h, 'imperial')} (${h} cm)`, `Stature: ${stature ?? 'not answered'}`, `Gender: ${GENDER_LABEL[m.gender] ?? m.gender}`] });
    } else if (h !== undefined) {
      const ht = `${formatHeight(h, 'imperial')} (${h} cm)`;
      const facts = [`Stature: ${stature ?? 'not answered'}`, ...(type ? [`Type of dwarfism: ${type}`] : []), `Height: ${ht}`, `Gender: ${GENDER_LABEL[m.gender] ?? m.gender}`];
      if ((stature === 'Little person' || (namesType && stature !== 'Average height')) && h >= AUTO_STATURE_LIMITS.littleMin) {
        out.push({ code: 'stature_far', text: `Suspended automatically: says ${namesType ? type : 'little person'}, but gives a height of ${ht}.`, signals: facts });
      } else if (stature === 'Short stature' && h >= forGender(m.gender, AUTO_STATURE_LIMITS.shortMin)) {
        out.push({ code: 'stature_far', text: `Suspended automatically: says short stature, but gives a height of ${ht}.`, signals: facts });
      }
    }
  }
  const dev = DEVOTEE[kind].flatMap((re) => find(re, negatedAt));
  if (dev.length) out.push({ code: 'devotee', text: kind === 'dwarfism' ? 'Suspended automatically: profile wording shows a fetish for little people.' : 'Suspended automatically: profile wording shows a disability fetish ("devotee").', signals: [...new Set(dev)].slice(0, 3) });
  return out;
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

/** Jeff (Dec 12 2026): DateALittle only. Members whose height shows as 5'10" or taller come off the site, so it really
 *  caters to little people and short-statured people while it grows. Height shows rounded to the inch (cmToFeetInches). */
export const TALL_MIN_INCHES = 70;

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
