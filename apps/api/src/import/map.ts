// How answers on the old sites become AfterH profile fields on the new platform.
// Pure functions, unit tested in test/import-map.test.ts. See infra/import-members.md for the table.
import type { Gender } from '@whatbox/core';
import type { SrcGender } from './bundle';

const uniq = <T>(xs: T[]) => [...new Set(xs)];
/** SkaDate stores multi-choice answers as a bitmask of the option values (1, 2, 4, 8...). */
export const bits = (n: number | null | undefined): number[] => {
  const out: number[] = [];
  for (let b = 1, v = Number(n ?? 0); b <= v && b > 0; b *= 2) if (v & b) out.push(b);
  return out;
};

// ---------- STD status (AfterH "hsv_status", multi-select) ----------

/** Old site "STD Type": colon-separated, e.g. "HSV 1 - Orally:HSV 2 - Genitally". */
export function legacyStatus(answer: string | undefined): string[] | undefined {
  if (!answer) return undefined;
  const out = answer.split(':').map((s) => s.trim()).filter(Boolean).map((s) =>
    /^HSV\s*1/i.test(s) ? 'HSV-1' : /^HSV\s*2/i.test(s) ? 'HSV-2' : /^HPV/i.test(s) ? 'HPV' : 'Other');
  return out.length ? uniq(out) : undefined;
}

const SKA_STATUS: Record<number, string> = { 1: 'HSV-1', 2: 'HSV-2', 4: 'Herpes (type unsure)', 8: 'HPV', 16: 'Other' };
export function skadateStatus(mask: number | undefined): string[] | undefined {
  const out = bits(mask).map((b) => SKA_STATUS[b]).filter(Boolean);
  return out.length ? uniq(out) : undefined;
}

// ---------- Relationship goal ("Here for", multi-select) ----------
// Old sites allowed several, and so does "Here for" now: keep them all, most committed first.
const GOAL_RANK = ['Long-term', 'Dating', 'Casual dating', 'Friendship'];
const pickGoals = (xs: string[]) => { const out = GOAL_RANK.filter((g) => xs.includes(g)); return out.length ? out : undefined; };

export function legacyGoal(answer: string | undefined): string[] | undefined {
  if (!answer) return undefined;
  const map: Record<string, string> = { 'Something serious': 'Long-term', Dates: 'Dating', Sex: 'Casual dating', Friendship: 'Friendship', Chat: 'Friendship' };
  return pickGoals(answer.split(':').map((s) => map[s.trim()]).filter(Boolean));
}
const SKA_GOAL: Record<number, string> = { 1: 'Dating', 4: 'Dating', 8: 'Friendship', 16: 'Long-term', 32: 'Long-term' };
export const skadateGoal = (mask: number | undefined) => pickGoals(bits(mask).map((b) => SKA_GOAL[b]).filter(Boolean));

// ---------- Kids ----------
// The old sites asked "Have Kids" (pick several: No / Yes - at home full-time / part-time / but not at home) and
// "Want Kids" (Yes / No / Not Sure), and in "About My Match" which kids they'd accept in a partner.
/** "Yes - but not at home" from someone 45 or older is almost always grown children. */
export function legacyKids(have: string | undefined, age?: number): string | undefined {
  if (!have) return undefined;
  if (!/^yes|:yes/i.test(have)) return 'No kids';
  if (/full-time/i.test(have)) return 'Have kids full-time';
  if (/part-time/i.test(have)) return 'Have kids part-time';
  return age !== undefined && age >= 45 ? 'Adult children' : 'Have kids, not living with me';
}
/** "Plans for kids" from Want Kids. Someone who doesn't want kids but would date a parent: "yours are welcome". */
export function legacyKidsPlans(have: string | undefined, want: string | undefined, partnerKids?: string): string | undefined {
  const parent = /^yes|:yes/i.test(have ?? '');
  const w = (want ?? '').trim().toLowerCase();
  if (w === 'yes') return parent ? 'Want more kids' : 'Want kids';
  if (w === 'not sure') return 'Not sure yet';
  if (w === 'no') return parent ? "Don't want more kids" : /yes/i.test(partnerKids ?? '') ? "Don't want my own, yours are welcome" : "Don't want kids";
  return undefined;
}

