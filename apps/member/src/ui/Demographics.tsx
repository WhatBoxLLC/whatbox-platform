// Admin "Demographics": graphs of who the members are, for one site or every site added up (demographics.ts in core).
// Every bar opens the members behind it. On All sites only the counts are added up; member lists stay one per site.
import {
  AGE_GENDERS, AGE_GROUPS, ApiError, medianAge, mergeDemographics,
  type AdminApi, type DemographicBar, type DemographicGroup, type Demographics, type DemographicsWho,
} from '@whatbox/core';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { MembersByPlace, Sheet, SiteMemberList, type PlaceSite } from './Dashboard';
import { Btn, Card, ErrorText, H, Loading, Segmented, Txt, useTheme, useWide } from './kit';

const WHO: { value: DemographicsWho; label: string }[] = [
  { value: 'current', label: 'Current' }, { value: 'active30', label: 'Active 30 days' }, { value: 'all', label: 'With suspended' },
];
const WHO_NOTE: Record<DemographicsWho, string> = {
  current: 'Everyone on the site now. Suspended and deleted accounts are left out.',
  active30: 'Members seen in the last 30 days. Suspended and deleted accounts are left out.',
  all: 'Suspended accounts too, the same count as Total members on the dashboard. Deleted accounts are left out.',
};
// One color per gender, the same in every graph. Checked for color-blind separation in this order; every bar also has its number.
const GENDER_COLORS: Record<string, string> = { woman: '#F47230', man: '#257DE0', nonbinary: '#00B894', trans_mtf: '#F2A600', trans_ftm: '#EE7FAC', other: '#00B894' };
const TOP = 8; // longer lists open with "Show all"

const num = (n: number) => n.toLocaleString('en-US');
const pct = (n: number, of: number) => {
  if (!of || !n) return '0%';
  const p = (n / of) * 100;
  return p < 1 ? 'under 1%' : `${Math.round(p)}%`;
};

type Pick = { group: string; bar: string; title: string; n: number };
type SiteResult = { site: PlaceSite; d: Demographics };

export function DemographicsView({ api, sites, onOpenMember, memberOpen }: {
  api: AdminApi; sites: PlaceSite[]; onOpenMember: (siteId: string, memberId: string) => void; memberOpen?: boolean;
}) {
  const wide = useWide();
  const [who, setWho] = useState<DemographicsWho>('current');
  const [rows, setRows] = useState<SiteResult[] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [places, setPlaces] = useState(false);
  const siteKey = sites.map((s) => s.siteId).join(',');
  useEffect(() => {
    let live = true;
    setRows(null); setFailed([]); setPick(null);
    Promise.all(sites.map((site) => api.demographics(site.siteId, who).then((d) => ({ site, d }), (e) => ({ site, error: e instanceof ApiError ? e.message : '' }))))
      .then((r) => {
        if (!live) return;
        setRows(r.flatMap((x) => ('d' in x ? [x] : [])));
        setFailed(r.flatMap((x) => ('d' in x ? [] : [x.site.name])));
      });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, siteKey, who]);
  const data = useMemo(() => (rows?.length ? mergeDemographics(rows.map((r) => r.d)) : null), [rows]);
  const many = sites.length > 1;
  const open = (g: DemographicGroup, b: { key: string; label: string; n: number }) => setPick({ group: g.key, bar: b.key, title: `${g.title}: ${b.label}`, n: b.n });
  /** All sites: a question only some sites ask says which ones. */
  const askedOn = (key: string) => {
    if (!many || !rows) return '';
    const on = rows.filter((r) => r.d.groups.some((g) => g.key === key));
    return on.length === rows.length ? '' : `Asked on ${on.map((r) => r.site.name).join(', ')}`;
  };
  const group = (key: string) => data?.groups.find((g) => g.key === key);
  const gender = group('gender'), age = group('age'), ageGender = group('age_gender');
  const rest = data?.groups.filter((g) => !['gender', 'age', 'age_gender'].includes(g.key)) ?? [];
  const half = { flexGrow: 1, flexShrink: 1, flexBasis: wide ? 340 : '100%', minWidth: 0 } as const;
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ maxWidth: '100%' }}><Segmented<DemographicsWho> value={who} onChange={setWho} options={WHO} /></View>
        <Btn label="By country and state ›" size="sm" kind="secondary" onPress={() => setPlaces(true)} />
      </View>
      <Txt sub size={14}>{WHO_NOTE[who]}</Txt>
      {failed.length ? <ErrorText error={`Could not load ${failed.join(', ')} right now.`} /> : null}
      {!rows ? <Loading /> : !data ? null : !data.total ? <Card pad={16}><Txt sub size={14}>No members to count.</Txt></Card> : (
        <>
          <Facts d={data} gender={gender} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {gender ? <View style={half}><GenderCard g={gender} onPick={(b) => open(gender, b)} /></View> : null}
            {age ? <View style={half}><AgeCard g={age} onPick={(b) => open(age, b)} /></View> : null}
          </View>
          {ageGender ? <AgeGenderCard g={ageGender} onPick={(b) => open(ageGender, b)} /> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {rest.map((g) => <View key={g.key} style={half}><BarsCard g={g} note={askedOn(g.key)} onPick={(b) => open(g, b)} /></View>)}
          </View>
          <Txt sub size={13}>
            {`Percentages are of the members who answered each question. Accounts that never finished sign-up count as not answered.${data.couples ? ` ${num(data.couples)} couple profile${data.couples === 1 ? ' is' : 's are'} counted once under each partner's answer.` : ''}`}
          </Txt>
        </>
      )}
      {pick && rows ? (
        <Sheet hidden={memberOpen} title={pick.title} sub={`${num(pick.n)} member${pick.n === 1 ? '' : 's'}${many ? ' across all sites' : ''}`} onClose={() => setPick(null)}>
          {rows.filter((r) => barCount(r.d, pick) > 0).map((r) => (
            <SiteMemberList key={r.site.siteId} site={r.site} heading={many} listKey={`${who}|${pick.group}|${pick.bar}`} empty="No members here now."
              fetchPage={(page) => api.demographicList(r.site.siteId, who, pick.group, pick.bar, page)} onOpenMember={onOpenMember} />
          ))}
        </Sheet>
      ) : null}
      {places ? <PlacesSheet api={api} sites={sites} hidden={memberOpen} onClose={() => setPlaces(false)} onOpenMember={onOpenMember} /> : null}
    </View>
  );
}

