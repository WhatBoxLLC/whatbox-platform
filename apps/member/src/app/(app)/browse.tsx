import { agesLabel, COUPLE_MIXES, coupleLabel, EDUCATION_KEY, GENDERS, startingEducationFilter, tierFor, type MemberCard, type SearchFilters, type SearchResult } from '@whatbox/core';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { awayLabel, DISTANCE_STEPS, distanceLabel } from '../../lib/distance';
import { useSession } from '../../lib/session';
import { tabStorage } from '../../lib/storage';
import {
  Badge, Btn, Card, Check, ChipPicker, Field, Grid, H, Icon, Loading, Notice, PhotoTile, Txt, useTheme, useWide,
} from '../../ui/kit';
import { useHolidayLike } from '../../ui/Holiday';
import { IdBadge } from '../../ui/IdCheck';
import { HiddenCard, useHiddenFromDating } from '../../ui/HiddenNotice';

const SORTS: { label: string; value: NonNullable<SearchFilters['sort']> }[] = [
  { label: 'Recently active', value: 'recent' }, { label: 'Closest', value: 'closest' }, { label: 'New members', value: 'newest' },
];

// Opening a profile leaves Browse, so its filters, results and scroll spot are kept here and put back
// on return. Filters also go in the tab's storage on the web, so a page reload keeps them.
interface Kept { key: string; filters: SearchFilters; res: SearchResult | null; y: number }
let kept: Kept | null = null;
const keptKey = (siteId: string, memberId: string) => `browse:${siteId}:${memberId}`;
function keptFilters(key: string): SearchFilters | null {
  if (kept?.key === key) return kept.filters;
  try { const raw = tabStorage.get(key); return raw ? (JSON.parse(raw) as SearchFilters) : null; } catch { return null; }
}

/** Hidden from Dating (their own switch): Browse is closed for them, with a way back. */
export default function Browse() {
  if (useHiddenFromDating()) {
    return (
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ maxWidth: 640, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, gap: 14 }}>
          <H size={30}>Browse</H>
          <HiddenCard what="dating" />
        </View>
      </ScrollView>
    );
  }
  return <BrowseInner />;
}

