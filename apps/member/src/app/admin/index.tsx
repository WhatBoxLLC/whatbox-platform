// Owner Admin: one login, a site switcher, and per-site moderation, members, fields, pages and settings.
// Platform admins (WhatBox) see every site and can change a site's mode; owners see only their sites.
import {
  ApiError, RATING_LABEL, cookieNoticeOf, countryName, type AdminApi, type CampaignView, type MemberStatus, type AdminMemberFilter, type ImportedComeback, IMPORTED_COMEBACK_DAYS, type AdminEventRow, type AdminNewsRow, GENDERS, type Gender, type AdminMemberProfile, type AdminCodeSend, AdminMemberRow, type ContactMatch, describeContactMatches, findContactInfo, isoToZoned, zonedToIso,
  type AdminSiteSummary, type AdminGroupRow, type AdminGroupPost, GROUP_COLORS, GROUP_DEFAULT_RADIUS_MILES, GROUP_MOD_NUDGE_DAYS, GROUP_MOD_STEP_DOWN_DAYS, type AdminGroupMember, type GroupRole, type ContentPage, type ModerationDecision, type ModerationView, type PhotoView, type TakedownMatch,
  type AdminFeedbackRow, FEEDBACK_TOPIC_LABEL, type AdminConversationRow, type AdminLikeRow, type AdminMessageRow, type SuspendReason, DEFAULT_ID_VERIFICATION, DEFAULT_REACH_STYLE, HOLIDAYS, holidaySettings, leprechaunOk, type Holiday, REACH_STYLES, REACH_MIN_PEOPLE, ID_PROVIDERS, type IdVerificationSettings,
  type MemberWatch, type WatchReason, WATCH_REASONS, type ModerationCounts, type ModerationType, MODERATION_TYPES,
  type ProfileFieldDef, type RiskFlag, STATURE_PHOTO, type StatureLook, type Site, type SiteStats, type SiteTheme, TIERS, type Tier, type TierPerms, canSortBrowse, languageName, type Translation,
} from '@whatbox/core';
import { router } from 'expo-router';
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, type ScrollViewInstance, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { adminApi, IS_PREVIEW, ON_ADMIN_HOST, WHATBOX_ICONS } from '../../lib/backend';
import { storage } from '../../lib/storage';
import { usDate, usDateTime, usMonthYear } from '../../lib/dates';
import { PlatformPanel, WhatBoxAiPanel } from '../../ui/PlatformPanel';
import { AuditList } from '../../ui/AuditList';
import { PhotoViewer } from '../../ui/PhotoViewer';
import { TeachAiForm, TeachAiPage, type TeachTarget } from '../../ui/TeachAi';
import { NewsList } from '../../ui/HomeExtras';
import { DemographicsView } from '../../ui/Demographics';
import { NetworkDashboardView, SiteDashboardView, SourceLine, type OpenConversation } from '../../ui/Dashboard';
import { confirmDiscard, confirmLeave, SaveBar, SaveState, UnsavedScope, useUnsavedGuard } from '../../ui/unsaved';
import { Translatable } from '../../ui/Translatable';
import { GroupLogo, GroupLogoPicker } from '../../ui/GroupLogo';
import { BrandSection } from '../../ui/BrandSection';
import { HolidayFall, HolidayGreeting } from '../../ui/Holiday';
import { DatePick, DURATIONS, DurationPick, PlacePick, TimePick } from '../../ui/DateTimePick';
import { MemberGroupGuide, OrganizerGroupGuide } from '../../ui/GroupGuides';
import { VetFlags } from '../../ui/VetFlags';
import {
  Avatar, Badge, Btn, Card, Check, Chip, ChipPicker, ErrorText, Field, fonts, H, Icon, Loading, Notice, PhotoTile,
  relTime, Segmented, ThemeOverrideProvider, Toggle, Txt, useTheme, useWide, type IconName,
} from '../../ui/kit';

const ADMIN_THEME: SiteTheme = {
  ground: '#F4F5F3', surface: '#FFFFFF', ink: '#1C2321', sub: '#4F5A57', line: '#E1E4E0', accent: '#1F4B46',
  accentSoft: '#E3ECEA', second: '#D98A5F', alert: '#9A4A2E', headingFont: 'Bricolage Grotesque', bodyFont: 'Figtree', radius: 10,
};
const TOKEN_KEY = 'whatbox.admin.token';
type Tab = 'overview' | 'demographics' | 'moderation' | 'feedback' | 'teach' | 'members' | 'email' | 'news' | 'fields' | 'events' | 'groups' | 'pages' | 'settings';
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'overview', label: 'Dashboard', icon: 'grid' },
  { key: 'demographics', label: 'Demographics', icon: 'chart' },
  { key: 'moderation', label: 'Moderation', icon: 'shield' },
  { key: 'feedback', label: 'Feedback', icon: 'chat' },
  { key: 'teach', label: 'Teach WhatBox AI', icon: 'flag' },
  { key: 'members', label: 'Members', icon: 'users' },
  { key: 'email', label: 'Email members', icon: 'send' },
  { key: 'news', label: 'Site news', icon: 'file' },
  { key: 'fields', label: 'Profile fields', icon: 'sliders' },
  { key: 'events', label: 'Events', icon: 'calendar' },
  { key: 'groups', label: 'Groups', icon: 'users' },
  { key: 'pages', label: 'Public pages', icon: 'file' },
  { key: 'settings', label: 'Site settings', icon: 'settings' },
];

/** The admin is WhatBox's, not any one site's: show WhatBox's browser icons while it's open, and put the
 * site's back on the way out (only possible on the fallback addresses that also serve member pages). */
function useWhatBoxIcons() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const undo: (() => void)[] = [];
    const set = (rel: string, href: string, type?: string) => {
      const els = Array.from(document.head.querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`));
      els.forEach((el) => el.remove());
      const el = document.createElement('link');
      el.rel = rel; el.href = href; if (type) el.type = type;
      document.head.appendChild(el);
      undo.push(() => { el.remove(); els.forEach((old) => document.head.appendChild(old)); });
    };
    set('icon', WHATBOX_ICONS.icon, 'image/png');
    set('apple-touch-icon', WHATBOX_ICONS.appleTouch);
    return () => undo.forEach((f) => f());
  }, []);
}

export default function AdminScreen() {
  useWhatBoxIcons();
  return (
    <ThemeOverrideProvider value={ADMIN_THEME}>
      <View style={{ flex: 1, backgroundColor: ADMIN_THEME.ground }}>
        <Admin />
      </View>
    </ThemeOverrideProvider>
  );
}

function Admin() {
  const [api, setApi] = useState<AdminApi | null>(null);
  const [me, setMe] = useState<Awaited<ReturnType<AdminApi['me']>> | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    (async () => {
      const a = await adminApi();
      const token = await storage.get(TOKEN_KEY);
      a.setToken(token);
      if (token) { try { setMe(await a.me()); } catch { await storage.set(TOKEN_KEY, null); } }
      setApi(a); setChecked(true);
    })();
  }, []);

  if (!checked || !api) return <Loading />;
  if (!me) return <AdminLogin api={api} onIn={async (token) => { api.setToken(token); await storage.set(TOKEN_KEY, token); setMe(await api.me()); }} />;
  return <Dashboard api={api} me={me} reload={async () => setMe(await api.me())} onOut={async (everywhere) => { await api.signOut(everywhere); await storage.set(TOKEN_KEY, null); setMe(null); }} />;
}

function AdminLogin({ api, onIn }: { api: AdminApi; onIn: (token: string) => Promise<void> }) {
  const [email, setEmail] = useState(IS_PREVIEW ? 'owner@whatbox.test' : '');
  const [challenge, setChallenge] = useState<{ challengeId: string; devCode?: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  };
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Card style={{ width: '100%', maxWidth: 420, gap: 16 }} pad={28}>
        <WhatBoxMark />
        <H size={26}>Owner Admin</H>
        <Txt sub size={15}>Manage your sites, review flagged content and edit public pages.</Txt>
        {!challenge ? (
          <>
            <Field label="Work email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <ErrorText error={error} />
            <Btn label="Send sign-in code" busy={busy} onPress={() => run(async () => setChallenge(await api.start(email)))} />
            {IS_PREVIEW ? <Notice tone="warn" title="Prototype accounts">owner@whatbox.test manages all three demo sites. admin@whatbox.test is the WhatBox platform admin and can also change site modes.</Notice> : null}
          </>
        ) : (
          <>
            {challenge.devCode ? <Notice tone="warn" title="Prototype: nothing was really sent">{`Your code is ${challenge.devCode}.`}</Notice> : <Txt sub>If that email belongs to an admin, a code is on its way.</Txt>}
            <Field label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
            <ErrorText error={error} />
            <Btn label="Sign in" busy={busy} onPress={() => run(async () => { const r = await api.verify(challenge.challengeId, code); await onIn(r.token); })} />
          </>
        )}
        {ON_ADMIN_HOST ? null : <Btn label="Back to the member site" kind="ghost" size="sm" onPress={() => router.replace('/')} />}
      </Card>
    </ScrollView>
  );
}

function WhatBoxMark() {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {Platform.OS === 'web'
        ? <Image source={{ uri: WHATBOX_ICONS.mark }} style={{ width: 28, height: 28 }} accessibilityIgnoresInvertColors aria-hidden />
        : <View style={{ width: 28, height: 28, borderRadius: 7, backgroundColor: t.accent }} />}
      <Text style={{ fontFamily: fonts(t).heading, fontWeight: '700', fontSize: 17, color: t.ink }}>WhatBox</Text>
    </View>
  );
}

function Dashboard({ api, me, reload, onOut }: { api: AdminApi; me: Awaited<ReturnType<AdminApi['me']>>; reload: () => void; onOut: (everywhere?: boolean) => void }) {
  const t = useTheme();
  const wide = useWide(980);
  const [siteId, setSiteId] = useState(me.sites[0]?.id);
  const [tab, setTab] = useState<Tab>('overview');
  const isPlatform = me.admin.role === 'platform';
  const [platformView, setPlatformView] = useState(isPlatform);
  // Platform admins only: All sites and owners, or the shared WhatBox AI photo service.
  const [platformPage, setPlatformPage] = useState<'all' | 'demographics' | 'ai'>('all');
  const pickSite = (id: string) => { if (id === siteId && !platformView) return; if (!confirmLeave()) return; setSiteId(id); setPlatformView(false); };
  const showPlatform = (page: 'all' | 'demographics' | 'ai' = 'all') => { if (platformView && platformPage === page) return; if (!confirmLeave()) return; setPlatformPage(page); setPlatformView(true); };
  const [dashMember, setDashMember] = useState<string | null>(null);
  const [netMember, setNetMember] = useState<{ siteId: string; memberId: string } | null>(null);
  // A conversation opened from the dashboard's Messages sent list. It steps aside while a profile is open on top.
  const [convo, setConvo] = useState<OpenConversation | null>(null);
  // Picking the tab you're already on starts that tab over (back to its list), like a fresh visit.
  const [tabVisit, setTabVisit] = useState(0);
  const pickTab = (k: Tab) => { if (!confirmLeave()) return; if (k === tab && !platformView) { setTabVisit((n) => n + 1); return; } setTab(k); setPlatformView(false); };
  const [site, setSite] = useState<Site | null>(null);
  const [stats, setStats] = useState<SiteStats | null>(null);
  const reloadStats = useCallback(() => { if (siteId) api.stats(siteId).then(setStats); }, [api, siteId]);
  // Counts in the menu (Moderation, Feedback) are refreshed on every tab change too, so work done in one tab
  // (or by another admin) never leaves a stale number behind.
  useEffect(() => { reloadStats(); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!siteId) return;
    setSite(null); setStats(null);
    api.site(siteId).then(setSite);
    reloadStats();
  }, [api, siteId, reloadStats]);
  const current = me.sites.find((s) => s.id === siteId);

  const nav = (
    <View style={{ gap: 18 }}>
      <WhatBoxMark />
      {isPlatform ? (
        <View style={{ gap: 2 }}>
          {([['all', 'All sites and owners', 'grid'], ['demographics', 'Demographics, all sites', 'chart'], ['ai', 'WhatBox AI', 'image']] as const).map(([page, label, icon]) => {
            const on = platformView && platformPage === page;
            return (
              <Pressable key={page} onPress={() => showPlatform(page)} aria-current={on ? 'page' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, minHeight: 42, borderRadius: 10, backgroundColor: on ? t.accentSoft : 'transparent' }}>
                <Icon name={icon} size={18} color={on ? t.accent : t.sub} />
                <Txt bold={on} size={15} color={on ? t.accent : t.ink}>{label}</Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <View style={{ gap: 6 }}>
        {me.sites.map((s, i) => (
          <View key={s.id} style={{ gap: 6 }}>
            {i === 0 || s.account !== me.sites[i - 1].account
              ? <Txt sub size={12} bold style={{ letterSpacing: 0.6, marginTop: i ? 8 : 0 }}>{(s.account ?? me.admin.accountName ?? 'Sites').toUpperCase()}</Txt> : null}
            <SitePill s={s} on={!platformView && s.id === siteId} onPress={() => pickSite(s.id)} />
          </View>
        ))}
      </View>
      <View style={{ gap: 2 }}>
        {TABS.map((tb) => {
          const on = !platformView && tb.key === tab;
          return (
            <Pressable key={tb.key} onPress={() => pickTab(tb.key)} aria-current={on ? 'page' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, minHeight: 42, borderRadius: 10, backgroundColor: on ? t.accentSoft : 'transparent' }}>
              <Icon name={tb.icon} size={18} color={on ? t.accent : t.sub} />
              <Txt bold={on} size={15} color={on ? t.accent : t.ink}>{tb.label}</Txt>
              {tb.key === 'moderation' && stats?.openModeration ? <View style={{ marginLeft: 'auto' }}><Badge label={String(stats.openModeration)} tone="alert" /></View> : null}
              {tb.key === 'feedback' && stats?.openFeedback ? <View style={{ marginLeft: 'auto' }}><Badge label={String(stats.openFeedback)} tone="alert" /></View> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={{ gap: 4, borderTopWidth: 1, borderColor: t.line, paddingTop: 14 }}>
        <Txt bold size={14}>{me.admin.name}</Txt>
        <Txt sub size={13}>{me.admin.email} · {me.admin.role === 'platform' ? 'Platform admin' : `Owner${me.admin.accountName ? ` · ${me.admin.accountName}` : ''}`}</Txt>
        <Txt sub size={12}>Stays signed in for 30 days after you last use the admin.</Txt>
        <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
          <Btn label="Sign out" kind="ghost" size="sm" style={{ paddingHorizontal: 0 }} onPress={() => confirmLeave() && onOut()} />
          <Btn label="Sign out everywhere" kind="ghost" size="sm" style={{ paddingHorizontal: 0 }} onPress={() => confirmLeave() && onOut(true)} />
        </View>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      {wide ? (
        <ScrollView style={{ width: 260, flexGrow: 0, backgroundColor: t.surface, borderRightWidth: 1, borderColor: t.line }} contentContainerStyle={{ padding: 20 }}>{nav}</ScrollView>
      ) : (
        <View style={{ backgroundColor: t.surface, borderBottomWidth: 1, borderColor: t.line, padding: 12, gap: 10 }}>
          <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
            {isPlatform ? <Chip label="All sites" selected={platformView && platformPage === 'all'} onPress={() => showPlatform('all')} /> : null}
            {isPlatform ? <Chip label="All sites demographics" selected={platformView && platformPage === 'demographics'} onPress={() => showPlatform('demographics')} /> : null}
            {isPlatform ? <Chip label="WhatBox AI" selected={platformView && platformPage === 'ai'} onPress={() => showPlatform('ai')} /> : null}
            {me.sites.map((s) => <SitePill key={s.id} s={s} on={!platformView && s.id === siteId} onPress={() => pickSite(s.id)} />)}
          </ScrollView>
          {!platformView ? <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>{TABS.map((tb) => <Chip key={tb.key} label={tb.label + (tb.key === 'moderation' && stats?.openModeration ? ` · ${stats.openModeration}` : tb.key === 'feedback' && stats?.openFeedback ? ` · ${stats.openFeedback}` : '')} selected={tb.key === tab} onPress={() => pickTab(tb.key)} />)}</ScrollView> : null}
        </View>
      )}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: wide ? 32 : 16, paddingBottom: 64 }}>
        <View style={{ maxWidth: 1040, width: '100%', gap: 20 }}>
          {platformView && platformPage === 'ai' ? (
            <>
              <H size={28}>WhatBox AI</H>
              <WhatBoxAiPanel api={api} siteNames={Object.fromEntries(me.sites.map((s) => [s.id, s.name]))} />
            </>
          ) : platformView && platformPage === 'demographics' ? (
            <>
              <H size={28}>Demographics, all sites</H>
              <DemographicsView api={api} sites={me.sites.map((s) => ({ siteId: s.id, name: s.name }))} memberOpen={!!netMember}
                onOpenMember={(id, member) => setNetMember({ siteId: id, memberId: member })} />
              {netMember ? <MemberProfilePanel api={api} siteId={netMember.siteId} memberId={netMember.memberId} onClose={() => setNetMember(null)} /> : null}
            </>
          ) : platformView ? (
            <>
              <H size={28}>WhatBox platform</H>
              <NetworkDashboardView api={api} title="All sites at a glance" onPickSite={(id) => { pickSite(id); setTab('overview'); }}
                onModeration={(id) => { pickSite(id); setTab('moderation'); }}
                onOpenMember={(id, member) => setNetMember({ siteId: id, memberId: member })} onOpenConversation={setConvo} memberOpen={!!netMember || !!convo} />
              <ConversationPanel api={api} convo={netMember ? null : convo} onClose={() => setConvo(null)} onOpenMember={(id, member) => setNetMember({ siteId: id, memberId: member })} />
              {netMember ? <MemberProfilePanel api={api} siteId={netMember.siteId} memberId={netMember.memberId} onClose={() => setNetMember(null)} /> : null}
              <PlatformPanel api={api} onSitesChanged={reload} />
            </>
          ) : (<>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <H size={28}>{TABS.find((x) => x.key === tab)!.label}</H>
            {current ? <Badge label={current.domain ? `${current.name} · ${current.domain}` : current.name} /> : null}
            {current?.mode === 'sensitive' ? <Badge label="Sensitive site" tone="dark" /> : null}
          </View>
          {!site || !siteId ? <Loading /> : (
            <Fragment key={tabVisit}>
              {tab === 'overview' ? <><SiteDashboardView api={api} siteId={siteId} onModeration={() => setTab('moderation')} onOpenMember={setDashMember} onOpenConversation={setConvo} memberOpen={!!dashMember || !!convo} />
                <ConversationPanel api={api} convo={dashMember ? null : convo} onClose={() => setConvo(null)} onOpenMember={(_, member) => setDashMember(member)} />
                <MemberProfilePanel api={api} siteId={siteId} memberId={dashMember} onClose={() => setDashMember(null)} /><Overview stats={stats} site={site} go={pickTab} /><AuditList api={api} siteId={siteId} refreshKey={site} /></> : null}
              {tab === 'demographics' ? <><DemographicsView api={api} sites={[{ siteId, name: site.name }]} memberOpen={!!dashMember} onOpenMember={(_, member) => setDashMember(member)} />
                <MemberProfilePanel api={api} siteId={siteId} memberId={dashMember} onClose={() => setDashMember(null)} /></> : null}
              {tab === 'moderation' ? <Moderation api={api} siteId={siteId} niche={!!site.settings.niche} onChange={reloadStats} /> : null}
              {tab === 'feedback' ? <FeedbackInbox api={api} siteId={siteId} siteName={site.name} onChange={reloadStats} /> : null}
              {tab === 'teach' ? <TeachTab api={api} siteId={siteId} /> : null}
              {tab === 'members' ? <Members api={api} siteId={siteId} isPlatform={isPlatform} /> : null}
              {tab === 'email' ? <EmailMembers api={api} site={site} go={pickTab} /> : null}
              {tab === 'news' ? <News api={api} site={site} /> : null}
              {tab === 'fields' ? <Fields api={api} site={site} onSite={setSite} /> : null}
              {tab === 'events' ? <Events api={api} site={site} /> : null}
              {tab === 'groups' ? <Groups api={api} site={site} onSite={setSite} /> : null}
              {tab === 'pages' ? <Pages api={api} site={site} /> : null}
              {tab === 'settings' ? <Settings api={api} site={site} onSite={setSite} role={me.admin.role} /> : null}
            </Fragment>
          )}
          </>)}
        </View>
      </ScrollView>
    </View>
  );
}

function SitePill({ s, on, onPress }: { s: AdminSiteSummary; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} aria-current={on ? 'true' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, minHeight: 42, borderRadius: 10, borderWidth: 1.5, borderColor: on ? s.accent : t.line, backgroundColor: on ? '#FFFFFF' : t.ground }}>
      <Svg width={14} height={14} aria-hidden><Circle cx={7} cy={7} r={6} fill={s.accent} /></Svg>
      <Txt bold size={14}>{s.name}</Txt>
      <Txt sub size={12}>{s.mode}</Txt>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: 150, gap: 2 }} pad={18}>
      <Txt sub size={13}>{label}</Txt>
      <H size={30} level={3}>{String(value)}</H>
    </Card>
  );
}

function Overview({ stats, site }: { stats: SiteStats | null; site: Site; go: (t: Tab) => void }) {
  if (!stats) return <Loading />;
  const ms = site.settings.membership;
  return (
    <View style={{ gap: 18 }}>
      <Card style={{ gap: 10 }}>
        <H size={18} level={2}>How {site.name} is set up</H>
        <Txt sub size={15}>{stats.members.toLocaleString('en-US')} members, {stats.paid.toLocaleString('en-US')} on Paid or VIP.</Txt>
        <Txt sub size={15}>Mode: {site.settings.mode}. Photos are {site.settings.photoModeration === 'pre' ? 'hidden until approved' : 'visible right away and reviewed after'}. Payments: {site.settings.paymentProvider}.</Txt>
        <Txt sub size={15}>Paywall: {ms.paywallEnabled ? `on, with ${TIERS.map((x) => ms.tiers[x].label).join(', ')} levels` : 'off, so every member has full access'}.</Txt>
        <Txt sub size={15}>Public teasers: {site.settings.mode === 'sensitive' ? 'never (sensitive site)' : site.settings.publicTeasers ? 'members can opt in' : 'off'}.</Txt>
        <Txt sub size={15}>Google tags: {site.settings.googleTags?.enabled ? COOKIE_STATUS[cookieNoticeOf(site)] : 'off'}.</Txt>
        <Txt sub size={15}>Meta Pixel: {site.settings.metaPixel?.enabled ? COOKIE_STATUS[cookieNoticeOf(site)] + (site.settings.metaPixel.serverSignups ? '; sign-ups counted from the server with no personal details' : '') : 'off'}.</Txt>
        <Txt sub size={15}>Reddit Pixel: {site.settings.redditPixel?.enabled ? COOKIE_STATUS[cookieNoticeOf(site)] + (site.settings.redditPixel.serverSignups ? '; sign-ups counted from the server with no personal details' : '') : 'off'}.</Txt>
      </Card>
    </View>
  );
}

const CONTACT_FLAG = 'contact info in profile';
const KIND_LABEL: Record<ContactMatch['kind'], string> = { email: 'email', url: 'link', phone: 'phone number', handle: 'app handle' };

function Moderation({ api, siteId, niche, onChange }: { api: AdminApi; siteId: string; niche?: boolean; onChange: () => void }) {
  const t = useTheme();
  const [status, setStatus] = useState<'pending' | 'all'>('pending');
  const [items, setItems] = useState<ModerationView[] | null>(null);
  const [big, setBig] = useState<PhotoView | null>(null);
  const [recheck, setRecheck] = useState<{ busy: boolean; note?: string }>({ busy: false });
  const [suspendFor, setSuspendFor] = useState<string | null>(null);
  const [nicheRun, setNicheRun] = useState<{ busy: boolean; note?: string }>({ busy: false });
  const [openId, setOpenId] = useState<string | null>(null);
  const [watchFor, setWatchFor] = useState<string | null>(null);
  // Every item has a risk level, so the whole queue can be narrowed to High, Medium or Low.
  // Possible scammers at the chosen level can also be decided all at once (they run into the hundreds after the old-site check).
  const [bucket, setBucket] = useState<'' | Bucket>('');
  const [counts, setCounts] = useState<ModerationCounts | null>(null);
  const [buckets, setBuckets] = useState<Record<Bucket | 'unsorted', number> | null>(null);
  // Inside a level, review one type at a time. Photos come first: they tell the most, and approving them
  // gets photos into Browse sooner (Jeff, Dec 12). The last choice is remembered on this device (null = not read yet).
  const [type, setTypeState] = useState<ModType | null>(null);
  useEffect(() => { storage.get(MOD_TYPE_KEY).then((v) => setTypeState(v === '' || MODERATION_TYPES.includes(v as ModerationType) ? (v as ModType) : 'photos')); }, []);
  const setType = (v: ModType) => { setTypeState(v); storage.set(MOD_TYPE_KEY, v); };
  const load = useCallback(() => {
    if (type === null) return;
    setItems(null);
    const o = { ...(bucket ? { level: bucket } : {}), ...(type ? { type } : {}) };
    api.moderation(siteId, status, Object.keys(o).length ? o : undefined).then(setItems);
    api.moderationCounts(siteId).then(setCounts, () => setCounts(null));
    api.riskBuckets(siteId).then(setBuckets, () => setBuckets(null));
  }, [api, siteId, status, bucket, type]);
  useEffect(() => { load(); }, [load]);
  const levelTotal = (l: Bucket | 'all') => counts ? MODERATION_TYPES.reduce((a, ty) => a + counts[l][ty], 0) : 0;
  const inLevel = counts ? counts[bucket || 'all'] : null;
  const decide = async (id: string, d: ModerationDecision, text?: string) => { await api.decide(siteId, id, d, text); load(); onChange(); };
  // Suspending closes all of the member's waiting items on the server (a report counts as acted on), so just reload.
  const suspendForm = (i: ModerationView) => (
    <SuspendForm api={api} siteId={siteId} memberId={i.memberId} name={i.memberName} onCancel={() => setSuspendFor(null)}
      onDone={(msg) => { setSuspendFor(null); setRecheck({ busy: false, note: `${msg} Their other waiting items were closed.` }); load(); onChange(); }} />
  );
  // Watch… on an item: flag the member without deciding the item (the item stays waiting).
  const watchBtn = (i: ModerationView) => i.memberId && !i.watch ? <Btn size="sm" kind="soft" icon="eye" label="Watch…" onPress={() => setWatchFor(i.id)} /> : null;
  const watchForm = (i: ModerationView) => watchFor === i.id ? (
    <WatchForm api={api} siteId={siteId} memberId={i.memberId} name={i.memberName} onCancel={() => setWatchFor(null)}
      onDone={(msg, w) => { setWatchFor(null); setRecheck({ busy: false, note: msg }); setItems((xs) => xs?.map((x) => x.memberId === i.memberId ? { ...x, watch: w } : x) ?? xs); }} />
  ) : null;
  const labels: Record<ModerationView['kind'], [string, string, string]> = {
    photo: ['Photo', 'Approve', 'Reject photo'],
    message: ['Held message', 'Release to recipient', 'Keep blocked'],
    report: ['Member report', 'Suspend member', 'Dismiss'],
    profile: ['Profile text', 'Looks fine', 'Clear all of "About me"'],
    risk: ['Possible scammer', 'Looks fine', 'Suspend member'],
    member: ['Account review', 'Looks fine', 'Suspend account'],
    email: ['Lost access to email', 'Move account to the new email', 'Decline'],
    takedown: ['Removal request', 'Done: content removed', 'No action needed'],
    chat: ['Hidden group chat posts', 'Looks fine', 'Remove from all groups'],
  };
  const runNiche = async () => {
    setNicheRun({ busy: true });
    try {
      const r = await api.runNicheChecks(siteId);
      setItems(r.items); onChange();
      setNicheRun({ busy: false, note: `Checked ${r.checked} members. ${r.flagged === 0 ? 'Nothing new to review.' : r.flagged === 1 ? '1 new account to review.' : `${r.flagged} new accounts to review.`}` });
    } catch (e) { setNicheRun({ busy: false, note: e instanceof ApiError ? e.message : 'Check failed.' }); }
  };
  const stale = (items ?? []).filter((i) => i.status === 'pending' && i.kind === 'profile' && i.reasons.length === 1 && i.reasons[0] === CONTACT_FLAG && !i.contactMatches?.length).length;
  const runRecheck = async () => {
    setRecheck({ busy: true });
    try {
      const r = await api.recheckModeration(siteId);
      setItems(r.items); onChange();
      setRecheck({ busy: false, note: r.cleared ? r.cleared === 1 ? '1 item marked fine: the updated check finds no contact info in it.' : `${r.cleared} items marked fine: the updated check finds no contact info in them.` : 'Nothing to clear: every waiting item still has contact info.' });
    } catch (e) { setRecheck({ busy: false, note: e instanceof ApiError ? e.message : 'Re-check failed.' }); }
  };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Waiting" selected={status === 'pending'} onPress={() => setStatus('pending')} />
        <Chip label="All" selected={status === 'all'} onPress={() => setStatus('all')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <Txt sub size={14}>Risk:</Txt>
        <Chip label={counts ? `All levels (${levelTotal('all')})` : 'All levels'} selected={!bucket} onPress={() => setBucket('')} />
        {(['high', 'medium', 'low'] as Bucket[]).map((b) => <Chip key={b} label={counts ? `${BUCKET_LABEL[b]} (${levelTotal(b)})` : BUCKET_LABEL[b]} selected={bucket === b} onPress={() => setBucket(b)} />)}
        {counts ? <Txt sub size={12}>Counts are items waiting.</Txt> : null}
      </View>
      {type !== null ? (
        <Segmented<ModType> value={type} onChange={setType}
          options={[...MODERATION_TYPES.map((ty) => ({ value: ty as ModType, label: inLevel ? `${MOD_TYPE_LABEL[ty]} (${inLevel[ty]})` : MOD_TYPE_LABEL[ty] })),
            { value: '' as ModType, label: inLevel ? `All (${MODERATION_TYPES.reduce((a, ty) => a + inLevel[ty], 0)})` : 'All' }]} />
      ) : null}
      {bucket && buckets && buckets[bucket] > 0 && (type === '' || type === 'other') ? (
        <ScamBuckets api={api} siteId={siteId} buckets={buckets} bucket={bucket} onDone={() => { load(); onChange(); }} />
      ) : null}
      {stale ? (
        <Notice tone="info" title={stale === 1 ? '1 "contact info" flag no longer holds up' : `${stale}${items && items.length >= 200 ? '+' : ''} "contact info" flags no longer hold up`}>
          <Txt size={15}>The import used an older, looser check that read phrases like "at heart. more" as an email address. The updated check finds no contact info in these profiles. Re-checking marks only those items fine and changes no profile text.</Txt>
          <Btn size="sm" label="Re-check and clear them" busy={recheck.busy} style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={runRecheck} />
        </Notice>
      ) : null}
      {recheck.note ? <Notice tone="success" icon="check">{recheck.note}</Notice> : null}
      {niche ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Btn size="sm" kind="secondary" icon="search" label="Check all members" busy={nicheRun.busy} onPress={runNiche} />
          <Txt sub size={13} style={{ flex: 1, minWidth: 220 }}>Looks for answers that don't add up (stated condition vs. height and gender) and fetish or "third" wording. Accounts marked fine stay closed unless their answers change.</Txt>
        </View>
      ) : null}
      {nicheRun.note ? <Notice tone="success" icon="check">{nicheRun.note}</Notice> : null}
      {!items ? <Loading /> : items.length === 0 ? (
        <Notice tone="success" icon="check">{type || bucket
          ? `No ${type ? MOD_TYPE_LABEL[type].toLowerCase() : 'items'} ${status === 'pending' ? 'waiting' : 'here'}${bucket ? ` at ${BUCKET_LABEL[bucket]} risk` : ''}.${type && inLevel && MODERATION_TYPES.some((ty) => inLevel[ty] > 0) ? ` Still waiting here: ${MODERATION_TYPES.filter((ty) => inLevel[ty] > 0).map((ty) => `${MOD_TYPE_LABEL[ty]} ${inLevel[ty]}`).join(', ')}.` : ''}`
          : 'Nothing waiting. New uploads, held messages, reports and sign-in location flags land here.'}</Notice>
      ) : items.map((i) => (
        <Card key={i.id} style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
          {i.photo ? (
            <Pressable onPress={() => setBig(i.photo!)} accessibilityRole="button" accessibilityLabel="View photo larger">
              <PhotoTile photo={i.photo} style={{ width: 110, height: 110 }} />
              <Txt sub size={12} center>Click to enlarge</Txt>
            </Pressable>
          ) : (
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: i.kind === 'message' || i.kind === 'chat' ? '#FFF4E5' : t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={i.kind === 'message' || i.kind === 'chat' ? 'chat' : i.kind === 'report' || i.kind === 'member' ? 'flag' : i.kind === 'risk' ? 'globe' : i.kind === 'email' ? 'send' : i.kind === 'takedown' ? 'flag' : 'user'} color={i.kind === 'message' || i.kind === 'chat' ? '#8A5A12' : t.accent} />
            </View>
          )}
          <View style={{ flex: 1, minWidth: 240, gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Txt bold>{labels[i.kind][0]}</Txt>
              <Txt sub size={14}>{i.kind === 'report' || i.kind === 'member' ? 'about' : i.kind === 'email' ? 'for' : 'from'} {i.memberName} · {relTime(i.createdAt)}</Txt>
              {i.status !== 'pending' ? <Badge label={i.status} tone="dark" /> : null}
              {i.level ? <Badge label={`${BUCKET_LABEL[i.level]} risk`} tone={i.level === 'high' ? 'alert' : i.level === 'medium' ? 'accent' : 'dark'} /> : null}
              {i.watch ? <Badge label="Watching" tone="alert" /> : null}
            </View>
            {i.watch ? <Txt size={13} color={t.alert}>{`You're watching ${i.memberName}: ${watchLine(i.watch)}`}</Txt> : null}
            {i.messageBody ? <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12 }}><Txt size={15}>"{i.messageBody}"</Txt></View> : null}
            {i.kind === 'profile' && i.profileText !== undefined
              ? (
                <>
                  <ProfileTextReview item={i} onProfile={() => setOpenId(i.memberId)} onDecide={(d, text) => decide(i.id, d, text)} rejectLabel={labels.profile[2]} approveLabel={labels.profile[1]} />
                  {i.status !== 'pending' ? null : suspendFor === i.id ? suspendForm(i) : (
                    <Btn size="sm" label="Suspend member…" kind="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setSuspendFor(i.id)} />
                  )}
                </>
              )
              : i.kind === 'risk' ? (
                <>
                  {/* what raised it (saved then), plus today's hints when they add something */}
                  <Notice tone="warn" icon="globe">{i.summary}</Notice>
                  <RiskNotes flags={(i.flags ?? []).filter((f) => !i.summary.includes(f.text))} />
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{i.reasons.map((r) => <Badge key={r} label={r} tone="accent" />)}</View>
                  {i.status === 'pending' ? (
                    <ActionRow
                      left={<><Btn size="sm" label="See profile" kind="secondary" onPress={() => setOpenId(i.memberId)} />{watchBtn(i)}</>}
                      right={<>
                        <Btn size="sm" label={labels.risk[2]} kind="danger" onPress={() => decide(i.id, 'reject')} />
                        <Btn size="sm" label={labels.risk[1]} onPress={() => decide(i.id, 'approve')} />
                      </>} />
                  ) : null}
                </>
              ) : i.kind === 'chat' ? (
                i.status === 'pending' && suspendFor === i.id ? suspendForm(i) : (
                  <ChatReview item={i} api={api} siteId={siteId} onProfile={() => setOpenId(i.memberId)} watchBtn={watchBtn(i)}
                    onDecide={(d, text) => decide(i.id, d, text)} onSuspend={() => setSuspendFor(i.id)}
                    onRemoved={(msg) => { setRecheck({ busy: false, note: msg }); load(); onChange(); }} />
                )
              ) : i.kind === 'takedown' && i.takedown ? (
                <>
                  {/* From the public "Report content" form. Find the content (See profile on the member, or Members search), remove it, then mark done. */}
                  <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12, gap: 6 }}>
                    <Txt size={15}>{i.takedown.details}</Txt>
                    {i.takedown.where ? <Txt sub size={14}>Where: {i.takedown.where}</Txt> : null}
                    <Txt sub size={14}>{i.takedown.aboutMe ? 'They say they are pictured in it.' : 'Reported on behalf of someone else.'} Reply to: {i.takedownContact}</Txt>
                  </View>
                  {i.takedown.spam?.length ? (
                    <Notice tone="warn" icon="flag" title="Looks like spam">{`${i.takedown.spam.join(', ')}. Probably a bot, not a person. "No action needed" clears it.`.replace(/^./, (c) => c.toUpperCase())}</Notice>
                  ) : null}
                  <TakedownPhotos matches={i.takedownMatches ?? []} pending={i.status === 'pending'}
                    onEnlarge={setBig} onProfile={setOpenId} onRemove={(photoId) => decide(i.id, 'remove_photo', photoId)} />
                  <Txt sub size={13}>Remove the content while you look into it. Anything showing someone under 18 must also be reported to the authorities (in the US, the NCMEC CyberTipline).</Txt>
                  {i.status === 'pending' ? (
                    <ActionRow right={<>
                      <Btn size="sm" label={labels.takedown[2]} kind="secondary" onPress={() => decide(i.id, 'reject')} />
                      <Btn size="sm" label={labels.takedown[1]} onPress={() => decide(i.id, 'approve')} />
                    </>} />
                  ) : null}
                </>
              ) : (
                <>
                  {i.kind !== 'member' ? <Txt size={15}>{i.summary}</Txt> : null}
                  {i.photoGone ? <Notice tone="info">The member deleted this photo before anyone reviewed it, so there is nothing left to approve or reject.</Notice> : null}
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    {i.reasons.map((r) => <Badge key={r} label={r} tone={/money|gift|crypto|scam|transfer|payment|fetish|third/.test(r) ? 'alert' : 'accent'} />)}
                  </View>
                  {i.signals?.length ? (
                    <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12, gap: 4 }}>
                      {i.signals.map((sig) => <Txt key={sig} size={14}>{sig}</Txt>)}
                    </View>
                  ) : null}
                  {i.status === 'pending' && suspendFor === i.id ? suspendForm(i) : i.status === 'pending' && !i.photoGone ? (
                    // See profile on the left; the stern choice, then the easy one, on the right (Jeff, Dec 4).
                    <ActionRow
                      left={i.memberId ? <>
                        <Btn size="sm" label="See profile" kind="secondary" onPress={() => setOpenId(i.memberId)} />
                        {i.kind === 'photo' || i.kind === 'message' ? <Btn size="sm" label="Suspend member…" kind="secondary" onPress={() => setSuspendFor(i.id)} /> : null}
                        {watchBtn(i)}
                      </> : null}
                      right={i.kind === 'report' ? <>
                        <Btn size="sm" label="Suspend member…" kind="danger" onPress={() => setSuspendFor(i.id)} />
                        {i.photoId ? <Btn size="sm" kind="secondary" label="Remove photo" onPress={() => decide(i.id, 'remove_photo')} /> : null}
                        <Btn size="sm" label={labels.report[2]} kind="secondary" onPress={() => decide(i.id, 'reject')} />
                      </> : <>
                        <Btn size="sm" label={labels[i.kind][2]} kind={i.kind === 'member' ? 'danger' : 'secondary'} onPress={() => decide(i.id, 'reject')} />
                        <Btn size="sm" label={labels[i.kind][1]} onPress={() => decide(i.id, 'approve')} />
                      </>} />
                  ) : i.kind === 'member' ? <Btn size="sm" label="See profile" kind="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => setOpenId(i.memberId)} /> : null}
                </>
              )}
            {watchForm(i)}
            {i.status !== 'pending' && !i.photoGone ? <Txt sub size={13}>Decided by {i.decidedBy} {i.decidedAt ? relTime(i.decidedAt) : ''}</Txt> : null}
          </View>
        </Card>
      ))}
      <PhotoLightbox photo={big} onClose={() => setBig(null)} />
      <MemberProfilePanel api={api} siteId={siteId} memberId={openId} onClose={() => setOpenId(null)} onChanged={() => { load(); onChange(); }} />
    </View>
  );
}