// ---------- Education ----------
// Question 15 (single) and its "About My Match" twin (pick several, colon-separated). Same six choices on all three sites.
const EDUCATION: Record<string, string> = {
  'high school': 'High school', 'some college': 'Some college', "associate's degree": "Associate's degree",
  "bachelor's degree": "Bachelor's degree", 'graduate degree': 'Graduate degree', 'ph.d/post doctoral': 'Doctorate',
};
export function legacyEducation(a: string | undefined): string | undefined {
  return EDUCATION[(a ?? '').trim().toLowerCase()];
}
/** Every old level ticked means it didn't matter to them. */
export function legacyEducationWanted(a: string | undefined): string[] | undefined {
  const picked = [...new Set((a ?? '').split(':').map(legacyEducation).filter((v): v is string => !!v))];
  if (!picked.length) return undefined;
  return picked.length === Object.keys(EDUCATION).length ? ["Doesn't matter"] : picked;
}

// ---------- Smoking / drinking ----------
export function legacySmoking(a: string | undefined) {
  if (!a) return undefined;
  return a === 'No' ? 'Never' : a === 'Sometimes' ? 'Sometimes' : 'Regularly';
}
export function legacyDrinking(a: string | undefined) {
  if (!a) return undefined;
  return a === 'No' ? 'Never' : a === 'Only in company' ? 'Socially' : 'Regularly';
}
// SkaDate: 1 Never, 2 Quit, 4 Rarely, 8 Socially, 16 Often, 32 Very often
export function skadateSmoking(v: number | undefined) {
  return !v ? undefined : v <= 2 ? 'Never' : v <= 8 ? 'Sometimes' : 'Regularly';
}
export function skadateDrinking(v: number | undefined) {
  return !v ? undefined : v <= 2 ? 'Never' : v <= 8 ? 'Socially' : 'Regularly';
}

// ---------- Body type ----------
// The old sites' question 3: Slender, Average, Muscular, Thick, A few extra pounds, Large. "Large" now reads "Plus-size".
const BODY_TYPES: Record<string, string> = {
  slender: 'Slender', average: 'Average', muscular: 'Muscular', thick: 'Thick', 'a few extra pounds': 'A few extra pounds', large: 'Plus-size',
};
export function legacyBodyType(a: string | undefined): string | undefined {
  return BODY_TYPES[(a ?? '').trim().toLowerCase()];
}

// ---------- Height (stored in cm) ----------
export function legacyHeight(a: string | undefined): number | undefined {
  const m = /(\d{2,3})\s*cm/i.exec(a ?? '');
  return m ? Number(m[1]) : undefined;
}
/** SkaDate height option n is 3'0" + (n - 1) inches. */
export function skadateHeight(v: number | undefined): number | undefined {
  return v && v > 0 && v < 60 ? Math.round((35 + v) * 2.54) : undefined;
}

// ---------- Interests (SkaDate "Favorite way to spend time") ----------
const SKA_INTERESTS: Record<number, string> = {
  1: 'Reading', 8: 'Live music', 64: 'Hiking', 128: 'Fitness', 2048: 'Reading', 8192: 'Live music',
  65536: 'Cooking', 131072: 'Camping', 262144: 'Fitness', 524288: 'Gaming', 1048576: 'Travel', 4194304: 'Movies',
};
export function skadateInterests(mask: number | undefined): string[] | undefined {
  const out = uniq(bits(mask).map((b) => SKA_INTERESTS[b]).filter(Boolean));
  return out.length ? out : undefined;
}

// ---------- Gender ----------
/** Old site: 1 man, 2 woman, 3 couple. */
export const legacyGender = (g: number | null | undefined): SrcGender | null => (g === 1 ? 'man' : g === 2 ? 'woman' : g === 3 ? 'couple' : null);
/** SkaDate "sex" / "match_sex" bitmask: 1 male, 2 female, 4 couple. */
export const skadateGenders = (mask: number | undefined): SrcGender[] =>
  bits(mask).map((b): SrcGender | null => (b === 1 ? 'man' : b === 2 ? 'woman' : b === 4 ? 'couple' : null)).filter((g): g is SrcGender => !!g);