function BrowseInner() {
  const { api, me, site, refreshMe } = useSession();
  const t = useTheme();
  const wide = useWide(980);
  const { height } = useWindowDimensions();
  const units = me!.member.unitsResolved;
  const defaults = useCallback((): SearchFilters => ({
    seeking: me!.member.seeking, ageMin: me!.member.ageMin, ageMax: me!.member.ageMax, withinMiles: me!.member.maxMiles === undefined ? 50 : me!.member.maxMiles, withPhoto: true, onlineNow: false, everyone: !!me!.member.showEveryone, sort: 'recent', page: 1, pageSize: 12,
    // Starts from the education they said they'd like in a partner (Dec 15 2026), like age and distance.
    fields: ((): Record<string, string[]> => { const edu = startingEducationFilter(site, me!.member.fields); return edu.length ? { [EDUCATION_KEY]: edu } : {}; })(),
  }), [me, site]);
  const key = keptKey(site.id, me!.member.id);
  const [filters, setFilters] = useState<SearchFilters>(() => keptFilters(key) ?? defaults());
  const [draft, setDraft] = useState(filters);
  // Ages are typed as text so a box can be empty while you type; they're checked when you search.
  const [ageFrom, setAgeFrom] = useState(String(filters.ageMin ?? ''));
  const [ageTo, setAgeTo] = useState(String(filters.ageMax ?? ''));
  const [res, setRes] = useState<SearchResult | null>(() => (kept?.key === key ? kept.res : null));
  const scroller = useRef<{ scrollTo(o: { y: number; animated?: boolean }): void } | null>(null);
  const scrollY = useRef(kept?.key === key ? kept.y : 0);
  const restoreY = useRef(scrollY.current);
  const [showFilters, setShowFilters] = useState(false);
  const [showMore, setShowMore] = useState(false);
  // Closest and New members can be a paid feature; Recently active is for everyone.
  const canSort = me!.perms.sortBrowse !== false;
  const sortTier = tierFor(site.membership, (p) => p.sortBrowse !== false);
  const [sortLocked, setSortLocked] = useState(false);

  const load = useCallback(async (f: SearchFilters, quiet = false) => {
    if (!quiet) setRes(null);
    // Always search for who they want to meet now, so a profile change shows up straight away.
    const r = await api.search({ ...f, seeking: me!.member.seeking });
    setRes(r);
    kept = { key, filters: f, res: r, y: quiet ? scrollY.current : 0 };
  }, [api, me, key]);
  // Coming back from a profile: show the kept results at once and refresh them in place.
  const first = useRef(true);
  useEffect(() => {
    const quiet = first.current && kept?.key === key && kept.res !== null && kept.filters === filters;
    first.current = false;
    if (!quiet) { scrollY.current = 0; restoreY.current = 0; }
    tabStorage.set(key, JSON.stringify(filters));
    load(filters, quiet);
  }, [filters, load, key]);

  const apply = () => {
    // Remember "include everyone" so Discover and the next visit follow it too.
    if (site.nicheIncludeLabel && !!draft.everyone !== !!me!.member.showEveryone) api.updateMe({ showEveryone: !!draft.everyone }).then(() => refreshMe()).catch(() => {});
    const clamp = (v: string, fallback: number) => Math.min(99, Math.max(18, Number(v) || fallback));
    let lo = clamp(ageFrom, 18), hi = clamp(ageTo, 99);
    if (lo > hi) [lo, hi] = [hi, lo];
    setAgeFrom(String(lo)); setAgeTo(String(hi));
    setFilters({ ...draft, ageMin: lo, ageMax: hi, page: 1 });
    setShowFilters(false);
  };
  const reset = () => {
    const d = { ...defaults(), sort: filters.sort };
    setDraft(d); setAgeFrom(String(d.ageMin)); setAgeTo(String(d.ageMax)); setShowMore(false);
    setFilters(d);
  };
  // Note the scroll spot as they leave (the page reports 0 while it is being taken down).
  const openProfile = (id: string) => {
    if (kept?.key === key) kept.y = scrollY.current;
    router.push(`/member/${id}`);
  };
  const filterable = site.fields.filter((f) => f.filterable && (f.type === 'select' || f.type === 'multiselect'));
  const moreCount = filterable.filter((f) => draft.fields?.[f.key]?.length).length;
  const seekingLabel = [
    ...(site.couples ? (me!.member.seekingCouples ?? []).map((c) => COUPLE_MIXES.find((x) => x.value === c)?.label ?? c) : []),
    ...(me!.member.seeking ?? []).map((v) => { const pl = GENDERS.find((g) => g.value === v)?.plural ?? v; return site.couples ? `Single ${pl.replace(/^(Women|Men)$/, (x) => x.toLowerCase())}` : pl; }),
  ].join(', ') || 'Everyone';
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 2);

  const panel = (
    <Card pad={0} style={{ maxHeight: wide ? height - 160 : undefined, overflow: wide ? 'hidden' : 'visible' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10 }}>
        <H size={18} level={2}>Filters</H>
        <Btn label="Reset" kind="secondary" size="sm" onPress={reset} />
      </View>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 18, paddingHorizontal: 20, paddingBottom: 16 }}>
        {/* Who they want to meet comes from their profile, not a filter here. */}
        <View style={{ gap: 4 }}>
          <Txt bold size={14}>Showing</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <Txt>{seekingLabel}</Txt>
            <Btn size="sm" kind="secondary" label="Change in profile" onPress={() => router.push('/me?tab=profile')} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}><Field label="Age from" keyboardType="number-pad" value={ageFrom} placeholder="18" onChangeText={(v) => setAgeFrom(digits(v))} onSubmitEditing={apply} /></View>
          <View style={{ flex: 1 }}><Field label="to" keyboardType="number-pad" value={ageTo} placeholder="99" onChangeText={(v) => setAgeTo(digits(v))} onSubmitEditing={apply} /></View>
        </View>
        <ChipPicker label={`Within, of ${me!.member.city || 'you'}`} options={DISTANCE_STEPS.map((d) => distanceLabel(d, units))} value={distanceLabel(draft.withinMiles ?? null, units)} onChange={(l: string) => setDraft({ ...draft, withinMiles: DISTANCE_STEPS.find((d) => distanceLabel(d, units) === l)! })} />
        <View style={{ gap: 4 }}>
          <Txt bold size={14}>Show only</Txt>
          <Check label="With a photo" value={!!draft.withPhoto} onChange={(v) => setDraft({ ...draft, withPhoto: v })} />
          <Check label="Online now" value={!!draft.onlineNow} onChange={(v) => setDraft({ ...draft, onlineNow: v })} />
          {site.idVerification?.browseFilter ? <Check label="ID verified" value={!!draft.idVerified} onChange={(v) => setDraft({ ...draft, idVerified: v })} /> : null}
        </View>
        {site.nicheIncludeLabel ? (
          <View style={{ gap: 4 }}>
            <Check label={site.nicheIncludeLabel} value={!!draft.everyone} onChange={(v) => setDraft({ ...draft, everyone: v })} />
            <Txt sub size={12}>By default, {site.name} shows members who share the site's focus. Tick this to see everyone.</Txt>
          </View>
        ) : null}
        {filterable.length ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showMore }} onPress={() => setShowMore(!showMore)}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderColor: t.line, paddingTop: 14 }}>
            <Txt bold size={14}>More filters{moreCount ? ` (${moreCount} set)` : ''}</Txt>
            <Txt bold size={14} color={t.accent}>{showMore ? 'Hide' : 'Show'}</Txt>
          </Pressable>
        ) : null}
        {showMore ? filterable.map((f) => (
          <ChipPicker key={f.key} multi label={f.label} options={f.options ?? []} value={draft.fields?.[f.key] ?? []}
            onChange={(v: string[]) => setDraft({ ...draft, fields: { ...draft.fields, [f.key]: v } })} />
        )) : null}
      </ScrollView>
      {/* On a phone the button sticks to the bottom of the screen while the filters scroll past. */}
      <View style={{ padding: 16, borderTopWidth: 1, borderColor: t.line, backgroundColor: t.surface, borderBottomLeftRadius: 18, borderBottomRightRadius: 18,
        ...(!wide && Platform.OS === 'web' ? ({ position: 'sticky', bottom: 0 } as object) : {}) }}>
        <Btn label="Show results" onPress={apply} />
      </View>
    </Card>
  );

  const pages = res ? Math.max(1, Math.ceil(res.total / res.pageSize)) : 1;

  return (
    <ScrollView ref={scroller as any} contentContainerStyle={{ paddingBottom: 48 }} scrollEventThrottle={100}
      // Put the scroll spot back once the cards have been laid out tall enough to reach it.
      onContentSizeChange={(_w, h) => {
        if (restoreY.current > 0 && h > restoreY.current) { const y = restoreY.current; restoreY.current = 0; scroller.current?.scrollTo({ y, animated: false }); }
      }}
      onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}>
      <View style={{ maxWidth: 1200, width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 28, flexDirection: wide ? 'row' : 'column', gap: 28, alignItems: 'flex-start' }}>
        {wide ? <View style={{ width: 300, ...(Platform.OS === 'web' ? ({ position: 'sticky', top: 16 } as object) : {}) }}>{panel}</View> : null}
        <View style={{ flex: 1, width: '100%', gap: 18 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <View>
              <H size={30}>People near you</H>
              {res ? <Txt sub size={14}>{res.total} {res.total === 1 ? 'person matches' : 'people match'} your filters</Txt> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', flexShrink: 1 }}>
              {!wide ? <Btn label={showFilters ? 'Hide filters' : 'Filters'} icon="sliders" kind="secondary" size="sm" onPress={() => setShowFilters(!showFilters)} /> : null}
              {SORTS.map((s) => {
                const locked = s.value !== 'recent' && !canSort;
                return (
                  <Btn key={s.value} size="sm" label={s.label} icon={locked ? 'lock' : undefined} kind={filters.sort === s.value ? 'soft' : 'secondary'}
                    onPress={() => { if (locked) { setSortLocked(true); return; } setSortLocked(false); setDraft({ ...draft, sort: s.value }); setFilters({ ...filters, sort: s.value, page: 1 }); }} />
                );
              })}
            </View>
          </View>
          {sortLocked ? (
            <Notice title="Sorting is a member feature" icon="lock">
              <Txt size={14}>Everyone sees people sorted by who was active most recently. {sortTier ? `Upgrade to ${site.membership.tiers[sortTier].label} to sort by distance or new members.` : ''}</Txt>
              {sortTier ? <Btn size="sm" label="See memberships" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => router.push('/me?tab=settings')} /> : null}
            </Notice>
          ) : null}
          {!wide && showFilters ? panel : null}
          {!res ? <Loading /> : res.people.length === 0 ? (
            <Card style={{ alignItems: 'center', gap: 8 }}>
              <Icon name="search" size={30} color={t.sub} />
              <Txt bold>No one matches yet</Txt>
              <Txt sub center>Try a wider distance or age range.</Txt>
            </Card>
          ) : (
            <Grid min={230}>
              {res.people.map((p) => <PersonCard key={p.id} p={p} width="100%" onOpen={openProfile} onLiked={(liked) => setRes({ ...res, people: res.people.map((x) => (x.id === p.id ? { ...x, likedByMe: liked } : x)) })} />)}
            </Grid>
          )}
          {res && pages > 1 ? (
            <View role="navigation" style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              {Array.from({ length: Math.min(pages, 6) }).map((_, i) => (
                <Btn key={i} size="sm" label={String(i + 1)} kind={res.page === i + 1 ? 'primary' : 'secondary'} onPress={() => setFilters({ ...filters, page: i + 1 })} style={{ minWidth: 44 }} />
              ))}
              {res.page < pages ? <Btn size="sm" label="Next" kind="secondary" onPress={() => setFilters({ ...filters, page: res.page + 1 })} /> : null}
            </View>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

function PersonCard({ p, width, onOpen, onLiked }: { p: MemberCard; width: any; onOpen: (id: string) => void; onLiked: (v: boolean) => void }) {
  const { api, me } = useSession();
  const units = me!.member.unitsResolved;
  const t = useTheme();
  const like = useHolidayLike();
  return (
    <View style={{ width, backgroundColor: t.surface, borderWidth: p.vip ? 2 : 1, borderColor: p.vip ? t.alert : t.line, borderRadius: 18, overflow: 'hidden' }}>
      <Pressable accessibilityLabel={`View ${p.displayName}'s profile`} onPress={() => onOpen(p.id)}>
        <PhotoTile photo={p.mainPhoto} radius={0} style={{ height: 230 }} silhouette="72%">
          <View style={{ position: 'absolute', top: 12, left: 12, flexDirection: 'row', gap: 6 }}>
            {p.vip ? <Badge label="★ VIP" tone="alert" /> : null}
            {p.online ? <Badge label="Online" tone="online" /> : null}
            {p.isNew ? <Badge label="New" /> : null}
            {p.couple ? <Badge label={coupleLabel(p)} tone="dark" /> : null}
          </View>
          <View style={{ position: 'absolute', top: 12, right: 12 }}><Badge label={`${p.photoCount} photo${p.photoCount === 1 ? '' : 's'}`} tone="dark" /></View>
        </PhotoTile>
      </Pressable>
      <View style={{ padding: 14, paddingTop: 12, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Pressable onPress={() => onOpen(p.id)} style={{ flex: 1, gap: 4 }}>
            <Txt bold size={18}>{p.displayName}, {agesLabel(p)}</Txt>
            {p.idVerified ? <IdBadge compact /> : null}
          </Pressable>
          <Pressable
            role="button" accessibilityLabel={p.likedByMe ? `Unlike ${p.displayName}` : `Like ${p.displayName}`}
            onPress={async () => { const r = await api.like(p.id, !p.likedByMe); onLiked(r.liked); }}
            style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: like?.bg ?? (p.likedByMe ? t.alert : t.line), backgroundColor: p.likedByMe ? like?.bg ?? '#FBEAE5' : t.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="heart" size={20} color={like ? (p.likedByMe ? like.heart : like.bg) : t.alert} stroke={2.2} />
            {like?.topper(44)}
          </Pressable>
        </View>
        <Txt sub size={14} numberOfLines={2}>{p.place}{p.miles !== null ? ` · ${awayLabel(p.miles, units)}` : ''}</Txt>
        <Txt size={14} numberOfLines={1} style={{ marginTop: 2 }}>{p.headline}</Txt>
      </View>
    </View>
  );
}
