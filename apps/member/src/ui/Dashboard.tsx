// KPI dashboard for Owner Admin (one site) and Platform Admin (every site added up).
// Numbers come from each site's own database; traffic is WhatBox's own cookieless count of the public pages.
import { addDays, ApiError, REPORT_TIME_ZONE, REPORT_TIME_ZONE_LABEL, type AdminApi, type KpiDay, type KpiDetail, type KpiMetric, type MemberPlaceList, type MemberPlaces, type NetworkDashboard, type SignupSourceView, type SiteDashboard } from '@whatbox/core';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { storage } from '../lib/storage';
import { Avatar, Badge, Btn, Card, ErrorText, H, Icon, Loading, Notice, PhotoTile, Segmented, Txt, useTheme, useWide } from './kit';

type Days = '1' | '7' | '30' | '90';
const PERIODS: { value: Days; label: string }[] = [{ value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }];
const num = (n: number) => n.toLocaleString('en-US');
const dayLabel = (d: string, withYear = false) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC' });

const CHARTS: { key: KpiMetric; title: string; unit: [string, string]; hint?: string }[] = [
  { key: 'visitors', title: 'Unique visitors', unit: ['visitor', 'visitors'], hint: 'Public pages. Counted without cookies; a visitor is counted once per day.' },
  { key: 'views', title: 'Page views', unit: ['view', 'views'], hint: 'Public pages only, never member pages.' },
  { key: 'signups', title: 'New sign-ups', unit: ['sign-up', 'sign-ups'], hint: 'New accounts on this platform. Imported members are not included.' },
  { key: 'active', title: 'Active members', unit: ['member', 'members'], hint: 'Members who used the site that day.' },
  { key: 'signIns', title: 'Sign-ins', unit: ['sign-in', 'sign-ins'] },
  { key: 'messages', title: 'Messages sent', unit: ['message', 'messages'] },
  { key: 'photos', title: 'Photos uploaded', unit: ['photo', 'photos'] },
  { key: 'moderation', title: 'New moderation items', unit: ['item', 'items'], hint: 'Flags raised each day. Import flags are left out.' },
];

// The chosen range (Today, 7 days...) is kept on this device and carries across every admin screen and site
// until the admin picks another one.
const PERIOD_KEY = 'whatbox.admin.dashboardDays';
const isDays = (v: unknown): v is Days => PERIODS.some((p) => p.value === v);
let rememberedDays: Days | null = (() => {
  if (Platform.OS !== 'web') return null;
  try { const v = globalThis.localStorage?.getItem(PERIOD_KEY); return isDays(v) ? v : null; } catch { return null; }
})();

