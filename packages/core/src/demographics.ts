// Admin "Demographics" page (Jeff, Dec 24 2026): graphs of who a site's members are. Gender, age groups, who they want
// to meet, height, and every pick-from-a-list profile question the site asks.
//
// One site's numbers come from that site's own database. The All sites page adds up finished counts only
// (mergeDemographics); member lists stay one section per site. Pure functions, tested in test/demographics.test.ts.
import { couplesOn, fieldValues, isCouple, mixOf } from './couples';
import { cmToFeetInches } from './rules';
import { normalizeFieldValue } from './seed';
import { COUPLE_MIXES, GENDERS, type Gender, type KpiDetailPerson, type Member, type ProfileFieldDef, type Site } from './types';

/** Who is counted. current: not suspended. active30: current and seen in the last 30 days. all: suspended too, the
 *  same people as the dashboard's Total members. Deleted accounts are never counted. */
export type DemographicsWho = 'current' | 'active30' | 'all';
export const DEMOGRAPHICS_WHO: DemographicsWho[] = ['current', 'active30', 'all'];

/** The parts of a member record the graphs need. */
export type DemographicRow = Pick<Member, 'id' | 'gender' | 'birthYear' | 'seeking' | 'seekingCouples' | 'kind' | 'partner' | 'fields' | 'profileComplete' | 'displayName' | 'imported'>;

export interface DemographicBar {
  /** Stable key for the list request; '' = not answered. */
  key: string;
  label: string;
  n: number;
}
export interface DemographicGroup {
  key: string;
  title: string;
  /** Members who answered. Percentages are of these. */
  answered: number;
  /** Members can be in more than one bar, so the bars can add up to more than `answered`. */
  multi: boolean;
  /** scale: bars keep their order (ages, income). count: biggest first. */
  sort: 'scale' | 'count';
  /** Without the "not answered" bar, which is `missing`. */
  bars: DemographicBar[];
  missing: number;
}
export interface Demographics {
  who: DemographicsWho;
  total: number;
  /** Members with a finished profile. */
  complete: number;
  /** Couple profiles; each partner is counted for gender, age and the questions partners answer separately. */
  couples: number;
  /** Members by exact age, so a median can be worked out across sites too. */
  ages: Record<number, number>;
  groups: DemographicGroup[];
}
/** One page of the members behind one bar. */
export interface DemographicList { label: string; total: number; page: number; perPage: number; people: KpiDetailPerson[] }

export const AGE_GROUPS: { key: string; label: string; min: number; max: number }[] = [
  { key: '18-24', label: '18–24', min: 18, max: 24 },
  { key: '25-34', label: '25–34', min: 25, max: 34 },
  { key: '35-44', label: '35–44', min: 35, max: 44 },
  { key: '45-54', label: '45–54', min: 45, max: 54 },
  { key: '55-64', label: '55–64', min: 55, max: 64 },
  { key: '65+', label: '65+', min: 65, max: 150 },
];
/** Age by gender puts everyone who isn't "Woman" or "Man" in one series, so each age still has a readable bar. */
export const AGE_GENDERS = [{ key: 'woman', label: 'Women' }, { key: 'man', label: 'Men' }, { key: 'other', label: 'Non-Binary and trans' }];
const ageGender = (g: Gender) => (g === 'woman' || g === 'man' ? g : 'other');

const HEIGHTS: { key: string; label: string; max: number }[] = [ // max: total inches, inclusive
  { key: '<48', label: 'Under 4′ 0″', max: 47 },
  { key: '48', label: '4′ 0″ to 4′ 5″', max: 53 },
  { key: '54', label: '4′ 6″ to 4′ 11″', max: 59 },
  { key: '60', label: '5′ 0″ to 5′ 5″', max: 65 },
  { key: '66', label: '5′ 6″ to 5′ 11″', max: 71 },
  { key: '72+', label: '6′ 0″ and over', max: Infinity },
];

/** Answers that are no longer (or never were) one of the question's choices. */
export const OLDER_ANSWER = '~older';
const PREFER_NOT = 'Prefer not to say';

// New accounts and imported members with gaps are stored with stand-in basics (a 30-year-old woman) until they finish
// their profile. Those stand-ins must not show up as real people in the graphs.
const basicsKnown = (m: DemographicRow) => m.profileComplete || !!m.imported || !!m.displayName;
const ageKnown = (m: DemographicRow) => m.birthYear > 0 && (m.profileComplete
  || (m.imported ? m.birthYear !== Number(m.imported.at.slice(0, 4)) - 30 : !!m.displayName));

