// Discover: one blended stack (active, new and good-fit people together), reviewed one at a time.
// Phones swipe; the web uses the X and heart buttons or the arrow keys.
import { agesLabel, type DiscoverCard, type MemberHome } from '@whatbox/core';
import { router } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, View } from 'react-native';
import { awayLabel } from '../../lib/distance';
import { useHolidayLook } from '../../lib/holiday';
import { useSession } from '../../lib/session';
import { HolidayFall, HolidayGreeting, holidayLike, LikeTopper } from '../../ui/Holiday';
import { MyStatsCard, NewsList, ProfileCard } from '../../ui/HomeExtras';
import { Badge, Btn, Card, H, Icon, Loading, Notice, PhotoTile, Txt, usePageHeight, useTheme, useWide, type IconName } from '../../ui/kit';
import { IdBadge } from '../../ui/IdCheck';
import { HiddenCard, useHiddenFromDating } from '../../ui/HiddenNotice';
import { Translatable } from '../../ui/Translatable';

const SWIPE_AT = 110;

// Opening a full profile leaves Discover, so the stack, the photo they were on and the scroll spot
// are kept here and put back when they come back, instead of starting a new stack.
interface Kept { key: string; deck: DiscoverCard[]; photo: number; y: number; at: number }
let kept: Kept | null = null;
const KEEP_FOR = 30 * 60_000; // an older stack is stale: start a fresh one