function usePeriod<T>(load: (days: number) => Promise<T>, deps: unknown[]) {
  const [days, setDaysState] = useState<Days>(rememberedDays ?? '30');
  // iOS/Android storage is async: pick up the saved range on first open.
  useEffect(() => {
    if (rememberedDays) return;
    let live = true;
    storage.get(PERIOD_KEY).then((v) => { if (live && isDays(v) && !rememberedDays) { rememberedDays = v; setDaysState(v); } });
    return () => { live = false; };
  }, []);
  const setDays = (d: Days) => { rememberedDays = d; setDaysState(d); void storage.set(PERIOD_KEY, d); };
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setData(null); setError(null);
    load(Number(days)).then((d) => { if (live) setData(d); }, (e) => { if (live) setError(e instanceof ApiError ? e.message : 'Could not load the dashboard.'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, ...deps]);
  return { days, setDays, data, error };
}

type Pick = { metric: KpiMetric; from: string; to: string };
/** A sender and recipient pair from the Messages sent list, to read their conversation (the admin screen logs it). */
export type OpenConversation = { siteId: string; fromId: string; fromName: string; toId: string; toName: string };
type MessagePair = NonNullable<KpiDetail['messages']>[number];

// memberOpen: the admin has a member's profile open on top, so the details sheet steps aside until it closes.
export function SiteDashboardView({ api, siteId, onModeration, onOpenMember, onOpenConversation, memberOpen }: {
  api: AdminApi; siteId: string; onModeration?: () => void; onOpenMember?: (memberId: string) => void;
  onOpenConversation?: (c: OpenConversation) => void; memberOpen?: boolean;
}) {
  const { days, setDays, data, error } = usePeriod((d) => api.dashboard(siteId, d), [api, siteId]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [places, setPlaces] = useState(false);
  useEffect(() => { setPick(null); setPlaces(false); }, [siteId]);
  const open = (metric: KpiMetric, from?: string, to?: string) => data && setPick({ metric, from: from ?? data.from, to: to ?? from ?? data.to });
  return (
    <View style={{ gap: 16 }}>
      <Header days={days} setDays={setDays} range={data ? periodLabel(data) : ''} />
      {error ? <ErrorText error={error} /> : !data ? <Loading /> : (
        <>
          {data.error ? <Notice tone="error" title="Some numbers are missing">{data.error}</Notice> : null}
          <Tiles d={data} onModeration={onModeration} onOpen={(m) => open(m)} onMembers={() => setPlaces(true)} />
          {data.imported.total ? <ImportNote d={data} /> : null}
          <ChartGrid series={data.series} totals={data.totals} today={data.days === 1} onDay={(m, day) => open(m, day)} onAll={(m) => open(m)} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            <TopList title="Top public pages" empty="No page views yet." rows={data.topPages.map((p) => ({ label: p.path, value: p.views }))} />
            <TopList title="Where visitors came from" empty="No page views yet." rows={data.referrers.map((r) => ({ label: r.host || 'Direct or unknown', value: r.views }))} />
          </View>
          <TrafficNote since={data.trafficSince} />
          <DetailPanel api={api} siteId={siteId} pick={pick} setPick={setPick} today={data.to} hidden={memberOpen}
            onOpenMember={onOpenMember} onModeration={onModeration ? () => { setPick(null); onModeration(); } : undefined}
            onOpenPair={onOpenConversation ? (m) => onOpenConversation({ siteId, ...pairOf(m) }) : undefined} />
          {places ? <MembersByPlace api={api} sites={[{ siteId, name: data.name }]} total={data.members} hidden={memberOpen} onClose={() => setPlaces(false)}
            onOpenMember={onOpenMember ? (_, id) => onOpenMember(id) : undefined} /> : null}
        </>
      )}
    </View>
  );
}

// Platform view. Tiles, chart days and Details open the items behind the number, listed site by site:
// each site's list is read from that site's own database, and nothing is merged across sites.
export function NetworkDashboardView({ api, title = 'All sites', onPickSite, onOpenMember, onOpenConversation, onModeration, memberOpen }: {
  api: AdminApi; title?: string; onPickSite?: (siteId: string) => void;
  onOpenMember?: (siteId: string, memberId: string) => void; onOpenConversation?: (c: OpenConversation) => void;
  onModeration?: (siteId: string) => void; memberOpen?: boolean;
}) {
  const { days, setDays, data, error } = usePeriod((d) => api.dashboardAll(d), [api]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [places, setPlaces] = useState(false);
  const open = (metric: KpiMetric, from?: string, to?: string) => data && setPick({ metric, from: from ?? data.from, to: to ?? from ?? data.to });
  const leave = (go?: (id: string) => void) => (go ? (id: string) => { setPick(null); setWaiting(false); go(id); } : undefined);
  return (
    <View style={{ gap: 16 }}>
      <Header title={title} days={days} setDays={setDays} range={data ? periodLabel(data) : ''} />
      {error ? <ErrorText error={error} /> : !data ? <Loading /> : (
        <>
          <Tiles d={data} onModeration={() => setWaiting(true)} moderationMore="See by site ›"
            onOpen={(m) => open(m)} onMembers={() => setPlaces(true)} />
          <SiteTable sites={data.sites} onPickSite={onPickSite} />
          <ChartGrid series={data.series} totals={data.totals} today={data.days === 1} onDay={(m, day) => open(m, day)} onAll={(m) => open(m)} />
          <TrafficNote />
          <NetworkDetailPanel api={api} sites={data.sites} pick={pick} setPick={setPick} today={data.to} hidden={memberOpen}
            onOpenMember={onOpenMember} onOpenConversation={onOpenConversation} onPickSite={leave(onPickSite)} onModeration={leave(onModeration)} />
          {places ? <MembersByPlace api={api} sites={data.sites.map((x) => ({ siteId: x.siteId, name: x.name }))} total={data.members} hidden={memberOpen}
            onClose={() => setPlaces(false)} onOpenMember={onOpenMember} /> : null}
          {waiting ? <WaitingBySite sites={data.sites} onClose={() => setWaiting(false)} onModeration={leave(onModeration)} /> : null}
        </>
      )}
    </View>
  );
}

const pairOf = (m: MessagePair) => ({ fromId: m.fromId, fromName: m.fromName, toId: m.toId, toName: m.toName });

const periodLabel = (d: { from: string; to: string }) => (d.from === d.to ? `Today, ${dayLabel(d.to, true)}, so far` : `${dayLabel(d.from)} to ${dayLabel(d.to, true)}`);

function Header({ title, days, setDays, range }: { title?: string; days: Days; setDays: (d: Days) => void; range: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ gap: 2 }}>
        {title ? <H size={20} level={2}>{title}</H> : null}
        <Txt sub size={14}>{range ? `${range} (${REPORT_TIME_ZONE_LABEL})` : ' '}</Txt>
      </View>
      <View style={{ minWidth: 300, maxWidth: "100%" }}><Segmented<Days> value={days} onChange={setDays} options={PERIODS} /></View>
    </View>
  );
}

// Today is set against an average day of the week before; other periods against the same length before.
function Delta({ now, before, today }: { now: number; before: number; today?: boolean }) {
  if (!before && !now) return <Txt sub size={13}>No change</Txt>;
  if (!before) return <Txt sub size={13}>{today ? 'None in the 7 days before' : 'New this period'}</Txt>;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct > 0;
  return (
    <Txt size={13} color={pct === 0 ? undefined : up ? '#23663F' : '#9A4A2E'} bold={pct !== 0}>
      {pct === 0 ? (today ? 'Same as a usual day' : 'Same as before') : `${up ? '▲' : '▼'} ${Math.abs(pct)}% ${today ? 'vs 7-day avg' : 'vs previous'}`}
    </Txt>
  );
}

function Tile({ label, value, sub, onPress, more = 'See who ›' }: { label: string; value: string; sub?: ReactNode; onPress?: () => void; more?: string }) {
  const t = useTheme();
  const card = (
    <Card style={{ gap: 4, flexGrow: 1 }} pad={16}>
      <Txt sub size={13}>{label}</Txt>
      <H size={28} level={3}>{value}</H>
      {sub}
      {onPress ? <Txt size={13} bold color={t.accent}>{more}</Txt> : null}
    </Card>
  );
  return onPress
    ? <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Show details`} style={{ flexGrow: 1, flexBasis: 160 }}>{card}</Pressable>
    : <View style={{ flexGrow: 1, flexBasis: 160 }}>{card}</View>;
}

// The Active members tile follows the chosen range; the line under it gives the next window for context.
const activeLabel = (days: number) => (days === 1 ? 'Active members today' : `Active members, last ${days} days`);
function activeContext(d: SiteDashboard | NetworkDashboard) {
  if (d.days === 1) return `${num(d.active.week)} in the last 7 days`;
  if (d.days === 7) return `${num(d.active.day)} in the last 24 hours`;
  if (d.days === 30) return `${num(d.active.week)} in the last 7 days`;
  return `${num(d.active.month)} in the last 30 days`;
}

function Tiles({ d, onModeration, onOpen, onMembers, moderationMore = 'Open the queue ›' }: { d: SiteDashboard | NetworkDashboard; onModeration?: () => void; onOpen?: (m: KpiMetric) => void; onMembers?: () => void; moderationMore?: string }) {
  const go = (m: KpiMetric) => (onOpen ? () => onOpen(m) : undefined);
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <Tile label="Total members" value={num(d.members)} sub={<Txt sub size={13}>Deleted accounts not counted</Txt>} onPress={onMembers} more="By country and state ›" />
      <Tile label="Unique visitors" value={num(d.totals.visitors.now)} sub={<Delta {...d.totals.visitors} today={d.days === 1} />} onPress={go('visitors')} more="Pages and sources ›" />
      <Tile label="New sign-ups" value={num(d.totals.signups.now)} sub={<Delta {...d.totals.signups} today={d.days === 1} />} onPress={go('signups')} />
      <Tile label={activeLabel(d.days)} value={num(d.active.period)} sub={<Txt sub size={13}>{activeContext(d)}</Txt>} onPress={go('active')} />
      <Tile label="Messages sent" value={num(d.totals.messages.now)} sub={<Delta {...d.totals.messages} today={d.days === 1} />} onPress={go('messages')} more="Who wrote to whom ›" />
      <Pressable onPress={onModeration} disabled={!onModeration} style={{ flexGrow: 1, flexBasis: 160 }} accessibilityRole={onModeration ? 'button' : undefined}>
        <Card style={{ gap: 4, flexGrow: 1, borderColor: d.moderationWaiting ? '#F0D3A6' : t.line }} pad={16}>
          <Txt sub size={13}>Waiting for review</Txt>
          <H size={28} level={3}>{num(d.moderationWaiting)}</H>
          <Txt size={13} color={d.moderationWaiting ? '#8A5A12' : '#23663F'} bold>{d.moderationWaiting ? (onModeration ? moderationMore : 'In moderation queues') : 'Queue is clear'}</Txt>
        </Card>
      </Pressable>
    </View>
  );
}

function ImportNote({ d }: { d: SiteDashboard }) {
  const when = d.imported.days.map((x) => dayLabel(x.day, true)).join(', ');
  return (
    <Notice tone="info" icon="users" title={`${num(d.imported.total)} members imported from the old site`}>
      <Txt size={14}>
        {`Imported ${when}. They are not counted as new sign-ups. ${num(d.imported.returned)} of them ${d.imported.returned === 1 ? 'has' : 'have'} signed in on the new site so far`}
        {d.signupsCompleted || d.totals.signups.now ? `. Of this period's ${num(d.totals.signups.now)} new sign-ups, ${num(d.signupsCompleted)} finished their profile.` : '.'}
      </Txt>
    </Notice>
  );
}

