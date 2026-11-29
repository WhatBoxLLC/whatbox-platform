// KPI dashboard for Owner Admin (one site) and Platform Admin (every site added up).
// Numbers come from each site's own database; traffic is WhatBox's own cookieless count of the public pages.
import { ApiError, type AdminApi, type KpiDay, type KpiMetric, type NetworkDashboard, type SiteDashboard } from '@whatbox/core';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { Card, ErrorText, H, Loading, Notice, Segmented, Txt, useTheme } from './kit';

type Days = '7' | '30' | '90';
const PERIODS: { value: Days; label: string }[] = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }];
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

function usePeriod<T>(load: (days: number) => Promise<T>, deps: unknown[]) {
  const [days, setDays] = useState<Days>('30');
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

export function SiteDashboardView({ api, siteId, onModeration }: { api: AdminApi; siteId: string; onModeration?: () => void }) {
  const { days, setDays, data, error } = usePeriod((d) => api.dashboard(siteId, d), [api, siteId]);
  return (
    <View style={{ gap: 16 }}>
      <Header days={days} setDays={setDays} range={data ? `${dayLabel(data.from)} to ${dayLabel(data.to, true)}` : ''} />
      {error ? <ErrorText error={error} /> : !data ? <Loading /> : (
        <>
          {data.error ? <Notice tone="error" title="Some numbers are missing">{data.error}</Notice> : null}
          <Tiles d={data} onModeration={onModeration} />
          {data.imported.total ? <ImportNote d={data} /> : null}
          <ChartGrid series={data.series} totals={data.totals} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            <TopList title="Top public pages" empty="No page views yet." rows={data.topPages.map((p) => ({ label: p.path, value: p.views }))} />
            <TopList title="Where visitors came from" empty="No page views yet." rows={data.referrers.map((r) => ({ label: r.host || 'Direct or unknown', value: r.views }))} />
          </View>
          <TrafficNote since={data.trafficSince} />
        </>
      )}
    </View>
  );
}

export function NetworkDashboardView({ api, title = 'All sites' }: { api: AdminApi; title?: string }) {
  const { days, setDays, data, error } = usePeriod((d) => api.dashboardAll(d), [api]);
  return (
    <View style={{ gap: 16 }}>
      <Header title={title} days={days} setDays={setDays} range={data ? `${dayLabel(data.from)} to ${dayLabel(data.to, true)}` : ''} />
      {error ? <ErrorText error={error} /> : !data ? <Loading /> : (
        <>
          <Tiles d={data} />
          <SiteTable sites={data.sites} />
          <ChartGrid series={data.series} totals={data.totals} />
          <TrafficNote />
        </>
      )}
    </View>
  );
}

function Header({ title, days, setDays, range }: { title?: string; days: Days; setDays: (d: Days) => void; range: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ gap: 2 }}>
        {title ? <H size={20} level={2}>{title}</H> : null}
        <Txt sub size={14}>{range ? `${range} (UTC)` : ' '}</Txt>
      </View>
      <View style={{ minWidth: 280 }}><Segmented<Days> value={days} onChange={setDays} options={PERIODS} /></View>
    </View>
  );
}

function Delta({ now, before }: { now: number; before: number }) {
  if (!before && !now) return <Txt sub size={13}>No change</Txt>;
  if (!before) return <Txt sub size={13}>New this period</Txt>;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct > 0;
  return (
    <Txt size={13} color={pct === 0 ? undefined : up ? '#23663F' : '#9A4A2E'} bold={pct !== 0}>
      {pct === 0 ? 'Same as before' : `${up ? '▲' : '▼'} ${Math.abs(pct)}% vs previous`}
    </Txt>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: 160, gap: 4 }} pad={16}>
      <Txt sub size={13}>{label}</Txt>
      <H size={28} level={3}>{value}</H>
      {sub}
    </Card>
  );
}