export default function Discover() {
  const { api, me, site } = useSession();
  const t = useTheme();
  const key = `discover:${site.id}:${me?.member.id ?? ''}`;
  const back = useRef(kept?.key === key && Date.now() - kept.at < KEEP_FOR ? kept : null).current;
  const [deck, setDeck] = useState<DiscoverCard[] | null>(back?.deck ?? null);
  const [photo, setPhoto] = useState(back?.photo ?? 0);
  const scroller = useRef<{ scrollTo(o: { y: number; animated?: boolean }): void } | null>(null);
  const scrollY = useRef(back?.y ?? 0);
  const restoreY = useRef(back?.y ?? 0);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'info' | 'warn' } | null>(null);
  const pos = useRef(new Animated.ValueXY()).current;
  const busy = useRef(false);
  const answered = useRef(new Set<string>()).current; // passed or liked here, even if the server hasn't heard yet
  const [dragging, setDragging] = useState(false);

  const look = useHolidayLook();
  const like = look.holiday ? holidayLike(look.holiday.code) : null; // same button, dressed for the day
  const greeting = look.holiday ? <HolidayGreeting holiday={look.holiday} siteName={site.name} onPlay={look.play} onClose={look.close} /> : null;
  const [home, setHome] = useState<MemberHome | null>(null);
  const side = useWide(1000); // news and numbers beside the stack; on phones they go above and below it
  // Short phones (a folded iPhone Duo, iPhone SE): size the card so the photo, name and both buttons show without
  // scrolling, and move the numbers below them.
  const room = usePageHeight();
  const short = Platform.OS !== 'web' && room < 660;
  const cardHeight = side ? 600 : short ? Math.max(420, Math.min(580, room - 166)) : 580;

  // Hidden from Dating (their own switch): no stack, but news and numbers still show.
  const offDating = useHiddenFromDating();
  const load = useCallback(async () => { if (offDating) { setDeck([]); return; } setDeck(await api.discover()); setPhoto(0); }, [api, offDating]);
  useEffect(() => { if (back && !offDating) return; load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { kept = null; }, []); // used once: only a visit that opens a profile keeps the stack
  const openProfile = (id: string) => {
    if (deck) kept = { key, deck, photo, y: scrollY.current, at: Date.now() };
    router.push(`/member/${id}`);
  };
  // Never let the home extras hold up or break Discover.
  const loadHome = useCallback(() => { api.home().then(setHome, () => setHome(null)); }, [api]);
  useEffect(() => { loadHome(); }, [loadHome, me?.member.tier, me?.paywallEnabled]);
  const { onEvent } = useSession();
  useEffect(() => onEvent((ev) => { if (ev.type === 'like' || ev.type === 'message') loadHome(); }), [onEvent, loadHome]);

  const top = deck?.[0];
  const ms = site.membership;
  const priority = ms.tiers[me?.member.tier ?? 'free'].priorityLikes;

  const next = useCallback(() => {
    setPhoto(0);
    setDeck((d) => {
      const rest = d ? d.slice(1) : d;
      if (rest && rest.length < 3) api.discover().then((more) => setDeck((cur) => {
        const have = new Set((cur ?? []).map((c) => c.id));
        return [...(cur ?? []), ...more.filter((m) => !have.has(m.id) && !answered.has(m.id))];
      }));
      return rest;
    });
  }, [answered, api]);
  // The next card starts in the middle, once it has replaced the one that left.
  useLayoutEffect(() => { pos.setValue({ x: 0, y: 0 }); }, [pos, top?.id]);
  const settle = useCallback(() => { Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start(); }, [pos]);

  const act = useCallback(async (what: 'pass' | 'like') => {
    if (!top || busy.current) return;
    busy.current = true;
    answered.add(top.id);
    // The card always leaves and the next one comes up, however slow the connection is.
    Animated.timing(pos, { toValue: { x: what === 'pass' ? -520 : 520, y: 0 }, duration: 220, useNativeDriver: false }).start();
    setTimeout(() => { next(); busy.current = false; }, 230);
    try {
      if (what === 'pass') { await api.pass(top.id); setToast(null); }
      else {
        const r = await api.like(top.id, true);
        setToast(r.mutual ? { text: `It's mutual. You and ${top.displayName} like each other.`, tone: 'success' }
          : r.vip ? { text: `Liked. As a ${ms.tiers.vip.label} member you're at the top of ${top.displayName}'s list.`, tone: 'success' } : null);
      }
    } catch (e: any) {
      // It didn't go through: bring them back to the front so nobody is lost.
      answered.delete(top.id);
      setTimeout(() => {
        setPhoto(0);
        setDeck((d) => (d ? [top, ...d.filter((c) => c.id !== top.id)] : d));
      }, 240);
      setToast({ text: e?.message ?? 'Something went wrong.', tone: 'warn' });
    }
  }, [answered, api, ms, next, pos, settle, top]);

  // Arrow keys on the web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); act('pass'); }
      if (e.key === 'ArrowRight') { e.preventDefault(); act('like'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act]);

  // The card sits inside a page that scrolls. On iPhones the page takes a swipe over as soon as it drifts up or down
  // a little, and the card was then left hanging where it was. So: hold on to the swipe, keep the page still while
  // it lasts, and if the phone cancels it anyway, finish or put the card back.
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => setDragging(true),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => { if (!busy.current) pos.setValue({ x: g.dx, y: g.dy * 0.2 }); },
    onPanResponderRelease: (_, g) => endSwipe.current(g.dx),
    onPanResponderTerminate: (_, g) => endSwipe.current(g.dx),
  })).current;
  const endSwipe = useRef((_dx: number) => {});
  endSwipe.current = (dx) => {
    setDragging(false);
    if (busy.current) return; // the last card is still leaving
    if (dx > SWIPE_AT) act('like');
    else if (dx < -SWIPE_AT) act('pass');
    else settle();
  };

  const rotate = pos.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-10deg', '0deg', '10deg'] });
  const likeOpacity = pos.x.interpolate({ inputRange: [0, SWIPE_AT], outputRange: [0, 1], extrapolate: 'clamp' });
  const passOpacity = pos.x.interpolate({ inputRange: [-SWIPE_AT, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const photos = top ? [top.mainPhoto, ...top.publicPhotos].filter(Boolean) : [];

  return (
    <View style={{ flex: 1 }}>
    <ScrollView ref={scroller as any} contentContainerStyle={{ paddingBottom: 40 }} scrollEventThrottle={100} scrollEnabled={!dragging}
      // Put the scroll spot back once the page is tall enough to reach it.
      onContentSizeChange={(_, h) => {
        if (restoreY.current > 0 && h > restoreY.current) { const y = restoreY.current; restoreY.current = 0; scroller.current?.scrollTo({ y, animated: false }); }
      }}
      onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}>
      <View style={side ? { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 28, paddingHorizontal: 20, maxWidth: 1200, width: '100%', alignSelf: 'center' } : undefined}>
      <View style={{ maxWidth: 520, width: '100%', alignSelf: side ? 'flex-start' : 'center', paddingHorizontal: side ? 0 : 20, paddingTop: short ? 16 : 24, gap: short ? 10 : 14, ...(side ? { flexShrink: 1 } : {}) }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flexShrink: 1 }}>
            <H size={30}>Discover</H>
            {!short ? <Txt sub size={14}>Active, new and good-fit people, all in one stack.</Txt> : null}
          </View>
          {priority ? <Badge label={`★ ${ms.tiers.vip.label}: your likes go first`} tone="alert" /> : null}
        </View>

        {!short ? greeting : null}
        {!side && !short && home ? <MyStatsCard stats={home.stats} profile={me?.completion} compact /> : null}
        {toast ? <Notice tone={toast.tone} icon={toast.tone === 'success' ? 'heart' : 'shield'}>{toast.text}</Notice> : null}
        {ms.paywallEnabled && !priority ? (
          <Notice tone="info" icon="star">{`${ms.tiers.vip.label} members' likes go to the top of the list, and anyone can read and answer their messages.`}</Notice>
        ) : null}

        {offDating ? <HiddenCard what="dating" /> : !deck ? <Loading /> : !top ? (
          <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 40 }}>
            <Icon name="users" size={30} color={t.sub} />
            <Txt bold>You're out of people who match your preferences</Txt>
            <Txt sub center>New people join every day, so try again another time. To see more now, turn off some "Only show" switches under Who you want to meet in your profile.</Txt>
            <Btn size="sm" kind="secondary" label="Browse everyone" onPress={() => router.push('/browse')} />
          </Card>
        ) : (
          <>
            <View style={{ height: cardHeight }}>
              {deck[1] ? (
                <View style={{ position: 'absolute', inset: 0, transform: [{ scale: 0.96 }, { translateY: 10 }], opacity: 0.7 } as any}>
                  <PhotoTile photo={deck[1].mainPhoto} radius={24} style={{ flex: 1 }} />
                </View>
              ) : null}
              <Animated.View {...pan.panHandlers} style={{ ...(Platform.OS === 'web' ? { touchAction: 'pan-y' } : null), position: 'absolute', inset: 0, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }], borderRadius: 24, overflow: 'hidden', backgroundColor: t.surface, shadowColor: '#1E2629', shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } } as any}>
                <Pressable style={{ flex: 1 }} accessibilityLabel={`Next photo of ${top.displayName}`} onPress={() => setPhoto((i) => (photos.length ? (i + 1) % photos.length : 0))}>
                  <PhotoTile photo={photos[photo]} radius={0} style={{ flex: 1 }} silhouette="70%" fit="contain">
                    {photos.length > 1 ? (
                      <View style={{ position: 'absolute', top: 10, left: 12, right: 12, flexDirection: 'row', gap: 4 }}>
                        {photos.map((_, i) => <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i === photo ? '#FFFFFF' : 'rgba(255,255,255,0.45)' }} />)}
                      </View>
                    ) : null}
                    <View style={{ position: 'absolute', top: 22, left: 12, flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      {top.stretch ? <Badge label={top.stretch} tone="dark" /> : null}
                      {top.vipLikedMe ? <Badge label="★ VIP liked you" tone="alert" /> : null}
                      {top.idVerified ? <IdBadge compact /> : null}
                      {top.isNew ? <Badge label="New" tone="accent" /> : null}
                      {top.online ? <Badge label="Online" tone="online" /> : null}
                    </View>
                    <Animated.View style={{ position: 'absolute', top: 60, left: 20, opacity: likeOpacity, borderWidth: 3, borderColor: '#2F8F5B', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, transform: [{ rotate: '-12deg' }] }}>
                      <Txt bold size={22} color="#2F8F5B">LIKE</Txt>
                    </Animated.View>
                    <Animated.View style={{ position: 'absolute', top: 60, right: 20, opacity: passOpacity, borderWidth: 3, borderColor: '#9A4A2E', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, transform: [{ rotate: '12deg' }] }}>
                      <Txt bold size={22} color="#9A4A2E">PASS</Txt>
                    </Animated.View>
                  </PhotoTile>
                </Pressable>
                <View style={{ padding: 16, gap: 10, backgroundColor: t.surface }}>
                <Pressable onPress={() => openProfile(top.id)} accessibilityLabel={`Open ${top.displayName}'s full profile`} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    <Txt bold size={22}>{top.displayName}, {agesLabel(top)}</Txt>
                    <Txt sub size={14} numberOfLines={2}>{top.place}{top.miles !== null ? ` · ${awayLabel(top.miles, me!.member.unitsResolved)}` : ''}</Txt>
                  </View>
                  {top.facts.length ? <Txt size={14} color={t.accent} bold numberOfLines={1}>{top.facts.join(' · ')}</Txt> : null}
                </Pressable>
                {/* Outside the tap-to-open area so "See translation" never opens the profile. */}
                <Translatable key={top.id} text={top.summary} lang={top.aboutLang} load={() => api.translate({ memberId: top.id, field: 'about' })}>
                  {(shown) => <Txt size={15} numberOfLines={short ? 2 : 3}>{shown}</Txt>}
                </Translatable>
                {top.interests.length && !short ? (
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    {top.interests.map((i) => <View key={i} style={{ backgroundColor: t.accentSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Txt size={13} color={t.accent}>{i}</Txt></View>)}
                  </View>
                ) : null}
                <Btn size="sm" kind="soft" icon="user" label="View full profile" accessibilityLabel={`View ${top.displayName}'s full profile`} onPress={() => openProfile(top.id)} />
                </View>
              </Animated.View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 22, marginTop: 4 }}>
              <RoundBtn icon="x" label={`Pass on ${top.displayName}`} color="#9A4A2E" size={64} onPress={() => act('pass')} />
              <RoundBtn icon="heart" label={`Like ${top.displayName}`} color={like?.heart ?? '#FFFFFF'} bg={like?.bg ?? t.alert} size={64} onPress={() => act('like')} topper={like && look.holiday ? <LikeTopper code={look.holiday.code} /> : null} />
            </View>
            {Platform.OS === 'web' ? <Txt sub center size={13}>Keyboard: ← pass · → like. Tap the photo for more.</Txt> : <Txt sub center size={13}>Swipe right to like, left to pass. Tap the photo for more.</Txt>}
          </>
        )}
        {short && greeting ? <View style={{ marginTop: 10 }}>{greeting}</View> : null}
        {short && home ? <View style={{ marginTop: 10 }}><MyStatsCard stats={home.stats} profile={me?.completion} compact /></View> : null}
        {!side && home ? <View style={{ marginTop: 10 }}><NewsList items={home.news} more={home.moreNews} /></View> : null}
      </View>
      {side ? (
        <View style={{ width: 340, paddingTop: 24 + 58, gap: 16 }}>
          {home ? <>{me?.completion ? <ProfileCard p={me.completion} /> : null}<MyStatsCard stats={home.stats} /><NewsList items={home.news} more={home.moreNews} /></> : null}
        </View>
      ) : null}
      </View>
    </ScrollView>
    {look.holiday && look.playing ? <HolidayFall key={look.playing} code={look.holiday.code} leprechaun={site.leprechaun} /> : null}
    </View>
  );
}

function RoundBtn({ icon, label, color, bg = '#FFFFFF', size, onPress, topper }: { topper?: ReactNode; icon: IconName; label: string; color: string; bg?: string; size: number; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable role="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderWidth: 1.5, borderColor: bg === '#FFFFFF' ? t.line : bg, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }], shadowColor: '#1E2629', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } })}>
      <Icon name={icon} size={size * 0.42} color={color} stroke={2.4} />
      {topper}
    </Pressable>
  );
}