function ChartGrid({ series, totals, today, onDay, onAll }: {
  series: KpiDay[]; totals: SiteDashboard['totals']; today?: boolean; onDay?: (m: KpiMetric, day: string) => void; onAll?: (m: KpiMetric) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
      {CHARTS.map((c) => (
        <View key={c.key} style={{ flexGrow: 1, flexBasis: 340, minWidth: 0 }}>
          <BarChart title={c.title} hint={c.hint} unit={c.unit} data={series.map((d) => ({ day: d.day, n: d[c.key] }))}
            total={today ? `${num(totals[c.key].now)} today` : c.key === 'active' ? `${num(totals.active.now)} a day on average` : `${num(totals[c.key].now)} in total`}
            onDay={onDay ? (day) => onDay(c.key, day) : undefined} onAll={onAll ? () => onAll(c.key) : undefined} />
        </View>
      ))}
    </View>
  );
}

// One series, one axis: thin bars from a zero baseline, a light grid, hover or tap a day for its value.
function BarChart({ title, hint, unit, data, total, onDay, onAll }: {
  title: string; hint?: string; unit: [string, string]; data: { day: string; n: number }[]; total: string; onDay?: (day: string) => void; onAll?: () => void;
}) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const H_ = 132;
  const max = Math.max(1, ...data.map((d) => d.n));
  const top = niceMax(max);
  const slot = w / Math.max(1, data.length);
  const bw = Math.max(1.5, Math.min(14, slot - (slot > 6 ? 2 : 1)));
  const y = (v: number) => H_ - (v / top) * (H_ - 8);
  const h = hover !== null ? data[hover] : null;
  const label = h ? `${dayLabel(h.day)}: ${num(h.n)} ${h.n === 1 ? unit[0] : unit[1]}` : total;
  return (
    <Card style={{ gap: 8 }} pad={16}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ gap: 2, flex: 1 }}>
          <Txt bold size={15}>{title}</Txt>
          <Txt size={14} color={h ? t.ink : t.sub} bold={!!h}>{label}</Txt>
        </View>
        {onAll ? <Btn label="Details" size="sm" kind="ghost" onPress={onAll} accessibilityLabel={`${title}: details for the whole period`} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <View style={{ width: 30, height: H_, justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <Txt sub size={11}>{num(top)}</Txt>
          <Txt sub size={11}>{num(top / 2)}</Txt>
          <Txt sub size={11}>0</Txt>
        </View>
        <View style={{ flex: 1, height: H_ }} onLayout={(e) => setW(e.nativeEvent.layout.width)}
          accessible accessibilityLabel={`${title}. ${total}. Highest day ${num(max)}.`}>
          {w ? (
            <Svg width={w} height={H_}>
              <Line x1={0} x2={w} y1={y(top)} y2={y(top)} stroke={t.line} strokeWidth={1} />
              <Line x1={0} x2={w} y1={y(top / 2)} y2={y(top / 2)} stroke={t.line} strokeWidth={1} />
              {data.map((d, i) => {
                if (!d.n) return null;
                const x = i * slot + (slot - bw) / 2, yy = y(d.n), r = Math.min(3, bw / 2, (H_ - yy) / 2);
                return <Path key={d.day} d={roundTop(x, yy, bw, H_ - yy, r)} fill={hover === null || hover === i ? t.accent : '#9DB5B1'} />;
              })}
              <Line x1={0} x2={w} y1={H_ - 0.5} y2={H_ - 0.5} stroke={t.sub} strokeWidth={1} />
            </Svg>
          ) : null}
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
            {data.map((d, i) => (
              <Pressable key={d.day} style={{ flex: 1, cursor: onDay ? 'pointer' : 'auto' } as object} onHoverIn={() => setHover(i)} onHoverOut={() => setHover((x) => (x === i ? null : x))}
                onPressIn={() => setHover(i)} onPress={onDay ? () => onDay(d.day) : undefined}
                accessibilityRole={onDay ? 'button' : undefined} accessibilityLabel={`${dayLabel(d.day)}: ${d.n}${onDay ? '. Show details' : ''}`} />
            ))}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 36 }}>
        <Txt sub size={11}>{data[0] ? dayLabel(data[0].day) : ''}</Txt>
        <Txt sub size={11}>{data.at(-1) ? dayLabel(data.at(-1)!.day) : ''}</Txt>
      </View>
      {hint || onDay ? <Txt sub size={12}>{[hint, onDay ? 'Click a day to see the details.' : ''].filter(Boolean).join(' ')}</Txt> : null}
    </Card>
  );
}

function niceMax(v: number) {
  // even steps, so the half-way grid line is a whole number
  const p = 10 ** Math.max(0, Math.floor(Math.log10(v)));
  for (const m of [2, 4, 6, 8, 10]) if (m * p >= v) return m * p;
  return 20 * p;
}