interface GroupDef {
  key: string; title: string; multi: boolean; sort: 'scale' | 'count';
  options: { key: string; label: string }[];
  /** Always show every bar, even at 0, so a scale has no holes. */
  keepEmpty?: boolean;
  /** The bars a member is in; none = not answered. */
  of: (m: DemographicRow) => string[];
}

const uniq = (v: string[]) => [...new Set(v)];
/** The first person and, on a couple profile, the second. */
const people = (m: DemographicRow) => (isCouple(m) ? [m, m.partner!] : [m]);
const ageGroup = (birthYear: number, year: number) => AGE_GROUPS.find((g) => year - birthYear >= g.min && year - birthYear <= g.max)?.key;
const known = <T>(v: T | undefined): v is T => v !== undefined;

function fieldGroup(def: ProfileFieldDef): GroupDef | null {
  const base = { key: 'f:' + def.key, title: def.label };
  if (def.type === 'height') {
    return {
      ...base, multi: false, sort: 'scale', keepEmpty: true, options: HEIGHTS,
      of: (m) => uniq(fieldValues(def, m).map(Number).filter((cm) => cm > 0).map((cm) => {
        const { ft, inch } = cmToFeetInches(cm);
        return HEIGHTS.find((h) => ft * 12 + inch <= h.max)!.key;
      })),
    };
  }
  if (def.type === 'boolean') {
    return { ...base, multi: false, sort: 'scale', options: [{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }], of: (m) => uniq(fieldValues(def, m).map((v) => (v === true ? 'yes' : 'no'))) };
  }
  if (def.type !== 'select' && def.type !== 'multiselect') return null;
  const options = def.options ?? [];
  const multi = def.type === 'multiselect';
  return {
    ...base, multi,
    // Short single-choice lists are usually a scale (Never, Sometimes, Regularly); the rest read best biggest first.
    sort: multi || options.length > 9 ? 'count' : 'scale',
    options: [...options.map((o) => ({ key: o, label: o })), { key: OLDER_ANSWER, label: 'Older answers no longer offered' }],
    of: (m) => uniq(fieldValues(def, m)
      .flatMap((v) => { const now = normalizeFieldValue(def, v); return Array.isArray(now) ? now : [now]; })
      .filter((v) => v !== '' && v !== null && v !== undefined)
      .map((v) => (options.includes(String(v)) ? String(v) : OLDER_ANSWER))),
  };
}

function groupDefs(site: Pick<Site, 'fields' | 'settings'>, now: Date): GroupDef[] {
  const year = now.getUTCFullYear();
  const couples = couplesOn(site as Site);
  return [
    {
      key: 'gender', title: 'Gender', multi: false, sort: 'scale', keepEmpty: true, options: GENDERS.map((g) => ({ key: g.value, label: g.plural })),
      of: (m) => (basicsKnown(m) ? uniq(people(m).map((p) => p.gender)) : []),
    },
    {
      key: 'age', title: 'Age groups', multi: false, sort: 'scale', keepEmpty: true, options: AGE_GROUPS,
      of: (m) => (ageKnown(m) ? uniq(people(m).map((p) => ageGroup(p.birthYear, year)).filter(known)) : []),
    },
    {
      key: 'age_gender', title: 'Age groups by gender', multi: false, sort: 'scale', keepEmpty: true,
      options: AGE_GROUPS.flatMap((a) => AGE_GENDERS.map((g) => ({ key: `${a.key}|${g.key}`, label: `${g.label}, ${a.label}` }))),
      of: (m) => (ageKnown(m) && basicsKnown(m)
        ? uniq(people(m).map((p) => { const a = ageGroup(p.birthYear, year); return a && `${a}|${ageGender(p.gender)}`; }).filter(known)) : []),
    },
    {
      key: 'seeking', title: 'Who they want to meet', multi: true, sort: 'count',
      options: [...GENDERS.map((g) => ({ key: g.value as string, label: g.plural })), ...(couples ? COUPLE_MIXES.map((c) => ({ key: 'couple_' + c.value, label: c.label })) : [])],
      of: (m) => (basicsKnown(m) ? uniq([...(m.seeking ?? []), ...(couples ? (m.seekingCouples ?? []).map((c) => 'couple_' + c) : [])]) : []),
    },
    ...(couples ? [{
      key: 'kind', title: 'Single or couple', multi: false, sort: 'scale' as const,
      options: [{ key: 'single', label: 'Single person' }, ...COUPLE_MIXES.map((c) => ({ key: c.value as string, label: c.label }))],
      of: (m: DemographicRow) => (basicsKnown(m) ? [mixOf(m) ?? 'single'] : []),
    }] : []),
    ...[...site.fields].sort((a, b) => a.order - b.order).map(fieldGroup).filter((g): g is GroupDef => !!g),
  ];
}