/**
 * Moderation → Chat (Jeff, Dec 15): a member whose group chat posts were hidden by the chat rules, with every hidden
 * post, and what to do about them: show a post after all, take them out of a group or all groups, pause their group
 * chat, suspend them, or take them off the site. Admins (owner, Platform Admin) outrank organizers and moderators.
 */
function ChatReview({ item: i, api, siteId, onProfile, onDecide, onSuspend, onRemoved, watchBtn }: {
  item: ModerationView; api: AdminApi; siteId: string; onProfile: () => void; watchBtn: ReactNode;
  onDecide: (d: ModerationDecision, text?: string) => Promise<void>; onSuspend: () => void; onRemoved: (msg: string) => void;
}) {
  const t = useTheme();
  const [confirm, setConfirm] = useState<'site' | 'all' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = i.status === 'pending';
  const run = async (f: () => Promise<unknown>) => { setError(null); try { await f(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not do that.'); } };
  const groups = i.chatGroups ?? [];
  const roleLabel = (r: string) => (r === 'owner' ? ' (organizer)' : r === 'moderator' ? ' (moderator)' : '');
  return (
    <>
      <Txt size={15}>
        {`${i.summary}${i.chatHiddenTotal && i.chatHiddenTotal > (i.chatPosts?.length ?? 0) ? ` (${i.chatHiddenTotal} hidden in all)` : ''}. The group never saw ${(i.chatPosts?.length ?? 0) === 1 ? 'it' : 'them'}.`}
      </Txt>
      {i.chatPausedUntil ? <Notice tone="warn" icon="lock">{`Their group chat is paused until ${usDate(i.chatPausedUntil)}.`}</Notice> : null}
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {i.reasons.map((r) => <Badge key={r} label={r} tone={/scam|hateful|fetish|third|paused/.test(r) ? 'alert' : 'accent'} />)}
      </View>
      <View style={{ gap: 8 }}>
        {(i.chatPosts ?? []).map((p) => (
          <View key={p.id} style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12, gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Txt bold size={14}>{p.groupName}</Txt>
              <Txt sub size={13}>{relTime(p.at)}</Txt>
              {p.reasons.map((r) => <Badge key={r} label={r} tone={/scam|hateful|fetish|third/.test(r) ? 'alert' : 'accent'} />)}
              {p.restoredAt ? <Badge label="Shown after all" tone="dark" /> : null}
            </View>
            <Txt size={15}>"{p.body}"</Txt>
            {!p.restoredAt && !p.removedAt && !p.reasons.includes('contact info') ? (
              <Btn size="sm" kind="ghost" label="Show it in the chat after all" style={{ alignSelf: 'flex-start' }} onPress={() => run(() => onDecide('chat_restore', p.id))} />
            ) : null}
          </View>
        ))}
      </View>
      {pending && groups.length ? (
        <View style={{ gap: 6 }}>
          <Txt sub size={13}>Their groups:</Txt>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {groups.map((g) => (
              <Btn key={g.groupId} size="sm" kind="secondary" icon="x" label={`Remove from ${g.name}${roleLabel(g.role)}${g.status === 'pending' ? ' (asked to join)' : ''}`}
                onPress={() => run(() => onDecide('group_remove', g.groupId))} />
            ))}
          </View>
          <Txt sub size={12}>Removed members can't ask to join that group again for 30 days.</Txt>
        </View>
      ) : null}
      {confirm ? (
        <Notice tone="warn" title={confirm === 'site' ? `Remove ${i.memberName} from the site?` : `Remove ${i.memberName} from all their groups?`}>
          <Txt size={14}>{confirm === 'site'
            ? 'Their account is deleted: they can no longer sign in and disappear from the site. You can restore them from Members within 6 months.'
            : 'They leave every group and can\'t ask to join again for 30 days. This closes the review.'}</Txt>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Btn size="sm" kind="danger" label={confirm === 'site' ? 'Remove from site' : 'Remove from all groups'} onPress={() => run(async () => {
              if (confirm === 'site') { await api.setMemberStatus(siteId, i.memberId, 'deleted'); onRemoved(`${i.memberName} was removed from the site. Their other waiting items were closed.`); }
              else await onDecide('reject');
              setConfirm(null);
            })} />
            <Btn size="sm" kind="secondary" label="Cancel" onPress={() => setConfirm(null)} />
          </View>
        </Notice>
      ) : null}
      <ErrorText error={error} />
      {pending && !confirm ? (
        <ActionRow
          left={<><Btn size="sm" label="See profile" kind="secondary" onPress={onProfile} />{watchBtn}</>}
          right={<>
            <Btn size="sm" kind="danger" label="Remove from site…" onPress={() => setConfirm('site')} />
            <Btn size="sm" kind="danger" label="Suspend member…" onPress={onSuspend} />
            {groups.length ? <Btn size="sm" kind="secondary" label="Remove from all groups…" onPress={() => setConfirm('all')} /> : null}
            <Btn size="sm" kind="secondary" label="Pause group chat 30 days" onPress={() => run(() => onDecide('chat_pause', '30'))} />
            <Btn size="sm" label="Looks fine" onPress={() => run(() => onDecide('approve'))} />
          </>} />
      ) : null}
    </>
  );
}

type Bucket = 'high' | 'medium' | 'low';
type ModType = ModerationType | ''; // '' = all types
const MOD_TYPE_KEY = 'whatbox.admin.moderationType';
/** DateALittle: WhatBox AI's little-person look for one photo, in a few words for the admin profile. */
function statureNote(l: StatureLook): string {
  if (l.score >= STATURE_PHOTO.SHOWS) return 'AI: looks like a little person';
  if ((l.view === 'upper' || l.view === 'full') && l.score <= STATURE_PHOTO.NOT_SHOWN) return `AI: average-height look${l.cues[0] ? ` (${l.cues[0]})` : ''}`;
  return "AI: can't tell stature";
}
const MOD_TYPE_LABEL: Record<ModerationType, string> = { photos: 'Photos', profiles: 'Profiles', messages: 'Messages', chat: 'Chat', other: 'Other' };
const BUCKET_LABEL: Record<Bucket, string> = { high: 'High', medium: 'Medium', low: 'Low' };
const BUCKET_HELP: Record<Bucket, string> = {
  high: 'Several signs together, e.g. signs in from another country plus a random username or scam wording.',
  medium: 'Two signs, e.g. another country through a VPN, or a shared sign-up address.',
  low: 'One sign on its own, e.g. only another country or only a random-looking username. Most likely to be honest members.',
};

/** One-click decisions for all possible scammers at the risk level picked at the top of Moderation. */
function ScamBuckets({ api, siteId, buckets, bucket, onDone }: {
  api: AdminApi; siteId: string; buckets: Record<Bucket | 'unsorted', number>; bucket: Bucket; onDone: () => void;
}) {
  const [confirm, setConfirm] = useState<'approve' | 'reject' | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  useEffect(() => { setConfirm(null); }, [bucket]);
  const n = buckets[bucket];
  const run = async (d: 'approve' | 'reject') => {
    setBusy(true); setNote(null);
    try {
      const r = await api.bulkRisk(siteId, bucket, d, n);
      setNote({ tone: 'success', text: d === 'approve' ? `Marked ${r.done} as fine.` : `Suspended ${r.done} accounts.` });
      setConfirm(null); onDone();
    } catch (e) { setNote({ tone: 'error', text: e instanceof ApiError ? e.message : 'That did not work.' }); }
    setBusy(false);
  };
  return (
    <Card style={{ gap: 10 }}>
      <Txt bold>{BUCKET_LABEL[bucket]}-risk possible scammers: {n} waiting</Txt>
      <Txt sub size={14}>{BUCKET_HELP[bucket]} Look through some of them first; the buttons act on all {n} possible scammers at this level, not on other kinds of items.</Txt>
      {n > 0 ? (
        confirm ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Txt size={15}>{confirm === 'approve' ? (n === 1 ? 'Mark this 1 as fine?' : `Mark all ${n} as fine?`) : `${n === 1 ? 'Suspend this 1 account' : `Suspend all ${n} accounts`}? They can't sign in until reinstated.`}</Txt>
            <Btn size="sm" kind={confirm === 'reject' ? 'danger' : 'primary'} busy={busy} label={confirm === 'approve' ? `Yes, all ${n} look fine` : `Yes, suspend ${n}`} onPress={() => run(confirm)} />
            <Btn size="sm" kind="secondary" label="Cancel" onPress={() => setConfirm(null)} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn size="sm" label={`All ${n} look fine`} onPress={() => setConfirm('approve')} />
            <Btn size="sm" kind="danger" label={`Suspend all ${n}`} onPress={() => setConfirm('reject')} />
          </View>
        )
      ) : null}
      {note ? <Notice tone={note.tone} icon={note.tone === 'success' ? 'check' : 'shield'}>{note.text}</Notice> : null}
    </Card>
  );
}

const RISK_BADGE: Record<RiskFlag['code'], string> = {
  country_mismatch: 'Location mismatch', scam_hub: 'Scam-hub country', shared_signup: 'Shared sign-up address', random_name: 'Random username', tor: 'Tor', hosting: 'VPN or hosting', dropped_i: 'Dropped "I"', spelling: 'British spelling', scam_phrases: 'Scam wording',
  pro_photos: 'All photos professional', some_pro_photos: 'Professional photos', outreach_burst: 'Mass liking', fake_pattern: 'Fake-profile pattern', photo_reused: 'Photo on another account', sexual_name: 'Sexual username', sexual_text: 'Sexual wording',
  impossible_height: 'Impossible height', rare_height: 'Extremely rare height',
  full_name: 'First + last name', full_name_note: 'First + last name', old_name: 'Old-fashioned name',
};

/** Hints from where a member signs in. They are for a person to judge; nothing is blocked automatically. */
function RiskNotes({ flags }: { flags: RiskFlag[] }) {
  if (!flags.length) return null;
  return (
    <View style={{ gap: 6 }}>
      {flags.map((f) => <Notice key={f.code} tone={f.review ? 'warn' : 'info'} icon="globe">{f.text}</Notice>)}
      <Txt sub size={12}>Hints, not proof: VPNs, travel and phone networks can show another country, and plenty of honest people write this way. Nothing is blocked automatically. Professional-looking photos are scored by WhatBox AI on how the photo was made, never on looks. IP country data by DB-IP (db-ip.com, CC BY 4.0); we keep only the country and network type, never the IP address.</Txt>
    </View>
  );
}

/** Splits text into plain and flagged runs so the flagged parts can be highlighted. */
function contactRuns(text: string, matches: ContactMatch[]) {
  const runs: { text: string; kind?: ContactMatch['kind'] }[] = [];
  let pos = 0;
  for (const m of matches) {
    if (m.start > pos) runs.push({ text: text.slice(pos, m.start) });
    runs.push({ text: text.slice(m.start, m.end), kind: m.kind });
    pos = m.end;
  }
  if (pos < text.length) runs.push({ text: text.slice(pos) });
  return runs;
}

function Highlighted({ text, matches }: { text: string; matches: ContactMatch[] }) {
  return (
    <Txt size={15}>
      {contactRuns(text, matches).map((r, idx) => r.kind
        ? <Text key={idx} style={{ backgroundColor: '#FFE08A', color: '#3D2E00', fontWeight: '700', borderRadius: 3 }} accessibilityLabel={`Flagged ${KIND_LABEL[r.kind]}: ${r.text}`}>{r.text}</Text>
        : <Text key={idx}>{r.text}</Text>)}
    </Txt>
  );
}

const COLLAPSE_AT = 600;

/** Moderation buttons: looking (See profile) on the far left, decisions on the far right, so a fast click can't hit the wrong one. */
function ActionRow({ left, right }: { left?: ReactNode; right: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginTop: 6, flexWrap: 'wrap' }}>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', flexShrink: 1 }}>{left}</View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginLeft: 'auto', flexShrink: 1, justifyContent: 'flex-end' }}>{right}</View>
    </View>
  );
}