const barCount = (d: Demographics, p: Pick) => {
  const g = d.groups.find((x) => x.key === p.group);
  return !g ? 0 : p.bar === '' ? g.missing : g.bars.find((b) => b.key === p.bar)?.n ?? 0;
};

/** The dashboard's country / state breakdown. It always counts everyone in Total members, so ask for that total. */
function PlacesSheet({ api, sites, hidden, onClose, onOpenMember }: {
  api: AdminApi; sites: PlaceSite[]; hidden?: boolean; onClose: () => void; onOpenMember: (siteId: string, memberId: string) => void;
}) {
  const [total, setTotal] = useState<number | null>(null);
  // The same list for as long as the sheet is open, so it doesn't load again each time a profile opens on top.
  const [list] = useState(sites);
  useEffect(() => {
    let live = true;
    Promise.all(list.map((s) => api.memberPlaces(s.siteId).then((p) => p.total, () => 0))).then((n) => { if (live) setTotal(n.reduce((a, b) => a + b, 0)); });
    return () => { live = false; };
  }, [api, list]);
  if (total === null) return <Sheet title="Total members" onClose={onClose}><Loading /></Sheet>;
  return <MembersByPlace api={api} sites={list} total={total} hidden={hidden} onClose={onClose} onOpenMember={onOpenMember} />;
}

function Facts({ d, gender }: { d: Demographics; gender?: DemographicGroup }) {
  const n = (k: string) => gender?.bars.find((b) => b.key === k)?.n ?? 0;
  const women = n('woman'), men = n('man');
  const median = medianAge(d.ages);
  const ratio = women && men ? (men >= women ? `${(men / women).toFixed(1)} to 1` : `1 to ${(women / men).toFixed(1)}`) : '–';
  const facts = [
    { label: 'Members counted', value: num(d.total) },
    { label: 'Men to women', value: ratio },
    { label: 'Median age', value: median === null ? '–' : String(median) },
    { label: 'Finished their profile', value: pct(d.complete, d.total) },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {facts.map((f) => (
        <Card key={f.label} pad={16} style={{ gap: 4, flexGrow: 1, flexBasis: 150 }}>
          <Txt sub size={13}>{f.label}</Txt>
          <H size={26} level={3}>{f.value}</H>
        </Card>
      ))}
    </View>
  );
}