function roundTop(x: number, y: number, w: number, h: number, r: number) {
  return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`;
}

function TopList({ title, rows, empty }: { title: string; rows: { label: string; value: number }[]; empty: string }) {
  const t = useTheme();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card style={{ flexGrow: 1, flexBasis: 320, gap: 10 }} pad={16}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt bold size={15}>{title}</Txt>
        <Txt sub size={13}>Views</Txt>
      </View>
      {rows.length ? rows.map((r) => (
        <View key={r.label} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <Txt size={14} numberOfLines={1} style={{ flex: 1 }}>{r.label}</Txt>
            <Txt size={14} bold>{num(r.value)}</Txt>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: t.accentSoft }}>
            <View style={{ height: 6, borderRadius: 3, width: `${Math.max(2, (r.value / max) * 100)}%`, backgroundColor: t.accent }} />
          </View>
        </View>
      )) : <Txt sub size={14}>{empty}</Txt>}
    </Card>
  );
}

function SiteTable({ sites, onPickSite }: { sites: SiteDashboard[]; onPickSite?: (siteId: string) => void }) {
  const t = useTheme();
  const cols: { label: string; get: (s: SiteDashboard) => string }[] = [
    { label: 'Visitors', get: (s) => num(s.totals.visitors.now) },
    { label: 'Sign-ups', get: (s) => num(s.totals.signups.now) },
    { label: 'Active', get: (s) => num(s.active.period) },
    { label: 'Messages', get: (s) => num(s.totals.messages.now) },
    { label: 'Review', get: (s) => num(s.moderationWaiting) },
  ];
  return (
    <Card style={{ gap: 4 }} pad={16}>
      <Txt bold size={15}>By site</Txt>
      {sites.map((s) => (
        <Pressable key={s.siteId} onPress={onPickSite ? () => onPickSite(s.siteId) : undefined} disabled={!onPickSite} accessibilityRole={onPickSite ? 'button' : undefined}
          accessibilityLabel={onPickSite ? `Open the ${s.name} dashboard` : undefined}
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderColor: t.line }}>
          <View style={{ flexBasis: 150, flexGrow: 1 }}>
            <Txt bold size={15} color={onPickSite ? t.accent : undefined}>{s.name}{onPickSite ? ' ›' : ''}</Txt>
            <Txt sub size={12}>{`${num(s.members)} members${s.imported.total ? `, ${num(s.imported.total)} imported` : ''}${s.error ? ' · could not load' : ''}`}</Txt>
          </View>
          {cols.map((c) => (
            <View key={c.label} style={{ width: 74 }}>
              <Txt sub size={11}>{c.label}</Txt>
              <Txt bold size={15}>{c.get(s)}</Txt>
            </View>
          ))}
        </Pressable>
      ))}
    </Card>
  );
}

function TrafficNote({ since }: { since?: string }) {
  return (
    <Txt sub size={13}>
      {`Traffic is WhatBox's own count of the public pages: no cookies, no third parties, and no IP addresses kept. Visitors are counted once a day per device.${since ? ` Counting since ${dayLabel(since, true)}.` : ' Counting starts once this update is live.'} Days run midnight to midnight, ${REPORT_TIME_ZONE_LABEL}.`}
    </Txt>
  );
}

// ---------- Drill-down ----------

const TITLES = Object.fromEntries(CHARTS.map((c) => [c.key, c.title])) as Record<KpiMetric, string>;
TITLES.visits = 'Visits';
const rangeLabel = (p: { from: string; to: string }) => (p.from === p.to ? dayLabel(p.from, true) : `${dayLabel(p.from)} to ${dayLabel(p.to, true)}`);
// Shown in the same time zone the dashboard days use, so a time in "Today" always falls on today.
const timeLabel = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: REPORT_TIME_ZONE });
const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: REPORT_TIME_ZONE });

export function Sheet({ title, sub, onClose, children, nav, hidden }: { title: string; sub?: string; onClose: () => void; children: ReactNode; nav?: ReactNode; hidden?: boolean }) {
  const t = useTheme();
  const wide = useWide();
  return (
    <Modal visible={!hidden} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(10,14,13,0.55)', alignItems: 'center', justifyContent: 'center', padding: wide ? 32 : 0 }}>
        <View style={{ backgroundColor: t.ground, borderRadius: wide ? 18 : 0, width: '100%', maxWidth: 760, maxHeight: '100%', flex: wide ? undefined : 1, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.line, gap: 10, backgroundColor: t.surface }}>
            <View style={{ flex: 1, gap: 2 }}>
              <H size={20} level={2}>{title}</H>
              {sub ? <Txt sub size={14}>{sub}</Txt> : null}
            </View>
            {nav}
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close details" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function DayNav({ pick, setPick, today }: { pick: Pick; setPick: (p: Pick) => void; today: string }) {
  if (pick.from !== pick.to) return null;
  const go = (n: number) => { const d = addDays(pick.from, n); setPick({ ...pick, from: d, to: d }); };
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      <Btn label="‹" size="sm" kind="secondary" onPress={() => go(-1)} accessibilityLabel="Previous day" />
      <Btn label="›" size="sm" kind="secondary" onPress={() => go(1)} disabled={pick.from >= today} accessibilityLabel="Next day" />
    </View>
  );
}