function ProfileTextReview({ item, onDecide, onProfile, approveLabel, rejectLabel }: {
  item: ModerationView; onDecide: (d: ModerationDecision, text?: string) => Promise<void>; onProfile?: () => void; approveLabel: string; rejectLabel: string;
}) {
  const t = useTheme();
  const text = item.profileText ?? '';
  const matches = item.contactMatches ?? [];
  // digits scattered through the text are only readable together, so show it all
  const [open, setOpen] = useState(text.length <= COLLAPSE_AT || matches.some((m) => m.scattered));
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = item.status === 'pending';
  const contactFlag = item.reasons.includes(CONTACT_FLAG);
  const run = async (d: ModerationDecision, body?: string) => {
    setBusy(true); setError(null);
    try { await onDecide(d, body); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); setBusy(false); }
  };
  // Collapsed: the opening, then a short window around each later flagged part, so nothing flagged is ever hidden.
  const excerpt = () => {
    const spanning = matches.find((m) => m.start < 280 && m.end > 280);
    const headEnd = spanning ? spanning.end : 280;
    const parts: ReactNode[] = [<Highlighted key="head" text={text.slice(0, headEnd).trimEnd() + '…'} matches={matches.filter((m) => m.end <= headEnd)} />];
    matches.filter((m) => m.start >= headEnd).forEach((m, idx) => {
      const from = Math.max(headEnd, m.start - 80);
      const to = Math.min(text.length, m.end + 80);
      parts.push(
        <View key={idx} style={{ borderLeftWidth: 3, borderColor: '#E2B93B', paddingLeft: 10 }}>
          <Txt sub size={13}>Later in the text</Txt>
          <Highlighted text={'…' + text.slice(from, to) + (to < text.length ? '…' : '')} matches={[{ ...m, start: m.start - from + 1, end: m.end - from + 1 }]} />
        </View>,
      );
    });
    return parts;
  };
  if (draft !== null) {
    const live = findContactInfo(draft);
    return (
      <View style={{ gap: 8 }}>
        <Field label={'Edit "About me"'} value={draft} onChangeText={setDraft} multiline style={{ minHeight: 200, textAlignVertical: 'top' }}
          hint={live.length ? `Still found: ${[...new Set(live.map((m) => KIND_LABEL[m.kind]))].join(', ')}.` : 'No contact info found in this version.'} />
        {live.length ? <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12 }}><Highlighted text={draft} matches={live} /></View> : null}
        <ErrorText error={error} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn size="sm" label="Save text and mark fine" busy={busy} onPress={() => run('edit', draft)} />
          <Btn size="sm" kind="secondary" label="Cancel" onPress={() => { setDraft(null); setError(null); }} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12, gap: 8 }}>
        {text ? (open ? <Highlighted text={text} matches={matches} /> : excerpt()) : <Txt sub size={15}>"About me" is empty now.</Txt>}
        {text.length > COLLAPSE_AT ? (
          <Pressable onPress={() => setOpen(!open)} accessibilityRole="button">
            <Txt bold size={14} color={t.accent}>{open ? 'Show less' : `Show full text (${text.length.toLocaleString()} characters)`}</Txt>
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {item.reasons.map((r) => <Badge key={r} label={r} tone={/money|gift|crypto|scam|transfer|payment/.test(r) ? 'alert' : 'accent'} />)}
      </View>
      {matches.length ? (
        <Txt size={14}>Found {describeContactMatches(text, matches, (k) => KIND_LABEL[k]).join(', ')}. Highlighted above.</Txt>
      ) : contactFlag ? (
        <Txt sub size={14}>The updated check finds no contact info in this text. It was flagged by the older, looser check, so "{approveLabel}" is likely right.</Txt>
      ) : null}
      <ErrorText error={error} />
      {pending ? (
        <ActionRow
          left={<>
            {onProfile ? <Btn size="sm" kind="secondary" label="See profile" onPress={onProfile} /> : null}
            {matches.length ? <Btn size="sm" kind="secondary" label="Remove only the contact info" onPress={() => run('redact')} /> : null}
            <Btn size="sm" kind="secondary" label="Edit text" onPress={() => { setDraft(text); setError(null); }} />
          </>}
          right={<>
            <Btn size="sm" kind="danger" label={rejectLabel} onPress={() => run('reject')} />
            <Btn size="sm" label={approveLabel} busy={busy} onPress={() => run('approve')} />
          </>} />
      ) : null}
    </View>
  );
}

/** Full-size photo; with `photos`, < > (and swipe / arrow keys) step through all of them. */
function PhotoLightbox({ photo, photos, caption, actions, onClose }: { photo: PhotoView | null; photos?: PhotoView[]; caption?: (p: PhotoView) => string; actions?: (p: PhotoView) => ReactNode; onClose: () => void }) {
  return <PhotoViewer photo={photo} photos={photos} caption={caption} actions={actions} onClose={onClose} />;
}

/** Admin "Remove photo" with a second tap to confirm. Hides the photo from everyone (it shows as "not approved"
 *  to the member) and closes queue items waiting on it. `onDark` is for the full-size viewer's dark backdrop. */