type OnPick = (b: { key: string; label: string; n: number }) => void;

function GraphCard({ g, note, onPick, children }: { g: DemographicGroup; note?: string; onPick: OnPick; children: ReactNode }) {
  const t = useTheme();
  return (
    <Card style={{ gap: 12, flexGrow: 1 }} pad={16}>
      <View style={{ gap: 2 }}>
        <Txt bold size={15}>{g.title}</Txt>
        <Txt sub size={13}>{[`${num(g.answered)} answered`, g.multi ? 'can pick more than one' : '', note].filter(Boolean).join(' · ')}</Txt>
      </View>
      {g.answered ? children : <Txt sub size={14}>Nobody has answered this yet.</Txt>}
      {g.missing ? (
        <Pressable onPress={() => onPick({ key: '', label: 'Not answered', n: g.missing })} accessibilityRole="button" accessibilityLabel={`${g.title}, not answered: ${num(g.missing)} members. Show`}
          style={{ marginTop: 'auto', paddingTop: 10, borderTopWidth: 1, borderColor: t.line, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt sub size={13}>Not answered</Txt>
          <Txt sub size={13}>{`${num(g.missing)} ›`}</Txt>
        </Pressable>
      ) : null}
    </Card>
  );
}

/** One bar with its name, count and share. */
function BarRow({ b, max, of, color, title, onPick }: { b: DemographicBar; max: number; of: number; color: string; title: string; onPick: OnPick }) {
  const t = useTheme();
  const [hover, setHover] = useState(false);
  return (
    <Pressable disabled={!b.n} onPress={() => onPick(b)} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
      accessibilityRole="button" accessibilityLabel={`${title}, ${b.label}: ${num(b.n)} members, ${pct(b.n, of)}. Show`}
      style={{ gap: 5, paddingVertical: 5, marginHorizontal: -6, paddingHorizontal: 6, borderRadius: 8, backgroundColor: hover && b.n ? t.ground : 'transparent' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
        <Txt size={14} style={{ flex: 1 }}>{b.label}</Txt>
        <Txt size={14} bold>{num(b.n)}</Txt>
        <View style={{ width: 62, alignItems: 'flex-end' }}><Txt size={14} sub>{pct(b.n, of)}</Txt></View>
      </View>
      <View style={{ height: 10 }}>
        <View style={{ height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4, width: b.n ? `${Math.max(0.8, (b.n / max) * 100)}%` : 1, backgroundColor: b.n ? color : t.line }} />
      </View>
    </Pressable>
  );
}

function GenderCard({ g, onPick }: { g: DemographicGroup; onPick: OnPick }) {
  const max = Math.max(1, ...g.bars.map((b) => b.n));
  return (
    <GraphCard g={g} onPick={onPick}>
      <View>{g.bars.map((b) => <BarRow key={b.key} b={b} max={max} of={g.answered} color={GENDER_COLORS[b.key]} title={g.title} onPick={onPick} />)}</View>
    </GraphCard>
  );
}

function BarsCard({ g, note, onPick }: { g: DemographicGroup; note?: string; onPick: OnPick }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  const max = Math.max(1, ...g.bars.map((b) => b.n));
  const long = g.sort === 'count' && g.bars.length > TOP + 1;
  const shown = long && !all ? g.bars.slice(0, TOP) : g.bars;
  return (
    <GraphCard g={g} note={note} onPick={onPick}>
      <View>{shown.map((b) => <BarRow key={b.key} b={b} max={max} of={g.answered} color={t.accent} title={g.title} onPick={onPick} />)}</View>
      {long ? <Btn label={all ? 'Show fewer' : `Show all ${g.bars.length}`} size="sm" kind="ghost" style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={() => setAll(!all)} /> : null}
    </GraphCard>
  );
}

const PLOT = 170;
/** One standing bar with its count on top. */
function Column({ b, max, color, title, of, onPick, small }: { b: DemographicBar; max: number; color: string; title: string; of: number; onPick: OnPick; small?: boolean }) {
  const [hover, setHover] = useState(false);
  const h = b.n ? Math.max(2, (b.n / max) * (PLOT - 22)) : 0;
  return (
    <Pressable disabled={!b.n} onPress={() => onPick(b)} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
      accessibilityRole="button" accessibilityLabel={`${title}, ${b.label}: ${num(b.n)} members, ${pct(b.n, of)}. Show`}
      style={{ flex: 1, maxWidth: small ? 34 : 56, height: PLOT, justifyContent: 'flex-end', alignItems: 'center' }}>
      {b.n ? <Txt size={small ? 11 : 13} bold={!small || hover} numberOfLines={1}>{num(b.n)}</Txt> : null}
      <View style={{ width: '100%', height: h, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color, opacity: hover ? 0.75 : 1 }} />
    </Pressable>
  );
}

function AgeCard({ g, onPick }: { g: DemographicGroup; onPick: OnPick }) {
  const t = useTheme();
  const max = Math.max(1, ...g.bars.map((b) => b.n));
  return (
    <GraphCard g={g} onPick={onPick}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: t.sub }}>
          {g.bars.map((b) => <View key={b.key} style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 4 }}><Column b={b} max={max} of={g.answered} color={t.accent} title={g.title} onPick={onPick} /></View>)}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {g.bars.map((b) => (
            <View key={b.key} style={{ flex: 1, alignItems: 'center' }}>
              <Txt size={13} numberOfLines={1}>{b.label}</Txt>
              <Txt size={12} sub numberOfLines={1}>{b.n && b.n / g.answered < 0.01 ? '<1%' : pct(b.n, g.answered)}</Txt>
            </View>
          ))}
        </View>
      </View>
    </GraphCard>
  );
}