/** Couples aren't a profile type on the new platform yet, so they drop out of "looking for". */
export function seekingFor(gender: Gender, seeking: SrcGender[]): Gender[] {
  const s = uniq(seeking.filter((g): g is Gender => g !== 'couple'));
  if (s.length) return s;
  return gender === 'woman' ? ['man'] : gender === 'man' ? ['woman'] : ['woman', 'man', 'nonbinary'];
}

// ---------- Text ----------
/** Plain text from an old profile or message: tags removed, entities decoded, whitespace tidied. */
export function cleanText(s: string | null | undefined): string {
  return (s ?? '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** "About me", with who they'd like to meet as a second paragraph. Kept under the new 2,000 character limit. */
export function joinAbout(about: string[], meet: string | undefined, max = 2000): string {
  const parts = uniq(about.map(cleanText).filter(Boolean));
  const m = cleanText(meet);
  if (m) parts.push(`Who I'd like to meet: ${m}`);
  const s = parts.join('\n\n');
  return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + '…';
}

/** Display names on the new platform: the old public username, tidied and capped. */
/** SkaDate makes up short names like "h6jm" or "9b5kcu0s" at signup. Real picks like "mike77" are kept. */
export function looksGenerated(username: string): boolean {
  if (!/^[a-z0-9]{3,10}$/.test(username)) return false;
  if (!/[aeiouy]/.test(username)) return true;
  return /\d/.test(username.replace(/\d+$/, '')); // a digit somewhere other than the end
}

export function displayNameFrom(username: string): string {
  const s = username.replace(/[_.]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (s || 'Member').slice(0, 30);
}

// ---------- Countries ----------
const ALIASES: Record<string, string> = {
  'united states': 'US', usa: 'US', 'united states of america': 'US', 'russian federation': 'RU', russia: 'RU',
  'united kingdom': 'GB', uk: 'GB', 'great britain': 'GB', 'korea, republic of': 'KR', 'south korea': 'KR',
  'viet nam': 'VN', 'iran, islamic republic of': 'IR', 'czech republic': 'CZ', 'puerto rico': 'PR',
};
let byName: Map<string, string> | undefined;
/** Country name as the old site stored it ("United States") to an ISO code ("US"). */
export function countryCode(name: string | null | undefined): string | undefined {
  const n = (name ?? '').trim().toLowerCase();
  if (!n) return undefined;
  if (/^[a-z]{2}$/.test(n)) return n.toUpperCase();
  if (ALIASES[n]) return ALIASES[n];
  if (!byName) {
    byName = new Map();
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      try { const label = dn.of(code); if (label && label !== code) byName.set(label.toLowerCase(), code); } catch { /* not a region */ }
    }
  }
  return byName.get(n);
}

export const isoDate = (d: Date | string | number | null | undefined): string | undefined => {
  if (d === null || d === undefined || d === '') return undefined;
  const t = typeof d === 'number' ? new Date(d * 1000) : new Date(d);
  return Number.isFinite(t.getTime()) ? t.toISOString() : undefined;
};

// ---------- Site-specific question 20 (and 21) on the old sites ----------

/** HFriends "Type of Disability" (q20) and "Type of Disorder" (q21) to the broad "About my disability" categories.
 *  "No Disability" (q20) becomes "No disability"; picking it with other disabilities is kept as-is
 *  so the review check can flag it (the old form let people tick every box). */
export function legacyAccessibility(disability: string | undefined, disorder: string | undefined): string[] | undefined {
  const out: string[] = [];
  let none = false;
  const parts = [...(disability ?? '').split(':').map((x) => ['q20', x] as const), ...(disorder ?? '').split(':').map((x) => ['q21', x] as const)];
  for (const [q, raw] of parts) {
    const s = raw.trim().toLowerCase();
    if (!s) continue;
    // "None" under Type of Disorder only means no disorder; "No Disability" is the real "none"
    if (s === 'none' || s === 'no disability') { if (q === 'q20') none = true; continue; }
    if (/paraplegic|quadriplegic|hemiplegic|spinal|spina bifida/.test(s)) out.push('Wheelchair user');
    else if (/mobility|polio|muscular dystrophy|arthrogryposis|charcot|cerebral palsy/.test(s)) out.push('Uses a mobility aid');
    else if (/amputee/.test(s)) out.push('Limb difference or amputee');
    else if (/physically|brittle bone|osteogenesis/.test(s)) out.push('Other physical disability');
    else if (/hearing/.test(s)) out.push('Deaf or hard of hearing');
    else if (/vision/.test(s)) out.push('Blind or low vision');
    else if (/speech/.test(s)) out.push('Speech or communication');
    else if (/learning/.test(s)) out.push('Learning or intellectual disability');
    else if (/asperger/.test(s)) out.push('Neurodivergent');
    else if (/bi ?polar|depression|anxiety|schizophrenia|personality/.test(s)) out.push('Mental health');
    else if (/^other$/.test(s)) out.push('Other');
    else out.push('Chronic illness');
  }
  if (none) out.push('No disability');
  return out.length ? uniq(out) : undefined;
}

/** DateALittle "Dwarfism Type" (q20, one answer) to "Stature" and "Type of dwarfism". */
export function legacyStature(answer: string | undefined): { stature?: string; type?: string } {
  const s = (answer ?? '').trim();
  if (!s) return {};
  if (/^none$/i.test(s)) return { stature: 'Average height' };
  if (/^short stature$/i.test(s)) return { stature: 'Short stature', type: 'Not sure / no diagnosis' };
  return { stature: 'Little person', type: legacyDwarfismType(s) };
}

/** Old DateALittle type names to the new list (rare or lethal types become "Another type"). */
export function legacyDwarfismType(s: string): string {
  const t = s.toLowerCase();
  const rules: [RegExp, string][] = [
    [/^hypochondroplasia/, 'Hypochondroplasia'], [/^pseudoachondroplasia/, 'Pseudoachondroplasia'],
    [/^achondroplasia|saddan/, 'Achondroplasia'], [/diastrophic/, 'Diastrophic dysplasia'],
    [/corner fracture|\(smd|kozlowski/, 'Spondylometaphyseal dysplasia (SMD)'],
    [/strudwick|spondyloepimetaphyseal dysplasias$/, 'Spondyloepimetaphyseal dysplasia (SEMD)'],
    [/\(sed|sedc|sedt|spondyloepimetaphyseal/, 'Spondyloepiphyseal dysplasia (SED)'],
    [/multiple epiphyseal/, 'Multiple epiphyseal dysplasia (MED)'], [/^metaphyseal/, 'Metaphyseal chondrodysplasia'],
    [/acromesomelic/, 'Acromesomelic dysplasia'], [/^mesomelic/, 'Mesomelic dysplasia'], [/campomelic/, 'Campomelic dysplasia'],
    [/chondrodysplasia punctata|conradi/, 'Chondrodysplasia punctata'], [/cleidocranial/, 'Cleidocranial dysplasia'],
    [/ellis van creveld/, 'Ellis-van Creveld syndrome'], [/kniest/, 'Kniest dysplasia'], [/larsen/, 'Larsen syndrome'],
    [/weill/, 'Leri-Weill dyschondrosteosis'], [/metatropic/, 'Metatropic dysplasia'], [/osteogenesis imperfecta/, 'Osteogenesis imperfecta (OI)'],
    [/morquio/, 'Morquio syndrome (MPS IV)'], [/mps|mucopolysacchar|hurler|hunter/, 'Other mucopolysaccharidosis (MPS)'],
    [/primordial|seckel/, 'Primordial dwarfism (MOPD, Seckel)'], [/russell-silver/, 'Russell-Silver syndrome'], [/turner/, 'Turner syndrome'],
    [/growth hormone/, 'Growth hormone deficiency'], [/laron/, 'Laron syndrome'],
    [/pituitary|hypopituitary|hypothyroid|precocious/, 'Pituitary or hormonal'], [/hypophosphat|rickets/, 'Hypophosphatemia or rickets'],
  ];
  return rules.find(([re]) => re.test(t))?.[1] ?? 'Another type';
}