function RemovePhotoButton({ api, siteId, memberId, photo, onDone, onDark }: {
  api: AdminApi; siteId: string; memberId: string; photo: PhotoView; onDone: (msg: string) => void; onDark?: boolean;
}) {
  const t = useTheme();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setArmed(false); setError(null); }, [photo.id]);
  if (photo.status === 'rejected') return onDark ? null : <Txt sub size={12}>Removed</Txt>;
  const go = async () => {
    if (!armed) { setArmed(true); return; }
    setBusy(true); setError(null);
    try {
      const r = await api.removeMemberPhoto(siteId, memberId, photo.id);
      onDone(`Removed the ${photo.kind} photo.${r.closed ? ` Closed ${r.closed} queue item${r.closed === 1 ? '' : 's'} about it.` : ''}`);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not remove the photo.'); }
    setBusy(false); setArmed(false);
  };
  if (onDark) {
    return (
      <>
        <Pressable onPress={go} disabled={busy} accessibilityRole="button" accessibilityLabel={armed ? 'Tap again to remove this photo' : 'Remove this photo'}
          style={{ backgroundColor: armed ? t.alert : 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, height: 40, justifyContent: 'center' }}>
          <Text style={{ color: armed ? '#fff' : t.alert, fontWeight: '700', fontSize: 15 }}>{busy ? 'Removing…' : armed ? 'Tap again to remove' : 'Remove photo'}</Text>
        </Pressable>
        {armed && !busy ? (
          <Pressable onPress={() => setArmed(false)} accessibilityRole="button" style={{ backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, height: 40, justifyContent: 'center' }}>
            <Text style={{ color: '#1C2321', fontWeight: '600', fontSize: 15 }}>Keep</Text>
          </Pressable>
        ) : null}
        {error ? <Text style={{ color: '#fff', fontSize: 13, alignSelf: 'center' }}>{error}</Text> : null}
      </>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
      <Pressable onPress={go} disabled={busy} accessibilityRole="button" accessibilityLabel={armed ? 'Tap again to remove this photo' : 'Remove this photo'}>
        <Txt size={12} bold color={t.alert}>{busy ? 'Removing…' : armed ? 'Yes, remove' : 'Remove'}</Txt>
      </Pressable>
      {armed && !busy ? (
        <Pressable onPress={() => setArmed(false)} accessibilityRole="button"><Txt size={12} bold color={t.sub}>Keep</Txt></Pressable>
      ) : null}
      {error ? <Txt size={12} color={t.alert}>{error}</Txt> : null}
    </View>
  );
}

/** Everything taught to WhatBox AI on this site; a member's name opens their profile. */
function TeachTab({ api, siteId }: { api: AdminApi; siteId: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  return (
    <>
      <TeachAiPage key={key} api={api} siteId={siteId} onOpenMember={setOpenId} />
      <MemberProfilePanel api={api} siteId={siteId} memberId={openId} onClose={() => { setOpenId(null); setKey(key + 1); }} />
    </>
  );
}

const DELETED_BADGE: Record<NonNullable<AdminMemberRow['deletedReason']>, string> = {
  member: 'Deleted by member', admin: 'Deleted by admin', bounced: 'Removed: email bounced', inactive: "Removed: didn't come back", off_niche: 'Removed: outside the site niche', country: 'Removed: signs in from a blocked country', no_about: 'Removed: no About me',
};

/** "3 days ago" for recent dates; old-site join dates read better as a month and year. */
function joinedLabel(iso: string) {
  const days = (Date.now() - Date.parse(iso)) / 86_400_000;
  if (!Number.isFinite(days)) return 'unknown';
  if (Date.parse(iso) < Date.UTC(1996, 0, 1)) return 'date unknown';
  return days > 60 ? usMonthYear(iso) : relTime(iso);
}

/** Imported members and the 6-month come-back window that starts with the relaunch email. */
function ComebackCard({ c, onShow }: { c: ImportedComeback; onShow: () => void }) {
  const t = useTheme();
  const daysLeft = c.deadline ? Math.ceil((Date.parse(c.deadline) - Date.now()) / 86_400_000) : null;
  const fmt = usDate;
  return (
    <Card style={{ gap: 6 }}>
      <Txt bold>Members from the old site</Txt>
      <Txt size={14}>
        {c.cameBack.toLocaleString()} came back · {c.waiting.toLocaleString()} not back yet{c.removed ? ` · ${c.removed.toLocaleString()} taken off for not coming back` : ''}
      </Txt>
      {daysLeft === null
        ? <Txt sub size={13}>The {Math.round(IMPORTED_COMEBACK_DAYS / 30)}-month countdown starts when the relaunch email starts going out. Until then nobody is taken off.</Txt>
        : daysLeft > 0
          ? <Txt size={13} color={daysLeft <= 30 ? t.alert : t.sub}>
              {daysLeft.toLocaleString()} day{daysLeft === 1 ? '' : 's'} left. Anyone not back by {fmt(c.deadline!)} comes off the site (the relaunch email started {fmt(c.startedAt!)}).
            </Txt>
          : <Txt sub size={13}>The come-back window ended {fmt(c.deadline!)}. Members who weren't back were taken off the site.</Txt>}
      <Txt sub size={13}>Taken off means hidden and never emailed. Signing in within the following 6 months brings them back; after that they're erased for good. Restore keeps someone for good.</Txt>
      {c.waiting ? <Btn size="sm" kind="secondary" label="Show who's not back yet" style={{ alignSelf: 'flex-start' }} onPress={onShow} /> : null}
    </Card>
  );
}

/** Member feedback to this site's team: questions, ideas and problems, answered here (shown on the site and emailed). */
function FeedbackInbox({ api, siteId, siteName, onChange }: { api: AdminApi; siteId: string; siteName: string; onChange: () => void }) {
  const t = useTheme();
  const [status, setStatus] = useState<'waiting' | 'answered' | 'closed' | 'all'>('waiting');
  const [rows, setRows] = useState<AdminFeedbackRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => { setRows(null); api.feedbackList(siteId, status).then(setRows, (e) => setError(e instanceof ApiError ? e.message : 'Could not load feedback.')); }, [api, siteId, status]);
  useEffect(() => { load(); }, [load]);
  const filters: [typeof status, string][] = [['waiting', 'Needs an answer'], ['answered', 'Answered'], ['closed', 'Closed'], ['all', 'All']];
  return (
    <View style={{ gap: 14 }}>
      <Txt sub size={14}>{`What members send from Me → Settings → "Send feedback or a question" on ${siteName}. Your answer shows on their Feedback page and is emailed to them from the site's own address. Only this site's admins see it.`}</Txt>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {filters.map(([k, label]) => <Chip key={k} label={label} selected={status === k} onPress={() => { setStatus(k); setOpenId(null); }} />)}
      </View>
      <ErrorText error={error} />
      {openId ? (
        <FeedbackThread api={api} siteId={siteId} id={openId} onBack={() => { setOpenId(null); load(); onChange(); }} onChange={onChange} onProfile={setProfileId} />
      ) : !rows ? <Loading /> : !rows.length ? (
        <Notice tone="info" icon="chat">{status === 'waiting' ? 'Nothing waiting. New feedback from members shows up here.' : 'No feedback here.'}</Notice>
      ) : (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {rows.map((f, idx) => {
            const last = f.notes[f.notes.length - 1];
            return (
              <Pressable key={f.id} onPress={() => setOpenId(f.id)} accessibilityRole="button" style={{ padding: 14, gap: 4, borderTopWidth: idx ? 1 : 0, borderColor: t.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Txt bold color={t.accent}>{f.memberName}</Txt>
                  <Badge label={FEEDBACK_TOPIC_LABEL[f.topic]} />
                  {f.teamUnread ? <Badge label="New" tone="alert" /> : null}
                  {f.flagged ? <Badge label="Flagged by WhatBox AI" tone="alert" /> : null}
                  {f.memberStatus && f.memberStatus !== 'active' ? <Badge label={f.memberStatus === 'suspended' ? 'Suspended' : 'Deleted'} tone="dark" /> : null}
                  <Txt sub size={13} style={{ marginLeft: 'auto' }}>{relTime(f.updatedAt)}</Txt>
                </View>
                <Txt size={15} numberOfLines={2}>{last.from === 'team' ? `You: ${last.body}` : last.body}</Txt>
                <Txt sub size={13}>{f.notes.length === 1 ? '1 message' : `${f.notes.length} messages`}</Txt>
              </Pressable>
            );
          })}
        </Card>
      )}
      <MemberProfilePanel api={api} siteId={siteId} memberId={profileId} onClose={() => setProfileId(null)} />
    </View>
  );
}

function FeedbackThread({ api, siteId, id, onBack, onChange, onProfile }: { api: AdminApi; siteId: string; id: string; onBack: () => void; onChange: () => void; onProfile: (memberId: string) => void }) {
  const t = useTheme();
  const [f, setF] = useState<AdminFeedbackRow | null>(null);
  const [reply, setReply] = useState('');
  const [email, setEmail] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => { api.feedbackItem(siteId, id).then(setF, (e) => setError(e instanceof ApiError ? e.message : 'Could not load it.')); }, [api, siteId, id]);
  const send = async (close: boolean) => {
    setBusy(close ? 'close' : 'send'); setError(null);
    try {
      const r = await api.replyFeedback(siteId, id, { body: reply, email, close });
      setF(r); setReply('');
      onChange(); // the sidebar's Feedback count drops as soon as it's answered, not only after going back to the list
      setDone(`Reply sent${r.emailed ? ' and emailed' : email ? '. It could not be emailed (no working email on file), so they will see it on the site' : ''}.${close ? ' Closed.' : ''}`);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not send the reply.'); }
    finally { setBusy(null); }
  };
  const setStatus = async (s: 'open' | 'closed') => {
    setBusy(s); setError(null);
    try { await api.setFeedbackStatus(siteId, id, s); setF(await api.feedbackItem(siteId, id)); onChange(); setDone(s === 'closed' ? 'Closed.' : 'Opened again.'); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not change it.'); }
    finally { setBusy(null); }
  };
  return (
    <Card style={{ gap: 12 }}>
      <Pressable onPress={onBack} accessibilityRole="button"><Txt bold size={14} color={t.accent}>← All feedback</Txt></Pressable>
      {!f ? <><ErrorText error={error} />{!error ? <Loading /> : null}</> : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Pressable onPress={() => onProfile(f.memberId)} accessibilityRole="button"><H size={20} level={2} style={{ color: t.accent }}>{f.memberName}</H></Pressable>
            <Badge label={FEEDBACK_TOPIC_LABEL[f.topic]} />
            <Badge label={f.status === 'open' ? 'Needs an answer' : f.status === 'answered' ? 'Answered' : 'Closed'} tone={f.status === 'open' ? 'alert' : 'accent'} />
            {f.platform ? <Txt sub size={13}>{`Sent from the ${f.platform === 'web' ? 'website' : f.platform === 'ios' ? 'iPhone app' : 'Android app'}`}</Txt> : null}
          </View>
          {done ? <Notice tone="success" icon="check">{done}</Notice> : null}
          {f.notes.map((n) => {
            const contact = n.from === 'member' ? findContactInfo(n.body) : [];
            return (
              <View key={n.id} style={{ alignSelf: n.from === 'member' ? 'flex-start' : 'flex-end', maxWidth: '88%', backgroundColor: n.from === 'member' ? t.ground : t.accentSoft, borderRadius: 12, padding: 12, gap: 4 }}>
                <Txt bold size={13}>{n.from === 'member' ? f.memberName : `Team${n.byEmail ? ` (${n.byEmail})` : ''}`}</Txt>
                <Txt size={15}><Highlighted text={n.body} matches={contact} /></Txt>
                {n.flags?.length ? <Txt size={13} color={t.alert}>{`Flagged: ${n.flags.join(', ')}`}</Txt> : null}
                <Txt sub size={12}>{usDateTime(n.at)}{n.emailed ? ' · emailed' : ''}</Txt>
              </View>
            );
          })}
          <Field label={`Reply to ${f.memberName}`} value={reply} onChangeText={setReply} multiline numberOfLines={4} style={{ minHeight: 100, textAlignVertical: 'top' }} />
          <Toggle label="Also email the reply" hint="Sent from the site's own address. The subject on AfterH-style sensitive sites says nothing about the site." value={email} onChange={setEmail} />
          <ErrorText error={error} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn size="sm" label="Send reply" icon="send" busy={busy === 'send'} disabled={!reply.trim()} onPress={() => send(false)} />
            <Btn size="sm" kind="secondary" label="Send and close" busy={busy === 'close'} disabled={!reply.trim()} onPress={() => send(true)} />
            {f.status !== 'closed'
              ? <Btn size="sm" kind="ghost" label="Close without replying" busy={busy === 'closed'} onPress={() => setStatus('closed')} />
              : <Btn size="sm" kind="ghost" label="Open again" busy={busy === 'open'} onPress={() => setStatus('open')} />}
          </View>
        </>
      )}
    </Card>
  );
}

/** Platform Admin only: "my code never arrived". One address's codes with what happened to each, or the latest failures. */
function CodeLookup({ api, siteId }: { api: AdminApi; siteId: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState('');
  const [rows, setRows] = useState<{ of: string; list: AdminCodeSend[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setRows(null); setError(null); setAddress(''); }, [siteId]);
  const look = async (of: string) => {
    setBusy(true); setError(null);
    try { setRows({ of, list: await api.codeSends(siteId, of || undefined) }); }
    catch (e) { setRows(null); setError(e instanceof ApiError ? e.message : 'Could not load the codes.'); }
    finally { setBusy(false); }
  };
  if (!open) return <Btn size="sm" kind="soft" icon="search" label="Someone didn't get their code?" style={{ alignSelf: 'flex-start' }} onPress={() => setOpen(true)} />;
  const badge = (c: AdminCodeSend) => c.used ? 'Used' : c.status === 'delivered' ? 'Delivered' : c.status === 'failed' ? 'Not delivered' : c.status === 'blocked' ? 'Not sent' : 'Sent';
  return (
    <Card>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt bold size={17}>Sign-in codes</Txt>
          <Btn size="sm" kind="ghost" label="Close" onPress={() => setOpen(false)} />
        </View>
        <Txt sub size={14}>Enter the email address they're using to see every code from the last 30 days and why it did or didn't arrive. It works for people who never finished signing up.</Txt>
        <Field label="Their email address" value={address} onChangeText={setAddress} autoCapitalize="none" keyboardType="email-address" onSubmitEditing={() => { if (address.trim()) look(address.trim()); }} />
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <Btn size="sm" label="Look up" busy={busy} disabled={!address.trim()} onPress={() => look(address.trim())} />
          <Btn size="sm" kind="soft" label="Show latest failures" disabled={busy} onPress={() => look('')} />
        </View>
        <ErrorText error={error} />
        {rows && !rows.list.length ? (
          <Notice tone="info">{rows.of ? `No codes were asked for with ${rows.of} on this site in the last 30 days. They may be typing a different address.` : 'No failed codes in the last 30 days.'}</Notice>
        ) : null}
        {rows?.list.map((c, i) => (
          <View key={c.id} style={{ gap: 4, paddingTop: 12, borderTopWidth: i ? 1 : 0, borderColor: t.line }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Badge label={badge(c)} tone={c.status === 'failed' || c.status === 'blocked' ? 'alert' : c.used ? 'accent' : 'dark'} />
              <Txt bold size={15}>{c.sentTo}</Txt>
              <Txt sub size={13}>{new Date(c.at).toLocaleString()}</Txt>
            </View>
            <Txt size={14}>{c.reason}</Txt>
            {c.detail ? <Txt sub size={12}>{`Mail server: ${c.detail}`}</Txt> : null}
          </View>
        ))}
        <Txt sub size={12}>Only WhatBox Platform Admins can see this. Each look is recorded in the audit log, without the address.</Txt>
      </View>
    </Card>
  );
}

function Members({ api, siteId, isPlatform }: { api: AdminApi; siteId: string; isPlatform: boolean }) {
  const t = useTheme();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; rows: AdminMemberRow[]; comeback?: ImportedComeback; watched?: number } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [suspendFirst, setSuspendFirst] = useState(false);
  const [status, setStatus] = useState<AdminMemberFilter | undefined>(undefined);
  const load = useCallback(() => api.members(siteId, { search, page, status }).then(setData), [api, siteId, search, page, status]);
  useEffect(() => { load(); }, [load]);
  const filters: [AdminMemberFilter | undefined, string][] = [[undefined, 'All'], ['active', 'Active'], ['suspended', 'Suspended'], ['deleted', 'Deleted'],
    ['watched', data?.watched ? `Watched (${data.watched})` : 'Watched'],
    ...(data?.comeback ? [['notback', 'Imported, not back yet'] as [AdminMemberFilter, string]] : [])];
  return (
    <View style={{ gap: 14 }}>
      {data?.comeback ? <ComebackCard c={data.comeback} onShow={() => { setStatus('notback'); setPage(1); }} /> : null}
      {isPlatform ? <CodeLookup api={api} siteId={siteId} /> : null}
      <Field label="Search by name or city" value={search} onChangeText={(v) => { setSearch(v); setPage(1); }} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {filters.map(([k, label]) => <Chip key={label} label={label} selected={status === k} onPress={() => { setStatus(k); setPage(1); }} />)}
      </View>
      {status === 'notback' ? <Txt sub size={13}>Members brought over from the old site who haven't signed in on the new site yet. Signing in once keeps them.</Txt> : null}
      {status === 'watched' ? <Txt sub size={13}>Accounts an admin thinks may be fake but hasn't suspended, newest first. Only admins see this; the members aren't told or limited. Open one to change the note or stop watching.</Txt> : null}
      {status === 'watched' && data && !data.rows.length ? <Notice tone="info" icon="eye">Nobody is being watched. Open a profile and press Watch… when something doesn't add up.</Notice> : null}
      {status === 'deleted' ? <Txt sub size={13}>Deleted accounts are hidden from every member and never emailed. They are erased for good 6 months after deletion. A member who signs in again before then gets their account back.</Txt> : null}
      {!data ? <Loading /> : (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {data.rows.map((m, idx) => (
            <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: idx ? 1 : 0, borderColor: t.line, flexWrap: 'wrap' }}>
              <Pressable style={{ flex: 1, minWidth: 180 }} onPress={() => setOpenId(m.id)} accessibilityRole="button" accessibilityLabel={`View ${m.displayName || 'this member'}'s profile`}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Txt bold color={t.accent}>{m.displayName || 'No name yet'}{m.age ? `, ${m.age}` : ''}</Txt>
                  {m.tier !== 'free' ? <Badge label={m.tier === 'vip' ? '★ VIP' : 'Paid'} tone={m.tier === 'vip' ? 'alert' : 'accent'} /> : null}
                  {m.status === 'suspended' ? <Badge label={m.suspension?.by === 'auto' ? 'Suspended automatically' : 'Suspended'} tone="alert" /> : null}
                  {m.watch ? <Badge label="Watching" tone="alert" /> : null}
                  {m.hiddenFromDating ? <Badge label="Hidden from dating" tone="dark" /> : null}
                  {m.hiddenFromGroups ? <Badge label="Hidden from groups" tone="dark" /> : null}
                  {m.status === 'deleted' ? <Badge label={DELETED_BADGE[m.deletedReason ?? 'member']} tone="dark" /> : null}
                  {m.emailBounced && m.status !== 'deleted' ? <Badge label="Email bounced" tone="alert" /> : null}
                  {m.optedOut ? <Badge label="No emails" tone="dark" /> : null}
                  {m.reports ? <Badge label={`${m.reports} report${m.reports > 1 ? 's' : ''}`} tone="alert" /> : null}
                  {m.flags.map((f) => <Badge key={f.code} label={RISK_BADGE[f.code]} tone={f.review ? 'alert' : 'dark'} />)}
                </View>
                <Txt sub size={13}>{m.city || 'No city yet'} · {m.photoCount} photos · joined {joinedLabel(m.createdAt)}{m.imported ? ' (old site)' : ''} · active {joinedLabel(m.lastActiveAt)}{m.purgeAt ? ` · erased for good on ${usDate(m.purgeAt)}` : ''}</Txt>
                {m.source && !m.imported ? <SourceLine source={m.source} /> : null}
                {m.watch ? <Txt size={13} color={t.alert}>{`Watching: ${watchLine(m.watch)} (${relTime(m.watch.at)})`}</Txt> : null}
                {m.removeAt ? <Txt size={13} color={t.sub}>Hasn't signed in since the import. Comes off the site on {usDate(m.removeAt)} unless they do.</Txt> : null}
                {m.status === 'suspended' && m.suspension ? <Txt size={13} color={t.alert}>{m.suspension.text}</Txt>
                  : m.flags[0] ? <Txt size={13} color={t.alert}>{m.flags[0].text}</Txt> : null}
              </Pressable>
              <Segmented<Tier> value={m.tier} onChange={async (tier) => { await api.setMemberTier(siteId, m.id, tier); load(); }}
                options={TIERS.map((x) => ({ value: x, label: x === 'free' ? 'Free' : x === 'paid' ? 'Paid' : 'VIP' }))} />
              <Btn size="sm" kind={m.status === 'active' ? 'danger' : 'secondary'} label={m.status === 'active' ? 'Suspend…' : m.status === 'deleted' ? 'Restore' : 'Reinstate'}
                onPress={async () => { if (m.status === 'active') { setSuspendFirst(true); setOpenId(m.id); } else { await api.setMemberStatus(siteId, m.id, 'active'); load(); } }} />
            </View>
          ))}
        </Card>
      )}
      {data && data.total > 25 ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Btn size="sm" kind="secondary" label="Previous" disabled={page === 1} onPress={() => setPage(page - 1)} />
          <Txt sub size={14}>Page {page} of {Math.ceil(data.total / 25)}</Txt>
          <Btn size="sm" kind="secondary" label="Next" disabled={page * 25 >= data.total} onPress={() => setPage(page + 1)} />
        </View>
      ) : null}
      <Txt sub size={13}>Contact details are encrypted with this site's own key and are not shown here. Click a name to see the full profile.</Txt>
      <MemberProfilePanel api={api} siteId={siteId} memberId={openId} startSuspend={suspendFirst} onChanged={load}
        onClose={() => { setOpenId(null); setSuspendFirst(false); }} />
    </View>
  );
}

/** Members can't change their display name or birth year once set, so an admin fixes them here. The change is in the audit log. */
function BasicsForm({ api, siteId, memberId, name, birthYear, onDone }: {
  api: AdminApi; siteId: string; memberId: string; name: string; birthYear?: number; onDone: (msg: string) => void;
}) {
  const [n, setN] = useState(name);
  const [y, setY] = useState(birthYear ? String(birthYear) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = n.trim() !== name || (!!y && Number(y) !== birthYear);
  useUnsavedGuard(dirty);
  return (
    <Card style={{ gap: 12 }}>
      <Txt bold>Fix name or birth year</Txt>
      <Txt sub size={13}>Members can't change these once set. Your change is saved in the audit log.</Txt>
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 2, minWidth: 180 }}><Field label="Display name" value={n} onChangeText={setN} maxLength={24} /></View>
        <View style={{ flex: 1, minWidth: 120 }}><Field label="Birth year" value={y} onChangeText={(v) => setY(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" /></View>
      </View>
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Btn size="sm" label="Save" busy={busy} disabled={!dirty} onPress={async () => {
          setBusy(true); setError(null);
          try {
            await api.updateMemberBasics(siteId, memberId, { ...(n.trim() !== name ? { displayName: n } : {}), ...(y && Number(y) !== birthYear ? { birthYear: Number(y) } : {}) });
            onDone('Saved.');
          } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); } finally { setBusy(false); }
        }} />
        <SaveState dirty={dirty} />
      </View>
    </Card>
  );
}

/** About me on the admin's member profile: contact details highlighted, and fixed in place (remove only them, or edit the text). */
function AboutReview({ api, siteId, memberId, about, lang, onDone }: {
  api: AdminApi; siteId: string; memberId: string; about: string; lang?: string; onDone: (msg: string) => void;
}) {
  const t = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useUnsavedGuard(draft !== null && draft.trim() !== about.trim());
  const found = about ? findContactInfo(about) : [];
  const save = async (change: { redact: true } | { text: string }) => {
    setBusy(true); setError(null);
    try {
      const r = await api.updateMemberAbout(siteId, memberId, change);
      setDraft(null);
      onDone(('redact' in change ? 'Removed the contact info from About me.' : 'Saved About me.') + (r.closed ? ` ${r.closed === 1 ? 'Its queue item is' : `${r.closed} queue items are`} closed.` : ''));
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); } finally { setBusy(false); }
  };
  if (draft !== null) {
    const live = findContactInfo(draft);
    return (
      <View style={{ gap: 8 }}>
        <Field label={'Edit "About me"'} value={draft} onChangeText={setDraft} multiline style={{ minHeight: 200, textAlignVertical: 'top' }}
          hint={live.length ? `Still found: ${[...new Set(live.map((m) => KIND_LABEL[m.kind]))].join(', ')}.` : 'No contact info found in this version.'} />
        {live.length ? <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12 }}><Highlighted text={draft} matches={live} /></View> : null}
        <ErrorText error={error} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn size="sm" label="Save About me" busy={busy} disabled={draft.trim() === about.trim()} onPress={() => save({ text: draft })} />
          <Btn size="sm" kind="secondary" label="Cancel" onPress={() => { setDraft(null); setError(null); }} />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      <Txt bold>About me</Txt>
      {about ? (
        <Translatable text={about} lang={lang} load={() => api.translate(siteId, { memberId, field: 'about' })}>
          {(text) => <Highlighted text={text} matches={findContactInfo(text)} />}
        </Translatable>
      ) : <Txt sub size={15}>Empty.</Txt>}
      {lang ? <Txt sub size={13}>{`Written in ${languageName(lang)}. Checks and flags always use the original words.`}</Txt> : null}
      {found.length ? <Txt size={14}>Found {describeContactMatches(about, found, (k) => KIND_LABEL[k]).join(', ')}.</Txt> : null}
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {found.length ? <Btn size="sm" kind="secondary" label="Remove only the contact info" busy={busy} onPress={() => save({ redact: true })} /> : null}
        <Btn size="sm" kind="secondary" label="Edit About me" onPress={() => { setDraft(about); setError(null); }} />
      </View>
    </View>
  );
}

/** ID check result (only the result is kept) with the two admin actions: another try, or take the badge away. */
function AdminIdCheck({ api, siteId, memberId, c, onDone }: { api: AdminApi; siteId: string; memberId: string; c: NonNullable<AdminMemberProfile['idCheck']>; onDone: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = c.revokedAt ? 'Badge taken away' : c.verified ? 'ID verified' : { started: 'Started, not finished', review: 'Being reviewed by the ID company', declined: 'Declined', expired: 'Not finished (not charged)', verified: 'ID verified' }[c.status];
  const act = async (action: 'allow_retry' | 'revoke' | 'restore', msg: string) => {
    setBusy(true); setError(null);
    try { await api.memberIdCheck(siteId, memberId, action); onDone(msg); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 6 }}>
      <Txt bold>ID check</Txt>
      <Txt size={15}>{label}{c.decidedAt ? `, ${relTime(c.decidedAt)}` : `, started ${relTime(c.startedAt)}`}{c.triesLeft ? ` · ${c.triesLeft} ${c.triesLeft === 1 ? 'try' : 'tries'} left` : ''}</Txt>
      {c.ageGap !== undefined ? <Notice tone="warn" icon="flag">{`The age on their ID is ${Math.abs(c.ageGap)} years ${c.ageGap > 0 ? 'older' : 'younger'} than their profile says.`}</Notice> : null}
      {c.sameIdAs?.length ? <Notice tone="warn" icon="flag">{`The same ID was used on: ${c.sameIdAs.map((x) => x.displayName).join(', ')}.`}</Notice> : null}
      <Txt sub size={13}>{c.erased ? 'Only the result is kept. The ID photo and selfie were deleted at the ID company.' : 'The ID company still holds this check; it is deleted once decided.'}</Txt>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {!c.verified && (c.status === 'declined' || c.triesLeft === 0) ? <Btn size="sm" kind="secondary" busy={busy} label="Allow another try" onPress={() => act('allow_retry', 'They can try the ID check once more.')} /> : null}
        {c.status === 'verified' && !c.revokedAt ? <Btn size="sm" kind="secondary" busy={busy} label="Take badge away" onPress={() => act('revoke', 'The ID verified badge is off.')} /> : null}
        {c.revokedAt ? <Btn size="sm" kind="secondary" busy={busy} label="Give badge back" onPress={() => act('restore', 'The ID verified badge is back.')} /> : null}
      </View>
      <ErrorText error={error} />
    </View>
  );
}

/** The member's profile as other members see it, plus every photo with its review status. Viewing records nothing. */
function MemberProfilePanel({ api, siteId, memberId, onClose, startSuspend, onChanged }: {
  api: AdminApi; siteId: string; memberId: string | null; onClose: () => void; startSuspend?: boolean; onChanged?: () => void;
}) {
  const t = useTheme();
  const wide = useWide();
  const [data, setData] = useState<AdminMemberProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [big, setBig] = useState<PhotoView | null>(null);
  const [suspending, setSuspending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [showMessages, setShowMessages] = useState(false);
  const [editingBasics, setEditingBasics] = useState(false);
  const [teach, setTeach] = useState<TeachTarget | null>(null);
  const [watching, setWatching] = useState(false);
  // the report form and its result sit at the top of the panel; a photo or message report starts further down
  const scroller = useRef<ScrollViewInstance>(null);
  useEffect(() => { if (teach || done) scroller.current?.scrollTo({ y: 0, animated: true }); }, [teach, done]);
  const reload = useCallback(() => {
    if (!memberId) return;
    api.memberProfile(siteId, memberId).then(setData, (e) => setError(e instanceof ApiError ? e.message : 'Could not load the profile.'));
  }, [api, siteId, memberId]);
  useEffect(() => {
    setData(null); setError(null); setDone(null); setShowMessages(false); setEditingBasics(false); setTeach(null); setWatching(false); setSuspending(!!startSuspend);
    reload();
  }, [reload, startSuspend]);
  const p = data?.profile;
  const photoRemoved = (msg: string) => { setDone(msg); reload(); onChanged?.(); };
  const photoStatus = (ph: PhotoView) => `${ph.kind}${ph.rating !== 'safe' ? ` · ${RATING_LABEL[ph.rating].toLowerCase()}` : ''}${ph.status !== 'approved' ? ` · ${ph.status}` : ''}${ph.aiStature ? ` · ${statureNote(ph.aiStature)}` : ''}`;
  return (
    <Modal visible={!!memberId} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(10,14,13,0.55)', alignItems: 'center', justifyContent: 'center', padding: wide ? 32 : 0 }}>
        <View style={{ backgroundColor: t.surface, borderRadius: wide ? 18 : 0, width: '100%', maxWidth: 820, maxHeight: '100%', flex: wide ? undefined : 1, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.line, gap: 10 }}>
            <H size={20} level={2} style={{ flex: 1 }}>{p ? `${p.displayName || 'No name yet'}${p.age ? `, ${p.age}` : ''}` : 'Profile'}</H>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close profile" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" />
            </Pressable>
          </View>
          <ScrollView ref={scroller} contentContainerStyle={{ padding: 20, gap: 16 }}>
            {error ? <Notice tone="error">{error}</Notice> : !data || !p ? <Loading /> : (
              <>
                <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
                  <Pressable onPress={() => p.mainPhoto && setBig(p.mainPhoto)} accessibilityRole="button" accessibilityLabel="View main photo larger">
                    <PhotoTile photo={p.mainPhoto} style={{ width: 180, height: 180 }} />
                  </Pressable>
                  <View style={{ flex: 1, minWidth: 220, gap: 6 }}>
                    <Txt sub size={15}>{[p.city, p.region].filter(Boolean).join(', ') || 'No location yet'}</Txt>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      {data.status === 'suspended' ? <Badge label={data.suspension?.by === 'auto' ? 'Suspended automatically' : 'Suspended'} tone="alert" /> : null}
                      {data.watch ? <Badge label="Watching" tone="alert" /> : null}
                      {data.hiddenFromDating ? <Badge label="Hidden from dating (member's choice)" tone="dark" /> : null}
                      {data.hiddenFromGroups ? <Badge label="Hidden from groups (member's choice)" tone="dark" /> : null}
                      {data.limited && data.status === 'active' ? <Badge label="Limited until reviewed" tone="alert" /> : null}
                      {data.status === 'deleted' ? <Badge label={`Deleted${data.purgeAt ? `, erased ${usDate(data.purgeAt)}` : ''}`} tone="dark" /> : null}
                      {data.emailBounced ? <Badge label="Email bounced" tone="alert" /> : null}
                      {data.optedOut ? <Badge label="No emails" tone="dark" /> : null}
                      {!data.profileComplete ? <Badge label="Profile not finished" tone="dark" /> : null}
                      {p.verified ? <Badge label="Verified" /> : null}
                      {p.idVerified ? <Badge label="ID verified" /> : null}
                      {data.imported ? <Badge label="Imported from the old site" tone="dark" /> : null}
                      {p.tier !== 'free' ? <Badge label={p.tier === 'vip' ? 'VIP' : 'Paid'} /> : null}
                    </View>
                    <Txt sub size={14}>{p.gender}{p.seeking ? ` · looking for ${p.seeking.join(', ')}` : ''}{p.ageMin ? ` · ages ${p.ageMin} to ${p.ageMax}` : ''}</Txt>
                    <Txt sub size={14}>Joined {joinedLabel(data.createdAt)}{data.imported ? " on the old site" : ""} · active {joinedLabel(data.lastActiveAt)}</Txt>
                    {data.source && !data.imported ? <SourceLine source={data.source} size={14} /> : null}
                    {data.canShowContact ? <SignInContact api={api} siteId={siteId} memberId={data.profile.id} /> : null}
                  </View>
                </View>
                {done ? <Notice tone="success" icon="check">{done}</Notice> : null}
                {data.status === 'suspended' && data.suspension ? (
                  <Notice tone="warn">{`${data.suspension.text} ${data.suspension.by === 'auto' ? '' : `By ${data.suspension.by}, `}${usDateTime(data.suspension.at)}.${data.suspension.reason === 'country' && data.suspension.country ? ` Reinstate if this is a real member: they can then sign in from ${countryName(data.suspension.country)} without being suspended again.` : data.suspension.reason === 'niche' ? ' Reinstate if this is a real member: the same answers and wording won\'t suspend them again.' : ''}`}</Notice>
                ) : null}
                {data.deviceLog?.length ? (
                  <Notice tone="info" title="Devices (sign-up and blocked sign-ins)">
                    {data.deviceLog.map((d, i) => (
                      <Txt key={i} size={14}>{`${usDateTime(d.at)} · ${d.event === 'signup' ? 'Signed up' : 'Tried to sign in while suspended'} · ${d.ip ?? 'no IP'}${d.country ? ` (${d.country})` : ''} · ${d.userAgent ?? 'unknown browser'}`}</Txt>
                    ))}
                  </Notice>
                ) : null}
                {data.watch && !watching ? (
                  <Notice tone="warn" icon="eye" title={`Watching: ${WATCH_LABEL[data.watch.reason] ?? 'gut feeling'}`}>
                    <Txt size={15}>{data.watch.note ? `"${data.watch.note}"` : 'No note.'}</Txt>
                    <Txt sub size={13}>{`By ${data.watch.by}, ${relTime(data.watch.at)}. Only admins see this.`}</Txt>
                    <Pressable onPress={() => setWatching(true)} accessibilityRole="button" style={{ marginTop: 6 }}>
                      <Txt size={14} bold color={t.accent}>Change note or stop watching</Txt>
                    </Pressable>
                  </Notice>
                ) : null}
                {watching ? (
                  <WatchForm api={api} siteId={siteId} memberId={data.profile.id} name={p.displayName} current={data.watch}
                    onCancel={() => setWatching(false)}
                    onDone={(msg) => { setWatching(false); setDone(msg); reload(); onChanged?.(); }} />
                ) : null}
                {data.allowCountries?.length ? <Txt sub size={13}>{`Allowed to sign in from ${data.allowCountries.map(countryName).join(', ')} (an admin reinstated them or marked it fine).`}</Txt> : null}
                {suspending ? (
                  <SuspendForm api={api} siteId={siteId} memberId={data.profile.id} name={p.displayName} alreadyNotified={!!data.safetyNoticeAt}
                    onCancel={() => setSuspending(false)}
                    onDone={(msg) => { setSuspending(false); setDone(msg); reload(); onChanged?.(); }} />
                ) : (
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {data.status === 'active'
                      ? <Btn size="sm" kind="danger" label="Suspend…" onPress={() => setSuspending(true)} />
                      : <Btn size="sm" kind="secondary" label="Reinstate" onPress={async () => { await api.setMemberStatus(siteId, data.profile.id, 'active'); setDone(`${p.displayName} is active again.`); reload(); onChanged?.(); }} />}
                    <Btn size="sm" kind="secondary" icon="chat" label={showMessages ? 'Hide messages' : 'Review messages'} onPress={() => setShowMessages(!showMessages)} />
                    <Btn size="sm" kind="secondary" label={editingBasics ? 'Cancel edit' : 'Fix name or birth year'} onPress={() => setEditingBasics(!editingBasics)} />
                    {!data.watch && !watching ? <Btn size="sm" kind="soft" icon="eye" label="Watch…" onPress={() => setWatching(true)} /> : null}
                    <Btn size="sm" kind="soft" icon="flag" label="Missed by WhatBox AI…" onPress={() => setTeach({ where: 'name', memberId: data.profile.id, memberName: p.displayName })} />
                  </View>
                )}
                {teach ? (
                  <TeachAiForm api={api} siteId={siteId} target={teach} onCancel={() => setTeach(null)} onSaved={() => scroller.current?.scrollTo({ y: 0, animated: true })}
                    onDone={(msg) => { setTeach(null); setDone(msg); onChanged?.(); }} />
                ) : null}
                {editingBasics ? (
                  <BasicsForm api={api} siteId={siteId} memberId={data.profile.id} name={p.displayName} birthYear={data.birthYear}
                    onDone={(msg) => { setEditingBasics(false); setDone(msg); reload(); onChanged?.(); }} />
                ) : null}
                {showMessages ? <MessageReview api={api} siteId={siteId} memberId={data.profile.id} name={p.displayName}
                  onTeach={(m) => setTeach({ where: 'message', memberId: data.profile.id, memberName: p.displayName, messageId: m.id, text: m.body })} /> : null}
                <LikesReview api={api} siteId={siteId} memberId={data.profile.id} name={p.displayName} />
                {data.photoOpens.length || data.unblurredAt ? (
                  <View style={{ gap: 6 }}>
                    <Txt bold>Private photos opened on purpose</Txt>
                    {data.unblurredAt ? <Txt sub size={13}>Turned off blurring of suggestive and nude private photos {relTime(data.unblurredAt)}.</Txt> : null}
                    {data.photoOpens.slice(0, 10).map((o, idx) => (
                      <Txt key={idx} size={14}>
                        {o.opened ? `Opened ${o.otherName}'s` : `${o.otherName} opened their`} {RATING_LABEL[o.rating].toLowerCase()} private photo <Txt sub size={13}>· {relTime(o.at)}</Txt>
                      </Txt>
                    ))}
                  </View>
                ) : null}
                <View style={{ gap: 6 }}>
                  <Txt bold>Reports from members ({data.reports.count})</Txt>
                  {data.reports.count === 0 ? <Txt sub size={14}>Nobody has reported {p.displayName}.</Txt> : data.reports.recent.map((r, idx) => (
                    <View key={idx} style={{ borderLeftWidth: 3, borderColor: t.alert, paddingLeft: 10 }}>
                      <Txt size={15}>{r.reason}</Txt>
                      <Txt sub size={13}>{r.about ? `About a ${r.about} · ` : ''}by {r.reporterName} · {relTime(r.at)}</Txt>
                    </View>
                  ))}
                  {data.safetyNoticeAt ? <Txt sub size={13}>A safety notice went to their contacts {relTime(data.safetyNoticeAt)}.</Txt> : null}
                </View>
                {p.cautions.length ? p.cautions.map((c) => <Notice key={c} tone="warn">{c}</Notice>) : null}
                {data.flags.length ? <RiskNotes flags={data.flags} /> : null}
                {data.nicheFlags.length ? (
                  <View style={{ gap: 6 }}>
                    <Txt bold>Account review flags</Txt>
                    {data.nicheFlags.map((f) => (
                      <Notice key={f.code} tone="warn" icon="flag" title={f.reason}>
                        {f.signals.join(' · ')}
                      </Notice>
                    ))}
                  </View>
                ) : null}
                {data.idCheck ? <AdminIdCheck api={api} siteId={siteId} memberId={data.profile.id} c={data.idCheck} onDone={(msg) => { setDone(msg); reload(); onChanged?.(); }} /> : null}
                {data.reach ? (
                  <View style={{ gap: 4 }}>
                    <Txt bold>Reach-out style{data.reach.style ? `: ${data.reach.style.label}` : ''}</Txt>
                    <Txt sub size={14}>
                      Last {Math.min(90, data.reach.stats.days)} days: reached out to {data.reach.stats.outreach} {data.reach.stats.outreach === 1 ? 'person' : 'people'}, reached by {data.reach.stats.incoming}, answered {data.reach.stats.answered} of them, {data.reach.stats.likesSent} likes and {data.reach.stats.passes} passes.
                      {' '}{!data.reach.enabled ? 'Off on this site, so members see nothing.' : data.reach.style ? 'Other members see the label only, never the numbers.' : 'Not enough activity, or nothing stands out, so members see nothing.'}
                    </Txt>
                  </View>
                ) : null}
                {data.network?.countries.length ? (
                  <Txt sub size={14}>
                    Signs in from: {data.network.countries.map((c) => `${c.name} (${c.count === 1 ? 'once' : `${c.count} times`}, last ${relTime(c.lastAt)})`).join(', ')}
                    {data.network.hosting ? ` · last VPN or hosting network: ${data.network.hosting.org}` : ''}
                  </Txt>
                ) : null}
                <AboutReview api={api} siteId={siteId} memberId={data.profile.id} about={p.about} lang={data.aboutLang}
                  onDone={(msg) => { setDone(msg); reload(); onChanged?.(); }} />
                {data.answers.length ? (
                  <View style={{ gap: 4 }}>
                    <Txt bold>Profile answers</Txt>
                    {data.answers.map((d) => (
                      <View key={d.key}>
                        <Translatable text={d.value} lang={d.lang} load={() => api.translate(siteId, { memberId: data.profile.id, field: d.key })}>
                          {(value) => <Txt size={15}><Text style={{ color: t.sub }}>{d.label}: </Text>{value}{d.hidden ? <Text style={{ color: t.sub, fontSize: 13 }}>  (not shown on profile)</Text> : null}</Txt>}
                        </Translatable>
                      </View>
                    ))}
                  </View>
                ) : null}
                {p.interests.length ? (
                  <View style={{ gap: 6 }}>
                    <Txt bold>Interests</Txt>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>{p.interests.map((x) => <Badge key={x} label={x} />)}</View>
                  </View>
                ) : null}
                <View style={{ gap: 8 }}>
                  <Txt bold>All photos ({data.photos.length})</Txt>
                  <Txt sub size={13}>Includes private, pending and rejected photos, which members don't see. Click one to enlarge.</Txt>
                  <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                    {data.photos.map((ph) => (
                      <View key={ph.id} style={{ gap: 4, width: 120 }}>
                        <Pressable onPress={() => setBig(ph)} accessibilityRole="button" accessibilityLabel={`View ${photoStatus(ph)} photo larger`} style={{ gap: 4 }}>
                          <PhotoTile photo={ph} style={{ width: 120, height: 120 }} />
                          <Txt sub size={12}>{photoStatus(ph)}</Txt>
                        </Pressable>
                        <Pressable onPress={() => setTeach({ where: 'photo', memberId: data.profile.id, memberName: p.displayName, photo: ph })} accessibilityRole="button" accessibilityLabel="Report this photo as missed by WhatBox AI">
                          <Txt size={12} bold color={t.accent}>Missed by AI</Txt>
                        </Pressable>
                        <RemovePhotoButton api={api} siteId={siteId} memberId={data.profile.id} photo={ph} onDone={photoRemoved} />
                      </View>
                    ))}
                  </View>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
      <PhotoLightbox photo={big} photos={data?.photos} caption={photoStatus} onClose={() => setBig(null)}
        actions={data ? (ph) => <RemovePhotoButton api={api} siteId={siteId} memberId={data.profile.id} photo={ph} onDark onDone={(msg) => { setBig(null); photoRemoved(msg); }} /> : undefined} />
    </Modal>
  );
}

const WATCH_LABEL = Object.fromEntries(WATCH_REASONS.map((r) => [r.value, r.label])) as Record<WatchReason, string>;

/** One line for a watch marker: the reason, the admin's note, and who set it when. */
function watchLine(w: MemberWatch) {
  return `${WATCH_LABEL[w.reason] ?? 'Watching'}${w.note ? `: "${w.note}"` : ''}`;
}

/** Watch an account the admin has a feeling about, or change the reason/note. Flag only: the member sees nothing. */
function WatchForm({ api, siteId, memberId, name, current, onDone, onCancel }: {
  api: AdminApi; siteId: string; memberId: string; name: string; current?: MemberWatch; onDone: (msg: string, watch?: MemberWatch) => void; onCancel: () => void;
}) {
  const t = useTheme();
  const [reason, setReason] = useState<WatchReason>(current?.reason ?? 'fake');
  const [note, setNote] = useState(current?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hint = WATCH_REASONS.find((r) => r.value === reason)?.hint;
  const save = async () => {
    setBusy(true); setError(null);
    try {
      const r = await api.setMemberWatch(siteId, memberId, { reason, note });
      onDone(current ? `Watch note for ${name} updated.` : `You're watching ${name}. Nothing changes for them.`, r.watch);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); setBusy(false); }
  };
  const stop = async () => {
    setBusy(true); setError(null);
    try { await api.setMemberWatch(siteId, memberId, null); onDone(`Stopped watching ${name}.`); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); setBusy(false); }
  };
  return (
    <View style={{ gap: 10, backgroundColor: t.ground, borderRadius: 12, padding: 14 }}>
      <Txt bold>{current ? `Watching ${name}` : `Watch ${name}`}</Txt>
      <Txt sub size={14}>For accounts you think are fake but can't prove yet. Only admins see it: {name} isn't told, limited or hidden. Watched accounts get a badge in Members and Moderation, and the Watched list keeps them together.</Txt>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {WATCH_REASONS.map((r) => <Chip key={r.value} label={r.label} selected={reason === r.value} onPress={() => setReason(r.value)} />)}
      </View>
      {hint ? <Txt sub size={13}>{hint}</Txt> : null}
      <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={500} multiline
        placeholder="e.g. Photos are of a reality-TV star with dwarfism" />
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" icon="eye" busy={busy} label={current ? 'Save' : 'Watch'} onPress={save} />
        <Btn size="sm" kind="secondary" label="Cancel" onPress={onCancel} />
        {current ? <Btn size="sm" kind="secondary" icon="eyeOff" busy={busy} label="Stop watching" onPress={stop} /> : null}
      </View>
    </View>
  );
}

const SUSPEND_REASONS: { value: SuspendReason; label: string }[] = [
  { value: 'scam', label: 'Scam or fraud' },
  { value: 'safety', label: 'Other safety concern' },
  { value: 'other', label: 'Other rule' },
];

/** Suspend with a reason and, optionally, a safety notice to everyone who exchanged messages with the member. */
function SuspendForm({ api, siteId, memberId, name, alreadyNotified, onDone, onCancel }: {
  api: AdminApi; siteId: string; memberId: string; name: string; alreadyNotified?: boolean; onDone: (msg: string) => void; onCancel: () => void;
}) {
  const t = useTheme();
  const [reason, setReason] = useState<SuspendReason>('scam');
  const [notify, setNotify] = useState(!alreadyNotified);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = (r: SuspendReason) => { setReason(r); if (!alreadyNotified) setNotify(r === 'scam'); };
  const go = async () => {
    setBusy(true); setError(null);
    try {
      const r = await api.setMemberStatus(siteId, memberId, 'suspended', { reason, notifyContacts: notify && !alreadyNotified });
      onDone(notify && !alreadyNotified
        ? `${name} is suspended. A safety notice went to ${r.notified} member${r.notified === 1 ? '' : 's'} they messaged${r.noEmail ? ` (${r.noEmail} had no email address on file)` : ''}.`
        : `${name} is suspended.`);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not suspend.'); setBusy(false); }
  };
  return (
    <View style={{ gap: 10, backgroundColor: t.ground, borderRadius: 12, padding: 14 }}>
      <Txt bold>Suspend {name}</Txt>
      <Txt sub size={14}>They can't sign in or be seen while suspended. You can reinstate them later.</Txt>
      <Segmented<SuspendReason> value={reason} onChange={pick} options={SUSPEND_REASONS} />
      {alreadyNotified
        ? <Txt sub size={14}>Their contacts were already sent a safety notice, so it won't be sent again.</Txt>
        : <Toggle label="Warn the members they messaged" value={notify} onChange={setNotify}
            hint={`Emails everyone who exchanged messages with ${name}: their display name, that the account was removed for violating our safety guidelines, and safety tips. It doesn't say why. On sensitive sites the subject doesn't name the site.`} />}
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" kind="danger" busy={busy} label={notify && !alreadyNotified ? 'Suspend and send notice' : 'Suspend'} onPress={go} />
        <Btn size="sm" kind="secondary" label="Cancel" onPress={onCancel} />
      </View>
    </View>
  );
}

/** Everyone a member liked, newest first, loaded on request (each load is in the audit log). Shows how many
 *  were in the last 24 hours, so a mass-liking flag can be checked against the actual likes. */
function LikesReview({ api, siteId, memberId, name }: { api: AdminApi; siteId: string; memberId: string; name: string }) {
  const t = useTheme();
  const [rows, setRows] = useState<AdminLikeRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [all, setAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    setLoading(true);
    api.memberLikes(siteId, memberId).then(setRows, (e) => setError(e instanceof ApiError ? e.message : 'Could not load likes.')).finally(() => setLoading(false));
  };
  const SHOW = 25;
  const first = rows?.filter((r) => !r.likedBack).length ?? 0;
  const byDay = new Map<string, number>();
  for (const r of rows ?? []) byDay.set(r.at.slice(0, 10), (byDay.get(r.at.slice(0, 10)) ?? 0) + 1);
  const busiest = [...byDay].sort((a, b) => b[1] - a[1])[0];
  const gender = (g?: Gender) => GENDERS.find((x) => x.value === g)?.label.toLowerCase();
  return (
    <View style={{ gap: 10, borderWidth: 1, borderColor: t.line, borderRadius: 12, padding: 14 }}>
      <Txt bold>{rows ? `Who ${name} liked (${rows.length})` : `Who ${name} liked`}</Txt>
      <ErrorText error={error} />
      {!rows ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Btn size="sm" kind="secondary" label={loading ? 'Loading…' : 'Show likes'} onPress={load} disabled={loading} />
        </View>
      ) : rows.length === 0 ? <Txt sub size={14}>{name} hasn't liked anyone.</Txt> : (
        <>
          <Txt sub size={13}>
            {first} liked first{rows.length - first ? `, ${rows.length - first} liked back someone who liked them first` : ''}.
            {busiest ? ` Most in one day: ${busiest[1]} on ${usDate(busiest[0])}.` : ''}
          </Txt>
          {(all ? rows : rows.slice(0, SHOW)).map((r) => (
            <View key={r.otherId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, borderTopWidth: 1, borderColor: t.line }}>
              <View style={{ flex: 1 }}>
                <Txt size={15}>{r.otherName}{gender(r.otherGender) ? <Txt sub size={13}> · {gender(r.otherGender)}</Txt> : null}</Txt>
                <Txt sub size={13}>{usDateTime(r.at)}</Txt>
              </View>
              {r.likedBack ? <Badge label="liked back" tone="dark" /> : r.mutual ? <Badge label="match" tone="accent" /> : null}
            </View>
          ))}
          {!all && rows.length > SHOW ? (
            <Pressable onPress={() => setAll(true)} accessibilityRole="button"><Txt bold size={14} color={t.accent}>Show all {rows.length}</Txt></Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

/** Platform Admin only: the full email (or phone) the member signs in with, shown on request. Each look is audited. */
function SignInContact({ api, siteId, memberId }: { api: AdminApi; siteId: string; memberId: string }) {
  const t = useTheme();
  const [c, setC] = useState<{ email?: string; phone?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setC(null); setError(null); setCopied(false); }, [memberId]);
  const value = c?.email ?? c?.phone ?? '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); } catch { /* the text can still be selected */ }
  };
  return (
    <View style={{ gap: 4, marginTop: 4 }}>
      {!c ? (
        <Btn size="sm" kind="soft" icon="eye" label="Show sign-in email" busy={busy} style={{ alignSelf: 'flex-start' }} onPress={async () => {
          setBusy(true); setError(null);
          try { setC(await api.memberContact(siteId, memberId)); }
          catch (e) { setError(e instanceof ApiError ? e.message : 'Could not load the sign-in email.'); }
          finally { setBusy(false); }
        }} />
      ) : (
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Txt size={15} bold>{c.email ? `Signs in with ${c.email}` : `Signs in with ${c.phone}`}</Txt>
            {Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard ? (
              <Pressable onPress={copy} accessibilityRole="button"><Txt size={14} bold color={t.accent}>{copied ? 'Copied' : 'Copy'}</Txt></Pressable>
            ) : null}
          </View>
          {c.email && c.phone ? <Txt sub size={13}>{`Phone: ${c.phone}`}</Txt> : null}
        </View>
      )}
      <Txt sub size={12}>Only WhatBox Platform Admins can see this. Each look is recorded in the audit log.</Txt>
      <ErrorText error={error} />
    </View>
  );
}

/** Read-only view of a member's conversations for a safety review. Opening the list or a conversation is logged. */
function MessageReview({ api, siteId, memberId, name, onTeach }: { api: AdminApi; siteId: string; memberId: string; name: string; onTeach?: (m: AdminMessageRow) => void }) {
  const t = useTheme();
  const [rows, setRows] = useState<AdminConversationRow[] | null>(null);
  const [open, setOpen] = useState<AdminConversationRow | null>(null);
  const [msgs, setMsgs] = useState<AdminMessageRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.memberConversations(siteId, memberId).then(setRows, (e) => setError(e instanceof ApiError ? e.message : 'Could not load messages.')); }, [api, siteId, memberId]);
  useEffect(() => {
    setMsgs(null);
    if (open) api.memberConversation(siteId, memberId, open.otherId).then(setMsgs, (e) => setError(e instanceof ApiError ? e.message : 'Could not load the conversation.'));
  }, [api, siteId, memberId, open]);
  return (
    <View style={{ gap: 10, borderWidth: 1, borderColor: t.line, borderRadius: 12, padding: 14 }}>
      <Txt bold>{open ? `${name} and ${open.otherName}` : `${name}'s messages`}</Txt>
      <Txt sub size={13}>Read-only, for safety reviews. Nothing is marked as read, and each conversation you open is recorded in the audit log.</Txt>
      <ErrorText error={error} />
      {open ? (
        <>
          <Pressable onPress={() => setOpen(null)} accessibilityRole="button"><Txt bold size={14} color={t.accent}>← All conversations</Txt></Pressable>
          {!msgs ? <Loading /> : <Thread msgs={msgs} memberId={memberId} name={name} otherName={open.otherName} onTeach={onTeach} translate={(id) => api.translate(siteId, { messageId: id })} />}
        </>
      ) : !rows ? <Loading /> : rows.length === 0 ? <Txt sub size={14}>No messages.</Txt> : rows.map((r) => (
        <Pressable key={r.otherId} onPress={() => setOpen(r)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderColor: t.line }}>
          <View style={{ flex: 1 }}>
            <Txt bold size={15} color={t.accent}>{r.otherName}</Txt>
            <Txt sub size={13}>{r.sent} sent · {r.received} received · last {relTime(r.lastAt)}</Txt>
          </View>
          {r.flagged ? <Badge label={`${r.flagged} flagged`} tone="alert" /> : null}
          {r.held ? <Badge label={`${r.held} held`} tone="dark" /> : null}
          {r.deleted ? <Badge label={`deleted by ${name}`} tone="dark" /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Message bubbles of one conversation, oldest first: flags, held messages and contact info highlighted. */
function Thread({ msgs, memberId, name, otherName, onTeach, translate }: { msgs: AdminMessageRow[]; memberId: string; name: string; otherName: string; onTeach?: (m: AdminMessageRow) => void; translate: (messageId: string) => Promise<Translation> }) {
  const t = useTheme();
  if (!msgs.length) return <Txt sub size={14}>No messages.</Txt>;
  return (
    <>
      {msgs.map((m) => {
        const mine = m.fromId === memberId;
        const contact = findContactInfo(m.body);
        return (
          <View key={m.id} style={{ alignSelf: mine ? 'flex-start' : 'flex-end', maxWidth: '85%', gap: 2 }}>
            <View style={{ backgroundColor: mine ? '#FFF4E5' : t.surface, borderRadius: 12, padding: 10, borderWidth: m.flags.length ? 1.5 : 1, borderColor: m.flags.length ? t.alert : t.line }}>
              <Txt sub size={12}>{mine ? name : otherName} · {usDateTime(m.at)}</Txt>
              <Translatable text={m.body} lang={m.lang} load={() => translate(m.id)}>
                {(text) => <Highlighted text={text} matches={text === m.body ? contact : findContactInfo(text)} />}
              </Translatable>
            </View>
            {m.held || m.flags.length || m.deletedBy?.length || (mine && onTeach) ? (
              <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap', alignItems: 'center', alignSelf: mine ? 'flex-start' : 'flex-end' }}>
                {m.held ? <Badge label="held, not delivered" tone="dark" /> : null}
                {m.deletedBy?.map((id) => <Badge key={id} label={`deleted by ${id === memberId ? name : otherName}`} tone="dark" />)}
                {m.flags.map((f) => <Badge key={f} label={f === 'taught' ? 'matches what you taught' : f.replace('_', ' ')} tone="alert" />)}
                {mine && onTeach ? (
                  <Pressable onPress={() => onTeach(m)} accessibilityRole="button" accessibilityLabel="Report this message as missed by WhatBox AI" style={{ paddingHorizontal: 6 }}>
                    <Txt size={12} bold color={t.accent}>Missed by AI</Txt>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </>
  );
}



/** One conversation opened straight from the dashboard's Messages sent list. Opening it is recorded in the audit log. */
function ConversationPanel({ api, convo, onClose, onOpenMember }: { api: AdminApi; convo: OpenConversation | null; onClose: () => void; onOpenMember: (siteId: string, id: string) => void }) {
  const t = useTheme();
  const wide = useWide();
  const [msgs, setMsgs] = useState<AdminMessageRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setMsgs(null); setError(null);
    if (convo) api.memberConversation(convo.siteId, convo.fromId, convo.toId).then(setMsgs, (e) => setError(e instanceof ApiError ? e.message : 'Could not load the conversation.'));
  }, [api, convo]);
  if (!convo) return null;
  const who = (id: string, name: string) => (
    <Pressable onPress={() => onOpenMember(convo.siteId, id)} accessibilityRole="link" accessibilityLabel={`Open ${name}'s profile`}>
      <Txt bold size={14} color={t.accent}>{name}</Txt>
    </Pressable>
  );
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(10,14,13,0.55)', alignItems: 'center', justifyContent: 'center', padding: wide ? 32 : 0 }}>
        <View style={{ backgroundColor: t.ground, borderRadius: wide ? 18 : 0, width: '100%', maxWidth: 720, maxHeight: '100%', flex: wide ? undefined : 1, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: t.line, gap: 10, backgroundColor: t.surface }}>
            <View style={{ flex: 1, gap: 4 }}>
              <H size={20} level={2}>{`${convo.fromName} and ${convo.toName}`}</H>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <Txt sub size={14}>Profiles:</Txt>{who(convo.fromId, convo.fromName)}<Txt sub size={14}>·</Txt>{who(convo.toId, convo.toName)}
              </View>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close conversation" style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
            <Txt sub size={13}>Read-only, for safety reviews. Nothing is marked as read, and opening this conversation is recorded in the audit log.</Txt>
            <ErrorText error={error} />
            {error ? null : !msgs ? <Loading /> : <Thread msgs={msgs} memberId={convo.fromId} name={convo.fromName} otherName={convo.toName} translate={(id) => api.translate(convo.siteId, { messageId: id })} />}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Announcement emails, e.g. the relaunch note to members of the old site. Nothing is sent until the
 * admin presses Start and confirms. Sending goes a few at a time, under Azure's hourly limit.
 */
function EmailMembers({ api, site, go }: { api: AdminApi; site: Site; go: (t: Tab) => void }) {
  const t = useTheme();
  const [list, setList] = useState<CampaignView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api.campaigns(site.id).then(setList, (e) => setError(e instanceof ApiError ? e.message : 'Could not load.')), [api, site.id]);
  useEffect(() => { load(); }, [load]);
  // While sending, refresh the counts every half minute.
  useEffect(() => {
    if (!list?.some((c) => c.status === 'sending')) return;
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [list, load]);
  if (!list) return error ? <Notice tone="error">{error}</Notice> : <Loading />;
  const current = list[0];
  return (
    <View style={{ gap: 16 }}>
      {!current ? (
        <Card style={{ gap: 10 }}>
          <H size={18} level={2}>Invite members back</H>
          <Txt sub size={15}>{`Start from a ready-made relaunch email for ${site.name}: the site is brand new, free for now, and it's the best time to come back and update a profile. You can change every word before anything is sent.`}</Txt>
          <Btn label="Start from the relaunch email" style={{ alignSelf: 'flex-start' }} onPress={async () => { await api.saveCampaign(site.id, {}); load(); }} />
        </Card>
      ) : <CampaignEditor key={current.id + current.updatedAt} api={api} site={site} c={current} onChange={load} go={go} />}
      {(current?.status === 'done' || current?.status === 'paused') && list.some((c) => c.startedAt) && !list.some((c) => c.notBackSince) ? (
        <Card style={{ gap: 10 }}>
          <H size={18} level={2}>Email members who haven't been back</H>
          <Txt sub size={15}>A second relaunch email, only to members who haven't been on the site since the first one went out. It stops after 50 so you can check they're arriving. You can change every word before anything is sent.</Txt>
          <Btn label="Write the second email" style={{ alignSelf: 'flex-start' }} onPress={async () => { try { await api.saveCampaign(site.id, { notBack: true }); load(); } catch (e) { setError(e instanceof ApiError ? e.message : 'That did not work.'); } }} />
          {error ? <Notice tone="error">{error}</Notice> : null}
        </Card>
      ) : null}
      {list.length > 1 ? (
        <Card style={{ gap: 6 }}>
          <Txt bold>Earlier emails</Txt>
          {list.slice(1).map((c) => <Txt key={c.id} sub size={14}>{c.name} · {c.status} · {(c.counts.sent ?? 0) + (c.counts.delivered ?? 0)} sent</Txt>)}
        </Card>
      ) : null}
      <Txt sub size={13} style={{ color: t.sub }}>Who gets it: active members with a working email who haven't unsubscribed. Suspended and deleted accounts, bounced addresses and members waiting in the moderation queue are left out, and are checked again just before each email goes.</Txt>
    </View>
  );
}

const SEND_LABELS: [keyof CampaignView['counts'], string][] = [
  ['waiting', 'Waiting'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['bounced', 'Bounced'], ['retry', 'Will retry'], ['failed', 'Failed'], ['skipped', 'Skipped'],
];

function CampaignEditor({ api, site, c, onChange, go }: { api: AdminApi; site: Site; c: CampaignView; onChange: () => void; go: (t: Tab) => void }) {
  const t = useTheme();
  const [f, setF] = useState({ subject: c.subject, preheader: c.preheader, heading: c.heading, body: c.body, buttonLabel: c.buttonLabel });
  const [pv, setPv] = useState<Awaited<ReturnType<AdminApi['campaignPreview']>> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ tone: 'success' | 'error' | 'warn'; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const editable = c.status === 'draft' || c.status === 'paused';
  const dirty = editable && (Object.keys(f) as (keyof typeof f)[]).some((k) => f[k] !== c[k]);
  useUnsavedGuard(dirty);
  useEffect(() => { if (dirty) setNote((x) => x?.text === 'Saved.' ? null : x); }, [dirty]); // "Saved" goes as soon as something changes
  const refreshPreview = useCallback(() => api.campaignPreview(site.id, c.id).then(setPv, () => setPv(null)), [api, site.id, c.id]);
  useEffect(() => { refreshPreview(); }, [refreshPreview]);
  const run = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy(key); setNote(null);
    try { await fn(); if (ok) setNote({ tone: 'success', text: ok }); onChange(); }
    catch (e) { setNote({ tone: 'error', text: e instanceof ApiError ? e.message : 'That did not work.' }); }
    finally { setBusy(null); }
  };
  const n = c.counts;
  const out = (n.sent ?? 0) + (n.delivered ?? 0) + (n.bounced ?? 0) + (n.failed ?? 0);
  const left = (n.waiting ?? 0) + (n.retry ?? 0);
  const perHour = pv?.perHour ?? 70;
  const hours = (count: number) => { const h = Math.ceil(count / Math.max(1, perHour)); return h <= 1 ? 'about an hour' : h < 48 ? `about ${h} hours` : `about ${Math.round(h / 24)} days`; };
  const held = pv ? Object.entries(pv.held).filter(([k]) => k !== 'active') : [];
  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <H size={18} level={2} style={{ flex: 1 }}>{c.name}</H>
          <Badge label={c.status === 'draft' ? 'Draft, not sent' : c.status === 'sending' ? 'Sending' : c.status === 'paused' ? 'Paused' : 'Finished'} tone={c.status === 'sending' ? 'online' : c.status === 'paused' ? 'alert' : 'accent'} />
        </View>
        {c.status !== 'draft' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
              {SEND_LABELS.filter(([k]) => n[k]).map(([k, label]) => <Txt key={k} size={15}><Txt bold size={15}>{n[k]}</Txt> {label.toLowerCase()}</Txt>)}
            </View>
            {c.status === 'sending' && left ? <Txt sub size={14}>{`${left} to go, about ${perHour} an hour (Azure's limit, with room kept for sign-in codes). Finishes in ${hours(left)}.`}</Txt> : null}
            {c.pausedReason ? <Notice tone="warn">{c.pausedReason}</Notice> : null}
            {out && n.bounced ? <Txt sub size={13}>{`Bounced addresses are marked bad, and those members are removed from Browse unless they used the site in the last 30 days. See them under Members > Deleted.`}</Txt> : null}
          </>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {c.status === 'sending' ? <Btn size="sm" kind="secondary" label="Pause sending" busy={busy === 'pause'} onPress={() => run('pause', () => api.pauseCampaign(site.id, c.id))} /> : null}
          {c.status === 'paused' ? <Btn size="sm" label="Resume sending" busy={busy === 'start'} onPress={() => run('start', () => api.startCampaign(site.id, c.id))} /> : null}
          {c.status === 'done' ? <Btn size="sm" kind="secondary" label="Write a new email" onPress={() => run('new', () => api.saveCampaign(site.id, {}))} /> : null}
        </View>
      </Card>

      {editable ? (
        <Card style={{ gap: 12 }}>
          <H size={18} level={2}>Write it</H>
          {site.settings.mode === 'sensitive' ? <Notice tone="warn" title="Keep it discreet">{`Inboxes and phone lock screens show the subject and preview line to anyone nearby. Keep them neutral: never say what ${site.name} is about.`}</Notice> : null}
          <Field label="Subject" value={f.subject} onChangeText={(v) => setF({ ...f, subject: v })} />
          <Field label="Preview line" hint="The grey text after the subject in most inboxes" value={f.preheader} onChangeText={(v) => setF({ ...f, preheader: v })} />
          <Field label="Heading" value={f.heading} onChangeText={(v) => setF({ ...f, heading: v })} />
          <Field label="Message" hint="Leave a blank line between paragraphs. {name} becomes the member's display name." value={f.body} onChangeText={(v) => setF({ ...f, body: v })} multiline style={{ minHeight: 220, textAlignVertical: 'top' }} />
          <Field label="Button" hint="It opens the sign-in page" value={f.buttonLabel} onChangeText={(v) => setF({ ...f, buttonLabel: v })} />
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Btn size="sm" label="Save changes" disabled={!dirty} busy={busy === 'save'} onPress={() => run('save', async () => { await api.saveCampaign(site.id, { id: c.id, ...f }); }, 'Saved.')} />
            <SaveState dirty={dirty} />
          </View>
        </Card>
      ) : null}

      <Card style={{ gap: 12 }}>
        <H size={18} level={2}>Preview</H>
        {!pv ? <Loading /> : (
          <>
            <Txt size={15}><Txt bold size={15}>Subject:</Txt> {pv.mail.subject}</Txt>
            {Platform.OS === 'web' ? (
              <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 10, overflow: 'hidden', height: 560 }}>
                {/* The email's own HTML, sandboxed: no scripts, links open nothing here. */}
                <iframe title="Email preview" srcDoc={pv.mail.html} sandbox="" style={{ border: 0, width: '100%', height: '100%' }} />
              </View>
            ) : <View style={{ backgroundColor: t.ground, borderRadius: 10, padding: 12 }}><Txt size={14}>{pv.mail.text}</Txt></View>}
            {dirty ? <Txt sub size={13}>Save your changes to see them here.</Txt> : null}
            {pv.problems.map((p) => <Notice key={p} tone="warn">{p}</Notice>)}
            {pv.problems.some((p) => /postal address/.test(p)) ? <Btn size="sm" kind="secondary" label="Open Site settings" style={{ alignSelf: 'flex-start' }} onPress={() => { storage.set(SETTINGS_TAB_KEY, 'general'); go('settings'); }} /> : null}
            {c.status === 'draft' ? (
              <Txt size={15}>{`Would go to ${pv.eligible} members right now`}{held.length ? `, leaving out ${held.map(([k, v]) => `${v} ${k}`).join(', ')}` : ''}. At about {perHour} an hour that takes {hours(pv.eligible)}.</Txt>
            ) : null}
          </>
        )}
        {note ? <Notice tone={note.tone === 'error' ? 'error' : note.tone} icon={note.tone === 'success' ? 'check' : undefined}>{note.text}</Notice> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn size="sm" kind="secondary" label="Send me a test" busy={busy === 'test'} disabled={dirty} onPress={() => run('test', async () => {
            const r = await api.testCampaign(site.id, c.id); setNote({ tone: 'success', text: `Test sent to ${r.sentTo}. It counts toward the hourly email limit.` });
          })} />
          {c.status === 'draft' && pv && !pv.problems.length && !confirm ? <Btn size="sm" label={`Start sending to ${pv.eligible} members`} disabled={dirty || !pv.eligible} onPress={() => setConfirm(true)} /> : null}
        </View>
        {confirm && pv ? (
          <Notice tone="warn" title={`Send to ${pv.eligible} members?`}>
            {c.firstBatch && !c.firstBatchDone && pv.eligible > c.firstBatch ? <Txt size={15}>{`Only the first ${c.firstBatch} go out now. Sending then pauses until you resume it.`}</Txt> : null}
            <Txt size={15}>Emails start going out within a minute and can't be called back once sent. You can pause at any time.</Txt>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <Btn size="sm" label="Yes, start sending" busy={busy === 'start'} onPress={() => run('start', async () => { await api.startCampaign(site.id, c.id); setConfirm(false); })} />
              <Btn size="sm" kind="secondary" label="Not yet" onPress={() => setConfirm(false)} />
            </View>
          </Notice>
        ) : null}
      </Card>
    </View>
  );
}

const EMPTY_FIELD: ProfileFieldDef = { key: '', label: '', type: 'select', options: [], filterable: true, showOnProfile: true, section: 'details', order: 99 };

function Fields({ api, site, onSite }: { api: AdminApi; site: Site; onSite: (s: Site) => void }) {
  const t = useTheme();
  const [edit, setEdit] = useState<ProfileFieldDef | null>(null);
  const [orig, setOrig] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [opts, setOpts] = useState('');
  const [error, setError] = useState<string | null>(null);
  const snap = (f: ProfileFieldDef, o: string) => JSON.stringify([f, o]);
  const dirty = !!edit && snap(edit, opts) !== orig;
  useUnsavedGuard(dirty);
  const start = (f: ProfileFieldDef, fresh: boolean) => {
    if (!confirmDiscard(dirty)) return;
    const o = (f.options ?? []).join(', ');
    setEdit({ ...f }); setIsNew(fresh); setOpts(o); setOrig(snap({ ...f }, o)); setError(null);
  };
  const fields = [...site.fields].sort((a, b) => a.order - b.order);
  return (
    <View style={{ gap: 14 }}>
      <Txt sub>Each site defines its own profile questions. Members answer them in onboarding, and "filterable" ones become browse filters.</Txt>
      <Card pad={0} style={{ overflow: 'hidden' }}>
        {fields.map((f, i) => (
          <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: t.line, flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 200, gap: 2 }}>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <Txt bold>{f.label}</Txt>
                <Badge label={f.type} tone="dark" />
                {f.required ? <Badge label="required" /> : null}
                {f.filterable ? <Badge label="filter" /> : null}
                {f.sensitive ? <Badge label="sensitive" tone="alert" /> : null}
              </View>
              {f.options?.length ? <Txt sub size={13} numberOfLines={1}>{f.options.join(' · ')}</Txt> : null}
            </View>
            <Btn size="sm" kind="secondary" label="Edit" onPress={() => start(f, false)} />
          </View>
        ))}
      </Card>
      {!edit ? <Btn label="Add a field" icon="plus" style={{ alignSelf: 'flex-start' }} onPress={() => start(EMPTY_FIELD, true)} /> : (
        <Card style={{ gap: 14 }}>
          <H size={18} level={2}>{isNew ? 'New field' : `Edit "${edit.label}"`}</H>
          <Field label="Label members see" value={edit.label} onChangeText={(v) => setEdit({ ...edit, label: v, key: isNew ? v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) : edit.key })} />
          {isNew ? <Txt sub size={13}>Key: {edit.key || '…'}</Txt> : null}
          <ChipPicker label="Type" options={['select', 'multiselect', 'text', 'number', 'boolean']} value={edit.type} onChange={(v: any) => setEdit({ ...edit, type: v })} />
          {edit.type === 'select' || edit.type === 'multiselect' ? <Field label="Options, separated by commas" value={opts} onChangeText={setOpts} /> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            <Check label="Required" value={!!edit.required} onChange={(v) => setEdit({ ...edit, required: v })} />
            <Check label="Use as browse filter" value={!!edit.filterable} onChange={(v) => setEdit({ ...edit, filterable: v })} />
            <Check label="Show on profile" value={edit.showOnProfile !== false} onChange={(v) => setEdit({ ...edit, showOnProfile: v })} />
            <Check label="Sensitive (never public)" value={!!edit.sensitive} onChange={(v) => setEdit({ ...edit, sensitive: v })} />
          </View>
          {edit.required ? <Txt sub size={13}>Members who haven't answered it yet are asked for it the next time they open the app.</Txt> : null}
          <ErrorText error={error} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn label="Save field" disabled={!dirty} onPress={async () => {
              try {
                const def = { ...edit, options: opts.split(',').map((s) => s.trim()).filter(Boolean), order: isNew ? site.fields.length + 1 : edit.order };
                onSite(await api.saveField(site.id, def)); setEdit(null);
              } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); }
            }} />
            <Btn label="Cancel" kind="secondary" onPress={() => confirmDiscard(dirty) && setEdit(null)} />
            <SaveState dirty={dirty} />
            {!isNew ? <Btn label="Delete field" kind="danger" onPress={async () => { onSite(await api.deleteField(site.id, edit.key)); setEdit(null); }} /> : null}
          </View>
        </Card>
      )}
    </View>
  );
}

const ZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu', 'America/Toronto', 'America/Vancouver', 'Europe/London', 'Europe/Berlin', 'Australia/Sydney'];
const localZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago'; } catch { return 'America/Chicago'; } };
type EventForm = { id?: string; title: string; summary: string; details: string; startDate: string; startTime: string; hours: number; endDate: string; endTime: string; timezone: string;
  online: boolean; venue: string; address: string; city: string; region: string; country: string; link: string; price: string; featured: boolean; status: AdminEventRow['status'] };

function toForm(e?: AdminEventRow): EventForm {
  const tz = e?.timezone || localZone();
  const s = e ? isoToZoned(e.startsAt, tz) : { date: '', time: '19:00' };
  const en = e?.endsAt ? isoToZoned(e.endsAt, tz) : { date: '', time: '' };
  const span = e?.endsAt ? (Date.parse(e.endsAt) - Date.parse(e.startsAt)) / 3600_000 : 2;
  return { id: e?.id, title: e?.title ?? '', summary: e?.summary ?? '', details: e?.details ?? '', startDate: s.date, startTime: s.time, hours: DURATIONS.includes(span) ? span : 0, endDate: en.date, endTime: en.time, timezone: tz,
    online: e?.online ?? false, venue: e?.venue ?? '', address: e?.address ?? '', city: e?.city ?? '', region: e?.region ?? '', country: e?.country || 'US', link: e?.link ?? '',
    price: e?.price ?? 'Free', featured: e?.featured ?? false, status: e?.status ?? 'draft' };
}

function Events({ api, site }: { api: AdminApi; site: Site }) {
  const t = useTheme();
  const [rows, setRows] = useState<AdminEventRow[] | null>(null);
  const [f, setF] = useState<EventForm | null>(null);
  const [orig, setOrig] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = !!f && JSON.stringify(f) !== orig;
  useUnsavedGuard(dirty);
  const open = (form: EventForm) => { setError(null); setF(form); setOrig(JSON.stringify(form)); };
  useEffect(() => { setRows(null); setF(null); api.events(site.id).then(setRows); }, [api, site.id]);
  if (!rows) return <Loading />;
  const now = new Date().toISOString();
  const save = async (status?: AdminEventRow['status']) => {
    if (!f) return;
    setError(null);
    const startsAt = zonedToIso(f.startDate, f.startTime, f.timezone);
    if (!startsAt) { setError('Pick the start date and time.'); return; }
    let endsAt: string | undefined;
    if (f.hours > 0) endsAt = new Date(Date.parse(startsAt) + f.hours * 3600_000).toISOString();
    else if (f.endDate || f.endTime) {
      endsAt = zonedToIso(f.endDate || f.startDate, f.endTime || '23:59', f.timezone) ?? undefined;
      if (!endsAt) { setError('Pick the end date and time, or clear them.'); return; }
    }
    setBusy(true);
    try {
      setRows(await api.saveEvent(site.id, {
        id: f.id, title: f.title, summary: f.summary, details: f.details, startsAt, endsAt, timezone: f.timezone, online: f.online,
        venue: f.venue, address: f.address, city: f.city, region: f.region, country: f.country, link: f.link, price: f.price, featured: f.featured, status: status ?? f.status,
      }));
      setF(null);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); } finally { setBusy(false); }
  };
  const statusBadge = (e: AdminEventRow) => e.status === 'draft' ? <Badge label="Draft" tone="dark" /> : e.status === 'cancelled' ? <Badge label="Cancelled" tone="alert" />
    : (e.endsAt ?? e.startsAt) < now ? <Badge label="Past" tone="dark" /> : <Badge label="Live" tone="online" />;

  if (!f) return (
    <View style={{ gap: 14 }}>
      <Txt sub>Events show only to signed-in members of {site.name}, never on the public site. Members can say they're going, and can choose to show their events on their profile. Listings are free for now; paid and promoted listings can come later.</Txt>
      <Btn label="New event" icon="plus" style={{ alignSelf: 'flex-start' }} onPress={() => open(toForm())} />
      {rows.length ? (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {rows.map((e, i) => (
            <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: t.line, flexWrap: 'wrap' }}>
              <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Txt bold>{e.title}</Txt>{statusBadge(e)}{e.featured ? <Badge label="Featured" /> : null}{e.groupId ? <Badge label="Group event" /> : null}
                </View>
                <Txt sub size={13}>
                  {usDateTime(e.startsAt, e.timezone)} · {e.online ? 'Online' : [e.city, e.region].filter(Boolean).join(', ')} · {e.goingCount} going, {e.interestedCount} interested
                </Txt>
              </View>
              <Btn size="sm" kind="secondary" label="Edit" onPress={() => open(toForm(e))} />
            </View>
          ))}
        </Card>
      ) : <Notice tone="info" icon="calendar">No events yet.</Notice>}
    </View>
  );

  const set = (p: Partial<EventForm>) => setF({ ...f, ...p });
  const row = (a: ReactNode, b: ReactNode) => <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}><View style={{ flex: 1, minWidth: 160 }}>{a}</View><View style={{ flex: 1, minWidth: 160 }}>{b}</View></View>;
  return (
    <Card style={{ gap: 14 }}>
      <H size={20} level={2}>{f.id ? 'Edit event' : 'New event'}</H>
      <Field label="Title" value={f.title} onChangeText={(v) => set({ title: v })} maxLength={120} />
      <Field label="One-line summary" value={f.summary} onChangeText={(v) => set({ summary: v })} maxLength={200} />
      {row(<DatePick label="Starts (date)" value={f.startDate} onChange={(v) => set({ startDate: v })} />, <TimePick label="Start time" value={f.startTime} onChange={(v) => set({ startTime: v })} />)}
      <DurationPick value={f.hours} onChange={(h) => set({ hours: h })} allowOther />
      {f.hours === 0 ? row(<DatePick label="Ends (date)" value={f.endDate} onChange={(v) => set({ endDate: v })} min={f.startDate || undefined} placeholder="Same day" optional />, <TimePick label="End time" value={f.endTime} onChange={(v) => set({ endTime: v })} placeholder="No set end" optional />) : null}
      <ChipPicker label="Time zone (times are shown to members in this zone)" options={[...new Set([f.timezone, ...ZONES])]} value={f.timezone} onChange={(v: string) => set({ timezone: v })} />
      <Toggle label="Online event" value={f.online} onChange={(v) => set({ online: v })} />
      {!f.online ? (
        <>
          {row(<Field label="Venue" value={f.venue} onChangeText={(v) => set({ venue: v })} placeholder="Hotel or park name" />, <Field label="Street address (shown once a member says they’re going)" value={f.address} onChangeText={(v) => set({ address: v })} />)}
          <PlacePick country={f.country} region={f.region} onChange={(p) => set(p)} />
          <Field label="City" value={f.city} onChangeText={(v) => set({ city: v })} />
        </>
      ) : null}
      {row(<Field label="Price" value={f.price} onChangeText={(v) => set({ price: v })} hint='e.g. "Free" or "$25 at the door"' />, <Field label="Tickets or info link (optional)" value={f.link} onChangeText={(v) => set({ link: v })} placeholder="https://" autoCapitalize="none" />)}
      <Field label="Details" value={f.details} onChangeText={(v) => set({ details: v })} multiline style={{ minHeight: 160, textAlignVertical: 'top' }} hint="Separate paragraphs with a blank line." />
      <Toggle label="Featured" hint="Pinned to the top of the Events page and highlighted." value={f.featured} onChange={(v) => set({ featured: v })} />
      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {f.status === 'published' ? <Btn label="Save" busy={busy} onPress={() => save()} /> : <Btn label="Publish" busy={busy} onPress={() => save('published')} />}
        {f.status === 'draft' ? <Btn label="Save draft" kind="secondary" busy={busy} onPress={() => save('draft')} /> : null}
        <Btn label="Back" kind="secondary" onPress={() => confirmDiscard(dirty) && setF(null)} />
        {f.id && f.status === 'published' ? <Btn label="Cancel event" kind="danger" busy={busy} onPress={() => save('cancelled')} /> : null}
        {f.id && f.status !== 'published' ? <Btn label="Delete" kind="danger" busy={busy} onPress={async () => {
          try { setRows(await api.deleteEvent(site.id, f.id!)); setF(null); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete.'); }
        }} /> : null}
        <SaveState dirty={dirty} />
      </View>
    </Card>
  );
}

// ---------------- Regional groups ----------------
type GroupForm = { id?: string; name: string; slug: string; area: string; city: string; region: string; country: string; summary: string; description: string;
  meets: string; website: string; questions: string; publicPage: boolean; hidden: boolean; color: string; radius: string };
const toGroupForm = (g?: AdminGroupRow): GroupForm => ({
  id: g?.id, name: g?.name ?? '', slug: g?.slug ?? '', area: g?.area ?? '', city: g?.city ?? '', region: g?.region ?? '', country: g?.country || 'US',
  summary: g?.summary ?? '', description: g?.description ?? '', meets: g?.meets ?? '', website: g?.website ?? '',
  questions: (g?.questions ?? ['How did you hear about the group?']).join('\n'), publicPage: g?.publicPage ?? true, hidden: g?.status === 'hidden', color: g?.color ?? '',
  radius: String(g?.radiusMiles ?? GROUP_DEFAULT_RADIUS_MILES),
});

const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function Groups({ api, site, onSite }: { api: AdminApi; site: Site; onSite: (s: Site) => void }) {
  const t = useTheme();
  const gs = { enabled: false, freeChat: false, ...site.settings.groups };
  const [rows, setRows] = useState<AdminGroupRow[] | null>(null);
  const [f, setF] = useState<GroupForm | null>(null);
  const [orig, setOrig] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // What the last save did, shown until the next edit so a save never goes by without a word.
  const [done, setDone] = useState<string | null>(null);
  const dirty = !!f && JSON.stringify(f) !== orig;
  useUnsavedGuard(dirty);
  useEffect(() => { if (dirty) setDone(null); }, [dirty]);
  const open = (form: GroupForm) => { setError(null); setDone(null); setF(form); setOrig(JSON.stringify(form)); };
  const close = () => { setError(null); setDone(null); setF(null); };
  useEffect(() => { setRows(null); setF(null); api.groups(site.id).then(setRows).catch(() => setRows([])); }, [api, site.id]);
  const saveSettings = async (patch: Partial<typeof gs>) => {
    setError(null);
    try { onSite(await api.updateSite(site.id, { settings: { groups: { ...gs, ...patch } } })); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); }
  };
  if (!rows) return <Loading />;

  if (!f) return (
    <View style={{ gap: 14 }}>
      <Txt sub>Regional groups are local communities inside {site.name}, run by volunteer organizers. The public site lists each group and its area so people can find it, but never who is in it. Members ask to join and a moderator lets them in.</Txt>
      <Card style={{ gap: 4 }}>
        <H size={18} level={2}>Settings</H>
        <Toggle label="Groups are on" hint="Members see Groups next to Events, and the public site gets a groups directory." value={gs.enabled} onChange={(v) => saveSettings({ enabled: v })} />
        <Toggle label="Free members can use group chat" hint="Off: group chat is a paid feature once the paywall is on. While the paywall is off everyone can chat." value={gs.freeChat} onChange={(v) => saveSettings({ freeChat: v })} />
        <Txt sub size={13} style={{ marginTop: 6 }}>Group chat uses the same rules as profiles for everyone: posts with contact details, sexual, hateful or scam wording are hidden from the group. The author gets two warnings, then their group chat pauses for 7 days, and they show up under Moderation → Chat.</Txt>
        <ErrorText error={error} />
      </Card>
      {done ? <Notice tone="success" icon="check">{done}</Notice> : null}
      <Btn label="New group" icon="plus" style={{ alignSelf: 'flex-start' }} onPress={() => open(toGroupForm())} />
      <GuidesCard siteName={site.name} />
      {rows.length ? (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {rows.map((g, i) => (
            <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: t.line, flexWrap: 'wrap' }}>
              <GroupLogo url={g.logoUrl} aspect={g.logoAspect} size={40} color={g.color} name={g.name} />
              <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Txt bold>{g.name}</Txt>
                  {g.status === 'hidden' ? <Badge label="Hidden" tone="dark" /> : <Badge label="Live" tone="online" />}
                  {g.publicPage && g.status === 'active' ? <Badge label="Public page" /> : null}
                  {g.pending ? <Badge label={`${g.pending} waiting`} tone="alert" /> : null}
                </View>
                <Txt sub size={13}>{g.area} · {g.members} member{g.members === 1 ? '' : 's'} · {g.moderators.length ? g.moderators.map((m) => `${m.displayName}${m.role === 'owner' ? ' (organizer)' : ''}${m.quietDays >= GROUP_MOD_NUDGE_DAYS ? `, quiet ${m.quietDays} days` : ''}`).join('; ') : 'No organizer yet'}</Txt>
              </View>
              <Btn size="sm" kind="secondary" label="Edit" onPress={() => open(toGroupForm(g))} />
            </View>
          ))}
        </Card>
      ) : <Notice tone="info" icon="users">No groups yet. Create one, then make a member its organizer.</Notice>}
    </View>
  );

  const set = (p: Partial<GroupForm>) => setF({ ...f, ...p });
  const row = (a: ReactNode, b: ReactNode) => <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}><View style={{ flex: 1, minWidth: 160 }}>{a}</View><View style={{ flex: 1, minWidth: 160 }}>{b}</View></View>;
  const save = async () => {
    setError(null); setBusy(true);
    try {
      const next = await api.saveGroup(site.id, {
        id: f.id, name: f.name, slug: f.slug, area: f.area, city: f.city, region: f.region, country: f.country, summary: f.summary, description: f.description,
        meets: f.meets, website: f.website, questions: f.questions.split('\n'), publicPage: f.publicPage, status: f.hidden ? 'hidden' : 'active', color: f.color,
        radiusMiles: Number(f.radius) || undefined,
      });
      setRows(next);
      const known = new Set(rows.map((g) => g.id));
      const saved = f.id ? next.find((g) => g.id === f.id) : (next.find((g) => !known.has(g.id)) ?? next.find((g) => g.name === f.name.trim()));
      if (saved && !f.id) {
        // A new group stays open: the logo and the organizer can only be added once it exists.
        open(toGroupForm(saved));
        setDone(`${saved.name} is created. Next, add its logo and make a member its organizer below. It's also in the Groups list now.`);
      } else if (saved) {
        open(toGroupForm(saved));
        setDone(`Saved. ${saved.name} is up to date.`);
      } else {
        close();
        setDone(`Saved ${f.name.trim()}.`);
      }
    } catch (e) {
      setError(e instanceof ApiError ? `Not saved: ${e.message}` : "Not saved. Check your connection and press the button again.");
    } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 14 }}>
      <Card style={{ gap: 14 }}>
        <H size={20} level={2}>{f.id ? 'Edit group' : 'New group'}</H>
        {done ? <Notice tone="success" icon="check">{done}</Notice> : null}
        {row(<Field label="Name" value={f.name} onChangeText={(v) => set({ name: v })} maxLength={80} placeholder="DFW Friends" />,
          <Field label="Web address (optional)" value={f.slug} onChangeText={(v) => set({ slug: v.toLowerCase().replace(/[^a-z0-9-]+/g, '-') })} placeholder={slugify(f.name) || 'dfw-friends'} autoCapitalize="none"
            hint={`${(site.domains[0] ?? site.slug + '.com').replace(/^www\./, '')}/groups/${f.slug || slugify(f.name) || 'dfw-friends'}. Filled in from the name; change it only for a shorter link.${f.id ? ' Changing it breaks links already shared.' : ''}`} />)}
        <Field label="Area served" value={f.area} onChangeText={(v) => set({ area: v })} placeholder="Dallas-Fort Worth and North Texas" maxLength={120} />
        <PlacePick country={f.country} region={f.region} onChange={(p) => set(p)} />
        {row(<Field label="Main city" value={f.city} onChangeText={(v) => set({ city: v })} placeholder="Dallas" hint="Required. The city the group is based in or near." />,
          <Field label="Area size (miles from the main city)" value={f.radius} onChangeText={(v) => set({ radius: v.replace(/[^0-9]/g, '') })} keyboardType="number-pad" maxLength={4}
            hint={`People whose profile is farther away than this are flagged "Outside the area" on their join request. Default ${GROUP_DEFAULT_RADIUS_MILES}.`} />)}
        {f.id && rows.find((r) => r.id === f.id)?.lat == null ? <Notice tone="warn" icon="pin">{`We couldn't find "${f.city}" on the map, so the area check is off for this group. Check the spelling of the main city and the state.`}</Notice> : null}
        <Field label="One-line summary" value={f.summary} onChangeText={(v) => set({ summary: v })} maxLength={200} />
        <Field label="About the group" value={f.description} onChangeText={(v) => set({ description: v })} multiline style={{ minHeight: 140, textAlignVertical: 'top' }} hint="Shown on the public page too. Separate paragraphs with a blank line. Never name members." />
        {row(<Field label="How often it meets (optional)" value={f.meets} onChangeText={(v) => set({ meets: v })} placeholder="About twice a month" />,
          <Field label="The group's own website (optional)" value={f.website} onChangeText={(v) => set({ website: v })} placeholder="https://dfwfriends.org" autoCapitalize="none" />)}
        <Field label="Questions people answer when they ask to join (one per line, up to 3)" value={f.questions} onChangeText={(v) => set({ questions: v })} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
        {f.id ? (
          <GroupLogoPicker url={rows.find((r) => r.id === f.id)?.logoUrl} aspect={rows.find((r) => r.id === f.id)?.logoAspect} name={f.name} color={f.color || undefined}
            upload={async (uri, clean) => setRows(await api.setGroupLogo(site.id, f.id!, uri, clean))}
            remove={async () => setRows(await api.setGroupLogo(site.id, f.id!, null, false))} />
        ) : <Txt sub size={13}>Create the group first, then you can add its logo.</Txt>}
        <View style={{ gap: 8 }}>
          <Txt bold size={15}>Color</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {[{ value: '', label: 'Site color' }, ...GROUP_COLORS.filter((c) => c.value.toLowerCase() !== site.theme.accent.toLowerCase() || f.color === c.value)].map((c) => (
              <Pressable key={c.label} accessibilityRole="radio" accessibilityState={{ checked: f.color === c.value }} accessibilityLabel={c.label} onPress={() => set({ color: c.value })} style={{ alignItems: 'center', gap: 4, minWidth: 56 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.value || site.theme.accent, borderWidth: f.color === c.value ? 3 : 1, borderColor: f.color === c.value ? t.ink : t.line }} />
                <Txt size={12} sub={f.color !== c.value} bold={f.color === c.value}>{c.label}</Txt>
              </Pressable>
            ))}
          </View>
        </View>
        <Toggle label="Public page" hint="Listed in the public groups directory so people can find it in search. Shows the name, area and description only." value={f.publicPage} onChange={(v) => set({ publicPage: v })} />
        <Toggle label="Hidden" hint="Members can't find or open it. Use this instead of deleting a group that has members." value={f.hidden} onChange={(v) => set({ hidden: v })} />
        <ErrorText error={error} />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <Btn label={f.id ? 'Save' : 'Create group'} busy={busy} onPress={save} />
          <Btn label="Back to all groups" kind="secondary" onPress={() => confirmDiscard(dirty) && close()} />
          {f.id ? <Btn label="Delete" kind="danger" busy={busy} onPress={async () => {
            const name = f.name;
            try { setRows(await api.deleteGroup(site.id, f.id!)); close(); setDone(`Deleted ${name}.`); } catch (e) { setError(e instanceof ApiError ? `Not deleted: ${e.message}` : 'Not deleted. Check your connection and try again.'); }
          }} /> : null}
          <SaveState dirty={dirty} saved={!!done && !dirty} />
        </View>
      </Card>
      {f.id ? <GroupPeople api={api} siteId={site.id} groupId={f.id} onChange={() => api.groups(site.id).then(setRows)} /> : null}
      {f.id ? <GroupPosts api={api} siteId={site.id} groupId={f.id} /> : null}
    </View>
  );
}

/** Site admins see both group guides: the one members read and the one for organizers and moderators. */
function GuidesCard({ siteName }: { siteName: string }) {
  const [open, setOpen] = useState<'members' | 'organizers' | null>(null);
  return (
    <Card style={{ gap: 12 }}>
      <H size={18} level={2}>Group guides</H>
      <Txt sub size={14}>Members in a group see the members&apos; guide. Only organizers and moderators see theirs. You can read both here.</Txt>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Btn size="sm" kind={open === 'members' ? 'primary' : 'secondary'} label="Members' guide" onPress={() => setOpen(open === 'members' ? null : 'members')} />
        <Btn size="sm" kind={open === 'organizers' ? 'primary' : 'secondary'} label="Organizer and moderator guide" onPress={() => setOpen(open === 'organizers' ? null : 'organizers')} />
      </View>
      {open === 'members' ? <MemberGroupGuide siteName={siteName} /> : open === 'organizers' ? <OrganizerGroupGuide siteName={siteName} /> : null}
    </Card>
  );
}

function GroupPeople({ api, siteId, groupId, onChange }: { api: AdminApi; siteId: string; groupId: string; onChange: () => void }) {
  const t = useTheme();
  const [people, setPeople] = useState<AdminGroupMember[] | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<AdminMemberRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.groupMembers(siteId, groupId).then(setPeople); }, [api, siteId, groupId]);
  const setRole = async (memberId: string, role: GroupRole | null) => {
    setError(null);
    try { setPeople(await api.setGroupRole(siteId, groupId, memberId, role)); onChange(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); }
  };
  const label = (p: AdminGroupMember) => p.status === 'pending' ? 'Waiting' : p.status === 'declined' ? 'Declined' : p.role === 'owner' ? 'Organizer' : p.role === 'moderator' ? 'Moderator' : 'Member';
  return (
    <Card style={{ gap: 12 }}>
      <H size={18} level={2}>People, join requests and roles</H>
      <Txt sub size={14}>{`The organizer and moderators let people in, post events and announcements, and remove chat posts, all from the member app. The organizer can name more moderators. Moderators with no moderation for ${GROUP_MOD_NUDGE_DAYS} days get a reminder, and after ${GROUP_MOD_STEP_DOWN_DAYS} days they go back to being members (the organizer never does). Give them VIP in Members if you want to thank them.`}</Txt>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}><Field label="Find a member" value={q} onChangeText={setQ} placeholder="Display name or email" onSubmitEditing={() => api.members(siteId, { search: q }).then((r) => setFound(r.rows))} /></View>
        <Btn label="Search" kind="secondary" onPress={() => api.members(siteId, { search: q }).then((r) => setFound(r.rows))} />
      </View>
      {found ? (found.length ? found.slice(0, 8).map((m) => (
        <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Txt bold style={{ flex: 1, minWidth: 140 }}>{m.displayName}<Txt sub size={13}>{`  ${m.city}`}</Txt></Txt>
          <Btn size="sm" kind="secondary" label="Make organizer" onPress={() => setRole(m.id, 'owner')} />
          <Btn size="sm" kind="secondary" label="Make moderator" onPress={() => setRole(m.id, 'moderator')} />
        </View>
      )) : <Txt sub size={14}>No members found.</Txt>) : null}
      <ErrorText error={error} />
      {!people ? <Loading /> : people.length === 0 ? <Txt sub>Nobody yet.</Txt> : (
        <View style={{ borderTopWidth: 1, borderColor: t.line }}>
          {people.map((p) => (
            <View key={p.memberId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.line, flexWrap: 'wrap' }}>
              <Txt bold style={{ flex: 1, minWidth: 140 }}>{p.displayName}</Txt>
              <Badge label={label(p)} tone={p.role === 'member' ? 'dark' : 'accent'} />
              {p.hiddenFromGroups ? <Badge label="Hidden from groups" tone="dark" /> : null}
              {p.status === 'pending' ? <Btn size="sm" label="Let in" onPress={() => setRole(p.memberId, 'member')} /> : null}
              {p.status === 'approved' && p.role !== 'owner' ? <Btn size="sm" kind="ghost" label="Make organizer" onPress={() => setRole(p.memberId, 'owner')} /> : null}
              {p.status === 'approved' && p.role === 'member' ? <Btn size="sm" kind="ghost" label="Make moderator" onPress={() => setRole(p.memberId, 'moderator')} /> : null}
              {p.status === 'approved' && p.role !== 'member' ? <Btn size="sm" kind="ghost" label="Make member" onPress={() => setRole(p.memberId, 'member')} /> : null}
              <Btn size="sm" kind="ghost" label={p.status === 'pending' ? 'Decline' : 'Remove'} onPress={() => setRole(p.memberId, null)} />
              {p.vetting?.length ? <View style={{ width: '100%' }}><VetFlags flags={p.vetting} compact /></View> : null}
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

/** Owner Admin: recent chat posts and announcements in a group, to take down. Site admins outrank organizers and moderators. */
function GroupPosts({ api, siteId, groupId }: { api: AdminApi; siteId: string; groupId: string }) {
  const t = useTheme();
  const [posts, setPosts] = useState<AdminGroupPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.groupPosts(siteId, groupId).then(setPosts).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load.')); }, [api, siteId, groupId]);
  return (
    <Card style={{ gap: 12 }}>
      <H size={18} level={2}>Chat and announcements</H>
      <Txt sub size={14}>The latest posts in this group. Remove anything that breaks the rules, including posts by the organizer. Posts marked Hidden broke the chat rules and were never shown to the group; review their authors under Moderation → Chat.</Txt>
      <ErrorText error={error} />
      {!posts ? <Loading /> : posts.length === 0 ? <Txt sub>No posts yet.</Txt> : (
        <View style={{ borderTopWidth: 1, borderColor: t.line }}>
          {posts.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.line }}>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Txt bold size={14}>{p.displayName}</Txt>
                  {p.kind === 'announcement' ? <Badge label="Announcement" /> : null}
                  {p.role === 'owner' ? <Badge label="Organizer" tone="accent" /> : p.role === 'moderator' ? <Badge label="Moderator" tone="accent" /> : null}
                  {p.hiddenReasons ? <Badge label={`Hidden: ${p.hiddenReasons.join(', ')}`} tone="alert" /> : null}
                  <Txt sub size={12}>{relTime(p.at)}</Txt>
                </View>
                <Txt size={15} color={p.hiddenReasons ? t.sub : undefined}>{p.body}</Txt>
              </View>
              <Btn size="sm" kind="ghost" label="Remove" onPress={async () => {
                setError(null);
                try { setPosts(await api.removeGroupPost(siteId, groupId, p.id)); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not remove.'); }
              }} />
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

type NewsForm = { id?: string; title: string; body: string; link: string; linkLabel: string; pinned: boolean; status: AdminNewsRow['status'];
  startDate: string; endDate: string; genders: Gender[]; regions: string; countries: string; postal: string; miles: string; ageMin: string; ageMax: string; tiers: Tier[] };

function toNewsForm(p?: AdminNewsRow): NewsForm {
  const tz = localZone();
  const day = (iso?: string) => (iso ? isoToZoned(iso, tz).date : '');
  const a = p?.audience ?? {};
  return { id: p?.id, title: p?.title ?? '', body: p?.body ?? '', link: p?.link ?? '', linkLabel: p?.linkLabel ?? '', pinned: p?.pinned ?? false, status: p?.status ?? 'draft',
    startDate: day(p?.startsAt), endDate: day(p?.endsAt), genders: a.genders ?? [], regions: (a.regions ?? []).join(', '), countries: (a.countries ?? []).join(', '),
    postal: a.near?.postal ?? '', miles: a.near ? String(a.near.miles) : '50', ageMin: a.ageMin ? String(a.ageMin) : '', ageMax: a.ageMax ? String(a.ageMax) : '', tiers: a.tiers ?? [] };
}

function News({ api, site }: { api: AdminApi; site: Site }) {
  const t = useTheme();
  const [rows, setRows] = useState<AdminNewsRow[] | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [f, setF] = useState<NewsForm | null>(null);
  const [orig, setOrig] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = !!f && JSON.stringify(f) !== orig;
  useUnsavedGuard(dirty);
  const open = (form: NewsForm) => { setError(null); setF(form); setOrig(JSON.stringify(form)); };
  useEffect(() => { setRows(null); setF(null); api.news(site.id).then(setRows); }, [api, site.id]);
  if (!rows) return <Loading />;
  const tierLabel = (x: Tier) => site.settings.membership.tiers[x].label;

  const save = async (status?: AdminNewsRow['status']) => {
    if (!f) return;
    setError(null);
    const tz = localZone();
    const startsAt = f.startDate ? zonedToIso(f.startDate, '00:00', tz) : undefined;
    const endsAt = f.endDate ? zonedToIso(f.endDate, '23:59', tz) : undefined;
    if (startsAt === null || endsAt === null) { setError('Enter dates as YYYY-MM-DD, or leave them empty.'); return; }
    setBusy(true);
    try {
      setRows(await api.saveNews(site.id, {
        id: f.id, title: f.title, body: f.body, link: f.link, linkLabel: f.linkLabel, pinned: f.pinned, status: status ?? f.status, startsAt, endsAt,
        audience: {
          genders: f.genders, regions: f.regions.split(',').map((x) => x.trim()).filter(Boolean), countries: f.countries.split(',').map((x) => x.trim()).filter(Boolean),
          near: f.postal.trim() ? { postal: f.postal.trim(), miles: Number(f.miles) || 50 } as any : undefined,
          ageMin: f.ageMin ? Number(f.ageMin) : undefined, ageMax: f.ageMax ? Number(f.ageMax) : undefined, tiers: f.tiers,
        },
      }));
      setF(null);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); } finally { setBusy(false); }
  };
  const now = new Date().toISOString();
  const statusBadge = (p: AdminNewsRow) => p.status === 'draft' ? <Badge label="Draft" tone="dark" /> : p.live ? <Badge label="Showing" tone="online" />
    : p.startsAt && p.startsAt > now ? <Badge label="Scheduled" /> : <Badge label="Ended" tone="dark" />;

  if (!f) return (
    <View style={{ gap: 14 }}>
      <Txt sub>News posts show on the member home page of {site.name}, never on the public site. Use them for site news, a heads-up about an event, or a word about a sister site. Aim a post at some members only (for example women in Texas), or leave Who sees it empty for everyone. Members never see who a post was aimed at.</Txt>
      <Btn label="New post" icon="plus" style={{ alignSelf: 'flex-start' }} onPress={() => open(toNewsForm())} />
      {rows.length ? (
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {rows.map((p, i) => (
            <View key={p.id} style={{ borderTopWidth: i ? 1 : 0, borderColor: t.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, flexWrap: 'wrap' }}>
              <View style={{ flex: 1, minWidth: 220, gap: 2 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Txt bold>{p.title}</Txt>{statusBadge(p)}{p.pinned ? <Badge label="Pinned" /> : null}
                </View>
                <Txt sub size={13}>
                  {`For: ${p.audienceLabel}`}
                  {p.startsAt ? ` · from ${usDate(p.startsAt)}` : p.publishedAt ? ` · posted ${usDate(p.publishedAt)}` : ''}
                  {p.endsAt ? ` · until ${usDate(p.endsAt)}` : ''}
                </Txt>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn size="sm" kind="secondary" icon={viewing === p.id ? 'x' : 'eye'} label={viewing === p.id ? 'Close' : 'View'} accessibilityLabel={`${viewing === p.id ? 'Close' : 'View'} ${p.title}`}
                  onPress={() => setViewing(viewing === p.id ? null : p.id)} />
                <Btn size="sm" kind="secondary" label="Edit" accessibilityLabel={`Edit ${p.title}`} onPress={() => open(toNewsForm(p))} />
              </View>
            </View>
            {viewing === p.id ? (
              <View style={{ paddingHorizontal: 14, paddingBottom: 16, gap: 8 }}>
                <Txt sub size={13}>How members see it:</Txt>
                <View style={{ maxWidth: 520 }}>
                  <NewsList title="Site news" showAll items={[{ id: p.id, title: p.title, body: p.body, link: p.link, linkLabel: p.linkLabel, pinned: p.pinned, at: p.startsAt ?? p.publishedAt ?? p.createdAt, isNew: false }]} />
                </View>
                {p.link ? <Txt sub size={13}>{`Button goes to ${p.link}`}</Txt> : null}
                <Txt sub size={13}>{`Last changed ${usDateTime(p.updatedAt)}`}</Txt>
              </View>
            ) : null}
            </View>
          ))}
        </Card>
      ) : <Notice tone="info" icon="file">No news yet.</Notice>}
    </View>
  );

  const set = (p: Partial<NewsForm>) => setF({ ...f, ...p });
  const row = (a: ReactNode, b: ReactNode) => <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}><View style={{ flex: 1, minWidth: 160 }}>{a}</View><View style={{ flex: 1, minWidth: 160 }}>{b}</View></View>;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <Card style={{ gap: 14 }}>
      <H size={20} level={2}>{f.id ? 'Edit news post' : 'New news post'}</H>
      <Field label="Title" value={f.title} onChangeText={(v) => set({ title: v })} maxLength={120} />
      <Field label="Text" value={f.body} onChangeText={(v) => set({ body: v })} multiline style={{ minHeight: 130, textAlignVertical: 'top' }} hint="Keep it short. Separate paragraphs with a blank line. The home page shows the first two lines with Read more." />
      {row(<Field label="Link (optional)" value={f.link} onChangeText={(v) => set({ link: v })} placeholder="https://" autoCapitalize="none" hint="A page here, an event, or a sister site." />,
        <Field label="Button text" value={f.linkLabel} onChangeText={(v) => set({ linkLabel: v })} placeholder="Learn more" maxLength={40} />)}
      {row(<Field label="Show from (optional)" value={f.startDate} onChangeText={(v) => set({ startDate: v })} placeholder="YYYY-MM-DD" hint="Empty: as soon as it's published." />,
        <Field label="Show until (optional)" value={f.endDate} onChangeText={(v) => set({ endDate: v })} placeholder="YYYY-MM-DD" hint="Empty: until you unpublish it." />)}
      <Toggle label="Pinned" hint="Stays at the top of the news list." value={f.pinned} onChange={(v) => set({ pinned: v })} />

      <View style={{ gap: 12, borderTopWidth: 1, borderColor: t.line, paddingTop: 14 }}>
        <Txt bold>Who sees it</Txt>
        <Txt sub size={13}>Leave everything empty for every member. Anything you set must all match.</Txt>
        <View style={{ gap: 8 }}>
          <Txt bold size={14}>Gender (any of)</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {GENDERS.map((g) => <Chip key={g.value} label={g.plural} selected={f.genders.includes(g.value)} onPress={() => set({ genders: toggle(f.genders, g.value) })} />)}
          </View>
        </View>
        {row(<Field label="States or regions" value={f.regions} onChangeText={(v) => set({ regions: v })} placeholder="TX, OK" hint="As on profiles: TX, CO, ON. Comma between." autoCapitalize="characters" />,
          <Field label="Countries" value={f.countries} onChangeText={(v) => set({ countries: v })} placeholder="US, CA" hint="Two-letter codes. Comma between." autoCapitalize="characters" />)}
        {row(<Field label="Near a US ZIP code" value={f.postal} onChangeText={(v) => set({ postal: v.replace(/\D/g, '').slice(0, 5) })} placeholder="75201" keyboardType="number-pad" />,
          <Field label="Within (miles)" value={f.miles} onChangeText={(v) => set({ miles: v.replace(/\D/g, '').slice(0, 4) })} keyboardType="number-pad" />)}
        {row(<Field label="Age from" value={f.ageMin} onChangeText={(v) => set({ ageMin: v.replace(/\D/g, '').slice(0, 3) })} keyboardType="number-pad" />,
          <Field label="Age to" value={f.ageMax} onChangeText={(v) => set({ ageMax: v.replace(/\D/g, '').slice(0, 3) })} keyboardType="number-pad" />)}
        <View style={{ gap: 8 }}>
          <Txt bold size={14}>Membership level (any of)</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {TIERS.map((x) => <Chip key={x} label={tierLabel(x)} selected={f.tiers.includes(x)} onPress={() => set({ tiers: toggle(f.tiers, x) })} />)}
          </View>
        </View>
      </View>

      <ErrorText error={error} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {f.status === 'published' ? <Btn label="Save" busy={busy} onPress={() => save()} /> : <Btn label="Publish" busy={busy} onPress={() => save('published')} />}
        {f.status === 'draft' ? <Btn label="Save draft" kind="secondary" busy={busy} onPress={() => save('draft')} /> : <Btn label="Unpublish" kind="secondary" busy={busy} onPress={() => save('draft')} />}
        <Btn label="Back" kind="secondary" onPress={() => confirmDiscard(dirty) && setF(null)} />
        {f.id ? <Btn label="Delete" kind="danger" busy={busy} onPress={async () => {
          try { setRows(await api.deleteNews(site.id, f.id!)); setF(null); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not delete.'); }
        }} /> : null}
        <SaveState dirty={dirty} />
      </View>
    </Card>
  );
}

/** A text box whose typed text stays as typed, while the parsed value goes to onChange. */
function TextAsList({ label, initial, onChange, hint, multiline }: { label: string; initial: string; onChange: (v: string) => void; hint?: string; multiline?: boolean }) {
  const [text, setText] = useState(initial);
  return <Field label={label} value={text} hint={hint} multiline={multiline} style={multiline ? { minHeight: 90, textAlignVertical: 'top' } : undefined}
    onChangeText={(v) => { setText(v); onChange(v); }} />;
}

function Pages({ api, site }: { api: AdminApi; site: Site }) {
  const t = useTheme();
  const [pages, setPages] = useState<ContentPage[] | null>(null);
  const [edit, setEdit] = useState<ContentPage | null>(null);
  const [orig, setOrig] = useState('');
  const [error, setError] = useState<string | null>(null);
  const dirty = !!edit && JSON.stringify(edit) !== orig;
  useUnsavedGuard(dirty);
  const open = (p: ContentPage) => { setEdit(p); setOrig(JSON.stringify(p)); setError(null); };
  useEffect(() => { api.pages(site.id).then(setPages); }, [api, site.id]);
  const blank: ContentPage = { slug: '', kind: 'article', title: '', summary: '', body: '', category: 'Guides', published: false, placement: 'guides', updatedAt: '' };
  if (!pages) return <Loading />;
  return (
    <View style={{ gap: 14 }}>
      <Txt sub>These are the public, crawlable pages on {site.domains[0]}: footer pages and guides. Search engines see these and nothing behind sign-in.</Txt>
      {!edit ? (
        <>
          <Card pad={0} style={{ overflow: 'hidden' }}>
            {pages.map((p, i) => (
              <View key={p.slug} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderColor: t.line, flexWrap: 'wrap' }}>
                <View style={{ flex: 1, minWidth: 200 }}>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <Txt bold>{p.title}</Txt>
                    <Badge label={p.slug === 'home' ? 'Home page' : p.placement === 'guides' ? 'Guide' : p.placement === 'footer' ? 'Footer' : p.placement === 'landing' ? 'Search page' : p.placement === 'local' ? 'Local page' : 'Hidden'} tone="dark" />
                    {!p.published ? <Badge label="Draft" tone="alert" /> : null}
                  </View>
                  <Txt sub size={13}>/{p.slug} · updated {relTime(p.updatedAt)}</Txt>
                </View>
                <Btn size="sm" kind="secondary" label="Edit" onPress={() => open(p)} />
              </View>
            ))}
          </Card>
          <Btn label="New page" icon="plus" style={{ alignSelf: 'flex-start' }} onPress={() => open(blank)} />
        </>
      ) : (
        <Card style={{ gap: 14 }}>
          <Field label="Title" value={edit.title} onChangeText={(v) => setEdit({ ...edit, title: v, slug: edit.updatedAt ? edit.slug : v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) })} />
          <Field label="Web address" value={edit.slug} onChangeText={(v) => setEdit({ ...edit, slug: v })} hint={`https://${site.domains[0]}/${edit.slug || '…'}`} editable={!edit.updatedAt} />
          <ChipPicker label="Where it appears" options={['guides', 'landing', 'local', 'footer', 'none']} value={edit.placement} onChange={(v: any) => setEdit({ ...edit, placement: v, kind: v === 'guides' ? 'article' : 'page' })} />
          {edit.placement === 'guides' || edit.placement === 'landing' || edit.placement === 'local' ? <Field label={edit.placement === 'guides' ? 'Category' : 'Short name'} value={edit.category ?? ''} onChangeText={(v) => setEdit({ ...edit, category: v })} /> : null}
          <Field label="Summary" value={edit.summary} onChangeText={(v) => setEdit({ ...edit, summary: v })} hint="Shown on cards and used as the search-result description if you leave the SEO description empty." />
          <Field label="Body" value={edit.body} onChangeText={(v) => setEdit({ ...edit, body: v })} multiline style={{ minHeight: 220, textAlignVertical: 'top' }} hint={edit.slug === 'home'
            ? 'Your home page. Title is the headline, Summary the intro. In the body: lines starting with "- " are the checklist, a line starting with "## " starts a section, and each card is a title line with its text on the next line. Leave a blank line between blocks.'
            : 'Separate paragraphs with a blank line. "## " starts a heading, lines starting with "- " make a list, a short title line with text under it makes a question and answer, and [link text](https://…) or [link text](/other-page) makes a link.'} />
          <Field label="SEO title (optional)" value={edit.seoTitle ?? ''} onChangeText={(v) => setEdit({ ...edit, seoTitle: v })} hint="What search results show. Aim for under 60 characters." />
          <Field label="SEO description (optional)" value={edit.seoDescription ?? ''} onChangeText={(v) => setEdit({ ...edit, seoDescription: v })} hint="Aim for 120 to 160 characters." />
          {edit.placement === 'guides' ? (
            <>
              <ChipPicker label="Notice above the article" options={['none', 'medical', 'products']} value={edit.notice ?? 'none'} onChange={(v: any) => setEdit({ ...edit, notice: v === 'none' ? undefined : v })} />
              <Field label="Last reviewed (YYYY-MM-DD, optional)" value={edit.reviewedAt ?? ''} onChangeText={(v) => setEdit({ ...edit, reviewedAt: v.trim() || undefined })} hint="The date you last checked the facts. Shown on the article. Update it when you re-check medical or research news." />
              <TextAsList key={'src-' + edit.slug} label="Sources (one per line: Title | https://…)" multiline
                initial={(edit.sources ?? []).map((x) => `${x.title} | ${x.url}`).join('\n')}
                onChange={(v) => setEdit((e) => e && ({ ...e, sources: v.split('\n').map((l) => l.split('|')).filter((x) => x.length >= 2 && x[0].trim()).map(([t, ...u]) => ({ title: t.trim(), url: u.join('|').trim() })) }))} />
              <TextAsList key={'rel-' + edit.slug} label="Related articles (web addresses, comma separated, optional)" initial={(edit.related ?? []).join(', ')}
                hint="Shown under Keep reading. Articles in the same category fill any gaps."
                onChange={(v) => setEdit((e) => e && ({ ...e, related: v.split(',').map((x) => x.trim()).filter(Boolean) }))} />
            </>
          ) : null}
          <Toggle label="Published" value={edit.published} onChange={(v) => setEdit({ ...edit, published: v })} />
          <Toggle label="Hide from search engines" value={!!edit.noindex} onChange={(v) => setEdit({ ...edit, noindex: v || undefined })} />
          <ErrorText error={error} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn label="Save page" onPress={async () => { try { setPages(await api.savePage(site.id, edit)); setEdit(null); } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); } }} />
            <Btn label="Cancel" kind="secondary" onPress={() => confirmDiscard(dirty) && setEdit(null)} />
            <SaveState dirty={dirty} />
            {edit.updatedAt ? <Btn label="Delete" kind="danger" onPress={async () => { setPages(await api.deletePage(site.id, edit.slug)); setEdit(null); }} /> : null}
          </View>
        </Card>
      )}
    </View>
  );
}

// Site settings grew long, so it is split into tabs (Jeff, Dec 17). Every tab stays mounted (just hidden), so edits
// survive switching tabs; a tab with unsaved edits shows a dot. The last tab is remembered on this device.
type SettingsTab = 'membership' | 'safety' | 'look' | 'tracking' | 'general';
const SETTINGS_TAB_KEY = 'whatbox.admin.settingsTab';
const SETTINGS_TABS: { key: SettingsTab; label: string; hint: string }[] = [
  { key: 'membership', label: 'Membership', hint: 'Membership levels, prices and payments.' },
  { key: 'safety', label: 'Safety', hint: 'Message limits, photos, ID verified badge, reach-out style and hiding from Dating or Groups.' },
  { key: 'look', label: 'Look', hint: 'Logo, icons, colors and the home page.' },
  { key: 'tracking', label: 'Tracking & ads', hint: 'Cookie popup, Google, Meta (Facebook) and Reddit.' },
  { key: 'general', label: 'General', hint: 'Email postal address, height units and site mode.' },
];

function SettingsPanel({ tab, current, onDirty, children }: { tab: SettingsTab; current: SettingsTab | null; onDirty: (tab: SettingsTab, dirty: boolean) => void; children: ReactNode }) {
  return (
    <UnsavedScope onDirty={(d) => onDirty(tab, d)}>
      <View role="tabpanel" style={{ gap: 16, display: current === tab ? 'flex' : 'none' }}>{children}</View>
    </UnsavedScope>
  );
}

function Settings({ api, site, onSite, role }: { api: AdminApi; site: Site; onSite: (s: Site) => void; role: 'platform' | 'owner' }) {
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<SettingsTab | null>(null);
  useEffect(() => { storage.get(SETTINGS_TAB_KEY).then((v) => setTab(SETTINGS_TABS.some((x) => x.key === v) ? (v as SettingsTab) : 'membership')); }, []);
  const pickTab = (v: SettingsTab) => { setTab(v); storage.set(SETTINGS_TAB_KEY, v); };
  const [dirtyTabs, setDirtyTabs] = useState<Partial<Record<SettingsTab, boolean>>>({});
  const markDirty = useCallback((t: SettingsTab, d: boolean) => setDirtyTabs((o) => (!!o[t] === d ? o : { ...o, [t]: d })), []);
  const [accent, setAccent] = useState(site.theme.accent);
  const [hero, setHero] = useState({ url: site.theme.heroImage ?? '', alt: site.theme.heroAlt ?? '' });
  const [descriptor, setDescriptor] = useState(site.settings.billingDescriptor);
  const [address, setAddress] = useState(site.settings.mailingAddress ?? '');
  const [plans, setPlans] = useState({ paid: site.settings.paymentPlans?.paid ?? '', vip: site.settings.paymentPlans?.vip ?? '' });
  const lim = site.settings.messageLimits;
  const [limits, setLimits] = useState({ a: String(lim.newConversationsPerHour), b: String(lim.messagesPerMinute), c: String(lim.duplicateRecipientThreshold) });
  const savedPlans = site.settings.paymentPlans;
  const dirty = {
    descriptor: descriptor !== site.settings.billingDescriptor,
    plans: plans.paid.trim() !== (savedPlans?.paid ?? '') || plans.vip.trim() !== (savedPlans?.vip ?? ''),
    address: address.trim() !== (site.settings.mailingAddress ?? ''),
    limits: limits.a !== String(lim.newConversationsPerHour) || limits.b !== String(lim.messagesPerMinute) || limits.c !== String(lim.duplicateRecipientThreshold),
    accent: accent !== site.theme.accent,
    hero: hero.url.trim() !== (site.theme.heroImage ?? '') || hero.alt.trim() !== (site.theme.heroAlt ?? ''),
  };
  const save = async (patch: Parameters<AdminApi['updateSite']>[1]) => {
    setError(null);
    try { onSite(await api.updateSite(site.id, patch)); return true; } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not save.'); return false; }
  };
  const section = (title: string, children: ReactNode, hint?: string) => (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>{title}</H>
      {hint ? <Txt sub size={14}>{hint}</Txt> : null}
      {children}
    </Card>
  );
  return (
    <View style={{ gap: 16 }}>
      {tab === null ? null : (
        <Segmented<SettingsTab> value={tab} onChange={pickTab}
          options={SETTINGS_TABS.map((x) => ({ value: x.key, label: dirtyTabs[x.key] ? `${x.label} •` : x.label }))} />
      )}
      {tab ? <Txt sub size={13}>{SETTINGS_TABS.find((x) => x.key === tab)!.hint}</Txt> : null}
      <ErrorText error={error} />
      <SettingsPanel tab="membership" current={tab} onDirty={markDirty}>
        {section('Membership levels', (
          <>
            <Toggle label="Paywall on" hint={site.settings.membership.paywallEnabled ? 'Levels below are live. Free members are limited as shown.' : 'Off: every member gets full access. Set up the levels now and switch on when you are ready.'}
              value={site.settings.membership.paywallEnabled} onChange={(v) => save({ settings: { membership: { paywallEnabled: v } } })} />
            <TierMatrix site={site} save={save} />
            <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <View style={{ flex: 1, minWidth: 160 }}><Field label="Billing descriptor" value={descriptor} onChangeText={setDescriptor} hint="What members see on their statement" /></View>
              <SaveBar dirty={dirty.descriptor} values={descriptor} onSave={() => save({ settings: { billingDescriptor: descriptor } })} />
            </View>
          </>
        ), 'Pricing is by level, the same for every member. Defaults follow the WhatBox plan: Free can browse and reply to VIPs, Paid sees everything, VIP likes go first and anyone can answer VIP messages.')}
        {section('Payments', (
          <>
            <ChipPicker label="Processor" options={['none', 'paypal', 'stripe', 'ccbill']} value={site.settings.paymentProvider} onChange={(v: any) => save({ settings: { paymentProvider: v } })} />
            <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <View style={{ flex: 1, minWidth: 160 }}><Field label={`${site.settings.membership.tiers.paid.label} plan ID`} value={plans.paid} onChangeText={(v) => setPlans({ ...plans, paid: v })} placeholder="P-..." /></View>
              <View style={{ flex: 1, minWidth: 160 }}><Field label={`${site.settings.membership.tiers.vip.label} plan ID`} value={plans.vip} onChangeText={(v) => setPlans({ ...plans, vip: v })} placeholder="P-..." /></View>
              <SaveBar label="Save plans" dirty={dirty.plans} values={plans} onSave={() => save({ settings: { paymentPlans: { paid: plans.paid.trim() || undefined, vip: plans.vip.trim() || undefined } } })} />
            </View>
          </>
        ), 'Create one monthly plan per level in your processor account and paste its ID here. Members pay on the processor\'s page; WhatBox never sees card numbers. Merchant credentials are set by WhatBox, not stored here.')}
      </SettingsPanel>
      <SettingsPanel tab="safety" current={tab} onDirty={markDirty}>
        {section('Message safety', (
          <>
            <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <View style={{ flex: 1, minWidth: 140 }}><Field label="New conversations per hour" keyboardType="number-pad" value={limits.a} onChangeText={(v) => setLimits({ ...limits, a: v })} /></View>
              <View style={{ flex: 1, minWidth: 140 }}><Field label="Messages per minute" keyboardType="number-pad" value={limits.b} onChangeText={(v) => setLimits({ ...limits, b: v })} /></View>
              <View style={{ flex: 1, minWidth: 140 }}><Field label="Hold copy-paste sent to" keyboardType="number-pad" value={limits.c} onChangeText={(v) => setLimits({ ...limits, c: v })} hint="people in 24 hours" /></View>
            </View>
            <SaveBar label="Save limits" dirty={dirty.limits} values={limits} onSave={async () => {
              const ok = await save({ settings: { messageLimits: { newConversationsPerHour: Number(limits.a) || 1, messagesPerMinute: Number(limits.b) || 1, duplicateRecipientThreshold: Number(limits.c) || 2 } } });
              if (ok) setLimits({ a: String(Number(limits.a) || 1), b: String(Number(limits.b) || 1), c: String(Number(limits.c) || 2) }); // show what was stored
              return ok;
            }} />
          </>
        ), 'These apply to every member, Premium included. Messages asking for money, gift cards or crypto are always held for review.')}
        {section('Photos', (
          <>
            <ChipPicker label="New photos" options={['Visible now, reviewed after', 'Hidden until approved']} value={site.settings.photoModeration === 'pre' ? 'Hidden until approved' : 'Visible now, reviewed after'} onChange={(v: string) => save({ settings: { photoModeration: v.startsWith('Hidden') ? 'pre' : 'post' } })} />
            <Toggle label="Allow nude private photos" hint={'Private photos only, never public: a photo rated nude moves to the member\'s private photos. Website only (the apps never show them), blurred until a member taps one, and reviewed by a person.' + (site.settings.mode === 'adult' ? '' : ' Only WhatBox can turn this on for a non-adult site.')} value={site.settings.explicitPhotosAllowed} onChange={(v) => save({ settings: { explicitPhotosAllowed: v } })} />
          </>
        ))}
        <IdVerificationSection site={site} save={save} />
        <ReachStyleSection site={site} save={save} />
        {section('Dating and groups', (
          <Toggle label="Members can hide their profile from Dating or from Groups" hint={site.settings.hideOptions
            ? 'On. Me → Settings shows "Hide my profile from Dating" and, with groups on, "Hide my profile from Groups". Both start off for every member.'
            : 'Off. Turn on to let members use the site for friends and groups only, or dating only.'}
            value={!!site.settings.hideOptions} onChange={(v) => save({ settings: { hideOptions: v } })} />
        ), 'Hidden from Dating: not in Browse or Discover, and they can only message people they already talked with. Hidden from Groups: group pages close for them; organizers and moderators still see them, marked.')}
      </SettingsPanel>
      <SettingsPanel tab="look" current={tab} onDirty={markDirty}>
        <BrandSection api={api} site={site} onSite={onSite} />
        {section('Look and discovery', (
          <>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <View style={{ width: 180 }}><Field label="Accent color" value={accent} onChangeText={setAccent} /></View>
              <View style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#CCCCCC' }} />
              <SaveBar label="Save color" dirty={dirty.accent} values={accent} onSave={() => {
                if (/^#[0-9a-f]{6}$/i.test(accent)) return save({ theme: { accent } });
                setError('Use a hex color like #22655F.'); return false;
              }} />
            </View>
            {site.settings.mode !== 'sensitive' ? (
              <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <View style={{ flex: 2, minWidth: 220 }}><Field label="Home page photo" value={hero.url} onChangeText={(v) => setHero({ ...hero, url: v })} placeholder="https://..." hint="Leave empty to show the illustration. Use licensed stock, never a member's photo." /></View>
                <View style={{ flex: 2, minWidth: 220 }}><Field label="Photo description" value={hero.alt} onChangeText={(v) => setHero({ ...hero, alt: v })} hint="Read aloud by screen readers" /></View>
                <SaveBar label="Save photo" dirty={dirty.hero} values={hero} onSave={() => {
                  if (hero.url && !/^(https:\/\/|\/)/.test(hero.url.trim())) { setError('Use an https:// address.'); return false; }
                  return save({ theme: { heroImage: hero.url.trim() || undefined, heroAlt: hero.alt.trim() || undefined } });
                }} />
              </View>
            ) : null}
            <Toggle label="Members can opt in to a public teaser" hint={site.settings.mode === 'sensitive' ? 'Always off on sensitive sites. Nothing about members is ever public.' : 'A first name, age, city and main photo on a crawlable page.'} value={site.settings.publicTeasers} onChange={(v) => site.settings.mode === 'sensitive' ? setError('Sensitive sites never show public teasers.') : save({ settings: { publicTeasers: v } })} />
          </>
        ))}
        <HolidaySection site={site} save={save} />
      </SettingsPanel>
      <SettingsPanel tab="tracking" current={tab} onDirty={markDirty}>
        <CookieNoticeSection site={site} save={save} />
        <GoogleTagsSection site={site} save={save} />
        <MetaPixelSection api={api} site={site} save={save} />
        <RedditPixelSection api={api} site={site} save={save} />
      </SettingsPanel>
      <SettingsPanel tab="general" current={tab} onDirty={markDirty}>
        {section('Email', (
          <>
            <Field label="Postal address for emails" value={address} onChangeText={setAddress} multiline style={{ minHeight: 80 }} placeholder={'WhatBox LLC\nStreet address or PO box\nCity, State ZIP, Country'} />
            <SaveBar label="Save address" dirty={dirty.address} values={address} onSave={() => save({ settings: { mailingAddress: address.trim() } })} />
          </>
        ), 'Printed at the bottom of every announcement email. US law (CAN-SPAM) requires a valid postal address; a PO box or registered mailbox is fine. Sign-in codes don\'t include it.')}
        {section('Units', (
          <Segmented<'imperial' | 'metric'> value={site.settings.units} onChange={(u) => save({ settings: { units: u } })} options={[
            { value: 'imperial', label: 'Feet and inches' }, { value: 'metric', label: 'Centimeters' },
          ]} />
        ), 'Default for new members. Each member can change it, and heights always show both.')}
        {section('Site mode', (
          <ChipPicker options={['standard', 'sensitive', 'adult']} value={site.settings.mode} onChange={(v: any) => save({ settings: { mode: v } })} />
        ), role === 'platform' ? 'Only WhatBox can change this. Adult sites need an adult-friendly processor such as CCBill.' : 'Set by WhatBox. Ask your WhatBox contact to change it.')}
      </SettingsPanel>
    </View>
  );
}

function IdVerificationSection({ site, save }: { site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const s = { ...DEFAULT_ID_VERIFICATION, ...site.settings.idVerification };
  const tiers = site.settings.membership.tiers;
  const set = (patch: Partial<IdVerificationSettings>) => save({ settings: { idVerification: { ...s, ...patch } } });
  const vendor = ID_PROVIDERS.find((p) => p.value === s.provider)!;
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>ID verified badge</H>
      <Txt sub size={14}>Members photograph a government ID and take a selfie on the ID company's page. A match puts an ID verified badge on their profile and in Browse. Only the result is kept: the ID photo and selfie are deleted at the ID company as soon as it decides.</Txt>
      <Toggle label="Offer ID verification" hint={s.enabled ? `On. ${joinLabels(s.tiers.map((x) => tiers[x].label))} members see "Get ID verified" in Settings.` : 'Off. No badges show.'} value={s.enabled} onChange={(v) => set({ enabled: v })} />
      <ChipPicker multi label="Who can get verified" options={TIERS.map((x) => tiers[x].label)} value={s.tiers.map((x) => tiers[x].label)}
        onChange={(v: string[]) => set({ tiers: TIERS.filter((x) => v.includes(tiers[x].label)) })} />
      <Txt sub size={12}>By their actual level, even while the paywall is off. Each check costs about {s.provider === 'didit' ? '$0.33' : '$1.50'}, so it comes with a paid level.</Txt>
      <ChipPicker label="Checks per member" options={['1', '2', '3']} value={String(s.attempts)} onChange={(v: string) => set({ attempts: Number(v) })} />
      <Toggle label="Browse filter" hint="Members can tick ID verified to see only verified people." value={s.browseFilter} onChange={(v) => set({ browseFilter: v })} />
      <ChipPicker label="ID company" options={ID_PROVIDERS.map((p) => p.label)} value={vendor.label} onChange={(v: string) => set({ provider: ID_PROVIDERS.find((p) => p.label === v)!.value })} />
      <Txt sub size={12}>{vendor.note}. WhatBox holds the account; checks show in this site's usage.</Txt>
    </Card>
  );
}
function ReachStyleSection({ site, save }: { site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const s = { ...DEFAULT_REACH_STYLE, ...site.settings.reachStyle };
  const [form, setForm] = useState({ manyOut: String(s.manyOut), popularIn: String(s.popularIn) });
  const dirty = form.manyOut !== String(s.manyOut) || form.popularIn !== String(s.popularIn);
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Reach-out style</H>
      <Txt sub size={14}>A friendly label on each profile from the last 90 days of likes, passes and messages on this site, so someone being liked or messaged gets a feel for the person: {Object.values(REACH_STYLES).map((x) => x.label).join(', ')}. Members never see numbers, and never see their own label. It shows only after someone has reached out to or been reached by {REACH_MIN_PEOPLE} different people, and only when something stands out.</Txt>
      <Toggle label="Show reach-out style on profiles" hint={s.enabled ? 'On. Other members see the label under the name.' : 'Off. Admins still see it on the member page.'} value={s.enabled} onChange={(v) => save({ settings: { reachStyle: { ...s, enabled: v } } })} />
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <View style={{ flex: 1, minWidth: 180 }}><Field label="Reaches out to a lot of people" value={form.manyOut} onChangeText={(v) => setForm({ ...form, manyOut: v.replace(/\D/g, '') })} keyboardType="number-pad" hint="Different people per 30 days, for Casts a wide net" /></View>
        <View style={{ flex: 1, minWidth: 180 }}><Field label="Gets a lot of attention" value={form.popularIn} onChangeText={(v) => setForm({ ...form, popularIn: v.replace(/\D/g, '') })} keyboardType="number-pad" hint="Different people per 30 days, for Popular" /></View>
        <SaveBar dirty={dirty} values={form} onSave={() => save({ settings: { reachStyle: { ...s, manyOut: Number(form.manyOut) || s.manyOut, popularIn: Number(form.popularIn) || s.popularIn } } })} />
      </View>
    </Card>
  );
}
/** Holiday looks inside the member app (ui/Holiday.tsx), with a preview of each one on any day of the year. */
function HolidaySection({ site, save }: { site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const s = holidaySettings(site);
  const [preview, setPreview] = useState<{ holiday: Holiday; n: number } | null>(null);
  const show = (holiday: Holiday) => setPreview((p) => ({ holiday, n: (p?.n ?? 0) + 1 }));
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Holiday themes</H>
      <Txt sub size={14}>On a holiday, signed-in members get a greeting on Discover, with snow, hearts or confetti falling for a few seconds the first time they open it that day. Members can close the greeting. Nothing shows on the public pages.</Txt>
      <Toggle label="Show holiday themes" hint={s.enabled ? 'On for the holidays picked below.' : 'Off. No holidays show.'} value={s.enabled} onChange={(v) => save({ settings: { holidayThemes: { ...s, enabled: v } } })} />
      {HOLIDAYS.map((h) => (
        <View key={h.code} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: '#EFEAE2', paddingTop: 6 }}>
          <View style={{ flex: 1, opacity: s.enabled ? 1 : 0.5 }}>
            <Toggle label={h.label} hint={h.when} value={s.enabled && !s.off.includes(h.code)} onChange={(v) => { if (s.enabled) save({ settings: { holidayThemes: { ...s, off: v ? s.off.filter((c) => c !== h.code) : [...s.off, h.code] } } }); }} />
          </View>
          <Btn size="sm" kind="secondary" label="Preview" accessibilityLabel={`Preview ${h.label}`} onPress={() => show(h)} />
        </View>
        {preview?.holiday.code === h.code ? (
          <View style={{ height: 340, borderRadius: 18, overflow: 'hidden', backgroundColor: site.theme.ground, padding: 16 }}>
            <View style={{ maxWidth: 480, width: '100%', alignSelf: 'center' }}>
              <HolidayGreeting holiday={preview.holiday} siteName={site.name} onPlay={() => show(preview.holiday)} onClose={() => setPreview(null)} />
            </View>
            <HolidayFall key={preview.n} code={preview.holiday.code} leprechaun={leprechaunOk(site)} />
          </View>
        ) : null}
        </View>
      ))}
    </Card>
  );
}
const joinLabels = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

const COOKIE_STATUS = {
  ask: 'on for the public pages, after cookie consent',
  paused: 'paused while the cookie popup is off',
  auto: 'on for the public pages, without asking (cookie popup off)',
} as const;
const COOKIE_CHOICES = [
  { value: 'ask', label: 'Show the popup', hint: 'Visitors choose first. Google tags and the Meta and Reddit Pixels load only after Accept.' },
  { value: 'paused', label: 'Hide it, pause trackers', hint: 'No popup. Google tags and the Meta and Reddit Pixels stay off until the popup is back. Visitor counts on the dashboard keep working.' },
  { value: 'auto', label: 'Hide it, load trackers', hint: 'No popup. Google tags and the Meta and Reddit Pixels load for every visitor without asking. Visitors in the EU/UK must be asked by law, and on health-related sites tracking without consent carries legal risk.' },
] as const;

function CookieNoticeSection({ site, save }: { site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const cur = cookieNoticeOf(site);
  const pick = COOKIE_CHOICES.find((c) => c.value === cur)!;
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Cookie popup</H>
      <Txt sub size={14}>The popup asks visitors to accept Google, Meta and Reddit cookies on the public pages. It only appears when Google tags or a Pixel are on. You can hide it for a while and bring it back here any time.</Txt>
      <ChipPicker options={COOKIE_CHOICES.map((c) => c.label)} value={pick.label} onChange={(v: string) => save({ settings: { cookieNotice: COOKIE_CHOICES.find((c) => c.label === v)!.value } })} />
      <Txt sub size={12}>{pick.hint}</Txt>
    </Card>
  );
}

function GoogleTagsSection({ site, save }: { site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const g = site.settings.googleTags;
  const [form, setForm] = useState({ enabled: !!g?.enabled, ga4Id: g?.ga4Id ?? '', adsId: g?.adsId ?? '', adsJoinLabel: g?.adsJoinLabel ?? '' });
  const sensitive = site.settings.mode === 'sensitive', adult = site.settings.mode === 'adult';
  const dirty = form.enabled !== !!g?.enabled || form.ga4Id !== (g?.ga4Id ?? '') || form.adsId !== (g?.adsId ?? '') || form.adsJoinLabel !== (g?.adsJoinLabel ?? '');
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Google Analytics and Google Ads</H>
      <Txt sub size={14}>Optional. The dashboard already counts visitors without cookies. Turn this on to also send public page visits to your own Google accounts. Tags load only on the public pages, only after a visitor accepts cookies, and never once someone signs in or in the apps.</Txt>
      {sensitive || adult ? (
        <Notice tone="warn" title={sensitive ? 'Think twice on a sensitive site' : 'Adult site'}>
          <Txt size={14} color="#4A3410">
            {sensitive
              ? 'With these tags on, Google learns that a visitor opened this site. Google Ads does not allow remarketing or personalized ads based on health conditions, including sexual health, so leave remarketing off in Google Ads. WhatBox turns off ad personalization and Google signals for this site either way. Many members of a site like this expect no trackers at all.'
              : 'Google Ads restricts adult content, and ads for this site may be limited or refused. WhatBox turns off ad personalization and Google signals for this site.'}
          </Txt>
        </Notice>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 180 }}><Field label="Google Analytics 4 measurement ID" value={form.ga4Id} onChangeText={(v) => setForm({ ...form, ga4Id: v })} placeholder="G-XXXXXXXXXX" autoCapitalize="characters" /></View>
        <View style={{ flex: 1, minWidth: 180 }}><Field label="Google Ads tag ID" value={form.adsId} onChangeText={(v) => setForm({ ...form, adsId: v })} placeholder="AW-123456789" autoCapitalize="characters" /></View>
        <View style={{ flex: 1, minWidth: 180 }}><Field label="Join click conversion label" value={form.adsJoinLabel} onChangeText={(v) => setForm({ ...form, adsJoinLabel: v })} placeholder="AbC-D_efG123" hint="Fires when a visitor clicks Join" /></View>
      </View>
      <Toggle label="Load Google tags on the public pages" hint={form.enabled ? 'On. Visitors see a cookie choice first.' : 'Off. Nothing from Google loads.'} value={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} />
      <SaveBar dirty={dirty} values={form} onSave={() => save({ settings: { googleTags: form } })} />
    </Card>
  );
}

function MetaPixelSection({ api, site, save }: { api: AdminApi; site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const m = site.settings.metaPixel;
  const [form, setForm] = useState({ enabled: !!m?.enabled, pixelId: m?.pixelId ?? '' });
  const mode = site.settings.mode;
  const restricted = mode !== 'standard' || !!site.settings.niche;
  const dirty = form.enabled !== !!m?.enabled || form.pixelId !== (m?.pixelId ?? '');
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Meta (Facebook) Pixel</H>
      <Txt sub size={14}>Optional. Lets Facebook and Instagram ads count visits and Join clicks from this site. It loads only on the public pages, only after a visitor accepts cookies, and never once someone signs in or in the apps. It sends a page view and a "Lead" when a visitor clicks Join, with no email, name or other details.</Txt>
      {restricted ? (
        <Notice tone="warn" title={mode === 'adult' ? 'Adult site' : 'Think twice on this site'}>
          <Txt size={14} color="#4A3410">
            {mode === 'adult'
              ? 'Meta restricts adult content, and ads for this site may be limited or refused. WhatBox sends only page views and Join clicks here, with Meta\'s automatic events off.'
              : `With the Pixel on, Meta learns that a visitor opened ${site.name}, which can say something about their health${mode === 'sensitive' ? '' : ' or body'}. Meta may limit this site's events as health-related, and its rules do not allow ads that imply someone has a condition. WhatBox sends only page views and Join clicks here, with Meta's automatic events off. Many members of a site like this expect no trackers at all.`}
          </Txt>
        </Notice>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 220 }}><Field label="Meta Pixel ID" value={form.pixelId} onChangeText={(v) => setForm({ ...form, pixelId: v.replace(/\D/g, '') })} placeholder="123456789012345" keyboardType="number-pad" hint="Events Manager → Data sources → your Pixel" /></View>
      </View>
      <Toggle label="Load the Meta Pixel on the public pages" hint={form.enabled ? 'On. Visitors see a cookie choice first.' : 'Off. Nothing from Meta loads.'} value={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} />
      <SaveBar dirty={dirty} values={form} onSave={() => save({ settings: { metaPixel: form } })} />
      {m?.enabled && m.pixelId ? <MetaServerSignups api={api} site={site} save={save} /> : null}
    </Card>
  );
}

function RedditPixelSection({ api, site, save }: { api: AdminApi; site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const r = site.settings.redditPixel;
  const [form, setForm] = useState({ enabled: !!r?.enabled, pixelId: r?.pixelId ?? '' });
  const mode = site.settings.mode;
  const restricted = mode !== 'standard' || !!site.settings.niche;
  const dirty = form.enabled !== !!r?.enabled || form.pixelId !== (r?.pixelId ?? '');
  return (
    <Card style={{ gap: 10 }}>
      <H size={18} level={2}>Reddit Pixel</H>
      <Txt sub size={14}>Optional. Lets Reddit ads count visits, Join clicks and finished sign-ups from this site. It loads on the public pages and the Join page, after the cookie choice, and never once someone is signed in (except one "SignUp" when they finish signing up) or in the apps. It sends page visits, a "Lead" when the Join page opens and one "SignUp", with no email, phone or other details. In Reddit Events Manager, leave automatic advanced matching off.</Txt>
      {restricted ? (
        <Notice tone="warn" title={mode === 'adult' ? 'Adult site' : 'Think twice on this site'}>
          <Txt size={14} color="#4A3410">
            {mode === 'adult'
              ? 'Reddit restricts adult advertising, and ads for this site may be limited or refused.'
              : `With the Pixel on, Reddit learns that a visitor opened ${site.name}, which can say something about their health${mode === 'sensitive' ? '' : ' or body'}. Reddit's ad rules do not allow targeting or ads that imply someone has a condition. WhatBox sends only page visits, Join clicks and sign-ups here, never personal details.`}
          </Txt>
        </Notice>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 220 }}><Field label="Reddit Pixel ID" value={form.pixelId} onChangeText={(v) => setForm({ ...form, pixelId: v.trim() })} placeholder="a2_abc123xyz" autoCapitalize="none" hint="Reddit Ads → Events Manager → your Pixel" /></View>
      </View>
      <Toggle label="Load the Reddit Pixel" hint={form.enabled ? 'On. Visitors see a cookie choice first.' : 'Off. Nothing from Reddit loads.'} value={form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} />
      <SaveBar dirty={dirty} values={form} onSave={() => save({ settings: { redditPixel: { ...r, ...form } } })} />
      {r?.enabled && r.pixelId ? <RedditServerSignups api={api} site={site} save={save} /> : null}
    </Card>
  );
}

/** Sign-ups sent to Reddit from WhatBox's server, with nothing that identifies anyone (Conversions API). */
function RedditServerSignups({ api, site, save }: { api: AdminApi; site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const on = !!site.settings.redditPixel?.serverSignups;
  const [status, setStatus] = useState<{ tokenSet: boolean; on: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    let live = true;
    api.redditServer(site.id).then((r) => { if (live) setStatus(r); }).catch(() => { if (live) setStatus(null); });
    return () => { live = false; };
  }, [api, site.id, on]);
  const test = async () => {
    setBusy(true); setResult(null);
    try {
      await api.redditServer(site.id, true);
      setResult({ ok: true, text: 'Sent. Reddit accepted one sign-up; it shows in Events Manager within about an hour and counts as a real sign-up.' });
    } catch (e) {
      setResult({ ok: false, text: e instanceof ApiError ? e.message : 'The test could not be sent.' });
    } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: '#E3E6E8', paddingTop: 14, marginTop: 4 }}>
      <H size={16} level={3}>Count sign-ups privately from the server</H>
      <Txt sub size={14}>WhatBox's server tells Reddit each time someone finishes signing up, whatever they chose in the cookie popup. Nothing that points to a person is sent: no email, phone, IP address, browser details or member ID. With this on, the member app sends no SignUp itself.</Txt>
      <Toggle label="Send sign-ups from the server" hint={on ? 'On.' : 'Off. Sign-ups are counted in the browser, only for visitors who accepted cookies.'} value={on} onChange={(v) => save({ settings: { redditPixel: { ...site.settings.redditPixel!, serverSignups: v } } })} />
      {status === null ? null : status.tokenSet ? (
        <Txt sub size={13}>{status.on ? 'Access token is set. Sign-ups are being sent.' : 'Access token is set.'}</Txt>
      ) : (
        <Notice tone="warn" title="Access token needed">
          <Txt size={14} color="#4A3410">Nothing is sent until WhatBox adds this site's Conversions API access token (Reddit Ads → Events Manager → Conversions API → Generate access token). The token is kept in Azure Key Vault, never in these settings.</Txt>
        </Notice>
      )}
      {status?.tokenSet ? <Btn label="Send one test sign-up" kind="secondary" busy={busy} onPress={test} /> : null}
      {result ? <Txt size={13} color={result.ok ? '#1E6B45' : '#A3261B'}>{result.text}</Txt> : null}
    </View>
  );
}

/** Sign-ups sent to Meta from WhatBox's server, with nothing that identifies anyone (Conversions API). */
function MetaServerSignups({ api, site, save }: { api: AdminApi; site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<boolean> }) {
  const on = !!site.settings.metaPixel?.serverSignups;
  const [status, setStatus] = useState<{ tokenSet: boolean; on: boolean } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    let live = true;
    api.metaServer(site.id).then((r) => { if (live) setStatus(r); }).catch(() => { if (live) setStatus(null); });
    return () => { live = false; };
  }, [api, site.id, on]);
  const test = async () => {
    setBusy(true); setResult(null);
    try {
      const r = await api.metaServer(site.id, code.trim());
      setResult({ ok: true, text: `Sent. Meta received ${r.sent ?? 0} test sign-up. It shows under Events Manager → Test events within a minute.` });
    } catch (e) {
      setResult({ ok: false, text: e instanceof ApiError ? e.message : 'The test could not be sent.' });
    } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: '#E3E6E8', paddingTop: 14, marginTop: 4 }}>
      <H size={16} level={3}>Count sign-ups privately from the server</H>
      <Txt sub size={14}>WhatBox's server tells Meta each time someone finishes signing up, whatever they chose in the cookie popup. Nothing that points to a person is sent: no email, phone, name, IP address, browser details or member ID. Meta can count sign-ups but can't tie one to anyone. With this on, the member app loads no Pixel at all.</Txt>
      <Toggle label="Send sign-ups from the server" hint={on ? 'On.' : 'Off. Sign-ups are counted in the browser, only for visitors who accepted cookies.'} value={on} onChange={(v) => save({ settings: { metaPixel: { ...site.settings.metaPixel!, serverSignups: v } } })} />
      {status === null ? null : status.tokenSet ? (
        <Txt sub size={13}>{status.on ? 'Access token is set. Sign-ups are being sent.' : 'Access token is set.'}</Txt>
      ) : (
        <Notice tone="warn" title="Access token needed">
          <Txt size={14} color="#4A3410">Nothing is sent until WhatBox adds this site's Conversions API access token (Events Manager → your Pixel → Settings → Generate access token). The token is kept in Azure Key Vault, never in these settings.</Txt>
        </Notice>
      )}
      {status?.tokenSet ? (
        <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <View style={{ flex: 1, minWidth: 200 }}><Field label="Test event code" value={code} onChangeText={setCode} placeholder="TEST12345" autoCapitalize="characters" hint="Events Manager → Test events" /></View>
          <Btn label="Send a test sign-up" kind="secondary" busy={busy} disabled={!code.trim()} onPress={test} />
        </View>
      ) : null}
      {result ? <Txt size={13} color={result.ok ? '#1E6B45' : '#A3261B'}>{result.text}</Txt> : null}
    </View>
  );
}