function Tiles({ d, onModeration }: { d: SiteDashboard | NetworkDashboard; onModeration?: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <Tile label="Unique visitors" value={num(d.totals.visitors.now)} sub={<Delta {...d.totals.visitors} />} />
      <Tile label="New sign-ups" value={num(d.totals.signups.now)} sub={<Delta {...d.totals.signups} />} />
      <Tile label="Active members, last 30 days" value={num(d.active.month)} sub={<Txt sub size={13}>{`${num(d.active.day)} today · ${num(d.active.week)} this week`}</Txt>} />
      <Tile label="Messages sent" value={num(d.totals.messages.now)} sub={<Delta {...d.totals.messages} />} />
      <Pressable onPress={onModeration} disabled={!onModeration} style={{ flexGrow: 1, flexBasis: 160 }} accessibilityRole={onModeration ? 'button' : undefined}>
        <Card style={{ gap: 4, borderColor: d.moderationWaiting ? '#F0D3A6' : t.line }} pad={16}>
          <Txt sub size={13}>Waiting for review</Txt>
          <H size={28} level={3}>{num(d.moderationWaiting)}</H>
          <Txt size={13} color={d.moderationWaiting ? '#8A5A12' : '#23663F'} bold>{d.moderationWaiting ? (onModeration ? 'Open the queue ›' : 'In moderation queues') : 'Queue is clear'}</Txt>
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

function ChartGrid({ series, totals }: { series: KpiDay[]; totals: SiteDashboard['totals'] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
      {CHARTS.map((c) => (
        <View key={c.key} style={{ flexGrow: 1, flexBasis: 340, minWidth: 0 }}>
          <BarChart title={c.title} hint={c.hint} unit={c.unit} data={series.map((d) => ({ day: d.day, n: d[c.key] }))}
            total={c.key === 'active' ? `${num(totals.active.now)} a day on average` : `${num(totals[c.key].now)} in total`} />
        </View>
      ))}
    </View>
  );
}

// One series, one axis: thin bars from a zero baseline, a light grid, hover or tap a day for its value.
function BarChart({ title, hint, unit, data, total }: { title: string; hint?: string; unit: [string, string]; data: { day: string; n: number }[]; total: string }) {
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
      <View style={{ gap: 2 }}>
        <Txt bold size={15}>{title}</Txt>
        <Txt size={14} color={h ? t.ink : t.sub} bold={!!h}>{label}</Txt>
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
              <Pressable key={d.day} style={{ flex: 1 }} onHoverIn={() => setHover(i)} onHoverOut={() => setHover((x) => (x === i ? null : x))}
                onPressIn={() => setHover(i)} accessibilityLabel={`${dayLabel(d.day)}: ${d.n}`} />
            ))}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 36 }}>
        <Txt sub size={11}>{data[0] ? dayLabel(data[0].day) : ''}</Txt>
        <Txt sub size={11}>{data.at(-1) ? dayLabel(data.at(-1)!.day) : ''}</Txt>
      </View>
      {hint ? <Txt sub size={12}>{hint}</Txt> : null}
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

function SiteTable({ sites }: { sites: SiteDashboard[] }) {
  const t = useTheme();
  const cols: { label: string; get: (s: SiteDashboard) => string }[] = [
    { label: 'Visitors', get: (s) => num(s.totals.visitors.now) },
    { label: 'Sign-ups', get: (s) => num(s.totals.signups.now) },
    { label: 'Active 30d', get: (s) => num(s.active.month) },
    { label: 'Messages', get: (s) => num(s.totals.messages.now) },
    { label: 'Review', get: (s) => num(s.moderationWaiting) },
  ];
  return (
    <Card style={{ gap: 4 }} pad={16}>
      <Txt bold size={15}>By site</Txt>
      {sites.map((s) => (
        <View key={s.siteId} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderColor: t.line }}>
          <View style={{ flexBasis: 150, flexGrow: 1 }}>
            <Txt bold size={15}>{s.name}</Txt>
            <Txt sub size={12}>{`${num(s.members)} members${s.imported.total ? `, ${num(s.imported.total)} imported` : ''}${s.error ? ' · could not load' : ''}`}</Txt>
          </View>
          {cols.map((c) => (
            <View key={c.label} style={{ width: 74 }}>
              <Txt sub size={11}>{c.label}</Txt>
              <Txt bold size={15}>{c.get(s)}</Txt>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

function TrafficNote({ since }: { since?: string }) {
  return (
    <Txt sub size={13}>
      {`Traffic is WhatBox's own count of the public pages: no cookies, no third parties, and no IP addresses kept. Visitors are counted once a day per device.${since ? ` Counting since ${dayLabel(since, true)}.` : ' Counting starts once this update is live.'} Days are in UTC.`}
    </Txt>
  );
}