function DetailPanel({ api, siteId, pick, setPick, today, onOpenMember, onOpenPair, onModeration, hidden }: {
  api: AdminApi; siteId: string; pick: Pick | null; setPick: (p: Pick | null) => void; today: string; hidden?: boolean;
  onOpenMember?: (id: string) => void; onOpenPair?: (m: MessagePair) => void; onModeration?: () => void;
}) {
  const [data, setData] = useState<KpiDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!pick) return;
    let live = true;
    setData(null); setError(null);
    api.dashboardDetail(siteId, pick.metric, pick.from, pick.to).then((d) => { if (live) setData(d); }, (e) => { if (live) setError(e instanceof ApiError ? e.message : 'Could not load the details.'); });
    return () => { live = false; };
  }, [api, siteId, pick]);
  if (!pick) return null;
  const metric = pick.metric === 'views' || pick.metric === 'visits' ? 'visitors' : pick.metric;
  return (
    <Sheet hidden={hidden} title={TITLES[pick.metric]} sub={rangeLabel(pick)} onClose={() => setPick(null)} nav={<DayNav pick={pick} setPick={setPick} today={today} />}>
      {error ? <ErrorText error={error} /> : !data ? <Loading /> : (
        <>
          <DetailSummary d={data} metric={metric} />
          {data.note ? <Txt sub size={13}>{data.note}</Txt> : null}
          {data.people ? <PeopleList d={data} onOpenMember={onOpenMember} /> : null}
          {data.messages ? <MessageList d={data} onOpenMember={onOpenMember} onOpenPair={onOpenPair} /> : null}
          {data.photos ? <PhotoGrid d={data} onOpenMember={onOpenMember} /> : null}
          {data.moderation ? <ModerationList d={data} onOpenMember={onOpenMember} onModeration={onModeration} /> : null}
          {data.traffic ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              <TopList title="Public pages" empty="No page views on these days." rows={data.traffic.pages.map((p) => ({ label: p.path, value: p.views }))} />
              <TopList title="Where visitors came from" empty="No page views on these days." rows={data.traffic.referrers.map((r) => ({ label: r.host || 'Direct or unknown', value: r.views }))} />
            </View>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

function DetailSummary({ d, metric }: { d: KpiDetail; metric: KpiMetric }) {
  if (d.traffic) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Tile label="Unique visitors" value={num(d.traffic.visitors)} />
        <Tile label="Visits" value={num(d.traffic.visits)} />
        <Tile label="Page views" value={num(d.traffic.views)} />
      </View>
    );
  }
  const what: Partial<Record<KpiMetric, string>> = {
    signups: 'new sign-ups', active: 'active members', signIns: 'members signed in', messages: 'messages', photos: 'photos uploaded', moderation: 'items flagged',
  };
  const more = d.messages ? false : d.total > d.shown;
  return <Txt bold size={15}>{`${num(d.total)} ${what[metric] ?? ''}${more ? ` · showing the first ${num(d.shown)}` : ''}`}</Txt>;
}

function MemberName({ id, name, onOpenMember, bold = true }: { id: string; name: string; onOpenMember?: (id: string) => void; bold?: boolean }) {
  const t = useTheme();
  if (!onOpenMember) return <Txt bold={bold} size={15}>{name}</Txt>;
  return (
    <Pressable onPress={() => onOpenMember(id)} accessibilityRole="link" accessibilityLabel={`Open ${name}'s profile`}>
      <Txt bold={bold} size={15} color={t.accent}>{name}</Txt>
    </Pressable>
  );
}

/** "Came from Google search · landed on /herpes-dating-dallas". Admin only; first-party (signup-source.ts). */
export function SourceLine({ source, size = 13 }: { source: SignupSourceView; size?: number }) {
  const t = useTheme();
  const unknown = source.channel === 'Unknown';
  return (
    <Txt size={size} color={unknown ? t.sub : t.ink}>
      <Txt size={size} sub>Came from: </Txt>
      <Txt size={size} bold={!unknown}>{source.channel}</Txt>
      {source.detail ? <Txt size={size} sub>{` · ${source.detail}`}</Txt> : null}
    </Txt>
  );
}

/** Sign-ups by where they came from, biggest first, with the pages that brought the most. */
function SourceSummary({ people }: { people: NonNullable<KpiDetail['people']> }) {
  if (people.length < 2) return null;
  const by = new Map<string, number>();
  const pages = new Map<string, number>();
  for (const p of people) {
    const c = p.source?.channel ?? 'Unknown';
    by.set(c, (by.get(c) ?? 0) + 1);
    const lp = p.source?.landing;
    if (lp && !lp.startsWith('app:')) pages.set(lp, (pages.get(lp) ?? 0) + 1);
  }
  const top = [...by].sort((a, b) => b[1] - a[1]);
  const topPages = [...pages].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <Card pad={14} style={{ gap: 6 }}>
      <Txt bold size={15}>Where these sign-ups came from</Txt>
      <Txt size={14}>{top.map(([c, n]) => `${c} ${n}`).join(' · ')}</Txt>
      {topPages.length ? <Txt sub size={13}>{`First pages: ${topPages.map(([lp, n]) => `${lp === '/' ? 'home page' : lp} ${n}`).join(' · ')}`}</Txt> : null}
      <Txt sub size={12}>Recorded by the site itself when someone joins, never shared with Google, Facebook or anyone else. Accounts from before Dec 15, 2026 show Unknown.</Txt>
    </Card>
  );
}

function PeopleList({ d, onOpenMember }: { d: KpiDetail; onOpenMember?: (id: string) => void }) {
  const t = useTheme();
  if (!d.people!.length) return <Card pad={16}><Txt sub size={14}>Nobody on these days.</Txt></Card>;
  const when = (p: NonNullable<KpiDetail['people']>[number]) =>
    d.metric === 'signups' ? `Joined ${timeLabel(p.at)}`
      : d.metric === 'active' ? (d.from === d.to ? `Last seen ${timeLabel(p.lastActiveAt)}` : `Active on ${p.n} day${p.n === 1 ? '' : 's'}`)
        : `${p.n} sign-in${p.n === 1 ? '' : 's'}`;
  return (
    <>
    {d.metric === 'signups' ? <SourceSummary people={d.people!} /> : null}
    <Card pad={0} style={{ overflow: 'hidden' }}>
      {d.people!.map((p, i) => (
        <Pressable key={p.id} onPress={onOpenMember ? () => onOpenMember(p.id) : undefined} disabled={!onOpenMember}
          accessibilityRole={onOpenMember ? 'button' : undefined} accessibilityLabel={onOpenMember ? `Open ${p.displayName}'s profile` : undefined}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderColor: t.line }}>
          <Avatar photo={p.photo} size={44} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt bold size={15} color={onOpenMember ? t.accent : undefined}>{`${p.displayName}${p.age ? `, ${p.age}` : ''}`}</Txt>
            <Txt sub size={13}>{[p.city, when(p)].filter(Boolean).join(' · ')}</Txt>
            <Txt sub size={13}>{[p.contact || `ID ${p.id}`, d.metric !== 'signups' ? `Joined ${dateLabel(p.createdAt)}` : ''].filter(Boolean).join(' · ')}</Txt>
            {d.metric === 'signups' && p.source ? <SourceLine source={p.source} /> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 200 }}>
            {p.imported ? <Badge label="Imported" /> : null}
            {!p.profileComplete ? <Badge label="Profile not finished" /> : null}
            {p.tier !== 'free' ? <Badge label={p.tier === 'vip' ? 'VIP' : 'Paid'} /> : null}
            {p.status !== 'active' ? <Badge label={p.status === 'suspended' ? 'Suspended' : 'Deleted'} tone="alert" /> : null}
          </View>
        </Pressable>
      ))}
    </Card>
    </>
  );
}