const PERMS: { key: keyof TierPerms; label: string; kind: 'bool' | 'tiers' }[] = [
  { key: 'seePublicPhotos', label: 'See public photos (beyond photo one)', kind: 'bool' },
  { key: 'requestPrivatePhotos', label: 'Request private photos', kind: 'bool' },
  { key: 'seeWhoViewed', label: 'See who viewed them', kind: 'bool' },
  { key: 'startConversations', label: 'Start conversations', kind: 'bool' },
  { key: 'priorityLikes', label: 'Their likes go to the top', kind: 'bool' },
  { key: 'sortBrowse', label: 'Sort Browse by distance or new members', kind: 'bool' },
  { key: 'seeLikesFrom', label: 'See likes from', kind: 'tiers' },
  { key: 'readMessagesFrom', label: 'Read and answer messages from', kind: 'tiers' },
];

function TierMatrix({ site, save }: { site: Site; save: (p: Parameters<AdminApi['updateSite']>[1]) => Promise<unknown> }) {
  const t = useTheme();
  const ms = site.settings.membership;
  const [labels, setLabels] = useState(() => Object.fromEntries(TIERS.map((x) => [x, { label: ms.tiers[x].label, price: ms.tiers[x].priceLabel }])) as Record<Tier, { label: string; price: string }>);
  const setPerm = (tier: Tier, patch: Partial<TierPerms>) => save({ settings: { membership: { tiers: { [tier]: patch } } } });
  const short = (x: Tier) => ms.tiers[x].label;
  return (
    <ScrollView horizontal contentContainerStyle={{ minWidth: '100%' }}>
      <View style={{ minWidth: 640, flex: 1, borderWidth: 1, borderColor: t.line, borderRadius: 14, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', backgroundColor: t.accentSoft }}>
          <View style={{ flex: 1.6, padding: 10 }}><Txt bold size={14}>Permission</Txt></View>
          {TIERS.map((x) => (
            <View key={x} style={{ flex: 1, padding: 8, gap: 6 }}>
              <Field label="Name" value={labels[x].label} onChangeText={(v) => setLabels({ ...labels, [x]: { ...labels[x], label: v } })}
                onBlur={() => labels[x].label.trim() && setPerm(x, { label: labels[x].label.trim() })} />
              {x !== 'free' ? (
                <Field label="Price" value={labels[x].price} onChangeText={(v) => setLabels({ ...labels, [x]: { ...labels[x], price: v } })}
                  onBlur={() => setPerm(x, { priceLabel: labels[x].price.trim() })} />
              ) : <Txt sub size={12}>No charge</Txt>}
            </View>
          ))}
        </View>
        {PERMS.map((p, i) => (
          <View key={p.key} style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.line, backgroundColor: i % 2 ? t.ground : t.surface, alignItems: 'center' }}>
            <View style={{ flex: 1.6, padding: 10 }}><Txt size={14}>{p.label}</Txt></View>
            {TIERS.map((x) => {
              const v = p.key === 'sortBrowse' ? canSortBrowse(ms, x) : ms.tiers[x][p.key];
              return (
                <View key={x} style={{ flex: 1, padding: 8 }}>
                  {p.kind === 'bool' ? (
                    <Check label={v ? 'Yes' : 'No'} value={!!v} onChange={(nv) => setPerm(x, { [p.key]: nv } as Partial<TierPerms>)} />
                  ) : (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                      {TIERS.map((from) => {
                        const list = v as Tier[];
                        const on = list.includes(from);
                        return <Chip key={from} label={short(from)} selected={on} onPress={() => setPerm(x, { [p.key]: on ? list.filter((y) => y !== from) : [...list, from] } as Partial<TierPerms>)} />;
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/**
 * The photos a removal request is about: the members it names or links to, with every photo they
 * have (public, private, pending and removed), so the admin can compare them with the claim.
 */
function TakedownPhotos({ matches, pending, onEnlarge, onProfile, onRemove }: {
  matches: TakedownMatch[]; pending: boolean;
  onEnlarge: (p: PhotoView) => void; onProfile: (memberId: string) => void; onRemove: (photoId: string) => void;
}) {
  const t = useTheme();
  if (!matches.length) {
    return <Txt sub size={14}>No member found from what they wrote. Search for the name or link on the Members tab.</Txt>;
  }
  return (
    <View style={{ gap: 12 }}>
      {matches.map((m) => (
        <View key={m.memberId} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Txt bold size={15}>{m.memberName}</Txt>
            <Badge label={`found by ${m.matchedBy}`} />
            {m.status !== 'active' ? <Badge label={m.status} tone="dark" /> : null}
            <Btn size="sm" kind="secondary" label="See profile" onPress={() => onProfile(m.memberId)} />
          </View>
          {m.photos.length === 0 ? <Txt sub size={13}>This member has no photos.</Txt> : (
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              {m.photos.map((ph) => {
                const linked = m.linkedPhotoIds.includes(ph.id);
                const removed = ph.status === 'rejected';
                return (
                  <View key={ph.id} style={{ gap: 4, width: 110 }}>
                    <Pressable onPress={() => onEnlarge(ph)} accessibilityRole="button" accessibilityLabel={`View ${m.memberName}'s ${ph.kind} photo larger`}>
                      <PhotoTile photo={ph} style={{ width: 110, height: 110, opacity: removed ? 0.45 : 1, borderWidth: linked ? 3 : 0, borderColor: t.accent }} />
                    </Pressable>
                    <Txt sub size={12}>{linked ? 'Linked · ' : ''}{ph.kind}{ph.rating !== 'safe' ? ` · ${RATING_LABEL[ph.rating].toLowerCase()}` : ''}{removed ? ' · removed' : ''}</Txt>
                    {pending && !removed ? <Btn size="sm" kind="danger" label="Remove" onPress={() => onRemove(ph.id)} /> : null}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