/** Biggest first; "Prefer not to say" and older answers go last whatever their size. */
const tail = (b: DemographicBar) => (b.key === OLDER_ANSWER ? 2 : b.label === PREFER_NOT ? 1 : 0);
const order = (bars: DemographicBar[], sort: 'scale' | 'count') =>
  (sort === 'scale' ? bars : [...bars].sort((a, b) => tail(a) - tail(b) || b.n - a.n || a.label.localeCompare(b.label)));

/** Counts one site's members for every graph. */
export function countDemographics(site: Pick<Site, 'fields' | 'settings'>, rows: DemographicRow[], who: DemographicsWho, now: Date): Demographics {
  const year = now.getUTCFullYear();
  const ages: Record<number, number> = {};
  for (const m of rows) if (ageKnown(m)) for (const p of people(m)) ages[year - p.birthYear] = (ages[year - p.birthYear] ?? 0) + 1;
  return {
    who, total: rows.length, complete: rows.filter((m) => m.profileComplete).length, couples: rows.filter(isCouple).length, ages,
    groups: groupDefs(site, now).map((g) => {
      const n = new Map<string, number>();
      let answered = 0;
      for (const m of rows) {
        const keys = g.of(m);
        if (keys.length) answered++;
        for (const k of keys) n.set(k, (n.get(k) ?? 0) + 1);
      }
      const bars = g.options.map((o) => ({ key: o.key, label: o.label, n: n.get(o.key) ?? 0 })).filter((b) => g.keepEmpty || b.n);
      return { key: g.key, title: g.title, multi: g.multi, sort: g.sort, answered, missing: rows.length - answered, bars: order(bars, g.sort) };
    }),
  };
}

/** The members behind one bar ('' = not answered), in the order given. Null when there is no such graph or bar. */
export function demographicMembers(site: Pick<Site, 'fields' | 'settings'>, rows: DemographicRow[], group: string, bar: string, now: Date): { label: string; ids: string[] } | null {
  const g = groupDefs(site, now).find((x) => x.key === group);
  const o = bar === '' ? { label: 'Not answered' } : g?.options.find((x) => x.key === bar);
  if (!g || !o) return null;
  return { label: `${g.title}: ${o.label}`, ids: rows.filter((m) => { const keys = g.of(m); return bar === '' ? !keys.length : keys.includes(bar); }).map((m) => m.id) };
}

/** Adds up finished counts from several sites. A question asked on only some sites counts only those sites' members. */
export function mergeDemographics(list: Demographics[]): Demographics {
  const out: Demographics = { who: list[0]?.who ?? 'current', total: 0, complete: 0, couples: 0, ages: {}, groups: [] };
  for (const d of list) {
    out.total += d.total; out.complete += d.complete; out.couples += d.couples;
    for (const [a, n] of Object.entries(d.ages)) out.ages[Number(a)] = (out.ages[Number(a)] ?? 0) + n;
    for (const g of d.groups) {
      const x = out.groups.find((y) => y.key === g.key);
      if (!x) { out.groups.push({ ...g, bars: g.bars.map((b) => ({ ...b })) }); continue; }
      x.answered += g.answered; x.missing += g.missing; x.multi ||= g.multi;
      if (g.sort === 'count') x.sort = 'count';
      g.bars.forEach((b, i) => {
        const y = x.bars.find((z) => z.key === b.key);
        if (y) { y.n += b.n; return; }
        // Keep a scale in order: put a bar only this site has right after the one before it here.
        const before = g.bars.slice(0, i).reverse().map((p) => x.bars.findIndex((z) => z.key === p.key)).find((p) => p >= 0);
        x.bars.splice(before === undefined ? 0 : before + 1, 0, { ...b });
      });
    }
  }
  for (const g of out.groups) g.bars = order(g.bars, g.sort);
  return out;
}

export function medianAge(ages: Record<number, number>): number | null {
  const list = Object.entries(ages).map(([a, n]) => [Number(a), n] as const).sort((a, b) => a[0] - b[0]);
  const total = list.reduce((s, [, n]) => s + n, 0);
  if (!total) return null;
  let seen = 0;
  for (const [a, n] of list) { seen += n; if (seen * 2 >= total) return a; }
  return null;
}