function MessageList({ d, onOpenMember, onOpenPair }: { d: KpiDetail; onOpenMember?: (id: string) => void; onOpenPair?: (m: MessagePair) => void }) {
  const t = useTheme();
  if (!d.messages!.length) return <Card pad={16}><Txt sub size={14}>No messages on these days.</Txt></Card>;
  return (
    <Card pad={0} style={{ overflow: 'hidden' }}>
      {d.messages!.map((m, i) => {
        const row = (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <MemberName id={m.fromId} name={m.fromName} onOpenMember={onOpenMember} />
              <Txt sub size={15}>to</Txt>
              <MemberName id={m.toId} name={m.toName} onOpenMember={onOpenMember} />
              <View style={{ flex: 1, minWidth: 8 }} />
              {m.held ? <Badge label={`${m.held} held`} tone="alert" /> : null}
              {m.flagged && m.flagged !== m.held ? <Badge label={`${m.flagged} flagged`} /> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <Txt size={14} style={{ flex: 1 }}>{`${num(m.n)} message${m.n === 1 ? '' : 's'} · last ${timeLabel(m.lastAt)}`}</Txt>
              {onOpenPair ? <Txt size={14} bold color={t.accent}>Read ›</Txt> : null}
            </View>
          </>
        );
        const style = { gap: 6, padding: 12, borderTopWidth: i ? 1 : 0, borderColor: t.line };
        return onOpenPair
          ? <Pressable key={m.fromId + '>' + m.toId} onPress={() => onOpenPair(m)} accessibilityRole="button" accessibilityLabel={`Read the conversation between ${m.fromName} and ${m.toName}`} style={style}>{row}</Pressable>
          : <View key={m.fromId + '>' + m.toId} style={style}>{row}</View>;
      })}
    </Card>
  );
}

function PhotoGrid({ d, onOpenMember }: { d: KpiDetail; onOpenMember?: (id: string) => void }) {
  if (!d.photos!.length) return <Card pad={16}><Txt sub size={14}>No photos uploaded on these days.</Txt></Card>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {d.photos!.map((p) => (
        <Pressable key={p.photo.id} onPress={onOpenMember ? () => onOpenMember(p.memberId) : undefined} disabled={!onOpenMember}
          accessibilityRole={onOpenMember ? 'button' : undefined} accessibilityLabel={`Photo by ${p.memberName}`} style={{ width: 132, gap: 4 }}>
          <PhotoTile photo={p.photo} style={{ width: 132, height: 132 }} />
          <Txt bold size={13} numberOfLines={1}>{p.memberName}</Txt>
          <Txt sub size={12} numberOfLines={1}>{`${p.photo.kind}${p.photo.rating !== 'safe' ? ' · ' + p.photo.rating : ''}${p.photo.status !== 'approved' ? ' · ' + p.photo.status : ''}`}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

const KIND: Record<string, string> = { photo: 'Photo', message: 'Held message', report: 'Member report', profile: 'Profile text', risk: 'Scam risk', member: 'Account review', email: 'Email' };

function ModerationList({ d, onOpenMember, onModeration }: { d: KpiDetail; onOpenMember?: (id: string) => void; onModeration?: () => void }) {
  const t = useTheme();
  return (
    <>
      {onModeration ? <Btn label="Open the moderation queue" size="sm" style={{ alignSelf: 'flex-start' }} onPress={onModeration} /> : null}
      {!d.moderation!.length ? <Card pad={16}><Txt sub size={14}>Nothing was flagged on these days.</Txt></Card> : (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {d.moderation!.map((m, i) => (
            <View key={m.id} style={{ gap: 4, padding: 12, borderTopWidth: i ? 1 : 0, borderColor: t.line }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <Badge label={KIND[m.kind] ?? m.kind} />
                <MemberName id={m.memberId} name={m.memberName} onOpenMember={onOpenMember} />
                <View style={{ flex: 1 }} />
                <Badge label={m.status === 'pending' ? 'Waiting' : m.status === 'approved' ? 'Cleared' : 'Acted on'} tone={m.status === 'pending' ? 'alert' : 'accent'} />
              </View>
              <Txt size={14} numberOfLines={2}>{m.summary}</Txt>
              <Txt sub size={12}>{`${m.reasons.join(', ')} · ${timeLabel(m.createdAt)}`}</Txt>
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

// Platform view: the same lists as one site's details, one section per site, each loaded from that site alone.
type SiteDetail = { s: SiteDashboard; d?: KpiDetail; error?: string };

function NetworkDetailPanel({ api, sites, pick, setPick, today, hidden, onOpenMember, onOpenConversation, onPickSite, onModeration }: {
  api: AdminApi; sites: SiteDashboard[]; pick: Pick | null; setPick: (p: Pick | null) => void; today: string; hidden?: boolean;
  onOpenMember?: (siteId: string, memberId: string) => void; onOpenConversation?: (c: OpenConversation) => void;
  onPickSite?: (id: string) => void; onModeration?: (id: string) => void;
}) {
  const t = useTheme();
  const [rows, setRows] = useState<SiteDetail[] | null>(null);
  useEffect(() => {
    if (!pick) return;
    let live = true;
    setRows(null);
    Promise.all(sites.map((s) => api.dashboardDetail(s.siteId, pick.metric, pick.from, pick.to).then(
      (d): SiteDetail => ({ s, d }),
      (e): SiteDetail => ({ s, error: e instanceof ApiError ? e.message : 'Could not load the details.' }),
    ))).then((r) => { if (live) setRows(r); });
    return () => { live = false; };
  }, [api, sites, pick]);
  if (!pick) return null;
  const metric = pick.metric === 'views' || pick.metric === 'visits' ? 'visitors' : pick.metric;
  const count = (r: SiteDetail) => (!r.d ? 0 : r.d.traffic ? (pick.metric === 'views' ? r.d.traffic.views : pick.metric === 'visits' ? r.d.traffic.visits : r.d.traffic.visitors) : r.d.total);
  const sorted = rows ? [...rows].sort((a, b) => count(b) - count(a)) : null;
  const total = sorted ? sorted.reduce((a, r) => a + count(r), 0) : null;
  // Sites with nothing in the range share one line, so the lists that matter come first.
  const shown = sorted?.filter((r) => r.error || !r.d || count(r) > 0) ?? [];
  const empty = sorted?.filter((r) => !r.error && r.d && count(r) === 0) ?? [];
  const note = shown.find((r) => r.d?.note)?.d?.note;
  return (
    <Sheet hidden={hidden} title={TITLES[pick.metric]} sub={`${rangeLabel(pick)}${total !== null ? ` · ${num(total)} across all sites` : ''}`}
      onClose={() => setPick(null)} nav={<DayNav pick={pick} setPick={setPick} today={today} />}>
      {!sorted ? <Loading /> : null}
      {note ? <Txt sub size={13}>{note}</Txt> : null}
      {sorted && !shown.length ? <Card pad={16}><Txt sub size={14}>Nothing on any site on these days.</Txt></Card> : null}
      {shown.map((r) => {
        const open = onOpenMember ? (id: string) => onOpenMember(r.s.siteId, id) : undefined;
        return (
          <View key={r.s.siteId} style={{ gap: 10, paddingTop: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderColor: t.line, paddingBottom: 6 }}>
              <H size={17} level={3} style={{ flex: 1 }}>{`${r.s.name}${r.d ? ` · ${num(count(r))}` : ''}`}</H>
              {onPickSite ? <Btn label="Open site ›" size="sm" kind="ghost" onPress={() => onPickSite(r.s.siteId)} accessibilityLabel={`Open the ${r.s.name} dashboard`} /> : null}
            </View>
            {r.error || !r.d ? <ErrorText error={r.error ?? 'Could not load the details.'} /> : (
              <>
                {r.d.traffic || r.d.total > r.d.shown ? <DetailSummary d={r.d} metric={metric} /> : null}
                {r.d.people ? <PeopleList d={r.d} onOpenMember={open} /> : null}
                {r.d.messages ? <MessageList d={r.d} onOpenMember={open} onOpenPair={onOpenConversation ? (m) => onOpenConversation({ siteId: r.s.siteId, ...pairOf(m) }) : undefined} /> : null}
                {r.d.photos ? <PhotoGrid d={r.d} onOpenMember={open} /> : null}
                {r.d.moderation ? <ModerationList d={r.d} onOpenMember={open} onModeration={onModeration ? () => onModeration(r.s.siteId) : undefined} /> : null}
                {r.d.traffic ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                    <TopList title="Public pages" empty="No page views on these days." rows={r.d.traffic.pages.map((p) => ({ label: p.path, value: p.views }))} />
                    <TopList title="Where visitors came from" empty="No page views on these days." rows={r.d.traffic.referrers.map((x) => ({ label: x.host || 'Direct or unknown', value: x.views }))} />
                  </View>
                ) : null}
              </>
            )}
          </View>
        );
      })}
      {shown.length && empty.length ? <Txt sub size={13}>{`None on ${empty.map((r) => r.s.name).join(', ')}.`}</Txt> : null}
    </Sheet>
  );
}

// Platform view: what is waiting for review on each site. Each row opens that site's moderation queue.
function WaitingBySite({ sites, onClose, onModeration }: { sites: SiteDashboard[]; onClose: () => void; onModeration?: (id: string) => void }) {
  const t = useTheme();
  const rows = [...sites].sort((a, b) => b.moderationWaiting - a.moderationWaiting);
  const total = rows.reduce((a, s) => a + s.moderationWaiting, 0);
  const photos = rows.reduce((a, s) => a + (s.moderationWaitingPhotos ?? 0), 0);
  return (
    <Sheet title="Waiting for review" sub={`${num(total)} across all sites${photos ? `, ${num(photos)} of them photos` : ''}`} onClose={onClose}>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        {rows.map((s, i) => (
          <Pressable key={s.siteId} onPress={onModeration ? () => onModeration(s.siteId) : undefined} disabled={!onModeration}
            accessibilityRole={onModeration ? 'button' : undefined} accessibilityLabel={onModeration ? `Open the ${s.name} moderation queue` : undefined}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: t.line }}>
            <Txt bold size={15} color={onModeration ? t.accent : undefined} style={{ flex: 1 }}>{s.name}{onModeration ? ' ›' : ''}</Txt>
            {s.moderationWaitingPhotos ? <Txt sub size={13}>{num(s.moderationWaitingPhotos)} photo{s.moderationWaitingPhotos === 1 ? '' : 's'}</Txt> : null}
            <Txt bold size={15}>{num(s.moderationWaiting)}</Txt>
          </Pressable>
        ))}
      </Card>
      <Txt sub size={13}>Open a site to work through its own queue. It opens on the type you reviewed last (Photos at first).</Txt>
    </Sheet>
  );
}

// ---- Total members by place: countries, then states / provinces / regions, then the members there.
// Counts and lists come from each site's own database; on All sites they are added up for the counts only,
// and the member lists stay one section per site.
export type PlaceSite = { siteId: string; name: string };
type PlaceRegionRow = { key: string; name: string; n: number; bySite: Record<string, number> };
type PlaceCountryRow = { code: string; name: string; n: number; bySite: Record<string, number>; regions: PlaceRegionRow[] };
type PlaceStep = { country: string } | { country: string; region?: string; list: true };

function mergePlaces(per: { siteId: string; places: MemberPlaces }[]): PlaceCountryRow[] {
  const countries = new Map<string, PlaceCountryRow>();
  for (const { siteId, places } of per) {
    for (const c of places.countries) {
      const row = countries.get(c.code) ?? { code: c.code, name: c.name, n: 0, bySite: {}, regions: [] };
      row.n += c.n; row.bySite[siteId] = (row.bySite[siteId] ?? 0) + c.n;
      for (const r of c.regions) {
        let x = row.regions.find((y) => y.key === r.key);
        if (!x) { x = { key: r.key, name: r.name, n: 0, bySite: {} }; row.regions.push(x); }
        x.n += r.n; x.bySite[siteId] = (x.bySite[siteId] ?? 0) + r.n;
      }
      countries.set(c.code, row);
    }
  }
  const order = <T extends { n: number; name: string }>(a: T, b: T) => b.n - a.n || a.name.localeCompare(b.name);
  return [...countries.values()].map((c) => ({ ...c, regions: c.regions.sort((a, b) => (a.key === '' ? 1 : 0) - (b.key === '' ? 1 : 0) || order(a, b)) })).sort(order);
}

const regionWord = (code: string) => (code === 'US' ? 'state' : code === 'CA' ? 'province' : 'region');

export function MembersByPlace({ api, sites, total, hidden, onClose, onOpenMember }: {
  api: AdminApi; sites: PlaceSite[]; total: number; hidden?: boolean; onClose: () => void;
  onOpenMember?: (siteId: string, memberId: string) => void;
}) {
  const t = useTheme();
  const [rows, setRows] = useState<PlaceCountryRow[] | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [step, setStep] = useState<PlaceStep | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all(sites.map((s) => api.memberPlaces(s.siteId).then((places) => ({ siteId: s.siteId, places }), () => ({ siteId: s.siteId, places: null as MemberPlaces | null }))))
      .then((r) => {
        if (!live) return;
        setFailed(r.filter((x) => !x.places).map((x) => sites.find((s) => s.siteId === x.siteId)?.name ?? x.siteId));
        setRows(mergePlaces(r.flatMap((x) => (x.places ? [{ siteId: x.siteId, places: x.places }] : []))));
      });
    return () => { live = false; };
  }, [api, sites]);
  const many = sites.length > 1;
  const splitLine = (bySite: Record<string, number>) => (many ? sites.filter((s) => bySite[s.siteId]).map((s) => `${s.name} ${num(bySite[s.siteId])}`).join(' · ') : '');
  const country = step && rows ? rows.find((c) => c.code === step.country) : undefined;
  const region = step && 'list' in step && step.region !== undefined ? country?.regions.find((r) => r.key === step.region) : undefined;
  const back = !step ? null : 'list' in step && (country?.regions.length ?? 0) > 1
    ? { label: `‹ ${country?.name ?? 'Back'}`, go: () => setStep({ country: step.country }) }
    : { label: '‹ All countries', go: () => setStep(null) };
  const title = !step ? 'Total members' : region ? region.name : country?.name ?? 'Members';
  const sub = !step ? `${num(total)} members${many ? ' across all sites' : ''}, by country`
    : region ? `${num(region.n)} in ${country?.name}` : 'list' in step ? `${num(country?.n ?? 0)} in all of ${country?.name}` : `${num(country?.n ?? 0)} members, by ${regionWord(step.country)}`;
  // Rows tap through: a country opens its states (or straight to its members when it has no breakdown).
  const openCountry = (c: PlaceCountryRow) => setStep(c.regions.length === 1 ? { country: c.code, region: c.regions[0].key, list: true } : { country: c.code });
  const Row = ({ label, n, split, onPress, strong }: { label: string; n: number; split?: string; onPress: () => void; strong?: boolean }) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${num(n)} members. Show`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold size={15} color={t.accent}>{label}</Txt>
        {split ? <Txt sub size={13}>{split}</Txt> : null}
      </View>
      <Txt bold={strong} size={15}>{num(n)}</Txt>
      <Txt size={15} color={t.accent}>›</Txt>
    </Pressable>
  );
  const List = ({ children }: { children: ReactNode[] }) => (
    <Card pad={0} style={{ overflow: 'hidden' }}>
      {children.map((c, i) => <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderColor: t.line }}>{c}</View>)}
    </Card>
  );
  return (
    <Sheet hidden={hidden} title={title} sub={sub} onClose={onClose}
      nav={back ? <Btn label={back.label} size="sm" kind="secondary" onPress={back.go} accessibilityLabel={back.label.replace('‹ ', 'Back to ')} /> : undefined}>
      {failed.length ? <ErrorText error={`Could not load ${failed.join(', ')} right now.`} /> : null}
      {!rows ? <Loading /> : !step ? (
        !rows.length ? <Card pad={16}><Txt sub size={14}>No members yet.</Txt></Card> : (
          <>
            <Txt sub size={13}>Where members say they live on their profile. Tap a country for its states, provinces or regions.</Txt>
            <List>{rows.map((c) => <Row key={c.code} label={c.name} n={c.n} split={splitLine(c.bySite)} onPress={() => openCountry(c)} strong />)}</List>
          </>
        )
      ) : !country ? <Card pad={16}><Txt sub size={14}>No members there now.</Txt></Card> : 'list' in step ? (
        <PlaceMembers api={api} sites={sites.filter((s) => (region ?? country).bySite[s.siteId])} country={country.code} region={step.region} onOpenMember={onOpenMember} many={many} />
      ) : (
        <>
          <List>{[
            <Row key="all" label={`Everyone in ${country.name}`} n={country.n} onPress={() => setStep({ country: country.code, list: true })} strong />,
            ...country.regions.map((r) => <Row key={r.key} label={r.name} n={r.n} split={splitLine(r.bySite)} onPress={() => setStep({ country: country.code, region: r.key, list: true })} />),
          ]}</List>
        </>
      )}
    </Sheet>
  );
}

function PlaceMembers({ api, sites, country, region, many, onOpenMember }: {
  api: AdminApi; sites: PlaceSite[]; country: string; region?: string; many: boolean; onOpenMember?: (siteId: string, memberId: string) => void;
}) {
  if (!sites.length) return <Card pad={16}><Txt sub size={14}>No members there now.</Txt></Card>;
  return <>{sites.map((s) => <PlaceSiteMembers key={s.siteId} api={api} site={s} country={country} region={region} heading={many} onOpenMember={onOpenMember} />)}</>;
}

type MemberPage = { total: number; page: number; people: MemberPlaceList['people'] };

function PlaceSiteMembers({ api, site, country, region, heading, onOpenMember }: {
  api: AdminApi; site: PlaceSite; country: string; region?: string; heading: boolean; onOpenMember?: (siteId: string, memberId: string) => void;
}) {
  return <SiteMemberList site={site} heading={heading} listKey={`${country}|${region ?? '*'}`} fetchPage={(page) => api.memberPlaceList(site.siteId, country, region, page)} onOpenMember={onOpenMember} />;
}

/** One site's members in a drill-down, 50 at a time, each with View profile. listKey changes when the list is a different one. */
export function SiteMemberList({ site, heading, listKey, fetchPage, empty = 'No members there now.', onOpenMember }: {
  site: PlaceSite; heading: boolean; listKey: string; fetchPage: (page: number) => Promise<MemberPage>; empty?: string;
  onOpenMember?: (siteId: string, memberId: string) => void;
}) {
  const t = useTheme();
  const [pages, setPages] = useState<MemberPage[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = (page: number, live: () => boolean = () => true) => {
    setBusy(true); setError(null);
    return fetchPage(page).then(
      (r) => { if (live()) { setPages((p) => (page === 1 ? [r] : [...p, r])); setBusy(false); } },
      (e) => { if (live()) { setError(e instanceof ApiError ? e.message : 'Could not load the members.'); setBusy(false); } },
    );
  };
  useEffect(() => {
    let live = true;
    setPages([]); void load(1, () => live);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site.siteId, listKey]);
  const people = pages.flatMap((p) => p.people);
  const last = pages[pages.length - 1];
  const more = last ? last.total - people.length : 0;
  const open = onOpenMember ? (id: string) => onOpenMember(site.siteId, id) : undefined;
  return (
    <View style={{ gap: 10, paddingTop: heading ? 4 : 0 }}>
      {heading ? (
        <View style={{ borderBottomWidth: 1, borderColor: t.line, paddingBottom: 6 }}>
          <H size={17} level={3}>{`${site.name}${last ? ` · ${num(last.total)}` : ''}`}</H>
        </View>
      ) : null}
      {error ? <ErrorText error={error} /> : null}
      {!pages.length && busy ? <Loading /> : null}
      {last && !people.length ? <Card pad={16}><Txt sub size={14}>{empty}</Txt></Card> : null}
      {people.length ? (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {people.map((p, i) => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderColor: t.line }}>
              <Avatar photo={p.photo} size={44} />
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <Txt bold size={15}>{`${p.displayName}${p.age ? `, ${p.age}` : ''}`}</Txt>
                <Txt sub size={13}>{[p.city, `Last active ${dateLabel(p.lastActiveAt)}`].filter(Boolean).join(' · ')}</Txt>
                <Txt sub size={13}>{[p.contact || `ID ${p.id}`, `Joined ${dateLabel(p.createdAt)}`].join(' · ')}</Txt>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {p.imported ? <Badge label="Imported" /> : null}
                  {!p.profileComplete ? <Badge label="Profile not finished" /> : null}
                  {p.tier !== 'free' ? <Badge label={p.tier === 'vip' ? 'VIP' : 'Paid'} /> : null}
                  {p.status !== 'active' ? <Badge label={p.status === 'suspended' ? 'Suspended' : 'Deleted'} tone="alert" /> : null}
                </View>
              </View>
              {open ? <Btn label="View profile" size="sm" kind="secondary" onPress={() => open(p.id)} accessibilityLabel={`View ${p.displayName}'s profile`} /> : null}
            </View>
          ))}
        </Card>
      ) : null}
      {more > 0 ? <Btn label={`Show more (${num(more)} left)`} size="sm" kind="secondary" busy={busy} style={{ alignSelf: 'flex-start' }} onPress={() => void load(last.page + 1)} /> : null}
    </View>
  );
}