/** Phones: one line per bar, since three standing bars an age are too thin there for their numbers. */
function ThinRow({ b, max, color, title, of, onPick }: { b: DemographicBar; max: number; color: string; title: string; of: number; onPick: OnPick }) {
  return (
    <Pressable disabled={!b.n} onPress={() => onPick(b)} accessibilityRole="button" accessibilityLabel={`${title}, ${b.label}: ${num(b.n)} members, ${pct(b.n, of)}. Show`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26 }}>
      <View style={{ flex: 1 }}>
        <View style={{ height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4, width: b.n ? `${Math.max(0.8, (b.n / max) * 100)}%` : 1, backgroundColor: color }} />
      </View>
      <View style={{ width: 44, alignItems: 'flex-end' }}><Txt size={13}>{num(b.n)}</Txt></View>
    </Pressable>
  );
}

function AgeGenderCard({ g, onPick }: { g: DemographicGroup; onPick: OnPick }) {
  const t = useTheme();
  const wide = useWide(700);
  const bar = (age: string, who: string) => g.bars.find((b) => b.key === `${age}|${who}`) ?? { key: `${age}|${who}`, label: '', n: 0 };
  const max = Math.max(1, ...g.bars.map((b) => b.n));
  const series = AGE_GENDERS.filter((s) => s.key !== 'other' || AGE_GROUPS.some((a) => bar(a.key, 'other').n));
  return (
    <GraphCard g={g} onPick={onPick}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {series.map((s) => (
          <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: GENDER_COLORS[s.key] }} />
            <Txt size={13}>{s.label}</Txt>
          </View>
        ))}
      </View>
      {!wide ? AGE_GROUPS.map((a) => (
        <View key={a.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 46 }}><Txt size={13}>{a.label}</Txt></View>
          <View style={{ flex: 1, borderLeftWidth: 1, borderColor: t.sub }}>
            {series.map((s) => <ThinRow key={s.key} b={bar(a.key, s.key)} max={max} of={g.answered} color={GENDER_COLORS[s.key]} title={g.title} onPick={onPick} />)}
          </View>
        </View>
      )) : <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: t.sub }}>
          {AGE_GROUPS.map((a) => (
            <View key={a.key} style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 2, paddingHorizontal: 3 }}>
              {series.map((s) => <Column key={s.key} b={bar(a.key, s.key)} max={max} of={g.answered} color={GENDER_COLORS[s.key]} title={g.title} onPick={onPick} small />)}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {AGE_GROUPS.map((a) => <View key={a.key} style={{ flex: 1, alignItems: 'center' }}><Txt size={13} numberOfLines={1}>{a.label}</Txt></View>)}
        </View>
      </View>}
    </GraphCard>
  );
}
